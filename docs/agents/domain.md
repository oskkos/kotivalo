# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

Kotivalo is a single-context repo. It has **no `GLOSSARY.md` and no `docs/adr/`**, on purpose: their roles are already filled by the files below. Don't create them.

## Before exploring, read these

- **`i18n/terms.json`**: the term bank, which is the glossary. One entry per domain term with the Finnish, Swedish and English words, the name used in code (`code`), a definition and an `avoid` list. Tests in `scripts/terms/` check it.
- **`CONCEPT.md`**: the source of truth for the product, the domain rules, the stack and the data model.
- **`openspec/specs/<capability>/spec.md`**: the requirements of the capability you're working in.
- **`openspec/changes/*/design.md`** (and archived ones under `openspec/changes/archive/`): the decisions behind each change. These are the project's ADRs.

## Use the term bank's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term's `code` name from `i18n/terms.json` in code and English prose, and its `fi` / `sv` / `en` term in UI copy. Don't use words in a term's `avoid` list. `transaction` means an income or expense entry, not a database transaction.

If the concept you need isn't in the term bank, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap. Term bank changes go through the `translate` skill and a `term-critic` review, never a direct edit from `/domain-modeling`.

## Recording decisions

A new decision goes in the `design.md` of an OpenSpec change (`/opsx:propose`), and a change to a domain rule goes in `CONCEPT.md` and the affected spec. Where `/domain-modeling` or another skill would write an ADR, write it there instead.

## Flag conflicts

If your output contradicts `CONCEPT.md`, a spec requirement or an earlier change's `design.md`, say so explicitly rather than silently overriding:

> _Contradicts the `add-account-deletion` design (flats deleted only if no one else ever owned a share), but worth reopening because…_
