import { Suspense } from "react";
import { DashboardClient } from "@/components/DashboardClient";

export const metadata = {
  title: "Family Dashboard",
};

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F4EFE6] px-4 pt-28 text-center text-sm text-[#4E4B5C]">
          Loading your family dashboard…
        </div>
      }
    >
      <DashboardClient />
    </Suspense>
  );
}
