import { TicketTrackingView } from '../../features/tracking/TicketTrackingView';

export interface TrackPageProps {
  readonly searchParams: Promise<{ readonly id?: string }>;
}

export default async function TrackPage({ searchParams }: TrackPageProps) {
  const resolved = await searchParams;
  return <TicketTrackingView initialTicketId={resolved.id} />;
}
