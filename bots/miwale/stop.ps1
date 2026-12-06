$ErrorActionPreference = 'Stop'
$botRuntime = Join-Path $PSScriptRoot 'data/runtime.json'
if (!(Test-Path -LiteralPath $botRuntime)) { Write-Host 'Kein registrierter Hintergrundprozess.'; exit 0 }
$botInfo = Get-Content -LiteralPath $botRuntime -Raw | ConvertFrom-Json
$botEntry = Join-Path $PSScriptRoot 'src/index.mjs'
$botRunning = Get-CimInstance Win32_Process -Filter "ProcessId=$($botInfo.pid)" -ErrorAction SilentlyContinue
if ($botRunning) {
    if (!$botRunning.CommandLine -or !$botRunning.CommandLine.Contains($botEntry) -or $botRunning.Name -ne 'node.exe') { throw 'PID gehoert nicht zum erwarteten Bot; Prozess wird nicht beendet.' }
    Stop-Process -Id $botInfo.pid
}
Remove-Item -LiteralPath $botRuntime
Write-Host 'Bot gestoppt. Daten bleiben erhalten.'
