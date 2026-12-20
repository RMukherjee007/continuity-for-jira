# Continuity privacy notice

Continuity for Jira · Codegeist 2026

**Last updated:** 20 December 2026

## Data Continuity uses

Continuity runs in Jira and uses the permissions of the person currently using the app. It reads Jira issue keys and numeric IDs, summaries, and statuses to show the selected decision evidence and to recheck access before changes. Teamwork Graph is called only when the user chooses **Find Jira blockers**. Each suggested issue is checked again through Jira before it is shown.

## Data stored

Decision records are stored in Forge key-value storage scoped to the Jira site. A record may include the decision title and rationale, date, condition and affected-work issue references, condition explanations, observed status checkpoints, review summary and brief, and review outcome. Continuity derives a SHA-256 digest from the Atlassian account ID to identify the record owner; it does not store the raw account ID. Continuity does not store passwords, API tokens, full Jira issue descriptions, or Jira issue summaries returned only for display.

Forge storage is shared by users of the same app installation. Jira visibility is checked as the current user; inaccessible issues are not used to report readiness or expose restricted history. The app does not send decision data to an external analytics, advertising, AI, or other third-party service. The local offline edition stores its separate sample data in that browser and is not part of the live Forge workspace.

## Use and sharing

Data is used to display a decision, recheck its Jira evidence, and preserve the decision history for users of that app installation. Continuity does not create, edit, or transition Jira issues. It does not sell or share decision data with third parties.

## Retention and deletion

This prototype does not currently provide a self-service delete control. An administrator can remove the app, but uninstall does not immediately erase Forge-hosted data: Atlassian currently soft-deletes and retains it for 28 days after uninstall. Reinstallation creates a separate installation and does not automatically restore the old data. See Atlassian's current [Forge storage data-lifecycle guidance](https://developer.atlassian.com/platform/forge/storage-reference/hosted-storage-data-lifecycle/).

## Support and privacy requests

For help, questions or deletion requests, email [mukherjeeraghav05@gmail.com](mailto:mukherjeeraghav05@gmail.com). Please omit passwords, tokens and confidential issue content.
