# User stories

> The requirement of record, one file per persona. Product intent is [../overview.md](../overview.md); what each story
> costs and when it is built is [../../plan.md](../../plan.md).

## Conventions

* **Format.** `[ID] As a <persona>, I want <capability> so that <outcome>.` The outcome clause is the acceptance signal —
  a story whose "so that" is missing is not finished writing.
* **IDs are permanent.** `<PREFIX>-<NN>`, never reused, never renumbered. The plan's task tables, the commit format, the
  issue template and the traceability matrix all address stories by ID, and every story carries an HTML anchor
  (`<a id="cit-01">`) so it can be linked precisely. Renumbering breaks all of those at once.
* **Wording may change; the ID may not.** Three stories were reworded in v3 — CIT-05 stopped claiming identity
  verification, ADM-05 lost its citations, ADM-15 lost its AI — and all three kept their numbers, which is what keeps the
  33-story coverage claim checkable across revisions.

| Prefix | Persona | Count | File |
|---|---|---|---|
| `CIT` | Citizen | 10 | [citizen.md](citizen.md) |
| `SUP` | Super Administrator | 3 | [administrator-reviewer.md](administrator-reviewer.md) |
| `ADM` | Administrator / Authority Reviewer | 15 | [administrator-reviewer.md](administrator-reviewer.md) |
| `MNT` | Maintenance team member | 5 | [maintenance.md](maintenance.md) |

**Total: 33.** `SUP` and `ADM` share a file because they are one administration surface; the personas remain distinct in
the permission matrix ([access-control.md](../../tech/access-control.md#roles)).

## Writing rules for this directory

* State behaviour and outcome, not implementation. If a story names a table, a library or an endpoint, it belongs in
  [tech/](../../tech/) instead.
* Do not restate the status model, the severity list or the category list. Link to
  [ticket-workflow.md](../../tech/ticket-workflow.md) and [analysis-pipeline.md](../../tech/analysis-pipeline.md), which
  own those vocabularies.
* Note what a persona explicitly cannot do in the file's closing block, as the citizen and maintenance files already do
  with notifications and blocker reporting.
* Anything a reader could reasonably mistake for decided, but is not, gets an open-question reference
  ([OQ-*](../../decisions/open-questions.md)) rather than a confident sentence.
