$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (Test-Path -LiteralPath '.env') {
    Write-Host 'Eine .env existiert bereits. Bearbeite sie lokal, wenn du den Token ersetzen willst.'
    exit 0
}
$botSecret = Read-Host 'Discord BOT-Token (wird nicht angezeigt; niemals den Account-Token verwenden)' -AsSecureString
$botSecretPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($botSecret)
try {
    $botSecretText = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($botSecretPointer)
    if ($botSecretText -notmatch '^[A-Za-z0-9_.-]+$') { throw 'Tokenformat ungueltig.' }
    $botConfig = Get-Content -LiteralPath '.env.example' -Raw -Encoding UTF8
    $botConfig = $botConfig.Replace('DISCORD_TOKEN=', 'DISCORD_TOKEN=' + $botSecretText)
    [IO.File]::WriteAllText((Join-Path $PSScriptRoot '.env'), $botConfig, [Text.UTF8Encoding]::new($false))
    Write-Host 'Token lokal in .env gespeichert (Git-ignoriert). Du kannst den Bot mit start.ps1 starten.'
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($botSecretPointer)
    $botSecretText = $null
    $botConfig = $null
    $botSecret.Dispose()
}
