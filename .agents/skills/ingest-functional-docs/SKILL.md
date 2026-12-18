---
name: ingest-functional-docs
description: Ingest the project's local functional specifications into docs/functional-analysis/md/ with npm run docs:ingest, verify one non-empty Markdown file per source document, and report PII warnings without repeating the sensitive values. Use before discovering test scenarios from functional documents, or when the user asks to ingest, import or refresh specs.
---

# Ingest functional documents

Turn the functional specifications in `FUNCTIONAL_DOCS_DIR` into Markdown in
`docs/functional-analysis/md/`, where `discover-test-scenarios` and `review-scenarios` read them.
This workflow only ingests and checks; it never edits the documents, the ingested files or any test
code.

## Step 1 — Run the ingest

Run `npm run docs:ingest` (`scripts/docs/ingest-docs.ts`). It reads the source folder from
`FUNCTIONAL_DOCS_DIR` (process environment, then `.env`). `.md` files are copied; `.pdf` and `.docx`
files are converted with the `markitdown` CLI. Do not read `.env` yourself.

If `FUNCTIONAL_DOCS_DIR` is not set or does not point to a folder, the command stops: report its
message and ask the user for the path to put in `.env`. A file it cannot convert (`markitdown` not
installed, conversion failed, empty result) is skipped with a message naming it; report each one,
with the fix the message gives (for example `pip install 'markitdown[all]'`).

## Step 2 — Verify the output

The ingest prints one `<source> -> docs/functional-analysis/md/<file>` line per ingested document and
a summary with the ingested and skipped counts. Compare those lines with the files in
`docs/functional-analysis/md/`: one Markdown file per source document, and none empty. Report each missing
or empty file with its source name; never fill one in by hand.

## Step 3 — Report PII warnings

The ingest scans the text for email addresses, phone numbers and credentials or tokens, and prints
each warning with the file and line, never the value. Repeat every warning in that form. Never open
the flagged line to quote it, and never copy a name, email, phone number, tax or ID number, or
secret into your answer. Ask the user to redact the source document, or not to share that file.

`docs/functional-analysis/md/` is gitignored: raw client specifications must never be committed.

## Output

Finish with a short list: files ingested, files missing or empty, PII warnings (file and line
only). Then suggest `discover-test-scenarios` as the next step.
