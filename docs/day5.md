# Day 5 · Local release review

> Historical local-only review. Its findings and “production release blocked” conclusion describe the state at the time of this review. Later work deployed development 4.2.0 and production 2.1.0, and verified the live Jira and Teamwork Graph workflow with synthetic issues. Public Forge sharing, a qualifying demo video and Devpost submission are still outstanding. See [current production readiness](production-readiness.md).

**Offline demonstration verified. Production release blocked.** Local build `4248fb46d786` identifies the [portable app](../release/Continuity.html). Its full SHA-256 is in [SHA256SUMS](../release/SHA256SUMS). The [captioned walkthrough](../release/Walkthrough.html) replays five static React views captured from sample transactions. It provides pause, replay and step controls. It is an HTML backup, separate from the required live product video.

## Findings

| Severity | Source | Finding | Location | Description | Doc | Fix |
|---|---|---|---|---|---|---|
| Critical | frontend | Local workspaces only | `static/app/src/App.tsx:11-16`<pre><code>const local = browserRepository();</code></pre> | Both the identity picker and the evidence catalog are simulated. The UI has no production Jira decision path. | [Data model](../README.md#data-and-behavior) | Keep offline presentation labels. A live edition needs trusted identity, Jira reads and shared storage. |
| Critical | tests | No production installation proof | `package.json:10`<pre><code>"forge": "node scripts/zero-cost.cjs cli",</code></pre> | The wrapper blocks the CLI by design. No live lint, deployment, consent or second-site test took place. | [Plan](../../CONTINUITY_IMPLEMENTATION_PLAN.md#7-release-checklist) | Keep distribution paused under the zero-spend rule. |
| Warning | manifest | Day 1 action only | `manifest.yml:50-54`<pre><code>tools:\n  - check-evidence</code></pre> | The declared MCP tool and agent action read one issue. The two newer local actions are absent from the manifest. | [Local tools](day4.md) | Omit unverified bonus claims from the submission. |
| Warning | manifest | Conditional graph access | `manifest.yml:58-62`<pre><code>- read:graph:issue:jira</code></pre> | The dormant graph adapter has a scope. The sample uses fixtures. Installer access remains untested. | [Plan](../../CONTINUITY_IMPLEMENTATION_PLAN.md#5-bonus-strategy-and-proof) | Review the scope before any future distribution. Leave the frozen baseline intact while offline. |
| Info | resolver | Bookmark writes | `src/index.ts:33-34`<pre><code>await kvs.set(slot, { id: issue.id, savedAt: checkedAt });</code></pre> | A successful live non-restore check would write and read back a bookmark. The offline UI never calls this resolver. | [Spending policy](../README.md#local-checks-and-spending-policy) | Keep the resolver disconnected. Evaluate write frequency before any future live use. |

## Local evidence

- The manifest uses Node 24, a Jira global page, the built UI resource, two exported handlers and three scopes. The remaining scopes cover Jira reads and app storage. No scheduled modules, remote endpoints or external permissions appear in the manifest. No manifest or dependency changes were needed.
- The source guard, 48 tests, TypeScript, Vite and both SHA-256 checks passed. The Vite build reported two nonfatal module directive warnings from the existing icon library. No online audit ran.
- The packaged UI was exercised on loopback. The walkthrough covered a fresh empty workspace, draft validation and cancellation, search, sidebar navigation, simulation, readiness, a reopened condition during a review, Keep, the restricted view and sample reset. The layout was checked at desktop and phone widths. Earlier testing covered persistence. Saved decisions were left empty in the new preview.
- The privacy fix displays only the visible count when evidence is missing. It hides the progress bar and merges any number of inaccessible conditions into one generic row.
- The HTML package has pinned inline CSS and JavaScript and a policy blocking connections, other resources and form submissions. The local preview serves only the checksum-verified app at the root path on 127.0.0.1. Files, screenshots and demo material were never uploaded.
- Browser screenshots were inspected during testing. File export was blocked. Use the standalone walkthrough to inspect the recorded sample views. The browser checks used the app on loopback. Direct-file storage behavior and a narrated video remain unverified.

## Reproduce

With the installed dependencies, run `npm run verify:local`, then `npm run preview:local` if the preview is stopped. Open [the local app](http://127.0.0.1:4173/) and follow the [judge guide](judge-guide.md). See the [Devpost draft](devpost-draft.md) for the provisional submission text.
