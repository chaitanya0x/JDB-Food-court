import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: {
    id: number;
    uid: string;
    email: string;
    name: string | null;
    phone: string | null;
    role: string;
  };
}

export const ALLOWED_ADMIN_EMAIL = 'swamik225225@gmail.com';

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === ALLOWED_ADMIN_EMAIL;
}

export async function syncFirebaseUser(decoded: DecodedIdToken) {
  const email = decoded.email ?? '';
  const name = typeof decoded.name === 'string' ? decoded.name : '';
  const role = isAdminEmail(email) && decoded.email_verified !== false ? 'admin' : 'customer';

  const existing = await db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1);
  if (existing.length > 0) {
    const updated = await db
      .update(users)
      .set({ email, name: name || existing[0].name, role })
      .where(eq(users.uid, decoded.uid))
      .returning();
    return updated[0];
  }

  const inserted = await db
    .insert(users)
    .values({
      uid: decoded.uid,
      email,
      name,
      role,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: { email, name, role },
    })
    .returning();
  return inserted[0];
}

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    req.dbUser = await syncFirebaseUser(decoded);
  } catch {
    // Ignore invalid optional token for public routes
  }
  next();
};

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing sign-in token' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty sign-in token' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    req.dbUser = await syncFirebaseUser(decoded);
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired sign-in token' });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  await requireAuth(req, res, async () => {
    const verifiedAdmin =
      Boolean(req.user?.email) &&
      req.user?.email_verified !== false &&
      isAdminEmail(req.user?.email) &&
      req.dbUser?.role === 'admin';

    if (!verifiedAdmin) {
      res.status(403).json({
        error: `Access Denied: Admin dashboard is strictly restricted to ${ALLOWED_ADMIN_EMAIL}.`,
      });
      return;
    }
    next();
  });
};
