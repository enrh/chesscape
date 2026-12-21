# Issue tracker

Issues and specs for this repo live as Markdown files in `.scratch/`.

## Conventions

- Use one directory per feature at `.scratch/<feature-slug>/`.
- Store the spec at `.scratch/<feature-slug>/spec.md`.
- Store each implementation ticket in its own file at `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01`.
- Record triage state on a `Status:` line near the top of each issue file using the literal values in `triage-labels.md`.
- Append comments and conversation history under a `## Comments` heading.
- Reserve `.scratch/runs/` for run records and milestone evidence.
- Preserve completed implementation tickets in their ticket files. Track resolution, independent review outcomes and validation evidence separately from triage status.

## Publishing to the issue tracker

Create a file under `.scratch/<feature-slug>/`, creating directories as needed.

## Fetching a ticket

Read the file at the referenced path. The user will normally provide the path or issue number.
