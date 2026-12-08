import React, { useEffect, useState } from 'react';
import { Download, LogIn, ShieldCheck, UserPlus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatIntegerCount, type CommuneDto } from '../utils/oniMetrics';

interface AuditLogItem {
  id: number;
  userEmail: string;
  action: string;
  targetType: string;
  targetName: string;
  deltaFemme: number;
  deltaHomme: number;
  deltaLivres: number;
  details: string;
  createdAt: string;
}

interface OperatorModalProps {
  open: boolean;
  onClose: () => void;
  communes: CommuneDto[];
  selectedDepts: string[];
  selectedCommunes: string[];
  onOperationSuccess: () => Promise<void>;
  onAuthSuccess?: () => void;
}

export function OperatorModal({
  open,
  onClose,
  communes,
  selectedDepts,
  selectedCommunes,
  onOperationSuccess,
  onAuthSuccess,
}: OperatorModalProps) {
  const {
    user,
    loading: authLoading,
    bootstrapStatus,
    refreshBootstrapStatus,
    getFreshToken,
    login,
    bootstrapAdmin,
    logout,
    authError,
    clearAuthError,
  } = useAuth();

  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');

  const [communeName, setCommuneName] = useState('');
  const [deltaFemme, setDeltaFemme] = useState('10');
  const [deltaHomme, setDeltaHomme] = useState('8');
  const [deltaLivres, setDeltaLivres] = useState('15');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(
    null
  );
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  useEffect(() => {
    if (!open) return;
    clearAuthError();
    if (!user) {
      refreshBootstrapStatus();
    }
    if (!communeName && communes.length > 0) {
      setCommuneName(communes[0].name);
    }
  }, [open, user, communes, communeName, clearAuthError, refreshBootstrapStatus]);

  useEffect(() => {
    if (!open) {
      setAuthPassword('');
      setAuthName('');
      setAuthEmail('');
    }
  }, [open]);

  const fetchAuditLogs = async () => {
    const token = await getFreshToken();
    if (!token) return;
    setLoadingLogs(true);
    try {
      const res = await fetch('/api/audit-logs', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const json = await res.json();
        setLogs(json.logs ?? []);
      }
    } finally {
      setLoadingLogs(false);
    }
  };

  useEffect(() => {
    if (open && user) {
      fetchAuditLogs();
    }
  }, [open, user]);

  if (!open) return null;

  const needsInitialAdmin = Boolean(bootstrapStatus?.needsInitialAdmin);
  const hasEnvAdmin = Boolean(bootstrapStatus?.hasEnvAdmin);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = needsInitialAdmin
      ? await bootstrapAdmin(authEmail, authPassword, authName)
      : await login(authEmail, authPassword);
    if (ok) {
      setAuthPassword('');
      setAuthName('');
      setAuthEmail('');
      onAuthSuccess?.();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const token = await getFreshToken();
    if (!token) {
      setFeedback({ type: 'err', msg: 'Veuillez vous connecter via Connexion Admin.' });
      return;
    }

    const f = Number(deltaFemme);
    const h = Number(deltaHomme);
    const l = Number(deltaLivres);

    if (!communeName) {
      setFeedback({ type: 'err', msg: 'Sélectionnez une commune valide.' });
      return;
    }
    if (
      !Number.isInteger(f) ||
      !Number.isInteger(h) ||
      !Number.isInteger(l) ||
      f < 0 ||
      h < 0 ||
      l < 0
    ) {
      setFeedback({ type: 'err', msg: 'Les quantités doivent être des entiers positifs.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/operations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          communeName,
          deltaFemme: f,
          deltaHomme: h,
          deltaLivres: l,
          note: note.trim() || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'err', msg: json.error || 'Erreur lors de la sauvegarde.' });
        return;
      }

      setFeedback({
        type: 'ok',
        msg: `Mise à jour SQL enregistrée pour ${communeName} (+${f} F, +${h} H, +${l} livrées).`,
      });
      setNote('');
      await Promise.all([onOperationSuccess(), fetchAuditLogs()]);
    } catch {
      setFeedback({ type: 'err', msg: 'Erreur réseau lors de la communication API.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = async () => {
    const token = await getFreshToken();
    if (!token) return;
    const params = new URLSearchParams();
    if (selectedDepts.length > 0) params.set('departements', selectedDepts.join(','));
    if (selectedCommunes.length > 0) params.set('communes', selectedCommunes.join(','));

    const res = await fetch(`/api/export/csv?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'oni-statistiques.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="operator-modal-title"
    >
      <div className="bg-white rounded-2xl border-2 border-[#000863] w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="bg-[#000863] text-white px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#F37321]" />
            <h2 id="operator-modal-title" className="font-display text-base font-bold">
              {needsInitialAdmin && !user
                ? 'Initialisation du Compte Administrateur'
                : 'Connexion Admin · Espace Administration SQL'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer l'espace administration"
            className="text-white/80 hover:text-white p-1 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto oni-scroll space-y-5">
          {!user ? (
            <div className="max-w-md mx-auto py-4 space-y-4">
              {needsInitialAdmin ? (
                <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-950 space-y-1">
                  <p className="font-bold">Configuration initiale (unique)</p>
                  <p>
                    Aucun compte administrateur n&apos;est encore enregistré. Créez le
                    premier compte administrateur : une fois configuré, seul
                    l&apos;administrateur pourra créer, activer, désactiver ou supprimer
                    d&apos;autres comptes.
                  </p>
                </div>
              ) : hasEnvAdmin ? (
                <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-950 space-y-1.5">
                  <p className="font-bold">Connexion administrateur via Secrets</p>
                  <p>
                    La variable <code className="font-mono font-semibold">ADMIN_PASSCODE</code> est actuellement configurée dans{' '}
                    <strong>Settings → Secrets</strong>, ce qui verrouille la création initiale dans l&apos;interface.
                  </p>
                  <p>
                    Connectez-vous avec l&apos;email (<code className="font-mono font-semibold">ADMIN_EMAIL</code>) et le code configurés, ou videz{' '}
                    <code className="font-mono font-semibold">ADMIN_PASSCODE</code> dans <strong>Settings → Secrets</strong> puis rechargez pour recréer le compte administrateur ici.
                  </p>
                </div>
              ) : (
                <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs text-slate-700 text-center">
                  Connectez-vous avec votre compte créé par l&apos;administrateur.
                  L&apos;inscription publique est désactivée : seul l&apos;administrateur
                  peut créer, activer, désactiver ou supprimer des comptes.
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
                >
                  {authError}
                </div>
              )}

              <form onSubmit={handleAuthSubmit} className="space-y-3">
                {needsInitialAdmin && (
                  <div>
                    <label
                      htmlFor="op-auth-name"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Nom complet
                    </label>
                    <input
                      id="op-auth-name"
                      type="text"
                      minLength={2}
                      maxLength={80}
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      placeholder="Ex: Jean Baptiste"
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs text-[#000863]"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="op-auth-email"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    {needsInitialAdmin ? 'Email administrateur' : 'Email'}
                  </label>
                  <input
                    id="op-auth-email"
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="admin@oni.gouv.ht"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs text-[#000863]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="op-auth-password"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Mot de passe {needsInitialAdmin ? '(8 caractères min.)' : ''}
                  </label>
                  <input
                    id="op-auth-password"
                    type="password"
                    required
                    minLength={needsInitialAdmin ? 8 : 1}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs text-[#000863]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  data-testid="auth-submit-btn"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#000863] hover:bg-[#0a1875] disabled:opacity-60 text-white text-sm font-bold cursor-pointer transition-colors"
                >
                  {needsInitialAdmin ? (
                    <>
                      <UserPlus className="w-4 h-4 text-[#F37321]" />
                      {authLoading
                        ? 'Initialisation...'
                        : 'Créer le compte administrateur'}
                    </>
                  ) : (
                    <>
                      <LogIn className="w-4 h-4 text-[#F37321]" />
                      {authLoading ? 'Connexion...' : 'Se connecter'}
                    </>
                  )}
                </button>
              </form>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
                  <span>Connecté :</span>
                  <strong className="text-[#000863]">
                    {user.name ? `${user.name} (${user.email})` : user.email}
                  </strong>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                      user.role === 'admin'
                        ? 'bg-[#000863] text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {user.role === 'admin' ? 'Administrateur' : 'Opérateur'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#000863] text-[#000863] hover:bg-[#000863] hover:text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Exporter CSV
                  </button>
                  <button
                    type="button"
                    onClick={logout}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
                  >
                    Déconnexion
                  </button>
                </div>
              </div>

              {/* Live SQL Mutation Form */}
              <form
                onSubmit={handleSubmit}
                className="border border-slate-200 rounded-xl p-4 space-y-4"
              >
                <h3 className="text-sm font-bold text-[#000863] flex items-center gap-2">
                  Enregistrer un lot d&apos;inscriptions &amp; livraisons
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="op-commune"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Commune / Antenne
                    </label>
                    <select
                      id="op-commune"
                      value={communeName}
                      onChange={(e) => setCommuneName(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-semibold text-[#000863] bg-white"
                    >
                      {[...communes]
                        .sort((a, b) => a.name.localeCompare(b.name))
                        .map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.name} ({c.departementCode})
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="op-femme"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      + Femme
                    </label>
                    <input
                      id="op-femme"
                      type="number"
                      min={0}
                      max={50000}
                      value={deltaFemme}
                      onChange={(e) => setDeltaFemme(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-tabular text-[#000863]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="op-homme"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      + Homme
                    </label>
                    <input
                      id="op-homme"
                      type="number"
                      min={0}
                      max={50000}
                      value={deltaHomme}
                      onChange={(e) => setDeltaHomme(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-tabular text-[#000863]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label
                      htmlFor="op-livres"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      + Cartes Livrées
                    </label>
                    <input
                      id="op-livres"
                      type="number"
                      min={0}
                      max={100000}
                      value={deltaLivres}
                      onChange={(e) => setDeltaLivres(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-tabular text-[#000863]"
                    />
                  </div>

                  <div className="sm:col-span-2 flex gap-2 items-end">
                    <div className="flex-1">
                      <label
                        htmlFor="op-note"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Note de bordereau (optionnel)
                      </label>
                      <input
                        id="op-note"
                        type="text"
                        maxLength={240}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Ex: Lot biométrique matin"
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs text-[#000863]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-4 py-2 rounded-lg bg-[#F37321] hover:bg-[#df6112] disabled:opacity-60 text-white text-xs font-extrabold uppercase tracking-wide cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {submitting ? 'Envoi...' : 'Valider'}
                    </button>
                  </div>
                </div>

                {feedback && (
                  <div
                    className={`text-xs font-medium px-3 py-2 rounded-lg ${
                      feedback.type === 'ok'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-red-50 text-red-800 border border-red-200'
                    }`}
                  >
                    {feedback.msg}
                  </div>
                )}
              </form>

              {/* Audit Trail */}
              <div className="space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#000863]">
                  Journal d&apos;audit récent
                </h3>
                <div className="border border-slate-200 rounded-xl overflow-hidden max-h-48 overflow-y-auto oni-scroll">
                  {loadingLogs ? (
                    <div className="p-4 text-xs text-slate-500 text-center">
                      Chargement du journal...
                    </div>
                  ) : logs.length === 0 ? (
                    <div className="p-4 text-xs text-slate-500 text-center">
                      Aucune opération enregistrée.
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-100 text-slate-700 sticky top-0">
                        <tr>
                          <th className="py-2 px-3 font-bold">Cible</th>
                          <th className="py-2 px-3 font-bold">Détails</th>
                          <th className="py-2 px-3 font-bold text-right">
                            +F / +H / +Livrés
                          </th>
                          <th className="py-2 px-3 font-bold">Compte</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {logs.map((log) => (
                          <tr key={log.id}>
                            <td className="py-2 px-3 font-bold text-[#000863]">
                              {log.targetName}
                            </td>
                            <td className="py-2 px-3 text-slate-600">{log.details}</td>
                            <td className="py-2 px-3 text-right font-tabular whitespace-nowrap">
                              +{formatIntegerCount(log.deltaFemme)} / +
                              {formatIntegerCount(log.deltaHomme)} / +
                              {formatIntegerCount(log.deltaLivres)}
                            </td>
                            <td className="py-2 px-3 text-slate-500">{log.userEmail}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
