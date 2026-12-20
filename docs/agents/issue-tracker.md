# Issue tracker

Issues and specs for this repo live as Markdown files in `.scratch/`.

## Conventions

- Use one directory per feature at `.scratch/<feature-slug>/`.
- Store the spec at `.scratch/<feature-slug>/spec.md`.
- Store each implementation ticket in its own file at `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01`.
- Record triage state in a `Status:` line near the top of each ticket. See `triage-labels.md` for the label strings.
- Append comments and conversation history under a `## Comments` heading at the end of each ticket.
- Preserve completed implementation tickets, including their review and validation outcomes, throughout the project. Record completion in the ticket and retain the file.

## When a skill says "publish to the issue tracker"

Create a new file under `.scratch/<feature-slug>/` using the conventions above. Create the directory if needed.

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. The user will normally pass the path or the issue number directly.
