# Setup on Windows (about 20 minutes, once)

1. **Install Claude Code.** Open PowerShell and run:  `irm https://claude.ai/install.ps1 | iex`
   (Details: https://code.claude.com/docs/en/overview . Git for Windows is recommended. A paid Claude plan is required.)
2. **Unzip this kit** to a simple folder, e.g. `C:\Vitaura`. Open PowerShell there:  `cd C:\Vitaura\vitaura-marketing`  then run  `claude`  and log in.
3. **Tell Claude Code:** "Read CLAUDE.md and README_SETUP.md. Install anything missing: Python, Pillow and ffmpeg. Ask before each install." (It can use winget.)
4. **Connect Metricool:** in PowerShell run  `claude mcp add --transport http metricool https://ai.metricool.com/mcp`  then inside Claude Code type  `/mcp`  and follow the login for Metricool.
5. **Set up free hosting (GitHub Pages), once.** Make a free account at github.com. Then tell Claude Code: "Install git and the GitHub CLI, log me in with `gh auth login`, create a PUBLIC repo called vitaura-site from this folder, push everything, and turn on GitHub Pages for the main branch. Tell me my BASE_URL and put it in CLAUDE.md." Netlify is out of credits, so we no longer use it.
6. **Test:** in Claude Code type  `/weekly`  . It will make the media, deploy, create DRAFT posts in Metricool and show you a table. Check Metricool, then reply "approve".

Safety: nothing publishes without your approval. Never paste passwords into Claude Code. Use two-factor login everywhere.
Note: this kit was prepared in a chat and not tested on your computer. If a step fails, paste the error into Claude Code and it will fix it.
