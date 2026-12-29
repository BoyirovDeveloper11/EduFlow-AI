import { AutomationRuleKey, AutomationRunStatus } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { runAutomationCycle, sendOrganizationTelegramMessage } from '../services/automation.service.js';

const router = Router();
router.use(requireAuth);

const readRoles = requirePermission('automations.read');
const manageRoles = requirePermission('automations.manage');

const definitions: Array<{ key: AutomationRuleKey; title: string; description: string }> = [
  {
    key: AutomationRuleKey.AUTO_ASSIGN_NEW_LEADS,
    title: 'Yangi lidlarni avtomatik biriktirish',
    description: 'Biriktirilmagan yangi lidlarni filialdagi faol menejerlar yuklamasiga qarab teng taqsimlaydi.',
  },
  {
    key: AutomationRuleKey.LEAD_FOLLOWUP_DIGEST,
    title: 'Javobsiz qolgan lidlar eslatmasi',
    description: 'Belgilangan vaqtdan beri yangilanmagan lidlar haqida xodimlarning Telegram chatiga kunlik eslatma yuboradi.',
  },
  {
    key: AutomationRuleKey.PAYMENT_DEBT_DIGEST,
    title: 'Qarzdorlik eslatmasi',
    description: 'Moliya modulining amaldagi hisoblash qoidasi bo‘yicha faol yozilishlarning jami qarzdorligini kuniga bir marta xabar qiladi.',
  },
  {
    key: AutomationRuleKey.ATTENDANCE_ABSENCE_DIGEST,
    title: 'Davomat bo‘yicha eslatma',
    description: 'Bugun kelmagan deb belgilangan o‘quvchilar soni haqida kunlik ichki bildirishnoma yuboradi.',
  },
];

const settingsSchema = z.object({
  telegramChatId: z.string().trim().max(64).optional().nullable().transform((value) => value?.trim() || null),
  leadIdleHours: z.coerce.number().int().min(1).max(168),
});

const updateRuleSchema = z.object({ enabled: z.boolean() });

async function ensureDefaults(organizationId: string) {
  await Promise.all(definitions.map((definition) => prisma.automationRule.upsert({
    where: { organizationId_key: { organizationId, key: definition.key } },
    create: { organizationId, ...definition, enabled: false },
    update: { title: definition.title, description: definition.description },
  })));
  await prisma.automationSettings.upsert({
    where: { organizationId },
    create: { organizationId, leadIdleHours: 24 },
    update: {},
  });
}

router.get('/', readRoles, async (req, res, next) => {
  try {
    const organizationId = req.auth!.organizationId;
    await ensureDefaults(organizationId);
    const [rules, settings, telegram, runs] = await Promise.all([
      prisma.automationRule.findMany({ where: { organizationId }, orderBy: { createdAt: 'asc' } }),
      prisma.automationSettings.findUnique({ where: { organizationId } }),
      prisma.integrationConnection.findFirst({
        where: { organizationId, provider: 'TELEGRAM', status: 'ACTIVE', encryptedAccessToken: { not: null } },
        select: { id: true, status: true },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.automationRun.findMany({
        where: { organizationId, hiddenAt: null },
        orderBy: { createdAt: 'desc' },
        take: 40,
        select: { id: true, ruleKey: true, status: true, channel: true, message: true, errorMessage: true, createdAt: true },
      }),
    ]);
    res.json({
      data: {
        rules,
        settings: { telegramChatId: settings?.telegramChatId ?? '', leadIdleHours: settings?.leadIdleHours ?? 24 },
        telegramConnected: Boolean(telegram),
        runs,
      },
    });
  } catch (error) { next(error); }
});

router.patch('/settings', manageRoles, async (req, res, next) => {
  try {
    const body = settingsSchema.parse(req.body);
    if (body.telegramChatId && !/^-?\d{5,64}$/.test(body.telegramChatId)) {
      throw new HttpError(400, 'Telegram chat ID raqam bo‘lishi kerak. Bot bilan Telegram’da /start yuborgan chat ID’dan foydalaning.', 'INVALID_TELEGRAM_CHAT_ID');
    }
    const settings = await prisma.automationSettings.upsert({
      where: { organizationId: req.auth!.organizationId },
      create: { organizationId: req.auth!.organizationId, ...body },
      update: body,
    });
    res.json({ data: { telegramChatId: settings.telegramChatId ?? '', leadIdleHours: settings.leadIdleHours } });
  } catch (error) { next(error); }
});

router.patch('/rules/:key', manageRoles, async (req, res, next) => {
  try {
    const key = z.nativeEnum(AutomationRuleKey).parse(String(req.params.key));
    const body = updateRuleSchema.parse(req.body);
    const organizationId = req.auth!.organizationId;
    await ensureDefaults(organizationId);
    const rule = await prisma.automationRule.update({
      where: { organizationId_key: { organizationId, key } },
      data: { enabled: body.enabled },
    });
    res.json({ data: rule });
  } catch (error) { next(error); }
});


router.delete('/runs/:id', manageRoles, async (req, res, next) => {
  try {
    const runId = z.string().trim().min(1).max(128).parse(String(req.params.id));
    const organizationId = req.auth!.organizationId;
    const run = await prisma.automationRun.findFirst({
      where: { id: runId, organizationId, hiddenAt: null },
      select: { id: true, status: true },
    });
    if (!run) throw new HttpError(404, 'Tarix yozuvi topilmadi.', 'AUTOMATION_RUN_NOT_FOUND');
    if (run.status === AutomationRunStatus.PROCESSING) {
      throw new HttpError(409, 'Jarayondagi vazifani tarixdan olib tashlab bo‘lmaydi.', 'AUTOMATION_RUN_IN_PROGRESS');
    }
    const result = await prisma.automationRun.updateMany({
      where: { id: runId, organizationId, hiddenAt: null, status: { not: AutomationRunStatus.PROCESSING } },
      data: { hiddenAt: new Date() },
    });
    if (result.count !== 1) throw new HttpError(409, 'Yozuv o‘zgargan. Tarixni yangilab qayta urinib ko‘ring.', 'AUTOMATION_RUN_CHANGED');
    res.json({ data: { hidden: true } });
  } catch (error) { next(error); }
});

router.post('/test-telegram', manageRoles, async (req, res, next) => {
  try {
    await sendOrganizationTelegramMessage(
      req.auth!.organizationId,
      '✅ EduFlow AI: Telegram bildirishnomasi muvaffaqiyatli ulandi. Smart Automation Center xabarlari shu chatga yuboriladi.',
    );
    res.json({ data: { sent: true } });
  } catch (error) { next(new HttpError(400, error instanceof Error ? error.message : 'Test xabar yuborilmadi.', 'TELEGRAM_TEST_FAILED')); }
});

router.post('/run-now', manageRoles, async (req, res, next) => {
  try {
    const result = await runAutomationCycle(req.auth!.organizationId);
    res.json({ data: result });
  } catch (error) { next(error); }
});

export default router;
