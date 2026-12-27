import { z } from "zod";
import { NextResponse } from "next/server";
import {
  getVerifiedUser,
  HttpError,
  jsonError,
  logAudit,
  maskMemberContact,
  requireFamilyRole,
} from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { ALL_LANG_CODES, type FamilyMemberRow } from "@/lib/types";

export const runtime = "nodejs";

const UpdateMemberSchema = z.object({
  display_name: z.string().trim().min(1).max(80).optional(),
  role: z.enum(["admin", "contributor", "listener"]).optional(),
  phone_number: z.string().trim().max(32).nullable().optional(),
  dob: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format")
    .nullable()
    .optional(),
  is_deceased: z.boolean().optional(),
  hide_contact_from_members: z.boolean().optional(),
  preferred_lang: z.enum(ALL_LANG_CODES).optional(),
  favorite_notes: z.string().trim().max(1000).nullable().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getVerifiedUser(request);
    const { id } = await context.params;

    const body = await request.json().catch(() => null);
    const parsed = UpdateMemberSchema.safeParse(body);
    if (!parsed.success) {
      throw new HttpError(
        400,
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid member update payload."
      );
    }

    const admin = createSupabaseAdminClient();
    const { data: targetRaw, error: tErr } = await admin
      .from("family_members")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (tErr || !targetRaw) {
      throw new HttpError(404, "MEMBER_NOT_FOUND", "Family member not found.");
    }

    const target = targetRaw as FamilyMemberRow;
    const viewer = await requireFamilyRole(user.id, target.family_id, [
      "admin",
      "contributor",
      "listener",
    ]);

    const isSelf = target.user_id === user.id;
    const isAdmin = viewer.role === "admin";

    if (!isAdmin && !isSelf) {
      throw new HttpError(
        403,
        "FORBIDDEN",
        "Only Co-Admins can edit another family member's profile."
      );
    }

    const update: Record<string, unknown> = {};

    // Self-editable fields for adults
    if (parsed.data.display_name !== undefined) {
      update.display_name = parsed.data.display_name;
    }
    if (parsed.data.preferred_lang !== undefined) {
      update.preferred_lang = parsed.data.preferred_lang;
    }
    if (parsed.data.favorite_notes !== undefined) {
      update.favorite_notes = parsed.data.favorite_notes;
    }
    if (parsed.data.hide_contact_from_members !== undefined) {
      update.hide_contact_from_members = parsed.data.hide_contact_from_members;
    }
    if (parsed.data.phone_number !== undefined && (isAdmin || isSelf)) {
      update.phone_number = parsed.data.phone_number || null;
    }

    // Admin-only fields
    if (parsed.data.dob !== undefined) {
      if (!isAdmin && !isSelf) {
        throw new HttpError(403, "FORBIDDEN", "Only Co-Admins can change another member's birthday.");
      }
      update.dob = parsed.data.dob;
    }

    if (parsed.data.is_deceased !== undefined) {
      if (!isAdmin) {
        throw new HttpError(403, "FORBIDDEN", "Only Co-Admins can update remembrance status.");
      }
      update.is_deceased = parsed.data.is_deceased;
    }

    if (parsed.data.role !== undefined && parsed.data.role !== target.role) {
      if (!isAdmin) {
        throw new HttpError(403, "FORBIDDEN", "Only Co-Admins can change member roles.");
      }
      // Enforce >= 1 co-admin stays in the family!
      if (target.role === "admin" && parsed.data.role !== "admin") {
        const { count } = await admin
          .from("family_members")
          .select("id", { count: "exact", head: true })
          .eq("family_id", target.family_id)
          .eq("role", "admin");
        if ((count ?? 0) <= 1) {
          throw new HttpError(
            409,
            "LAST_ADMIN",
            "Promote another Co-Admin before changing the last admin's role."
          );
        }
      }
      update.role = parsed.data.role;
    }

    if (Object.keys(update).length === 0) {
      return NextResponse.json({
        member: maskMemberContact(target, viewer.role, user.id),
      });
    }

    const { data: updated, error: updErr } = await admin
      .from("family_members")
      .update(update)
      .eq("id", id)
      .select("*")
      .single();

    if (updErr || !updated) {
      throw new HttpError(500, "UPDATE_FAILED", updErr?.message ?? "Failed to update member.");
    }

    await logAudit(target.family_id, user.id, "member_updated", "family_members", id, {
      fields: Object.keys(update),
    });

    return NextResponse.json({
      member: maskMemberContact(updated as FamilyMemberRow, viewer.role, user.id),
    });
  } catch (err) {
    return jsonError(err);
  }
}
