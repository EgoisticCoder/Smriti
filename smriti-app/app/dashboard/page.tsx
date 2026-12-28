import { Suspense } from "react";
import { DashboardClient } from "@/components/DashboardClient";
import { AppLoading } from "@/components/AppLoading";

export const metadata = {
  title: "Family Dashboard",
};

export default function DashboardPage() {
  return (
    <Suspense
      fallback={<AppLoading label="Opening your family archive" />}
    >
      <DashboardClient />
    </Suspense>
  );
}
