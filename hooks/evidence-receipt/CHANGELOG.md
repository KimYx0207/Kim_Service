# Changelog

## 0.1.1 - 2026-12-12

- Reject hard-linked inputs and receipts, duplicate file aliases, and overlapping paths on case-insensitive volumes. Existing receipt bytes and names are unchanged for accepted inputs.
- Distinguish a missing configuration, invalid configuration JSON and missing artifacts in fixed diagnostics. Failures still return an empty object with exit status zero.

## 0.1.0 - 2026-11-13

- Added opt-in PostToolUse artifact byte snapshots with configured scope, immutable local receipts and non-blocking failure behavior.
- Added standalone smoke and path boundary regression checks; no live host certification.

Canonical source: `hooks/evidence-receipt`; release provenance is finalized against the committed component tree before publication.
