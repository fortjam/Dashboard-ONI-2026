import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Power,
  RefreshCw,
  RotateCcw,
  Shield,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import type { OperatorUser } from '../../context/AuthContext';

export interface ManagedUserItem {
  id: number;
  uid: string;
  email: string;
  name: string | null;
  role: 'admin' | 'operator';
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string;
}

interface AdminUsersPanelProps {
  currentUser: OperatorUser;
  hasEnvAdmin?: boolean;
  getFreshToken: () => Promise<string | null>;
  onResetAdmin: () => Promise<{
    ok: boolean;
    needsInitialAdmin: boolean;
    hasEnvAdmin: boolean;
    error?: string;
  }>;
}

export function AdminUsersPanel({
  currentUser,
  hasEnvAdmin = false,
  getFreshToken,
  onResetAdmin,
}: AdminUsersPanelProps) {
  const [accounts, setAccounts] = useState<ManagedUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [busyUserId, setBusyUserId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [confirmResetAdmin, setConfirmResetAdmin] = useState(false);
  const [resettingAdmin, setResettingAdmin] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    msg: string;
  } | null>(null);

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'operator' | 'admin'>('operator');
  const [newIsActive, setNewIsActive] = useState(true);

  const loadAccounts = useCallback(async () => {
    const token = await getFreshToken();
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/users', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: 'err',
          msg: json.error || 'Impossible de charger les comptes.',
        });
        return;
      }
      setAccounts(Array.isArray(json.users) ? json.users : []);
    } catch {
      setFeedback({
        type: 'err',
        msg: 'Erreur réseau lors du chargement des comptes.',
      });
    } finally {
      setLoading(false);
    }
  }, [getFreshToken]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const token = await getFreshToken();
    if (!token) {
      setFeedback({ type: 'err', msg: 'Session administrateur expirée.' });
      return;
    }

    setCreating(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: newName.trim() || undefined,
          email: newEmail.trim(),
          password: newPassword,
          role: newRole,
          isActive: newIsActive,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: 'err',
          msg: json.error || 'Impossible de créer le compte.',
        });
        return;
      }

      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewRole('operator');
      setNewIsActive(true);
      setFeedback({
        type: 'ok',
        msg: `Compte ${json.user?.email ?? ''} créé avec succès.`,
      });
      await loadAccounts();
    } catch {
      setFeedback({
        type: 'err',
        msg: 'Erreur réseau lors de la création du compte.',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (account: ManagedUserItem) => {
    setFeedback(null);
    const token = await getFreshToken();
    if (!token) return;

    setBusyUserId(account.id);
    try {
      const res = await fetch(`/api/admin/users/${account.id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isActive: !account.isActive }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: 'err',
          msg: json.error || 'Impossible de modifier le statut du compte.',
        });
        return;
      }

      setFeedback({
        type: 'ok',
        msg: `Le compte ${account.email} a été ${!account.isActive ? 'activé' : 'désactivé'}.`,
      });
      await loadAccounts();
    } catch {
      setFeedback({
        type: 'err',
        msg: 'Erreur réseau lors de la mise à jour du statut.',
      });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteAccount = async (account: ManagedUserItem) => {
    setFeedback(null);
    const token = await getFreshToken();
    if (!token) return;

    setBusyUserId(account.id);
    try {
      const res = await fetch(`/api/admin/users/${account.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({
          type: 'err',
          msg: json.error || 'Impossible de supprimer le compte.',
        });
        return;
      }

      setConfirmDeleteId(null);
      setFeedback({
        type: 'ok',
        msg: `Le compte ${account.email} a été supprimé définitivement.`,
      });
      await loadAccounts();
    } catch {
      setFeedback({
        type: 'err',
        msg: 'Erreur réseau lors de la suppression du compte.',
      });
    } finally {
      setBusyUserId(null);
    }
  };

  const handleResetAdmin = async () => {
    setFeedback(null);
    setResettingAdmin(true);
    try {
      const res = await onResetAdmin();
      if (!res.ok) {
        setFeedback({
          type: 'err',
          msg: res.error || 'Impossible de réinitialiser le compte administrateur.',
        });
        setConfirmResetAdmin(false);
      }
    } finally {
      setResettingAdmin(false);
    }
  };

  return (
    <div className="space-y-5" data-testid="admin-users-panel">
      {/* Create Account Card */}
      <section className="bg-white border border-slate-200 oni-theme-card p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold oni-theme-primary-text flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[var(--oni-accent)]" aria-hidden="true" />
              Créer un nouveau compte utilisateur
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Seul l&apos;administrateur peut créer, activer, désactiver ou supprimer des
              comptes. Un compte désactivé perd immédiatement l&apos;accès.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreateAccount} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label
                htmlFor="admin-user-name"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Nom complet
              </label>
              <input
                id="admin-user-name"
                type="text"
                minLength={2}
                maxLength={80}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ex: Marie Pierre"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs text-[#000863]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-user-email"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Email
              </label>
              <input
                id="admin-user-email"
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="operateur@oni.gouv.ht"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs text-[#000863]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-user-password"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Mot de passe (8 car. min.)
              </label>
              <input
                id="admin-user-password"
                type="password"
                required
                minLength={8}
                maxLength={128}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs text-[#000863]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-user-role"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Rôle
              </label>
              <select
                id="admin-user-role"
                value={newRole}
                onChange={(e) =>
                  setNewRole(e.target.value === 'admin' ? 'admin' : 'operator')
                }
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-[#000863] bg-white"
              >
                <option value="operator">Opérateur</option>
                <option value="admin">Administrateur</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="admin-user-status"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Statut initial
              </label>
              <select
                id="admin-user-status"
                value={newIsActive ? 'active' : 'inactive'}
                onChange={(e) => setNewIsActive(e.target.value === 'active')}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-[#000863] bg-white"
              >
                <option value="active">Actif</option>
                <option value="inactive">Désactivé</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="submit"
              disabled={creating}
              data-testid="create-account-submit"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg oni-theme-primary-bg hover:opacity-95 disabled:opacity-60 text-white text-xs font-bold cursor-pointer transition-opacity"
            >
              <UserPlus className="w-3.5 h-3.5 text-[var(--oni-accent)]" aria-hidden="true" />
              {creating ? 'Création...' : 'Créer le compte'}
            </button>
          </div>
        </form>

        {feedback && (
          <div
            role="status"
            data-testid="admin-users-feedback"
            className={`text-xs font-medium px-3 py-2 rounded-lg border ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-red-50 text-red-800 border-red-200'
            }`}
          >
            {feedback.msg}
          </div>
        )}
      </section>

      {/* Accounts List */}
      <section className="bg-white border border-slate-200 oni-theme-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-sm sm:text-base font-bold oni-theme-primary-text flex items-center gap-2">
            <Users className="w-4 h-4 text-[var(--oni-accent)]" aria-hidden="true" />
            Gestion des comptes ({accounts.length})
          </h2>
          <button
            type="button"
            onClick={loadAccounts}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Actualiser
          </button>
        </div>

        {loading ? (
          <div className="py-6 text-center text-xs text-slate-500">
            Chargement des comptes...
          </div>
        ) : accounts.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500">
            Aucun compte enregistré.
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-bold">Utilisateur</th>
                  <th className="py-2.5 px-3 font-bold">Rôle</th>
                  <th className="py-2.5 px-3 font-bold">Statut</th>
                  <th className="py-2.5 px-3 font-bold">Dernière connexion</th>
                  <th className="py-2.5 px-3 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {accounts.map((acc) => {
                  const isSelf = acc.id === currentUser.id;
                  const isBusy = busyUserId === acc.id;
                  const confirmingDelete = confirmDeleteId === acc.id;

                  return (
                    <tr
                      key={acc.id}
                      data-testid={`user-row-${acc.email}`}
                      className="hover:bg-slate-50/70"
                    >
                      <td className="py-3 px-3">
                        <div className="font-bold text-[#000863] flex items-center gap-1.5">
                          <span>{acc.name || acc.email}</span>
                          {isSelf && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold">
                              Vous
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">{acc.email}</div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                            acc.role === 'admin'
                              ? 'bg-[#000863]/10 text-[#000863]'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {acc.role === 'admin' ? (
                            <Shield className="w-3 h-3 text-[#F37321]" aria-hidden="true" />
                          ) : (
                            <UserCheck className="w-3 h-3 text-slate-500" aria-hidden="true" />
                          )}
                          {acc.role === 'admin' ? 'Administrateur' : 'Opérateur'}
                        </span>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        {acc.isActive ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            Actif
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-50 text-red-700 border border-red-200 text-[11px] font-semibold">
                            <XCircle className="w-3 h-3" aria-hidden="true" />
                            Désactivé
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 text-slate-500 whitespace-nowrap font-tabular">
                        {new Date(acc.lastLoginAt).toLocaleString('fr-FR', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        {isSelf ? (
                          <span className="text-[11px] text-slate-400">
                            Session active
                          </span>
                        ) : confirmingDelete ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteAccount(acc)}
                              aria-label={`Confirmer la suppression de ${acc.email}`}
                              className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1 rounded border border-slate-300 text-slate-600 hover:bg-slate-100 text-[11px] font-semibold cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleToggleActive(acc)}
                              aria-label={
                                acc.isActive
                                  ? `Désactiver ${acc.email}`
                                  : `Activer ${acc.email}`
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer transition-colors disabled:opacity-60 ${
                                acc.isActive
                                  ? 'border-amber-300 text-amber-800 hover:bg-amber-50'
                                  : 'border-emerald-300 text-emerald-800 hover:bg-emerald-50'
                              }`}
                            >
                              <Power className="w-3 h-3" aria-hidden="true" />
                              {acc.isActive ? 'Désactiver' : 'Activer'}
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(acc.id)}
                              aria-label={`Supprimer ${acc.email}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-200 text-red-700 hover:bg-red-50 text-[11px] font-semibold cursor-pointer transition-colors disabled:opacity-60"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              Supprimer
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Reset Admin Account Card */}
      <section className="bg-white border border-amber-200 oni-theme-card p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold text-[#000863] flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-[#F37321]" aria-hidden="true" />
              Réinitialiser le compte administrateur
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Supprime les comptes administrateurs enregistrés, ferme les sessions
              actives et réouvre l&apos;assistant de création du compte administrateur.
            </p>
            {hasEnvAdmin && (
              <p className="text-[11px] text-amber-800 font-medium mt-1">
                Note : <code className="font-mono font-bold">ADMIN_PASSCODE</code> est défini dans Settings → Secrets. Videz-le également pour afficher le formulaire de création initiale.
              </p>
            )}
          </div>

          <div className="shrink-0">
            {!confirmResetAdmin ? (
              <button
                type="button"
                onClick={() => setConfirmResetAdmin(true)}
                data-testid="reset-admin-trigger"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Réinitialiser et recréer
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={resettingAdmin}
                  onClick={handleResetAdmin}
                  data-testid="reset-admin-confirm"
                  className="px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                  {resettingAdmin ? 'Réinitialisation...' : 'Confirmer la réinitialisation'}
                </button>
                <button
                  type="button"
                  disabled={resettingAdmin}
                  onClick={() => setConfirmResetAdmin(false)}
                  className="px-3 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
                >
                  Annuler
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
