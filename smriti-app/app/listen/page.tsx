import { Suspense } from "react";
import { ListenClient } from "@/components/ListenClient";

export const metadata = {
  title: "Listen Mode",
};

export default function ListenPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0E1126] p-8 text-center text-xl text-white">
          Loading Listen Mode…
        </div>
      }
    >
      <ListenClient />
    </Suspense>
  );
}
