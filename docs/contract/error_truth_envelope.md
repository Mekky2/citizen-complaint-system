# Error Truth Envelope

- **Description:** Representing, mapping, and preserving structured failure truth using the uniform `{ code, field, violation, message, fix, retryable, details }` envelope across database constraints, FastAPI HTTP responses, and typed Effect error channels; excludes transport retry policies and localized UI toast/copy styling.
- **Ownership:** AoU — Database / Supabase (Layer 0), Backend FastAPI (Layer 1), Frontend Next.js (Layer 2).
- **Reason:** No single layer can preserve actionable error diagnosis alone: opaque database exceptions or collapsed API strings strip the field, violation, and retryability facts the client needs (Maintainability + User experience). Every layer owns translating its native failures into this shared contract without inventing ad-hoc shapes.

## How To Do It

- **Layer 0:** Enforce explicit constraint names, check constraints, and 3NF foreign keys so violations map deterministically.
- **Layer 1:** Catch domain, validation, auth, conflict, and persistence errors and serialize the 7-field JSON envelope with accurate `code`, `field`, `violation`, `retryable`, and actionable `fix` guidance without leaking secrets.
- **Layer 2:** Decode error payloads at the `@ccs/core` boundary into typed `Data.TaggedError` variants, preserving `field`, `violation`, `fix`, and `retryable` for form feedback and manual retry affordances.
