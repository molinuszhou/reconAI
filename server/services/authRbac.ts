import crypto from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { eq } from "drizzle-orm";
import type { NextFunction, Request, Response } from "express";
import { getDb } from "../db";
import { organizations, users, type User } from "../../drizzle/schema";

export type EngineeringRole = "admin" | "rge" | "inspector" | "pilot" | "viewer";

export const RECON_SESSION_COOKIE = "reconai_local_session";

export const ROLE_PERMISSIONS: Record<
  EngineeringRole,
  {
    labelZh: string;
    labelEn: string;
    canView: boolean;
    canFlyAndUpload: boolean;
    canReviewFindings: boolean;
    canSignOffRge: boolean;
    canManageOrg: boolean;
  }
> = {
  admin: {
    labelZh: "系统管理员",
    labelEn: "System Admin",
    canView: true,
    canFlyAndUpload: true,
    canReviewFindings: true,
    canSignOffRge: true,
    canManageOrg: true,
  },
  rge: {
    labelZh: "注册岩土工程师 (RGE)",
    labelEn: "Registered Geotechnical Engineer (RGE)",
    canView: true,
    canFlyAndUpload: true,
    canReviewFindings: true,
    canSignOffRge: true,
    canManageOrg: false,
  },
  inspector: {
    labelZh: "日常维护巡检员",
    labelEn: "Routine Maintenance Inspector",
    canView: true,
    canFlyAndUpload: true,
    canReviewFindings: true,
    canSignOffRge: false,
    canManageOrg: false,
  },
  pilot: {
    labelZh: "大疆外业飞手 (CAD Pilot)",
    labelEn: "DJI Field Pilot (CAD)",
    canView: true,
    canFlyAndUpload: true,
    canReviewFindings: false,
    canSignOffRge: false,
    canManageOrg: false,
  },
  viewer: {
    labelZh: "业主 / 顾问只读",
    labelEn: "Owner / Client Read-Only",
    canView: true,
    canFlyAndUpload: false,
    canReviewFindings: false,
    canSignOffRge: false,
    canManageOrg: false,
  },
};

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    process.env.SESSION_SECRET ||
    "reconai-dev-jwt-secret-change-in-production-hk-2026";
  return new TextEncoder().encode(secret);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !storedHash.startsWith("scrypt$")) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3) return false;
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, "hex");
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export async function signLocalSessionToken(user: {
  id: number;
  openId: string;
  organizationId: number;
  engineeringRole: EngineeringRole;
  name: string | null;
}): Promise<string> {
  return new SignJWT({
    uid: user.id,
    openId: user.openId,
    orgId: user.organizationId,
    engRole: user.engineeringRole,
    name: user.name || "Recon User",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export function extractSessionTokenFromRequest(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookieHeader = req.headers.cookie || "";
  const match = cookieHeader
    .split(";")
    .map(v => v.trim())
    .find(v => v.startsWith(`${RECON_SESSION_COOKIE}=`));
  if (!match) return null;
  try {
    return decodeURIComponent(match.slice(RECON_SESSION_COOKIE.length + 1));
  } catch {
    return null;
  }
}

export async function verifyLocalSessionFromRequest(req: Request): Promise<User | null> {
  try {
    const token = extractSessionTokenFromRequest(req);
    if (!token) return null;
    const { payload } = await jwtVerify(token, getJwtSecret());
    const openId = typeof payload.openId === "string" ? payload.openId : null;
    if (!openId) return null;
    const db = await getDb();
    if (!db) return null;
    const rows = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

export function setLocalSessionCookie(res: Response, token: string, req?: Request) {
  const forwardedProto = req?.headers["x-forwarded-proto"];
  const protoStr = Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto;
  const isHttps = req
    ? Boolean(req.secure || (protoStr && protoStr.split(",")[0].trim().toLowerCase() === "https"))
    : process.env.NODE_ENV === "production";
  res.cookie(RECON_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export async function requireStrictAuthMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!isAuthStrictlyRequired()) {
    next();
    return;
  }
  try {
    const localUser = await verifyLocalSessionFromRequest(req);
    if (localUser) {
      (req as Request & { reconUser?: User }).reconUser = localUser;
      next();
      return;
    }
    res.status(401).json({
      error: "Authentication required (REQUIRE_AUTH=true). Sign in via /api/auth/login or provide a valid session cookie / Bearer token.",
    });
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : "Authentication failed",
    });
  }
}

export function clearLocalSessionCookie(res: Response) {
  res.clearCookie(RECON_SESSION_COOKIE, { path: "/" });
}

export function computeSignoffHash(payload: {
  entityType: string;
  entityId: number;
  actorName: string;
  actorRole: string;
  licenseNo?: string | null;
  decisionSummary: string;
  timestampIso: string;
}): string {
  const canonical = JSON.stringify(payload);
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

export function isAuthStrictlyRequired(): boolean {
  return process.env.REQUIRE_AUTH === "true";
}

export function hasRolePermission(
  role: EngineeringRole,
  permission: keyof (typeof ROLE_PERMISSIONS)["admin"]
): boolean {
  const perms = ROLE_PERMISSIONS[role];
  if (!perms) return false;
  return Boolean(perms[permission]);
}

export async function ensureDefaultOrgsAndUsers(): Promise<void> {
  const db = await getDb();
  if (!db) return;

  const existingOrgs = await db.select().from(organizations).limit(1);
  let defaultOrgId = existingOrgs[0]?.id ?? 1;
  if (existingOrgs.length === 0) {
    const inserted = await db.insert(organizations).values([
      {
        code: "HK-GEOTECH-PILOT",
        name: "香港智慧边坡维护联合试点机构 (HK Slope Pilot)",
        region: "Hong Kong",
        plan: "enterprise",
      },
      {
        code: "AEC-RGE-HK",
        name: "港岛岩土工程顾问有限公司 (RGE Consultancy)",
        region: "Hong Kong",
        plan: "government",
      },
    ]);
    defaultOrgId = Number(inserted[0]?.insertId || 1);
  }

  const demoAccounts: Array<{
    openId: string;
    name: string;
    email: string;
    role: "admin" | "user";
    engineeringRole: EngineeringRole;
    rgeLicenseNo: string | null;
    password: string;
  }> = [
    {
      openId: "local_rge_lin",
      name: "林国栋 (RGE)",
      email: "rge@reconaigeo.com",
      role: "admin",
      engineeringRole: "rge",
      rgeLicenseNo: "RGE-HK-2041",
      password: "ReconAI@2026",
    },
    {
      openId: "local_admin_zhou",
      name: "周妙林 (Admin)",
      email: "admin@reconaigeo.com",
      role: "admin",
      engineeringRole: "admin",
      rgeLicenseNo: null,
      password: "ReconAI@2026",
    },
    {
      openId: "local_inspector_chan",
      name: "陈志强 (Inspector)",
      email: "inspector@reconaigeo.com",
      role: "user",
      engineeringRole: "inspector",
      rgeLicenseNo: null,
      password: "ReconAI@2026",
    },
    {
      openId: "local_pilot_lam",
      name: "林伟杰 (CAD Pilot)",
      email: "pilot@reconaigeo.com",
      role: "user",
      engineeringRole: "pilot",
      rgeLicenseNo: "CAD-SUA-ADV-882",
      password: "ReconAI@2026",
    },
    {
      openId: "local_viewer_owner",
      name: "屋苑业主代表 (Viewer)",
      email: "viewer@reconaigeo.com",
      role: "user",
      engineeringRole: "viewer",
      rgeLicenseNo: null,
      password: "ReconAI@2026",
    },
  ];

  for (const acc of demoAccounts) {
    const found = await db.select().from(users).where(eq(users.openId, acc.openId)).limit(1);
    if (found.length === 0) {
      await db.insert(users).values({
        openId: acc.openId,
        name: acc.name,
        email: acc.email,
        loginMethod: "local_password",
        role: acc.role,
        organizationId: defaultOrgId,
        engineeringRole: acc.engineeringRole,
        rgeLicenseNo: acc.rgeLicenseNo,
        passwordHash: hashPassword(acc.password),
      });
    } else if (found[0].email?.toLowerCase().endsWith("@reconai.hk")) {
      await db
        .update(users)
        .set({ email: acc.email })
        .where(eq(users.openId, acc.openId));
    }
  }
}
