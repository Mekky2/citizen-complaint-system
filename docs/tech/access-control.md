# Access control

> Who can sign in, what they may do, how the session is held, and how the anonymous public surface is protected.
> Lifecycle permissions are the transitions in [ticket-workflow.md](ticket-workflow.md); this document is the gate in
> front of them.

## Roles

Three staff roles. Registration is closed: **no endpoint lets anyone outside the administration create an account**.
A versioned bootstrap script creates the first Super Administrator; every other account is made by one, per
[SUP-01](../product/user-stories/administrator-reviewer.md#sup-01)–[SUP-03](../product/user-stories/administrator-reviewer.md#sup-03).

| Role | Scope | May | May not |
|---|---|---|---|
| **Super Administrator** | System-wide | Create, edit, disable staff accounts; set a temporary password; assign department or team | Approve, dismiss, assign, verify tickets (not their job) |
| **Administrator / Reviewer** | One department | Read their department's tickets; approve, dismiss, assign a team, mark Completed-verified tickets; confirm proof; reject proof with a note; override category and severity on flagged tickets | Act on another department's tickets; create accounts |
| **Maintenance team member** | One team, inside one department | Read tasks assigned to their team; upload proof; mark a task Completed | See or change anything else |

The matrix above is derived from the stories, and the one deliberate oddity is real: a Reviewer may both assign and
verify the same ticket, so one accountable owner carries it end to end
([ADM-14](../product/user-stories/administrator-reviewer.md#adm-14)). Separation of duties was considered and rejected
([D11](../decisions/log.md)).

Department scoping is enforced **in the query**, server-side, on every read and every write — not in the UI and not by
hiding buttons. A department parameter taken from the client is never trusted; it comes from the session.

## Session and cross-request forgery

Everything is served from one origin, so the session is a cookie and the CSRF defence is a custom header:

* Cookie: `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/`, holding an opaque session reference or a short-lived
  signed token. Not readable by page scripts.
* Every mutating request must carry a custom request header (for example `X-Requested-With`). A cross-origin form
  cannot set it without a CORS preflight, which the browser blocks. Current guidance treats `SameSite` as
  defence-in-depth and explicitly allows the custom-header technique for formless APIs — this system is formless for
  staff, so that pairing applies.
* `Origin`/`Sec-Fetch-Site` are verified server-side on mutating requests. Path-based exemptions are avoided: Starlette
  before 1.0.1 had a published Host-header flaw (CVE-2026-48710) that poisoned `request.url.path` and bypassed
  path-based security checks, so a lockfile that regresses is itself a security defect.
* Password hashing is argon2id. Session invalidation on logout, on password change, and on admin disable.

## Credential recovery

A Super Administrator sets a temporary password, shown once, and the account is forced to change it at next sign-in.
There is no email-based reset: no sending domain, no SMTP provider and no token flow exists in v1. If the bootstrap
Super Administrator's own password is lost, re-running the bootstrap script against the database is the documented
recovery path — which is why the script is idempotent and versioned rather than a one-off.

## Identity fields

Egyptian national ID numbers are validated **structurally**, not authoritatively. The published structure is: a century
digit, a `YYMMDD` birth date, a two-digit governorate-of-registration code (with defined gaps and `88` for registrations
outside the republic), a four-digit serial whose penultimate digit encodes gender, and a check digit.

Two things to hold on to. First, there is **no authoritative published check-digit algorithm**: two independent
community implementations agree on a weighted mod-11, a published proposal instead claims Luhn, and commercial Egyptian
eKYC vendors state that full check-digit validation requires the registry's private algorithm. So mod-11 is evaluated
and surfaced as a warning, never used to reject a complaint. Second, the governorate code describes *birth
registration*, not residence, and must never be used to derive a ticket's department — those are unrelated concepts that
happen to both be lists.

Consequently [CIT-05](../product/user-stories/citizen.md#cit-05) says "recorded", not "verified": nothing here compares
an ID against a registry. The rule set itself is written once server-side and mirrored client-side from the generated
API schema, with a shared vector file of known-good and known-bad IDs tested on both sides
([deployment.md](deployment.md#testing)).

## Ticket IDs

`ticket_id` is 8 characters from an unambiguous alphabet — no `0`/`O`, no `1`/`I`/`L` — random, not sequential,
generated on insert with a unique index and a retry on collision. It is the **only** credential an anonymous complaint
has, so it must not be enumerable, and it must stay short enough to dictate over the phone or copy from a paper form.
Because it is random it cannot be sorted by value; sorting uses timestamps.

A lost Ticket ID has no recovery path in v1, which is the accepted cost of having no citizen accounts.

## Public endpoints and abuse limits

The anonymous form is the whole public attack surface, and every submission now costs a paid-for-commodity resource:
the provider allows roughly 25 tickets a day on one model ([analysis-pipeline.md](analysis-pipeline.md#quota-is-the-binding-constraint)).

* Rate limit by client IP and by national ID value, with the limits configurable rather than hard-coded.
* Reject structurally invalid IDs before any model call, so a scripted submission costs nothing.
* Escalate to a challenge (Cloudflare Turnstile or equivalent) once an address exceeds the threshold, not on every
  submission.
* The tracking lookup is separately rate-limited, and returns one neutral response shape whether the ID is unknown,
  malformed or not yet visible.

## Audit log

One append-only table, written **explicitly in the service layer inside the same transaction** as the state change it
describes: actor, ticket, from, to, reason or note, timestamp.

* Chosen because the actor and the rejection note exist only in the request, which a database trigger cannot see, and
  because the backend is the only component that writes lifecycle state anyway.
* Consequence to live with: a new mutation path can forget to write. The Definition of Done item requiring an audit
  entry on every state change is the control, so it is checked in review, not assumed
  ([CONTRIBUTING](../../CONTRIBUTING.md)).
