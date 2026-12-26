# Publish site/ (including site/media) to GitHub Pages by pushing to GitHub. One-time setup is in README_SETUP.md.
Set-Location (Split-Path -Parent $PSScriptRoot)
git add -A
git commit -m ("Update Vitaura media " + (Get-Date -Format yyyy-MM-dd))
git push
