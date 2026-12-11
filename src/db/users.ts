import crypto from 'crypto';
import { and, asc, eq, gt, inArray, lte, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { ensureSeeded, isMemoryFallbackActive } from './oniRepository.ts';
import { auditLogs, sessions, users } from './schema.ts';
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from '../lib/localAuth.ts';
import {
  canBootstrapInitialAdmin,
  validateStatusChange,
  validateUserDeletion,
  type AccountRole,
} from '../utils/accountRules.ts';
import {
  memoryAuthenticateUser,
  memoryBootstrapInitialAdmin,
  memoryCreateUserByAdmin,
  memoryDeleteUserByAdmin,
  memoryDeleteUserSession,
  memoryEnsureEnvAdminSession,
  memoryFindUserBySessionToken,
  memoryGetBootstrapStatus,
  memoryListUsers,
  memoryResetAdminAccounts,
  memorySetUserActiveByAdmin,
} from './memoryFallback.ts';

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export interface AuthenticatedOperator {
  id: number;
  uid: string;
  email: string;
  name: string | null;
  role: AccountRole;
  isActive: boolean;
}

export interface ManagedAccountDto {
  id: number;
  uid: string;
  email: string;
  name: string | null;
  role: AccountRole;
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string;
}

function getEnvAdminConfig(): { email: string; passcode: string } {
  const passcode =
    process.env.ADMIN_PASSCODE?.trim() || process.env.ADMIN_PASSWORD?.trim() || '';
  const email = (process.env.ADMIN_EMAIL?.trim() || 'admin@oni.gouv.ht').toLowerCase();
  return { email, passcode };
}

function timingSafeSecretEquals(provided: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function normalizeRole(raw: string): AccountRole {
  return raw === 'admin' ? 'admin' : 'operator';
}

export async function getAuthBootstrapStatus(): Promise<{
  needsInitialAdmin: boolean;
  hasEnvAdmin: boolean;
}> {
  await ensureSeeded();
  const { passcode } = getEnvAdminConfig();
  const envPasscodeConfigured = Boolean(passcode);

  if (isMemoryFallbackActive()) {
    return memoryGetBootstrapStatus(envPasscodeConfigured);
  }

  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(users)
    .where(eq(users.role, 'admin'));

  const adminCount = rows[0]?.count ?? 0;
  return {
    needsInitialAdmin: canBootstrapInitialAdmin({
      adminCount,
      envPasscodeConfigured,
    }),
    hasEnvAdmin: envPasscodeConfigured,
  };
}

export async function bootstrapInitialAdmin(params: {
  email: string;
  password: string;
  displayName?: string | null;
}): Promise<
  | { user: AuthenticatedOperator; token: string }
  | { forbidden: true }
  | { conflict: true }
> {
  await ensureSeeded();
  const { passcode } = getEnvAdminConfig();
  const envPasscodeConfigured = Boolean(passcode);

  if (isMemoryFallbackActive()) {
    return memoryBootstrapInitialAdmin({
      ...params,
      envPasscodeConfigured,
    });
  }

  if (envPasscodeConfigured) {
    return { forbidden: true };
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  const passwordHash = await hashPassword(params.password);
  const uid = `adm_${crypto.randomUUID()}`;
  const cleanName = params.displayName?.trim() || 'Administrateur ONI';

  const result = await db.transaction(async (tx) => {
    const adminRows = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.role, 'admin'));

    if ((adminRows[0]?.count ?? 0) > 0) {
      return { forbidden: true as const };
    }

    const emailCheck = await tx
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(${users.email}) = ${normalizedEmail}`)
      .limit(1);

    if (emailCheck[0]) {
      return { conflict: true as const };
    }

    const [created] = await tx
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        displayName: cleanName,
        passwordHash,
        role: 'admin',
        isActive: true,
        lastLoginAt: new Date(),
      })
      .returning();

    await tx.insert(auditLogs).values({
      userUid: created.uid,
      userEmail: created.email,
      action: 'BOOTSTRAP_ADMIN',
      targetType: 'user',
      targetName: created.email,
      deltaFemme: 0,
      deltaHomme: 0,
      deltaLivres: 0,
      details: `Initialisation du compte administrateur principal (${created.email}).`,
    });

    return { created };
  });

  if ('forbidden' in result) return { forbidden: true };
  if ('conflict' in result) return { conflict: true };

  const token = await createUserSession(result.created.id);
  return {
    user: {
      id: result.created.id,
      uid: result.created.uid,
      email: result.created.email,
      name: result.created.displayName ?? null,
      role: 'admin',
      isActive: result.created.isActive,
    },
    token,
  };
}

export async function authenticateLocalUser(params: {
  email: string;
  password: string;
}): Promise<
  | { status: 'ok'; user: AuthenticatedOperator; token: string }
  | { status: 'inactive' }
  | { status: 'invalid' }
> {
  await ensureSeeded();
  const normalizedEmail = params.email.trim().toLowerCase();
  const envAdmin = getEnvAdminConfig();

  // Optional env-configured master admin override
  if (
    envAdmin.passcode &&
    normalizedEmail === envAdmin.email &&
    timingSafeSecretEquals(params.password, envAdmin.passcode)
  ) {
    if (isMemoryFallbackActive()) {
      return memoryEnsureEnvAdminSession(envAdmin.email);
    }

    const existing = await db
      .select()
      .from(users)
      .where(sql`lower(${users.email}) = ${envAdmin.email}`)
      .limit(1);

    let adminRow = existing[0];
    if (!adminRow) {
      const [inserted] = await db
        .insert(users)
        .values({
          uid: `adm_${crypto.randomUUID()}`,
          email: envAdmin.email,
          displayName: 'Administrateur Principal',
          passwordHash: null,
          role: 'admin',
          isActive: true,
          lastLoginAt: new Date(),
        })
        .returning();
      adminRow = inserted;
    } else {
      const [updated] = await db
        .update(users)
        .set({
          role: 'admin',
          isActive: true,
          lastLoginAt: new Date(),
        })
        .where(eq(users.id, adminRow.id))
        .returning();
      if (updated) adminRow = updated;
    }

    const token = await createUserSession(adminRow.id);
    return {
      status: 'ok',
      user: {
        id: adminRow.id,
        uid: adminRow.uid,
        email: adminRow.email,
        name: adminRow.displayName ?? null,
        role: 'admin',
        isActive: true,
      },
      token,
    };
  }

  if (isMemoryFallbackActive()) {
    return memoryAuthenticateUser(params);
  }

  const rows = await db
    .select()
    .from(users)
    .where(sql`lower(${users.email}) = ${normalizedEmail}`)
    .limit(1);

  const found = rows[0];
  if (!found || !found.passwordHash) {
    await verifyPassword(
      params.password,
      '00000000000000000000000000000000:00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000'
    );
    return { status: 'invalid' };
  }

  const valid = await verifyPassword(params.password, found.passwordHash);
  if (!valid) {
    return { status: 'invalid' };
  }

  if (!found.isActive) {
    return { status: 'inactive' };
  }

  await db
    .update(users)
    .set({ lastLoginAt: new Date() })
    .where(eq(users.id, found.id));

  const token = await createUserSession(found.id);
  return {
    status: 'ok',
    user: {
      id: found.id,
      uid: found.uid,
      email: found.email,
      name: found.displayName ?? null,
      role: normalizeRole(found.role),
      isActive: found.isActive,
    },
    token,
  };
}

export async function createUserSession(userId: number): Promise<string> {
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

  await db.delete(sessions).where(lte(sessions.expiresAt, now));
  await db.insert(sessions).values({
    userId,
    tokenHash,
    expiresAt,
  });

  return token;
}

export async function findUserBySessionToken(
  token: string
): Promise<AuthenticatedOperator | null> {
  await ensureSeeded();
  if (isMemoryFallbackActive()) {
    return memoryFindUserBySessionToken(token);
  }
  const tokenHash = hashSessionToken(token);

  const rows = await db
    .select({
      id: users.id,
      uid: users.uid,
      email: users.email,
      name: users.displayName,
      role: users.role,
      isActive: users.isActive,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.tokenHash, tokenHash),
        gt(sessions.expiresAt, new Date()),
        eq(users.isActive, true)
      )
    )
    .limit(1);

  if (!rows[0]) return null;
  return {
    ...rows[0],
    role: normalizeRole(rows[0].role),
  };
}

export async function deleteUserSession(token: string): Promise<void> {
  if (isMemoryFallbackActive()) {
    memoryDeleteUserSession(token);
    return;
  }
  const tokenHash = hashSessionToken(token);
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}

export async function listUsersForAdmin(): Promise<ManagedAccountDto[]> {
  await ensureSeeded();
  if (isMemoryFallbackActive()) {
    return memoryListUsers();
  }

  const rows = await db
    .select({
      id: users.id,
      uid: users.uid,
      email: users.email,
      name: users.displayName,
      role: users.role,
      isActive: users.isActive,
      createdAt: users.createdAt,
      lastLoginAt: users.lastLoginAt,
    })
    .from(users)
    .orderBy(asc(users.id));

  return rows.map((r) => ({
    id: r.id,
    uid: r.uid,
    email: r.email,
    name: r.name ?? null,
    role: normalizeRole(r.role),
    isActive: r.isActive,
    createdAt: r.createdAt.toISOString(),
    lastLoginAt: r.lastLoginAt.toISOString(),
  }));
}

export async function createUserByAdmin(params: {
  email: string;
  password: string;
  displayName?: string | null;
  role: AccountRole;
  isActive: boolean;
  actorUid: string;
  actorEmail: string;
}): Promise<{ user: ManagedAccountDto } | { conflict: true }> {
  await ensureSeeded();
  if (isMemoryFallbackActive()) {
    return memoryCreateUserByAdmin(params);
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.email}) = ${normalizedEmail}`)
    .limit(1);

  if (existing[0]) {
    return { conflict: true };
  }

  const passwordHash = await hashPassword(params.password);
  const prefix = params.role === 'admin' ? 'adm' : 'op';
  const uid = `${prefix}_${crypto.randomUUID()}`;
  const cleanName = params.displayName?.trim() || null;

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        displayName: cleanName,
        passwordHash,
        role: params.role,
        isActive: params.isActive,
        lastLoginAt: new Date(),
      })
      .returning();

    await tx.insert(auditLogs).values({
      userUid: params.actorUid,
      userEmail: params.actorEmail,
      action: 'CREATE_USER',
      targetType: 'user',
      targetName: row.email,
      deltaFemme: 0,
      deltaHomme: 0,
      deltaLivres: 0,
      details: `Création du compte ${params.role} (${row.email}, statut : ${params.isActive ? 'actif' : 'désactivé'}).`,
    });

    return row;
  });

  return {
    user: {
      id: created.id,
      uid: created.uid,
      email: created.email,
      name: created.displayName ?? null,
      role: normalizeRole(created.role),
      isActive: created.isActive,
      createdAt: created.createdAt.toISOString(),
      lastLoginAt: created.lastLoginAt.toISOString(),
    },
  };
}

export async function setUserActiveByAdmin(params: {
  targetUserId: number;
  isActive: boolean;
  actorUserId: number;
  actorUid: string;
  actorEmail: string;
}): Promise<
  { user: ManagedAccountDto } | { notFound: true } | { error: string }
> {
  await ensureSeeded();
  if (isMemoryFallbackActive()) {
    return memorySetUserActiveByAdmin(params);
  }

  return db.transaction(async (tx) => {
    const allRows = await tx
      .select({
        id: users.id,
        role: users.role,
        isActive: users.isActive,
      })
      .from(users);

    const targetRows = await tx
      .select()
      .from(users)
      .where(eq(users.id, params.targetUserId))
      .limit(1);

    const target = targetRows[0];
    if (!target) {
      return { notFound: true as const };
    }

    const guard = validateStatusChange({
      actorUserId: params.actorUserId,
      targetUser: target,
      nextIsActive: params.isActive,
      allUsers: allRows,
    });
    if (!guard.ok) {
      return { error: guard.reason };
    }

    const [updated] = await tx
      .update(users)
      .set({ isActive: params.isActive })
      .where(eq(users.id, target.id))
      .returning();

    if (!params.isActive) {
      await tx.delete(sessions).where(eq(sessions.userId, target.id));
    }

    await tx.insert(auditLogs).values({
      userUid: params.actorUid,
      userEmail: params.actorEmail,
      action: params.isActive ? 'ACTIVATE_USER' : 'DEACTIVATE_USER',
      targetType: 'user',
      targetName: updated.email,
      deltaFemme: 0,
      deltaHomme: 0,
      deltaLivres: 0,
      details: `${params.isActive ? 'Activation' : 'Désactivation'} du compte ${updated.email}.`,
    });

    return {
      user: {
        id: updated.id,
        uid: updated.uid,
        email: updated.email,
        name: updated.displayName ?? null,
        role: normalizeRole(updated.role),
        isActive: updated.isActive,
        createdAt: updated.createdAt.toISOString(),
        lastLoginAt: updated.lastLoginAt.toISOString(),
      },
    };
  });
}

export async function deleteUserByAdmin(params: {
  targetUserId: number;
  actorUserId: number;
  actorUid: string;
  actorEmail: string;
}): Promise<{ deletedEmail: string } | { notFound: true } | { error: string }> {
  await ensureSeeded();
  if (isMemoryFallbackActive()) {
    return memoryDeleteUserByAdmin(params);
  }

  return db.transaction(async (tx) => {
    const allRows = await tx
      .select({
        id: users.id,
        role: users.role,
        isActive: users.isActive,
      })
      .from(users);

    const targetRows = await tx
      .select()
      .from(users)
      .where(eq(users.id, params.targetUserId))
      .limit(1);

    const target = targetRows[0];
    if (!target) {
      return { notFound: true as const };
    }

    const guard = validateUserDeletion({
      actorUserId: params.actorUserId,
      targetUser: target,
      allUsers: allRows,
    });
    if (!guard.ok) {
      return { error: guard.reason };
    }

    await tx.delete(sessions).where(eq(sessions.userId, target.id));
    await tx.delete(users).where(eq(users.id, target.id));

    await tx.insert(auditLogs).values({
      userUid: params.actorUid,
      userEmail: params.actorEmail,
      action: 'DELETE_USER',
      targetType: 'user',
      targetName: target.email,
      deltaFemme: 0,
      deltaHomme: 0,
      deltaLivres: 0,
      details: `Suppression définitive du compte ${target.email}.`,
    });

    return { deletedEmail: target.email };
  });
}

export async function resetAdminAccounts(params: {
  actorUid: string;
  actorEmail: string;
}): Promise<{
  deletedCount: number;
  needsInitialAdmin: boolean;
  hasEnvAdmin: boolean;
}> {
  await ensureSeeded();
  const { passcode } = getEnvAdminConfig();
  const envPasscodeConfigured = Boolean(passcode);

  if (isMemoryFallbackActive()) {
    const { deletedCount } = memoryResetAdminAccounts(params);
    return {
      deletedCount,
      needsInitialAdmin: canBootstrapInitialAdmin({
        adminCount: 0,
        envPasscodeConfigured,
      }),
      hasEnvAdmin: envPasscodeConfigured,
    };
  }

  const deletedCount = await db.transaction(async (tx) => {
    const adminRows = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'admin'));

    const adminIds = adminRows.map((r) => r.id);
    if (adminIds.length > 0) {
      await tx.delete(sessions).where(inArray(sessions.userId, adminIds));
      await tx.delete(users).where(eq(users.role, 'admin'));
    }

    await tx.insert(auditLogs).values({
      userUid: params.actorUid,
      userEmail: params.actorEmail,
      action: 'RESET_ADMIN',
      targetType: 'user',
      targetName: 'ADMIN_ACCOUNTS',
      deltaFemme: 0,
      deltaHomme: 0,
      deltaLivres: 0,
      details: `Réinitialisation des comptes administrateur (${adminIds.length} compte(s) supprimé(s)).`,
    });

    return adminIds.length;
  });

  return {
    deletedCount,
    needsInitialAdmin: canBootstrapInitialAdmin({
      adminCount: 0,
      envPasscodeConfigured,
    }),
    hasEnvAdmin: envPasscodeConfigured,
  };
}
