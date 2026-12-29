[CmdletBinding()]
param(
    [string]$ProjectRoot = 'D:\EduFlow_AI_Phase8_Finance'
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath (Join-Path $ProjectRoot 'src\pages\AiAgentPage.tsx'))) {
    throw "EduFlow loyihasi topilmadi: $ProjectRoot"
}
if (-not (Test-Path -LiteralPath (Join-Path $ProjectRoot 'backend\prisma\schema.prisma'))) {
    throw "Backend Prisma schema topilmadi: $ProjectRoot"
}

$timestamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$backupRoot = "D:\EduFlow_Backups\Premium_AI_Automation_Phase1_$timestamp"
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null

$relativeFiles = @(
    'src\pages\AiAgentPage.tsx',
    'src\pages\AutomationsPage.tsx',
    'src\services\automations.ts',
    'backend\src\routes\automations.routes.ts',
    'backend\src\lib\audit-security.ts',
    'backend\prisma\schema.prisma',
    'backend\tests\audit-security.test.ts',
    'backend\prisma\migrations\20261229010000_automation_run_history_visibility\migration.sql'
)

foreach ($relative in $relativeFiles) {
    $source = Join-Path $PSScriptRoot $relative
    $destination = Join-Path $ProjectRoot $relative
    if (-not (Test-Path -LiteralPath $source)) {
        throw "Paket ichida fayl topilmadi: $relative"
    }

    if (Test-Path -LiteralPath $destination) {
        $backupDestination = Join-Path $backupRoot $relative
        $backupDirectory = Split-Path -Parent $backupDestination
        New-Item -ItemType Directory -Path $backupDirectory -Force | Out-Null
        Copy-Item -LiteralPath $destination -Destination $backupDestination -Force
    }

    $destinationDirectory = Split-Path -Parent $destination
    New-Item -ItemType Directory -Path $destinationDirectory -Force | Out-Null
    Copy-Item -LiteralPath $source -Destination $destination -Force
    Write-Host "Yangilandi: $relative" -ForegroundColor Green
}

Write-Host ''
Write-Host 'Premium AI + Automation UI Phase 1 fayllari joylandi.' -ForegroundColor Green
Write-Host "Backup: $backupRoot" -ForegroundColor Cyan
Write-Host 'Eslatma: .env, node_modules va ma’lumotlar bazasi o‘zgartirilmadi.' -ForegroundColor Yellow
Write-Host 'Yangi migrationni backend tekshiruvlaridan keyin alohida deploy qiling.' -ForegroundColor Yellow
