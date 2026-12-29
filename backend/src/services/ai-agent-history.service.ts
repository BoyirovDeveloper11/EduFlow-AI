import { AiConversationChannel } from '@prisma/client';
import { prisma } from '../lib/prisma.js';

/**
 * Lists only staff-side DEMO conversations. Telegram customer conversations are
 * deliberately excluded from this endpoint so the AI test workspace cannot
 * expose live customer chats.
 */
export async function listDemoConversations(
  organizationId: string,
  branchId?: string | null,
  requestedLimit = 30,
) {
  const take = Math.min(50, Math.max(1, Math.trunc(requestedLimit) || 30));
  const conversations = await prisma.aiConversation.findMany({
    where: {
      organizationId,
      channel: AiConversationChannel.DEMO,
      ...(branchId ? { branchId } : {}),
    },
    orderBy: [{ lastMessageAt: 'desc' }, { createdAt: 'desc' }],
    take,
    select: {
      id: true,
      status: true,
      branchId: true,
      lastMessageAt: true,
      createdAt: true,
      branch: { select: { name: true } },
      _count: { select: { messages: true } },
    },
  });

  return conversations.map((conversation) => ({
    id: conversation.id,
    status: conversation.status,
    branchId: conversation.branchId,
    branchName: conversation.branch?.name ?? null,
    lastMessageAt: conversation.lastMessageAt,
    createdAt: conversation.createdAt,
    messageCount: conversation._count.messages,
  }));
}
