import "server-only";

export const DEPLOYED_SITE_URL = "https://smriti-sarvam.vercel.app";

/**
 * Resolves the canonical public base URL for shareable WhatsApp/SMS links,
 * QR postcards, and guest voice-reply links.
 * Never leaks `http://localhost:3000` into shared messages when running in
 * production or when the caller arrives via a deployed host.
 */
export function getPublicSiteUrl(request?: Request): string {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim().replace(/\/$/, "");
  const isLocalConfigured =
    !configured ||
    /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(configured);

  if (!isLocalConfigured) {
    return configured;
  }

  // Prefer the real deployed Vercel host if present on the incoming request
  if (request) {
    const fwdHost = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
    const cleanHost = fwdHost.split(",")[0]?.trim() ?? "";
    if (
      cleanHost &&
      !/^(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(cleanHost)
    ) {
      const proto = (request.headers.get("x-forwarded-proto") ?? "https")
        .split(",")[0]
        ?.trim() || "https";
      return `${proto}://${cleanHost}`.replace(/\/$/, "");
    }
  }

  // Vercel production env hint
  const vercelProd = (process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "").trim();
  if (vercelProd) {
    return `https://${vercelProd.replace(/^https?:\/\//, "").replace(/\/$/, "")}`;
  }

  // Always default shareable messages to the live deployed URL instead of localhost
  return DEPLOYED_SITE_URL;
}
