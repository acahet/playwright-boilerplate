# Functional analysis

`md/` holds the Markdown copies of your functional specifications. Agents (`doc-ingester`,
`scenario-discoverer`) read them from there.

1. Set `FUNCTIONAL_DOCS_DIR` in `.env` to the folder with your `.md`, `.pdf` and `.docx` specs.
2. Run `npm run docs:ingest`. `.md` files are copied; `.pdf` and `.docx` are converted with
   [`markitdown`](https://github.com/microsoft/markitdown) (`pip install 'markitdown[all]'`).
3. Read the PII warnings (emails, phone numbers, credentials, tokens) and redact the source.

The contents of `md/` are gitignored: raw client specs must not be committed. Warnings are in Italian
when `DOCS_INGEST_LANG` or `LANG` starts with `it`.
