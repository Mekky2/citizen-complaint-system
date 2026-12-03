# Admin Tickets (`apps/admin` `/tickets/*`)

Protected reviewer ticket-inspection segment. There is no standalone `/tickets` index route in `apps/admin`; the queue lives at [Department Queue](../_.md) (`/`).

## Pages

- [Ticket Detail & Verification]([id].md) — `/tickets/[id]` — protected (`reviewer`) 8/4 ticket dossier, AI agent card, manual override, state-driven workflow actions, and audit log
