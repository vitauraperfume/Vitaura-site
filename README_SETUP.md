# Vitaura content workflow setup (Windows)

This workflow belongs to the existing `vitauraperfume/Vitaura-site` repository. It does not use the separate local `studio.html` project, and it does not create another website or GitHub repository.

1. **Clone this repository.** Install GitHub Desktop and sign in with a GitHub account that can update `vitauraperfume/Vitaura-site`. Choose **File → Clone repository → URL**, enter `https://github.com/vitauraperfume/Vitaura-site.git`, and select a folder such as `C:\Vitaura-site`. A Git clone is required to publish media; downloading a ZIP will not work. Do not replace or mix this folder with your existing `Default Project` studio folder.
2. **Install and open Claude Code.** Follow the official Claude Code installation instructions at `https://code.claude.com/docs/en/overview`. In GitHub Desktop choose **Repository → Show in Explorer**. In the folder window, click the address bar, type `powershell`, and press Enter. In PowerShell run `claude` and sign in.
3. **Connect Metricool.** This repository includes a project MCP connection at `.mcp.json`. In Claude Code, type `/mcp` and complete Metricool's authorization prompt. Approve the project connection only if the server shown is `https://ai.metricool.com/mcp`. Never paste passwords, access tokens, or app secrets into chat.
4. **Install media tools if needed.** The poster script needs Python and Pillow; the Reel script also needs ffmpeg. Ask Claude Code to check which are missing and help install only those. Do not install anything it cannot identify.
5. **Create a draft week.** In Claude Code, type `/weekly`. The agents create media in `media/`, publish those media files to this existing GitHub Pages site so Metricool can access them, and create Metricool drafts. Confirm the account names, captions, media, and times in the review table. Nothing is scheduled until you explicitly approve those exact drafts.
6. **Approve when ready.** After reviewing the drafts, tell Claude Code to schedule the approved drafts. It must schedule only those drafts for the future times shown; it must not publish them immediately.

The live website is `https://vitauraperfume.github.io/Vitaura-site/`. Its privacy policy is `https://vitauraperfume.github.io/Vitaura-site/privacy.html` and its data-deletion page is `https://vitauraperfume.github.io/Vitaura-site/data-deletion.html`.

This is a manually started weekly workflow, not a background service. Metricool authorization and connected social accounts are required; this repository cannot connect accounts on your behalf. The website is static GitHub Pages; it cannot host the separate Node-based studio backend.

GitHub Pages hosting is free. Claude Code may require a paid plan or API billing, and Metricool features depend on the account's plan; check their current terms before using the workflow.
