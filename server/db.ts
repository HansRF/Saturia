import pg from 'pg';
import type { SaturiaDatabase } from './types.ts';

/**
 * Lapisan PostgreSQL SATURIA.
 *
 * - Skema relasional sungguhan (kolom bertipe, primary key, foreign key + cascade, index).
 * - API tetap sama dengan store lama: readStore() dan mutateStore(db => ...), sehingga
 *   seluruh endpoint di routes.ts tidak perlu diubah.
 * - Setiap mutateStore() berjalan di dalam SATU transaksi database (BEGIN ... COMMIT):
 *   data dimuat segar dari PostgreSQL, diubah oleh mutator, lalu hanya baris yang berubah
 *   yang di-INSERT / UPDATE / DELETE. Jika mutator melempar error, semuanya di-ROLLBACK.
 */

type Row = Record<string, any>;
type Kind = 'text' | 'int' | 'num' | 'money' | 'bool' | 'ts' | 'json';
type Coll = keyof SaturiaDatabase;

interface Col {
  f: string; // nama field di objek TypeScript (camelCase)
  c: string; // nama kolom di PostgreSQL (snake_case)
  k: Kind;
  opt: boolean; // field opsional (undefined di TS, NULL di DB)
  nul: boolean; // field boleh null (null di TS, NULL di DB)
}

interface TableSpec {
  coll: Coll;
  table: string;
  key: string[];
  cols: Col[];
  fks: Array<{ f: string; parent: Coll }>;
  idx: string[][];
}

const snake = (s: string) => s.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
const q = (ident: string) => `"${ident.replace(/"/g, '""')}"`;

function parseCols(defs: string[]): Col[] {
  return defs.map((d) => {
    const m = /^(\w+):([a-z]+)([?0])?$/.exec(d);
    if (!m) throw new Error(`Definisi kolom tidak valid: ${d}`);
    return {
      f: m[1],
      c: snake(m[1]),
      k: m[2] as Kind,
      opt: m[3] === '?',
      nul: m[3] === '0',
    };
  });
}

function table(
  coll: Coll,
  tableName: string,
  key: string[],
  defs: string[],
  opts: { fks?: Record<string, Coll>; idx?: string[][] } = {},
): TableSpec {
  return {
    coll,
    table: tableName,
    key,
    cols: parseCols(defs),
    fks: Object.entries(opts.fks ?? {}).map(([f, parent]) => ({ f, parent })),
    idx: opts.idx ?? [],
  };
}

/**
 * Urutan di sini = urutan ketergantungan (induk sebelum anak).
 * Sufiks kolom: "?" = opsional (dihilangkan bila NULL), "0" = boleh null.
 * Jenis: text, int, num (desimal bebas), money (NUMERIC(18,2)), bool, ts (TIMESTAMPTZ), json (JSONB).
 */
export const TABLES: TableSpec[] = [
  table(
    'users',
    'users',
    ['id'],
    [
      'id:text', 'fullName:text', 'email:text', 'passwordHash:text', 'passwordSalt:text',
      'platformRole:text', 'emailVerified:bool', 'onboardingCompleted:bool', 'primaryPurpose:text?',
      'plan:text', 'status:text', 'createdAt:ts',
    ],
  ),
  table(
    'profiles',
    'user_profiles',
    ['userId'],
    [
      'userId:text', 'headline:text', 'bio:text', 'phone:text', 'location:text',
      'avatarUrl:text', 'timezone:text', 'updatedAt:ts',
    ],
    { fks: { userId: 'users' } },
  ),
  table(
    'sessions',
    'sessions',
    ['token'],
    ['token:text', 'userId:text', 'rememberMe:bool', 'expiresAt:ts', 'createdAt:ts'],
    { fks: { userId: 'users' }, idx: [['expiresAt']] },
  ),
  table('verificationTokens', 'verification_tokens', ['email'], ['email:text', 'code:text', 'expiresAt:ts']),
  table('passwordResetTokens', 'password_reset_tokens', ['token'], ['email:text', 'token:text', 'expiresAt:ts'], {
    idx: [['email']],
  }),
  table(
    'workspaces',
    'workspaces',
    ['id'],
    [
      'id:text', 'name:text', 'slug:text', 'type:text', 'description:text', 'currency:text',
      'industry:text', 'ownerId:text', 'verificationStatus:text', 'status:text', 'createdAt:ts',
    ],
    { idx: [['slug'], ['ownerId']] },
  ),
  table(
    'workspaceMembers',
    'workspace_members',
    ['id'],
    ['id:text', 'workspaceId:text', 'userId:text', 'role:text', 'department:text?', 'joinedAt:ts'],
    { fks: { workspaceId: 'workspaces', userId: 'users' } },
  ),
  table(
    'invitations',
    'workspace_invitations',
    ['id'],
    ['id:text', 'workspaceId:text', 'email:text', 'role:text', 'invitedBy:text', 'status:text', 'createdAt:ts'],
    { fks: { workspaceId: 'workspaces' }, idx: [['email']] },
  ),
  table(
    'projects',
    'projects',
    ['id'],
    [
      'id:text', 'workspaceId:text', 'name:text', 'description:text', 'status:text', 'progress:int',
      'deadline:text', 'department:text?', 'memberIds:json', 'createdBy:text', 'createdAt:ts',
    ],
    { fks: { workspaceId: 'workspaces' } },
  ),
  table(
    'tasks',
    'tasks',
    ['id'],
    [
      'id:text', 'workspaceId:text', 'projectId:text0', 'title:text', 'description:text', 'status:text',
      'priority:text', 'assigneeId:text0', 'dueDate:text', 'estimatedMinutes:int', 'loggedMinutes:int',
      'attachments:json', 'comments:json', 'createdBy:text', 'createdAt:ts',
    ],
    { fks: { workspaceId: 'workspaces' }, idx: [['assigneeId'], ['projectId']] },
  ),
  table(
    'goals',
    'goals',
    ['id'],
    [
      'id:text', 'workspaceId:text', 'title:text', 'category:text', 'currentValue:num', 'targetValue:num',
      'unit:text', 'deadline:text', 'ownerId:text', 'createdAt:ts',
    ],
    { fks: { workspaceId: 'workspaces' } },
  ),
  table(
    'timeEntries',
    'time_entries',
    ['id'],
    ['id:text', 'workspaceId:text', 'taskId:text0', 'taskTitle:text', 'userId:text', 'minutes:int', 'note:text', 'loggedAt:ts'],
    { fks: { workspaceId: 'workspaces' }, idx: [['userId']] },
  ),
  table(
    'businessProfiles',
    'business_profiles',
    ['workspaceId'],
    [
      'workspaceId:text', 'businessName:text', 'category:text', 'description:text', 'logoUrl:text',
      'coverUrl:text', 'contactEmail:text', 'contactPhone:text', 'address:text', 'operatingHours:text',
      'isPublic:bool', 'updatedAt:ts',
    ],
    { fks: { workspaceId: 'workspaces' } },
  ),
  table(
    'suppliers',
    'suppliers',
    ['id'],
    [
      'id:text', 'workspaceId:text', 'name:text', 'contactName:text', 'email:text', 'phone:text',
      'category:text', 'leadTimeDays:int', 'createdAt:ts',
    ],
    { fks: { workspaceId: 'workspaces' } },
  ),
  table(
    'products',
    'products',
    ['id'],
    [
      'id:text', 'workspaceId:text', 'sku:text', 'name:text', 'category:text', 'description:text',
      'price:money', 'cost:money', 'stock:int', 'minStock:int', 'imageUrl:text', 'supplierId:text0',
      'status:text', 'createdAt:ts',
    ],
    { fks: { workspaceId: 'workspaces' }, idx: [['workspaceId', 'sku']] },
  ),
  table(
    'customers',
    'customers',
    ['id'],
    ['id:text', 'workspaceId:text', 'name:text', 'email:text', 'phone:text', 'company:text', 'notes:text', 'createdAt:ts'],
    { fks: { workspaceId: 'workspaces' } },
  ),
  table(
    'orders',
    'orders',
    ['id'],
    [
      'id:text', 'workspaceId:text', 'orderNumber:text', 'customerId:text0', 'customerName:text',
      'items:json', 'totalAmount:money', 'status:text', 'notes:text', 'createdBy:text', 'createdAt:ts',
    ],
    { fks: { workspaceId: 'workspaces' }, idx: [['workspaceId', 'createdAt']] },
  ),
  table(
    'stockMovements',
    'stock_movements',
    ['id'],
    [
      'id:text', 'workspaceId:text', 'productId:text', 'productName:text', 'type:text', 'quantityDelta:int',
      'previousStock:int', 'newStock:int', 'reason:text', 'referenceId:text?', 'actorId:text', 'createdAt:ts',
    ],
    { fks: { workspaceId: 'workspaces' }, idx: [['productId']] },
  ),
  table(
    'transactions',
    'financial_transactions',
    ['id'],
    [
      'id:text', 'workspaceId:text', 'type:text', 'category:text', 'amount:money', 'description:text',
      'accountName:text', 'date:text', 'referenceId:text?', 'createdBy:text', 'createdAt:ts',
    ],
    { fks: { workspaceId: 'workspaces' }, idx: [['workspaceId', 'date']] },
  ),
  table(
    'budgets',
    'budgets',
    ['id'],
    ['id:text', 'workspaceId:text', 'category:text', 'limitAmount:money', 'period:text', 'createdAt:ts'],
    { fks: { workspaceId: 'workspaces' } },
  ),
  table(
    'receivablesPayables',
    'receivables_payables',
    ['id'],
    [
      'id:text', 'workspaceId:text', 'kind:text', 'counterparty:text', 'amount:money', 'dueDate:text',
      'status:text', 'notes:text', 'createdAt:ts',
    ],
    { fks: { workspaceId: 'workspaces' } },
  ),
  table(
    'listings',
    'marketplace_listings',
    ['id'],
    [
      'id:text', 'workspaceId:text', 'kind:text', 'title:text', 'sellerName:text', 'category:text',
      'priceLabel:text', 'numericPrice:money', 'location:text', 'description:text', 'imageUrl:text',
      'verified:bool', 'moderationStatus:text', 'createdAt:ts',
    ],
    { fks: { workspaceId: 'workspaces' } },
  ),
  table(
    'inquiries',
    'marketplace_inquiries',
    ['id'],
    [
      'id:text', 'listingId:text', 'listingTitle:text', 'targetWorkspaceId:text', 'senderName:text',
      'senderEmail:text', 'senderWorkspaceName:text', 'message:text', 'inquiryType:text', 'status:text',
      'responseNote:text?', 'createdAt:ts',
    ],
    { fks: { listingId: 'listings', targetWorkspaceId: 'workspaces' } },
  ),
  table(
    'communities',
    'communities',
    ['id'],
    [
      'id:text', 'workspaceId:text0', 'name:text', 'category:text', 'description:text', 'coverUrl:text',
      'memberCount:int', 'moderationStatus:text', 'createdBy:text', 'createdAt:ts',
    ],
    { fks: { workspaceId: 'workspaces' } },
  ),
  table(
    'communityMembers',
    'community_members',
    ['id'],
    ['id:text', 'communityId:text', 'userId:text', 'role:text', 'joinedAt:ts'],
    { fks: { communityId: 'communities', userId: 'users' } },
  ),
  table(
    'communityPosts',
    'community_posts',
    ['id'],
    [
      'id:text', 'communityId:text', 'authorId:text', 'authorName:text', 'kind:text', 'title:text',
      'body:text', 'likes:int', 'createdAt:ts',
    ],
    { fks: { communityId: 'communities' } },
  ),
  table(
    'communityEvents',
    'community_events',
    ['id'],
    [
      'id:text', 'communityId:text', 'title:text', 'description:text', 'eventDate:text', 'location:text',
      'capacity:int', 'registeredUserIds:json', 'createdBy:text', 'createdAt:ts',
    ],
    { fks: { communityId: 'communities' } },
  ),
  table(
    'notifications',
    'notifications',
    ['id'],
    [
      'id:text', 'userId:text', 'workspaceId:text0', 'title:text', 'message:text', 'category:text',
      'read:bool', 'createdAt:ts',
    ],
    { fks: { userId: 'users', workspaceId: 'workspaces' }, idx: [['userId', 'read']] },
  ),
  // Audit log sengaja TANPA foreign key: riwayat tetap ada walau workspace dihapus.
  table(
    'auditLogs',
    'audit_logs',
    ['id'],
    [
      'id:text', 'workspaceId:text0', 'actorId:text', 'actorEmail:text', 'action:text', 'entityType:text',
      'entityId:text', 'summary:text', 'createdAt:ts',
    ],
    { idx: [['workspaceId']] },
  ),
];

const SPEC_BY_COLL = new Map<Coll, TableSpec>(TABLES.map((t) => [t.coll, t]));

// Koleksi di SaturiaDatabase harus 1:1 dengan TABLES (dicek saat startup).
const EXPECTED_COLLECTIONS: Coll[] = [
  'users', 'profiles', 'sessions', 'verificationTokens', 'passwordResetTokens', 'workspaces',
  'workspaceMembers', 'invitations', 'projects', 'tasks', 'goals', 'timeEntries', 'businessProfiles',
  'products', 'customers', 'suppliers', 'orders', 'stockMovements', 'transactions', 'budgets',
  'receivablesPayables', 'listings', 'inquiries', 'communities', 'communityMembers', 'communityPosts',
  'communityEvents', 'notifications', 'auditLogs',
];

/* ------------------------------------------------------------------ */
/* DDL                                                                 */
/* ------------------------------------------------------------------ */

function sqlType(k: Kind): string {
  switch (k) {
    case 'text': return 'TEXT';
    case 'int': return 'INTEGER';
    case 'num': return 'DOUBLE PRECISION';
    case 'money': return 'NUMERIC(18,2)';
    case 'bool': return 'BOOLEAN';
    case 'ts': return 'TIMESTAMPTZ';
    case 'json': return 'JSONB';
  }
}

function sqlDefault(k: Kind): string {
  switch (k) {
    case 'text': return `''`;
    case 'int':
    case 'num':
    case 'money': return '0';
    case 'bool': return 'FALSE';
    case 'ts': return 'now()';
    case 'json': return `'[]'::jsonb`;
  }
}

function buildSchemaSql(): string {
  const out: string[] = [];
  out.push('-- Skema PostgreSQL SATURIA (dibuat otomatis dari server/db.ts: npm run db:schema)');
  out.push('');
  for (const t of TABLES) {
    const lines: string[] = [];
    for (const c of t.cols) {
      const nullable = c.opt || c.nul;
      lines.push(
        `  ${q(c.c)} ${sqlType(c.k)}${nullable ? '' : ` NOT NULL DEFAULT ${sqlDefault(c.k)}`}`,
      );
    }
    lines.push(`  ${q('ord')} DOUBLE PRECISION NOT NULL DEFAULT 0`);
    lines.push(`  PRIMARY KEY (${t.key.map((f) => q(snake(f))).join(', ')})`);
    for (const fk of t.fks) {
      const parent = SPEC_BY_COLL.get(fk.parent)!;
      lines.push(
        `  CONSTRAINT ${q(`fk_${t.table}_${snake(fk.f)}`)} FOREIGN KEY (${q(snake(fk.f))}) REFERENCES ${q(parent.table)} (${q('id')}) ON DELETE CASCADE`,
      );
    }
    out.push(`CREATE TABLE IF NOT EXISTS ${q(t.table)} (\n${lines.join(',\n')}\n);`);

    const idxs = new Map<string, string[]>();
    for (const fk of t.fks) idxs.set(fk.f, [fk.f]);
    for (const cols of t.idx) idxs.set(cols.join('_'), cols);
    for (const [name, cols] of idxs) {
      out.push(
        `CREATE INDEX IF NOT EXISTS ${q(`idx_${t.table}_${snake(name)}`)} ON ${q(t.table)} (${cols.map((f) => q(snake(f))).join(', ')});`,
      );
    }
    out.push('');
  }
  out.push(`CREATE UNIQUE INDEX IF NOT EXISTS ${q('uq_users_email_lower')} ON ${q('users')} (lower(${q('email')}));`);
  out.push('');
  return out.join('\n');
}

export function getSchemaSql(): string {
  return buildSchemaSql();
}

/** Migrasi berversi. Tambahkan entri baru di bawah untuk perubahan skema berikutnya. */
const MIGRATIONS: Array<{ version: number; name: string; sql: () => string }> = [
  { version: 1, name: 'skema awal', sql: buildSchemaSql },
  {
    version: 2,
    name: 'gunakan Rupiah sebagai mata uang workspace',
    sql: () =>
      `UPDATE ${q('workspaces')} SET ${q('currency')} = 'IDR' WHERE ${q('currency')} <> 'IDR';\n` +
      `UPDATE ${q('goals')} SET ${q('unit')} = 'IDR' WHERE upper(${q('unit')}) IN ('USD', 'EUR', 'SGD');`,
  },
];

/* ------------------------------------------------------------------ */
/* Konversi nilai                                                      */
/* ------------------------------------------------------------------ */

function defaultFor(k: Kind): unknown {
  switch (k) {
    case 'text': return '';
    case 'int':
    case 'num':
    case 'money': return 0;
    case 'bool': return false;
    case 'ts': return new Date().toISOString();
    case 'json': return '[]';
  }
}

function toDb(c: Col, v: unknown): unknown {
  if (v === undefined || v === null) {
    if (c.opt || c.nul) return null;
    return defaultFor(c.k);
  }
  switch (c.k) {
    case 'int': {
      const n = Number(v);
      return Number.isFinite(n) ? Math.round(n) : 0;
    }
    case 'num':
    case 'money': {
      const n = Number(v);
      return Number.isFinite(n) ? n : 0;
    }
    case 'bool':
      return Boolean(v);
    case 'ts': {
      // Selalu kirim ISO-8601 UTC ("...Z") agar tidak bergantung pada zona waktu sesi database.
      const t = Date.parse(String(v));
      return new Date(Number.isNaN(t) ? Date.now() : t).toISOString();
    }
    case 'json':
      return JSON.stringify(v);
    default:
      return String(v);
  }
}

function fromDb(c: Col, v: unknown): unknown {
  if (v === null || v === undefined) return c.opt ? undefined : null;
  switch (c.k) {
    case 'ts':
      return v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString();
    case 'num':
    case 'money':
      return typeof v === 'string' ? parseFloat(v) : v;
    default:
      return v;
  }
}

function rowFromDb(t: TableSpec, r: Row): Row {
  const o: Row = {};
  for (const c of t.cols) {
    const v = fromDb(c, r[c.c]);
    if (v !== undefined) o[c.f] = v;
  }
  return o;
}

const keyOf = (t: TableSpec, row: Row) => t.key.map((f) => String(row[f])).join('\u0001');
const paramsOf = (t: TableSpec, row: Row) => t.cols.map((c) => toDb(c, row[c.f]));

/* ------------------------------------------------------------------ */
/* Koneksi                                                             */
/* ------------------------------------------------------------------ */

const MIGRATE_LOCK = 727_001;
const WRITE_LOCK = 727_002;

let pool: pg.Pool | null = null;
let readyPromise: Promise<void> | null = null;
let appliedOnInit: number[] = [];

export const getAppliedOnInit = () => appliedOnInit;

export function getPool(): pg.Pool {
  if (!pool) throw new Error('Database belum diinisialisasi. Panggil initDb() lebih dulu.');
  return pool;
}

function createPool(): pg.Pool {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error(
      'DATABASE_URL belum diisi. Contoh: postgresql://user:password@localhost:5432/saturia (lihat .env.example).',
    );
  }
  // NUMERIC dikembalikan driver sebagai string; ubah ke number agar cocok dengan tipe TypeScript.
  pg.types.setTypeParser(1700, (v: string) => parseFloat(v));

  const sslFlag = process.env.DATABASE_SSL?.trim().toLowerCase();
  const useSsl = sslFlag === 'true' || sslFlag === '1' || sslFlag === 'require';
  const p = new pg.Pool({
    connectionString: url,
    max: Number(process.env.DATABASE_POOL_MAX) || (process.env.VERCEL || process.env.NETLIFY ? 3 : 10),
    ssl: useSsl
      ? { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED?.trim().toLowerCase() === 'true' }
      : undefined,
  });
  p.on('error', (err) => console.error('[db] Error pada koneksi idle:', err.message));
  return p;
}

export function initDb(): Promise<void> {
  if (!readyPromise) {
    readyPromise = (async () => {
      const missing = EXPECTED_COLLECTIONS.filter((c) => !SPEC_BY_COLL.has(c));
      if (missing.length) throw new Error(`Koleksi belum punya tabel: ${missing.join(', ')}`);
      pool = createPool();
      if (process.env.VERCEL) {
        // Fluid compute: tutup koneksi idle sebelum fungsi ditangguhkan (rekomendasi Neon + Vercel).
        try {
          const functionsPackage = '@vercel/functions';
          const functionsModule: unknown = await import(functionsPackage);
          if (
            typeof functionsModule !== 'object' ||
            functionsModule === null ||
            !('attachDatabasePool' in functionsModule) ||
            typeof functionsModule.attachDatabasePool !== 'function'
          ) {
            throw new Error('attachDatabasePool tidak tersedia.');
          }
          functionsModule.attachDatabasePool(pool);
        } catch (err) {
          console.warn('[db] attachDatabasePool dilewati:', (err as Error).message);
        }
      }
      await pool.query('SELECT 1');
      appliedOnInit = await migrate();
    })().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

export async function closeDb(): Promise<void> {
  const p = pool;
  pool = null;
  readyPromise = null;
  if (p) await p.end();
}

export async function migrate(): Promise<number[]> {
  const client = await getPool().connect();
  const applied: number[] = [];
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [MIGRATE_LOCK]);
    await client.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         version INTEGER PRIMARY KEY,
         name TEXT NOT NULL,
         applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
       )`,
    );
    const done = await client.query('SELECT version FROM schema_migrations');
    const doneSet = new Set<number>(done.rows.map((r) => r.version));
    for (const m of MIGRATIONS) {
      if (doneSet.has(m.version)) continue;
      await client.query(m.sql());
      await client.query('INSERT INTO schema_migrations (version, name) VALUES ($1, $2)', [m.version, m.name]);
      applied.push(m.version);
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
  return applied;
}

/* ------------------------------------------------------------------ */
/* Baca data                                                           */
/* ------------------------------------------------------------------ */

interface Loaded {
  db: SaturiaDatabase;
  ords: Map<Coll, Map<string, number>>;
}

async function loadAll(client: pg.Pool | pg.PoolClient): Promise<Loaded> {
  // Seluruh tabel dibaca dengan SATU query (satu round trip jaringan), penting untuk database jarak jauh.
  const parts = TABLES.map(
    (t) => `'${t.coll}', (SELECT COALESCE(json_agg(x ORDER BY x."ord"), '[]'::json) FROM ${q(t.table)} x)`,
  );
  const res = await client.query(`SELECT json_build_object(${parts.join(', ')}) AS data`);
  const data = res.rows[0].data as Record<string, Row[]>;
  const db: Record<string, Row[]> = {};
  const ords = new Map<Coll, Map<string, number>>();
  for (const t of TABLES) {
    const m = new Map<string, number>();
    db[t.coll] = (data[t.coll] ?? []).map((r) => {
      const row = rowFromDb(t, r);
      m.set(keyOf(t, row), Number(r.ord));
      return row;
    });
    ords.set(t.coll, m);
  }
  return { db: db as unknown as SaturiaDatabase, ords };
}

/* ------------------------------------------------------------------ */
/* Tulis data                                                          */
/* ------------------------------------------------------------------ */

/** Meniru ON DELETE CASCADE di memori, agar draft konsisten dengan yang akan ada di database. */
function pruneOrphans(db: SaturiaDatabase): void {
  const store = db as unknown as Record<string, Row[]>;
  for (const t of TABLES) {
    for (const fk of t.fks) {
      const parentIds = new Set(store[fk.parent].map((r) => r.id));
      const before = store[t.coll].length;
      store[t.coll] = store[t.coll].filter((r) => r[fk.f] === null || r[fk.f] === undefined || parentIds.has(r[fk.f]));
      const dropped = before - store[t.coll].length;
      if (dropped > 0 && process.env.DB_DEBUG === 'true') {
        console.warn(`[db] ${dropped} baris di "${t.table}" dibuang karena ${fk.f} tidak merujuk ke data yang ada.`);
      }
    }
  }
}

/** Menentukan nilai urutan (ord) agar urutan array (mis. unshift = terbaru di depan) tersimpan. */
function assignOrds(oldOrds: Map<string, number>, keys: string[]): Map<string, number> {
  const out = new Map<string, number>();
  let last = -Infinity;
  let monotonic = true;
  for (const k of keys) {
    const o = oldOrds.get(k);
    if (o === undefined) continue;
    if (o <= last) {
      monotonic = false;
      break;
    }
    last = o;
  }
  if (!monotonic) {
    keys.forEach((k, i) => out.set(k, i));
    return out;
  }
  let i = 0;
  while (i < keys.length) {
    const o = oldOrds.get(keys[i]);
    if (o !== undefined) {
      out.set(keys[i], o);
      i++;
      continue;
    }
    let j = i;
    while (j < keys.length && !oldOrds.has(keys[j])) j++;
    const n = j - i;
    const prev = i > 0 ? out.get(keys[i - 1]) : undefined;
    const next = j < keys.length ? oldOrds.get(keys[j]) : undefined;
    for (let s = 0; s < n; s++) {
      let v: number;
      if (prev === undefined && next === undefined) v = s;
      else if (prev === undefined) v = next! - n + s;
      else if (next === undefined) v = prev + 1 + s;
      else v = prev + ((next - prev) * (s + 1)) / (n + 1);
      out.set(keys[i + s], v);
    }
    i = j;
  }
  return out;
}

function upsertSql(t: TableSpec): string {
  const cols = [...t.cols.map((c) => q(c.c)), q('ord')];
  const vals = [...t.cols.map((c, i) => `$${i + 1}${c.k === 'json' ? '::jsonb' : ''}`), `$${t.cols.length + 1}`];
  const keyCols = new Set(t.key.map((f) => snake(f)));
  const sets = [...t.cols.filter((c) => !keyCols.has(c.c)).map((c) => c.c), 'ord'].map(
    (c) => `${q(c)} = EXCLUDED.${q(c)}`,
  );
  return `INSERT INTO ${q(t.table)} (${cols.join(', ')}) VALUES (${vals.join(', ')}) ON CONFLICT (${t.key
    .map((f) => q(snake(f)))
    .join(', ')}) DO UPDATE SET ${sets.join(', ')}`;
}

const deleteSql = (t: TableSpec) =>
  `DELETE FROM ${q(t.table)} WHERE ${t.key.map((f, i) => `${q(snake(f))} = $${i + 1}`).join(' AND ')}`;

async function applyChanges(client: pg.PoolClient, before: Loaded, draft: SaturiaDatabase): Promise<void> {
  const beforeDb = before.db as unknown as Record<string, Row[]>;
  const draftDb = draft as unknown as Record<string, Row[]>;
  const plans: Array<{ t: TableSpec; deletes: Row[]; upserts: Array<{ row: Row; ord: number }> }> = [];

  for (const t of TABLES) {
    const oldRows = new Map<string, Row>();
    for (const r of beforeDb[t.coll]) oldRows.set(keyOf(t, r), r);
    const oldOrds = before.ords.get(t.coll)!;

    const newRows = new Map<string, Row>();
    const orderKeys: string[] = [];
    for (const r of draftDb[t.coll] ?? []) {
      const k = keyOf(t, r);
      if (t.key.some((f) => r[f] === undefined || r[f] === null || r[f] === '')) {
        console.warn(`[db] Baris di "${t.table}" tanpa primary key dilewati.`);
        continue;
      }
      if (!newRows.has(k)) orderKeys.push(k);
      newRows.set(k, r);
    }
    const newOrds = assignOrds(oldOrds, orderKeys);

    const deletes: Row[] = [];
    for (const [k, r] of oldRows) if (!newRows.has(k)) deletes.push(r);

    const upserts: Array<{ row: Row; ord: number }> = [];
    for (const k of orderKeys) {
      const row = newRows.get(k)!;
      const ord = newOrds.get(k)!;
      const old = oldRows.get(k);
      if (old && oldOrds.get(k) === ord && JSON.stringify(paramsOf(t, old)) === JSON.stringify(paramsOf(t, row))) {
        continue;
      }
      upserts.push({ row, ord });
    }
    plans.push({ t, deletes, upserts });
  }

  // Hapus dulu dari anak ke induk, lalu tulis dari induk ke anak.
  for (const p of [...plans].reverse()) {
    const sql = deleteSql(p.t);
    for (const r of p.deletes) await client.query(sql, p.t.key.map((f) => String(r[f])));
  }
  for (const p of plans) {
    if (!p.upserts.length) continue;
    const sql = upsertSql(p.t);
    for (const u of p.upserts) await client.query(sql, [...paramsOf(p.t, u.row), u.ord]);
  }
}

/* ------------------------------------------------------------------ */
/* API untuk store.ts                                                  */
/* ------------------------------------------------------------------ */

let cache: SaturiaDatabase | null = null;
let cacheLoading: Promise<SaturiaDatabase> | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();

/**
 * Cache memori hanya aman untuk SATU instance server. Di platform serverless bisa ada banyak instance,
 * jadi cache dimatikan otomatis dan setiap request membaca data segar dari PostgreSQL.
 * Paksa dengan DB_CACHE=true / DB_CACHE=false.
 */
function cacheEnabled(): boolean {
  const flag = process.env.DB_CACHE?.trim().toLowerCase();
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return !(process.env.VERCEL || process.env.NETLIFY);
}

export async function dbRead(): Promise<SaturiaDatabase> {
  await initDb();
  if (!cacheEnabled()) return (await loadAll(getPool())).db;
  if (cache) return cache;
  if (!cacheLoading) {
    cacheLoading = loadAll(getPool())
      .then((l) => {
        cache = l.db;
        return l.db;
      })
      .finally(() => {
        cacheLoading = null;
      });
  }
  return cacheLoading;
}

export function invalidateCache(): void {
  cache = null;
}

export async function dbMutate<T>(mutator: (db: SaturiaDatabase) => T | Promise<T>): Promise<T> {
  await initDb();
  const run = writeQueue.then(async () => {
    const client = await getPool().connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock($1)', [WRITE_LOCK]);
      const before = await loadAll(client);
      const draft = structuredClone(before.db);
      const result = await mutator(draft);
      pruneOrphans(draft);
      await applyChanges(client, before, draft);
      await client.query('COMMIT');
      cache = cacheEnabled() ? draft : null;
      return result;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  });
  writeQueue = run.catch(() => {});
  return run;
}

/** Mengisi database dari objek SaturiaDatabase penuh (impor JSON / seed). Upsert, tidak menghapus. */
export async function dbImportAll(data: SaturiaDatabase, opts: { replace?: boolean } = {}): Promise<Record<string, number>> {
  await initDb();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [WRITE_LOCK]);
    if (opts.replace) {
      await client.query(`TRUNCATE ${[...TABLES].reverse().map((t) => q(t.table)).join(', ')}`);
    }
    const empty = {} as SaturiaDatabase;
    for (const t of TABLES) (empty as unknown as Record<string, Row[]>)[t.coll] = [];
    const draft = structuredClone(data);
    for (const t of TABLES) {
      if (!Array.isArray((draft as unknown as Record<string, Row[]>)[t.coll])) {
        (draft as unknown as Record<string, Row[]>)[t.coll] = [];
      }
    }
    pruneOrphans(draft);
    // "before" kosong = semua baris dianggap baru; ord mengikuti urutan array sumber.
    const before: Loaded = { db: empty, ords: new Map(TABLES.map((t) => [t.coll, new Map<string, number>()])) };
    if (!opts.replace) {
      const current = await loadAll(client);
      // Gabungkan: baris yang sudah ada tetap ada (tidak dihapus oleh impor).
      for (const t of TABLES) {
        const have = new Set((draft as unknown as Record<string, Row[]>)[t.coll].map((r) => keyOf(t, r)));
        const extra = (current.db as unknown as Record<string, Row[]>)[t.coll].filter((r) => !have.has(keyOf(t, r)));
        (draft as unknown as Record<string, Row[]>)[t.coll].push(...extra);
      }
      before.db = current.db;
      before.ords = current.ords;
    }
    await applyChanges(client, before, draft);
    await client.query('COMMIT');
    invalidateCache();
    const counts: Record<string, number> = {};
    for (const t of TABLES) counts[t.table] = (draft as unknown as Record<string, Row[]>)[t.coll].length;
    return counts;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function dbIsEmpty(): Promise<boolean> {
  await initDb();
  const res = await getPool().query('SELECT 1 FROM users LIMIT 1');
  return res.rowCount === 0;
}

export async function dbCounts(): Promise<Record<string, number>> {
  await initDb();
  const out: Record<string, number> = {};
  for (const t of TABLES) {
    const res = await getPool().query(`SELECT count(*)::int AS n FROM ${q(t.table)}`);
    out[t.table] = res.rows[0].n;
  }
  return out;
}

/** Membersihkan sesi dan token kedaluwarsa. */
export async function dbPurgeExpired(): Promise<number> {
  await initDb();
  let total = 0;
  for (const tbl of ['sessions', 'verification_tokens', 'password_reset_tokens']) {
    const res = await getPool().query(`DELETE FROM ${q(tbl)} WHERE expires_at < now()`);
    total += res.rowCount ?? 0;
  }
  if (total > 0) invalidateCache();
  return total;
}
