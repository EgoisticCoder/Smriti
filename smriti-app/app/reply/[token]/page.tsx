import { ReplyGuestClient } from "@/components/ReplyGuestClient";

export const metadata = {
  title: "Voice Reply",
};

export default async function ReplyTokenPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <ReplyGuestClient token={token} />;
}
