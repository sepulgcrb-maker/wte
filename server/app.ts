import crypto from 'node:crypto';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import {
  DEFAULT_LEGAL_DOCUMENTS,
  DEFAULT_PROJECT_CONFIG,
  DEFAULT_SHA_DATA,
  DEFAULT_TERM_SHEET_DATA,
} from '../src/data/defaultProjectData.ts';
import type {
  DividendHistoryEntry,
  LegalAuditLogEntry,
  LegalDocStatus,
  LegalDocumentCategory,
  LegalRole,
  PartnershipRequest,
  ProjectConfig,
  ShaData,
  TermSheetData,
  WebsiteAccessEventType,
  WebsiteAccessLogEntry,
} from '../src/types/project.ts';
import { registerMilestoneRoutes } from './milestoneRoutes.ts';

const SEED_DATA_DIR = path.resolve(process.cwd(), 'data');
const IS_VERCEL = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
const DATA_DIR = IS_VERCEL
  ? path.join(os.tmpdir(), 'foresyndo-wte-data')
  : path.resolve(process.cwd(), 'data');

const CONFIG_FILE = path.join(DATA_DIR, 'project-config.json');
const PARTNERSHIPS_FILE = path.join(DATA_DIR, 'partnerships.json');
const DIVIDEND_HISTORY_FILE = path.join(DATA_DIR, 'dividend-history.json');
const TERM_SHEET_FILE = path.join(DATA_DIR, 'term-sheet.json');
const SHA_FILE = path.join(DATA_DIR, 'sha-agreement.json');
const ADMIN_AUTH_FILE = path.join(DATA_DIR, 'admin-auth.json');
const LEGAL_DOCS_FILE = path.join(DATA_DIR, 'legal-documents.json');
const LEGAL_AUDIT_FILE = path.join(DATA_DIR, 'legal-audit-log.json');
const LEGAL_ACCESS_FILE = path.join(DATA_DIR, 'legal-access.json');
const LEGAL_VAULT_DIR = path.join(DATA_DIR, 'legal-vault');
const SITE_ACCESS_LOG_FILE = path.join(DATA_DIR, 'site-access-log.json');

const SEEDABLE_JSON_FILES = [
  'project-config.json',
  'partnerships.json',
  'dividend-history.json',
  'term-sheet.json',
  'sha-agreement.json',
  'legal-documents.json',
  'legal-audit-log.json',
  'milestone-workspace.json',
  'milestone-audit-log.json',
  'site-access-log.json',
];

const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const ADMIN_TOKEN_TTL_MS = 2 * 60 * 60 * 1000;
const revokedTokenIds = new Set<string>();
const failedPinAttempts = new Map<string, { count: number; resetAt: number }>();
const siteAccessTrackLimiter = new Map<string, { count: number; resetAt: number }>();
let siteAccessWriteQueue: Promise<void> = Promise.resolve();

let vercelSeedPromise: Promise<void> | null = null;

async function seedVercelDataOnce(): Promise<void> {
  if (!IS_VERCEL) return;
  if (!vercelSeedPromise) {
    vercelSeedPromise = (async () => {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.mkdir(LEGAL_VAULT_DIR, { recursive: true });
      for (const fileName of SEEDABLE_JSON_FILES) {
        const srcPath = path.join(SEED_DATA_DIR, fileName);
        const destPath = path.join(DATA_DIR, fileName);
        try {
          const content = await fs.readFile(srcPath, 'utf-8');
          await fs.writeFile(destPath, content, { encoding: 'utf-8', flag: 'wx' });
        } catch {
          // Ignore missing seed file or already-initialized /tmp file
        }
      }
      try {
        const seedVaultDir = path.join(SEED_DATA_DIR, 'legal-vault');
        const vaultFiles = await fs.readdir(seedVaultDir);
        for (const vf of vaultFiles) {
          const safeName = path.basename(vf);
          const srcVaultPath = path.join(seedVaultDir, safeName);
          const destVaultPath = path.join(LEGAL_VAULT_DIR, safeName);
          try {
            const bin = await fs.readFile(srcVaultPath);
            await fs.writeFile(destVaultPath, bin, { flag: 'wx' });
          } catch {
            // Ignore already-seeded or unreadable file
          }
        }
      } catch {
        // Ignore if no bundled legal-vault directory
      }
    })();
  }
  await vercelSeedPromise;
}

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await seedVercelDataOnce();
}

async function readConfig(): Promise<ProjectConfig> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(CONFIG_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<ProjectConfig>;
    return {
      ...DEFAULT_PROJECT_CONFIG,
      ...parsed,
      company: {
        ...DEFAULT_PROJECT_CONFIG.company,
        ...(parsed.company ?? {}),
        companyName: DEFAULT_PROJECT_CONFIG.company.companyName,
        logoImageUrl: parsed.company?.logoImageUrl || DEFAULT_PROJECT_CONFIG.company.logoImageUrl,
      },
      operations: { ...DEFAULT_PROJECT_CONFIG.operations, ...(parsed.operations ?? {}) },
      yields: { ...DEFAULT_PROJECT_CONFIG.yields, ...(parsed.yields ?? {}) },
      pricing: { ...DEFAULT_PROJECT_CONFIG.pricing, ...(parsed.pricing ?? {}) },
      capex: { ...DEFAULT_PROJECT_CONFIG.capex, ...(parsed.capex ?? {}) },
      opex: { ...DEFAULT_PROJECT_CONFIG.opex, ...(parsed.opex ?? {}) },
      cashflowRules: { ...DEFAULT_PROJECT_CONFIG.cashflowRules, ...(parsed.cashflowRules ?? {}) },
    };
  } catch {
    await writeConfig(DEFAULT_PROJECT_CONFIG);
    return DEFAULT_PROJECT_CONFIG;
  }
}

async function writeConfig(config: ProjectConfig): Promise<void> {
  await ensureDataDir();
  const payload: ProjectConfig = {
    ...config,
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(CONFIG_FILE, JSON.stringify(payload, null, 2), 'utf-8');
}

async function readPartnerships(): Promise<PartnershipRequest[]> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(PARTNERSHIPS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PartnershipRequest[]) : [];
  } catch {
    await fs.writeFile(PARTNERSHIPS_FILE, JSON.stringify([], null, 2), 'utf-8');
    return [];
  }
}

async function writePartnerships(list: PartnershipRequest[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(PARTNERSHIPS_FILE, JSON.stringify(list, null, 2), 'utf-8');
}

async function readDividendHistory(): Promise<DividendHistoryEntry[]> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(DIVIDEND_HISTORY_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DividendHistoryEntry[]) : [];
  } catch {
    await fs.writeFile(DIVIDEND_HISTORY_FILE, JSON.stringify([], null, 2), 'utf-8');
    return [];
  }
}

async function writeDividendHistory(list: DividendHistoryEntry[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(DIVIDEND_HISTORY_FILE, JSON.stringify(list, null, 2), 'utf-8');
}

async function readTermSheet(): Promise<TermSheetData> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(TERM_SHEET_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<TermSheetData>;
    return {
      ...DEFAULT_TERM_SHEET_DATA,
      ...parsed,
      capitalItems: Array.isArray(parsed.capitalItems)
        ? parsed.capitalItems
        : DEFAULT_TERM_SHEET_DATA.capitalItems,
      tranches: Array.isArray(parsed.tranches)
        ? parsed.tranches
        : DEFAULT_TERM_SHEET_DATA.tranches,
      stages: Array.isArray(parsed.stages) ? parsed.stages : DEFAULT_TERM_SHEET_DATA.stages,
      approvals: Array.isArray(parsed.approvals)
        ? parsed.approvals
        : DEFAULT_TERM_SHEET_DATA.approvals,
    };
  } catch {
    await writeTermSheet(DEFAULT_TERM_SHEET_DATA);
    return DEFAULT_TERM_SHEET_DATA;
  }
}

async function writeTermSheet(data: TermSheetData): Promise<void> {
  await ensureDataDir();
  const payload: TermSheetData = {
    ...data,
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(TERM_SHEET_FILE, JSON.stringify(payload, null, 2), 'utf-8');
}

async function readSha(): Promise<ShaData> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(SHA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<ShaData>;
    return {
      ...DEFAULT_SHA_DATA,
      ...parsed,
      parties: Array.isArray(parsed.parties) ? parsed.parties : DEFAULT_SHA_DATA.parties,
      clauses: Array.isArray(parsed.clauses) ? parsed.clauses : DEFAULT_SHA_DATA.clauses,
    };
  } catch {
    await writeSha(DEFAULT_SHA_DATA);
    return DEFAULT_SHA_DATA;
  }
}

async function writeSha(data: ShaData): Promise<void> {
  await ensureDataDir();
  const payload: ShaData = {
    ...data,
    updatedAt: new Date().toISOString(),
  };
  await fs.writeFile(SHA_FILE, JSON.stringify(payload, null, 2), 'utf-8');
}

interface StoredAdminAuth {
  pinHash: string;
  claimedAt: string;
}

function getEnvAdminPin(): string | null {
  const val = process.env.ADMIN_PIN?.trim();
  return val && val.length > 0 ? val : null;
}

function isValidPinFormat(pin: unknown): pin is string {
  return typeof pin === 'string' && /^\d{4,12}$/.test(pin.trim());
}

function hashPinScrypt(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPinScrypt(pin: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(pin, salt, 64);
  if (expected.length !== derived.length) return false;
  return crypto.timingSafeEqual(expected, derived);
}

function verifyPinConstantTime(submitted: string, target: string): boolean {
  const h1 = crypto.createHmac('sha256', SESSION_SECRET).update(submitted).digest();
  const h2 = crypto.createHmac('sha256', SESSION_SECRET).update(target).digest();
  return crypto.timingSafeEqual(h1, h2);
}

async function readStoredAdminAuth(): Promise<StoredAdminAuth | null> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(ADMIN_AUTH_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminAuth>;
    if (typeof parsed.pinHash === 'string' && parsed.pinHash.includes(':')) {
      return {
        pinHash: parsed.pinHash,
        claimedAt: typeof parsed.claimedAt === 'string' ? parsed.claimedAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function signAdminToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + ADMIN_TOKEN_TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      jti: crypto.randomBytes(16).toString('hex'),
      exp: expiresAt,
    }),
    'utf-8'
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${signature}`, expiresAt };
}

function verifyAdminToken(authHeader?: string): { jti: string; exp: number } | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  const a = Buffer.from(sigB64);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as {
      role?: string;
      jti?: string;
      exp?: number;
    };
    if (
      parsed.role !== 'admin' ||
      typeof parsed.jti !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now() ||
      revokedTokenIds.has(parsed.jti)
    ) {
      return null;
    }
    return { jti: parsed.jti, exp: parsed.exp };
  } catch {
    return null;
  }
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const verified = verifyAdminToken(req.headers.authorization);
  if (!verified) {
    res.status(401).json({ error: 'Sesi Admin tidak valid atau telah terkunci. Silakan masukkan PIN Admin.' });
    return;
  }
  next();
}

const LEGAL_ROLES: LegalRole[] = ['Admin', 'BUMD', 'Investor', 'Developer'];

interface StoredLegalAccessMap {
  BUMD?: string;
  Investor?: string;
  Developer?: string;
}

function getLegalEnvPin(role: LegalRole): string | null {
  if (role === 'Admin') return getEnvAdminPin();
  const key =
    role === 'Investor'
      ? 'LEGAL_INVESTOR_PIN'
      : role === 'BUMD'
        ? 'LEGAL_BUMD_PIN'
        : 'LEGAL_DEVELOPER_PIN';
  const val = process.env[key]?.trim();
  return val && val.length > 0 ? val : null;
}

async function readLegalAccessMap(): Promise<StoredLegalAccessMap> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(LEGAL_ACCESS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as StoredLegalAccessMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

async function writeLegalAccessMap(map: StoredLegalAccessMap): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(LEGAL_ACCESS_FILE, JSON.stringify(map, null, 2), 'utf-8');
}

async function getLegalRoleConfigStatus(): Promise<
  Record<LegalRole, 'env' | 'claimed' | 'unconfigured'>
> {
  const accessMap = await readLegalAccessMap();
  const adminStored = getEnvAdminPin() ? null : await readStoredAdminAuth();
  return {
    Admin: getEnvAdminPin() ? 'env' : adminStored ? 'claimed' : 'unconfigured',
    Investor: getLegalEnvPin('Investor') ? 'env' : accessMap.Investor ? 'claimed' : 'unconfigured',
    BUMD: getLegalEnvPin('BUMD') ? 'env' : accessMap.BUMD ? 'claimed' : 'unconfigured',
    Developer: getLegalEnvPin('Developer')
      ? 'env'
      : accessMap.Developer
        ? 'claimed'
        : 'unconfigured',
  };
}

function signLegalToken(role: LegalRole, actorLabel: string): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + ADMIN_TOKEN_TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({
      scope: 'legal',
      role,
      actorLabel,
      jti: crypto.randomBytes(16).toString('hex'),
      exp: expiresAt,
    }),
    'utf-8'
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${signature}`, expiresAt };
}

function verifyLegalSession(
  authHeader?: string
): { role: LegalRole; actorLabel: string; jti: string; exp: number } | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  const a = Buffer.from(sigB64);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as {
      scope?: string;
      role?: string;
      actorLabel?: string;
      jti?: string;
      exp?: number;
    };
    if (
      typeof parsed.jti !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= Date.now() ||
      revokedTokenIds.has(parsed.jti)
    ) {
      return null;
    }
    if (parsed.role === 'admin') {
      return {
        role: 'Admin',
        actorLabel: 'Administrator Sistem',
        jti: parsed.jti,
        exp: parsed.exp,
      };
    }
    if (
      parsed.scope === 'legal' &&
      typeof parsed.role === 'string' &&
      LEGAL_ROLES.includes(parsed.role as LegalRole)
    ) {
      const role = parsed.role as LegalRole;
      return {
        role,
        actorLabel:
          typeof parsed.actorLabel === 'string' && parsed.actorLabel ? parsed.actorLabel : role,
        jti: parsed.jti,
        exp: parsed.exp,
      };
    }
    return null;
  } catch {
    return null;
  }
}

interface LegalRequest extends Request {
  legalSession?: { role: LegalRole; actorLabel: string; jti: string; exp: number };
}

function requireLegalAuth(req: LegalRequest, res: Response, next: NextFunction): void {
  const session = verifyLegalSession(req.headers.authorization);
  if (!session) {
    res.status(401).json({
      error: 'Akses ditolak. Silakan masuk terlebih dahulu ke Ruang Legal & Due Diligence.',
    });
    return;
  }
  req.legalSession = session;
  next();
}

function requireLegalRoles(roles: LegalRole[]) {
  return (req: LegalRequest, res: Response, next: NextFunction): void => {
    const session = verifyLegalSession(req.headers.authorization);
    if (!session) {
      res.status(401).json({ error: 'Sesi Data Room tidak valid atau telah berakhir.' });
      return;
    }
    if (!roles.includes(session.role)) {
      res.status(403).json({
        error: `Hak akses peran ${session.role} tidak diizinkan melakukan tindakan ini.`,
      });
      return;
    }
    req.legalSession = session;
    next();
  };
}

async function readLegalDocuments(): Promise<LegalDocumentCategory[]> {
  await ensureDataDir();
  await fs.mkdir(LEGAL_VAULT_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(LEGAL_DOCS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === DEFAULT_LEGAL_DOCUMENTS.length) {
      return parsed as LegalDocumentCategory[];
    }
    await writeLegalDocuments(DEFAULT_LEGAL_DOCUMENTS);
    return DEFAULT_LEGAL_DOCUMENTS;
  } catch {
    await writeLegalDocuments(DEFAULT_LEGAL_DOCUMENTS);
    return DEFAULT_LEGAL_DOCUMENTS;
  }
}

async function writeLegalDocuments(list: LegalDocumentCategory[]): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(LEGAL_DOCS_FILE, JSON.stringify(list, null, 2), 'utf-8');
}

async function readLegalAuditLog(): Promise<LegalAuditLogEntry[]> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(LEGAL_AUDIT_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LegalAuditLogEntry[]) : [];
  } catch {
    await fs.writeFile(LEGAL_AUDIT_FILE, JSON.stringify([], null, 2), 'utf-8');
    return [];
  }
}

async function appendLegalAuditLog(
  entry: Omit<LegalAuditLogEntry, 'id' | 'timestamp'>
): Promise<void> {
  const existing = await readLegalAuditLog();
  const nextEntry: LegalAuditLogEntry = {
    id: `AUD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  const updated = [nextEntry, ...existing].slice(0, 500);
  await fs.writeFile(LEGAL_AUDIT_FILE, JSON.stringify(updated, null, 2), 'utf-8');
}

const PORTAL_VIEW_LABELS: Record<string, string> = {
  portal: 'Beranda Portal WTE 300 TPD',
  investor: 'Investor Relations Deck',
  shareholders: 'Shareholders & Dividend',
  termsheet: 'Term Sheet',
  sha: 'Shareholders Agreement (SHA)',
  legal: 'Corporate Legal & Due Diligence',
  milestone: 'Project Implementation & Financial Milestone',
  admin: 'Admin Panel',
};

function formatPortalViewLabel(view: unknown): string {
  if (typeof view !== 'string') return PORTAL_VIEW_LABELS.portal;
  const key = view.trim().toLowerCase();
  return PORTAL_VIEW_LABELS[key] ?? PORTAL_VIEW_LABELS.portal;
}

function extractClientMeta(req: Request, bodyReferrer?: unknown): {
  ipAddress: string;
  deviceType: string;
  browserSummary: string;
  referrer: string;
} {
  const xff = req.headers['x-forwarded-for'];
  const rawForwarded = Array.isArray(xff) ? xff[0] : typeof xff === 'string' ? xff.split(',')[0] : '';
  const rawIp = (rawForwarded || req.ip || req.socket.remoteAddress || 'unknown').trim();
  const ipAddress = rawIp.replace(/^::ffff:/, '').slice(0, 64) || 'unknown';

  const ua = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : '';
  let deviceType = 'Desktop';
  if (/bot|crawler|spider|curl|wget|headless/i.test(ua)) {
    deviceType = 'Bot / Otomasi';
  } else if (/ipad|tablet|playbook|silk/i.test(ua)) {
    deviceType = 'Tablet';
  } else if (/mobile|iphone|ipod|android.*mobile|windows phone/i.test(ua)) {
    deviceType = 'Mobile';
  }

  let browser = 'Browser Lain';
  if (/edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/opr\//i.test(ua) || /opera/i.test(ua)) browser = 'Opera';
  else if (/chrome|crios/i.test(ua)) browser = 'Chrome';
  else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
  else if (/safari/i.test(ua)) browser = 'Safari';
  else if (/curl/i.test(ua)) browser = 'cURL';

  let osName = 'OS Tidak Diketahui';
  if (/windows/i.test(ua)) osName = 'Windows';
  else if (/android/i.test(ua)) osName = 'Android';
  else if (/iphone|ipad|ipod/i.test(ua)) osName = 'iOS';
  else if (/mac os x|macintosh/i.test(ua)) osName = 'macOS';
  else if (/linux/i.test(ua)) osName = 'Linux';

  const browserSummary = `${browser} · ${osName}`;

  const rawRef =
    typeof bodyReferrer === 'string' && bodyReferrer.trim()
      ? bodyReferrer.trim()
      : typeof req.headers.referer === 'string'
        ? req.headers.referer.trim()
        : '';
  let referrer = 'Akses Langsung';
  if (rawRef) {
    try {
      const parsedUrl = new URL(rawRef);
      referrer = `${parsedUrl.hostname}${parsedUrl.pathname !== '/' ? parsedUrl.pathname : ''}`.slice(0, 120);
    } catch {
      referrer = rawRef.slice(0, 120);
    }
  }

  return { ipAddress, deviceType, browserSummary, referrer };
}

async function readSiteAccessLog(): Promise<WebsiteAccessLogEntry[]> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(SITE_ACCESS_LOG_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as WebsiteAccessLogEntry[]) : [];
  } catch {
    await fs.writeFile(SITE_ACCESS_LOG_FILE, JSON.stringify([], null, 2), 'utf-8');
    return [];
  }
}

async function appendSiteAccessLog(
  entry: Omit<WebsiteAccessLogEntry, 'id' | 'timestamp'>
): Promise<void> {
  const task = async () => {
    const existing = await readSiteAccessLog();
    const nextEntry: WebsiteAccessLogEntry = {
      id: `ACC-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      timestamp: new Date().toISOString(),
      ...entry,
    };
    const updated = [nextEntry, ...existing].slice(0, 1000);
    await fs.writeFile(SITE_ACCESS_LOG_FILE, JSON.stringify(updated, null, 2), 'utf-8');
  };
  siteAccessWriteQueue = siteAccessWriteQueue.then(task, task);
  await siteAccessWriteQueue;
}

function resolveVaultPath(storedFileName: string): string | null {
  if (!storedFileName || storedFileName.includes('..') || path.isAbsolute(storedFileName)) {
    return null;
  }
  const baseDir = path.resolve(LEGAL_VAULT_DIR);
  const target = path.resolve(baseDir, storedFileName);
  if (!target.startsWith(baseDir + path.sep)) {
    return null;
  }
  return target;
}

function computeEffectiveLegalStatus(doc: LegalDocumentCategory): LegalDocStatus {
  if (!doc.storedFileName) return 'Belum Diunggah';
  if (doc.expiryDate) {
    const today = new Date().toISOString().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(doc.expiryDate) && doc.expiryDate < today) {
      return 'Kedaluwarsa';
    }
  }
  return doc.status === 'Belum Diunggah' ? 'Draft' : doc.status;
}

function detectAllowedFileMagic(buffer: Buffer, ext: string): string | null {
  if (buffer.length < 4) return null;
  if (ext === '.pdf' && buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'application/pdf';
  }
  if (
    ext === '.png' &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }
  if (
    (ext === '.jpg' || ext === '.jpeg') &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'image/jpeg';
  }
  if (ext === '.docx' && buffer[0] === 0x50 && buffer[1] === 0x4b) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  return null;
}

async function applyPdfWatermark(
  inputBytes: Buffer,
  watermarkLine: string
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(inputBytes, { ignoreEncryption: true });
  const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const pages = pdfDoc.getPages();
  for (const page of pages) {
    const { width, height } = page.getSize();
    page.drawText(watermarkLine, {
      x: width * 0.1,
      y: height * 0.48,
      size: Math.max(14, Math.min(24, width / 26)),
      font,
      color: rgb(0.75, 0.15, 0.15),
      opacity: 0.24,
      rotate: degrees(32),
    });
    page.drawText(`FORESYNDO LEGAL DATA ROOM · ${watermarkLine}`, {
      x: 24,
      y: 16,
      size: 7.5,
      font,
      color: rgb(0.35, 0.35, 0.35),
      opacity: 0.65,
    });
  }
  return pdfDoc.save();
}

function sanitizeFiniteNumber(value: unknown, fallback: number, min = 0): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= min) {
    return value;
  }
  return fallback;
}

function sanitizeString(value: unknown, fallback: string, maxLen = 300): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.length > 0) {
      return trimmed.slice(0, maxLen);
    }
  }
  return fallback;
}

export function createApiApp(): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '22mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'foresyndo-wte-portal',
      runtime: IS_VERCEL ? 'vercel-serverless' : 'node-server',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/admin/auth/status', async (req, res) => {
    try {
      const envPin = getEnvAdminPin();
      const stored = envPin ? null : await readStoredAdminAuth();
      const source = envPin ? 'env' : stored ? 'claimed' : 'unconfigured';
      const verified = verifyAdminToken(req.headers.authorization);
      res.json({
        configured: source !== 'unconfigured',
        source,
        authenticated: Boolean(verified),
      });
    } catch (error) {
      console.error('Failed to check admin auth status:', error);
      res.status(500).json({ error: 'Gagal memeriksa status keamanan Admin Panel.' });
    }
  });

  app.post('/api/admin/auth/setup', async (req, res) => {
    try {
      if (getEnvAdminPin()) {
        res.status(409).json({
          error: 'PIN Admin telah dikonfigurasi melalui environment server dan tidak dapat ditimpa.',
        });
        return;
      }

      const existing = await readStoredAdminAuth();
      if (existing) {
        res.status(409).json({
          error: 'PIN Admin sudah ditetapkan sebelumnya. Silakan masuk menggunakan PIN Admin.',
        });
        return;
      }

      const body = (req.body ?? {}) as { pin?: unknown; confirmPin?: unknown };
      const pin = typeof body.pin === 'string' ? body.pin.trim() : '';
      const confirmPin = typeof body.confirmPin === 'string' ? body.confirmPin.trim() : '';

      if (!isValidPinFormat(pin)) {
        res.status(400).json({ error: 'PIN harus berupa 4 hingga 12 digit angka.' });
        return;
      }
      if (pin !== confirmPin) {
        res.status(400).json({ error: 'Konfirmasi PIN tidak cocok.' });
        return;
      }

      await ensureDataDir();
      const payload: StoredAdminAuth = {
        pinHash: hashPinScrypt(pin),
        claimedAt: new Date().toISOString(),
      };
      try {
        await fs.writeFile(ADMIN_AUTH_FILE, JSON.stringify(payload, null, 2), {
          encoding: 'utf-8',
          flag: 'wx',
        });
      } catch {
        res.status(409).json({
          error: 'PIN Admin sudah ditetapkan sebelumnya. Silakan muat ulang halaman.',
        });
        return;
      }

      const { token, expiresAt } = signAdminToken();
      const meta = extractClientMeta(req);
      await appendSiteAccessLog({
        eventType: 'ADMIN_LOGIN',
        portalView: PORTAL_VIEW_LABELS.admin,
        actorRole: 'Admin',
        actorLabel: 'Administrator Utama',
        ipAddress: meta.ipAddress,
        deviceType: meta.deviceType,
        browserSummary: meta.browserSummary,
        referrer: meta.referrer,
        sessionId: 'admin-setup',
        detail: 'Admin menetapkan PIN awal dan masuk ke Admin Panel.',
      });
      res.status(201).json({ token, expiresAt, source: 'claimed' });
    } catch (error) {
      console.error('Failed to setup admin PIN:', error);
      res.status(500).json({ error: 'Gagal menyimpan PIN Admin awal.' });
    }
  });

  app.post('/api/admin/auth/login', async (req, res) => {
    try {
      const clientKey = req.ip || req.socket.remoteAddress || 'unknown';
      const now = Date.now();
      const record = failedPinAttempts.get(clientKey);
      if (record && record.resetAt > now && record.count >= 5) {
        res.status(429).json({
          error: 'Terlalu banyak percobaan PIN salah. Silakan coba lagi dalam beberapa menit.',
        });
        return;
      }

      const body = (req.body ?? {}) as { pin?: unknown };
      const submittedPin = typeof body.pin === 'string' ? body.pin.trim() : '';
      if (!submittedPin) {
        res.status(400).json({ error: 'Mohon masukkan PIN Admin.' });
        return;
      }

      const envPin = getEnvAdminPin();
      let isMatch = false;
      let source: 'env' | 'claimed' = 'claimed';

      if (envPin) {
        source = 'env';
        isMatch = verifyPinConstantTime(submittedPin, envPin);
      } else {
        const stored = await readStoredAdminAuth();
        if (!stored) {
          res.status(400).json({ error: 'PIN Admin belum dibuat. Silakan atur PIN awal terlebih dahulu.' });
          return;
        }
        isMatch = verifyPinScrypt(submittedPin, stored.pinHash);
      }

      if (!isMatch) {
        const nextCount = record && record.resetAt > now ? record.count + 1 : 1;
        failedPinAttempts.set(clientKey, {
          count: nextCount,
          resetAt: record && record.resetAt > now ? record.resetAt : now + 5 * 60 * 1000,
        });
        const meta = extractClientMeta(req);
        await appendSiteAccessLog({
          eventType: 'ADMIN_LOGIN_FAILED',
          portalView: PORTAL_VIEW_LABELS.admin,
          actorRole: 'Admin',
          actorLabel: 'Percobaan Masuk Admin',
          ipAddress: meta.ipAddress,
          deviceType: meta.deviceType,
          browserSummary: meta.browserSummary,
          referrer: meta.referrer,
          sessionId: 'admin-auth',
          detail: `Percobaan login Admin Panel dengan PIN salah (ke-${nextCount}).`,
        });
        res.status(401).json({ error: 'PIN Admin tidak sesuai.' });
        return;
      }

      failedPinAttempts.delete(clientKey);
      const { token, expiresAt } = signAdminToken();
      const meta = extractClientMeta(req);
      await appendSiteAccessLog({
        eventType: 'ADMIN_LOGIN',
        portalView: PORTAL_VIEW_LABELS.admin,
        actorRole: 'Admin',
        actorLabel: 'Administrator Utama',
        ipAddress: meta.ipAddress,
        deviceType: meta.deviceType,
        browserSummary: meta.browserSummary,
        referrer: meta.referrer,
        sessionId: 'admin-auth',
        detail: `Admin berhasil masuk ke Admin Panel (Sumber PIN: ${source}).`,
      });
      res.json({ token, expiresAt, source });
    } catch (error) {
      console.error('Failed to verify admin PIN:', error);
      res.status(500).json({ error: 'Gagal memverifikasi PIN Admin.' });
    }
  });

  app.post('/api/admin/auth/change-pin', requireAdminAuth, async (req, res) => {
    try {
      if (getEnvAdminPin()) {
        res.status(403).json({
          error: 'PIN Admin dikelola melalui environment server (Secrets) dan tidak dapat diubah dari UI.',
        });
        return;
      }

      const stored = await readStoredAdminAuth();
      if (!stored) {
        res.status(400).json({ error: 'Belum ada PIN Admin tersimpan.' });
        return;
      }

      const body = (req.body ?? {}) as {
        currentPin?: unknown;
        newPin?: unknown;
        confirmNewPin?: unknown;
      };
      const currentPin = typeof body.currentPin === 'string' ? body.currentPin.trim() : '';
      const newPin = typeof body.newPin === 'string' ? body.newPin.trim() : '';
      const confirmNewPin = typeof body.confirmNewPin === 'string' ? body.confirmNewPin.trim() : '';

      if (!verifyPinScrypt(currentPin, stored.pinHash)) {
        res.status(401).json({ error: 'PIN saat ini tidak sesuai.' });
        return;
      }
      if (!isValidPinFormat(newPin)) {
        res.status(400).json({ error: 'PIN baru harus berupa 4 hingga 12 digit angka.' });
        return;
      }
      if (newPin !== confirmNewPin) {
        res.status(400).json({ error: 'Konfirmasi PIN baru tidak cocok.' });
        return;
      }

      const payload: StoredAdminAuth = {
        pinHash: hashPinScrypt(newPin),
        claimedAt: new Date().toISOString(),
      };
      await fs.writeFile(ADMIN_AUTH_FILE, JSON.stringify(payload, null, 2), 'utf-8');
      res.json({ ok: true, message: 'PIN Admin berhasil diperbarui.' });
    } catch (error) {
      console.error('Failed to change admin PIN:', error);
      res.status(500).json({ error: 'Gagal memperbarui PIN Admin.' });
    }
  });

  app.post('/api/admin/auth/logout', (req, res) => {
    const verified = verifyAdminToken(req.headers.authorization);
    if (verified) {
      revokedTokenIds.add(verified.jti);
    }
    res.json({ ok: true });
  });

  app.get('/api/config', async (_req, res) => {
    try {
      const config = await readConfig();
      res.json(config);
    } catch (error) {
      console.error('Failed to read project config:', error);
      res.status(500).json({ error: 'Gagal memuat konfigurasi proyek dari server.' });
    }
  });

  app.put('/api/config', requireAdminAuth, async (req, res) => {
    try {
      const current = await readConfig();
      const body = (req.body ?? {}) as Partial<ProjectConfig>;

      const nextConfig: ProjectConfig = {
        company: {
          companyName: DEFAULT_PROJECT_CONFIG.company.companyName,
          projectName: sanitizeString(body.company?.projectName, current.company.projectName, 180),
          tagline: sanitizeString(body.company?.tagline, current.company.tagline, 240),
          logoText: sanitizeString(body.company?.logoText, current.company.logoText, 40),
          logoImageUrl:
            typeof body.company?.logoImageUrl === 'string' && body.company.logoImageUrl.trim().length > 0
              ? body.company.logoImageUrl.trim().slice(0, 500000)
              : DEFAULT_PROJECT_CONFIG.company.logoImageUrl,
          headquarters: sanitizeString(body.company?.headquarters, current.company.headquarters, 160),
          email: sanitizeString(body.company?.email, current.company.email, 120),
          phone: sanitizeString(body.company?.phone, current.company.phone, 60),
          website: sanitizeString(body.company?.website, current.company.website, 160),
          representativeName: sanitizeString(
            body.company?.representativeName,
            current.company.representativeName,
            160
          ),
          representativeTitle: sanitizeString(
            body.company?.representativeTitle,
            current.company.representativeTitle,
            160
          ),
        },
        operations: {
          capacityTpd: sanitizeFiniteNumber(body.operations?.capacityTpd, current.operations.capacityTpd, 1),
          operatingDays: sanitizeFiniteNumber(body.operations?.operatingDays, current.operations.operatingDays, 1),
          operatingHoursPerDay: sanitizeFiniteNumber(
            body.operations?.operatingHoursPerDay,
            current.operations.operatingHoursPerDay,
            1
          ),
          projectionYears: Math.min(
            30,
            Math.max(5, Math.round(sanitizeFiniteNumber(body.operations?.projectionYears, current.operations.projectionYears, 5)))
          ),
          contingencyRate: sanitizeFiniteNumber(
            body.operations?.contingencyRate,
            current.operations.contingencyRate,
            0
          ),
          workingCapitalMonths: sanitizeFiniteNumber(
            body.operations?.workingCapitalMonths,
            current.operations.workingCapitalMonths,
            0
          ),
        },
        yields: {
          baseAnnualWasteInput: sanitizeFiniteNumber(
            body.yields?.baseAnnualWasteInput,
            current.yields.baseAnnualWasteInput,
            1
          ),
          cbgTon: sanitizeFiniteNumber(body.yields?.cbgTon, current.yields.cbgTon, 0),
          rdfTon: sanitizeFiniteNumber(body.yields?.rdfTon, current.yields.rdfTon, 0),
          ldpeTon: sanitizeFiniteNumber(body.yields?.ldpeTon, current.yields.ldpeTon, 0),
          pvcTon: sanitizeFiniteNumber(body.yields?.pvcTon, current.yields.pvcTon, 0),
          ferrousTon: sanitizeFiniteNumber(body.yields?.ferrousTon, current.yields.ferrousTon, 0),
          nonFerrousTon: sanitizeFiniteNumber(body.yields?.nonFerrousTon, current.yields.nonFerrousTon, 0),
          organicToFermentorTon: sanitizeFiniteNumber(
            body.yields?.organicToFermentorTon,
            current.yields.organicToFermentorTon,
            0
          ),
        },
        pricing: {
          pemdaTransportFeePerTon: sanitizeFiniteNumber(
            body.pricing?.pemdaTransportFeePerTon,
            current.pricing.pemdaTransportFeePerTon,
            0
          ),
          tippingFeePerTon: sanitizeFiniteNumber(
            body.pricing?.tippingFeePerTon,
            current.pricing.tippingFeePerTon,
            0
          ),
          cbgPricePerTon: sanitizeFiniteNumber(body.pricing?.cbgPricePerTon, current.pricing.cbgPricePerTon, 0),
          rdfPricePerTon: sanitizeFiniteNumber(body.pricing?.rdfPricePerTon, current.pricing.rdfPricePerTon, 0),
          ldpePricePerTon: sanitizeFiniteNumber(body.pricing?.ldpePricePerTon, current.pricing.ldpePricePerTon, 0),
          pvcPricePerTon: sanitizeFiniteNumber(body.pricing?.pvcPricePerTon, current.pricing.pvcPricePerTon, 0),
          ferrousPricePerTon: sanitizeFiniteNumber(
            body.pricing?.ferrousPricePerTon,
            current.pricing.ferrousPricePerTon,
            0
          ),
          nonFerrousPricePerTon: sanitizeFiniteNumber(
            body.pricing?.nonFerrousPricePerTon,
            current.pricing.nonFerrousPricePerTon,
            0
          ),
        },
        capex: {
          ogbMachineryAfterDiscount: sanitizeFiniteNumber(
            body.capex?.ogbMachineryAfterDiscount,
            current.capex.ogbMachineryAfterDiscount,
            0
          ),
          civilConstruction: sanitizeFiniteNumber(
            body.capex?.civilConstruction,
            current.capex.civilConstruction,
            0
          ),
          fleet40Units: sanitizeFiniteNumber(body.capex?.fleet40Units, current.capex.fleet40Units, 0),
          engineeringAndPermitting: sanitizeFiniteNumber(
            body.capex?.engineeringAndPermitting,
            current.capex.engineeringAndPermitting,
            0
          ),
        },
        opex: {
          mainLineElectricity: sanitizeFiniteNumber(
            body.opex?.mainLineElectricity,
            current.opex.mainLineElectricity,
            0
          ),
          adElectricity: sanitizeFiniteNumber(body.opex?.adElectricity, current.opex.adElectricity, 0),
          plantLabor: sanitizeFiniteNumber(body.opex?.plantLabor, current.opex.plantLabor, 0),
          plantMaintenance: sanitizeFiniteNumber(body.opex?.plantMaintenance, current.opex.plantMaintenance, 0),
          consumablesAdminInsurance: sanitizeFiniteNumber(
            body.opex?.consumablesAdminInsurance,
            current.opex.consumablesAdminInsurance,
            0
          ),
          truckDrivers: sanitizeFiniteNumber(body.opex?.truckDrivers, current.opex.truckDrivers, 0),
          fleetFuel: sanitizeFiniteNumber(body.opex?.fleetFuel, current.opex.fleetFuel, 0),
          fleetMaintenance: sanitizeFiniteNumber(body.opex?.fleetMaintenance, current.opex.fleetMaintenance, 0),
          fleetAdminSupport: sanitizeFiniteNumber(
            body.opex?.fleetAdminSupport,
            current.opex.fleetAdminSupport,
            0
          ),
        },
        cashflowRules: {
          year1RevenueFactor: sanitizeFiniteNumber(
            body.cashflowRules?.year1RevenueFactor,
            current.cashflowRules.year1RevenueFactor,
            0
          ),
          year1OpexFactor: sanitizeFiniteNumber(
            body.cashflowRules?.year1OpexFactor,
            current.cashflowRules.year1OpexFactor,
            0
          ),
          steadyRevenueFactor: sanitizeFiniteNumber(
            body.cashflowRules?.steadyRevenueFactor,
            current.cashflowRules.steadyRevenueFactor,
            0
          ),
          steadyOpexFactor: sanitizeFiniteNumber(
            body.cashflowRules?.steadyOpexFactor,
            current.cashflowRules.steadyOpexFactor,
            0
          ),
          returnWorkingCapitalFinalYear:
            typeof body.cashflowRules?.returnWorkingCapitalFinalYear === 'boolean'
              ? body.cashflowRules.returnWorkingCapitalFinalYear
              : current.cashflowRules.returnWorkingCapitalFinalYear,
        },
        updatedAt: new Date().toISOString(),
      };

      await writeConfig(nextConfig);
      res.json(nextConfig);
    } catch (error) {
      console.error('Failed to save project config:', error);
      res.status(500).json({ error: 'Gagal menyimpan perubahan ke database server.' });
    }
  });

  app.post('/api/config/reset', requireAdminAuth, async (_req, res) => {
    try {
      const resetCopy: ProjectConfig = {
        ...DEFAULT_PROJECT_CONFIG,
        updatedAt: new Date().toISOString(),
      };
      await writeConfig(resetCopy);
      res.json(resetCopy);
    } catch (error) {
      console.error('Failed to reset config:', error);
      res.status(500).json({ error: 'Gagal mereset konfigurasi proyek.' });
    }
  });

  app.get('/api/partnerships', requireAdminAuth, async (_req, res) => {
    try {
      const list = await readPartnerships();
      res.json(list);
    } catch (error) {
      console.error('Failed to read partnerships:', error);
      res.status(500).json({ error: 'Gagal membaca daftar pengajuan kemitraan.' });
    }
  });

  app.post('/api/partnerships', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Partial<PartnershipRequest>;
      const organizationName = sanitizeString(body.organizationName, '', 160);
      const contactPerson = sanitizeString(body.contactPerson, '', 120);
      const email = sanitizeString(body.email, '', 120);
      const phone = sanitizeString(body.phone, '', 60);
      const message = sanitizeString(body.message, '', 2000);

      if (!organizationName || !contactPerson || !email || !message) {
        res.status(400).json({
          error: 'Mohon lengkapi nama instansi/perusahaan, nama kontak, email, dan pesan kerja sama.',
        });
        return;
      }

      const validTypes = [
        'Pemerintah Daerah',
        'BUMD',
        'Investor Institusional',
        'Mitra Strategis',
      ] as const;
      const stakeholderType = validTypes.includes(body.stakeholderType as (typeof validTypes)[number])
        ? (body.stakeholderType as PartnershipRequest['stakeholderType'])
        : 'Investor Institusional';

      const entry: PartnershipRequest = {
        id: `PR-${Date.now().toString(36).toUpperCase()}`,
        organizationName,
        stakeholderType,
        contactPerson,
        roleTitle: sanitizeString(body.roleTitle, 'Perwakilan Resmi', 120),
        email,
        phone: phone || '-',
        interestFocus: sanitizeString(body.interestFocus, 'Investasi & Kemitraan SPV', 160),
        message,
        createdAt: new Date().toISOString(),
      };

      const existing = await readPartnerships();
      const updated = [entry, ...existing];
      await writePartnerships(updated);
      const meta = extractClientMeta(req);
      await appendSiteAccessLog({
        eventType: 'PARTNERSHIP_SUBMIT',
        portalView: PORTAL_VIEW_LABELS.portal,
        actorRole: entry.stakeholderType,
        actorLabel: `${entry.contactPerson} — ${entry.organizationName}`,
        ipAddress: meta.ipAddress,
        deviceType: meta.deviceType,
        browserSummary: meta.browserSummary,
        referrer: meta.referrer,
        sessionId: 'partnership-form',
        detail: `Mengirim pengajuan kemitraan (${entry.interestFocus}).`,
      });
      res.status(201).json(entry);
    } catch (error) {
      console.error('Failed to create partnership request:', error);
      res.status(500).json({ error: 'Gagal menyimpan pengajuan kemitraan.' });
    }
  });

  app.delete('/api/partnerships/:id', requireAdminAuth, async (req, res) => {
    try {
      const targetId = req.params.id;
      const existing = await readPartnerships();
      const filtered = existing.filter((item) => item.id !== targetId);
      await writePartnerships(filtered);
      res.json({ deleted: targetId, remaining: filtered.length });
    } catch (error) {
      console.error('Failed to delete partnership request:', error);
      res.status(500).json({ error: 'Gagal menghapus pengajuan kemitraan.' });
    }
  });

  app.get('/api/dividends/history', async (_req, res) => {
    try {
      const list = await readDividendHistory();
      res.json(list);
    } catch (error) {
      console.error('Failed to read dividend history:', error);
      res.status(500).json({ error: 'Gagal memuat riwayat pembagian dividen.' });
    }
  });

  app.post('/api/dividends/history', async (req, res) => {
    try {
      const body = (req.body ?? {}) as Partial<DividendHistoryEntry>;
      const fiscalYear = Math.round(sanitizeFiniteNumber(body.fiscalYear, new Date().getFullYear(), 2020));
      const rupsDate = sanitizeString(body.rupsDate, new Date().toISOString().slice(0, 10), 40);
      const rupsResolutionNumber = sanitizeString(body.rupsResolutionNumber, '', 120);
      const distributableNetProfit = sanitizeFiniteNumber(body.distributableNetProfit, 0, 0);

      if (!rupsResolutionNumber || distributableNetProfit <= 0) {
        res.status(400).json({
          error: 'Mohon lengkapi nomor risalah RUPS dan nilai laba bersih yang tersedia untuk dibagikan (> 0).',
        });
        return;
      }

      const approvalStatus: DividendHistoryEntry['approvalStatus'] =
        body.approvalStatus === 'Disetujui RUPS' ? 'Disetujui RUPS' : 'Draf Usulan RUPS';

      const totalDividend = distributableNetProfit * 0.6;
      const retainedEarnings = distributableNetProfit * 0.4;
      const bumdDividend = totalDividend * 0.08;
      const investorDividend = totalDividend * 0.62;
      const developerDividend = totalDividend * 0.3;

      const entry: DividendHistoryEntry = {
        id: `DIV-${Date.now().toString(36).toUpperCase()}`,
        fiscalYear,
        rupsDate,
        rupsResolutionNumber,
        approvalStatus,
        distributableNetProfit,
        totalDividend,
        retainedEarnings,
        bumdDividend,
        investorDividend,
        developerDividend,
        notes: sanitizeString(body.notes, 'Mengacu pada ketentuan RUPS, anggaran dasar, dan pencadangan laba.', 500),
        createdAt: new Date().toISOString(),
      };

      const existing = await readDividendHistory();
      const updated = [entry, ...existing];
      await writeDividendHistory(updated);
      res.status(201).json(entry);
    } catch (error) {
      console.error('Failed to save dividend history entry:', error);
      res.status(500).json({ error: 'Gagal menyimpan catatan pembagian dividen.' });
    }
  });

  app.delete('/api/dividends/history/:id', async (req, res) => {
    try {
      const targetId = req.params.id;
      const existing = await readDividendHistory();
      const filtered = existing.filter((item) => item.id !== targetId);
      await writeDividendHistory(filtered);
      res.json({ deleted: targetId, remaining: filtered.length });
    } catch (error) {
      console.error('Failed to delete dividend history entry:', error);
      res.status(500).json({ error: 'Gagal menghapus catatan pembagian dividen.' });
    }
  });

  app.get('/api/termsheet', async (_req, res) => {
    try {
      const ts = await readTermSheet();
      res.json(ts);
    } catch (error) {
      console.error('Failed to read term sheet:', error);
      res.status(500).json({ error: 'Gagal memuat dokumen Term Sheet.' });
    }
  });

  app.put('/api/termsheet', async (req, res) => {
    try {
      const current = await readTermSheet();
      const body = (req.body ?? {}) as Partial<TermSheetData>;
      const validStatuses = ['Draft', 'Under Review', 'Agreed', 'Final'] as const;
      const status = validStatuses.includes(body.status as (typeof validStatuses)[number])
        ? (body.status as TermSheetData['status'])
        : current.status;

      const next: TermSheetData = {
        documentNumber: sanitizeString(body.documentNumber, current.documentNumber, 80),
        documentDate: sanitizeString(body.documentDate, current.documentDate, 40),
        status,
        machineDiscountPercent: sanitizeFiniteNumber(
          body.machineDiscountPercent,
          current.machineDiscountPercent,
          0
        ),
        capitalItems: Array.isArray(body.capitalItems)
          ? body.capitalItems.map((c, idx) => ({
              id: sanitizeString(c.id, `cap_${idx}`, 40),
              label: sanitizeString(c.label, 'Komponen Modal', 200),
              scope: sanitizeString(c.scope, '-', 300),
              amount: sanitizeFiniteNumber(c.amount, 0, 0),
              bindingType: 'Non-Binding (Indikatif)',
            }))
          : current.capitalItems,
        tranches: Array.isArray(body.tranches)
          ? body.tranches.map((t, idx) => ({
              id: sanitizeString(t.id, `tr_${idx}`, 40),
              trancheName: sanitizeString(t.trancheName, `Tahap ${idx + 1}`, 180),
              milestoneTrigger: sanitizeString(t.milestoneTrigger, '-', 260),
              allocationPercent: sanitizeFiniteNumber(t.allocationPercent, 0, 0),
              targetTimeline: sanitizeString(t.targetTimeline, '-', 120),
            }))
          : current.tranches,
        stages: Array.isArray(body.stages)
          ? body.stages.map((s, idx) => ({
              step: Math.max(1, Math.round(sanitizeFiniteNumber(s.step, idx + 1, 1))),
              title: sanitizeString(s.title, `Tahap ${idx + 1}`, 180),
              description: sanitizeString(s.description, '-', 300),
              completed: Boolean(s.completed),
            }))
          : current.stages,
        approvals: Array.isArray(body.approvals)
          ? body.approvals.map((a, idx) => {
              const fallback = current.approvals[idx] ?? DEFAULT_TERM_SHEET_DATA.approvals[0];
              const validApprovalStates = [
                'Menunggu Tinjauan',
                'Disetujui Secara Prinsip',
                'Ditandatangani',
              ] as const;
              const approvalStatus = validApprovalStates.includes(
                a.approvalStatus as (typeof validApprovalStates)[number]
              )
                ? a.approvalStatus
                : fallback.approvalStatus;
              return {
                partyId: fallback.partyId,
                partyTitle: fallback.partyTitle,
                sharePercent: fallback.sharePercent,
                approvalStatus,
                signatoryName:
                  typeof a.signatoryName === 'string'
                    ? a.signatoryName.trim().slice(0, 140)
                    : fallback.signatoryName,
                signatoryTitle:
                  typeof a.signatoryTitle === 'string'
                    ? a.signatoryTitle.trim().slice(0, 140)
                    : fallback.signatoryTitle,
                entityName:
                  typeof a.entityName === 'string'
                    ? a.entityName.trim().slice(0, 160)
                    : fallback.entityName,
                signedDate:
                  typeof a.signedDate === 'string'
                    ? a.signedDate.trim().slice(0, 40)
                    : fallback.signedDate,
                remarks:
                  typeof a.remarks === 'string'
                    ? a.remarks.trim().slice(0, 300)
                    : fallback.remarks,
              };
            })
          : current.approvals,
        updatedAt: new Date().toISOString(),
      };

      await writeTermSheet(next);
      res.json(next);
    } catch (error) {
      console.error('Failed to save term sheet:', error);
      res.status(500).json({ error: 'Gagal menyimpan pembaruan Term Sheet.' });
    }
  });

  app.post('/api/termsheet/reset', async (_req, res) => {
    try {
      const resetCopy: TermSheetData = {
        ...DEFAULT_TERM_SHEET_DATA,
        updatedAt: new Date().toISOString(),
      };
      await writeTermSheet(resetCopy);
      res.json(resetCopy);
    } catch (error) {
      console.error('Failed to reset term sheet:', error);
      res.status(500).json({ error: 'Gagal mereset dokumen Term Sheet.' });
    }
  });

  app.get('/api/sha', async (_req, res) => {
    try {
      const sha = await readSha();
      res.json(sha);
    } catch (error) {
      console.error('Failed to read SHA document:', error);
      res.status(500).json({ error: 'Gagal memuat dokumen Shareholders Agreement.' });
    }
  });

  app.put('/api/sha', async (req, res) => {
    try {
      const current = await readSha();
      const body = (req.body ?? {}) as Partial<ShaData>;
      const validStatuses = ['Draft', 'Review', 'Agreed', 'Final'] as const;
      const status = validStatuses.includes(body.status as (typeof validStatuses)[number])
        ? (body.status as ShaData['status'])
        : current.status;

      const validFlags = [
        'Selaras Term Sheet',
        'Perlu Negosiasi',
        'Perlu Pemeriksaan Hukum',
        'Perlu Negosiasi & Pemeriksaan Hukum',
      ] as const;

      const next: ShaData = {
        documentNumber: sanitizeString(body.documentNumber, current.documentNumber, 80),
        documentDate: sanitizeString(body.documentDate, current.documentDate, 40),
        spvName: sanitizeString(body.spvName, current.spvName, 180),
        status,
        parties: Array.isArray(body.parties)
          ? body.parties.map((p, idx) => {
              const fallback = current.parties[idx] ?? DEFAULT_SHA_DATA.parties[0];
              const validPartyStatuses = [
                'Menunggu Tinjauan',
                'Dalam Negosiasi',
                'Disetujui Secara Prinsip',
                'Ditandatangani',
              ] as const;
              const approvalStatus = validPartyStatuses.includes(
                p.approvalStatus as (typeof validPartyStatuses)[number]
              )
                ? p.approvalStatus
                : fallback.approvalStatus;
              return {
                partyId: fallback.partyId,
                partyLabel: fallback.partyLabel,
                sharePercent: fallback.sharePercent,
                entityName:
                  typeof p.entityName === 'string'
                    ? p.entityName.trim().slice(0, 180)
                    : fallback.entityName,
                legalBasisOrRegNumber:
                  typeof p.legalBasisOrRegNumber === 'string'
                    ? p.legalBasisOrRegNumber.trim().slice(0, 180)
                    : fallback.legalBasisOrRegNumber,
                domicileAddress:
                  typeof p.domicileAddress === 'string'
                    ? p.domicileAddress.trim().slice(0, 220)
                    : fallback.domicileAddress,
                signatoryName:
                  typeof p.signatoryName === 'string'
                    ? p.signatoryName.trim().slice(0, 140)
                    : fallback.signatoryName,
                signatoryTitle:
                  typeof p.signatoryTitle === 'string'
                    ? p.signatoryTitle.trim().slice(0, 140)
                    : fallback.signatoryTitle,
                approvalStatus,
                signedDate:
                  typeof p.signedDate === 'string'
                    ? p.signedDate.trim().slice(0, 40)
                    : fallback.signedDate,
                remarks:
                  typeof p.remarks === 'string'
                    ? p.remarks.trim().slice(0, 350)
                    : fallback.remarks,
              };
            })
          : current.parties,
        clauses: Array.isArray(body.clauses)
          ? body.clauses.map((c, idx) => {
              const fallback = current.clauses[idx] ?? DEFAULT_SHA_DATA.clauses[0];
              const reviewFlag = validFlags.includes(c.reviewFlag as (typeof validFlags)[number])
                ? c.reviewFlag
                : fallback.reviewFlag;
              return {
                articleNumber: fallback.articleNumber,
                title: sanitizeString(c.title, fallback.title, 180),
                reviewFlag,
                legalReviewNote: sanitizeString(c.legalReviewNote, fallback.legalReviewNote, 600),
                consistencyRef: sanitizeString(c.consistencyRef, fallback.consistencyRef, 160),
                paragraphs: Array.isArray(c.paragraphs)
                  ? c.paragraphs.map((para) => sanitizeString(para, '-', 1200))
                  : fallback.paragraphs,
              };
            })
          : current.clauses,
        updatedAt: new Date().toISOString(),
      };

      await writeSha(next);
      res.json(next);
    } catch (error) {
      console.error('Failed to save SHA document:', error);
      res.status(500).json({ error: 'Gagal menyimpan rancangan Shareholders Agreement.' });
    }
  });

  app.post('/api/sha/reset', async (_req, res) => {
    try {
      const resetCopy: ShaData = {
        ...DEFAULT_SHA_DATA,
        updatedAt: new Date().toISOString(),
      };
      await writeSha(resetCopy);
      res.json(resetCopy);
    } catch (error) {
      console.error('Failed to reset SHA document:', error);
      res.status(500).json({ error: 'Gagal mereset rancangan Shareholders Agreement.' });
    }
  });

  // ============================================================================
  // CORPORATE LEGAL & DUE DILIGENCE VAULT
  // ============================================================================

  app.get('/api/legal/auth/status', async (req: LegalRequest, res) => {
    try {
      const session = verifyLegalSession(req.headers.authorization);
      const roleConfigStatus = await getLegalRoleConfigStatus();
      res.json({
        authenticated: Boolean(session),
        role: session?.role ?? null,
        actorLabel: session?.actorLabel ?? '',
        roleConfigStatus,
      });
    } catch (error) {
      console.error('Failed to check legal auth status:', error);
      res.status(500).json({ error: 'Gagal memeriksa status akses Ruang Legal.' });
    }
  });

  app.post('/api/legal/auth/setup-admin', async (req, res) => {
    try {
      if (getEnvAdminPin()) {
        res.status(409).json({
          error: 'PIN Admin telah dikonfigurasi di environment server.',
        });
        return;
      }
      const existing = await readStoredAdminAuth();
      if (existing) {
        res.status(409).json({
          error: 'PIN Admin sudah ditetapkan. Silakan masuk sebagai Admin.',
        });
        return;
      }

      const body = (req.body ?? {}) as { pin?: unknown; confirmPin?: unknown };
      const pin = typeof body.pin === 'string' ? body.pin.trim() : '';
      const confirmPin = typeof body.confirmPin === 'string' ? body.confirmPin.trim() : '';

      if (!isValidPinFormat(pin)) {
        res.status(400).json({ error: 'PIN Admin harus berupa 4 hingga 12 digit angka.' });
        return;
      }
      if (pin !== confirmPin) {
        res.status(400).json({ error: 'Konfirmasi PIN Admin tidak cocok.' });
        return;
      }

      await ensureDataDir();
      await fs.writeFile(
        ADMIN_AUTH_FILE,
        JSON.stringify({ pinHash: hashPinScrypt(pin), claimedAt: new Date().toISOString() }, null, 2),
        { encoding: 'utf-8', flag: 'wx' }
      );

      const { token, expiresAt } = signLegalToken('Admin', 'Administrator Sistem');
      await appendLegalAuditLog({
        actorRole: 'Admin',
        actorLabel: 'Administrator Sistem',
        action: 'SETUP_ACCESS',
        documentId: 'SYSTEM',
        documentTitle: 'Data Room Access Setup',
        detail: 'Admin menetapkan PIN akses awal Data Room Legalitas.',
      });
      const meta = extractClientMeta(req);
      await appendSiteAccessLog({
        eventType: 'ADMIN_LOGIN',
        portalView: PORTAL_VIEW_LABELS.legal,
        actorRole: 'Admin',
        actorLabel: 'Administrator Sistem',
        ipAddress: meta.ipAddress,
        deviceType: meta.deviceType,
        browserSummary: meta.browserSummary,
        referrer: meta.referrer,
        sessionId: 'legal-admin-setup',
        detail: 'Admin menetapkan PIN awal dan masuk ke Data Room Legalitas.',
      });

      res.status(201).json({ token, expiresAt, role: 'Admin', actorLabel: 'Administrator Sistem' });
    } catch (error) {
      console.error('Failed to setup legal admin PIN:', error);
      res.status(500).json({ error: 'Gagal menyimpan PIN Admin awal.' });
    }
  });

  app.post('/api/legal/auth/login', async (req, res) => {
    try {
      const clientKey = `legal:${req.ip || req.socket.remoteAddress || 'unknown'}`;
      const now = Date.now();
      const record = failedPinAttempts.get(clientKey);
      if (record && record.resetAt > now && record.count >= 5) {
        res.status(429).json({
          error: 'Terlalu banyak percobaan kode akses salah. Silakan tunggu beberapa menit.',
        });
        return;
      }

      const body = (req.body ?? {}) as { role?: unknown; pin?: unknown; actorLabel?: unknown };
      const role = LEGAL_ROLES.includes(body.role as LegalRole) ? (body.role as LegalRole) : null;
      const pin = typeof body.pin === 'string' ? body.pin.trim() : '';
      const actorLabel = sanitizeString(body.actorLabel, role ?? 'Mitra', 120);

      if (!role || !pin) {
        res.status(400).json({ error: 'Pilih peran dan masukkan kode akses Data Room.' });
        return;
      }

      let isMatch = false;
      const envPin = getLegalEnvPin(role);

      if (role === 'Admin') {
        if (envPin) {
          isMatch = verifyPinConstantTime(pin, envPin);
        } else {
          const storedAdmin = await readStoredAdminAuth();
          if (!storedAdmin) {
            res.status(400).json({ error: 'PIN Admin belum dibuat. Lakukan setup awal terlebih dahulu.' });
            return;
          }
          isMatch = verifyPinScrypt(pin, storedAdmin.pinHash);
        }
      } else if (envPin) {
        isMatch = verifyPinConstantTime(pin, envPin);
      } else {
        const accessMap = await readLegalAccessMap();
        const storedHash = accessMap[role];
        if (!storedHash) {
          res.status(400).json({
            error: `Kode akses untuk peran ${role} belum diterbitkan oleh Admin.`,
          });
          return;
        }
        isMatch = verifyPinScrypt(pin, storedHash);
      }

      if (!isMatch) {
        const nextCount = record && record.resetAt > now ? record.count + 1 : 1;
        failedPinAttempts.set(clientKey, {
          count: nextCount,
          resetAt: record && record.resetAt > now ? record.resetAt : now + 5 * 60 * 1000,
        });
        const meta = extractClientMeta(req);
        await appendSiteAccessLog({
          eventType: 'ROLE_LOGIN_FAILED',
          portalView: PORTAL_VIEW_LABELS.legal,
          actorRole: role,
          actorLabel,
          ipAddress: meta.ipAddress,
          deviceType: meta.deviceType,
          browserSummary: meta.browserSummary,
          referrer: meta.referrer,
          sessionId: 'role-auth',
          detail: `Percobaan masuk peran ${role} gagal karena kode akses salah (ke-${nextCount}).`,
        });
        res.status(401).json({ error: `Kode akses untuk peran ${role} tidak sesuai.` });
        return;
      }

      failedPinAttempts.delete(clientKey);
      const { token, expiresAt } = signLegalToken(role, actorLabel);
      await appendLegalAuditLog({
        actorRole: role,
        actorLabel,
        action: 'LOGIN',
        documentId: 'SYSTEM',
        documentTitle: 'Ruang Legal & Due Diligence',
        detail: `${actorLabel} (${role}) masuk ke Ruang Pemeriksaan Legalitas.`,
      });
      const meta = extractClientMeta(req);
      await appendSiteAccessLog({
        eventType: role === 'Admin' ? 'ADMIN_LOGIN' : 'ROLE_LOGIN',
        portalView: PORTAL_VIEW_LABELS.legal,
        actorRole: role,
        actorLabel,
        ipAddress: meta.ipAddress,
        deviceType: meta.deviceType,
        browserSummary: meta.browserSummary,
        referrer: meta.referrer,
        sessionId: 'role-auth',
        detail: `${actorLabel} (${role}) berhasil masuk ke portal peran stakeholder.`,
      });

      res.json({ token, expiresAt, role, actorLabel });
    } catch (error) {
      console.error('Legal auth login failed:', error);
      res.status(500).json({ error: 'Gagal memverifikasi akses Data Room.' });
    }
  });

  app.post('/api/legal/auth/set-role-pin', requireLegalRoles(['Admin']), async (req: LegalRequest, res) => {
    try {
      const body = (req.body ?? {}) as { targetRole?: unknown; pin?: unknown };
      const targetRole =
        body.targetRole === 'BUMD' || body.targetRole === 'Investor' || body.targetRole === 'Developer'
          ? body.targetRole
          : null;
      const pin = typeof body.pin === 'string' ? body.pin.trim() : '';

      if (!targetRole) {
        res.status(400).json({ error: 'Pilih peran target (BUMD, Investor, atau Developer).' });
        return;
      }
      if (getLegalEnvPin(targetRole)) {
        res.status(409).json({
          error: `Kode akses ${targetRole} dikunci oleh environment server dan tidak dapat diubah dari UI.`,
        });
        return;
      }
      if (!isValidPinFormat(pin)) {
        res.status(400).json({ error: 'Kode akses harus berupa 4 hingga 12 digit angka.' });
        return;
      }

      const accessMap = await readLegalAccessMap();
      accessMap[targetRole] = hashPinScrypt(pin);
      await writeLegalAccessMap(accessMap);

      await appendLegalAuditLog({
        actorRole: req.legalSession!.role,
        actorLabel: req.legalSession!.actorLabel,
        action: 'SETUP_ACCESS',
        documentId: 'ACCESS_CONTROL',
        documentTitle: `Kode Akses Peran ${targetRole}`,
        detail: `Admin menetapkan/memperbarui kode akses Data Room untuk peran ${targetRole}.`,
      });

      res.json({ ok: true, targetRole, roleConfigStatus: await getLegalRoleConfigStatus() });
    } catch (error) {
      console.error('Failed to set role pin:', error);
      res.status(500).json({ error: 'Gagal menyimpan kode akses peran.' });
    }
  });

  app.post('/api/legal/auth/logout', async (req: LegalRequest, res) => {
    const session = verifyLegalSession(req.headers.authorization);
    if (session) {
      revokedTokenIds.add(session.jti);
      await appendLegalAuditLog({
        actorRole: session.role,
        actorLabel: session.actorLabel,
        action: 'LOGOUT',
        documentId: 'SYSTEM',
        documentTitle: 'Ruang Legal & Due Diligence',
        detail: `${session.actorLabel} (${session.role}) mengunci sesi Data Room.`,
      });
    }
    res.json({ ok: true });
  });

  app.get('/api/legal/documents', requireLegalAuth, async (req: LegalRequest, res) => {
    try {
      const session = req.legalSession!;
      const docs = await readLegalDocuments();
      const visible = docs
        .filter((d) => session.role === 'Admin' || d.allowedViewRoles.includes(session.role))
        .map((d) => ({
          ...d,
          status: computeEffectiveLegalStatus(d),
          storedFileName: '',
        }));
      res.json(visible);
    } catch (error) {
      console.error('Failed to load legal documents:', error);
      res.status(500).json({ error: 'Gagal memuat daftar dokumen legalitas.' });
    }
  });

  app.post(
    '/api/legal/documents/:id/upload',
    requireLegalRoles(['Admin', 'Developer']),
    async (req: LegalRequest, res) => {
      try {
        const session = req.legalSession!;
        const targetId = req.params.id;
        const docs = await readLegalDocuments();
        const idx = docs.findIndex((d) => d.id === targetId);
        if (idx === -1) {
          res.status(404).json({ error: 'Kategori dokumen legalitas tidak ditemukan.' });
          return;
        }

        const body = (req.body ?? {}) as {
          fileName?: unknown;
          base64Data?: unknown;
          documentNumber?: unknown;
          issuingAuthority?: unknown;
          issueDate?: unknown;
          expiryDate?: unknown;
          status?: unknown;
          legalReviewNote?: unknown;
        };

        const rawName = typeof body.fileName === 'string' ? body.fileName.trim() : '';
        const ext = path.extname(rawName).toLowerCase();
        if (!['.pdf', '.png', '.jpg', '.jpeg', '.docx'].includes(ext)) {
          res.status(400).json({
            error: 'Format file tidak didukung. Unggah PDF, PNG, JPG, atau DOCX asli.',
          });
          return;
        }

        const b64Raw = typeof body.base64Data === 'string' ? body.base64Data : '';
        const b64Clean = b64Raw.includes(',') ? b64Raw.split(',')[1] : b64Raw;
        if (!b64Clean) {
          res.status(400).json({ error: 'Isi file tidak valid atau kosong.' });
          return;
        }

        const fileBuffer = Buffer.from(b64Clean, 'base64');
        if (fileBuffer.length === 0 || fileBuffer.length > 15 * 1024 * 1024) {
          res.status(400).json({ error: 'Ukuran file harus antara 1 byte hingga 15 MB.' });
          return;
        }

        const detectedMime = detectAllowedFileMagic(fileBuffer, ext);
        if (!detectedMime) {
          res.status(400).json({
            error: 'File ditolak karena isi biner tidak sesuai dengan ekstensi PDF/Gambar/DOCX asli.',
          });
          return;
        }

        const safeStoredName = `${targetId}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
        const destPath = resolveVaultPath(safeStoredName);
        if (!destPath) {
          res.status(400).json({ error: 'Nama penyimpanan file tidak valid.' });
          return;
        }

        await fs.mkdir(LEGAL_VAULT_DIR, { recursive: true });
        await fs.writeFile(destPath, fileBuffer);

        const prevDoc = docs[idx];
        if (prevDoc.storedFileName) {
          const oldPath = resolveVaultPath(prevDoc.storedFileName);
          if (oldPath) {
            await fs.unlink(oldPath).catch(() => {});
          }
        }

        const safeOriginalName = path.basename(rawName).replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 140);
        const validUploadStatuses: LegalDocStatus[] = ['Draft', 'Terverifikasi', 'Kedaluwarsa'];
        const requestedStatus = validUploadStatuses.includes(body.status as LegalDocStatus)
          ? (body.status as LegalDocStatus)
          : 'Draft';

        const updatedDoc: LegalDocumentCategory = {
          ...prevDoc,
          documentNumber:
            typeof body.documentNumber === 'string'
              ? body.documentNumber.trim().slice(0, 140)
              : prevDoc.documentNumber,
          issuingAuthority:
            typeof body.issuingAuthority === 'string'
              ? body.issuingAuthority.trim().slice(0, 160)
              : prevDoc.issuingAuthority,
          issueDate:
            typeof body.issueDate === 'string' ? body.issueDate.trim().slice(0, 20) : prevDoc.issueDate,
          expiryDate:
            typeof body.expiryDate === 'string' ? body.expiryDate.trim().slice(0, 20) : prevDoc.expiryDate,
          legalReviewNote:
            typeof body.legalReviewNote === 'string' && body.legalReviewNote.trim()
              ? body.legalReviewNote.trim().slice(0, 600)
              : prevDoc.legalReviewNote,
          status: requestedStatus,
          fileName: safeOriginalName,
          storedFileName: safeStoredName,
          mimeType: detectedMime,
          fileSizeBytes: fileBuffer.length,
          uploadedAt: new Date().toISOString(),
          uploadedByRole: `${session.actorLabel} (${session.role})`,
          verifiedBy:
            requestedStatus === 'Terverifikasi'
              ? `${session.actorLabel} (${session.role})`
              : prevDoc.verifiedBy,
          verifiedAt: requestedStatus === 'Terverifikasi' ? new Date().toISOString() : prevDoc.verifiedAt,
        };
        updatedDoc.status = computeEffectiveLegalStatus(updatedDoc);

        docs[idx] = updatedDoc;
        await writeLegalDocuments(docs);

        await appendLegalAuditLog({
          actorRole: session.role,
          actorLabel: session.actorLabel,
          action: 'UPLOAD',
          documentId: updatedDoc.id,
          documentTitle: updatedDoc.categoryTitle,
          detail: `Mengunggah dokumen asli "${safeOriginalName}" (${Math.round(fileBuffer.length / 1024)} KB) · Status: ${updatedDoc.status}.`,
        });

        res.json({ ...updatedDoc, storedFileName: '' });
      } catch (error) {
        console.error('Legal document upload failed:', error);
        res.status(500).json({ error: 'Gagal mengunggah dokumen ke brankas legal.' });
      }
    }
  );

  app.patch('/api/legal/documents/:id', requireLegalAuth, async (req: LegalRequest, res) => {
    try {
      const session = req.legalSession!;
      const targetId = req.params.id;
      const docs = await readLegalDocuments();
      const idx = docs.findIndex((d) => d.id === targetId);
      if (idx === -1) {
        res.status(404).json({ error: 'Kategori dokumen tidak ditemukan.' });
        return;
      }

      const currentDoc = docs[idx];
      if (session.role !== 'Admin' && !currentDoc.allowedViewRoles.includes(session.role)) {
        res.status(403).json({ error: 'Anda tidak memiliki hak akses pada kategori dokumen ini.' });
        return;
      }

      const body = (req.body ?? {}) as Partial<LegalDocumentCategory>;
      let updatedDoc: LegalDocumentCategory = { ...currentDoc };

      if (session.role === 'Admin' || session.role === 'Developer') {
        const validStatuses: LegalDocStatus[] = [
          'Belum Diunggah',
          'Draft',
          'Terverifikasi',
          'Kedaluwarsa',
        ];
        const nextStatus = validStatuses.includes(body.status as LegalDocStatus)
          ? (body.status as LegalDocStatus)
          : currentDoc.status;

        if (!currentDoc.storedFileName && nextStatus === 'Terverifikasi') {
          res.status(400).json({
            error: 'Status Terverifikasi hanya dapat diberikan setelah dokumen asli diunggah.',
          });
          return;
        }

        updatedDoc = {
          ...currentDoc,
          documentNumber:
            typeof body.documentNumber === 'string'
              ? body.documentNumber.trim().slice(0, 140)
              : currentDoc.documentNumber,
          issuingAuthority:
            typeof body.issuingAuthority === 'string'
              ? body.issuingAuthority.trim().slice(0, 160)
              : currentDoc.issuingAuthority,
          issueDate:
            typeof body.issueDate === 'string'
              ? body.issueDate.trim().slice(0, 20)
              : currentDoc.issueDate,
          expiryDate:
            typeof body.expiryDate === 'string'
              ? body.expiryDate.trim().slice(0, 20)
              : currentDoc.expiryDate,
          legalReviewNote:
            typeof body.legalReviewNote === 'string'
              ? body.legalReviewNote.trim().slice(0, 600)
              : currentDoc.legalReviewNote,
          status: currentDoc.storedFileName ? nextStatus : 'Belum Diunggah',
          verifiedBy:
            nextStatus === 'Terverifikasi'
              ? `${session.actorLabel} (${session.role})`
              : currentDoc.verifiedBy,
          verifiedAt:
            nextStatus === 'Terverifikasi' ? new Date().toISOString() : currentDoc.verifiedAt,
        };

        if (session.role === 'Admin') {
          if (
            body.confidentiality === 'Terbatas (Due Diligence)' ||
            body.confidentiality === 'Sangat Rahasia (Watermarked)'
          ) {
            updatedDoc.confidentiality = body.confidentiality;
          }
          if (Array.isArray(body.allowedViewRoles)) {
            const cleaned = body.allowedViewRoles.filter((r): r is LegalRole =>
              LEGAL_ROLES.includes(r)
            );
            updatedDoc.allowedViewRoles = Array.from(new Set<LegalRole>(['Admin', ...cleaned]));
          }
          if (Array.isArray(body.allowedDownloadRoles)) {
            const cleaned = body.allowedDownloadRoles.filter((r): r is LegalRole =>
              LEGAL_ROLES.includes(r)
            );
            updatedDoc.allowedDownloadRoles = Array.from(new Set<LegalRole>(['Admin', ...cleaned]));
          }
        }
      } else {
        updatedDoc = {
          ...currentDoc,
          legalReviewNote:
            typeof body.legalReviewNote === 'string'
              ? body.legalReviewNote.trim().slice(0, 600)
              : currentDoc.legalReviewNote,
        };
      }

      updatedDoc.status = computeEffectiveLegalStatus(updatedDoc);
      docs[idx] = updatedDoc;
      await writeLegalDocuments(docs);

      await appendLegalAuditLog({
        actorRole: session.role,
        actorLabel: session.actorLabel,
        action: 'UPDATE_METADATA',
        documentId: updatedDoc.id,
        documentTitle: updatedDoc.categoryTitle,
        detail: `Memperbarui metadata/catatan pemeriksaan legal (Status: ${updatedDoc.status}).`,
      });

      res.json({ ...updatedDoc, storedFileName: '' });
    } catch (error) {
      console.error('Failed to update legal document metadata:', error);
      res.status(500).json({ error: 'Gagal memperbarui catatan/metadata dokumen.' });
    }
  });

  app.delete(
    '/api/legal/documents/:id/file',
    requireLegalRoles(['Admin']),
    async (req: LegalRequest, res) => {
      try {
        const session = req.legalSession!;
        const targetId = req.params.id;
        const docs = await readLegalDocuments();
        const idx = docs.findIndex((d) => d.id === targetId);
        if (idx === -1) {
          res.status(404).json({ error: 'Kategori dokumen tidak ditemukan.' });
          return;
        }

        const currentDoc = docs[idx];
        if (currentDoc.storedFileName) {
          const targetPath = resolveVaultPath(currentDoc.storedFileName);
          if (targetPath) {
            await fs.unlink(targetPath).catch(() => {});
          }
        }

        const cleared: LegalDocumentCategory = {
          ...currentDoc,
          status: 'Belum Diunggah',
          documentNumber: '',
          issuingAuthority: '',
          issueDate: '',
          expiryDate: '',
          fileName: '',
          storedFileName: '',
          mimeType: '',
          fileSizeBytes: 0,
          uploadedAt: '',
          uploadedByRole: '',
          verifiedBy: '',
          verifiedAt: '',
        };

        docs[idx] = cleared;
        await writeLegalDocuments(docs);

        await appendLegalAuditLog({
          actorRole: session.role,
          actorLabel: session.actorLabel,
          action: 'DELETE_FILE',
          documentId: cleared.id,
          documentTitle: cleared.categoryTitle,
          detail: `Admin menghapus file "${currentDoc.fileName || '-'}" dan mereset kategori ke Belum Diunggah.`,
        });

        res.json({ ...cleared, storedFileName: '' });
      } catch (error) {
        console.error('Failed to delete legal file:', error);
        res.status(500).json({ error: 'Gagal menghapus file dokumen legal.' });
      }
    }
  );

  app.get('/api/legal/documents/:id/file', requireLegalAuth, async (req: LegalRequest, res) => {
    try {
      const session = req.legalSession!;
      const mode = req.query.mode === 'download' ? 'download' : 'preview';
      const docs = await readLegalDocuments();
      const doc = docs.find((d) => d.id === req.params.id);
      if (!doc) {
        res.status(404).json({ error: 'Kategori dokumen tidak ditemukan.' });
        return;
      }

      const canView = session.role === 'Admin' || doc.allowedViewRoles.includes(session.role);
      const canDownload =
        session.role === 'Admin' || doc.allowedDownloadRoles.includes(session.role);

      if (mode === 'preview' && !canView) {
        res.status(403).json({ error: `Peran ${session.role} tidak diizinkan melihat dokumen ini.` });
        return;
      }
      if (mode === 'download' && !canDownload) {
        res.status(403).json({
          error: `Peran ${session.role} hanya memiliki hak pratinjau (download dibatasi).`,
        });
        return;
      }

      if (!doc.storedFileName) {
        res.status(404).json({ error: 'Belum ada dokumen asli yang diunggah pada kategori ini.' });
        return;
      }

      const filePath = resolveVaultPath(doc.storedFileName);
      if (!filePath) {
        res.status(400).json({ error: 'Lokasi file tidak valid.' });
        return;
      }

      const rawBytes = await fs.readFile(filePath);
      let outBytes: Uint8Array = rawBytes;

      if (doc.mimeType === 'application/pdf') {
        const stamp = `RAHASIA · ${session.role.toUpperCase()} (${session.actorLabel}) · ${new Date().toISOString().slice(0, 10)}`;
        try {
          outBytes = await applyPdfWatermark(rawBytes, stamp);
        } catch {
          outBytes = rawBytes;
        }
      }

      await appendLegalAuditLog({
        actorRole: session.role,
        actorLabel: session.actorLabel,
        action: mode === 'download' ? 'DOWNLOAD' : 'PREVIEW',
        documentId: doc.id,
        documentTitle: doc.categoryTitle,
        detail: `${mode === 'download' ? 'Mengunduh (berwatermark)' : 'Mempratinjau'} file "${doc.fileName}".`,
      });

      res.setHeader('Content-Type', doc.mimeType || 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader(
        'Content-Disposition',
        `${mode === 'download' ? 'attachment' : 'inline'}; filename="${doc.fileName.replace(/"/g, '')}"`
      );
      res.send(Buffer.from(outBytes));
    } catch (error) {
      console.error('Failed to stream legal file:', error);
      res.status(500).json({ error: 'Gagal memuat dokumen dari brankas legal.' });
    }
  });

  app.get('/api/legal/audit-log', requireLegalAuth, async (req: LegalRequest, res) => {
    try {
      const session = req.legalSession!;
      const logs = await readLegalAuditLog();
      if (session.role === 'Admin' || session.role === 'Developer') {
        res.json(logs);
      } else {
        res.json(logs.filter((l) => l.actorRole === session.role));
      }
    } catch (error) {
      console.error('Failed to read legal audit log:', error);
      res.status(500).json({ error: 'Gagal memuat audit log aktivitas legal.' });
    }
  });

  app.post('/api/legal/audit-report-export', requireLegalAuth, async (req: LegalRequest, res) => {
    try {
      const session = req.legalSession!;
      await appendLegalAuditLog({
        actorRole: session.role,
        actorLabel: session.actorLabel,
        action: 'EXPORT_DD_REPORT',
        documentId: 'DD_REPORT',
        documentTitle: 'Laporan Legal Due Diligence PDF',
        detail: `${session.actorLabel} (${session.role}) membuat & mengunduh Laporan Legal Due Diligence PDF.`,
      });
      res.json({ ok: true });
    } catch (error) {
      console.error('Failed to log DD report export:', error);
      res.status(500).json({ error: 'Gagal mencatat ekspor laporan due diligence.' });
    }
  });

  // Public write-only website visit & menu navigation telemetry (rate-limited; returns no logs)
  app.post('/api/site-access/track', async (req, res) => {
    try {
      const meta = extractClientMeta(req, (req.body as { referrer?: unknown } | undefined)?.referrer);
      const now = Date.now();
      const rateRec = siteAccessTrackLimiter.get(meta.ipAddress);
      if (rateRec && rateRec.resetAt > now && rateRec.count >= 60) {
        res.status(202).json({ ok: true });
        return;
      }
      siteAccessTrackLimiter.set(meta.ipAddress, {
        count: rateRec && rateRec.resetAt > now ? rateRec.count + 1 : 1,
        resetAt: rateRec && rateRec.resetAt > now ? rateRec.resetAt : now + 60 * 1000,
      });

      const body = (req.body ?? {}) as {
        eventType?: unknown;
        portalView?: unknown;
        sessionId?: unknown;
        screenWidth?: unknown;
      };

      const eventType: WebsiteAccessEventType =
        body.eventType === 'VIEW_CHANGE' ? 'VIEW_CHANGE' : 'SITE_VISIT';
      const portalViewLabel = formatPortalViewLabel(body.portalView);
      const sessionId = sanitizeString(body.sessionId, 'guest', 64);

      const adminAuth = verifyAdminToken(req.headers.authorization);
      const legalAuth = adminAuth ? null : verifyLegalSession(req.headers.authorization);

      const actorRole = adminAuth
        ? 'Admin'
        : legalAuth
          ? legalAuth.role
          : 'Pengunjung';
      const actorLabel = adminAuth
        ? 'Administrator Utama'
        : legalAuth
          ? legalAuth.actorLabel
          : 'Tamu Portal';

      const widthNote =
        typeof body.screenWidth === 'number' && Number.isFinite(body.screenWidth)
          ? ` (layar ${Math.round(body.screenWidth)}px)`
          : '';

      await appendSiteAccessLog({
        eventType,
        portalView: portalViewLabel,
        actorRole,
        actorLabel,
        ipAddress: meta.ipAddress,
        deviceType: meta.deviceType,
        browserSummary: meta.browserSummary,
        referrer: meta.referrer,
        sessionId,
        detail:
          eventType === 'SITE_VISIT'
            ? `Membuka website pada menu ${portalViewLabel}${widthNote}.`
            : `Berpindah ke menu ${portalViewLabel}.`,
      });

      res.status(201).json({ ok: true });
    } catch (error) {
      console.error('Failed to track site access:', error);
      res.status(500).json({ error: 'Gagal mencatat aktivitas akses.' });
    }
  });

  // Strictly Admin-only website access log endpoints
  app.get('/api/site-access/logs', requireAdminAuth, async (_req, res) => {
    try {
      const logs = await readSiteAccessLog();
      res.json(logs);
    } catch (error) {
      console.error('Failed to read site access logs:', error);
      res.status(500).json({ error: 'Gagal memuat log aktivitas masuk website.' });
    }
  });

  app.delete('/api/site-access/logs', requireAdminAuth, async (req, res) => {
    try {
      const meta = extractClientMeta(req);
      const clearEntry: WebsiteAccessLogEntry = {
        id: `ACC-${Date.now().toString(36).toUpperCase()}-CLEAR`,
        timestamp: new Date().toISOString(),
        eventType: 'ADMIN_LOGIN',
        portalView: PORTAL_VIEW_LABELS.admin,
        actorRole: 'Admin',
        actorLabel: 'Administrator Utama',
        ipAddress: meta.ipAddress,
        deviceType: meta.deviceType,
        browserSummary: meta.browserSummary,
        referrer: meta.referrer,
        sessionId: 'admin-maintenance',
        detail: 'Admin membersihkan riwayat log aktivitas masuk website.',
      };
      await ensureDataDir();
      await fs.writeFile(SITE_ACCESS_LOG_FILE, JSON.stringify([clearEntry], null, 2), 'utf-8');
      res.json([clearEntry]);
    } catch (error) {
      console.error('Failed to clear site access logs:', error);
      res.status(500).json({ error: 'Gagal membersihkan log aktivitas website.' });
    }
  });

  registerMilestoneRoutes(app, {
    dataDir: DATA_DIR,
    ensureDataDir,
    verifyLegalSession,
    requireLegalAuth,
    requireLegalRoles,
    detectAllowedFileMagic,
    applyPdfWatermark,
    sanitizeFiniteNumber,
    sanitizeString,
  });

  return app;
}
