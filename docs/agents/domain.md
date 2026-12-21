# Domain docs

## Before exploring

- Read `GLOSSARY.md` at the repo root.
- Read ADRs under `docs/adr/` that touch the area you're about to work in.

If these files don't exist, proceed silently. The domain-modeling skill creates them lazily when terms or decisions actually get resolved.

## File structure

Chesscape uses a single domain context with `GLOSSARY.md` and `docs/adr/` at the repo root.

## Use the glossary's vocabulary

When your output names a domain concept, use the term as defined in `GLOSSARY.md`. If the concept isn't in the glossary, reconsider the proposed term or note the gap for domain-modeling.

## Flag ADR conflicts

If your output contradicts an existing ADR, surface that conflict explicitly and explain your reasoning before revisiting the decision.
