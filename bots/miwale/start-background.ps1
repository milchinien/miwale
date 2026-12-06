$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (!(Test-Path -LiteralPath '.env')) { throw 'Bot-Token fehlt. Zuerst configure.ps1 ausfuehren.' }
$botEntry = Join-Path $PSScriptRoot 'src/index.mjs'
$botRuntime = Join-Path $PSScriptRoot 'data/runtime.json'
if (Test-Path -LiteralPath $botRuntime) {
    $botPrevious = Get-Content -LiteralPath $botRuntime -Raw | ConvertFrom-Json
    $botRunning = Get-CimInstance Win32_Process -Filter "ProcessId=$($botPrevious.pid)" -ErrorAction SilentlyContinue
    if ($botRunning -and $botRunning.CommandLine.Contains($botEntry)) {
        Write-Host "Bot laeuft bereits (PID $($botPrevious.pid))."
        exit 0
    }
}
New-Item -ItemType Directory -Path 'data','logs' -Force | Out-Null
$botNode = (Get-Command node).Source
$botProcess = Start-Process -FilePath $botNode -ArgumentList @('--env-file=.env', ('"' + $botEntry + '"')) -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -RedirectStandardOutput (Join-Path $PSScriptRoot 'logs/bot.log') -RedirectStandardError (Join-Path $PSScriptRoot 'logs/error.log') -PassThru
@{pid=$botProcess.Id;entry=$botEntry;started=(Get-Date).ToString('o')} | ConvertTo-Json | Set-Content -LiteralPath $botRuntime -Encoding UTF8
Start-Sleep -Seconds 4
$botProcess.Refresh()
if ($botProcess.HasExited) { throw 'Bot konnte nicht starten. Siehe logs/error.log.' }
Write-Host "Bot laeuft im Hintergrund (PID $($botProcess.Id)). Beenden: stop.ps1. Autostart-Verknuepfung startet ihn bei der Windows-Anmeldung."
