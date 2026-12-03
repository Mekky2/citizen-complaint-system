# Citizen (end user) — user stories

> Each story has an ID referenced from the [plan](../../plan.md) and the [traceability matrix](../../plan.md#traceability).
> The lifecycle states named below are defined once in the [ticket workflow](../../tech/ticket-workflow.md);
> form validation behaviour is defined in the [analysis pipeline](../../tech/analysis-pipeline.md).

Stories for a person reporting a municipal problem. Citizens have no accounts: the Ticket ID is the only handle they
are given, and they receive no in-app notifications.

## Submission and data entry

* <a id="cit-01"></a>**[CIT-01] As a citizen**, I want to submit a complaint through an accessible, Arabic-first
  right-to-left web form so that I can report a local issue without visiting a government office.
  *(Language and text-direction requirements: [localization](../../tech/localization.md).)*

* <a id="cit-02"></a>**[CIT-02] As a citizen**, I want to describe my issue in a free-text field so that I can give
  the specific context and detail of the problem.

* <a id="cit-03"></a>**[CIT-03] As a citizen**, I want to select the responsible authority (Water, Electricity,
  Roads, Garbage) from a dropdown so that my complaint is routed to the correct department.

* <a id="cit-04"></a>**[CIT-04] As a citizen**, I want to give the exact location of the problem — a `react-leaflet`
  map pin or GPS coordinates, plus an optional manual address/landmark note — so that the maintenance team knows where
  to go. *(No external reverse-geocoder in v1; see [D25](../../decisions/log.md).)*

* <a id="cit-05"></a>**[CIT-05] As a citizen**, I want to submit my name and national ID securely so that my
  complaint is officially recorded against an identified reporter.
  *(Recorded, not verified: validated structurally as a 14-digit Egyptian National ID with a valid birth date, without
  mod-11 check-digit warnings or civil-registry lookup. See [D22](../../decisions/log.md) and
  [OQ-4](../../decisions/open-questions.md).)*

* <a id="cit-06"></a>**[CIT-06] As a citizen**, I want to attach photos of the problem — optional, up to five JPEG or
  PNG images — so that the authority can see it and assess faster.

## Validation and feedback

* <a id="cit-07"></a>**[CIT-07] As a citizen**, I want the form to tell me which required field I left empty
  (description, authority, location, name, national ID) so that my complaint has everything needed to be processed.
  Photos stay optional.

* <a id="cit-08"></a>**[CIT-08] As a citizen**, I want a unique Ticket ID immediately on submission so that I have a
  reference for my report.

* <a id="cit-09"></a>**[CIT-09] As a citizen**, I want a clear reason if my complaint is declined at validation —
  for example because its content does not match the authority I chose — so that I can correct it and file again.
  *(This check runs synchronously. If it cannot be performed, the submission is refused rather than accepted into an
  unreviewable state: [ADR-0005](../../decisions/0005-synchronous-validation-fail-closed.md).)*

## Tracking

* <a id="cit-10"></a>**[CIT-10] As a citizen**, I want to enter my Ticket ID on the tracking page and see the current
  status — `Received`, `Pending`, `Approved`, `In Progress`, `Verifying`, `Done`, `Declined` or `Dismissed` — so that
  I know where my complaint stands, including a return to `In Progress` when proof is rejected.
