import { TripDetailClient } from "@/components/TripDetailClient";

export const metadata = {
  title: "Trip Album",
};

export default async function TripDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <TripDetailClient tripId={id} />;
}
