import {
  AttendanceStatus,
  AutomationRuleKey,
  AutomationRunStatus,
  EnrollmentStatus,
  IntegrationProvider,
  IntegrationStatus,
  LeadStatus,
  OrgRole,
  PaymentStatus,
  Prisma,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { decryptSecret } from '../lib/secret-encryption.js';

type OrganizationContext = { id: string; timezone: string; currency: string };

const receivedStatuses = [PaymentStatus.PAID, PaymentStatus.PARTIALLY_PAID];
const assignableRoles = [OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MANAGER];

function zonedParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    year: Number(values.year), month: Number(values.month), day: Number(values.day),
    hour: Number(values.hour), minute: Number(values.minute), second: Number(values.second),
  };
}

function localMidnightToUtc(year: number, month: number, day: number, timeZone: string) {
  const utcGuess = Date.UTC(year, month - 1, day);
  const local = zonedParts(new Date(utcGuess), timeZone);
  const representedUtc = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second);
  return new Date(utcGuess - (representedUtc - utcGuess));
}

function localDateKey(date: Date, timeZone: string) {
  const value = zonedParts(date, timeZone);
  return `${value.year}-${String(value.month).padStart(2, '0')}-${String(value.day).padStart(2, '0')}`;
}

function localMonthKey(date: Date, timeZone: string) {
  return localDateKey(date, timeZone).slice(0, 7);
}

function monthRange(monthKey: string, timeZone: string) {
  const [year, month] = monthKey.split('-').map(Number);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return {
    start: localMidnightToUtc(year, month, 1, timeZone),
    end: localMidnightToUtc(nextYear, nextMonth, 1, timeZone),
  };
}

function monthOrdinal(year: number, month: number) {
  return year * 12 + month - 1;
}

function chargedMonths(billingStartedAt: Date, endedAt: Date | null, currentMonth: string, timeZone: string) {
  const start = zonedParts(billingStartedAt, timeZone);
  const [currentYear, currentMonthNumber] = currentMonth.split('-').map(Number);
  const currentOrdinal = monthOrdinal(currentYear, currentMonthNumber);
  const startOrdinal = monthOrdinal(start.year, start.month);
  const endedOrdinal = endedAt
    ? (() => {
        const end = zonedParts(endedAt, timeZone);
        return monthOrdinal(end.year, end.month);
      })()
    : currentOrdinal;
  return Math.max(0, Math.min(currentOrdinal, endedOrdinal) - startOrdinal + 1);
}

function decimalNumber(value: Prisma.Decimal | number | null | undefined) {
  if (value == null) return 0;
  return typeof value === 'number' ? value : value.toNumber();
}

function formatMoney(value: number, currency: string) {
  return new Intl.NumberFormat('uz-UZ', { maximumFractionDigits: 0 }).format(Math.round(value)) + ` ${currency}`;
}

async function sendTelegramMessage(token: string, chatId: string, text: string) {
  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
    signal: AbortSignal.timeout(12_000),
  });
  const payload = await response.json().catch(() => ({})) as { ok?: boolean; description?: string };
  if (!response.ok || !payload.ok) throw new Error(payload.description || `Telegram xatosi (${response.status}).`);
}

export async function sendOrganizationTelegramMessage(organizationId: string, message: string) {
  const [settings, connection] = await Promise.all([
    prisma.automationSettings.findUnique({ where: { organizationId } }),
    prisma.integrationConnection.findFirst({
      where: {
        organizationId,
        provider: IntegrationProvider.TELEGRAM,
        status: IntegrationStatus.ACTIVE,
        encryptedAccessToken: { not: null },
      },
      orderBy: { updatedAt: 'desc' },
    }),
  ]);
  if (!settings?.telegramChatId) throw new Error('Bildirishnoma uchun Telegram chat ID kiritilmagan.');
  if (!connection?.encryptedAccessToken) throw new Error('Telegram bot ulanmagan yoki faol emas.');
  const token = decryptSecret(connection.encryptedAccessToken);
  await sendTelegramMessage(token, settings.telegramChatId, message);
  return { sent: true };
}

async function startRun(input: {
  organizationId: string;
  ruleId: string;
  ruleKey: AutomationRuleKey;
  dedupeKey: string;
  channel: string;
  message: string;
}) {
  const existing = await prisma.automationRun.findUnique({
    where: { organizationId_dedupeKey: { organizationId: input.organizationId, dedupeKey: input.dedupeKey } },
  });
  if (existing) {
    if (existing.status === AutomationRunStatus.SUCCESS || existing.status === AutomationRunStatus.SKIPPED) return null;
    const ageMs = Date.now() - existing.updatedAt.getTime();
    if (existing.status === AutomationRunStatus.PROCESSING && ageMs < 10 * 60_000) return null;
    if (existing.status === AutomationRunStatus.FAILED && ageMs < 15 * 60_000) return null;
    return prisma.automationRun.update({
      where: { id: existing.id },
      data: { status: AutomationRunStatus.PROCESSING, errorMessage: null, message: input.message, channel: input.channel, ruleId: input.ruleId },
    });
  }
  try {
    return await prisma.automationRun.create({
      data: {
        organizationId: input.organizationId,
        ruleId: input.ruleId,
        ruleKey: input.ruleKey,
        dedupeKey: input.dedupeKey,
        channel: input.channel,
        message: input.message,
        status: AutomationRunStatus.PROCESSING,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return null;
    throw error;
  }
}

async function finishRun(runId: string, status: AutomationRunStatus, message: string, errorMessage?: string) {
  await prisma.automationRun.update({
    where: { id: runId },
    data: {
      status,
      message,
      errorMessage: errorMessage ? errorMessage.slice(0, 1000) : null,
    },
  });
}

async function markRuleExecuted(ruleId: string) {
  await prisma.automationRule.update({ where: { id: ruleId }, data: { lastExecutedAt: new Date() } }).catch(() => undefined);
}

async function autoAssignLeads(organization: OrganizationContext, ruleId: string) {
  const unassignedLeads = await prisma.lead.findMany({
    where: { organizationId: organization.id, assignedToId: null, status: LeadStatus.NEW },
    orderBy: { createdAt: 'asc' },
    take: 40,
    select: { id: true, branchId: true },
  });

  let assigned = 0;
  for (const lead of unassignedLeads) {
    const memberships = await prisma.membership.findMany({
      where: {
        organizationId: organization.id,
        isActive: true,
        role: { in: assignableRoles },
        user: { isActive: true },
        ...(lead.branchId ? {
          OR: [
            { branchId: lead.branchId },
            { branchId: null, role: { in: [OrgRole.OWNER, OrgRole.ADMIN] } },
          ],
        } : {}),
      },
      select: { userId: true, role: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
    if (!memberships.length) continue;

    const workload = await Promise.all(memberships.map(async (membership) => ({
      userId: membership.userId,
      count: await prisma.lead.count({
        where: {
          organizationId: organization.id,
          assignedToId: membership.userId,
          status: { notIn: [LeadStatus.LOST, LeadStatus.ENROLLED] },
          ...(lead.branchId ? { branchId: lead.branchId } : {}),
        },
      }),
    })));
    workload.sort((a, b) => a.count - b.count || a.userId.localeCompare(b.userId));
    const assigneeId = workload[0]?.userId;
    if (!assigneeId) continue;

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.lead.updateMany({
        where: { id: lead.id, organizationId: organization.id, assignedToId: null, status: LeadStatus.NEW },
        data: { assignedToId: assigneeId },
      });
      if (result.count !== 1) return false;
      await tx.leadActivity.create({
        data: {
          organizationId: organization.id,
          leadId: lead.id,
          type: 'SYSTEM',
          title: 'Lid avtomatik biriktirildi',
          description: 'Smart Automation Center yuklamasi eng kam bo‘lgan faol xodimni tanladi.',
        },
      });
      return true;
    });

    if (updated) {
      assigned += 1;
      await prisma.automationRun.create({
        data: {
          organizationId: organization.id,
          ruleId,
          ruleKey: AutomationRuleKey.AUTO_ASSIGN_NEW_LEADS,
          dedupeKey: `lead-assign:${lead.id}`,
          status: AutomationRunStatus.SUCCESS,
          channel: 'CRM',
          message: 'Yangi lid faol xodimga avtomatik biriktirildi.',
          details: { leadId: lead.id, assigneeId } as Prisma.InputJsonValue,
        },
      }).catch((error: unknown) => {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
      });
    }
  }
  await markRuleExecuted(ruleId);
  return assigned;
}

async function sendDailyDigest(input: {
  organization: OrganizationContext;
  ruleId: string;
  ruleKey: AutomationRuleKey;
  text: string;
  dateKey: string;
}) {
  const run = await startRun({
    organizationId: input.organization.id,
    ruleId: input.ruleId,
    ruleKey: input.ruleKey,
    dedupeKey: `${input.ruleKey}:${input.dateKey}`,
    channel: 'TELEGRAM',
    message: input.text,
  });
  if (!run) return false;
  try {
    await sendOrganizationTelegramMessage(input.organization.id, input.text);
    await finishRun(run.id, AutomationRunStatus.SUCCESS, input.text);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Telegram bildirishnomasini yuborib bo‘lmadi.';
    await finishRun(run.id, AutomationRunStatus.FAILED, input.text, message);
  }
  await markRuleExecuted(input.ruleId);
  return true;
}

async function processLeadFollowupDigest(organization: OrganizationContext, ruleId: string) {
  const settings = await prisma.automationSettings.findUnique({ where: { organizationId: organization.id } });
  const hours = Math.min(168, Math.max(1, settings?.leadIdleHours ?? 24));
  const threshold = new Date(Date.now() - hours * 60 * 60_000);
  const count = await prisma.lead.count({
    where: {
      organizationId: organization.id,
      status: { in: [LeadStatus.NEW, LeadStatus.CONTACTED] },
      updatedAt: { lt: threshold },
    },
  });
  if (!count) return;
  const today = localDateKey(new Date(), organization.timezone);
  const text = `EduFlow AI — Lidlar bo‘yicha eslatma\n${hours} soatdan ortiq yangilanmagan ${count} ta lid bor. CRM orqali ularni ko‘rib chiqing.`;
  await sendDailyDigest({ organization, ruleId, ruleKey: AutomationRuleKey.LEAD_FOLLOWUP_DIGEST, text, dateKey: today });
}

async function processPaymentDebtDigest(organization: OrganizationContext, ruleId: string) {
  const now = new Date();
  const month = localMonthKey(now, organization.timezone);
  const range = monthRange(month, organization.timezone);
  const enrollments = await prisma.enrollment.findMany({
    where: {
      organizationId: organization.id,
      status: EnrollmentStatus.ACTIVE,
      startedAt: { lt: range.end },
      OR: [{ endedAt: null }, { endedAt: { gte: range.start } }],
      student: { status: 'ACTIVE' },
    },
    select: { id: true, monthlyFee: true, billingStartedAt: true, endedAt: true },
  });
  if (!enrollments.length) return;

  const billingStarts = new Map(enrollments.map((item) => [item.id, item.billingStartedAt] as const));
  const receipts = await prisma.payment.findMany({
    where: {
      organizationId: organization.id,
      enrollmentId: { in: enrollments.map((item) => item.id) },
      status: { in: receivedStatuses },
      paidAt: { lt: range.end },
    },
    select: { enrollmentId: true, amount: true, paidAt: true },
  });
  const paid = new Map<string, number>();
  for (const receipt of receipts) {
    if (!receipt.enrollmentId || !receipt.paidAt) continue;
    const start = billingStarts.get(receipt.enrollmentId);
    if (!start || receipt.paidAt < start) continue;
    paid.set(receipt.enrollmentId, (paid.get(receipt.enrollmentId) ?? 0) + decimalNumber(receipt.amount));
  }

  let debtCount = 0;
  let totalDebt = 0;
  for (const enrollment of enrollments) {
    const fee = decimalNumber(enrollment.monthlyFee);
    if (fee <= 0) continue;
    const months = chargedMonths(enrollment.billingStartedAt, enrollment.endedAt, month, organization.timezone);
    if (months <= 0) continue;
    const remaining = Math.max(0, fee * months - (paid.get(enrollment.id) ?? 0));
    if (remaining > 0) {
      debtCount += 1;
      totalDebt += remaining;
    }
  }
  if (!debtCount) return;
  const today = localDateKey(now, organization.timezone);
  const text = `EduFlow AI — To‘lovlar bo‘yicha eslatma\n${month} davrida ${debtCount} ta faol yozilish bo‘yicha jami ${formatMoney(totalDebt, organization.currency)} qarzdorlik mavjud. Tafsilotlarni Moliya bo‘limidan ko‘ring.`;
  await sendDailyDigest({ organization, ruleId, ruleKey: AutomationRuleKey.PAYMENT_DEBT_DIGEST, text, dateKey: today });
}

async function processAttendanceAbsenceDigest(organization: OrganizationContext, ruleId: string) {
  const today = localDateKey(new Date(), organization.timezone);
  const sessionDate = new Date(`${today}T00:00:00.000Z`);
  const count = await prisma.attendance.count({
    where: {
      organizationId: organization.id,
      sessionDate,
      status: AttendanceStatus.ABSENT,
    },
  });
  if (!count) return;
  const text = `EduFlow AI — Davomat bo‘yicha eslatma\nBugun ${count} ta davomat yozuvida o‘quvchi kelmagan deb belgilangan. Tafsilotlarni Davomat bo‘limidan ko‘ring.`;
  await sendDailyDigest({ organization, ruleId, ruleKey: AutomationRuleKey.ATTENDANCE_ABSENCE_DIGEST, text, dateKey: today });
}

export async function runAutomationCycle(organizationId?: string) {
  const rules = await prisma.automationRule.findMany({
    where: { enabled: true, ...(organizationId ? { organizationId } : {}) },
    include: { organization: { select: { id: true, timezone: true, currency: true } } },
    orderBy: { createdAt: 'asc' },
  });
  let assignedLeads = 0;
  let processedRules = 0;
  for (const rule of rules) {
    try {
      if (rule.key === AutomationRuleKey.AUTO_ASSIGN_NEW_LEADS) {
        assignedLeads += await autoAssignLeads(rule.organization, rule.id);
      } else if (rule.key === AutomationRuleKey.LEAD_FOLLOWUP_DIGEST) {
        await processLeadFollowupDigest(rule.organization, rule.id);
      } else if (rule.key === AutomationRuleKey.PAYMENT_DEBT_DIGEST) {
        await processPaymentDebtDigest(rule.organization, rule.id);
      } else if (rule.key === AutomationRuleKey.ATTENDANCE_ABSENCE_DIGEST) {
        await processAttendanceAbsenceDigest(rule.organization, rule.id);
      }
      processedRules += 1;
    } catch (error) {
      console.error(`[Automation ${rule.key}/${rule.organizationId}]`, error instanceof Error ? error.message : error);
    }
  }
  return { processedRules, assignedLeads };
}

export function startAutomationService() {
  let stopped = false;
  let running = false;
  const run = async () => {
    if (stopped || running) return;
    running = true;
    try {
      await runAutomationCycle();
    } catch (error) {
      console.error('[Smart Automation Center]', error instanceof Error ? error.message : error);
    } finally {
      running = false;
    }
  };
  void run();
  const timer = setInterval(() => { void run(); }, 60_000);
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}
