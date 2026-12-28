const DEPLOYED_SITE_URL = "https://smriti-sarvam.vercel.app";

function getClientPublicSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw || /^https?:\/\/(localhost|127\.0\.0\.1)/i.test(raw)) {
    return DEPLOYED_SITE_URL;
  }
  return raw.replace(/\/$/, "");
}

export function buildInviteShareData(params: {
  familyName: string;
  code: string;
  role: "admin" | "contributor" | "listener";
}) {
  const base = getClientPublicSiteUrl();
  const link = `${base}/open?code=${encodeURIComponent(params.code)}`;
  const roleLabel =
    params.role === "listener"
      ? "Elder Listener (Easy voice mode)"
      : params.role === "admin"
        ? "Co-Admin"
        : "Family Contributor";
  const message = [
    `Smriti (স্মৃতি) · Family Memory Album`,
    `━━━━━━━━━━━━━━━━━━`,
    `You're invited to join "${params.familyName}" as ${roleLabel}.`,
    ``,
    `Invite Code: ${params.code}`,
    `Tap to join directly:`,
    link,
    ``,
    `Speak once. Hear them forever.`,
  ].join("\n");

  return {
    title: `${params.familyName}`,
    eyebrow: `${roleLabel} Invite`,
    code: params.code,
    link,
    message,
    whatsappUrl: `https://wa.me/?text=${encodeURIComponent(message)}`,
  };
}

export function buildReplyShareData(params: {
  questionText: string;
  replyUrl: string;
}) {
  const message = [
    `Smriti (স্মৃতি) · Quick Family Question`,
    `━━━━━━━━━━━━━━━━━━`,
    `Could you help answer this memory with a 30-second voice note?`,
    `"${params.questionText}"`,
    ``,
    `Tap to record (private 48h one-time link, no login needed):`,
    params.replyUrl,
  ].join("\n");

  return {
    title: params.questionText,
    eyebrow: "48h Private Voice Reply Link",
    link: params.replyUrl,
    message,
    whatsappUrl: `https://wa.me/?text=${encodeURIComponent(message)}`,
  };
}

export function buildMemoryShareData(params: {
  title: string;
  speaker: string;
  shareUrl: string;
}) {
  const message = [
    `Smriti (স্মৃতি) · A Family Memory for You`,
    `━━━━━━━━━━━━━━━━━━`,
    `"${params.title}" — ${params.speaker}`,
    ``,
    `Tap to listen (no app or login needed):`,
    params.shareUrl,
  ].join("\n");

  return {
    title: params.title,
    eyebrow: `Memory shared · ${params.speaker}`,
    link: params.shareUrl,
    message,
    whatsappUrl: `https://wa.me/?text=${encodeURIComponent(message)}`,
  };
}
