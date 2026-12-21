# Local Markdown issue tracker

Issues and specs for this project live in `.scratch/chesscape/`.

## Conventions

- The spec is `.scratch/chesscape/spec.md`.
- Use one file per implementation ticket at `.scratch/chesscape/issues/<NN>-<slug>.md`, numbered from `01`.
- Record triage state on a `Status:` line near the top of each issue file using the strings in `triage-labels.md`.
- Append comments and conversation history under a `## Comments` heading.
- Preserve completed implementation tickets, including review and validation outcomes, throughout the project.
- Run records under `.scratch/runs/` are independent from issue tracking.

## Publishing issues or specs

Create the appropriate Markdown file under `.scratch/chesscape/`, creating directories as needed.

## Fetching tickets

Read the file at the referenced path or locate it by its issue number.
