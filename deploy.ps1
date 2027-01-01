# Publish only generated media to the existing GitHub Pages repository.
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

git rev-parse --show-toplevel *> $null
if ($LASTEXITCODE -ne 0) {
    throw "This folder is not a Git repository. See README_SETUP.md."
}

git diff --cached --quiet
if ($LASTEXITCODE -eq 1) {
    throw "Other changes are already staged. Commit or unstage them before deploying media."
}
if ($LASTEXITCODE -gt 1) {
    throw "Could not inspect staged changes."
}

git add -- media/
if ($LASTEXITCODE -ne 0) {
    throw "Could not stage files in media/."
}

git diff --cached --quiet
if ($LASTEXITCODE -eq 0) {
    Write-Host "No new media files to deploy."
    exit 0
}
if ($LASTEXITCODE -gt 1) {
    throw "Could not inspect staged media."
}

git commit -m ("Publish Vitaura media " + (Get-Date -Format yyyy-MM-dd))
if ($LASTEXITCODE -ne 0) {
    throw "Could not commit media."
}

git push
if ($LASTEXITCODE -ne 0) {
    throw "Could not push media to GitHub."
}
