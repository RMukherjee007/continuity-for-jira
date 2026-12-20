# Continuity · Offline product walkthrough

[Watch the narrated concept](../release/media/Continuity.mp4) · [Captions](../release/media/Continuity.srt) · [Replay the five sample views](../release/Walkthrough.html)

This script is for a screen recording of the local prototype. It takes about 2 minutes 40 seconds. The Atlassian issue keys, people, transitions, graph relationships and reviews are fictional. Keep the visible **Local only** and **Local simulation** labels in the recording. This video can explain the product and show the prototype. It does not demonstrate a live Forge installation or satisfy the hackathon's installation and live project proof requirements.

| Time | Screen action | Narration |
|---|---|---|
| 0:00–0:18 | Open Sample as Maya. Point to LAUNCH-14 and the 2 of 3 conditions. | “A launch was postponed for three specific reasons. Infrastructure and payments are finished. Legal is still open. In a busy team, that last change can happen weeks after the decision. Who remembers to revisit it?” |
| 0:18–0:39 | Show the rationale, three conditions, affected work and activity. | “Continuity records the original reason beside the work that could change it. The website and support playbook are related, but they don’t decide readiness. Keeping those links separate stops extra context from changing the decision rule.” |
| 0:39–0:57 | Open **What if?**, preview LEGAL-42 completing, then exit. | “Maya can preview the consequence without changing the record. The projection reaches three of three. Close it and the actual decision stays at two of three.” |
| 0:57–1:16 | Mark LEGAL-42 done. Open the latest Activity entry. | “Now the sample records the change and when it was first observed. Three completed issues make the decision ready for a human review. They don’t approve the launch. A ticket marked Done could even represent cancelled work.” |
| 1:16–1:38 | Start the review. Read the brief and create the local review. | “The review carries the reason, current conditions and affected work into one place. Maya checks that summary before recording it. This prototype creates a local review record. It doesn’t create a Jira issue.” |
| 1:38–2:02 | Reopen PAY-103 while review is active. Open the review and point to the warning. | “Then payments reopens while the review is still active. This is the important edge case. The review remains linked, and Continuity warns Maya that its evidence changed before she records an outcome.” |
| 2:02–2:23 | Keep the decision, add QA-33, enter a reason and record the outcome. | “Maya keeps the delay, explains why and adds a reconnect check. The activity retains both the earlier evidence and the new condition, so the next person can understand the decision without rebuilding the timeline.” |
| 2:23–2:38 | Switch to Alex and show Needs evidence, then reset. | “Alex can’t see the restricted legal issue. Continuity withholds the readiness total and restricted history. Missing evidence stays unresolved until access is checked.” |
| 2:38–2:45 | End on the decision and activity. | “Continuity keeps the reasons behind a decision connected to the moment a team should take another look.” |

## Recording notes

- Reset Sample before recording. Use only the fictional data above. Leave the local-only labels visible.
- Keep the browser at a readable desktop width. Move the pointer deliberately and pause briefly after each action so the viewer can read the status and activity entry.
- Record the full screen workflow. The illustrated concept video and five-scene HTML playback are useful previews, but they do not replace footage of the interactive application.
- Add English captions, check narration against the screen and keep a clean copy without cursor movement over important text.
- For the current Forge submission, make a separate video using only the verified production path in [live-demo-script.md](live-demo-script.md). Do not splice this offline walkthrough into footage presented as live Jira, Forge, or Teamwork Graph behavior.

## Separate production recording

The installed production Forge app has a separately verified save/read and Teamwork Graph workflow. Use [the live Forge demo script](live-demo-script.md) for that recording. The offline UI's Reviewer and local MCP panel remain simulations; Continuity does not include a Rovo agent or Forge MCP server. Do not describe those simulations as live Atlassian integrations.
