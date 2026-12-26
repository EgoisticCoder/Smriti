"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Headphones, Loader2, Sparkles } from "lucide-react";
import { launchDemoSandbox } from "@/lib/client/session";

export function EmptyFamilyState({
  title = "No family archive selected yet",
  description = "Open your private family archive, join with an invite code, or try an isolated 48-hour demo sandbox.",
}: {
  title?: string;
  description?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleSandbox = async () => {
    setBusy(true);
    setErr(null);
    try {
      await launchDemoSandbox();
      router.refresh();
      window.location.reload();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not start sandbox.");
      setBusy(false);
    }
  };

  return (
    <div className="archival-card mx-auto mt-10 max-w-xl rounded-[30px] p-8 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF5ED] text-[#F26E22]">
        <Sparkles className="h-6 w-6" aria-hidden="true" />
      </div>
      <h2 className="font-editorial mt-4 text-3xl font-semibold text-[#171A3D]">
        {title}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-[#525878]">{description}</p>
      {err ? (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-800">{err}</p>
      ) : null}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={handleSandbox}
          disabled={busy}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#F26E22] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#FF8238] disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Headphones className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Try Demo Sandbox</span>
        </button>
        <Link
          href="/open"
          className="inline-flex min-h-[46px] items-center rounded-full border border-[#171A3D]/20 px-5 py-2.5 text-sm font-semibold text-[#171A3D] hover:bg-[#171A3D] hover:text-white"
        >
          Open / Join Family
        </Link>
      </div>
    </div>
  );
}
