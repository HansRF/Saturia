import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { readStore, mutateStore } from './store.ts';
import { hasPermission } from './rbac.ts';
import type { Permission, User, Workspace, WorkspaceMember } from './types.ts';

export const SESSION_COOKIE_NAME = 'saturia_sid';

const demoSessions = new Map<string, { user: User; expiresAt: number }>();

export function createDemoSession(user: User, ttlSeconds = 12 * 60 * 60): string {
  const token = `demo_${generateToken(32)}`;
  demoSessions.set(token, { user, expiresAt: Date.now() + ttlSeconds * 1000 });
  return token;
}

export function revokeDemoSession(token: string): void {
  demoSessions.delete(token);
}

export function isDemoSessionToken(token: string): boolean {
  return demoSessions.has(token);
}

export function getDemoSession(token: string): { user: User; expiresAt: number } | null {
  const session = demoSessions.get(token);
  if (!session) return null;
  if (session.expiresAt < Date.now()) {
    demoSessions.delete(token);
    return null;
  }
  return session;
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, hash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const hashBuf = Buffer.from(hash, 'hex');
  if (derived.length !== hashBuf.length) return false;
  return crypto.timingSafeEqual(derived, hashBuf);
}

export function generateToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function sanitizeUser(user: User) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    platformRole: user.platformRole,
    emailVerified: user.emailVerified,
    onboardingCompleted: user.onboardingCompleted,
    primaryPurpose: user.primaryPurpose,
    plan: user.plan,
    status: user.status,
    createdAt: user.createdAt,
  };
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    if (key) result[key] = val;
  }
  return result;
}

export function setSessionCookie(res: Response, token: string, maxAgeSeconds: number) {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${maxAgeSeconds}`,
  );
}

export function clearSessionCookie(res: Response) {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`,
  );
}

export interface AuthedRequest extends Request {
  authUser?: User;
  authToken?: string;
  workspace?: Workspace;
  membership?: WorkspaceMember;
}

export async function extractSessionToken(req: Request): Promise<{ token: string | null; viaCookie: boolean }> {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer) return { token: bearer, viaCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return { token: cookies[SESSION_COOKIE_NAME], viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function isMutatingMethod(method: string): boolean {
  return ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method.toUpperCase());
}

function passesCookieCsrfCheck(req: Request): boolean {
  const xrw = req.headers['x-requested-with'];
  if (xrw === 'SATURIA-SPA') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  if (!origin || !host) return false;
  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}

export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const { token, viaCookie } = await extractSessionToken(req);
    if (!token) {
      res.status(401).json({ error: 'Autentikasi diperlukan. Silakan masuk terlebih dahulu.' });
      return;
    }
    if (viaCookie && isMutatingMethod(req.method) && !passesCookieCsrfCheck(req)) {
      res.status(403).json({ error: 'Permintaan lintas situs diblokir.' });
      return;
    }

    const demoSession = getDemoSession(token);
    if (demoSession) {
      const isLogout = req.path.endsWith('/logout') || req.originalUrl.endsWith('/auth/logout');
      if (isMutatingMethod(req.method) && !isLogout) {
        res.status(403).json({
          error: 'Mode demo bersifat baca saja. Perubahan tidak disimpan ke database.',
        });
        return;
      }
      req.authUser = demoSession.user;
      req.authToken = token;
      next();
      return;
    }

    const db = await readStore();
    const session = db.sessions.find((s) => s.token === token);
    if (!session) {
      res.status(401).json({ error: 'Sesi kedaluwarsa atau tidak valid.' });
      return;
    }
    if (new Date(session.expiresAt).getTime() < Date.now()) {
      await mutateStore((draft) => {
        draft.sessions = draft.sessions.filter((s) => s.token !== token);
      });
      res.status(401).json({ error: 'Sesi telah kedaluwarsa. Silakan masuk kembali.' });
      return;
    }

    const user = db.users.find((u) => u.id === session.userId);
    if (!user || user.status !== 'active') {
      res.status(403).json({ error: 'Akun tidak tersedia atau sedang ditangguhkan.' });
      return;
    }

    req.authUser = user;
    req.authToken = token;
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    res.status(500).json({ error: 'Verifikasi autentikasi gagal.' });
  }
}

export function requireSuperAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.platformRole !== 'super_admin') {
    res.status(403).json({ error: 'Akses Super Admin platform diperlukan.' });
    return;
  }
  next();
}

export async function requireWorkspaceMember(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const wid = String(req.params.wid ?? '');
    if (!wid || !req.authUser) {
      res.status(400).json({ error: 'ID Workspace wajib disertakan.' });
      return;
    }
    const db = await readStore();
    const workspace = db.workspaces.find((w) => w.id === wid && w.status !== 'archived');
    if (!workspace) {
      res.status(404).json({ error: 'Workspace tidak ditemukan.' });
      return;
    }
    const membership = db.workspaceMembers.find(
      (m) => m.workspaceId === wid && m.userId === req.authUser!.id,
    );
    if (!membership) {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke workspace ini.' });
      return;
    }
    req.workspace = workspace;
    req.membership = membership;
    next();
  } catch (err) {
    console.error('Workspace middleware error:', err);
    res.status(500).json({ error: 'Verifikasi workspace gagal.' });
  }
}

export function requirePermission(permission: Permission) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.workspace || !req.membership) {
      res.status(403).json({ error: 'Konteks workspace tidak ditemukan.' });
      return;
    }
    if (!hasPermission(req.workspace.type, req.membership.role, permission)) {
      res.status(403).json({
        error: `Peran Anda (${req.membership.role}) tidak memiliki izin: ${permission}.`,
      });
      return;
    }
    next();
  };
}
