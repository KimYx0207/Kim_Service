# Changelog

## 0.3.0 - 2026-12-12

- Find exact text across chunk boundaries within each source. Return only matching chunks with their citations and keep the existing budget, pagination and drift checks.

## 0.2.0 - 2026-12-12

- Run the bundled offline example with `node scripts/run.mjs --example` without shell redirection.
- The preview uses a separate in-memory fixture. The file interface still requires explicit paths.

## 0.1.1

- Exercise a real junction in the source path on Windows when creating a file symlink is denied. No change to runtime behavior.

## 0.1.0

- Add bounded local JSON helper, schemas, examples and failure tests.
- Canonical source: `skills/evidence-pack`; release provenance is bound to the committed component tree.
