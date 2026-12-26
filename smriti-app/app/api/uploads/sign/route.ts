import { randomUUID } from "crypto";
import { z } from "zod";
import { NextResponse } from "next/server";
import {
  enforceQuota,
  getVerifiedUser,
  HttpError,
  jsonError,
  requireFamilyRole,
} from "@/lib/auth/guards";
import { createSignedUploadUrl } from "@/lib/storage/media";

export const runtime = "nodejs";

const ALLOWED_EXTENSIONS: Record<string, string[]> = {
  photo: ["jpg", "jpeg", "webp"],
  story: ["webm", "m4a", "mp4", "mp3", "ogg", "wav"],
  question: ["webm", "m4a", "mp4", "mp3", "ogg", "wav"],
};

const ALLOWED_MIMES: Record<string, string[]> = {
  photo: ["image/jpeg", "image/webp"],
  story: [
    "audio/webm",
    "audio/webm;codecs=opus",
    "audio/mp4",
    "audio/mpeg",
    "audio/ogg",
    "audio/wav",
  ],
  question: [
    "audio/webm",
    "audio/webm;codecs=opus",
    "audio/mp4",
    "audio/mpeg",
    "audio/ogg",
    "audio/wav",
  ],
};

const SignSchema = z.object({
  family_id: z.string().uuid(),
  kind: z.enum(["photo", "story", "question"]),
  mime_type: z.string().trim().min(3).max(60),
  extension: z.string().trim().min(2).max(8),
  file_size_bytes: z.number().int().min(1).max(10_485_760).optional(),
});

export async function POST(request: Request) {
  try {
    const user = await getVerifiedUser(request);
    const body = await request.json().catch(() => null);
    const parsed = SignSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid upload request."
      );
    }

    const { family_id, kind, mime_type, extension } = parsed.data;
    const allowedRoles =
      kind === "question" ? ["admin", "contributor", "listener"] : ["admin", "contributor"];

    await requireFamilyRole(
      user.id,
      family_id,
      allowedRoles as Array<"admin" | "contributor" | "listener">
    );

    const ext = extension.toLowerCase().replace(/^\./, "");
    const cleanMime = mime_type.toLowerCase().trim();
    const baseMime = cleanMime.split(";")[0] ?? cleanMime;

    if (!ALLOWED_EXTENSIONS[kind]?.includes(ext)) {
      throw new HttpError(400, "INVALID_EXTENSION", `Unsupported .${ext} file for ${kind}.`);
    }
    if (!ALLOWED_MIMES[kind]?.includes(cleanMime) && !ALLOWED_MIMES[kind]?.includes(baseMime)) {
      throw new HttpError(400, "INVALID_MIME", `Unsupported MIME type ${mime_type}.`);
    }

    await enforceQuota(`family:${family_id}`, `upload_sign_${kind}`, 200);

    const storagePath = `${family_id}/${kind}/${randomUUID()}.${ext}`;
    const signed = await createSignedUploadUrl(storagePath);

    return NextResponse.json({
      signed_url: signed.signedUrl,
      token: signed.token,
      storage_path: signed.path,
      expires_in: 120,
    });
  } catch (err) {
    return jsonError(err);
  }
}
