# Continuity · Offline release

> This README describes the portable offline edition only. A separate Forge app is deployed to development 4.2.0 and production 2.1.0, with the live Jira and Teamwork Graph flow verified against synthetic issues. Current judge access and submission gates are in [production readiness](docs/production-readiness.md) and the [handoff](../CONTINUITY_HANDOFF.md).

Continuity turns the reasons for an engineering decision into checkable conditions. This build runs locally with fictional issues, an in-memory sample and a browser database. It needs no login, remote service, token or paid AI feature.

[Download package](release/Continuity-offline.zip) · [Release notes](docs/offline-release.md) · [Narrated concept](release/media/Continuity.mp4) · [Marketplace draft](docs/marketplace.md) · [Recording script](docs/demo-script.md)

## Try it

Open [Continuity.html](release/Continuity.html) for a standalone offline sample or use [the local release preview](http://127.0.0.1:4173/) while it is running. Choose **Create** to track your own fictional decision. Select the avatar to switch local users. Press **/** to search the current workspace.

[Judge guide](docs/judge-guide.md) · [Captioned offline walkthrough](release/Walkthrough.html) · [Devpost draft](docs/devpost-draft.md) · [Release review](docs/day5.md)

### Development preview

Run `npm run dev` in this directory with the existing installed dependencies. Open [the local preview](http://127.0.0.1:5173/). Use the same browser, hostname and port each time to access the same saved decisions.

### Check decisions and related work

Open **Reviewer** to check an issue or find reviewable decisions by project. **MCP tools** shows the local JSON request and response. In **Sample**, select **Discover related work** to add QA-33 without changing readiness. See the [Day 4 walkthrough](docs/day4.md) for expected results and limits.

### Review a decision

1. In **Sample**, select **What if?**. Compare the current 2/3 with the simulated 3/3 result for LEGAL-42. Exit the simulation. The decision and its history are unchanged.
2. Mark LEGAL-42 done. Select **Start decision review**. Inspect the brief and cancel to leave the decision untouched, or choose **Create local review**. **Attach existing issue** can link an eligible open issue instead. Neither path creates a Jira issue. **Copy review brief** writes to the system clipboard only when requested and never creates a task.
3. Reopen a condition while the review is active. The task stays linked and the app flags changed evidence. Select **Open review** and explain the outcome.
4. **Keep** requires a future local date or a new unmet condition. A changed condition can bring the decision back sooner. **Revise** replaces the wording and rationale with a fresh baseline. **Reverse** permanently closes this local decision and preserves the evidence as it stood at closure.
5. Select **Replay changes** or any visible checkpoint to step through earlier evidence, counts and decision wording. Use **Back to current** or Escape to leave. Reset the sample to start again.

### Check persistence and access

1. In **Sample**, mark LEGAL-42 done. The status changes from **Waiting** to **Ready for review**. Reopen it to return to **Waiting**. Both changes appear in the observed history.
2. Switch from Maya to Alex. The restricted condition and its history disappear. The decision becomes **Needs evidence** and the viewer cannot edit it. Reset the sample to restore the initial state.
3. Choose **Create**. Give the decision a title and reason, use API-20 as the anchor, then add DOCS-12, PAY-103 and API-21 as conditions. The optional source field accepts a page path such as `/wiki/spaces/ENG/pages/123`. No page is fetched.
4. Save, complete API-21 and reopen it. Reload the page to see the baseline and both changes in **My decisions**. Refreshing unchanged evidence adds no checkpoint.
5. To check conflict handling, open **My decisions** in two tabs. Begin an edit in the first, change the same decision in the second, then try saving the first. The original draft stays visible until you choose to discard it and reload.

## Data and behavior

- **Sample** starts with a fictional baseline and two historical checkpoints. Changes last until reset or page reload. **My decisions** uses IndexedDB on this browser origin. Clearing site data removes saved decisions. No records sync between devices. Use fictional data only.
- Twelve simulated issues are available. Conditions must be distinct from the anchor and affected work. Each decision supports 1–5 conditions and up to 5 affected issues. Readiness considers conditions only.
- Maya and Alex simulate access differences. Both identities share local storage and can be selected by anyone using the browser. These checks exercise application rules and do not provide real authentication or data isolation.
- Each issue has a stable ID. A shared issue transition affects all linked decisions within that workspace. Only the current owner's visible, fully evidenced decisions receive new history entries. Another owner can record the change on refresh. Times show observations in the browser's time zone.
- IndexedDB serializes read, revision comparison and write in one transaction. Unchanged refreshes skip the write. The prototype stores one document per workspace, appropriate for small local scenarios. A production repository would need separate records, paging and server-side identity checks.

## Local checks and spending policy

The portable build is local and uses fictional data. The implementation plan's old cloud deferrals are historical; the Forge app is deployed to development and production. The user waived the former zero-spend restriction and accepted possible Forge overages. Atlassian does not provide a provider-enforced $0 cap; see [production readiness](docs/production-readiness.md). Do not treat this offline guide as live integration instructions.

| Command | Behavior |
|---|---|
| `npm run package:local` | Rebuild the app and verify the prepared media, local links and checksums before creating the offline ZIP. |
| `npm run verify:local` | Run tests, type checking, the production build and spending guards. Package the offline app and captioned walkthrough in `release/`. |
| `npm run preview:local` | Serve the verified offline app on loopback port 4173. |
| `npm test` | Run local domain, authorization simulation, conflict, isolation and cost guard tests. |
| `npm run build` | Type-check and bundle the browser app in `static/app/dist`. No upload. |
The project npm configuration uses offline mode for local dependency commands. The Forge CLI wrapper and project guard are repository safety checks; they do not inspect or limit the account's Forge billing. The portable browser locks unless it runs from a loopback host or an offline file, and the dev server binds to loopback. These constraints apply to this portable edition and do not cap the separate deployed Forge app.

## Verification record

- **Security hardening** — Historical offline build: 67 tests. Current Forge integration work: 70 tests passed, plus TypeScript, Forge UI build, offline build/replay and structural project guard. See the [handoff](../CONTINUITY_HANDOFF.md) for current live architecture; neither local guard provides a billing cap. See the [security audit](security-audit-artifacts/security-audit.md).
- **Day 6** — 63 tests passed, including simulated integration failures, version conflicts, recovery, permission loss and read-only Jira/Graph validation. Read the [offline release notes](docs/offline-release.md) and [manual review](security-audit-artifacts/offline-review.md). The latest bundle includes the explicit sample-versus-browser-storage label.

- **Day 5** — 48 tests passed. The Jira-inspired interface, restricted view, review outcome and workspace isolation were checked locally. See the [verification record](docs/day5.md) for the build ID and remaining release blockers.

- **Day 4** — Local browser checks covered reviewer answers, JSON tool discovery and both calls, restricted output, graph fallback, explicit acceptance and sample reset. The spending guard also checks npm offline configuration and scans shared local modules for cloud imports.

- **Day 3** — 31 tests passed, including 11 review and replay tests. TypeScript, Vite and the local source guard passed. Browser checks covered simulation, read-only replay, cancellation, task creation and attachment, changed evidence, all outcomes, Escape and focus restoration, 375 and 1280 pixel layouts, and reopening a saved review after reload. The automated first-run path took about 0.3 seconds from page reload to the changed verdict on this Mac. Human walkthrough time was not measured. Native Jira and real site permissions remain untested.
- **Day 2** — 20 tests passed. TypeScript checks and Vite build passed. Browser testing covered the 2/3 → 3/3 → 2/3 sequence, persistent history, restricted views, editing, duplicate choices, sample reset and a real two-tab conflict. Browser QA used localhost separately from the 127.0.0.1 preview so the preview has no test decisions.
- **Live Forge work** — Development 4.2.0 and production 2.1.0 are installed on the Jira site. Save/read, persisted Teamwork Graph result, accepted affected work, reload persistence and unchanged Jira state are verified with the synthetic KAN project. Public sharing, a qualifying YouTube demo and the Devpost submission remain incomplete. Rovo and external AI are not enabled.
- **Dependencies** — The Day 1 runtime audit reported zero advisories. Development tooling reported 20 findings including a Windows-specific critical advisory for cross-spawn in the Forge CLI dependency tree. No Day 2 dependency changes or network audit were performed.
