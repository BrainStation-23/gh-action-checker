# Less repeated: verification

Checked on 2026-12-24.

- Every link between the documents leads to a heading that is there (`test_documents`).
- `en.json` and `bn.json` have the same keys in the same order, and no key is unused (`test_words`, `make lint`).
- Every sentence of the guide has its Bangla (`test_said`).

Not checked: whether a new reader finds everything. That needs a person who does not know the project.
