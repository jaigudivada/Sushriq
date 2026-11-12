import { Request, Response, NextFunction } from 'express';
import { sessionRepo, SessionWithUser } from '../repo/sessionRepo.js';

export interface AuthenticatedRequest extends Request {
  user?: SessionWithUser;
}

export function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const sessionId = req.cookies?.sushriq_session;
  if (!sessionId) {
    return next();
  }

  const session = sessionRepo.findById(sessionId);
  if (session) {
    req.user = session;
  }
  next();
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required to access this resource.',
      },
    });
  }
  next();
}

export function requireRole(allowedRoles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required.',
        },
      });
    }

    // Role mapping: 'admin' alias can access 'main_admin' and 'hospital_admin' tasks
    const userRole = req.user.role;
    const hasRole = allowedRoles.includes(userRole) || (userRole === 'main_admin' && allowedRoles.includes('admin'));

    if (!hasRole) {
      return res.status(403).json({
        error: {
          code: 'FORBIDDEN',
          message: `Forbidden: role '${userRole}' does not have permission to perform this action.`,
        },
      });
    }

    next();
  };
}
