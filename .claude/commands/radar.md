---
description: Weekly Radar update — research source-backed changes, edit data JSON, open content PR.
argument-hint: "[optional ISO week, defaults to current week]"
---

# /radar — Weekly data update flow

This is the data-only flow. Use `/build` for code changes.

## 1. Set the scope

- Default week tag: `YYYY-WW` of the current Monday.
- If `$ARGUMENTS` is given, use that ISO week.
- Branch off main: `git checkout -B content/YYYY-WW-radar origin/main`.

## 1b. Identify stale records first (M11)

```
npm run check-data-freshness
```

Tools whose `governance.reviewedAt` is older than the documented freshness
threshold are listed in age order. Re-verify those first during research so the
weekly scan stays on top of records that have not been spot-checked recently.
Informational gate — does not block the run. The scheduled routine only lists
the stale records in its PR body; re-reviewing governance postures and
rotating `reviewedAt` stay with a human.

## 1c. EU AI Act freshness check (M7)

Check the legislative status of the Digital Omnibus on AI (and any other
pending AI Act amendment) against `data/eu-ai-act-obligations.json`:

- If the status moved (Official Journal publication, new dates, adoption),
  update `statusSummary`, the affected `deferral` blocks, and the timeline in
  `data/eu-ai-act.json` — every change source-backed per `data/SCHEMA.md`.
- Refresh `asOf` whenever the file is verified, moved or not. An `asOf` older
  than ~30 days means the "where the law stands" page is silently stale —
  treat that as a required task for this run.

## 2. Research

Spawn the `data-researcher` subagent with the explicit scope:

> Find source-backed changes since the last `data/updates.json` entry across:
> tracked tools (`data/tools.json`), platforms (`data/platforms.json`), and
> notable market events (acquisitions, deprecations, license changes, pricing
> changes, naming changes). Return a structured list with one `sourceUrl` per
> change.

Do **not** edit data based on memory or general knowledge. Every change needs
a fresh, verifiable source URL captured in the PR.

Record the exact source-audit cutoff timestamp in UTC before editing data.
Use the PR-body line `Audit cutoff: YYYY-MM-DDTHH:MMZ` (matching
`\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z`) so future catch-up scans can resume from a
deterministic, machine-readable boundary.

## 3. Apply the changes

- For each change, edit the relevant JSON file following `data/SCHEMA.md`.
- For tool/platform renames, update the canonical name and append the old name
  to `formerNames` (platforms) / `aliases` (tools).
- License changes (M5): after verifying against the upstream LICENSE, update
  `license` and (if applicable) `licenseWarning`, append a `licenseHistory`
  event (date, fromLicense, toLicense, direction, sourceUrl), and add a
  `license-change` entry to `data/updates.json` — all in the same PR. The
  snapshot diff flags license drift as high-impact; never publish the change
  without the upstream verification. The scheduled routine does not make these
  edits: it opens a "License correction" issue with the upstream evidence and
  leaves the change to a human (see §8).
- Append a new entry to `data/updates.json` for every newsworthy change with
  a valid `sourceUrl`.
- Vendor overviews (`data/stacks/<vendor>.json`, currently Anthropic): when a
  change touches that vendor (new model, product launch, rename, price, plan,
  retirement, policy version, partnership), update the matching `entries`,
  `models`, `plans` or `roadmap` record, prepend a `timeline` event (newest
  first) and set `verifiedAt` on each record you re-checked and `reviewedAt`
  on the file. The cited page must back every date, price and number. Run
  `npm run check-stack-data`. Edits under `data/stacks/` are outside the
  auto-merge allowlist on purpose, so they always get a human review.
- If `githubStars` or `version` was refreshed, update `lastRelease` too.
- For any record whose logo provenance changed, refresh `logoReviewedAt` and
  re-run `npm run check-logo-provenance`.

## 3b. Verify every change against its source (P0)

Run this after the edits and before the build, every time. CI and
`pr-reviewer` cannot open the web, so nothing later in this flow catches an
invented feature, date or number.

**Scope.** Every `updates.json` entry this branch adds or edits, every
`version` / `lastRelease` it changes, and every other factual value it changes
under `data/` (notes, statuses, descriptions, EU AI Act dates and text).
Generated files (`data/snapshots/`, `data/snapshot-diffs.json`) are excluded.

1. Commit the data edits. That commit is the *checked SHA*.
2. Spawn `source-verifier` in claim-check mode over the whole scope, in
   parallel batches of about 13. Pass each batch its ids and the audit cutoff.
   The agent that researched or wrote an item must not verify it. A batch that
   errors, times out or omits an id leaves those items unchecked: run it again.
3. Fix each `WRONG` item using only the quoted source text and check it again.
   If it still fails, or is `UNVERIFIABLE` (including when neither the cited
   page nor an official registry timestamp gives the exact date), remove it:
   drop a **new** entry; restore an **edited** entry or field to its
   `origin/main` content. Never delete an entry that is already on `main`; list
   one that looks wrong in the PR body for a human. Replace a `BROKEN` link
   with a working primary source or remove the item the same way.
4. Compare each new entry with the entries on `origin/main` for the same
   `toolId`. The same event under another title or date is a duplicate: drop it.
5. If `main` moves while the PR is open, merge it, confirm with
   `git diff origin/main -- data/` that nothing `main` added is lost or
   reverted, repeat step 4, then repeat §4 to §5.
6. Write a `## Source check` section in the PR body with the checked SHA, the
   `origin/main` SHA compared in steps 4 and 5, what was corrected or dropped,
   and a table (inside `<details>`) with one row per item: `updates.json` id or
   `<record id>.<field>`, final verdict, short source quote.

The section is **current** while this prints nothing:

```bash
git diff --stat <checked SHA> HEAD -- data/ ':!data/snapshots' ':!data/snapshot-diffs.json'
```

Otherwise re-check what this branch changed since then, and update the SHA and
the rows. Artifact and snapshot commits do not make it stale.

## 4. Regenerate artifacts

```
npm run build              # regenerates SEO artifacts as a side-effect
npm run check-generated-artifacts
```

If `check-generated-artifacts` is dirty, commit the regenerated files in a
separate commit titled `chore(ci): sync generated SEO artifacts for weekly scan`.

## 4b. Persist the weekly snapshot (M4 time-series)

```
npm run snapshot-weekly
```

This writes `data/snapshots/<YYYY-MM-DD>.json` — a compact drift fingerprint of
every tool and platform (license, version, status, governance dimensions).
Idempotent within a date (re-running today rewrites today's file byte-for-byte).
Additive across dates in normal SOP operation — no date argument means today's
date and one file per date. Passing an explicit date argument
(`node scripts/snapshot-current.mjs 2026-01-01`) overwrites that date's file,
so use the explicit form only when correcting a snapshot. Commit the new
snapshot alongside the data changes.

Then derive auto-detected change events (M7):

```
npm run diff-snapshots
```

This reads every `data/snapshots/*.json` file in order and writes
`data/snapshot-diffs.json` with one event per changed field per adjacent pair.
Commit the regenerated `data/snapshot-diffs.json` alongside the new snapshot.

## 5. Local gate

Run `/ship-check`. Push only if green.

## 6. PR

- Commit prefix: `content:` for data, `chore(updates):` for the week marker.
- PR title: `chore(updates): weekly scan YYYY-WW`.
- PR body must list every change with its `sourceUrl` and the exact UTC
  source-audit cutoff timestamp as `Audit cutoff: YYYY-MM-DDTHH:MMZ`.

## 7. Review loop

Spawn `pr-reviewer` (3-iteration cap for manual runs). License accuracy and `sourceUrl`
presence are P0 — block merge if either is missing on any record. The
scheduled routine runs the reviewer twice, overriding the agent's default
model: first on Opus, then on Fable (a second, independent Claude model). Each
run is capped at 5 passes; if either has not returned a clean approval by then,
the routine stops and reports to a human (see §8).

## 8. Merge (scheduled routine only)

The weekly Claude Code routine ("Weekly Radar update (enterpriseai.tools)",
Fridays 16:45 Europe/Bucharest, configured in claude.ai → Routines by the
repository owner) is pre-authorised by the owner to squash-merge its own
Radar PR, but only when all of these hold on the current head SHA:

- the gate passes when run from `origin/main`'s copy, never the head's (so a
  PR cannot weaken the check that judges it), after `git fetch origin main`,
  on the pushed head, with a clean working tree:

  ```bash
  set -euo pipefail
  gate="${TMPDIR:-/tmp}/radar-gate.mjs"
  git show origin/main:scripts/check-radar-automerge.mjs > "$gate"
  test -s "$gate"
  node "$gate" origin/main | tee /dev/stderr | grep -q '^Radar auto-merge gate: PASS'
  ```

  The merge needs exit 0 and the `Radar auto-merge gate: PASS` line;
  anything else, including a script missing on `origin/main`, blocks it. The gate fails when
  the diff touches any path other than `data/tools.json`,
  `data/platforms.json`, `data/updates.json`, `data/eu-ai-act.json`,
  `data/eu-ai-act-obligations.json`, `data/snapshot-diffs.json`,
  `data/logo-inventory.json` (vendor mirroring only), `data/snapshots/*.json`
  and the build-generated `public/` artifacts (feeds, sitemap, `robots.txt`,
  `llms.txt`, `llms-full.txt`, `eu-ai-act-deadlines.ics`, `public/data/`,
  `public/api/v1/`). Renames are counted as a delete plus an add. So
  `data/SCHEMA.md`, `data/comparison-slugs.json`, new data files and logo
  images wait for a human. It also fails when the diff adds or removes a tool
  or platform record; changes any `license`, `licenseWarning`,
  `licenseHistory`, `type`, any `governance` value (postures, certifications,
  `licenseRisk`, `reviewedAt`), `logoKind`, `logoUrl`,
  `logoSourceUrl` or `logoReviewedAt` value; changes a logo-inventory item
  beyond its `vendor` (so tool or platform renames and category moves, which
  change the inventory key, wait for a human); edits or removes an existing
  snapshot (snapshots are add-only); changes or removes an existing event in
  `data/snapshot-diffs.json`, or adds one whose field is `license`, `tracked`
  or `governance.*`; or adds, edits or removes a `license-change`
  entry in `data/updates.json`;
- `pr-reviewer` on Opus, then on Fable, each returned
  `VERDICT: APPROVED (clean)` on this head. Clean means zero findings of any
  class, suggestions and nits included. Any commit pushed after an approval
  means both reviewers run again on the new head. Pass counts are cumulative
  per reviewer across re-runs; a new head does not reset the 5-pass cap;
- the `Build and Deploy Job` check run for this head SHA has completed with
  conclusion `success` (not pending, not missing);
- the PR body's `## Source check` section is current (§3b), has a row for every
  item in the §3b scope, and leaves no `WRONG`, `UNVERIFIABLE` or `BROKEN`
  result and no license discrepancy in the diff;
- after a fresh `git fetch origin main`, `git merge-base --is-ancestor
  origin/main HEAD` succeeds, and the section names that `origin/main` SHA;
- the PR is mergeable.

The gate's PASS line prints `head=<sha>`. That SHA must equal the PR's head
SHA from the GitHub API, and the squash-merge is pinned to it
(`expectedHeadSha` in the GitHub API, or `--match-head-commit <sha>` with
`gh pr merge`), so a later push cannot ride along unreviewed. Otherwise it
stops and reports to a human. Manual `/radar` runs never merge
on their own; a human merges them.

Merging to `main` also triggers the production deploy
(`.github/workflows/azure-static-web-apps-witty-grass-0a1a9d403.yml` runs on
every push to `main`), so a routine merge is an unattended production release.
After merging, the routine waits for that `main` run and then runs
`npm run smoke-test-live-site -- root https://www.enterpriseai.tools`. If either
fails, it reports to a human at once; the rollback is a PR that reverts the
squash commit.
