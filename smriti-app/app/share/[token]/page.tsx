import { ShareMemoryClient } from "@/components/ShareMemoryClient";

export default async function ShareMemoryPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <ShareMemoryClient token={token} />;
}
