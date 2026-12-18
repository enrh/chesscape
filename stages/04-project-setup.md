# Project setup

Before beginning product discovery, establish the project conventions, domain
documentation, and local issue tracker that subsequent agents will use.

```text
Delegate this task to a fresh subagent using gpt-6.2-sol
with low reasoning effort.

Have the subagent use $mattpocock-skills:setup-matt-pocock-skills
with these project settings.

- AGENTS.md as the root agent instruction file.
- Local Markdown issue tracking under .scratch/.
- Default triage labels.
- Single domain context with GLOSSARY.md and docs/adr/.

Preserve completed implementation tickets and their review
and validation outcomes throughout the project.

Do not introduce additional configuration beyond what is necessary
for the skills to operate.

Wait for the subagent to complete and report its deliverables.
```

Review the generated configuration and save the setup milestone before
starting Superpowers brainstorming.
