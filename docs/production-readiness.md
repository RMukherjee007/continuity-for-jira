# Live, production and submission readiness

## Current disposition · 19 December 2026

The live Forge app is implemented, deployed to both environments, installed on the owner's Jira site, and verified end to end against an isolated synthetic project. Development is **4.2.0**; production is **2.1.0**. The production install works for the owner. Developer Console distribution remains **Not sharing**, so there is no public judge installation link yet.

The production Teamwork Graph path is verified: Continuity found `KAN-2 blocks KAN-3`, accepted KAN-3 as affected work, saved revision 2, and restored it after reload. The decision stayed **Waiting · 0 of 1 met** because KAN-2 remains To Do. The app did not alter KAN-2 or the Jira Blocks relationship. The same flow was verified in development.

A Devpost draft named **Continuity** is open under the signed-in account. Its project name and elevator pitch are saved; its project story has been drafted. It is not submitted. No qualifying public YouTube demo has been recorded or uploaded. Marketplace is not the selected bonus path.

The user explicitly waived the former $0 spending restriction after learning that Forge overages can be billed and Atlassian offers no hard $0 cap. Keep Forge requests bounded. Do not use Rovo/LLM credits or paid third-party services; those were not separately authorized. Do not add a payment method, change billing, or accept new terms.

## Live architecture and evidence

- Forge app id: `ari:cloud:ecosystem::app/9b5bb4fe-21ed-4585-858d-c06c2bee60db`.
- Development version **4.2.0**, environment `bc7edd16-5eb1-4b0d-8d98-90109a40e6a3`.
- Production version **2.1.0**, environment `7ed67d21-f9e0-4c99-aea8-52f2f332824d`.
- Production Jira app page for the owner: `https://raghavmukherjee.atlassian.net/jira/apps/9b5bb4fe-21ed-4585-858d-c06c2bee60db/7ed67d21-f9e0-4c99-aea8-52f2f332824d`. This is not the public judge-sharing link.
- Synthetic Jira project: **Continuity Demo**, key **KAN**. Issues: KAN-1 anchors the release decision; KAN-2 is the open infrastructure validation condition; KAN-3 is the launch runbook blocked by KAN-2.
- Scopes: `read:jira-work`, `read:graph:issue:jira`, `storage:app`. Jira reads use the signed-in user. Decision records use site-scoped Forge storage and actor validation. The app does not create, edit or transition Jira issues.
- Teamwork Graph query `continuity-direct-blockers-v1` uses registered persisted query key `13b739af-8793-43f3-8eb4-e8373d673b8e`; `CONTINUITY_TWG_BLOCKED_QUERY_KEY` is configured in development and production. Suggestions are rechecked through Jira and only enter the Continuity record after owner acceptance.
- Development and production Forge storage are separate. The synthetic decision was deliberately created in each environment for independent verification.
- The offline Reviewer and JSON-RPC/MCP panels are deterministic local simulations, not an Atlassian MCP client or Rovo integration. Rovo and external AI are not enabled.

`npm run verify:local` passed **70 tests**, strict TypeScript, Forge UI build, offline build/replay and project guard after the Graph operation-name fix. Forge lint passed during deployment. Two nonfatal Lucide `use client` warnings remain. Local tests do not prove production billing, cross-user permissions, or marketplace readiness.

## Cost and operational constraints

The 17–18 December 2026 console and billing review is historical. It showed zero usage and no payment methods in the observed accounts, but neither observation is a current balance check or a spending cap. Forge usage is metered across environments and installations. Local guards and usage alerts cannot stop overages. See [historical billing evidence](../../CONTINUITY_HANDOFF.md#5-cloud-and-billing-evidence--historical-snapshot-only), [Forge pricing](https://developer.atlassian.com/platform/forge/forge-platform-pricing/) and [Developer Space billing](https://developer.atlassian.com/platform/forge/developer-space/billing-for-developer-spaces/).

Do not describe the current app as guaranteed free. The user accepted possible overage charges. Keep tests and live calls bounded; avoid optional AI credits and paid services.

## Codegeist requirements and remaining gates

The [official Codegeist challenge](https://codegeist2026.devpost.com/) requires a working Forge project, judge installation instructions/link, written description, category and bonus selection, technology explanation, and a public YouTube video under five minutes. At most one bonus prize may be selected. Continuity targets **Apps for Software Teams** and the **Teamwork Graph** bonus.

1. **Public Forge sharing.** The production app is deployed and installed for the owner, but console distribution is still Not sharing. The sharing form requires a public support contact URL, privacy-policy URL, and an accurate personal-data declaration. Enabling public sharing expands access to a production app with Jira read, Graph read and app-storage permissions. Stop immediately before that change and obtain action-time confirmation.
2. **Public privacy and support URLs.** `privacy-policy.md` is a draft with a contact placeholder. Do not publish or enter a placeholder. Provide a real support URL/contact and host the policy at a public URL; accurately declare that the app stores decision data associated with a hashed account identifier.
3. **Public demo video.** Record the live production workflow with only synthetic Jira issues. Keep it below five minutes, public on YouTube, and clearly show the Graph result, accepted affected work, persistent decision and unchanged Jira issue/link. The offline concept video does not qualify.
4. **Devpost form.** The draft project name and elevator pitch are saved. Fill the project story, stack tags, demo URL, installation link, app ID, category, Teamwork Graph bonus, Forge explanation and judge instructions. The form also asks for submitter type, country, project start date, project age, a Forge survey and legal eligibility declarations. Answer factual/legal attestations only with the user's confirmation; do not infer them.
5. **Final submit.** Submit after the required video and judge access work. The user has authorized completing the submission; preserve truthful limitations in the entry.

## Outstanding risks

- Owner-level production flow is verified; independent user roles, issue permission loss, and broader concurrency are not.
- There is no public judge install link until distribution is enabled.
- No qualifying public YouTube demo exists yet.
- The Devpost draft is incomplete and not submitted. Project start date and legal eligibility answers require user-supplied facts.
- No provider-side hard $0 cap exists. The user waived the earlier $0 rule; overage risk remains.
- FSRT/OpenGrep and dependency/secret scans were not run. Do not claim an automated security clearance.
- No Marketplace listing/review ticket exists; Marketplace is not part of the chosen single-bonus strategy.
