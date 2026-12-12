# Changelog

## 0.2.0 - 2026-12-12

- Separate fixed answers from restored or newly missing outputs, and show assertion changes even when a case fails twice.
- Run the bundled offline example with `node scripts/run.mjs --example` without shell redirection.
- Compare measured costs as decimals and keep known budget failures visible when other measurements are missing. Reject empty substring checks and array object properties.

## 0.1.0

- Add bounded local JSON helper, schemas, examples and failure tests.
- Canonical source: `skills/agent-evaluation`; release provenance is bound to the committed component tree.
