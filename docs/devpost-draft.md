# Continuity

**Elevator pitch** · A living decision ledger for Jira that ties release calls to evidence, conditions, and downstream work—so teams can see what changed, what is blocked, and what needs attention.

**Category** · Apps for Software Teams  
**Bonus** · Best apps with Teamwork Graph integration

## Inspiration

Release decisions are easy to record and hard to keep current. A go/no-go call can live in an issue comment while the work that would change it is tracked somewhere else. When teams cannot see the rationale, the open conditions, and the work those conditions block together, they either repeat old debates or ship with stale context.

## What it does

Continuity is a decision ledger inside Jira. A team records a decision against an anchor issue, explains why it was made, and lists the Jira issues that could change it. Continuity checks those conditions against current Jira status, then uses Atlassian Teamwork Graph to find work directly blocked by those conditions. People can review and accept affected work into the decision record, so downstream impact is explicit and persists with the decision.

In the live demo, a release decision is waiting on KAN-2, an open infrastructure validation issue. Teamwork Graph finds KAN-3, the launch runbook issue, as blocked by KAN-2. Accepting KAN-3 records it as affected work; the condition remains unmet until KAN-2 is done. Continuity does not write to or change Jira issues.

## How we built it

The app runs on Atlassian Forge with a React and TypeScript Custom UI. Forge resolvers handle authorized Jira and Teamwork Graph reads. Decisions and accepted impact are saved in Forge app storage. The Teamwork Graph query uses a registered persisted-query key kept in the production environment configuration. Jira access uses the signed-in user's context; decision content is associated with a hashed account identifier.

## Challenges we ran into

Teamwork Graph enforces a specific GraphQL operation-name format. Our first live request exposed that constraint in Forge logs; we corrected the operation name, removed the temporary diagnostics, redeployed, and verified the persisted Graph query in both development and production. We also verified that accepting impacted work changes only the Continuity record, not the underlying Jira issue or link.

## What we learned

A decision is more useful when its conditions are explicit and the graph of blocked work can be reviewed at the moment the decision is made. Separating Jira reads from app-owned decision storage let us build that workflow without silently modifying a team's issue data.

## Built for this demo

The Continuity Demo Jira project uses synthetic issues KAN-1, KAN-2, and KAN-3. The sample decision is intentionally waiting: KAN-2 is still To Do. This makes the dependency and the app's readiness state easy to inspect.

## Private preparation notes — leave out of the public project story

- A Devpost draft exists at `https://devpost.com/software/continuity-3bf7ka`. The name and elevator pitch are saved. The story above is drafted locally but has not been verified as saved in Devpost; the project-details step is incomplete because its required public video URL is missing. The project is not submitted.
- Stack tags to select: Atlassian Forge, Jira, Teamwork Graph, React, TypeScript.
- Verified app ID: `ari:cloud:ecosystem::app/9b5bb4fe-21ed-4585-858d-c06c2bee60db`.
- Production app page for the owner: `https://raghavmukherjee.atlassian.net/jira/apps/9b5bb4fe-21ed-4585-858d-c06c2bee60db/7ed67d21-f9e0-4c99-aea8-52f2f332824d`. This is not a public judge install/share link.
- The Codegeist challenge requires a public YouTube demo under five minutes. The offline concept video is not qualifying proof.
- A judge install link requires enabling public Forge distribution. The sharing form requires an actual support contact URL and a public privacy-policy URL. The privacy-policy draft is not published and must not be entered with its placeholder.
- The form asks for factual submitter details, country, project start date, whether the project predates 27 October 2026, and legal attestations. The local workspace has no Git history; do not guess the start date or attest eligibility on the user's behalf.
- User waived the former $0 rule after learning Forge overages are possible and no hard $0 cap exists. Keep calls bounded; do not use Rovo/LLM credits or paid third-party APIs.
- Marketplace is not the selected bonus. Do not imply a Marketplace listing or review ticket exists.

### Ready-to-paste answers for the remaining technical fields

**How the project meets the main technology requirement**

> Continuity is a Jira global page built on Atlassian Forge with a React and TypeScript Custom UI and Forge resolver. Jira issue status and visibility are read in the signed-in user's context. When a decision owner asks, the resolver calls a registered Teamwork Graph persisted query to find direct Jira Blocks relationships, then rechecks each suggested issue through Jira. Forge app storage holds the decision record and accepted affected-work references. Continuity never creates or modifies Jira issues. Rovo, Forge LLMs, and Atlassian MCP are not used.

**Category explanation — Apps for Software Teams**

> Software teams need a reliable way to preserve why a release decision was made and what work should trigger a revisit. Continuity ties the decision to explicit Jira conditions and affected downstream work, then uses current Jira status and Teamwork Graph dependencies to surface what needs attention without changing Jira issues.

**Forge experience**

> Forge kept the workflow close to Jira: resolver reads run as the current user, while Forge storage holds app-owned decision history. Teamwork Graph made it possible to discover blockers without maintaining a separate dependency database. The main challenge was getting the live persisted query right across environments; Forge's operation-name rules and per-environment query-key configuration surfaced during production verification. The next improvement would be broader automated testing across user roles and permission states. No Forge LLM usage was enabled.

**AI tools**

> OpenAI Codex and ChatGPT were used for planning, implementation, code review, troubleshooting, and local test preparation. The app does not call Rovo, Forge LLM APIs, or an external model API.

**Judge setup instructions**

> Install the app into a Jira site as an Atlassian admin and grant the requested Jira read, Teamwork Graph read, and Forge storage permissions. Each installation has its own workspace; the author's KAN demo data is not copied into a judge's site. In the judge site, create a small team-managed Jira project and three synthetic issues: a release decision anchor, an open condition (for example, infrastructure validation), and downstream work (for example, a launch runbook). Add a Jira Blocks link from the open condition to the downstream issue. In Continuity, create a decision on the anchor, add the open condition, then use **Find Jira blockers** and add the returned downstream issue as affected work. Reload to verify the accepted impact persists and readiness remains waiting while the condition is open. The app does not change the underlying Jira issues or link. No credentials are shared or needed.
