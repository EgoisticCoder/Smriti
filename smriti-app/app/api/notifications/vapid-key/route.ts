import { NextResponse } from "next/server";

export const runtime = "nodejs";

/** Returns ONLY the public VAPID key so browsers can subscribe to encrypted Web Push. */
export async function GET() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || "";
  const privateConfigured = Boolean(process.env.VAPID_PRIVATE_KEY?.trim());
  return NextResponse.json({
    enabled: Boolean(publicKey && privateConfigured),
    publicKey: publicKey || null,
  });
}
