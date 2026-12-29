"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  ArrowLeft,
  Check,
  Copy,
  Loader2,
  Printer,
  QrCode,
  ShieldX,
} from "lucide-react";
import { ArchivalPlaceholder } from "./ArchivalPlaceholder";
import { buildMemoryShareData } from "@/lib/share/whatsapp";
import { ShareActionCard } from "./ShareActionCard";
import { SiteLangSwitcher } from "./SiteLangSwitcher";
import { useToast } from "./ToastProvider";

interface MemoryCardData {
  story_id: string;
  family_id: string;
  family_name: string;
  photo_url: string | null;
  audio_url: string | null;
  quote: string;
  speaker_name: string;
  fuzzy_date: string | null;
  occasion: string | null;
  is_sample: boolean;
  voice_label: "Original voice" | "Sample voice";
  confirmed: boolean;
  can_manage_share: boolean;
}

export function MemoryCardClient({ storyId }: { storyId: string }) {
  const { showToast } = useToast();
  const [data, setData] = useState<MemoryCardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadCard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/memories/${encodeURIComponent(storyId)}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not load postcard.");
      setData(json as MemoryCardData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load postcard.");
    } finally {
      setLoading(false);
    }
  }, [storyId]);

  useEffect(() => {
    loadCard();
  }, [loadCard]);

  const handleGenerateQr = async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(
        `/api/memories/${encodeURIComponent(storyId)}/share-card`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ expires_in_days: 30 }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not create QR link.");

      const url = json.share_url as string;
      const qr = await QRCode.toDataURL(url, {
        width: 320,
        margin: 1,
        color: { dark: "#151624", light: "#FAF7F2" },
      });
      setShareUrl(url);
      setQrDataUrl(qr);
      setExpiresAt(json.expires_at);
      setMessage("Fresh QR postcard link created (valid for 30 days, revocable anytime).");
      showToast("QR postcard ready!", { tone: "success" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate QR.");
    } finally {
      setBusy(false);
    }
  };

  const handleRevoke = async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(
        `/api/memories/${encodeURIComponent(storyId)}/share-card`,
        { method: "DELETE" }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not revoke link.");
      setShareUrl(null);
      setQrDataUrl(null);
      setExpiresAt(null);
      setMessage("QR link revoked. Any printed copies will now show that this link is closed.");
      showToast("QR link revoked", { tone: "info" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Revoke failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4EFE6] px-4 py-8 text-[#151624] sm:px-6">
      <style>{`
        @media print {
          @page { size: A5 portrait; margin: 12mm; }
          body { background: #ffffff !important; }
          .no-print { display: none !important; }
          .print-card {
            box-shadow: none !important;
            border: 1px solid rgba(21, 22, 36, 0.25) !important;
            max-width: 100% !important;
            margin: 0 !important;
          }
        }
      `}</style>

      <div className="no-print mx-auto mb-6 flex max-w-2xl flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#151624]/20 bg-white px-4 py-2 text-xs font-semibold hover:border-[#C94B1A]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Dashboard
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <SiteLangSwitcher tone="compact" />
          {data?.can_manage_share && data.confirmed ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleGenerateQr}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#C94B1A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B84014] disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <QrCode className="h-3.5 w-3.5" />}
              <span>{qrDataUrl ? "Rotate QR Link" : "Create QR Link"}</span>
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#151624] px-4 py-2 text-xs font-semibold text-white"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print Postcard
          </button>
        </div>
      </div>

      {error ? (
        <div className="no-print mx-auto mb-4 max-w-2xl rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error}
        </div>
      ) : null}
      {message ? (
        <div className="no-print mx-auto mb-4 max-w-2xl rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
          {message}
        </div>
      ) : null}

      {loading ? (
        <div className="mx-auto max-w-xl rounded-3xl bg-white p-12 text-center text-sm text-[#4E4B5C]">
          Preparing postcard…
        </div>
      ) : data ? (
        <article className="print-card mx-auto max-w-[480px] overflow-hidden rounded-2xl border border-[#151624]/15 bg-[#FCF9F3] p-6 shadow-xl sm:p-7">
          <div className="mb-3 flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#4E4B5C]">
            <span>{data.family_name}</span>
            <span>{data.fuzzy_date ?? data.occasion ?? "Memory"}</span>
          </div>

          <div className="aspect-[4/3] w-full overflow-hidden rounded-lg border border-[#151624]/10">
            {data.photo_url ? (
              <img
                src={data.photo_url}
                alt={data.occasion ?? data.speaker_name}
                className="h-full w-full object-cover"
              />
            ) : (
              <ArchivalPlaceholder hint={data.occasion ?? data.speaker_name} />
            )}
          </div>

          <div className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="font-editorial text-2xl font-semibold text-[#151624]">
                {data.occasion ?? "A Family Memory"}
              </h1>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                  data.is_sample
                    ? "bg-[#FFF5ED] text-[#C94B1A]"
                    : "bg-emerald-50 text-emerald-900"
                }`}
              >
                {data.voice_label}
              </span>
            </div>

            {data.quote ? (
              <blockquote className="mt-3 font-editorial text-xl italic leading-snug text-[#151624]">
                &ldquo;{data.quote}&rdquo;
              </blockquote>
            ) : null}

            <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-[#A83C12]">
              — {data.speaker_name}
            </p>
          </div>

          {/* QR Footer */}
          <div className="mt-6 flex items-center justify-between gap-4 border-t border-[#151624]/12 pt-5">
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[#151624]">
                Scan to listen
              </p>
              <p className="text-[11px] leading-relaxed text-[#4E4B5C]">
                {qrDataUrl
                  ? `Opens only this one memory with no login needed. Valid until ${new Date(
                      expiresAt || Date.now()
                    ).toLocaleDateString()}.`
                  : "Generate a private revocable QR code above to share this postcard."}
              </p>
              {shareUrl ? (
                <div className="no-print flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(shareUrl);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[#151624]/20 bg-white px-3 py-1 text-[11px] font-semibold"
                  >
                    {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copied ? "Copied link" : "Copy link"}
                  </button>
                  {data.can_manage_share ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleRevoke}
                      className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-[11px] font-semibold text-red-800"
                    >
                      <ShieldX className="h-3 w-3" />
                      Revoke QR
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>

            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="QR code to listen to this memory"
                className="h-28 w-28 shrink-0 rounded-lg border border-[#151624]/15 bg-[#FAF7F2] p-1"
              />
            ) : (
              <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-lg border border-dashed border-[#151624]/25 text-center text-[10px] text-[#4E4B5C]">
                QR ready on click
              </div>
            )}
          </div>
        </article>
      ) : null}

      {shareUrl && data ? (
        <div className="no-print mx-auto mt-6 max-w-[480px]">
          <ShareActionCard
            compact
            {...buildMemoryShareData({
              title: data.occasion ?? "A Family Memory",
              speaker: data.speaker_name,
              shareUrl,
            })}
          />
        </div>
      ) : null}
    </div>
  );
}
