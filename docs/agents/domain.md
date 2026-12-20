# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

## Before exploring, read these

- Read `GLOSSARY.md` at the repo root.
- Read ADRs in `docs/adr/` that touch the area you're about to work in.

If any of these files don't exist, proceed silently. The `/domain-modeling` skill creates them lazily when terms or decisions actually get resolved.

## File structure

Single-context repo.

```
/
├── GLOSSARY.md
└── docs/adr/
```

## Use the glossary's vocabulary

Use terms as defined in `GLOSSARY.md` when naming domain concepts in issues, proposals, hypotheses or tests.

If a needed concept is missing from the glossary, reconsider the terminology or note the gap for `/domain-modeling`.

## Flag ADR conflicts

If your output contradicts an existing ADR, surface the conflict explicitly and explain why the decision may need to be reopened.
