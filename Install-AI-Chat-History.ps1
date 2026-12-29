[CmdletBinding()]
param(
    [string]$ProjectRoot = 'D:\EduFlow_AI_Phase8_Finance'
)

$ErrorActionPreference = 'Stop'
$backendRoot = Join-Path $ProjectRoot 'backend'
$pagePath = Join-Path $ProjectRoot 'src\pages\AiAgentPage.tsx'
$clientServicePath = Join-Path $ProjectRoot 'src\services\ai-agent.ts'
$routePath = Join-Path $backendRoot 'src\routes\ai-agent.routes.ts'
$historyServicePath = Join-Path $backendRoot 'src\services\ai-agent-history.service.ts'

foreach ($required in @($pagePath, $clientServicePath, $routePath, (Join-Path $backendRoot 'prisma\schema.prisma'))) {
    if (-not (Test-Path -LiteralPath $required)) {
        throw "EduFlow fayli topilmadi: $required"
    }
}

$routeText = [System.IO.File]::ReadAllText($routePath)
$importMarker = "import { getAiAgentOverview, getDemoConversation, processEnrollmentMessage, testAiAgentConnection, updateAiAgentSettings } from '../services/ai-agent.service.js';"
$routeMarker = "router.get('/conversations/:id', async (req, res, next) => {"
$hasImport = $routeText.Contains("from '../services/ai-agent-history.service.js';")
$hasListRoute = $routeText.Contains("router.get('/conversations', async (req, res, next) => {")
if (-not $hasImport -and -not $routeText.Contains($importMarker)) {
    throw 'ai-agent.routes.ts import joyi kutilgan shaklda emas. Hech qanday fayl o‘zgartirilmadi.'
}
if (-not $hasListRoute -and -not $routeText.Contains($routeMarker)) {
    throw 'ai-agent.routes.ts route joyi topilmadi. Hech qanday fayl o‘zgartirilmadi.'
}

$timestamp = Get-Date -Format 'yyyyMMdd_HHmmss'
$backupRoot = "D:\EduFlow_Backups\AI_Chat_History_Phase2A_$timestamp"
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null

$relativeFiles = @(
    'src\pages\AiAgentPage.tsx',
    'src\services\ai-agent.ts',
    'backend\src\routes\ai-agent.routes.ts',
    'backend\src\services\ai-agent-history.service.ts'
)
foreach ($relative in $relativeFiles) {
    $destination = Join-Path $ProjectRoot $relative
    if (Test-Path -LiteralPath $destination) {
        $backupDestination = Join-Path $backupRoot $relative
        New-Item -ItemType Directory -Path (Split-Path -Parent $backupDestination) -Force | Out-Null
        Copy-Item -LiteralPath $destination -Destination $backupDestination -Force
    }
}

$packageRoot = $PSScriptRoot
Copy-Item -LiteralPath (Join-Path $packageRoot 'src\pages\AiAgentPage.tsx') -Destination $pagePath -Force
Copy-Item -LiteralPath (Join-Path $packageRoot 'src\services\ai-agent.ts') -Destination $clientServicePath -Force
New-Item -ItemType Directory -Path (Split-Path -Parent $historyServicePath) -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $packageRoot 'backend\src\services\ai-agent-history.service.ts') -Destination $historyServicePath -Force

$routeText = [System.IO.File]::ReadAllText($routePath)
if (-not $routeText.Contains("from '../services/ai-agent-history.service.js';")) {
    $routeText = $routeText.Replace($importMarker, $importMarker + "`r`nimport { listDemoConversations } from '../services/ai-agent-history.service.js';")
}
if (-not $routeText.Contains("router.get('/conversations', async (req, res, next) => {")) {
    $listRoute = @'
router.get('/conversations', async (req, res, next) => {
  try {
    const parsedLimit = z.coerce.number().int().min(1).max(50).catch(30).parse(req.query.limit ?? 30);
    const data = await listDemoConversations(
      req.auth!.organizationId,
      req.auth!.branchId,
      parsedLimit,
    );
    res.json({ data });
  } catch (error) { next(error); }
});

'@
    $routeText = $routeText.Replace($routeMarker, $listRoute + $routeMarker)
}
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($routePath, $routeText, $utf8NoBom)

Write-Host ''
Write-Host 'AI Chat History Phase 2A o‘rnatildi.' -ForegroundColor Green
Write-Host "Backup: $backupRoot" -ForegroundColor Cyan
Write-Host 'Database schema, migrationlar, .env va mavjud Telegram sozlamalari o‘zgartirilmadi.' -ForegroundColor Yellow
Write-Host 'Yangi endpoint faqat DEMO sinov suhbatlarini qaytaradi; Telegram mijoz suhbatlari kiritilmaydi.' -ForegroundColor Yellow
