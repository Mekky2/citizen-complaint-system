import { TicketDetailView } from '../../../features/tickets/TicketDetailView';

export interface TicketDetailPageProps {
  readonly params: Promise<{ readonly id: string }>;
}

export default async function TicketDetailPage({ params }: TicketDetailPageProps) {
  const { id } = await params;
  return <TicketDetailView ticketId={id} />;
}
