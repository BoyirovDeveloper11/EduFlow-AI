import { randomUUID } from 'node:crypto';
import { AiConversationChannel, IntegrationProvider, IntegrationStatus, Prisma } from '@prisma/client';
import type { IntegrationConnection } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { decryptSecret } from '../lib/secret-encryption.js';
import { isAiAgentEnabled, processEnrollmentMessage } from './ai-agent.service.js';

type TelegramUser = { id: number; first_name?: string; last_name?: string; username?: string };
type TelegramContact = { phone_number: string; first_name?: string; last_name?: string; user_id?: number };
type TelegramMessage = { message_id: number; chat: { id: number; type: string }; from?: TelegramUser; text?: string; contact?: TelegramContact };
type TelegramUpdate = { update_id: number; message?: TelegramMessage };
type TelegramResponse<T> = { ok: boolean; result: T; description?: string };

const TELEGRAM_POLL_LEASE_KEY = '__eduflowTelegramPollLease';
const TELEGRAM_POLL_LEASE_TTL_MS = 120_000;
const TELEGRAM_POLL_LEASE_HEARTBEAT_MS = 20_000;

type TelegramPollLease = { owner: string; expiresAt: string };
type SettingsRecord = Record<string, unknown>;

function toSettingsRecord(value: Prisma.JsonValue | null | undefined): SettingsRecord {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as SettingsRecord
    : {};
}

function currentPollLease(settings: SettingsRecord): TelegramPollLease | null {
  const value = settings[TELEGRAM_POLL_LEASE_KEY];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const lease = value as Partial<TelegramPollLease>;
  return typeof lease.owner === 'string' && typeof lease.expiresAt === 'string'
    ? { owner: lease.owner, expiresAt: lease.expiresAt }
    : null;
}

async function acquireTelegramPollLease(connectionId: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "IntegrationConnection" WHERE "id" = ${connectionId} FOR UPDATE`;
    const current = await tx.integrationConnection.findUnique({ where: { id: connectionId } });
    if (!current || current.provider !== IntegrationProvider.TELEGRAM || current.status !== IntegrationStatus.ACTIVE || !current.encryptedAccessToken) return null;

    const settings = toSettingsRecord(current.settings);
    const existingLease = currentPollLease(settings);
    if (existingLease && Date.parse(existingLease.expiresAt) > Date.now()) return null;

    const owner = randomUUID();
    const lease: TelegramPollLease = {
      owner,
      expiresAt: new Date(Date.now() + TELEGRAM_POLL_LEASE_TTL_MS).toISOString(),
    };
    const updated = await tx.integrationConnection.update({
      where: { id: connectionId },
      data: { settings: { ...settings, [TELEGRAM_POLL_LEASE_KEY]: lease } as Prisma.InputJsonValue },
    });
    return { connection: updated, owner };
  }, { maxWait: 5_000, timeout: 10_000 });
}

async function renewTelegramPollLease(connectionId: string, owner: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "IntegrationConnection" WHERE "id" = ${connectionId} FOR UPDATE`;
    const current = await tx.integrationConnection.findUnique({ where: { id: connectionId } });
    if (!current) return false;
    const settings = toSettingsRecord(current.settings);
    if (currentPollLease(settings)?.owner !== owner) return false;
    const lease: TelegramPollLease = {
      owner,
      expiresAt: new Date(Date.now() + TELEGRAM_POLL_LEASE_TTL_MS).toISOString(),
    };
    await tx.integrationConnection.update({
      where: { id: connectionId },
      data: { settings: { ...settings, [TELEGRAM_POLL_LEASE_KEY]: lease } as Prisma.InputJsonValue },
    });
    return true;
  }, { maxWait: 5_000, timeout: 10_000 });
}

async function releaseTelegramPollLease(connectionId: string, owner: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "IntegrationConnection" WHERE "id" = ${connectionId} FOR UPDATE`;
    const current = await tx.integrationConnection.findUnique({ where: { id: connectionId } });
    if (!current) return;
    const settings = toSettingsRecord(current.settings);
    if (currentPollLease(settings)?.owner !== owner) return;
    const { [TELEGRAM_POLL_LEASE_KEY]: _lease, ...remainingSettings } = settings;
    await tx.integrationConnection.update({
      where: { id: connectionId },
      data: { settings: remainingSettings as Prisma.InputJsonValue },
    });
  }, { maxWait: 5_000, timeout: 10_000 });
}

async function persistTelegramOffset(connectionId: string, owner: string, updateOffset: number): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "IntegrationConnection" WHERE "id" = ${connectionId} FOR UPDATE`;
    const current = await tx.integrationConnection.findUnique({ where: { id: connectionId } });
    if (!current) return false;
    const settings = toSettingsRecord(current.settings);
    if (currentPollLease(settings)?.owner !== owner) return false;
    await tx.integrationConnection.update({
      where: { id: connectionId },
      data: {
        settings: { ...settings, updateOffset } as Prisma.InputJsonValue,
        lastSyncedAt: new Date(),
      },
    });
    return true;
  }, { maxWait: 5_000, timeout: 10_000 });
}

async function telegramCall<T>(token: string, method: string, body?: Record<string, unknown>, timeoutMs = 15_000): Promise<T> {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const payload = await response.json().catch(() => ({})) as TelegramResponse<T>;
  if (!response.ok || !payload.ok) throw new Error(payload.description || `Telegram API xatosi (${response.status}).`);
  return payload.result;
}

async function sendMessage(token: string, chatId: number, text: string) {
  // Do not request Telegram's native contact button: it shares the chat owner's
  // phone number, not necessarily the adult contact person's number.
  await telegramCall(token, 'sendMessage', {
    chat_id: chatId,
    text,
    reply_markup: { remove_keyboard: true },
  });
}

async function handleUpdate(connection: IntegrationConnection, token: string, update: TelegramUpdate) {
  const eventId = `${connection.id}:${update.update_id}`;
  let event = await prisma.webhookEvent.findFirst({ where: { provider: 'TELEGRAM', externalEventId: eventId } });
  if (event?.processedAt) return;
  if (!event) {
    try {
      event = await prisma.webhookEvent.create({
        data: {
          organizationId: connection.organizationId,
          provider: 'TELEGRAM',
          externalEventId: eventId,
          eventType: update.message?.contact ? 'CONTACT_SHARED' : 'MESSAGE_RECEIVED',
          payload: {
            updateId: update.update_id,
            messageId: update.message?.message_id ?? null,
            chatId: update.message?.chat.id ?? null,
            senderId: update.message?.from?.id ?? null,
            contactShared: Boolean(update.message?.contact),
          } as Prisma.InputJsonValue,
        },
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') return;
      throw error;
    }
  }

  if (!event) return;
  const message = update.message;
  if (!message || message.chat.type !== 'private' || !message.from) {
    await prisma.webhookEvent.update({ where: { id: event.id }, data: { processedAt: new Date() } });
    return;
  }
  try {
    const text = message.text?.trim() || '';
    const agentEnabled = await isAiAgentEnabled(connection.organizationId);
    if (text === '/chatid' || text === '/id') {
      await sendMessage(token, message.chat.id, `Ushbu chat ID: ${message.chat.id}\nSmart Automation Center sozlamalariga shu raqamni kiriting.`);
    } else if (!agentEnabled) {
      await sendMessage(token, message.chat.id,
        'AI qabul yordamchisi hozircha o‘chirilgan. Iltimos, bu chatga shaxsiy ma’lumot yoki telefon raqamingizni yubormang. Markaz menejeri bilan bevosita bog‘laning.');
    } else if (message.contact) {
      await sendMessage(token, message.chat.id,
        'Telegram kontakt tugmasi faqat sizning raqamingizni yuboradi. CRM uchun esa voyaga yetgan mas’ul kontakt shaxsning raqami kerak: voyaga yetmagan bo‘lsangiz, ota-onangiz yoki vasiyingizning raqamini faqat ularning ruxsati bilan matn ko‘rinishida yozing. Voyaga yetgan bo‘lsangiz, o‘z raqamingizni yozishingiz mumkin.');
    } else {
      const result = await processEnrollmentMessage({
        organizationId: connection.organizationId,
        channel: AiConversationChannel.TELEGRAM,
        externalChatId: String(message.chat.id),
        message: text.startsWith('/start') || !text ? 'Assalomu alaykum' : text,
      });
      await sendMessage(token, message.chat.id, result.reply);
    }
    await prisma.webhookEvent.update({ where: { id: event.id }, data: { processedAt: new Date(), failedAt: null, errorMessage: null } });
  } catch (error) {
    const messageText = error instanceof Error ? error.message : 'Telegram update qayta ishlanmadi.';
    await prisma.webhookEvent.update({ where: { id: event.id }, data: { failedAt: new Date(), errorMessage: messageText.slice(0, 500) } }).catch(() => undefined);
    throw error;
  }
}

async function pollConnection(connection: IntegrationConnection, leaseOwner: string) {
  if (!connection.encryptedAccessToken) return;
  const token = decryptSecret(connection.encryptedAccessToken);
  const settings = toSettingsRecord(connection.settings);
  const offset = typeof settings.updateOffset === 'number' ? settings.updateOffset : undefined;
  const updates = await telegramCall<TelegramUpdate[]>(token, 'getUpdates', {
    ...(offset !== undefined ? { offset } : {}), timeout: 15, allowed_updates: ['message'],
  }, 22_000);
  let nextOffset = offset;
  for (const update of updates) {
    await handleUpdate(connection, token, update);
    nextOffset = update.update_id + 1;
    const persisted = await persistTelegramOffset(connection.id, leaseOwner, nextOffset);
    if (!persisted) throw new Error('Telegram polling lease yo‘qoldi; keyingi update qayta ishlanmadi.');
  }
}

export function startTelegramPollingService() {
  let stopped = false;
  const run = async () => {
    while (!stopped) {
      try {
        const connections = await prisma.integrationConnection.findMany({
          where: { provider: IntegrationProvider.TELEGRAM, status: IntegrationStatus.ACTIVE, encryptedAccessToken: { not: null } },
          orderBy: { updatedAt: 'asc' }, take: 50,
        });
        await Promise.all(connections.map(async (candidate) => {
          let lease: Awaited<ReturnType<typeof acquireTelegramPollLease>> = null;
          let heartbeat: ReturnType<typeof setInterval> | null = null;
          try {
            lease = await acquireTelegramPollLease(candidate.id);
            if (!lease) return; // Another API instance already owns this bot's poll loop.
            heartbeat = setInterval(() => {
              void renewTelegramPollLease(candidate.id, lease!.owner).catch((error) => {
                console.error(`[Telegram integration ${candidate.id}] Poll lease renewal failed:`, error instanceof Error ? error.message : error);
              });
            }, TELEGRAM_POLL_LEASE_HEARTBEAT_MS);
            await pollConnection(lease.connection, lease.owner);
          } catch (error) {
            const message = error instanceof Error ? error.message : 'Telegram polling xatosi.';
            console.error(`[Telegram integration ${candidate.id}] ${message}`);
            if (/unauthorized|bot was blocked|token/i.test(message)) {
              await prisma.integrationConnection.update({ where: { id: candidate.id }, data: { status: IntegrationStatus.ERROR } }).catch(() => undefined);
            }
          } finally {
            if (heartbeat) clearInterval(heartbeat);
            if (lease) await releaseTelegramPollLease(candidate.id, lease.owner).catch((error) => {
              console.error(`[Telegram integration ${candidate.id}] Poll lease release failed:`, error instanceof Error ? error.message : error);
            });
          }
        }));
      } catch (error) {
        console.error('[Telegram polling service]', error instanceof Error ? error.message : error);
      }
      if (!stopped) await new Promise((resolve) => setTimeout(resolve, 2_000));
    }
  };
  void run();
  return () => { stopped = true; };
}
