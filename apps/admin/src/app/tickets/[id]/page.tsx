import { TicketDetailView } from '../../../features/ticket-detail/TicketDetailView';

export default async function TicketDetailPage({
  params,
}: {
  readonly params: Promise<{ readonly id: string }>;
}) {
  const { id } = await params;
  return <TicketDetailView rawTicketId={id} />;
}
