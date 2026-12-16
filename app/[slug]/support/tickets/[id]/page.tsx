// app/[slug]/support/tickets/[id]/page.tsx

import { redirect } from "next/navigation";

/* The ticket view page is hidden for now (TicketView is kept for later): open the list instead. */
export default async function SupportTicketPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug } = await params;
  redirect(`/${slug}/support/tickets`);
}
