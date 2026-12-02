import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';

interface StoredAuthRecord {
  salt: string;
  hash: string;
  claimedAt: string;
}

const VALID_MODEL_TYPES = new Set([
  'default',
  'classroom-1f',
  'classroom-2f',
  'classroom-3f',
  'auditorium',
  'dome',
  'pool',
  'pavilion',
  'petanque',
  'pin',
]);

interface SanitizedLocation {
  id: string;
  name: string;
  shortName: string;
  category: 'academic' | 'activity' | 'facility';
  zoneLabel: string;
  description: string;
  position: [number, number, number];
  labelY: number;
  cameraPos: [number, number, number];
  lookAt: [number, number, number];
  accentColor: string;
  modelType?: string;
  rotationY?: number;
  isCustom?: boolean;
}

interface StoredMapPayload {
  schoolTitle: string;
  locations: SanitizedLocation[];
  updatedAt: string;
}

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral in-memory fallback for signing session tokens when SESSION_SECRET env var is unset
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days persistent admin session until explicit logout
const ADMIN_COOKIE_NAME = 'nongkhwai_admin_session';

const DATA_DIR = path.resolve(process.cwd(), 'data');

function safeDataPath(filename: string): string {
  const resolved = path.resolve(DATA_DIR, filename);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid data path');
  }
  return resolved;
}

const ADMIN_AUTH_FILE = safeDataPath('admin-auth.json');
const MAP_DATA_FILE = safeDataPath('school-map.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function getEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function hasEnvPasscode(): boolean {
  return getEnvPasscode().length > 0;
}

function readClaimedAuth(): StoredAuthRecord | null {
  try {
    if (!fs.existsSync(ADMIN_AUTH_FILE)) return null;
    const raw = fs.readFileSync(ADMIN_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAuthRecord>;
    if (
      typeof parsed.salt === 'string' &&
      parsed.salt.length >= 16 &&
      typeof parsed.hash === 'string' &&
      parsed.hash.length === 128
    ) {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        claimedAt: typeof parsed.claimedAt === 'string' ? parsed.claimedAt : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

function isAdminConfigured(): boolean {
  return hasEnvPasscode() || readClaimedAuth() !== null;
}

function verifyPassword(candidate: string): boolean {
  const trimmed = candidate.trim();
  if (!trimmed) return false;

  const envCode = getEnvPasscode();
  if (envCode.length > 0) {
    // Compare fixed-length SHA-256 digests with timingSafeEqual to avoid length leaks
    const a = crypto.createHash('sha256').update(trimmed).digest();
    const b = crypto.createHash('sha256').update(envCode).digest();
    return crypto.timingSafeEqual(a, b);
  }

  const claimed = readClaimedAuth();
  if (!claimed) return false;

  const derived = crypto.scryptSync(trimmed, claimed.salt, 64);
  const stored = Buffer.from(claimed.hash, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

function signAdminToken(): { token: string; expiresAt: number } {
  const now = Date.now();
  const expiresAt = now + TOKEN_TTL_MS;
  const payloadObj = { role: 'admin', iat: now, exp: expiresAt, jti: crypto.randomBytes(12).toString('hex') };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
  return { token: `${payloadB64}.${sig}`, expiresAt };
}

function parseCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(eqIdx + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

function setAdminSessionCookie(res: Response, token: string): void {
  const maxAgeSec = Math.floor(TOKEN_TTL_MS / 1000);
  res.append(
    'Set-Cookie',
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function clearAdminSessionCookie(res: Response): void {
  res.append(
    'Set-Cookie',
    `${ADMIN_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

function extractAdminAuth(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer.length > 0) {
      return { token: bearer, viaCookie: false };
    }
  }
  const cookieToken = parseCookie(req.headers.cookie, ADMIN_COOKIE_NAME);
  if (cookieToken && cookieToken.length > 0) {
    return { token: cookieToken, viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function verifyAdminTokenValue(token: string | null): boolean {
  if (!token) return false;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return false;

  const payloadB64 = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payloadB64 || !sig) return false;

  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payloadB64).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function verifySameOriginForCookieMutation(req: Request): boolean {
  const originHeader = req.headers.origin;
  const forwardedHost = Array.isArray(req.headers['x-forwarded-host'])
    ? req.headers['x-forwarded-host'][0]
    : req.headers['x-forwarded-host'];
  const expectedHost = (forwardedHost || req.headers.host || '').split(',')[0].trim().toLowerCase();

  if (typeof originHeader === 'string' && originHeader.length > 0) {
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      if (!expectedHost || originHost !== expectedHost) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  return req.headers['x-requested-with'] === 'XMLHttpRequest';
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const { token, viaCookie } = extractAdminAuth(req);
  if (!verifyAdminTokenValue(token)) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบแอดมินก่อนแก้ไขข้อมูล' });
    return;
  }
  if (viaCookie && !verifySameOriginForCookieMutation(req)) {
    res.status(403).json({ error: 'คำขอไม่ได้มาจากแหล่งที่อนุญาต' });
    return;
  }
  next();
}

// Simple in-memory sliding-window rate limiter for auth endpoints
const authAttempts = new Map<string, number[]>();
const RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_AUTH_ATTEMPTS = 12;

function checkAuthRateLimit(req: Request, res: Response): boolean {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const recent = (authAttempts.get(key) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= MAX_AUTH_ATTEMPTS) {
    res.status(429).json({ error: 'ลองใส่รหัสผิดหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่' });
    return false;
  }
  recent.push(now);
  authAttempts.set(key, recent);
  return true;
}

function clearAuthRateLimit(req: Request): void {
  const key = req.ip || 'unknown';
  authAttempts.delete(key);
}

function isValidVec3(v: unknown): v is [number, number, number] {
  return (
    Array.isArray(v) &&
    v.length === 3 &&
    v.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= 500)
  );
}

function sanitizeMapPayload(body: unknown): StoredMapPayload | null {
  if (!body || typeof body !== 'object') return null;
  const obj = body as { schoolTitle?: unknown; locations?: unknown };
  if (typeof obj.schoolTitle !== 'string') return null;
  const schoolTitle = obj.schoolTitle.trim().slice(0, 120);
  if (!schoolTitle) return null;

  if (!Array.isArray(obj.locations) || obj.locations.length === 0 || obj.locations.length > 200) {
    return null;
  }

  const sanitized: SanitizedLocation[] = [];
  const seenIds = new Set<string>();

  for (const item of obj.locations) {
    if (!item || typeof item !== 'object') return null;
    const loc = item as Partial<SanitizedLocation>;
    if (
      typeof loc.id !== 'string' ||
      loc.id.trim().length === 0 ||
      loc.id.length > 80 ||
      seenIds.has(loc.id) ||
      typeof loc.name !== 'string' ||
      typeof loc.shortName !== 'string' ||
      (loc.category !== 'academic' && loc.category !== 'activity' && loc.category !== 'facility') ||
      typeof loc.zoneLabel !== 'string' ||
      typeof loc.description !== 'string' ||
      !isValidVec3(loc.position) ||
      typeof loc.labelY !== 'number' ||
      !Number.isFinite(loc.labelY) ||
      loc.labelY < 0 ||
      loc.labelY > 50 ||
      !isValidVec3(loc.cameraPos) ||
      !isValidVec3(loc.lookAt) ||
      typeof loc.accentColor !== 'string' ||
      !/^#[0-9A-Fa-f]{6}$/.test(loc.accentColor)
    ) {
      return null;
    }

    const modelType =
      typeof loc.modelType === 'string' && VALID_MODEL_TYPES.has(loc.modelType)
        ? loc.modelType
        : undefined;
    const rotationY =
      typeof loc.rotationY === 'number' &&
      Number.isFinite(loc.rotationY) &&
      Math.abs(loc.rotationY) <= Math.PI * 4
        ? loc.rotationY
        : undefined;

    seenIds.add(loc.id);
    sanitized.push({
      id: loc.id.trim(),
      name: loc.name.trim().slice(0, 140) || 'สถานที่',
      shortName: loc.shortName.trim().slice(0, 80) || 'จุดสำคัญ',
      category: loc.category,
      zoneLabel: loc.zoneLabel.trim().slice(0, 100),
      description: loc.description.trim().slice(0, 800),
      position: [loc.position[0], loc.position[1], loc.position[2]],
      labelY: loc.labelY,
      cameraPos: [loc.cameraPos[0], loc.cameraPos[1], loc.cameraPos[2]],
      lookAt: [loc.lookAt[0], loc.lookAt[1], loc.lookAt[2]],
      accentColor: loc.accentColor.toUpperCase(),
      ...(modelType ? { modelType } : {}),
      ...(rotationY !== undefined ? { rotationY } : {}),
      isCustom: Boolean(loc.isCustom),
    });
  }

  return {
    schoolTitle,
    locations: sanitized,
    updatedAt: new Date().toISOString(),
  };
}

function readSavedMap(): StoredMapPayload | null {
  try {
    if (!fs.existsSync(MAP_DATA_FILE)) return null;
    const raw = fs.readFileSync(MAP_DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    return sanitizeMapPayload(parsed);
  } catch {
    return null;
  }
}

function writeAtomicJson(targetPath: string, data: unknown): void {
  ensureDataDir();
  const tmpPath = `${targetPath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, targetPath);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  // --- ADMIN AUTH ROUTES ---
  app.get('/api/admin/status', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const { token } = extractAdminAuth(req);
    res.json({
      configured: isAdminConfigured(),
      usesEnvSecret: hasEnvPasscode(),
      authenticated: verifyAdminTokenValue(token),
    });
  });

  // One-time first-run setup when ADMIN_PASSCODE env is unset and no hash exists yet
  app.post('/api/admin/claim', (req: Request, res: Response) => {
    if (!checkAuthRateLimit(req, res)) return;

    if (isAdminConfigured()) {
      res.status(403).json({ error: 'ระบบตั้งรหัสแอดมินไว้แล้ว กรุณาเข้าสู่ระบบด้วยรหัสผ่าน' });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    if (password.length < 4 || password.length > 128) {
      res.status(400).json({ error: 'กรุณาตั้งรหัสผ่านอย่างน้อย 4 ตัวอักษร' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, 64).toString('hex');
    const record: StoredAuthRecord = {
      salt,
      hash,
      claimedAt: new Date().toISOString(),
    };

    try {
      ensureDataDir();
      // Atomic exclusive create prevents concurrent claim race
      fs.writeFileSync(ADMIN_AUTH_FILE, JSON.stringify(record, null, 2), {
        encoding: 'utf8',
        flag: 'wx',
        mode: 0o600,
      });
    } catch {
      res.status(403).json({ error: 'ระบบตั้งรหัสแอดมินไว้แล้ว กรุณาเข้าสู่ระบบด้วยรหัสผ่าน' });
      return;
    }

    clearAuthRateLimit(req);
    const { token, expiresAt } = signAdminToken();
    setAdminSessionCookie(res, token);
    res.json({ token, expiresAt, usesEnvSecret: false });
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    if (!checkAuthRateLimit(req, res)) return;

    if (!isAdminConfigured()) {
      res.status(409).json({ error: 'ยังไม่ได้ตั้งรหัสผ่านแอดมิน', needsSetup: true });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!verifyPassword(password)) {
      res.status(401).json({ error: 'รหัสผ่านไม่ถูกต้อง' });
      return;
    }

    clearAuthRateLimit(req);
    const { token, expiresAt } = signAdminToken();
    setAdminSessionCookie(res, token);
    res.json({ token, expiresAt, usesEnvSecret: hasEnvPasscode() });
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const { viaCookie } = extractAdminAuth(req);
    if (viaCookie && !verifySameOriginForCookieMutation(req)) {
      res.status(403).json({ error: 'คำขอไม่ได้มาจากแหล่งที่อนุญาต' });
      return;
    }
    clearAdminSessionCookie(res);
    res.json({ ok: true });
  });

  app.post('/api/admin/change-password', requireAdmin, (req: Request, res: Response) => {
    if (hasEnvPasscode()) {
      res.status(400).json({
        error: 'รหัสผ่านถูกกำหนดผ่าน Settings -> Secrets (ADMIN_PASSCODE) จึงเปลี่ยนจากหน้าเว็บไม่ได้',
      });
      return;
    }

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';

    if (!verifyPassword(currentPassword)) {
      res.status(401).json({ error: 'รหัสผ่านเดิมไม่ถูกต้อง' });
      return;
    }
    if (newPassword.length < 4 || newPassword.length > 128) {
      res.status(400).json({ error: 'รหัสผ่านใหม่ต้องมีอย่างน้อย 4 ตัวอักษร' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(newPassword, salt, 64).toString('hex');
    writeAtomicJson(ADMIN_AUTH_FILE, {
      salt,
      hash,
      claimedAt: new Date().toISOString(),
    });
    res.json({ ok: true });
  });

  // --- MAP DATA ROUTES ---
  app.get('/api/map', (_req: Request, res: Response) => {
    const saved = readSavedMap();
    if (!saved) {
      res.json({ schoolTitle: null, locations: null });
      return;
    }
    res.json({ schoolTitle: saved.schoolTitle, locations: saved.locations });
  });

  app.put('/api/map', requireAdmin, (req: Request, res: Response) => {
    const payload = sanitizeMapPayload(req.body);
    if (!payload) {
      res.status(400).json({ error: 'ข้อมูลแผนที่ไม่ถูกต้อง' });
      return;
    }
    writeAtomicJson(MAP_DATA_FILE, payload);
    res.json({ ok: true, updatedAt: payload.updatedAt });
  });

  app.post('/api/map/reset', requireAdmin, (_req: Request, res: Response) => {
    try {
      if (fs.existsSync(MAP_DATA_FILE)) {
        fs.unlinkSync(MAP_DATA_FILE);
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'ไม่สามารถคืนค่าเริ่มต้นได้' });
    }
  });

  // --- VITE / STATIC SPA SERVING ---
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
