import { AiAgentTone, OrgRole } from '@prisma/client';
import rateLimit from 'express-rate-limit';
import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { requireAuth, requirePermission } from '../middleware/auth.js';
import { hasSubscriptionFeature } from '../lib/subscription-limits.js';
import { getAiAgentOverview, getDemoConversation, processEnrollmentMessage, testAiAgentConnection, updateAiAgentSettings } from '../services/ai-agent.service.js';
import { listDemoConversations } from '../services/ai-agent-history.service.js';

const router = Router();
const aiChatLimiter = rateLimit({
  windowMs: 60_000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => `${req.auth?.organizationId ?? 'unknown'}:${req.auth?.userId ?? 'unknown'}`,
  message: { error: { code: 'AI_RATE_LIMITED', message: 'AI suhbat so‘rovlari limiti tugadi. Bir daqiqadan keyin qayta urinib ko‘ring.' } },
});
router.use(requireAuth);
router.use(requirePermission('ai.manage'));

async function requireAiPlan(req: Request, _res: Response, next: NextFunction) {
  try {
    if (!req.auth || !(await hasSubscriptionFeature(req.auth.organizationId, 'aiAgent'))) {
      throw new HttpError(403, 'AI Agent Professional yoki Business tarifida mavjud. Tarifni yangilang.', 'SUBSCRIPTION_FEATURE_NOT_INCLUDED');
    }
    next();
  } catch (error) {
    next(error);
  }
}

const aiTestLimiter = rateLimit({
  windowMs: 60_000,
  limit: 3,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => `${req.auth?.organizationId ?? 'unknown'}:${req.auth?.userId ?? 'unknown'}`,
  message: { error: { code: 'AI_TEST_RATE_LIMITED', message: 'AI ulanish testlari limiti tugadi. Bir daqiqadan keyin qayta urinib ko‘ring.' } },
});

const settingsSchema = z.object({
  isEnabled: z.boolean().optional(),
  tone: z.nativeEnum(AiAgentTone).optional(),
  autoCreateLead: z.boolean().optional(),
  askPhoneBeforePrice: z.boolean().optional(),
  handoffOnDiscountAsk: z.boolean().optional(),
  uzbekAndRussianAuto: z.boolean().optional(),
  faqText: z.string().trim().max(5000).nullable().optional(),
}).refine((value) => Object.keys(value).length > 0, { message: 'Kamida bitta sozlamani yuboring.' });

const chatSchema = z.object({
  conversationId: z.string().cuid().optional(),
  message: z.string().trim().min(1).max(2000),
});

router.get('/overview', async (req, res, next) => {
  try {
    const data = await getAiAgentOverview(req.auth!.organizationId, req.auth!.branchId);
    res.json({ data });
  } catch (error) { next(error); }
});

router.post('/test-connection', requireAiPlan, aiTestLimiter, async (req, res, next) => {
  try {
    const data = await testAiAgentConnection(req.auth!.organizationId);
    res.json({ data });
  } catch (error) { next(error); }
});

router.patch('/settings', requireAiPlan, async (req, res, next) => {
  try {
    const body = settingsSchema.parse(req.body);
    const data = await updateAiAgentSettings(req.auth!.organizationId, body);
    res.json({ data });
  } catch (error) { next(error); }
});

router.post('/chat', requireAiPlan, aiChatLimiter, async (req, res, next) => {
  try {
    const body = chatSchema.parse(req.body);
    const result = await processEnrollmentMessage({
      organizationId: req.auth!.organizationId,
      branchId: req.auth!.branchId,
      conversationId: body.conversationId,
      message: body.message,
    });
    res.json({ data: result });
  } catch (error) {
    if (error instanceof Error && error.message === 'Sinov suhbati topilmadi. Yangi suhbat oching.') {
      next(new HttpError(404, error.message, 'AI_CONVERSATION_NOT_FOUND'));
      return;
    }
    next(error);
  }
});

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

router.get('/conversations/:id', async (req, res, next) => {
  try {
    const conversationId = z.string().parse(req.params.id);
    const data = await getDemoConversation(req.auth!.organizationId, conversationId, req.auth!.branchId);
    if (!data) throw new HttpError(404, 'AI suhbati topilmadi.', 'AI_CONVERSATION_NOT_FOUND');
    res.json({ data });
  } catch (error) { next(error); }
});

export default router;
