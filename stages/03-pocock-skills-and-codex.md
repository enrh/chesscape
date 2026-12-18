# Verify Pocock and Superpowers skills

Verify access to the skills below for the primary agent and subagents.
Reuse successful checks from this session if the plugins and permissions
are unchanged. Repeat any missing or failed checks.

Some Pocock skills require explicit invocation. If a skill is hidden from
the agent's list, pass the installed skill's `SKILL.md` path to the subagent. If a
required skill remains unavailable, report the missing skill and the
affected stage to the maintainer. Do not install or change plugins.

| Stage | Skill in the original prompts | Current invocation |
| --- | --- | --- |
| Project setup | `setup-matt-pocock-skills` | `$mattpocock-skills:setup-matt-pocock-skills` |
| Brainstorming | Added for this project | `$superpowers:brainstorming` |
| Discovery | `grill-with-docs` | `$mattpocock-skills:grill-with-docs` |
| Product specification | `to-prd` | `$mattpocock-skills:to-spec` |
| Implementation tickets | `to-issues` | `$mattpocock-skills:to-tickets` |

Use the [current planning names](https://github.com/mattpocock/skills/commit/386d4ff719a7c420ad1454232d0436b01f1b8c17)
when the installed plugin uses them. Keep both planning steps in order.
