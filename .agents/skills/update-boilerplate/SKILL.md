---
name: update-boilerplate
description: Bring a repository that was bootstrapped from this Playwright boilerplate up to a newer boilerplate release — applies the boilerplate's own changes between the recorded release and the target with a three-way merge, keeps the layers and assistants the project pruned out, resolves conflicts with the user, regenerates skill entry points and verifies. Use when the user asks to update, upgrade or sync a bootstrapped project with the latest boilerplate, or to take a new boilerplate release.
---

# Update from the boilerplate

For a project created with `bootstrap-repo`. The project's own tests, page objects and configuration win; the update only brings the boilerplate's changes between two release tags. Ask in the user's language (English or Italian), one question at a time with `ask_user`. Never edit generated skill stubs.

## Step 1 — Read where the project is

1. Read `config/project-profile.json`: `boilerplateVersion` (the release the project is on), `layers`, `boilerplateRepo` and optionally `boilerplateSource`. Without `boilerplateVersion`, ask the user which release they started from; never guess it.
2. Check `git status`. The working tree must be clean so the update can be reviewed and undone. If it is not, ask the user to commit or stash first.

## Step 2 — Get the command when the project does not have it yet

If `scripts/harness/update-boilerplate.ts` is missing (projects bootstrapped before it existed), run it once from the target release tag, then delete the temporary copy:

```bash
git fetch <boilerplateRepo> tag playwright-boilerplate-v<to> --no-tags
git show playwright-boilerplate-v<to>:scripts/harness/update-boilerplate.ts > update-boilerplate.ts
node update-boilerplate.ts --to <to> --dry-run
```

Node must be 22.18 or newer to run a `.ts` file directly. The update itself brings the command in for next time.

## Step 3 — Preview, then apply

1. Run `npm run boilerplate:update -- --dry-run` (add `--to <version>` for a release other than the newest). Show the user the files to apply, the files kept out because the project removed them, and the protected files to restore (`restore <file> (protected)`): the reference plan `docs/test-plans/example-order-checkout.md` comes back even if the project deleted it, because the QA subagents stop without it. Name the release notes to read: `CHANGELOG.md` of the boilerplate at the target tag.
2. After the user agrees, run `npm run boilerplate:update`. It applies the changes with `git apply --3way`, keeps the package version the project's own, never patches `CHANGELOG.md`, `.release-please-manifest.json` or generated entry points, and records the new `boilerplateVersion`.

## Step 4 — Resolve conflicts

The command lists files with conflict markers. For each one, show both sides and keep the project's intent: project-specific values (URLs, credentials keys, browsers, custom scripts) stay; boilerplate changes to shared tooling are taken. Ask when the right side is not clear. Never resolve a conflict by deleting a test or loosening a schema.

## Step 5 — Verify

Run `npm install`, `npm run ai:skills:sync`, `npm run type:check`, `npm run lint`, `npm run test:unit`, `npm run ai:skills:check`, then the affected specs. Fix what the update broke with `debug-test`. Report what was applied, what was kept out, how each conflict was resolved, the checks, and any release-note step that needs a decision. Leave the commit to the user.
