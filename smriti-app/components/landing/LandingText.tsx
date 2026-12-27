"use client";

import { useSiteLang, type LandingCopyKey } from "@/lib/i18n/useSiteLang";

export function LandingText({
  k,
  fallback,
  className,
}: {
  k: LandingCopyKey;
  fallback: string;
  className?: string;
}) {
  const { t } = useSiteLang();
  return <span className={className}>{t[k] || fallback}</span>;
}
