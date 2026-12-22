import crypto from 'node:crypto';
import express, { type Express } from 'express';
import {
  clearSessionCookie,
  createDemoSession,
  generateToken,
  isDemoSessionToken,
  hashPassword,
  parseCookies,
  requireAuth,
  requirePermission,
  requireSuperAdmin,
  requireWorkspaceMember,
  sanitizeUser,
  SESSION_COOKIE_NAME,
  setSessionCookie,
  verifyPassword,
  type AuthedRequest,
} from './auth.ts';
import { registerChatRoutes } from './chat.ts';
import { getAllowedRolesForWorkspace, getPermissionsForRole, ROLE_MATRIX_SUMMARY } from './rbac.ts';
import { getTierMeta } from '../src/lib/tiers.ts';
import { formatIDR } from '../src/lib/currency.ts';
import { ensureDemoData, makeId, mutateStore, readStore } from './store.ts';
import type {
  OrderStatus,
  SaturiaDatabase,
  SubscriptionPlan,
  TaskPriority,
  TaskStatus,
  WorkspaceRole,
  WorkspaceType,
} from './types.ts';

const SUBSCRIPTION_PLANS: SubscriptionPlan[] = ['free', 'personal_pro', 'business', 'enterprise'];

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'workspace'
  );
}

function addAudit(
  db: SaturiaDatabase,
  workspaceId: string | null,
  actorId: string,
  actorEmail: string,
  action: string,
  entityType: string,
  entityId: string,
  summary: string,
) {
  db.auditLogs.unshift({
    id: makeId('aud'),
    workspaceId,
    actorId,
    actorEmail,
    action,
    entityType,
    entityId,
    summary,
    createdAt: new Date().toISOString(),
  });
  if (db.auditLogs.length > 500) {
    db.auditLogs = db.auditLogs.slice(0, 500);
  }
}

function addNotification(
  db: SaturiaDatabase,
  userId: string,
  workspaceId: string | null,
  title: string,
  message: string,
  category: 'system' | 'inventory' | 'order' | 'task' | 'marketplace' | 'community',
) {
  db.notifications.unshift({
    id: makeId('not'),
    userId,
    workspaceId,
    title,
    message,
    category,
    read: false,
    createdAt: new Date().toISOString(),
  });
}

function safePositiveNumber(val: unknown, fallback = 0): number {
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}

export function registerApiRoutes(app: Express) {
  const router = express.Router();

  // =========================================================================
  // AUTHENTICATION ROUTES
  // =========================================================================

  router.post('/auth/demo', async (_req, res) => {
    try {
      await ensureDemoData();
      const demoUser = (await readStore()).users.find((user) => user.id === 'usr_demo_01');
      if (!demoUser) {
        throw new Error('Data akun demo tidak tersedia setelah proses seed.');
      }

      const ttlSeconds = 12 * 60 * 60;
      const token = createDemoSession();
      const now = new Date();
      await mutateStore((db) => {
        const storedDemoUser = db.users.find((user) => user.id === 'usr_demo_01');
        if (storedDemoUser) storedDemoUser.plan = 'enterprise';
        db.sessions = db.sessions.filter((session) => Date.parse(session.expiresAt) > now.getTime());
        db.sessions.push({
          token,
          userId: demoUser.id,
          rememberMe: false,
          expiresAt: new Date(now.getTime() + ttlSeconds * 1000).toISOString(),
          createdAt: now.toISOString(),
        });
      });

      setSessionCookie(res, token, ttlSeconds);
      res.json({ token, user: { ...sanitizeUser(demoUser), demoMode: true } });
    } catch (err) {
      console.error('Demo login error:', err);
      res.status(500).json({ error: 'Akun demo tidak dapat disiapkan. Silakan coba lagi.' });
    }
  });

  router.post('/auth/register', async (req, res) => {
    try {
      const { fullName, email, password, confirmPassword, plan } = req.body ?? {};
      const cleanName = typeof fullName === 'string' ? fullName.trim() : '';
      const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

      if (!cleanName || cleanName.length < 2) {
        res.status(400).json({ error: 'Silakan masukkan nama lengkap Anda (minimal 2 karakter).' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        res.status(400).json({ error: 'Silakan masukkan alamat email yang valid.' });
        return;
      }
      if (typeof password !== 'string' || password.length < 8) {
        res.status(400).json({ error: 'Kata sandi harus terdiri dari minimal 8 karakter.' });
        return;
      }
      if (password !== confirmPassword) {
        res.status(400).json({ error: 'Konfirmasi kata sandi tidak cocok.' });
        return;
      }
      if (plan !== undefined && (typeof plan !== 'string' || !SUBSCRIPTION_PLANS.includes(plan as SubscriptionPlan))) {
        res.status(400).json({ error: 'Tingkat paket yang dipilih tidak valid.' });
        return;
      }
      const initialPlan = (plan ?? 'free') as SubscriptionPlan;

      const result = await mutateStore((db) => {
        if (db.users.some((u) => u.email === cleanEmail)) {
          return { conflict: true as const };
        }
        const { hash, salt } = hashPassword(password);
        const now = new Date().toISOString();
        const userId = makeId('usr');
        const user = {
          id: userId,
          fullName: cleanName,
          email: cleanEmail,
          passwordHash: hash,
          passwordSalt: salt,
          platformRole: 'user' as const,
          onboardingCompleted: false,
          plan: initialPlan,
          status: 'active' as const,
          createdAt: now,
        };
        db.users.push(user);
        db.profiles.push({
          userId,
          headline: '',
          bio: '',
          phone: '',
          location: '',
          avatarUrl: '',
          timezone: 'Asia/Jakarta',
          updatedAt: now,
        });

        const token = generateToken(32);
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        db.sessions.push({
          token,
          userId,
          rememberMe: false,
          expiresAt,
          createdAt: now,
        });

        addNotification(
          db,
          userId,
          null,
          'Selamat Datang di SATURIA',
          'Selesaikan penyiapan workspace untuk memulai.',
          'system',
        );

        return { conflict: false as const, user, token };
      });

      if (result.conflict) {
        res.status(409).json({ error: 'Akun dengan email ini sudah terdaftar.' });
        return;
      }
      setSessionCookie(res, result.token);

      res.status(201).json({
        token: result.token,
        user: sanitizeUser(result.user),
      });
    } catch (err) {
      console.error('Register error:', err);
      res.status(500).json({ error: 'Pendaftaran gagal. Silakan coba lagi.' });
    }
  });

  router.post('/auth/login', async (req, res) => {
    try {
      const { email, password, rememberMe } = req.body ?? {};
      const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      if (!cleanEmail || typeof password !== 'string' || !password) {
        res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
        return;
      }

      const db = await readStore();
      const user = db.users.find((u) => u.email === cleanEmail);
      if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
        res.status(401).json({ error: 'Email atau kata sandi salah.' });
        return;
      }
      if (user.status !== 'active') {
        res.status(403).json({ error: 'Akun ini telah ditangguhkan oleh administrator.' });
        return;
      }

      const remember = Boolean(rememberMe);
      const ttlMs = remember ? 14 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
      const token = generateToken(32);

      await mutateStore((draft) => {
        draft.sessions.push({
          token,
          userId: user.id,
          rememberMe: remember,
          expiresAt: new Date(Date.now() + ttlMs).toISOString(),
          createdAt: new Date().toISOString(),
        });
      });

      setSessionCookie(res, token, remember ? Math.floor(ttlMs / 1000) : undefined);

      res.json({ token, user: sanitizeUser(user) });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Gagal masuk. Silakan coba lagi.' });
    }
  });

  router.post('/auth/logout', async (req: AuthedRequest, res) => {
    try {
      const authHeader = req.headers.authorization;
      const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
      const token = bearer ?? parseCookies(req.headers.cookie)[SESSION_COOKIE_NAME];
      if (token) {
        await mutateStore((db) => {
          db.sessions = db.sessions.filter((s) => s.token !== token);
        });
      }
      clearSessionCookie(res);
      res.json({ ok: true });
    } catch (err) {
      console.error('Logout error:', err);
      res.status(500).json({ error: 'Gagal keluar dari sesi dengan bersih.' });
    }
  });

  router.get('/auth/me', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const db = await readStore();
      const user = req.authUser!;
      const profile = db.profiles.find((p) => p.userId === user.id) ?? null;
      const memberships = db.workspaceMembers.filter((m) => m.userId === user.id);
      const workspaces = memberships
        .map((m) => {
          const ws = db.workspaces.find((w) => w.id === m.workspaceId && w.status !== 'archived');
          if (!ws || ws.type === 'community') return null;
          return {
            ...ws,
            currency: 'IDR',
            ownerPlan: db.users.find((u) => u.id === ws.ownerId)?.plan ?? 'free',
            role: m.role,
            department: m.department ?? null,
            permissions: getPermissionsForRole(ws.type, m.role),
          };
        })
        .filter(Boolean);

      const unreadNotifications = db.notifications.filter((n) => n.userId === user.id && !n.read).length;

      res.json({
        user: {
          ...sanitizeUser(user),
          ...(isDemoSessionToken(req.authToken ?? '') ? { demoMode: true } : {}),
        },
        profile,
        workspaces,
        unreadNotifications,
      });
    } catch (err) {
      console.error('Fetch me error:', err);
      res.status(500).json({ error: 'Gagal memuat konteks akun.' });
    }
  });

  router.put('/auth/password', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { currentPassword, newPassword, confirmPassword } = req.body ?? {};
      if (typeof currentPassword !== 'string' || !currentPassword) {
        res.status(400).json({ error: 'Kata sandi saat ini wajib diisi.' });
        return;
      }
      if (typeof newPassword !== 'string' || newPassword.length < 8) {
        res.status(400).json({ error: 'Kata sandi baru minimal harus 8 karakter.' });
        return;
      }
      if (newPassword !== confirmPassword) {
        res.status(400).json({ error: 'Konfirmasi kata sandi baru tidak cocok.' });
        return;
      }

      const changed = await mutateStore((db) => {
        const user = db.users.find((item) => item.id === req.authUser!.id);
        if (!user || !verifyPassword(currentPassword, user.passwordHash, user.passwordSalt)) return false;
        const { hash, salt } = hashPassword(newPassword);
        user.passwordHash = hash;
        user.passwordSalt = salt;
        db.sessions = db.sessions.filter((session) => session.userId !== user.id || session.token === req.authToken);
        return true;
      });

      if (!changed) {
        res.status(400).json({ error: 'Kata sandi saat ini salah.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('Password change error:', err);
      res.status(500).json({ error: 'Gagal mengubah kata sandi.' });
    }
  });

  router.put('/auth/profile', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { fullName, headline, bio, phone, location, timezone, primaryPurpose, onboardingCompleted, plan } =
        req.body ?? {};
      if (plan !== undefined && (typeof plan !== 'string' || !SUBSCRIPTION_PLANS.includes(plan as SubscriptionPlan))) {
        res.status(400).json({ error: 'Tingkat paket yang dipilih tidak valid.' });
        return;
      }

      const updated = await mutateStore((db) => {
        const user = db.users.find((u) => u.id === req.authUser!.id);
        if (!user) return null;
        if (typeof plan === 'string' && plan !== user.plan) {
          return {
            error: 'Tingkat paket terkunci setelah pendaftaran. Hubungi admin untuk menghapus akun dan data sebelum mendaftar ulang.',
          };
        }
        if (typeof fullName === 'string' && fullName.trim().length >= 2) {
          user.fullName = fullName.trim();
        }
        if (typeof primaryPurpose === 'string') {
          user.primaryPurpose = primaryPurpose.trim();
        }
        if (typeof onboardingCompleted === 'boolean') {
          user.onboardingCompleted = onboardingCompleted;
        }
        let profile = db.profiles.find((p) => p.userId === user.id);
        if (!profile) {
          profile = {
            userId: user.id,
            headline: '',
            bio: '',
            phone: '',
            location: '',
            avatarUrl: '',
            timezone: 'Asia/Jakarta',
            updatedAt: new Date().toISOString(),
          };
          db.profiles.push(profile);
        }
        if (typeof headline === 'string') profile.headline = headline.trim();
        if (typeof bio === 'string') profile.bio = bio.trim();
        if (typeof phone === 'string') profile.phone = phone.trim();
        if (typeof location === 'string') profile.location = location.trim();
        if (typeof timezone === 'string' && timezone.trim()) profile.timezone = timezone.trim();
        profile.updatedAt = new Date().toISOString();

        return { user: sanitizeUser(user), profile };
      });

      if (updated && 'error' in updated) {
        res.status(409).json({ error: updated.error });
        return;
      }
      res.json(updated);
    } catch (err) {
      console.error('Profile update error:', err);
      res.status(500).json({ error: 'Gagal memperbarui profil.' });
    }
  });

  // =========================================================================
  // PLATFORM SUPER ADMIN BOOTSTRAP & PANEL
  // =========================================================================

  router.get('/admin/bootstrap-status', async (_req, res) => {
    const db = await readStore();
    const hasSuperAdmin = db.users.some((u) => u.platformRole === 'super_admin');
    const envConfigured = Boolean(process.env.SATURIA_ADMIN_PASSCODE?.trim());
    res.json({ claimed: hasSuperAdmin, envPasscodeConfigured: envConfigured });
  });

  router.post('/admin/claim', async (req, res) => {
    try {
      const { fullName, email, password, passcode } = req.body ?? {};
      const envPasscode = process.env.SATURIA_ADMIN_PASSCODE?.trim();

      if (envPasscode) {
        if (typeof passcode !== 'string' || passcode.length !== envPasscode.length) {
          res.status(403).json({ error: 'Kode akses administrator tidak valid.' });
          return;
        }
        if (!crypto.timingSafeEqual(Buffer.from(passcode), Buffer.from(envPasscode))) {
          res.status(403).json({ error: 'Kode akses administrator tidak valid.' });
          return;
        }
      }

      const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      const cleanName = typeof fullName === 'string' ? fullName.trim() : 'Administrator Platform';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        res.status(400).json({ error: 'Email administrator yang valid diperlukan.' });
        return;
      }
      if (typeof password !== 'string' || password.length < 8) {
        res.status(400).json({ error: 'Kata sandi administrator minimal 8 karakter.' });
        return;
      }

      const result = await mutateStore((db) => {
        const existingAdmin = db.users.find((u) => u.platformRole === 'super_admin');
        if (existingAdmin && !envPasscode) {
          return { locked: true as const };
        }
        const existingUser = db.users.find((u) => u.email === cleanEmail);
        const { hash, salt } = hashPassword(password);
        const now = new Date().toISOString();

        let adminUser = existingUser;
        if (adminUser) {
          adminUser.platformRole = 'super_admin';
          adminUser.passwordHash = hash;
          adminUser.passwordSalt = salt;
          adminUser.onboardingCompleted = true;
        } else {
          adminUser = {
            id: makeId('adm'),
            fullName: cleanName,
            email: cleanEmail,
            passwordHash: hash,
            passwordSalt: salt,
            platformRole: 'super_admin',
            onboardingCompleted: true,
            primaryPurpose: 'Administrasi Platform',
            plan: 'enterprise',
            status: 'active',
            createdAt: now,
          };
          db.users.push(adminUser);
          db.profiles.push({
            userId: adminUser.id,
            headline: 'Super Admin Platform SATURIA',
            bio: 'Tata kelola sistem, verifikasi, dan moderasi.',
            phone: '',
            location: 'Global',
            avatarUrl: '',
            timezone: 'Asia/Jakarta',
            updatedAt: now,
          });
        }

        const existingMembership = db.workspaceMembers.some((m) => m.userId === adminUser.id);
        if (!existingMembership) {
          const wsId = makeId('ws');
          db.workspaces.push({
            id: wsId,
            name: 'Operasional Platform',
            slug: `platform-ops-${wsId.slice(-4)}`,
            type: 'organization',
            description: 'Workspace tata kelola platform, operasional, dan administrasi.',
            currency: 'IDR',
            industry: 'Tata Kelola Platform',
            ownerId: adminUser.id,
            verificationStatus: 'verified',
            status: 'active',
            createdAt: now,
          });
          db.workspaceMembers.push({
            id: makeId('mem'),
            workspaceId: wsId,
            userId: adminUser.id,
            role: 'owner',
            department: 'Administrasi',
            joinedAt: now,
          });
        }

        const token = generateToken(32);
        db.sessions.push({
          token,
          userId: adminUser.id,
          rememberMe: false,
          expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
          createdAt: now,
        });

        addAudit(
          db,
          null,
          adminUser.id,
          adminUser.email,
          'ADMIN_CLAIMED',
          'user',
          adminUser.id,
          `Akses Super Admin Platform diinisialisasi oleh ${adminUser.email}.`,
        );

        return { locked: false as const, user: adminUser, token };
      });

      if (result.locked) {
        res.status(409).json({ error: 'Super Admin Platform sudah diklaim. Silakan masuk sebagai gantinya.' });
        return;
      }

      res.status(201).json({ token: result.token, user: sanitizeUser(result.user) });
    } catch (err) {
      console.error('Admin claim error:', err);
      res.status(500).json({ error: 'Tidak dapat menginisialisasi akses Super Admin.' });
    }
  });

  router.get('/admin/overview', requireAuth, requireSuperAdmin, async (_req, res) => {
    const db = await readStore();
    const workspacesByType = {
      personal: db.workspaces.filter((w) => w.type === 'personal').length,
      business: db.workspaces.filter((w) => w.type === 'business').length,
      organization: db.workspaces.filter((w) => w.type === 'organization').length,
      community: db.workspaces.filter((w) => w.type === 'community').length,
    };
    const plansCount = {
      free: db.users.filter((u) => u.plan === 'free').length,
      personal_pro: db.users.filter((u) => u.plan === 'personal_pro').length,
      business: db.users.filter((u) => u.plan === 'business').length,
      enterprise: db.users.filter((u) => u.plan === 'enterprise').length,
    };
    res.json({
      totalUsers: db.users.length,
      totalWorkspaces: db.workspaces.length,
      pendingVerifications: db.workspaces.filter((w) => w.verificationStatus === 'pending').length,
      totalListings: db.listings.length,
      totalCommunities: db.communities.length,
      totalOrders: db.orders.length,
      workspacesByType,
      plansCount,
    });
  });

  router.get('/admin/users', requireAuth, requireSuperAdmin, async (_req, res) => {
    const db = await readStore();
    res.json({ users: db.users.map(sanitizeUser) });
  });

  router.patch('/admin/users/:uid', requireAuth, requireSuperAdmin, async (req: AuthedRequest, res) => {
    const { status, plan } = req.body ?? {};
    const uid = String(req.params.uid);
    if (plan !== undefined && (typeof plan !== 'string' || !SUBSCRIPTION_PLANS.includes(plan as SubscriptionPlan))) {
      res.status(400).json({ error: 'Tingkat paket yang dipilih tidak valid.' });
      return;
    }
    const updated = await mutateStore((db) => {
      const target = db.users.find((u) => u.id === uid);
      if (!target) return null;
      if (typeof plan === 'string' && plan !== target.plan) {
        return {
          error: 'Tingkat paket terkunci setelah pendaftaran. Hapus akun beserta datanya sebelum pengguna mendaftar ulang.',
        };
      }
      if (status === 'active' || status === 'suspended') target.status = status;
      addAudit(
        db,
        null,
        req.authUser!.id,
        req.authUser!.email,
        'ADMIN_USER_UPDATED',
        'user',
        uid,
        `Memperbarui pengguna ${target.email} (status=${target.status}, tingkat=${target.plan}).`,
      );
      return { user: sanitizeUser(target) };
    });
    if (!updated) {
      res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
      return;
    }
    if ('error' in updated) {
      res.status(409).json({ error: updated.error });
      return;
    }
    res.json(updated);
  });

  router.get('/admin/workspaces', requireAuth, requireSuperAdmin, async (_req, res) => {
    const db = await readStore();
    const rows = db.workspaces.map((w) => {
      const owner = db.users.find((u) => u.id === w.ownerId);
      const memberCount = db.workspaceMembers.filter((m) => m.workspaceId === w.id).length;
      return {
        ...w,
        ownerEmail: owner?.email ?? 'tidak diketahui',
        ownerName: owner?.fullName ?? 'Tidak diketahui',
        memberCount,
      };
    });
    res.json({ workspaces: rows });
  });

  router.patch('/admin/workspaces/:wid', requireAuth, requireSuperAdmin, async (req: AuthedRequest, res) => {
    const { verificationStatus, status } = req.body ?? {};
    const wid = String(req.params.wid);
    const updated = await mutateStore((db) => {
      const ws = db.workspaces.find((w) => w.id === wid);
      if (!ws) return null;
      if (['unverified', 'pending', 'verified', 'rejected'].includes(verificationStatus)) {
        ws.verificationStatus = verificationStatus;
        for (const lst of db.listings) {
          if (lst.workspaceId === wid) {
            lst.verified = verificationStatus === 'verified';
          }
        }
      }
      if (status === 'active' || status === 'archived') ws.status = status;
      addAudit(
        db,
        wid,
        req.authUser!.id,
        req.authUser!.email,
        'ADMIN_WORKSPACE_REVIEWED',
        'workspace',
        wid,
        `Mengatur verifikasi "${ws.name}"=${ws.verificationStatus}, status=${ws.status}.`,
      );
      return ws;
    });
    if (!updated) {
      res.status(404).json({ error: 'Workspace tidak ditemukan.' });
      return;
    }
    res.json({ workspace: updated });
  });

  router.get('/admin/moderation', requireAuth, requireSuperAdmin, async (_req, res) => {
    const db = await readStore();
    res.json({
      listings: db.listings,
      communities: db.communities,
    });
  });

  router.patch('/admin/moderation/:kind/:id', requireAuth, requireSuperAdmin, async (req: AuthedRequest, res) => {
    const { kind, id } = req.params;
    const { moderationStatus } = req.body ?? {};
    const result = await mutateStore((db) => {
      if (kind === 'listing') {
        const item = db.listings.find((l) => l.id === id);
        if (!item) return null;
        if (['approved', 'pending', 'flagged'].includes(moderationStatus)) {
          item.moderationStatus = moderationStatus;
        }
        addAudit(
          db,
          item.workspaceId,
          req.authUser!.id,
          req.authUser!.email,
          'ADMIN_MODERATION_LISTING',
          'listing',
          item.id,
          `Moderasi listing "${item.title}" diatur ke ${item.moderationStatus}.`,
        );
        return item;
      }
      if (kind === 'community') {
        const item = db.communities.find((c) => c.id === id);
        if (!item) return null;
        if (moderationStatus === 'approved' || moderationStatus === 'flagged') {
          item.moderationStatus = moderationStatus;
        }
        addAudit(
          db,
          item.workspaceId,
          req.authUser!.id,
          req.authUser!.email,
          'ADMIN_MODERATION_COMMUNITY',
          'community',
          item.id,
          `Moderasi komunitas "${item.name}" diatur ke ${item.moderationStatus}.`,
        );
        return item;
      }
      return null;
    });

    if (!result) {
      res.status(404).json({ error: 'Item tidak ditemukan.' });
      return;
    }
    res.json({ item: result });
  });

  router.get('/admin/audit-logs', requireAuth, requireSuperAdmin, async (_req, res) => {
    const db = await readStore();
    res.json({ logs: db.auditLogs.slice(0, 100) });
  });

  // =========================================================================
  // WORKSPACE MANAGEMENT & CONTEXTUAL DASHBOARD
  // =========================================================================

  router.get('/workspaces', requireAuth, async (req: AuthedRequest, res) => {
    const db = await readStore();
    const userId = req.authUser!.id;
    const workspaces = db.workspaceMembers
      .filter((m) => m.userId === userId)
      .map((m) => {
        const ws = db.workspaces.find((w) => w.id === m.workspaceId && w.status !== 'archived');
        if (!ws || ws.type === 'community') return null;
        return {
          ...ws,
          currency: 'IDR',
          ownerPlan: db.users.find((u) => u.id === ws.ownerId)?.plan ?? 'free',
          role: m.role,
          department: m.department ?? null,
          permissions: getPermissionsForRole(ws.type, m.role),
        };
      })
      .filter(Boolean);
    res.json({ workspaces });
  });

  router.post('/workspaces', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const { name, type, description, industry, completeOnboarding } = req.body ?? {};
      const cleanName = typeof name === 'string' ? name.trim() : '';
      const validTypes: WorkspaceType[] = ['personal', 'business', 'organization'];
      if (!cleanName || cleanName.length < 2) {
        res.status(400).json({ error: 'Nama workspace minimal harus 2 karakter.' });
        return;
      }
      if (!validTypes.includes(type)) {
        res.status(400).json({ error: 'Jenis workspace tidak valid.' });
        return;
      }

      const created = await mutateStore((db) => {
        const owner = db.users.find((u) => u.id === req.authUser!.id);
        if (!owner) return { error: 'Akun pemilik tidak ditemukan.' };
        const tier = getTierMeta(owner.plan);
        const ownedWorkspaces = db.workspaces.filter(
          (workspace) => workspace.ownerId === owner.id && workspace.status !== 'archived',
        );
        if (
          owner.platformRole !== 'super_admin' &&
          (!tier.workspaceTypes.includes(type) ||
            (tier.maxWorkspaces !== null && ownedWorkspaces.length >= tier.maxWorkspaces))
        ) {
          return {
            error: `${tier.tierLabel} hanya mengizinkan ${tier.workspaceTypes.map((workspaceType) => workspaceType).join(', ')} dan maksimal ${tier.maxWorkspaces ?? 'tanpa batas'} workspace.`,
          };
        }
        if (
          owner.platformRole !== 'super_admin' &&
          tier.maxWorkspaces !== null &&
          ownedWorkspaces.some((workspace) => workspace.type === type)
        ) {
          return { error: `Workspace ${type} sudah dibuat pada paket ini.` };
        }
        const now = new Date().toISOString();
        const wid = makeId('ws');
        const ws = {
          id: wid,
          name: cleanName,
          slug: `${slugify(cleanName)}-${wid.slice(-4)}`,
          type: type as WorkspaceType,
          description: typeof description === 'string' ? description.trim() : '',
          currency: 'IDR',
          industry: typeof industry === 'string' ? industry.trim() : 'Umum',
          ownerId: req.authUser!.id,
          verificationStatus: 'unverified' as const,
          status: 'active' as const,
          createdAt: now,
        };
        db.workspaces.push(ws);
        db.workspaceMembers.push({
          id: makeId('wm'),
          workspaceId: wid,
          userId: req.authUser!.id,
          role: 'owner',
          joinedAt: now,
        });

        if (type === 'business') {
          db.businessProfiles.push({
            workspaceId: wid,
            businessName: cleanName,
            category: ws.industry,
            description: ws.description,
            logoUrl: '',
            coverUrl: '',
            contactEmail: req.authUser!.email,
            contactPhone: '',
            address: '',
            operatingHours: 'Sen–Jum · 09:00 – 17:00',
            isPublic: false,
            updatedAt: now,
          });
        }

        if (type === 'community') {
          const cid = makeId('com');
          db.communities.push({
            id: cid,
            workspaceId: wid,
            name: cleanName,
            category: ws.industry || 'Komunitas',
            description: ws.description || `Hub komunitas ${cleanName}`,
            coverUrl: '/src/assets/images/community_collaboration_hub_1797435069961.jpg',
            memberCount: 1,
            moderationStatus: 'approved',
            createdBy: req.authUser!.id,
            createdAt: now,
          });
          db.communityMembers.push({
            id: makeId('cm'),
            communityId: cid,
            userId: req.authUser!.id,
            role: 'community_admin',
            joinedAt: now,
          });
        }

        if (completeOnboarding) {
          const usr = db.users.find((u) => u.id === req.authUser!.id);
          if (usr) usr.onboardingCompleted = true;
        }

        addAudit(
          db,
          wid,
          req.authUser!.id,
          req.authUser!.email,
          'WORKSPACE_CREATED',
          'workspace',
          wid,
          `Membuat workspace ${type} "${cleanName}".`,
        );

        return {
          workspace: {
          ...ws,
          ownerPlan: owner.plan,
          role: 'owner' as WorkspaceRole,
          department: null,
          permissions: getPermissionsForRole(ws.type, 'owner'),
          },
        };
      });

      if ('error' in created) {
        res.status(403).json({ error: created.error });
        return;
      }
      res.status(201).json(created);
    } catch (err) {
      console.error('Create workspace error:', err);
      res.status(500).json({ error: 'Tidak dapat membuat workspace.' });
    }
  });

  router.patch(
    '/workspaces/:wid',
    requireAuth,
    requireWorkspaceMember,
    requirePermission('workspace:manage'),
    async (req: AuthedRequest, res) => {
      const { name, description, industry, requestVerification } = req.body ?? {};
      const wid = req.workspace!.id;
      const updated = await mutateStore((db) => {
        const ws = db.workspaces.find((w) => w.id === wid)!;
        if (typeof name === 'string' && name.trim().length >= 2) ws.name = name.trim();
        if (typeof description === 'string') ws.description = description.trim();
        ws.currency = 'IDR';
        if (typeof industry === 'string') ws.industry = industry.trim();
        if (requestVerification === true && ws.verificationStatus !== 'verified') {
          ws.verificationStatus = 'pending';
        }
        addAudit(
          db,
          wid,
          req.authUser!.id,
          req.authUser!.email,
          'WORKSPACE_UPDATED',
          'workspace',
          wid,
          `Memperbarui pengaturan untuk "${ws.name}".`,
        );
        return ws;
      });
      res.json({ workspace: updated });
    },
  );

  router.delete(
    '/workspaces/:wid',
    requireAuth,
    requireWorkspaceMember,
    requirePermission('workspace:manage'),
    async (req: AuthedRequest, res) => {
      const wid = req.workspace!.id;
      await mutateStore((db) => {
        const ws = db.workspaces.find((w) => w.id === wid);
        if (ws) ws.status = 'archived';
        addAudit(
          db,
          wid,
          req.authUser!.id,
          req.authUser!.email,
          'WORKSPACE_ARCHIVED',
          'workspace',
          wid,
          `Mengarsipkan workspace ${wid}.`,
        );
      });
      res.json({ ok: true });
    },
  );

  router.get('/workspaces/:wid/members', requireAuth, requireWorkspaceMember, async (req: AuthedRequest, res) => {
    const db = await readStore();
    const wid = req.workspace!.id;
    const workspaceOwner = db.users.find((u) => u.id === req.workspace!.ownerId);
    const tier = getTierMeta(workspaceOwner?.plan ?? 'free');
    const visibleMembers = db.workspaceMembers.filter(
      (member) =>
        member.workspaceId === wid &&
        (tier.teamManagement || member.userId === req.authUser!.id),
    );
    const members = visibleMembers
      .map((m) => {
        const u = db.users.find((usr) => usr.id === m.userId);
        return {
          ...m,
          fullName: u?.fullName ?? 'Tidak diketahui',
          email: u?.email ?? '',
        };
      });
    const invitations = tier.teamManagement
      ? db.invitations.filter((i) => i.workspaceId === wid && i.status === 'pending')
      : [];
    res.json({
      members,
      invitations,
      memberLimit: tier.maxMembersPerWorkspace,
      ownerPlan: workspaceOwner?.plan ?? 'free',
      allowedRoles: getAllowedRolesForWorkspace(req.workspace!.type).filter((role) => role !== 'owner'),
      roleMatrix: ROLE_MATRIX_SUMMARY,
    });
  });

  router.post(
    '/workspaces/:wid/invitations',
    requireAuth,
    requireWorkspaceMember,
    requirePermission('members:manage'),
    async (req: AuthedRequest, res) => {
      const { email, role, department } = req.body ?? {};
      const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      const wid = req.workspace!.id;
      if (!['owner', 'manager'].includes(req.membership?.role ?? '')) {
        res.status(403).json({ error: 'Hanya pemilik atau manajer yang dapat mengundang atau mengubah anggota.' });
        return;
      }
      const allowed = getAllowedRolesForWorkspace(req.workspace!.type);
      if (role === 'owner') {
        res.status(400).json({ error: 'Pemilik workspace tidak dapat ditambahkan sebagai anggota baru.' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        res.status(400).json({ error: 'Email yang valid wajib diisi.' });
        return;
      }
      if (!allowed.includes(role)) {
        res.status(400).json({ error: 'Peran yang dipilih tidak diizinkan untuk jenis workspace ini.' });
        return;
      }

      const out = await mutateStore((db) => {
        const owner = db.users.find((u) => u.id === req.workspace!.ownerId);
        const tier = getTierMeta(owner?.plan ?? 'free');
        if (!tier.teamManagement || !tier.maxMembersPerWorkspace) {
          return { error: 'Paket workspace ini tidak mendukung pengelolaan anggota.' };
        }
        const currentSeats =
          db.workspaceMembers.filter((member) => member.workspaceId === wid).length +
          db.invitations.filter(
            (invitation) => invitation.workspaceId === wid && invitation.status === 'pending',
          ).length;
        if (currentSeats >= tier.maxMembersPerWorkspace) {
          return { error: `Batas ${tier.maxMembersPerWorkspace} anggota (termasuk pemilik) sudah tercapai.` };
        }
        const existingUser = db.users.find((u) => u.email === cleanEmail);
        if (
          db.invitations.some(
            (invitation) =>
              invitation.workspaceId === wid &&
              invitation.email === cleanEmail &&
              invitation.status === 'pending',
          )
        ) {
          return { error: 'Undangan untuk email ini masih menunggu jawaban.' };
        }
        if (existingUser) {
          const alreadyMember = db.workspaceMembers.some(
            (m) => m.workspaceId === wid && m.userId === existingUser.id,
          );
          if (alreadyMember) return { error: 'Pengguna sudah menjadi anggota workspace ini.' };
          const member = {
            id: makeId('wm'),
            workspaceId: wid,
            userId: existingUser.id,
            role: role as WorkspaceRole,
            department: typeof department === 'string' ? department.trim() : undefined,
            joinedAt: new Date().toISOString(),
          };
          db.workspaceMembers.push(member);
          addNotification(
            db,
            existingUser.id,
            wid,
            'Ditambahkan ke workspace',
            `Anda ditambahkan ke "${req.workspace!.name}" sebagai ${role}.`,
            'system',
          );
          addAudit(
            db,
            wid,
            req.authUser!.id,
            req.authUser!.email,
            'MEMBER_ADDED',
            'workspace_member',
            member.id,
            `Menambahkan ${cleanEmail} sebagai ${role}.`,
          );
          return { mode: 'added' as const, member };
        }

        const invitation = {
          id: makeId('inv'),
          workspaceId: wid,
          email: cleanEmail,
          role: role as WorkspaceRole,
          invitedBy: req.authUser!.id,
          status: 'pending' as const,
          createdAt: new Date().toISOString(),
        };
        db.invitations.push(invitation);
        addAudit(
          db,
          wid,
          req.authUser!.id,
          req.authUser!.email,
          'INVITATION_SENT',
          'invitation',
          invitation.id,
          `Mengundang ${cleanEmail} sebagai ${role}.`,
        );
        return { mode: 'invited' as const, invitation };
      });

      if ('error' in out) {
        res.status(409).json({ error: out.error });
        return;
      }
      res.status(201).json(out);
    },
  );

  router.patch(
    '/workspaces/:wid/members/:uid',
    requireAuth,
    requireWorkspaceMember,
    requirePermission('members:manage'),
    async (req: AuthedRequest, res) => {
      const { role, department } = req.body ?? {};
      const wid = req.workspace!.id;
      const targetUid = String(req.params.uid);
      if (!['owner', 'manager'].includes(req.membership?.role ?? '')) {
        res.status(403).json({ error: 'Hanya pemilik atau manajer yang dapat mengubah role anggota.' });
        return;
      }
      const allowed = getAllowedRolesForWorkspace(req.workspace!.type);
      if (role === 'owner') {
        res.status(400).json({ error: 'Tidak dapat menetapkan atau menambah pemilik workspace baru.' });
        return;
      }
      if (role && !allowed.includes(role)) {
        res.status(400).json({ error: 'Peran tidak diizinkan dalam workspace ini.' });
        return;
      }

      const out = await mutateStore((db) => {
        const member = db.workspaceMembers.find((m) => m.workspaceId === wid && m.userId === targetUid);
        if (!member) return { notFound: true as const };
        if (req.membership?.role === 'manager' && member.role === 'owner') {
          return { error: 'Manajer tidak dapat mengubah role pemilik workspace.' as const };
        }
        if (member.role === 'owner' && role && role !== 'owner') {
          const owners = db.workspaceMembers.filter((m) => m.workspaceId === wid && m.role === 'owner');
          if (owners.length <= 1) {
            return { error: 'Tidak dapat menurunkan peran pemilik tunggal workspace.' as const };
          }
        }
        if (role) member.role = role;
        if (typeof department === 'string') member.department = department.trim();
        addAudit(
          db,
          wid,
          req.authUser!.id,
          req.authUser!.email,
          'MEMBER_ROLE_UPDATED',
          'workspace_member',
          member.id,
          `Memperbarui peran anggota ${targetUid} menjadi ${member.role}.`,
        );
        return { member };
      });

      if ('notFound' in out) {
        res.status(404).json({ error: 'Anggota tidak ditemukan.' });
        return;
      }
      if ('error' in out) {
        res.status(400).json({ error: out.error });
        return;
      }
      res.json(out);
    },
  );

  router.delete(
    '/workspaces/:wid/members/:uid',
    requireAuth,
    requireWorkspaceMember,
    requirePermission('members:manage'),
    async (req: AuthedRequest, res) => {
      const wid = req.workspace!.id;
      const targetUid = String(req.params.uid);
      if (!['owner', 'manager'].includes(req.membership?.role ?? '')) {
        res.status(403).json({ error: 'Hanya pemilik atau manajer yang dapat menghapus anggota.' });
        return;
      }
      const out = await mutateStore((db) => {
        const target = db.workspaceMembers.find((m) => m.workspaceId === wid && m.userId === targetUid);
        if (!target) return { notFound: true as const };
        if (req.membership?.role === 'manager' && target.role === 'owner') {
          return { error: 'Manajer tidak dapat menghapus pemilik workspace.' as const };
        }
        if (target.role === 'owner') {
          const owners = db.workspaceMembers.filter((m) => m.workspaceId === wid && m.role === 'owner');
          if (owners.length <= 1) return { error: 'Tidak dapat menghapus pemilik tunggal workspace.' as const };
        }
        db.workspaceMembers = db.workspaceMembers.filter((m) => !(m.workspaceId === wid && m.userId === targetUid));
        return { ok: true as const };
      });
      if ('notFound' in out) {
        res.status(404).json({ error: 'Anggota tidak ditemukan.' });
        return;
      }
      if ('error' in out) {
        res.status(400).json({ error: out.error });
        return;
      }
      res.json({ ok: true });
    },
  );

  router.get('/workspaces/:wid/dashboard', requireAuth, requireWorkspaceMember, async (req: AuthedRequest, res) => {
    const db = await readStore();
    const ws = req.workspace!;
    const wid = ws.id;
    const permissions = getPermissionsForRole(ws.type, req.membership!.role);

    const tasks = db.tasks.filter((t) => t.workspaceId === wid);
    const projects = db.projects.filter((p) => p.workspaceId === wid);
    const goals = db.goals.filter((g) => g.workspaceId === wid);
    const products = db.products.filter((p) => p.workspaceId === wid);
    const orders = db.orders.filter((o) => o.workspaceId === wid);
    const customers = db.customers.filter((c) => c.workspaceId === wid);
    const txns = db.transactions.filter((t) => t.workspaceId === wid);
    const members = db.workspaceMembers.filter((m) => m.workspaceId === wid);
    const inquiries = db.inquiries.filter((i) => i.targetWorkspaceId === wid);
    const communities = db.communities.filter((c) => c.workspaceId === wid);
    const communityIds = new Set(communities.map((c) => c.id));
    const events = db.communityEvents.filter((e) => communityIds.has(e.communityId));
    const posts = db.communityPosts.filter((p) => communityIds.has(p.communityId));

    const totalActiveTasks = tasks.filter((t) => t.status !== 'completed').length;
    const completedTasks = tasks.filter((t) => t.status === 'completed').length;
    const activeProjects = projects.filter((p) => p.status === 'active').length;

    const totalIncome = txns.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const totalExpenses = txns.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const lowStockProducts = products.filter((p) => p.stock <= p.minStock);

    const upcomingDeadlines = tasks
      .filter((t) => t.status !== 'completed' && t.dueDate)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 5);

    const recentActivities = db.auditLogs.filter((a) => a.workspaceId === wid).slice(0, 8);
    const userNotifications = db.notifications.filter((n) => n.userId === req.authUser!.id).slice(0, 6);

    // Transparent rule-based smart insights derived strictly from workspace data
    const insights: string[] = [];
    if (tasks.length > 0) {
      const rate = Math.round((completedTasks / tasks.length) * 100);
      insights.push(`Tingkat penyelesaian tugas adalah ${rate}% (${completedTasks} dari ${tasks.length} tugas selesai).`);
    }
    if (ws.type === 'business' && lowStockProducts.length > 0) {
      insights.push(
        `${lowStockProducts.length} produk di bawah ambang stok minimum (${lowStockProducts.map((p) => p.name).slice(0, 2).join(', ')}).`,
      );
    }
    if (permissions.includes('finance:read') && txns.length > 0) {
      const net = totalIncome - totalExpenses;
      insights.push(
        net >= 0
          ? `Arus kas bersih positif sebesar $${net.toLocaleString('id-ID')} dari ${txns.length} transaksi tercatat.`
          : `Pengeluaran melebihi pemasukan sebesar $${Math.abs(net).toLocaleString('id-ID')} dari ${txns.length} transaksi tercatat.`,
      );
    }
    if (ws.type === 'business' && inquiries.filter((i) => i.status === 'new').length > 0) {
      insights.push(`${inquiries.filter((i) => i.status === 'new').length} permintaan marketplace baru menunggu balasan.`);
    }

    // Monthly cash flow buckets from actual transactions
    const monthBuckets = new Map<string, { month: string; income: number; expense: number }>();
    for (const t of txns) {
      const month = t.date.slice(0, 7);
      const entry = monthBuckets.get(month) ?? { month, income: 0, expense: 0 };
      if (t.type === 'income') entry.income += t.amount;
      else entry.expense += t.amount;
      monthBuckets.set(month, entry);
    }

    const departments = Array.from(
      new Set(members.map((m) => m.department).filter((d): d is string => Boolean(d))),
    );

    res.json({
      workspace: ws,
      metrics: {
        totalActiveTasks,
        completedTasks,
        totalTasks: tasks.length,
        activeProjects,
        totalGoals: goals.length,
        totalOrders: orders.length,
        pendingOrders: orders.filter((o) => o.status === 'pending' || o.status === 'processing').length,
        totalProducts: products.length,
        totalStock: products.reduce((s, p) => s + p.stock, 0),
        lowStockCount: lowStockProducts.length,
        totalCustomers: customers.length,
        totalIncome: permissions.includes('finance:read') ? totalIncome : 0,
        totalExpenses: permissions.includes('finance:read') ? totalExpenses : 0,
        netCashFlow: permissions.includes('finance:read') ? totalIncome - totalExpenses : 0,
        memberCount: members.length,
        departmentCount: departments.length,
        eventsCount: events.length,
        discussionsCount: posts.length,
        openInquiries: inquiries.filter((i) => i.status === 'new').length,
      },
      cashFlowSeries: permissions.includes('finance:read')
        ? Array.from(monthBuckets.values()).sort((a, b) => a.month.localeCompare(b.month))
        : [],
      upcomingDeadlines,
      recentActivities,
      notifications: userNotifications,
      insights,
    });
  });

  // =========================================================================
  // PRODUCTIVITY MODULE (PROJECTS, TASKS, GOALS, TIME TRACKING)
  // =========================================================================

  router.get('/workspaces/:wid/projects', requireAuth, requireWorkspaceMember, requirePermission('projects:read'), async (req: AuthedRequest, res) => {
    const db = await readStore();
    const wid = req.workspace!.id;
    const projects = db.projects.filter((p) => p.workspaceId === wid);
    res.json({ projects });
  });

  router.post('/workspaces/:wid/projects', requireAuth, requireWorkspaceMember, requirePermission('projects:write'), async (req: AuthedRequest, res) => {
    const { name, description, status, progress, deadline, department, memberIds } = req.body ?? {};
    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Nama proyek wajib diisi.' });
      return;
    }
    const project = await mutateStore((db) => {
      const p = {
        id: makeId('prj'),
        workspaceId: req.workspace!.id,
        name: name.trim(),
        description: typeof description === 'string' ? description.trim() : '',
        status: (['planning', 'active', 'on_hold', 'completed'].includes(status) ? status : 'active') as
          | 'planning'
          | 'active'
          | 'on_hold'
          | 'completed',
        progress: Math.min(100, Math.max(0, Number(progress) || 0)),
        deadline: typeof deadline === 'string' ? deadline : '',
        department: typeof department === 'string' ? department.trim() : undefined,
        memberIds: Array.isArray(memberIds) ? memberIds : [req.authUser!.id],
        createdBy: req.authUser!.id,
        createdAt: new Date().toISOString(),
      };
      db.projects.unshift(p);
      addAudit(db, req.workspace!.id, req.authUser!.id, req.authUser!.email, 'PROJECT_CREATED', 'project', p.id, `Membuat proyek "${p.name}".`);
      return p;
    });
    res.status(201).json({ project });
  });

  router.patch('/workspaces/:wid/projects/:pid', requireAuth, requireWorkspaceMember, requirePermission('projects:write'), async (req: AuthedRequest, res) => {
    const pid = String(req.params.pid);
    const wid = req.workspace!.id;
    const updated = await mutateStore((db) => {
      const p = db.projects.find((item) => item.id === pid && item.workspaceId === wid);
      if (!p) return null;
      const { name, description, status, progress, deadline, department } = req.body ?? {};
      if (typeof name === 'string' && name.trim()) p.name = name.trim();
      if (typeof description === 'string') p.description = description.trim();
      if (['planning', 'active', 'on_hold', 'completed'].includes(status)) p.status = status;
      if (progress !== undefined) p.progress = Math.min(100, Math.max(0, Number(progress) || 0));
      if (typeof deadline === 'string') p.deadline = deadline;
      if (typeof department === 'string') p.department = department.trim();
      return p;
    });
    if (!updated) {
      res.status(404).json({ error: 'Proyek tidak ditemukan.' });
      return;
    }
    res.json({ project: updated });
  });

  router.delete('/workspaces/:wid/projects/:pid', requireAuth, requireWorkspaceMember, requirePermission('projects:write'), async (req: AuthedRequest, res) => {
    const pid = String(req.params.pid);
    const wid = req.workspace!.id;
    await mutateStore((db) => {
      db.projects = db.projects.filter((p) => !(p.id === pid && p.workspaceId === wid));
      for (const task of db.tasks) {
        if (task.workspaceId === wid && task.projectId === pid) task.projectId = null;
      }
    });
    res.json({ ok: true });
  });

  router.get('/workspaces/:wid/tasks', requireAuth, requireWorkspaceMember, requirePermission('tasks:read'), async (req: AuthedRequest, res) => {
    const db = await readStore();
    const wid = req.workspace!.id;
    const tasks = db.tasks.filter((t) => t.workspaceId === wid);
    res.json({ tasks });
  });

  router.post('/workspaces/:wid/tasks', requireAuth, requireWorkspaceMember, requirePermission('tasks:write'), async (req: AuthedRequest, res) => {
    const { title, description, status, priority, projectId, assigneeId, dueDate, attachments } =
      req.body ?? {};
    if (typeof title !== 'string' || !title.trim()) {
      res.status(400).json({ error: 'Judul tugas wajib diisi.' });
      return;
    }
    const task = await mutateStore((db) => {
      const t = {
        id: makeId('tsk'),
        workspaceId: req.workspace!.id,
        projectId: typeof projectId === 'string' && projectId ? projectId : null,
        title: title.trim(),
        description: typeof description === 'string' ? description.trim() : '',
        status: (['todo', 'in_progress', 'review', 'completed'].includes(status) ? status : 'todo') as TaskStatus,
        priority: (['low', 'medium', 'high', 'urgent'].includes(priority) ? priority : 'medium') as TaskPriority,
        assigneeId: typeof assigneeId === 'string' && assigneeId ? assigneeId : req.authUser!.id,
        dueDate: typeof dueDate === 'string' ? dueDate : '',
        estimatedMinutes: 0,
        loggedMinutes: 0,
        attachments: Array.isArray(attachments) ? attachments : [],
        comments: [],
        createdBy: req.authUser!.id,
        createdAt: new Date().toISOString(),
      };
      db.tasks.unshift(t);
      if (t.projectId) {
        const projectTasks = db.tasks.filter((item) => item.workspaceId === req.workspace!.id && item.projectId === t.projectId);
        const completed = projectTasks.filter((item) => item.status === 'completed').length;
        const project = db.projects.find((item) => item.id === t.projectId && item.workspaceId === req.workspace!.id);
        if (project) {
          project.progress = projectTasks.length > 0 ? Math.round((completed / projectTasks.length) * 100) : 0;
          if (project.progress >= 100) project.status = 'completed';
          else if (project.status === 'completed') project.status = 'active';
        }
      }
      addAudit(db, req.workspace!.id, req.authUser!.id, req.authUser!.email, 'TASK_CREATED', 'task', t.id, `Membuat tugas "${t.title}".`);
      return t;
    });
    res.status(201).json({ task });
  });

  router.patch('/workspaces/:wid/tasks/:tid', requireAuth, requireWorkspaceMember, requirePermission('tasks:write'), async (req: AuthedRequest, res) => {
    const tid = String(req.params.tid);
    const wid = req.workspace!.id;
    const updated = await mutateStore((db) => {
      const t = db.tasks.find((item) => item.id === tid && item.workspaceId === wid);
      if (!t) return null;
      const previousProjectId = t.projectId;
      const { title, description, status, priority, projectId, assigneeId, dueDate, attachments } =
        req.body ?? {};
      if (typeof title === 'string' && title.trim()) t.title = title.trim();
      if (typeof description === 'string') t.description = description.trim();
      if (['todo', 'in_progress', 'review', 'completed'].includes(status)) t.status = status;
      if (['low', 'medium', 'high', 'urgent'].includes(priority)) t.priority = priority;
      if (projectId !== undefined) t.projectId = projectId || null;
      if (assigneeId !== undefined) t.assigneeId = assigneeId || null;
      if (typeof dueDate === 'string') t.dueDate = dueDate;
      if (Array.isArray(attachments)) t.attachments = attachments;
      for (const projectIdToSync of new Set([previousProjectId, t.projectId].filter((id): id is string => Boolean(id)))) {
        const projectTasks = db.tasks.filter((item) => item.workspaceId === wid && item.projectId === projectIdToSync);
        const completed = projectTasks.filter((item) => item.status === 'completed').length;
        const progress = projectTasks.length > 0 ? Math.round((completed / projectTasks.length) * 100) : 0;
        const project = db.projects.find((item) => item.id === projectIdToSync && item.workspaceId === wid);
        if (project) {
          project.progress = progress;
          if (progress >= 100) project.status = 'completed';
          else if (project.status === 'completed') project.status = 'active';
        }
      }
      return t;
    });
    if (!updated) {
      res.status(404).json({ error: 'Tugas tidak ditemukan.' });
      return;
    }
    res.json({ task: updated });
  });

  router.post('/workspaces/:wid/tasks/:tid/comments', requireAuth, requireWorkspaceMember, requirePermission('tasks:write'), async (req: AuthedRequest, res) => {
    const tid = String(req.params.tid);
    const wid = req.workspace!.id;
    const { body } = req.body ?? {};
    if (typeof body !== 'string' || !body.trim()) {
      res.status(400).json({ error: 'Komentar tidak boleh kosong.' });
      return;
    }
    const updated = await mutateStore((db) => {
      const t = db.tasks.find((item) => item.id === tid && item.workspaceId === wid);
      if (!t) return null;
      t.comments.push({
        id: makeId('cmt'),
        userId: req.authUser!.id,
        authorName: req.authUser!.fullName,
        body: body.trim(),
        createdAt: new Date().toISOString(),
      });
      return t;
    });
    if (!updated) {
      res.status(404).json({ error: 'Tugas tidak ditemukan.' });
      return;
    }
    res.json({ task: updated });
  });

  router.delete('/workspaces/:wid/tasks/:tid', requireAuth, requireWorkspaceMember, requirePermission('tasks:write'), async (req: AuthedRequest, res) => {
    const tid = String(req.params.tid);
    const wid = req.workspace!.id;
    await mutateStore((db) => {
      const task = db.tasks.find((item) => item.id === tid && item.workspaceId === wid);
      db.tasks = db.tasks.filter((t) => !(t.id === tid && t.workspaceId === wid));
      if (task?.projectId) {
        const projectTasks = db.tasks.filter((item) => item.workspaceId === wid && item.projectId === task.projectId);
        const completed = projectTasks.filter((item) => item.status === 'completed').length;
        const progress = projectTasks.length > 0 ? Math.round((completed / projectTasks.length) * 100) : 0;
        const project = db.projects.find((item) => item.id === task.projectId && item.workspaceId === wid);
        if (project) {
          project.progress = progress;
          if (progress >= 100) project.status = 'completed';
          else if (project.status === 'completed') project.status = 'active';
        }
      }
    });
    res.json({ ok: true });
  });

  router.get('/workspaces/:wid/goals', requireAuth, requireWorkspaceMember, requirePermission('tasks:read'), async (req: AuthedRequest, res) => {
    const db = await readStore();
    res.json({ goals: db.goals.filter((g) => g.workspaceId === req.workspace!.id) });
  });

  router.post('/workspaces/:wid/goals', requireAuth, requireWorkspaceMember, requirePermission('tasks:write'), async (req: AuthedRequest, res) => {
    const { title, category, currentValue, targetValue, unit, deadline } = req.body ?? {};
    if (typeof title !== 'string' || !title.trim()) {
      res.status(400).json({ error: 'Judul target wajib diisi.' });
      return;
    }
    const goal = await mutateStore((db) => {
      const g = {
        id: makeId('gol'),
        workspaceId: req.workspace!.id,
        title: title.trim(),
        category: typeof category === 'string' && category.trim() ? category.trim() : 'Umum',
        currentValue: safePositiveNumber(currentValue, 0),
        targetValue: Math.max(1, safePositiveNumber(targetValue, 100)),
        unit: typeof unit === 'string' && unit.trim() ? unit.trim() : 'unit',
        deadline: typeof deadline === 'string' ? deadline : '',
        ownerId: req.authUser!.id,
        createdAt: new Date().toISOString(),
      };
      db.goals.unshift(g);
      return g;
    });
    res.status(201).json({ goal });
  });

  router.patch('/workspaces/:wid/goals/:gid', requireAuth, requireWorkspaceMember, requirePermission('tasks:write'), async (req: AuthedRequest, res) => {
    const gid = String(req.params.gid);
    const wid = req.workspace!.id;
    const updated = await mutateStore((db) => {
      const g = db.goals.find((item) => item.id === gid && item.workspaceId === wid);
      if (!g) return null;
      const { currentValue, targetValue, title, category, unit, deadline } = req.body ?? {};
      if (typeof title === 'string' && title.trim()) g.title = title.trim();
      if (typeof category === 'string') g.category = category.trim();
      if (typeof unit === 'string') g.unit = unit.trim();
      if (typeof deadline === 'string') g.deadline = deadline;
      if (currentValue !== undefined) g.currentValue = safePositiveNumber(currentValue, g.currentValue);
      if (targetValue !== undefined) g.targetValue = Math.max(1, safePositiveNumber(targetValue, g.targetValue));
      return g;
    });
    if (!updated) {
      res.status(404).json({ error: 'Target tidak ditemukan.' });
      return;
    }
    res.json({ goal: updated });
  });

  router.delete('/workspaces/:wid/goals/:gid', requireAuth, requireWorkspaceMember, requirePermission('tasks:write'), async (req: AuthedRequest, res) => {
    const gid = String(req.params.gid);
    const wid = req.workspace!.id;
    await mutateStore((db) => {
      db.goals = db.goals.filter((g) => !(g.id === gid && g.workspaceId === wid));
    });
    res.json({ ok: true });
  });

  router.get('/workspaces/:wid/time-entries', requireAuth, requireWorkspaceMember, requirePermission('tasks:read'), async (req: AuthedRequest, res) => {
    const db = await readStore();
    res.json({ timeEntries: db.timeEntries.filter((e) => e.workspaceId === req.workspace!.id) });
  });

  router.post('/workspaces/:wid/time-entries', requireAuth, requireWorkspaceMember, requirePermission('tasks:write'), async (req: AuthedRequest, res) => {
    const { taskId, taskTitle, minutes, note } = req.body ?? {};
    const mins = Math.max(1, Math.round(safePositiveNumber(minutes, 0)));
    if (!mins) {
      res.status(400).json({ error: 'Durasi dalam menit harus lebih dari 0.' });
      return;
    }
    const entry = await mutateStore((db) => {
      let resolvedTitle = typeof taskTitle === 'string' && taskTitle.trim() ? taskTitle.trim() : 'Sesi Fokus Umum';
      if (typeof taskId === 'string' && taskId) {
        const task = db.tasks.find((t) => t.id === taskId && t.workspaceId === req.workspace!.id);
        if (task) {
          task.loggedMinutes += mins;
          resolvedTitle = task.title;
        }
      }
      const item = {
        id: makeId('tim'),
        workspaceId: req.workspace!.id,
        taskId: typeof taskId === 'string' && taskId ? taskId : null,
        taskTitle: resolvedTitle,
        userId: req.authUser!.id,
        minutes: mins,
        note: typeof note === 'string' ? note.trim() : '',
        loggedAt: new Date().toISOString(),
      };
      db.timeEntries.unshift(item);
      return item;
    });
    res.status(201).json({ timeEntry: entry });
  });

  router.patch('/workspaces/:wid/time-entries/:eid', requireAuth, requireWorkspaceMember, requirePermission('tasks:write'), async (req: AuthedRequest, res) => {
    const eid = String(req.params.eid);
    const wid = req.workspace!.id;
    const updated = await mutateStore((db) => {
      const entry = db.timeEntries.find((item) => item.id === eid && item.workspaceId === wid);
      if (!entry) return null;
      const nextMinutes = Math.max(1, Math.round(safePositiveNumber(req.body?.minutes, entry.minutes)));
      const previousMinutes = entry.minutes;
      entry.minutes = nextMinutes;
      if (typeof req.body?.note === 'string') entry.note = req.body.note.trim();
      if (entry.taskId) {
        const task = db.tasks.find((item) => item.id === entry.taskId && item.workspaceId === wid);
        if (task) task.loggedMinutes = Math.max(0, task.loggedMinutes - previousMinutes + nextMinutes);
      }
      return entry;
    });
    if (!updated) {
      res.status(404).json({ error: 'Catatan waktu tidak ditemukan.' });
      return;
    }
    res.json({ timeEntry: updated });
  });

  router.delete('/workspaces/:wid/time-entries/:eid', requireAuth, requireWorkspaceMember, requirePermission('tasks:write'), async (req: AuthedRequest, res) => {
    const eid = String(req.params.eid);
    const wid = req.workspace!.id;
    await mutateStore((db) => {
      const entry = db.timeEntries.find((item) => item.id === eid && item.workspaceId === wid);
      if (!entry) return;
      db.timeEntries = db.timeEntries.filter((item) => !(item.id === eid && item.workspaceId === wid));
      if (entry.taskId) {
        const task = db.tasks.find((item) => item.id === entry.taskId && item.workspaceId === wid);
        if (task) task.loggedMinutes = Math.max(0, task.loggedMinutes - entry.minutes);
      }
    });
    res.json({ ok: true });
  });

  // =========================================================================
  // BUSINESS MANAGEMENT & TRANSACTIONAL INVENTORY / ORDERS
  // =========================================================================

  router.get('/workspaces/:wid/business-profile', requireAuth, requireWorkspaceMember, async (req: AuthedRequest, res) => {
    const db = await readStore();
    const profile = db.businessProfiles.find((b) => b.workspaceId === req.workspace!.id) ?? null;
    res.json({ businessProfile: profile });
  });

  router.put(
    '/workspaces/:wid/business-profile',
    requireAuth,
    requireWorkspaceMember,
    requirePermission('business:manage'),
    async (req: AuthedRequest, res) => {
      const wid = req.workspace!.id;
      const { businessName, category, description, contactEmail, contactPhone, address, operatingHours, isPublic } =
        req.body ?? {};
      const profile = await mutateStore((db) => {
        let bp = db.businessProfiles.find((b) => b.workspaceId === wid);
        const now = new Date().toISOString();
        if (!bp) {
          bp = {
            workspaceId: wid,
            businessName: req.workspace!.name,
            category: req.workspace!.industry,
            description: req.workspace!.description,
            logoUrl: '',
            coverUrl: '',
            contactEmail: req.authUser!.email,
            contactPhone: '',
            address: '',
            operatingHours: '',
            isPublic: false,
            updatedAt: now,
          };
          db.businessProfiles.push(bp);
        }
        if (typeof businessName === 'string' && businessName.trim()) bp.businessName = businessName.trim();
        if (typeof category === 'string') bp.category = category.trim();
        if (typeof description === 'string') bp.description = description.trim();
        if (typeof contactEmail === 'string') bp.contactEmail = contactEmail.trim();
        if (typeof contactPhone === 'string') bp.contactPhone = contactPhone.trim();
        if (typeof address === 'string') bp.address = address.trim();
        if (typeof operatingHours === 'string') bp.operatingHours = operatingHours.trim();
        if (typeof isPublic === 'boolean') bp.isPublic = isPublic;
        bp.updatedAt = now;

        addAudit(db, wid, req.authUser!.id, req.authUser!.email, 'BUSINESS_PROFILE_UPDATED', 'business_profile', wid, `Memperbarui profil bisnis untuk ${bp.businessName}.`);
        return bp;
      });
      res.json({ businessProfile: profile });
    },
  );

  router.get('/workspaces/:wid/products', requireAuth, requireWorkspaceMember, requirePermission('products:read'), async (req: AuthedRequest, res) => {
    const db = await readStore();
    res.json({ products: db.products.filter((p) => p.workspaceId === req.workspace!.id) });
  });

  router.post('/workspaces/:wid/products', requireAuth, requireWorkspaceMember, requirePermission('products:write'), async (req: AuthedRequest, res) => {
    const { name, sku, category, description, price, cost, stock, minStock, supplierId, status, imageUrl } =
      req.body ?? {};
    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Nama produk wajib diisi.' });
      return;
    }
    const out = await mutateStore((db) => {
      const now = new Date().toISOString();
      const initialStock = Math.round(safePositiveNumber(stock, 0));
      const prod = {
        id: makeId('prd'),
        workspaceId: req.workspace!.id,
        sku: typeof sku === 'string' && sku.trim() ? sku.trim().toUpperCase() : `SKU-${makeId('').slice(-5).toUpperCase()}`,
        name: name.trim(),
        category: typeof category === 'string' && category.trim() ? category.trim() : 'Umum',
        description: typeof description === 'string' ? description.trim() : '',
        price: safePositiveNumber(price, 0),
        cost: safePositiveNumber(cost, 0),
        stock: initialStock,
        minStock: Math.round(safePositiveNumber(minStock, 5)),
        imageUrl: typeof imageUrl === 'string' ? imageUrl.trim() : '',
        supplierId: typeof supplierId === 'string' && supplierId ? supplierId : null,
        status: (['active', 'draft', 'archived'].includes(status) ? status : 'active') as 'active' | 'draft' | 'archived',
        createdAt: now,
      };
      db.products.unshift(prod);
      if (initialStock > 0) {
        db.stockMovements.unshift({
          id: makeId('mov'),
          workspaceId: req.workspace!.id,
          productId: prod.id,
          productName: prod.name,
          type: 'stock_in',
          quantityDelta: initialStock,
          previousStock: 0,
          newStock: initialStock,
          reason: 'Stok awal katalog',
          actorId: req.authUser!.id,
          createdAt: now,
        });
      }
      addAudit(db, req.workspace!.id, req.authUser!.id, req.authUser!.email, 'PRODUCT_CREATED', 'product', prod.id, `Menambahkan produk "${prod.name}" ($${prod.price}, stok=${initialStock}).`);
      return prod;
    });
    res.status(201).json({ product: out });
  });

  router.patch('/workspaces/:wid/products/:pid', requireAuth, requireWorkspaceMember, requirePermission('products:write'), async (req: AuthedRequest, res) => {
    const pid = String(req.params.pid);
    const wid = req.workspace!.id;
    const updated = await mutateStore((db) => {
      const prod = db.products.find((p) => p.id === pid && p.workspaceId === wid);
      if (!prod) return null;
      const { name, sku, category, description, price, cost, minStock, supplierId, status } = req.body ?? {};
      if (typeof name === 'string' && name.trim()) prod.name = name.trim();
      if (typeof sku === 'string' && sku.trim()) prod.sku = sku.trim().toUpperCase();
      if (typeof category === 'string' && category.trim()) prod.category = category.trim();
      if (typeof description === 'string') prod.description = description.trim();
      if (price !== undefined) prod.price = safePositiveNumber(price, prod.price);
      if (cost !== undefined) prod.cost = safePositiveNumber(cost, prod.cost);
      if (minStock !== undefined) prod.minStock = Math.round(safePositiveNumber(minStock, prod.minStock));
      if (supplierId !== undefined) prod.supplierId = supplierId || null;
      if (['active', 'draft', 'archived'].includes(status)) prod.status = status;
      return prod;
    });
    if (!updated) {
      res.status(404).json({ error: 'Produk tidak ditemukan.' });
      return;
    }
    res.json({ product: updated });
  });

  router.delete('/workspaces/:wid/products/:pid', requireAuth, requireWorkspaceMember, requirePermission('products:write'), async (req: AuthedRequest, res) => {
    const pid = String(req.params.pid);
    const wid = req.workspace!.id;
    await mutateStore((db) => {
      db.products = db.products.filter((p) => !(p.id === pid && p.workspaceId === wid));
    });
    res.json({ ok: true });
  });

  router.get('/workspaces/:wid/customers', requireAuth, requireWorkspaceMember, requirePermission('orders:read'), async (req: AuthedRequest, res) => {
    const db = await readStore();
    const wid = req.workspace!.id;
    const customers = db.customers
      .filter((c) => c.workspaceId === wid)
      .map((c) => {
        const customerOrders = db.orders.filter((o) => o.workspaceId === wid && o.customerId === c.id);
        return {
          ...c,
          orderCount: customerOrders.length,
          totalSpent: customerOrders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.totalAmount, 0),
        };
      });
    res.json({ customers });
  });

  router.post('/workspaces/:wid/customers', requireAuth, requireWorkspaceMember, requirePermission('orders:write'), async (req: AuthedRequest, res) => {
    const { name, email, phone, company, notes } = req.body ?? {};
    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Nama pelanggan wajib diisi.' });
      return;
    }
    const customer = await mutateStore((db) => {
      const c = {
        id: makeId('cus'),
        workspaceId: req.workspace!.id,
        name: name.trim(),
        email: typeof email === 'string' ? email.trim() : '',
        phone: typeof phone === 'string' ? phone.trim() : '',
        company: typeof company === 'string' ? company.trim() : '',
        notes: typeof notes === 'string' ? notes.trim() : '',
        createdAt: new Date().toISOString(),
      };
      db.customers.unshift(c);
      return c;
    });
    res.status(201).json({ customer });
  });

  router.delete('/workspaces/:wid/customers/:cid', requireAuth, requireWorkspaceMember, requirePermission('orders:write'), async (req: AuthedRequest, res) => {
    const cid = String(req.params.cid);
    const wid = req.workspace!.id;
    await mutateStore((db) => {
      db.customers = db.customers.filter((c) => !(c.id === cid && c.workspaceId === wid));
    });
    res.json({ ok: true });
  });

  router.get('/workspaces/:wid/suppliers', requireAuth, requireWorkspaceMember, requirePermission('inventory:read'), async (req: AuthedRequest, res) => {
    const db = await readStore();
    res.json({ suppliers: db.suppliers.filter((s) => s.workspaceId === req.workspace!.id) });
  });

  router.post('/workspaces/:wid/suppliers', requireAuth, requireWorkspaceMember, requirePermission('inventory:write'), async (req: AuthedRequest, res) => {
    const { name, contactName, email, phone, category, leadTimeDays } = req.body ?? {};
    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Nama pemasok wajib diisi.' });
      return;
    }
    const supplier = await mutateStore((db) => {
      const s = {
        id: makeId('sup'),
        workspaceId: req.workspace!.id,
        name: name.trim(),
        contactName: typeof contactName === 'string' ? contactName.trim() : '',
        email: typeof email === 'string' ? email.trim() : '',
        phone: typeof phone === 'string' ? phone.trim() : '',
        category: typeof category === 'string' && category.trim() ? category.trim() : 'Umum',
        leadTimeDays: Math.max(1, Math.round(safePositiveNumber(leadTimeDays, 7))),
        createdAt: new Date().toISOString(),
      };
      db.suppliers.unshift(s);
      return s;
    });
    res.status(201).json({ supplier });
  });

  router.get('/workspaces/:wid/orders', requireAuth, requireWorkspaceMember, requirePermission('orders:read'), async (req: AuthedRequest, res) => {
    const db = await readStore();
    res.json({ orders: db.orders.filter((o) => o.workspaceId === req.workspace!.id) });
  });

  router.post('/workspaces/:wid/orders', requireAuth, requireWorkspaceMember, requirePermission('orders:write'), async (req: AuthedRequest, res) => {
    const { customerId, customerName, items, status, notes } = req.body ?? {};
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Pesanan harus berisi minimal satu item produk.' });
      return;
    }
    const wid = req.workspace!.id;
    const orderStatus: OrderStatus = ['pending', 'processing', 'completed', 'cancelled'].includes(status)
      ? status
      : 'pending';

    const result = await mutateStore((db) => {
      const resolvedItems = [];
      let totalAmount = 0;

      // Validate all items & stock atomically before mutating
      for (const raw of items) {
        const qty = Math.round(safePositiveNumber(raw?.quantity, 0));
        const prod = db.products.find((p) => p.id === raw?.productId && p.workspaceId === wid);
        if (!prod || qty <= 0) {
          return { error: 'Produk atau jumlah dalam pesanan tidak valid.' };
        }
        if (orderStatus !== 'cancelled' && prod.stock < qty) {
          return { error: `Stok tidak mencukupi untuk "${prod.name}" (tersedia: ${prod.stock}, diminta: ${qty}).` };
        }
        const subtotal = Number((prod.price * qty).toFixed(2));
        totalAmount += subtotal;
        resolvedItems.push({
          productId: prod.id,
          productName: prod.name,
          quantity: qty,
          unitPrice: prod.price,
          subtotal,
        });
      }

      const now = new Date().toISOString();
      const oid = makeId('ord');
      const orderNumber = `ORD-${new Date().getFullYear()}-${String(1000 + db.orders.length + 1)}`;
      let resolvedCustomerName = typeof customerName === 'string' && customerName.trim() ? customerName.trim() : 'Pelanggan Langsung';
      if (typeof customerId === 'string' && customerId) {
        const cust = db.customers.find((c) => c.id === customerId && c.workspaceId === wid);
        if (cust) resolvedCustomerName = cust.name;
      }

      const order = {
        id: oid,
        workspaceId: wid,
        orderNumber,
        customerId: typeof customerId === 'string' && customerId ? customerId : null,
        customerName: resolvedCustomerName,
        items: resolvedItems,
        totalAmount: Number(totalAmount.toFixed(2)),
        status: orderStatus,
        notes: typeof notes === 'string' ? notes.trim() : '',
        createdBy: req.authUser!.id,
        createdAt: now,
      };

      // Deduct stock transactionally if order is active
      if (orderStatus !== 'cancelled') {
        for (const item of resolvedItems) {
          const prod = db.products.find((p) => p.id === item.productId && p.workspaceId === wid)!;
          const prev = prod.stock;
          prod.stock -= item.quantity;
          db.stockMovements.unshift({
            id: makeId('mov'),
            workspaceId: wid,
            productId: prod.id,
            productName: prod.name,
            type: 'stock_out',
            quantityDelta: -item.quantity,
            previousStock: prev,
            newStock: prod.stock,
            reason: `Dialokasikan ke ${orderNumber}`,
            referenceId: oid,
            actorId: req.authUser!.id,
            createdAt: now,
          });
          if (prod.stock <= prod.minStock) {
            addNotification(
              db,
              req.workspace!.ownerId,
              wid,
              'Peringatan stok menipis',
              `${prod.name} tersisa ${prod.stock} unit (ambang minimum: ${prod.minStock}).`,
              'inventory',
            );
          }
        }
      }

      if (orderStatus === 'completed') {
        db.transactions.unshift({
          id: makeId('txn'),
          workspaceId: wid,
          type: 'income',
          category: 'Pendapatan Pesanan',
          amount: order.totalAmount,
          description: `Pesanan ${orderNumber} ${resolvedCustomerName}`,
          accountName: 'Rekening Bisnis',
          date: now.slice(0, 10),
          referenceId: oid,
          createdBy: req.authUser!.id,
          createdAt: now,
        });
      }

      db.orders.unshift(order);
      addAudit(db, wid, req.authUser!.id, req.authUser!.email, 'ORDER_CREATED', 'order', oid, `Membuat ${orderNumber} ($${order.totalAmount}, status=${orderStatus}).`);
      return { order };
    });

    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  router.patch('/workspaces/:wid/orders/:oid', requireAuth, requireWorkspaceMember, requirePermission('orders:write'), async (req: AuthedRequest, res) => {
    const oid = String(req.params.oid);
    const wid = req.workspace!.id;
    const nextStatus = req.body?.status as OrderStatus;
    if (!['pending', 'processing', 'completed', 'cancelled'].includes(nextStatus)) {
      res.status(400).json({ error: 'Status pesanan tidak valid.' });
      return;
    }

    const result = await mutateStore((db) => {
      const order = db.orders.find((o) => o.id === oid && o.workspaceId === wid);
      if (!order) return { notFound: true as const };
      const prevStatus = order.status;
      if (prevStatus === nextStatus) return { order };

      const now = new Date().toISOString();

      // Restoring stock when transitioning to cancelled
      if (prevStatus !== 'cancelled' && nextStatus === 'cancelled') {
        for (const item of order.items) {
          const prod = db.products.find((p) => p.id === item.productId && p.workspaceId === wid);
          if (prod) {
            const prev = prod.stock;
            prod.stock += item.quantity;
            db.stockMovements.unshift({
              id: makeId('mov'),
              workspaceId: wid,
              productId: prod.id,
              productName: prod.name,
              type: 'stock_in',
              quantityDelta: item.quantity,
              previousStock: prev,
              newStock: prod.stock,
              reason: `Dikembalikan dari pembatalan ${order.orderNumber}`,
              referenceId: order.id,
              actorId: req.authUser!.id,
              createdAt: now,
            });
          }
        }
      }

      // Deducting stock if reopening from cancelled
      if (prevStatus === 'cancelled' && nextStatus !== 'cancelled') {
        for (const item of order.items) {
          const prod = db.products.find((p) => p.id === item.productId && p.workspaceId === wid);
          if (!prod || prod.stock < item.quantity) {
            return { error: `Stok tidak mencukupi untuk mengaktifkan kembali pesanan "${item.productName}".` };
          }
        }
        for (const item of order.items) {
          const prod = db.products.find((p) => p.id === item.productId && p.workspaceId === wid)!;
          const prev = prod.stock;
          prod.stock -= item.quantity;
          db.stockMovements.unshift({
            id: makeId('mov'),
            workspaceId: wid,
            productId: prod.id,
            productName: prod.name,
            type: 'stock_out',
            quantityDelta: -item.quantity,
            previousStock: prev,
            newStock: prod.stock,
            reason: `Dialokasikan ulang ke ${order.orderNumber}`,
            referenceId: order.id,
            actorId: req.authUser!.id,
            createdAt: now,
          });
        }
      }

      // Auto-post revenue once when marked completed
      if (nextStatus === 'completed' && !db.transactions.some((t) => t.referenceId === order.id && t.type === 'income')) {
        db.transactions.unshift({
          id: makeId('txn'),
          workspaceId: wid,
          type: 'income',
          category: 'Pendapatan Pesanan',
          amount: order.totalAmount,
          description: `Pesanan ${order.orderNumber} ${order.customerName}`,
          accountName: 'Rekening Bisnis',
          date: now.slice(0, 10),
          referenceId: order.id,
          createdBy: req.authUser!.id,
          createdAt: now,
        });
      }

      order.status = nextStatus;
      addAudit(db, wid, req.authUser!.id, req.authUser!.email, 'ORDER_STATUS_CHANGED', 'order', order.id, `Mengubah ${order.orderNumber} dari ${prevStatus} menjadi ${nextStatus}.`);
      return { order };
    });

    if ('notFound' in result) {
      res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
      return;
    }
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  // =========================================================================
  // INVENTORY MODULE
  // =========================================================================

  router.get('/workspaces/:wid/inventory', requireAuth, requireWorkspaceMember, requirePermission('inventory:read'), async (req: AuthedRequest, res) => {
    const db = await readStore();
    const wid = req.workspace!.id;
    const products = db.products.filter((p) => p.workspaceId === wid);
    const movements = db.stockMovements.filter((m) => m.workspaceId === wid);
    const suppliers = db.suppliers.filter((s) => s.workspaceId === wid);
    res.json({
      summary: {
        totalProducts: products.length,
        totalStock: products.reduce((s, p) => s + p.stock, 0),
        lowStockProducts: products.filter((p) => p.stock <= p.minStock).length,
        inventoryValue: products.reduce((s, p) => s + p.stock * p.cost, 0),
      },
      products,
      movements,
      suppliers,
    });
  });

  router.post('/workspaces/:wid/inventory/movements', requireAuth, requireWorkspaceMember, requirePermission('inventory:write'), async (req: AuthedRequest, res) => {
    const { productId, type, quantity, reason } = req.body ?? {};
    const wid = req.workspace!.id;
    const qty = Math.round(Number(quantity));
    if (!['stock_in', 'stock_out', 'adjustment'].includes(type)) {
      res.status(400).json({ error: 'Jenis pergerakan stok tidak valid.' });
      return;
    }
    if (!Number.isFinite(qty) || (type !== 'adjustment' && qty <= 0) || (type === 'adjustment' && qty < 0)) {
      res.status(400).json({ error: 'Jumlah harus berupa angka valid non-negatif.' });
      return;
    }

    const result = await mutateStore((db) => {
      const prod = db.products.find((p) => p.id === productId && p.workspaceId === wid);
      if (!prod) return { notFound: true as const };

      const prev = prod.stock;
      let next = prev;
      let delta = 0;

      if (type === 'stock_in') {
        next = prev + qty;
        delta = qty;
      } else if (type === 'stock_out') {
        if (prev < qty) return { error: `Tidak dapat mengurangi ${qty} unit; stok tersedia hanya ${prev}.` };
        next = prev - qty;
        delta = -qty;
      } else {
        // adjustment sets exact stock count
        next = qty;
        delta = qty - prev;
      }

      prod.stock = next;
      const defaultReason = type === 'stock_in' ? 'Stok masuk manual' : type === 'stock_out' ? 'Stok keluar manual' : 'Penyesuaian stok manual';
      const movement = {
        id: makeId('mov'),
        workspaceId: wid,
        productId: prod.id,
        productName: prod.name,
        type: type as 'stock_in' | 'stock_out' | 'adjustment',
        quantityDelta: delta,
        previousStock: prev,
        newStock: next,
        reason: typeof reason === 'string' && reason.trim() ? reason.trim() : defaultReason,
        actorId: req.authUser!.id,
        createdAt: new Date().toISOString(),
      };
      db.stockMovements.unshift(movement);

      if (next <= prod.minStock) {
        addNotification(
          db,
          req.workspace!.ownerId,
          wid,
          'Peringatan stok menipis',
          `Stok ${prod.name} diperbarui menjadi ${next} unit (min: ${prod.minStock}).`,
          'inventory',
        );
      }

      addAudit(db, wid, req.authUser!.id, req.authUser!.email, 'STOCK_MOVEMENT', 'product', prod.id, `${prod.name}: ${prev} -> ${next} (${movement.reason}).`);
      return { product: prod, movement };
    });

    if ('notFound' in result) {
      res.status(404).json({ error: 'Produk tidak ditemukan.' });
      return;
    }
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  router.get('/workspaces/:wid/data-version', requireAuth, requireWorkspaceMember, async (req: AuthedRequest, res) => {
    const db = await readStore();
    const wid = req.workspace!.id;
    const state = [
      db.transactions.filter((item) => item.workspaceId === wid).map((item) => ({ id: item.id, createdAt: item.createdAt })),
      db.budgets.filter((item) => item.workspaceId === wid).map((item) => ({ id: item.id, category: item.category, limitAmount: item.limitAmount, period: item.period, createdAt: item.createdAt })),
      db.receivablesPayables.filter((item) => item.workspaceId === wid).map((item) => ({ id: item.id, kind: item.kind, amount: item.amount, status: item.status, dueDate: item.dueDate, createdAt: item.createdAt })),
      db.tasks.filter((item) => item.workspaceId === wid).map((item) => ({ id: item.id, status: item.status, title: item.title, assigneeId: item.assigneeId, dueDate: item.dueDate })),
      db.projects.filter((item) => item.workspaceId === wid).map((item) => ({ id: item.id, status: item.status, name: item.name, deadline: item.deadline })),
      db.products.filter((item) => item.workspaceId === wid).map((item) => ({ id: item.id, name: item.name, stock: item.stock, price: item.price })),
      db.orders.filter((item) => item.workspaceId === wid).map((item) => ({ id: item.id, status: item.status, totalAmount: item.totalAmount })),
      db.customers.filter((item) => item.workspaceId === wid).map((item) => ({ id: item.id, name: item.name, email: item.email })),
      db.suppliers.filter((item) => item.workspaceId === wid).map((item) => ({ id: item.id, name: item.name, leadTimeDays: item.leadTimeDays })),
      db.stockMovements.filter((item) => item.workspaceId === wid).map((item) => ({ id: item.id, type: item.type, quantityDelta: item.quantityDelta, createdAt: item.createdAt })),
      db.workspaceMembers.filter((item) => item.workspaceId === wid).map((item) => ({ id: item.id, role: item.role, userId: item.userId })),
      db.invitations.filter((item) => item.workspaceId === wid).map((item) => ({ id: item.id, email: item.email, role: item.role })),
      db.notifications.filter((item) => item.workspaceId === wid).map((item) => ({ id: item.id, read: item.read })),
    ];
    const revision = crypto.createHash('sha256').update(JSON.stringify(state)).digest('hex');
    res.setHeader('Cache-Control', 'no-store');
    res.json({ revision });
  });

  // =========================================================================
  // FINANCIAL MANAGEMENT MODULE
  // =========================================================================

  router.get('/workspaces/:wid/finance', requireAuth, requireWorkspaceMember, requirePermission('finance:read'), async (req: AuthedRequest, res) => {
    if (!['owner', 'manager'].includes(req.membership?.role ?? '')) {
      res.status(403).json({ error: 'Halaman keuangan hanya dapat diakses oleh pemilik atau manajer workspace.' });
      return;
    }
    const db = await readStore();
    const wid = req.workspace!.id;
    const transactions = db.transactions.filter((t) => t.workspaceId === wid);
    const budgets = db.budgets.filter((b) => b.workspaceId === wid);
    const receivablesPayables = db.receivablesPayables.filter((r) => r.workspaceId === wid);

    const totalIncome = transactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const totalExpenses = transactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

    const expenseByCategory = new Map<string, number>();
    for (const t of transactions) {
      if (t.type === 'expense') {
        expenseByCategory.set(t.category, (expenseByCategory.get(t.category) ?? 0) + t.amount);
      }
    }

    const enrichedBudgets = budgets.map((b) => {
      const spent = transactions
        .filter(
          (t) =>
            t.type === 'expense' &&
            t.category.trim().toLocaleLowerCase('id-ID') === b.category.trim().toLocaleLowerCase('id-ID') &&
            t.date.startsWith(b.period),
        )
        .reduce((s, t) => s + t.amount, 0);
      return { ...b, spent };
    });

    const monthlyMap = new Map<string, { month: string; income: number; expense: number; net: number }>();
    for (const t of transactions) {
      const month = t.date.slice(0, 7);
      const bucket = monthlyMap.get(month) ?? { month, income: 0, expense: 0, net: 0 };
      if (t.type === 'income') bucket.income += t.amount;
      else bucket.expense += t.amount;
      bucket.net = bucket.income - bucket.expense;
      monthlyMap.set(month, bucket);
    }

    res.json({
      summary: {
        totalIncome,
        totalExpenses,
        netCashFlow: totalIncome - totalExpenses,
        openReceivables: receivablesPayables.filter((r) => r.kind === 'receivable' && r.status === 'open').reduce((s, r) => s + r.amount, 0),
        openPayables: receivablesPayables.filter((r) => r.kind === 'payable' && r.status === 'open').reduce((s, r) => s + r.amount, 0),
      },
      transactions,
      budgets: enrichedBudgets,
      receivablesPayables,
      monthlyComparison: Array.from(monthlyMap.values()).sort((a, b) => a.month.localeCompare(b.month)),
      expenseCategories: Array.from(expenseByCategory.entries()).map(([category, amount]) => ({ category, amount })),
    });
  });

  router.post('/workspaces/:wid/transactions', requireAuth, requireWorkspaceMember, requirePermission('finance:write'), async (req: AuthedRequest, res) => {
    if (!['owner', 'manager'].includes(req.membership?.role ?? '')) {
      res.status(403).json({ error: 'Hanya pemilik atau manajer yang dapat mencatat transaksi.' });
      return;
    }
    const { type, category, amount, description, accountName, date, idempotencyKey } = req.body ?? {};
    const numAmount = Number(amount);
    if (type !== 'income' && type !== 'expense') {
      res.status(400).json({ error: 'Jenis transaksi harus pemasukan atau pengeluaran.' });
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      res.status(400).json({ error: 'Jumlah harus lebih dari 0.' });
      return;
    }
    if (typeof category !== 'string' || !category.trim()) {
      res.status(400).json({ error: 'Kategori wajib diisi.' });
      return;
    }

    if (typeof idempotencyKey === 'string' && idempotencyKey.trim()) {
      const db = await readStore();
      const existing = db.transactions.find(
        (transaction) =>
          transaction.workspaceId === req.workspace!.id &&
          transaction.referenceId === idempotencyKey.trim(),
      );
      if (existing) {
        res.status(201).json({ transaction: existing, duplicateIgnored: true });
        return;
      }
    }

    const txn = await mutateStore((db) => {
      if (typeof idempotencyKey === 'string' && idempotencyKey.trim()) {
        const existing = db.transactions.find(
          (transaction) =>
            transaction.workspaceId === req.workspace!.id &&
            transaction.referenceId === idempotencyKey.trim(),
        );
        if (existing) return existing;
      }
      const item = {
        id: makeId('txn'),
        workspaceId: req.workspace!.id,
        type: type as 'income' | 'expense',
        category: category.trim(),
        amount: Number(numAmount.toFixed(2)),
        description: typeof description === 'string' ? description.trim() : '',
        accountName: typeof accountName === 'string' && accountName.trim() ? accountName.trim() : 'Akun Utama',
        date: typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : new Date().toISOString().slice(0, 10),
        referenceId: typeof idempotencyKey === 'string' && idempotencyKey.trim() ? idempotencyKey.trim() : undefined,
        createdBy: req.authUser!.id,
        createdAt: new Date().toISOString(),
      };
      db.transactions.unshift(item);
      addAudit(db, req.workspace!.id, req.authUser!.id, req.authUser!.email, 'TRANSACTION_CREATED', 'transaction', item.id, `Mencatat ${item.type === 'income' ? 'pemasukan' : 'pengeluaran'} ${formatIDR(item.amount)} (${item.category}).`);
      return item;
    });
    res.status(201).json({ transaction: txn });
  });

  router.delete('/workspaces/:wid/transactions/:tid', requireAuth, requireWorkspaceMember, requirePermission('finance:write'), async (req: AuthedRequest, res) => {
    if (!['owner', 'manager'].includes(req.membership?.role ?? '')) {
      res.status(403).json({ error: 'Hanya pemilik atau manajer yang dapat menghapus transaksi.' });
      return;
    }
    const tid = String(req.params.tid);
    const wid = req.workspace!.id;
    await mutateStore((db) => {
      db.transactions = db.transactions.filter((t) => !(t.id === tid && t.workspaceId === wid));
    });
    res.json({ ok: true });
  });

  router.post('/workspaces/:wid/budgets', requireAuth, requireWorkspaceMember, requirePermission('finance:write'), async (req: AuthedRequest, res) => {
    if (!['owner', 'manager'].includes(req.membership?.role ?? '')) {
      res.status(403).json({ error: 'Hanya pemilik atau manajer yang dapat mengatur anggaran.' });
      return;
    }
    const { category, limitAmount, period } = req.body ?? {};
    const limit = Number(limitAmount);
    if (typeof category !== 'string' || !category.trim() || !Number.isFinite(limit) || limit <= 0) {
      res.status(400).json({ error: 'Kategori dan batas anggaran positif wajib diisi.' });
      return;
    }
    const normalizedCategory = category.trim().toLocaleLowerCase('id-ID');
    const budgetPeriod = typeof period === 'string' && /^\d{4}-\d{2}$/.test(period) ? period : new Date().toISOString().slice(0, 7);
    const db = await readStore();
    const duplicate = db.budgets.find(
      (budget) =>
        budget.workspaceId === req.workspace!.id &&
        budget.period === budgetPeriod &&
        budget.category.trim().toLocaleLowerCase('id-ID') === normalizedCategory,
    );
    if (duplicate) {
      res.status(409).json({
        error: `Anggaran untuk kategori ${duplicate.category} pada periode tersebut sudah ada. Gunakan kartu anggaran yang ada untuk melihat pemakaiannya.`,
      });
      return;
    }
    const budget = await mutateStore((db) => {
      const b = {
        id: makeId('bud'),
        workspaceId: req.workspace!.id,
        category: category.trim(),
        limitAmount: Number(limit.toFixed(2)),
        period: budgetPeriod,
        createdAt: new Date().toISOString(),
      };
      db.budgets.unshift(b);
      return b;
    });
    res.status(201).json({ budget });
  });

  router.delete('/workspaces/:wid/budgets/:bid', requireAuth, requireWorkspaceMember, requirePermission('finance:write'), async (req: AuthedRequest, res) => {
    if (!['owner', 'manager'].includes(req.membership?.role ?? '')) {
      res.status(403).json({ error: 'Hanya pemilik atau manajer yang dapat menghapus anggaran.' });
      return;
    }
    const bid = String(req.params.bid);
    const wid = req.workspace!.id;
    await mutateStore((db) => {
      db.budgets = db.budgets.filter((b) => !(b.id === bid && b.workspaceId === wid));
    });
    res.json({ ok: true });
  });

  router.post('/workspaces/:wid/receivables-payables', requireAuth, requireWorkspaceMember, requirePermission('finance:write'), async (req: AuthedRequest, res) => {
    if (!['owner', 'manager'].includes(req.membership?.role ?? '')) {
      res.status(403).json({ error: 'Hanya pemilik atau manajer yang dapat mencatat piutang atau utang.' });
      return;
    }
    const { kind, counterparty, amount, dueDate, notes } = req.body ?? {};
    const numAmount = Number(amount);
    if ((kind !== 'receivable' && kind !== 'payable') || typeof counterparty !== 'string' || !counterparty.trim() || !Number.isFinite(numAmount) || numAmount <= 0) {
      res.status(400).json({ error: 'Jenis, pihak terkait, dan jumlah positif wajib diisi.' });
      return;
    }
    const record = await mutateStore((db) => {
      const r = {
        id: makeId('rp'),
        workspaceId: req.workspace!.id,
        kind: kind as 'receivable' | 'payable',
        counterparty: counterparty.trim(),
        amount: Number(numAmount.toFixed(2)),
        dueDate: typeof dueDate === 'string' ? dueDate : new Date().toISOString().slice(0, 10),
        status: 'open' as const,
        notes: typeof notes === 'string' ? notes.trim() : '',
        createdAt: new Date().toISOString(),
      };
      db.receivablesPayables.unshift(r);
      return r;
    });
    res.status(201).json({ item: record });
  });

  router.patch('/workspaces/:wid/receivables-payables/:rid', requireAuth, requireWorkspaceMember, requirePermission('finance:write'), async (req: AuthedRequest, res) => {
    if (!['owner', 'manager'].includes(req.membership?.role ?? '')) {
      res.status(403).json({ error: 'Hanya pemilik atau manajer yang dapat mengubah piutang atau utang.' });
      return;
    }
    const rid = String(req.params.rid);
    const wid = req.workspace!.id;
    const updated = await mutateStore((db) => {
      const item = db.receivablesPayables.find((r) => r.id === rid && r.workspaceId === wid);
      if (!item) return null;
      if (req.body?.status === 'settled' && item.status !== 'settled') {
        item.status = 'settled';
        const now = new Date().toISOString();
        db.transactions.unshift({
          id: makeId('txn'),
          workspaceId: wid,
          type: item.kind === 'receivable' ? 'income' : 'expense',
          category: item.kind === 'receivable' ? 'Pelunasan Piutang' : 'Pelunasan Utang',
          amount: item.amount,
          description: `${item.kind === 'receivable' ? 'Diterima dari' : 'Dibayarkan kepada'} ${item.counterparty}`,
          accountName: 'Rekening Bisnis',
          date: now.slice(0, 10),
          referenceId: item.id,
          createdBy: req.authUser!.id,
          createdAt: now,
        });
      }
      return item;
    });
    if (!updated) {
      res.status(404).json({ error: 'Entri tidak ditemukan.' });
      return;
    }
    res.json({ item: updated });
  });

  // =========================================================================
  // ANALYTICS & RULE-BASED INSIGHTS
  // =========================================================================

  router.get('/workspaces/:wid/analytics', requireAuth, requireWorkspaceMember, requirePermission('analytics:read'), async (req: AuthedRequest, res) => {
    const db = await readStore();
    const wid = req.workspace!.id;
    const range = String(req.query.range ?? '30d');
    const fromParam = typeof req.query.from === 'string' ? req.query.from : '';
    const toParam = typeof req.query.to === 'string' ? req.query.to : '';

    let startMs = Date.now() - 30 * 24 * 60 * 60 * 1000;
    let endMs = Date.now() + 24 * 60 * 60 * 1000;
    if (range === '7d') startMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
    else if (range === '90d') startMs = Date.now() - 90 * 24 * 60 * 60 * 1000;
    else if (range === 'custom' && fromParam) {
      startMs = new Date(fromParam).getTime();
      if (toParam) endMs = new Date(toParam).getTime() + 24 * 60 * 60 * 1000;
    }

    const inWindow = (iso: string) => {
      const ts = new Date(iso).getTime();
      return Number.isFinite(ts) ? ts >= startMs && ts <= endMs : true;
    };

    const tasks = db.tasks.filter((t) => t.workspaceId === wid && inWindow(t.createdAt));
    const txns = db.transactions.filter((t) => t.workspaceId === wid && inWindow(t.date));
    const orders = db.orders.filter((o) => o.workspaceId === wid && inWindow(o.createdAt));
    const products = db.products.filter((p) => p.workspaceId === wid);
    const projects = db.projects.filter((p) => p.workspaceId === wid);
    const inventoryMovements = db.stockMovements.filter(
      (movement) =>
        movement.workspaceId === wid &&
        Number.isFinite(new Date(movement.createdAt).getTime()) &&
        inWindow(movement.createdAt),
    );

    const productSales = new Map<string, { name: string; units: number; revenue: number }>();
    for (const o of orders) {
      if (o.status === 'cancelled') continue;
      for (const item of o.items) {
        const cur = productSales.get(item.productId) ?? { name: item.productName, units: 0, revenue: 0 };
        cur.units += item.quantity;
        cur.revenue += item.subtotal;
        productSales.set(item.productId, cur);
      }
    }

    const incomeTotal = txns.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expenseTotal = txns.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const completedTasks = tasks.filter((t) => t.status === 'completed').length;

    const smartInsights: { title: string; detail: string; kind: 'positive' | 'attention' | 'neutral' }[] = [];
    if (tasks.length > 0) {
      const pct = Math.round((completedTasks / tasks.length) * 100);
      smartInsights.push({
        title: 'Penyelesaian Tugas',
        detail: `${pct}% tugas yang dibuat dalam periode ini telah selesai (${completedTasks}/${tasks.length}).`,
        kind: pct >= 60 ? 'positive' : 'attention',
      });
    }
    if (incomeTotal + expenseTotal > 0) {
      const margin = incomeTotal > 0 ? Math.round(((incomeTotal - expenseTotal) / incomeTotal) * 100) : 0;
      smartInsights.push({
        title: 'Margin Kas Operasional',
        detail: `Arus kas bersih sebesar ${formatIDR(incomeTotal - expenseTotal)} (margin ${margin}%) untuk periode yang dipilih.`,
        kind: incomeTotal >= expenseTotal ? 'positive' : 'attention',
      });
    }
    const lowStock = products.filter((p) => p.stock <= p.minStock);
    if (lowStock.length > 0) {
      smartInsights.push({
        title: 'Disarankan Restok',
        detail: `${lowStock.length} SKU berada pada atau di bawah stok pengaman (${lowStock.map((p) => p.name).join(', ')}).`,
        kind: 'attention',
      });
    }
    if (smartInsights.length === 0) {
      smartInsights.push({
        title: 'Siap Menerima Data',
        detail: 'Buat tugas, pesanan, atau transaksi di workspace ini untuk menampilkan wawasan cerdas secara langsung.',
        kind: 'neutral',
      });
    }

    const monthlyFinance = new Map<string, { month: string; income: number; expense: number; net: number }>();
    for (const transaction of txns) {
      const month = transaction.date.slice(0, 7);
      const bucket = monthlyFinance.get(month) ?? { month, income: 0, expense: 0, net: 0 };
      if (transaction.type === 'income') bucket.income += transaction.amount;
      else bucket.expense += transaction.amount;
      bucket.net = bucket.income - bucket.expense;
      monthlyFinance.set(month, bucket);
    }

    res.json({
      range,
      generatedAt: new Date().toISOString(),
      periodLabel: range === '7d' ? '7 hari terakhir' : range === '90d' ? '90 hari terakhir' : range === 'custom' ? 'Periode kustom' : '30 hari terakhir',
      transactionCount: txns.length,
      orderCount: orders.length,
      monthlyFinance: Array.from(monthlyFinance.values()).sort((a, b) => a.month.localeCompare(b.month)),
      taskBreakdown: {
        todo: tasks.filter((t) => t.status === 'todo').length,
        in_progress: tasks.filter((t) => t.status === 'in_progress').length,
        review: tasks.filter((t) => t.status === 'review').length,
        completed: completedTasks,
      },
      financeSummary: {
        income: incomeTotal,
        expense: expenseTotal,
        net: incomeTotal - expenseTotal,
      },
      topProducts: Array.from(productSales.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 6),
      inventoryMovements: inventoryMovements
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((movement) => ({
          id: movement.id,
          productName: movement.productName,
          type: movement.type,
          quantityDelta: movement.quantityDelta,
          previousStock: movement.previousStock,
          newStock: movement.newStock,
          reason: movement.reason,
          createdAt: movement.createdAt,
        })),
      projectProgress: projects.map((p) => ({ id: p.id, name: p.name, progress: p.progress, status: p.status })),
      smartInsights,
    });
  });

  // =========================================================================
  // MARKETPLACE & INQUIRIES (PUBLIC + WORKSPACE)
  // =========================================================================

  router.get('/public/stats', async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    const db = await readStore();
    const publicUsers = db.users.filter((user) => !user.id.startsWith('usr_demo_'));
    const publicWorkspaces = db.workspaces.filter(
      (workspace) =>
        workspace.status === 'active' &&
        workspace.type !== 'community' &&
        !workspace.ownerId.startsWith('usr_demo_'),
    );
    const now = new Date();
    const registrationsByMonth = Array.from({ length: 6 }, (_, index) => {
      const monthDate = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
      const monthKey = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}`;
      const count = publicUsers.filter((user) => user.createdAt.slice(0, 7) === monthKey).length;
      return {
        label: new Intl.DateTimeFormat('id-ID', { month: 'short' }).format(monthDate),
        count,
      };
    });

    res.json({
      activeUsers: publicUsers.filter((user) => user.status === 'active').length,
      activeWorkspaces: publicWorkspaces.length,
      registrationsByMonth,
    });
  });

  router.get('/marketplace/listings', async (req, res) => {
    const db = await readStore();
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const kind = typeof req.query.kind === 'string' ? req.query.kind : 'all';
    const category = typeof req.query.category === 'string' ? req.query.category : 'all';

    const listings = db.listings.filter((l) => {
      if (l.moderationStatus !== 'approved') return false;
      if (kind !== 'all' && l.kind !== kind) return false;
      if (category !== 'all' && l.category !== category) return false;
      if (
        q &&
        !l.title.toLowerCase().includes(q) &&
        !l.sellerName.toLowerCase().includes(q) &&
        !l.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    const categories = Array.from(new Set(db.listings.map((l) => l.category)));
    res.json({ listings, categories });
  });

  router.post(
    '/workspaces/:wid/marketplace/listings',
    requireAuth,
    requireWorkspaceMember,
    requirePermission('marketplace:write'),
    async (req: AuthedRequest, res) => {
      const { kind, title, category, priceLabel, numericPrice, location, description, imageUrl } = req.body ?? {};
      if (!['product', 'service', 'business'].includes(kind) || typeof title !== 'string' || !title.trim()) {
        res.status(400).json({ error: 'Jenis listing dan judul wajib diisi.' });
        return;
      }
      const listing = await mutateStore((db) => {
        const l = {
          id: makeId('lst'),
          workspaceId: req.workspace!.id,
          kind: kind as 'product' | 'service' | 'business',
          title: title.trim(),
          sellerName: req.workspace!.name,
          category: typeof category === 'string' && category.trim() ? category.trim() : 'Umum',
          priceLabel: typeof priceLabel === 'string' && priceLabel.trim() ? priceLabel.trim() : 'Kemitraan Pasok',
          numericPrice: safePositiveNumber(numericPrice, 0),
          location: typeof location === 'string' && location.trim() ? location.trim() : 'Nasional / Daring',
          description: typeof description === 'string' ? description.trim() : '',
          imageUrl: typeof imageUrl === 'string' ? imageUrl.trim() : '',
          verified: req.workspace!.verificationStatus === 'verified',
          moderationStatus: 'approved' as const,
          createdAt: new Date().toISOString(),
        };
        db.listings.unshift(l);
        return l;
      });
      res.status(201).json({ listing });
    },
  );

  router.post('/marketplace/inquiries', async (req, res) => {
    const { listingId, senderName, senderEmail, senderWorkspaceName, message, inquiryType } = req.body ?? {};
    if (typeof senderName !== 'string' || !senderName.trim() || typeof senderEmail !== 'string' || !senderEmail.includes('@') || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Nama, email yang valid, dan pesan proposal wajib diisi.' });
      return;
    }

    const out = await mutateStore((db) => {
      const listing = db.listings.find((l) => l.id === listingId);
      if (!listing) return null;
      const inq = {
        id: makeId('inq'),
        listingId: listing.id,
        listingTitle: listing.title,
        targetWorkspaceId: listing.workspaceId,
        senderName: senderName.trim(),
        senderEmail: senderEmail.trim(),
        senderWorkspaceName: typeof senderWorkspaceName === 'string' ? senderWorkspaceName.trim() : '',
        message: message.trim(),
        inquiryType: (['purchase', 'service', 'collaboration'].includes(inquiryType) ? inquiryType : 'collaboration') as
          | 'purchase'
          | 'service'
          | 'collaboration',
        status: 'new' as const,
        createdAt: new Date().toISOString(),
      };
      db.inquiries.unshift(inq);

      const ws = db.workspaces.find((w) => w.id === listing.workspaceId);
      if (ws) {
        addNotification(
          db,
          ws.ownerId,
          ws.id,
          'Proposal kolaborasi baru',
          `${inq.senderName} mengirim proposal sinergi untuk "${listing.title}".`,
          'marketplace',
        );
      }
      return inq;
    });

    if (!out) {
      res.status(404).json({ error: 'Listing tidak ditemukan.' });
      return;
    }
    res.status(201).json({ inquiry: out });
  });

  router.get('/workspaces/:wid/inquiries', requireAuth, requireWorkspaceMember, async (req: AuthedRequest, res) => {
    const db = await readStore();
    res.json({ inquiries: db.inquiries.filter((i) => i.targetWorkspaceId === req.workspace!.id) });
  });

  router.patch('/workspaces/:wid/inquiries/:iid', requireAuth, requireWorkspaceMember, async (req: AuthedRequest, res) => {
    const iid = String(req.params.iid);
    const wid = req.workspace!.id;
    const { status, responseNote } = req.body ?? {};
    const updated = await mutateStore((db) => {
      const inq = db.inquiries.find((i) => i.id === iid && i.targetWorkspaceId === wid);
      if (!inq) return null;
      if (['new', 'accepted', 'declined', 'replied'].includes(status)) inq.status = status;
      if (typeof responseNote === 'string') inq.responseNote = responseNote.trim();
      return inq;
    });
    if (!updated) {
      res.status(404).json({ error: 'Permintaan tidak ditemukan.' });
      return;
    }
    res.json({ inquiry: updated });
  });

  // =========================================================================
  // COMMUNITY & COLLABORATION MODULE
  // =========================================================================

  router.get('/communities', requireAuth, async (req: AuthedRequest, res) => {
    const db = await readStore();
    const uid = req.authUser!.id;
    const list = db.communities
      .filter((c) => c.moderationStatus === 'approved')
      .map((c) => {
        const membership = db.communityMembers.find((m) => m.communityId === c.id && m.userId === uid);
        return {
          ...c,
          joined: Boolean(membership),
          myRole: membership?.role ?? null,
        };
      });
    res.json({ communities: list });
  });

  router.post('/communities', requireAuth, async (req: AuthedRequest, res) => {
    const { name, category, description, workspaceId } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Nama komunitas wajib diisi.' });
      return;
    }
    const created = await mutateStore((db) => {
      const now = new Date().toISOString();
      const com = {
        id: makeId('com'),
        workspaceId: typeof workspaceId === 'string' && workspaceId ? workspaceId : null,
        name: name.trim(),
        category: typeof category === 'string' && category.trim() ? category.trim() : 'Umum',
        description: typeof description === 'string' ? description.trim() : '',
        coverUrl: '/src/assets/images/community_collaboration_hub_1797435069961.jpg',
        memberCount: 1,
        moderationStatus: 'approved' as const,
        createdBy: req.authUser!.id,
        createdAt: now,
      };
      db.communities.unshift(com);
      db.communityMembers.push({
        id: makeId('cm'),
        communityId: com.id,
        userId: req.authUser!.id,
        role: 'community_admin',
        joinedAt: now,
      });
      return { ...com, joined: true, myRole: 'community_admin' as const };
    });
    res.status(201).json({ community: created });
  });

  router.post('/communities/:cid/join', requireAuth, async (req: AuthedRequest, res) => {
    const cid = String(req.params.cid);
    const out = await mutateStore((db) => {
      const com = db.communities.find((c) => c.id === cid);
      if (!com) return null;
      const exists = db.communityMembers.find((m) => m.communityId === cid && m.userId === req.authUser!.id);
      if (!exists) {
        db.communityMembers.push({
          id: makeId('cm'),
          communityId: cid,
          userId: req.authUser!.id,
          role: 'member',
          joinedAt: new Date().toISOString(),
        });
        com.memberCount += 1;
      }
      return { ...com, joined: true, myRole: exists?.role ?? 'member' };
    });
    if (!out) {
      res.status(404).json({ error: 'Komunitas tidak ditemukan.' });
      return;
    }
    res.json({ community: out });
  });

  router.get('/communities/:cid/feed', requireAuth, async (req: AuthedRequest, res) => {
    const db = await readStore();
    const cid = String(req.params.cid);
    const posts = db.communityPosts.filter((p) => p.communityId === cid);
    const events = db.communityEvents
      .filter((e) => e.communityId === cid)
      .map((e) => ({
        ...e,
        registered: e.registeredUserIds.includes(req.authUser!.id),
      }));
    const members = db.communityMembers
      .filter((m) => m.communityId === cid)
      .map((m) => {
        const u = db.users.find((usr) => usr.id === m.userId);
        return { ...m, fullName: u?.fullName ?? 'Anggota', email: u?.email ?? '' };
      });
    res.json({ posts, events, members });
  });

  router.post('/communities/:cid/posts', requireAuth, async (req: AuthedRequest, res) => {
    const cid = String(req.params.cid);
    const { title, body, kind } = req.body ?? {};
    if (typeof title !== 'string' || !title.trim() || typeof body !== 'string' || !body.trim()) {
      res.status(400).json({ error: 'Judul dan isi postingan wajib diisi.' });
      return;
    }
    const post = await mutateStore((db) => {
      const p = {
        id: makeId('pst'),
        communityId: cid,
        authorId: req.authUser!.id,
        authorName: req.authUser!.fullName,
        kind: (['discussion', 'announcement', 'collaboration'].includes(kind) ? kind : 'discussion') as
          | 'discussion'
          | 'announcement'
          | 'collaboration',
        title: title.trim(),
        body: body.trim(),
        likes: 0,
        createdAt: new Date().toISOString(),
      };
      db.communityPosts.unshift(p);
      return p;
    });
    res.status(201).json({ post });
  });

  router.post('/communities/:cid/posts/:pid/like', requireAuth, async (req, res) => {
    const pid = String(req.params.pid);
    const post = await mutateStore((db) => {
      const p = db.communityPosts.find((item) => item.id === pid);
      if (!p) return null;
      p.likes += 1;
      return p;
    });
    if (!post) {
      res.status(404).json({ error: 'Postingan tidak ditemukan.' });
      return;
    }
    res.json({ post });
  });

  router.post('/communities/:cid/events', requireAuth, async (req: AuthedRequest, res) => {
    const cid = String(req.params.cid);
    const { title, description, eventDate, location, capacity } = req.body ?? {};
    if (typeof title !== 'string' || !title.trim()) {
      res.status(400).json({ error: 'Judul acara wajib diisi.' });
      return;
    }
    const ev = await mutateStore((db) => {
      const item = {
        id: makeId('evt'),
        communityId: cid,
        title: title.trim(),
        description: typeof description === 'string' ? description.trim() : '',
        eventDate: typeof eventDate === 'string' && eventDate.trim() ? eventDate.trim() : '2026-12-28 15:00 WIB',
        location: typeof location === 'string' && location.trim() ? location.trim() : 'Sesi Daring',
        capacity: Math.max(5, Math.round(safePositiveNumber(capacity, 50))),
        registeredUserIds: [req.authUser!.id],
        createdBy: req.authUser!.id,
        createdAt: new Date().toISOString(),
      };
      db.communityEvents.unshift(item);
      return { ...item, registered: true };
    });
    res.status(201).json({ event: ev });
  });

  router.post('/communities/:cid/events/:eid/register', requireAuth, async (req: AuthedRequest, res) => {
    const eid = String(req.params.eid);
    const out = await mutateStore((db) => {
      const ev = db.communityEvents.find((e) => e.id === eid);
      if (!ev) return null;
      const uid = req.authUser!.id;
      if (ev.registeredUserIds.includes(uid)) {
        ev.registeredUserIds = ev.registeredUserIds.filter((id) => id !== uid);
      } else if (ev.registeredUserIds.length < ev.capacity) {
        ev.registeredUserIds.push(uid);
      }
      return { ...ev, registered: ev.registeredUserIds.includes(uid) };
    });
    if (!out) {
      res.status(404).json({ error: 'Acara tidak ditemukan.' });
      return;
    }
    res.json({ event: out });
  });

  // =========================================================================
  // NOTIFICATIONS & WORKSPACE AUDIT LOGS
  // =========================================================================

  router.get('/notifications', requireAuth, async (req: AuthedRequest, res) => {
    const db = await readStore();
    const items = db.notifications.filter((n) => n.userId === req.authUser!.id);
    res.json({ notifications: items });
  });

  router.patch('/notifications/:nid/read', requireAuth, async (req: AuthedRequest, res) => {
    const nid = String(req.params.nid);
    await mutateStore((db) => {
      const n = db.notifications.find((item) => item.id === nid && item.userId === req.authUser!.id);
      if (n) n.read = true;
    });
    res.json({ ok: true });
  });

  router.post('/notifications/read-all', requireAuth, async (req: AuthedRequest, res) => {
    await mutateStore((db) => {
      for (const n of db.notifications) {
        if (n.userId === req.authUser!.id) n.read = true;
      }
    });
    res.json({ ok: true });
  });

  router.get('/workspaces/:wid/audit-logs', requireAuth, requireWorkspaceMember, requirePermission('audit:read'), async (req: AuthedRequest, res) => {
    const db = await readStore();
    res.json({ logs: db.auditLogs.filter((l) => l.workspaceId === req.workspace!.id).slice(0, 100) });
  });

  // Chatbot asisten AI (Gemini)
  registerChatRoutes(router);

  app.use('/api', router);
}
