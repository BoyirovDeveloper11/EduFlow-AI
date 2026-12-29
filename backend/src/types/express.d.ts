import type { OrgRole } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        organizationId: string;
        branchId: string | null;
        role: OrgRole;
        email: string;
      };
    }
  }
}

export {};
