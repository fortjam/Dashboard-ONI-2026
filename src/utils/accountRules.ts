export type AccountRole = 'admin' | 'operator';

export interface AccountSummaryForGuard {
  id: number;
  role: string;
  isActive: boolean;
}

export function canBootstrapInitialAdmin(params: {
  adminCount: number;
  envPasscodeConfigured: boolean;
}): boolean {
  if (params.envPasscodeConfigured) return false;
  return params.adminCount === 0;
}

export function validateStatusChange(params: {
  actorUserId: number;
  targetUser: AccountSummaryForGuard;
  nextIsActive: boolean;
  allUsers: AccountSummaryForGuard[];
}): { ok: true } | { ok: false; reason: string } {
  if (!params.nextIsActive && params.targetUser.id === params.actorUserId) {
    return {
      ok: false,
      reason: 'Vous ne pouvez pas désactiver votre propre compte connecté.',
    };
  }

  if (!params.nextIsActive && params.targetUser.role === 'admin') {
    const remainingActiveAdmins = params.allUsers.filter(
      (u) => u.id !== params.targetUser.id && u.role === 'admin' && u.isActive
    ).length;
    if (remainingActiveAdmins === 0) {
      return {
        ok: false,
        reason: 'Impossible de désactiver le dernier administrateur actif.',
      };
    }
  }

  return { ok: true };
}

export function validateUserDeletion(params: {
  actorUserId: number;
  targetUser: AccountSummaryForGuard;
  allUsers: AccountSummaryForGuard[];
}): { ok: true } | { ok: false; reason: string } {
  if (params.targetUser.id === params.actorUserId) {
    return {
      ok: false,
      reason: 'Vous ne pouvez pas supprimer votre propre compte connecté.',
    };
  }

  if (params.targetUser.role === 'admin' && params.targetUser.isActive) {
    const remainingActiveAdmins = params.allUsers.filter(
      (u) => u.id !== params.targetUser.id && u.role === 'admin' && u.isActive
    ).length;
    if (remainingActiveAdmins === 0) {
      return {
        ok: false,
        reason: 'Impossible de supprimer le dernier administrateur actif.',
      };
    }
  }

  return { ok: true };
}
