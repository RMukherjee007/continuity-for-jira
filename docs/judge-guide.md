# Try the offline Continuity edition

This guide covers only the local browser prototype. For the live Jira installation workflow, use the [verified Forge demo script](live-demo-script.md). The public judge install link is still awaiting Forge distribution setup.

Open [Continuity.html](../release/Continuity.html) in a modern desktop browser. The sample runs offline without a login, CLI, AI client or setup. All names, work items and relationships in this demonstration are fictional. No activity reaches Jira.

## Should Maya reconsider the launch?

1. Start in **Sample** as Maya. Select **Reset sample** if needed. LAUNCH-14 is waiting. Infrastructure and payments are complete, but LEGAL-42 is open.
2. Choose **What if?** and preview completing LEGAL-42. The projection shows 3 of 3. Select **Exit simulation** and confirm the real count stays at 2 of 3.
3. Select **Mark done** beside LEGAL-42. The status becomes **Ready for review** and the owner can start a review. Open the newest entry under **Activity** to inspect the change from 2/3 to 3/3. Return with **Back to current**.
4. Choose **Start decision review**, read the evidence and select **Create local review**. Reopen PAY-103. The existing review stays linked and flags the change.
5. Select **Open review**. Keep the decision, enter “Payments reopened during review. Check regional support again.” and pick a future review date. Select **Record outcome**. Open the newest entry under **Activity** to find the rationale and the evidence at that time.
6. Select the avatar at the top right and switch to Alex. Look for **Needs evidence**. The restricted key and total disappear. Reset the sample to restore Maya and the original checkpoints.

## Optional checks

- **Reviewer** answers fixed questions from the current local workspace. In **MCP tools**, run **check-decision** for PAY-103. Inspect the local request and response. The simulation uses no external clients.
- **Discover related work** shows a fictional blocking link from INFRA-87 to QA-33. Add QA-33 as affected work. Readiness stays at 2 of 3.
- **My decisions** starts empty on a fresh browser origin. Choose **Create**, enter a title and reason, choose API-20 as the anchor and API-21 as the condition, and supply a reason for the condition. Save and mark it done. Reload in the same browser and confirm the evidence remains. Resetting Sample leaves saved decisions intact.

The last check writes to browser storage. Some browsers restrict IndexedDB when opening files directly. For repeatable persistence use the same loopback preview address each time. The two identities are demonstration controls. Use fictional data only. This walkthrough is not a substitute for the production Forge demo and does not verify Jira permissions.
