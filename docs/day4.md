# Day 4 · Local integration rehearsal

> Historical offline rehearsal. Its simulated Reviewer, local JSON-RPC, fixture graph and zero-spend notes do not describe the live Forge app. See [production readiness](production-readiness.md) for current integration state.

Use the existing dependencies in `continuity`. Run `npm test`, `npm run build` and `npm run dev` in that order. If the preview is already running, reuse it. This walkthrough exercises the offline sample only.

## Four-minute walkthrough

| Target time | Action and expected result |
|---|---|
| 0:00–0:30 | Open [Sample](http://127.0.0.1:5173/#sample) as Maya and reset. Show the launch decision at 2/3, then preview LEGAL-42 with **What if?**. Close without changing it. |
| 0:30–1:00 | Open **Reviewer** and check LAUNCH-14. PAY-103 reached Done and LEGAL-42 remains open. The response comes from the current local records. |
| 1:00–1:40 | In **MCP tools**, list the tools. Check PAY-103, expand **Request and response** and point to LAUNCH-14. API-20 has no matches in the initial sample. |
| 1:40–2:10 | Close and choose **Discover related work**. Disable relationships to demonstrate fallback. Re-enable and add QA-33, blocked by INFRA-87. The count remains 2/3. |
| 2:10–2:50 | Complete LEGAL-42. Run **find-reviewable** for LAUNCH in the MCP panel. LAUNCH-14 now has 3/3. A human still decides. |
| 2:50–3:20 | Switch to Alex. Check LAUNCH-14 again. The result says **Needs evidence** and omits the restricted key and total even in the expanded JSON. |
| 3:20–4:00 | Return to Maya, open a review and record a reasoned outcome. Replay the evidence, then reset the sample. |

The times are narration targets. The automated Day 4 browser check took about 22 seconds from opening Reviewer through the restricted JSON check, excluding narration and the Day 3 review steps. Run `npm test` to repeat the assertions in [the integration tests](../tests/integrations.test.ts).

## Scope and evidence

- **Reviewer** uses two fixed questions and deterministic answers. Both actions read a fresh local snapshot for the selected simulated user. Project results cap at five visible ready decisions. Issue checks include active anchor, condition and affected references. Relative Jira paths are inert data.
- **MCP tools** exercises in-process JSON-RPC discovery and calls. It has no transport, authentication handshake or third-party client. The user comes from the local workspace selector.
- **Related work** in this historical rehearsal is sample-only. Fictional one-hop edges use the same response decoder as the then-dormant Graph adapter. The later live Forge app calls a registered persisted query; its real results still need verification. Confirmed additions use the existing owner and revision checked edit path. Only explicitly saved affected links appear in subsequent decision checks.
- **Historical limitation** — This local rehearsal did not validate live agent, MCP client or Graph behavior. The later Forge implementation has a registered Teamwork Graph query, but its live result and acceptance flow are pending synthetic test issues. Do not use this offline rehearsal as proof of the bonus integration.
