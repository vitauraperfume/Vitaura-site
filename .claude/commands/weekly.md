---
description: Plan, create, deploy and draft next week's Vitaura posts for approval
---
Run the weekly Vitaura content workflow, following `CLAUDE.md`.

1. Check that the Metricool MCP connection is available. If it is not, stop and tell the owner to connect it; do not guess or use another account.
2. In Metricool, inspect existing upcoming posts and find five free future slots over the next seven days, using Asia/Dubai time. Do not overwrite or move existing posts.
3. Plan a varied week that includes at least one Reel/video and one carousel, plus single-image posts. Rotate MARIVA, AURIS, brand/lifestyle, and useful ordering or delivery information. Check `captions_week1.txt`, `captions_week2.txt`, and visible Metricool history to avoid repeating recent content.
4. Ask the `designer` agent to create original media using real repository photos and the existing root-level scripts. Ask the `copywriter` agent for human, fact-checked captions and alt text.
5. Ask the `scheduler` agent to publish the media files to GitHub Pages and confirm every public media URL works. Then create Metricool drafts for the selected future slots. Every post must remain a draft.
6. Show a review table with date/time, platforms, format, caption, media preview link(s), and the Metricool draft identifier if available. Clearly state that nothing has been scheduled or published.
7. Stop and wait for the owner's explicit approval of these specific drafts. Never treat approval of one post or week as approval of future content. Only after approval, ask the `scheduler` agent to schedule the approved drafts; do not publish immediately.
