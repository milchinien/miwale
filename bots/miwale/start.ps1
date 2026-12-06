$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (!(Test-Path -LiteralPath '.env')) { throw 'Zuerst configure.ps1 ausfuehren und den Bot-Token lokal eingeben.' }
if (!(Test-Path -LiteralPath 'node_modules/discord.js')) { throw 'Zuerst npm ci in diesem Ordner ausfuehren.' }
& node --env-file=.env src/index.mjs
exit $LASTEXITCODE
