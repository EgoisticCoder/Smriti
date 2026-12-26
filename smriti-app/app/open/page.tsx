import { Suspense } from "react";
import { OpenClient } from "@/components/OpenClient";

export const metadata = {
  title: "Open My Family",
};

export default function OpenPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF7F2] px-4 pt-28 text-center text-sm text-[#525878]">
          Loading onboarding…
        </div>
      }
    >
      <OpenClient />
    </Suspense>
  );
}
