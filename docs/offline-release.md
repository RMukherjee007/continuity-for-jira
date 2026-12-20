# Continuity · Offline release

**Offline package snapshot · Build 1e12ca2d58da** · The interactive program, replay and media all use fictional issues. The interactive UI only runs from loopback or a local file and refuses remote origins. This package is separate from the active Forge app described in [production readiness](production-readiness.md) and the [project handoff](../../CONTINUITY_HANDOFF.md). Its historical manifest description below does not describe today's deployed Forge manifest. None of these offline assets is an installation link.

## Open the package

1. Open [Continuity](../release/Continuity.html) in a modern browser. Start in **Sample** as Maya. For the shortest test, choose **Mark done** beside LEGAL-42. The count changes from 2/3 to 3/3 and the owner can review.
2. Follow the [judge guide](judge-guide.md) for the complete workflow. The browser’s local database is separate from the sample. On browsers that restrict storage for local files, use the loopback preview for saved decisions.
3. Watch the [40-second illustrated concept](../release/media/Continuity.mp4) or play the [five-scene React walkthrough](../release/Walkthrough.html). The concept has local synthetic narration and visible captions. [SRT captions](../release/media/Continuity.srt) are included separately.
4. Inspect the actual component layouts as static HTML at [waiting](../release/screens/01.html), [ready](../release/screens/02.html), [in review](../release/screens/03.html), [payment reopened](../release/screens/04.html), and [outcome](../release/screens/05.html). Controls are intentionally inactive in these views. The PNG panels illustrate the same states.
5. Review the [Devpost draft](devpost-draft.md), [recording script](demo-script.md) and [Marketplace materials](marketplace.md). Keep them private until the live claims and public links are verified.

## What passed

- Historical package validation reported 67 tests, strict TypeScript, Vite build, static-only manifest and origin-gate checks, and Forge manifest schema validation. Later live integration work has 70 passing tests; see the handoff for the current validation record. The existing icon dependency produced two nonfatal directive warnings.
- The browser rehearsal covered the last observed change, the resolution warning, review creation, reopening a payment issue, redaction, sample reset and widths of 375 and 1280 pixels. The interactive app was checked via loopback. Direct-file storage varies by browser.
- A separate adapter test used only in-memory Jira-shaped data and versioned records. It covered create, edit, current evidence, permissions, isolation, rate limits, timeout, retry, stale writes, prepare, cancel, failed link recovery, attach and outcome. The Forge edition now uses live Jira/KVS adapters; the offline UI continues to use browser and sample repositories and does not call those adapters.
- The inbox shows ten entries per page. An in-memory benchmark projecting 500 simulated decisions with shared issue IDs over 25 runs on the development Mac measured about 1.8 ms median and 4.8 ms at the 95th percentile. This measures the decision projection only. The mock loads the full collection before paging. Real storage, product latency and browser rendering are excluded.
- The media check verified one video track, one audio track, a 40-second duration and five decodable scenes. The graphics are illustrations derived from the sample. The UI stills are HTML. Installed-app screenshots and a live recording remain outstanding.
- See the [focused security report](../security-audit-artifacts/offline-review.md) for limitations. The app's spending guard is a local check. It cannot inspect provider billing or limit other software.

## Release gates

This offline release has no live Jira workflow, real identity or tenant storage. The separate Forge app is deployed to development 4.2.0 and production 2.1.0; its save/read, persisted Teamwork Graph result, accepted affected work, reload persistence and unchanged Jira issue state have been verified against the synthetic KAN project. Public Forge sharing is not enabled yet. There is no qualifying public demo video or submitted Devpost entry. The user waived the former zero-spend restriction and accepted possible Forge overages; no hard $0 cap exists. See [production readiness](production-readiness.md) for the remaining live gates.
