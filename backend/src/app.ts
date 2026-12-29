import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import authRoutes from './routes/auth.routes.js';
import leadRoutes from './routes/lead.routes.js';
import teamRoutes from './routes/team.routes.js';
import studentRoutes from './routes/students.routes.js';
import groupRoutes from './routes/groups.routes.js';
import attendanceRoutes from './routes/attendance.routes.js';
import paymentRoutes from './routes/payments.routes.js';
import expenseRoutes from './routes/expenses.routes.js';
import payrollRoutes from './routes/payroll.routes.js';
import catalogRoutes from './routes/catalog.routes.js';
import reportsRoutes from './routes/reports.routes.js';
import subscriptionRoutes from './routes/subscription.routes.js';
import platformAdminRoutes from './routes/platform-admin.routes.js';
import subscriptionGatewayRoutes from './routes/subscription-gateway.routes.js';
import branchRoutes from './routes/branches.routes.js';
import integrationsRoutes from './routes/integrations.routes.js';
import calendarRoutes from './routes/calendar.routes.js';
import aiAgentRoutes from './routes/ai-agent.routes.js';
import automationsRoutes from './routes/automations.routes.js';
import preferencesRoutes from './routes/preferences.routes.js';
import auditLogsRoutes from './routes/audit-logs.routes.js';
import { auditUntrackedMutations } from './middleware/audit-mutations.js';
import { errorHandler } from './middleware/error-handler.js';

export const app = express();

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || env.allowedOrigins.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-EduFlow-Branch-Id'],
}));
app.use(express.urlencoded({ extended: false, limit: '64kb' }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.use((req: Request, res: Response, next: NextFunction) => {
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
  const origin = req.get('origin');
  if (isMutation && origin && !env.allowedOrigins.includes(origin)) {
    res.status(403).json({ error: { code: 'ORIGIN_NOT_ALLOWED', message: 'So‘rov manbasi ruxsat etilmagan.' } });
    return;
  }
  next();
});

// Captures successful write operations from CRM, payments and integration routes
// that do not already write a detailed transactional AuditLog entry.
app.use(auditUntrackedMutations);

app.get('/health', (_req, res) => {
  res.json({ data: { status: 'ok', service: 'eduflow-api', timestamp: new Date().toISOString() } });
});

app.use('/api/auth', authRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/team', teamRoutes);
app.use('/api/branches', branchRoutes);
app.use('/api/integrations', integrationsRoutes);
app.use('/api/calendar', calendarRoutes);
app.use('/api/ai-agent', aiAgentRoutes);
app.use('/api/automations', automationsRoutes);
app.use('/api/preferences', preferencesRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/groups', groupRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/payroll', payrollRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/subscription-gateway', subscriptionGatewayRoutes);
app.use('/api/subscription', subscriptionRoutes);
app.use('/api/platform-admin', platformAdminRoutes);
app.use('/api/audit-logs', auditLogsRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'So‘ralgan endpoint topilmadi.' } });
});

app.use(errorHandler);
