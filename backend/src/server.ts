import { app } from './app.js';
import { env } from './config/env.js';
import { prisma } from './lib/prisma.js';
import { startTelegramPollingService } from './services/telegram-poller.js';
import { startAutomationService } from './services/automation.service.js';
import { startSubscriptionLifecycleService } from './services/subscription-billing.service.js';

const stopTelegramPolling = startTelegramPollingService();
const stopAutomations = startAutomationService();
const stopSubscriptionLifecycle = startSubscriptionLifecycleService();

const server = app.listen(env.PORT, () => {
  console.log(`EduFlow API listening on http://localhost:${env.PORT}`);
});

async function shutdown(signal: string) {
  console.log(`${signal} received. Shutting down EduFlow API...`);
  stopTelegramPolling();
  stopAutomations();
  stopSubscriptionLifecycle();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
