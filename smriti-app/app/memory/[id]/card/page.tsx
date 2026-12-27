import { MemoryCardClient } from "@/components/MemoryCardClient";

export default async function MemoryCardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <MemoryCardClient storyId={id} />;
}
