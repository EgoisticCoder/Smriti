import { Suspense } from "react";
import { AddStudioClient } from "@/components/AddStudioClient";

export const metadata = {
  title: "Add Story Studio",
};

export default function AddPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF7F2] px-4 pt-28 text-center text-sm text-[#525878]">
          Loading studio…
        </div>
      }
    >
      <AddStudioClient />
    </Suspense>
  );
}
