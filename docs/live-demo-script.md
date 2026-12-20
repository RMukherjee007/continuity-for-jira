# Continuity · Live Forge demo

**Target length:** 2–3 minutes. Record from the installed production Forge app and use only the synthetic `Continuity Demo` Jira records. The same end-to-end path has been verified in development and production.

## Demo path

1. Open Continuity from Jira. Show the saved decision **Hold release until infrastructure validation is complete**, its KAN-1 anchor, and **Waiting · 0 of 1 met**.
2. Open **Find Jira blockers**. Explain that Continuity queries one-hop outgoing Jira Blocks relationships through the persisted Teamwork Graph query, then checks each candidate through Jira as the current user.
3. Show **KAN-2 blocks KAN-3 · Update the launch runbook**. Choose **Add as affected**. Point out that KAN-3 appears under affected work, the decision is saved as revision 2, and readiness remains **0 of 1 met**.
4. Reload the Forge page. Show the decision and accepted affected issue still present.
5. Open KAN-2 in Jira. Show that it remains **To Do** and still has the original **blocks** relationship to KAN-3. Explain that accepting a suggestion writes to Continuity only; it never changes Jira issues.
6. Close with the product point: the decision record connects the original rationale to the work that can change it, while a person—not issue completion or an AI—decides when to revisit the decision.

## Recording checks

- Use a real screen recording of the production Forge page inside Jira. Keep the app and relevant issue keys visible; avoid showing personal account details or unrelated tabs. Do not splice in the offline concept video as if it were live footage.
- Keep the complete public video under five minutes and enable English captions.
- Use the public, non-sensitive synthetic issues only. Keep browser notifications and personal account details out of the frame.
- The offline simulation, local MCP panel, and Reviewer are not live integrations. Do not describe them as Atlassian MCP, Rovo, or live Jira actions.
- Claim the Teamwork Graph bonus only while the live result, accepted suggestion, persistence after reload, and unchanged Jira state are visible in the recording. The public judge share link is not enabled yet; verify it before publishing instructions.
