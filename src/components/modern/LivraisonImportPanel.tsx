import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  History,
  Lock,
  Upload,
} from 'lucide-react';
import {
  formatIntegerCount,
  type ImportBatchDto,
} from '../../utils/oniMetrics';

interface LivraisonImportPanelProps {
  isAuthenticated: boolean;
  getFreshToken: () => Promise<string | null>;
  onRequireSignIn: () => void;
  onImportSuccess: () => Promise<void> | void;
}

type ImportKind =
  | 'livraisons'
  | 'inscriptions'
  | 'inscriptions-age-sexe'
  | 'livraisons-age-sexe';
type ImportMode = 'replace' | 'add';

const MAX_CLIENT_FILE_BYTES = 8 * 1024 * 1024;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

const LIVRAISON_HEADERS = ['Residence Department', 'Residence Commune', 'QTY'];
const INSCRIPTION_HEADERS = [
  'COD DEPARTEMENT',
  'COD COMMUNE',
  'COMMUNE',
  'DEPARTEMENT',
  'FEMME',
  'HOMME',
  'TOTAL',
];
const AGE_SEX_HEADERS = ['trancher_age', 'sexe', 'quantite'];

function formatBatchTypeLabel(type: ImportBatchDto['importType']): {
  label: string;
  color: string;
} {
  switch (type) {
    case 'livraisons':
      return { label: 'Livraisons', color: '#15803D' };
    case 'inscriptions_age_sexe':
      return { label: 'Inscriptions Âge/Sexe', color: '#0EA5E9' };
    case 'livraisons_age_sexe':
      return { label: 'Livraisons Âge/Sexe', color: '#10B981' };
    case 'bureaus':
      return { label: 'Bureaux', color: '#F37321' };
    default:
      return { label: 'Inscriptions', color: '#1E73E8' };
  }
}

export function LivraisonImportPanel({
  isAuthenticated,
  getFreshToken,
  onRequireSignIn,
  onImportSuccess,
}: LivraisonImportPanelProps) {
  const [modes, setModes] = useState<Record<ImportKind, ImportMode>>({
    livraisons: 'replace',
    inscriptions: 'replace',
    'inscriptions-age-sexe': 'replace',
    'livraisons-age-sexe': 'replace',
  });
  const [uploadingKind, setUploadingKind] = useState<ImportKind | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    warnings?: string[];
  } | null>(null);
  const [batches, setBatches] = useState<ImportBatchDto[]>([]);

  const inputRefs = useRef<Record<ImportKind, HTMLInputElement | null>>({
    livraisons: null,
    inscriptions: null,
    'inscriptions-age-sexe': null,
    'livraisons-age-sexe': null,
  });

  const loadBatches = useCallback(async () => {
    if (!isAuthenticated) {
      setBatches([]);
      return;
    }
    const token = await getFreshToken();
    if (!token) return;
    try {
      const res = await fetch('/api/import/batches', {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const json = (await res.json()) as { batches?: ImportBatchDto[] };
      setBatches(json.batches ?? []);
    } catch {
      // Non-blocking history fetch
    }
  }, [isAuthenticated, getFreshToken]);

  useEffect(() => {
    loadBatches();
  }, [loadBatches]);

  const handleFileUpload = async (kind: ImportKind, file: File | undefined) => {
    if (!file) return;

    if (!isAuthenticated) {
      onRequireSignIn();
      return;
    }

    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.xlsx') && !lowerName.endsWith('.csv')) {
      setFeedback({
        type: 'error',
        message: 'Format non pris en charge. Veuillez sélectionner un fichier .xlsx ou .csv.',
      });
      return;
    }

    if (file.size > MAX_CLIENT_FILE_BYTES) {
      setFeedback({
        type: 'error',
        message: 'Le fichier dépasse la limite de 8 Mo.',
      });
      return;
    }

    setUploadingKind(kind);
    setFeedback(null);

    try {
      const token = await getFreshToken();
      if (!token) {
        onRequireSignIn();
        setUploadingKind(null);
        return;
      }

      const buffer = await file.arrayBuffer();
      const fileBase64 = arrayBufferToBase64(buffer);
      const mode = modes[kind];

      const res = await fetch(`/api/import/${kind}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fileName: file.name,
          fileBase64,
          mode,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        batch?: ImportBatchDto;
      };

      if (!res.ok || !payload.batch) {
        throw new Error(
          payload.error || "Échec de l'importation du fichier dans PostgreSQL."
        );
      }

      const b = payload.batch;
      let successMsg = '';
      if (kind === 'livraisons') {
        successMsg = `Import Livraisons réussi (${b.fileName}) : ${b.rowsProcessed} ligne(s), ${b.communesAffected} commune(s), ${formatIntegerCount(b.totalQuantity)} cartes livrées.`;
      } else if (kind === 'inscriptions') {
        successMsg = `Import Inscriptions réussi (${b.fileName}) : ${b.rowsProcessed} ligne(s), ${b.communesAffected} commune(s), ${formatIntegerCount(b.totalQuantity)} inscrits.`;
      } else if (kind === 'inscriptions-age-sexe') {
        successMsg = `Import Inscriptions Âge & Sexe réussi (${b.fileName}) : ${b.rowsProcessed} ligne(s), ${b.communesAffected} tranche(s) d'âge, ${formatIntegerCount(b.totalQuantity)} inscrits.`;
      } else {
        successMsg = `Import Livraisons Âge & Sexe réussi (${b.fileName}) : ${b.rowsProcessed} ligne(s), ${b.communesAffected} tranche(s) d'âge, ${formatIntegerCount(b.totalQuantity)} cartes livrées.`;
      }

      setFeedback({
        type: 'success',
        message: successMsg,
        warnings: b.warnings,
      });

      await Promise.all([loadBatches(), Promise.resolve(onImportSuccess())]);
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : "Erreur lors de l'envoi du fichier.",
      });
    } finally {
      setUploadingKind(null);
      const el = inputRefs.current[kind];
      if (el) {
        el.value = '';
      }
    }
  };

  const renderCard = (opts: {
    kind: ImportKind;
    badge: string;
    title: string;
    accentColor: string;
    headers: string[];
    replaceLabel: string;
    buttonLabel: string;
    testId: string;
  }) => (
    <div
      key={opts.kind}
      className="oni-surface-sub rounded-xl p-4 flex flex-col justify-between gap-3"
    >
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div
              className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
              style={{ color: opts.accentColor }}
            >
              <span
                className="w-2 h-2 rounded-sm"
                style={{ backgroundColor: opts.accentColor }}
                aria-hidden="true"
              />
              {opts.badge}
            </div>
            <h3 className="font-display text-sm font-bold oni-heading mt-0.5">
              {opts.title}
            </h3>
          </div>

          <a
            href={`/api/import/template/${opts.kind}`}
            download={`modele-oni-${opts.kind}.xlsx`}
            className="inline-flex items-center gap-1 text-[11px] font-semibold oni-heading hover:opacity-80 oni-input px-2.5 py-1.5 rounded-lg shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Modèle .xlsx
          </a>
        </div>

        <div>
          <div className="text-[11px] font-semibold oni-muted mb-1.5">
            En-têtes attendues :
          </div>
          <div className="flex flex-wrap gap-1.5">
            {opts.headers.map((h) => (
              <code
                key={h}
                className="px-2 py-0.5 rounded oni-card text-[11px] font-mono-num font-semibold oni-heading"
              >
                {h}
              </code>
            ))}
          </div>
        </div>
      </div>

      <div
        className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2 border-t"
        style={{ borderColor: 'var(--oni-border)' }}
      >
        <select
          aria-label={`Mode d'importation ${opts.title}`}
          value={modes[opts.kind]}
          onChange={(e) =>
            setModes((prev) => ({
              ...prev,
              [opts.kind]: e.target.value as ImportMode,
            }))
          }
          disabled={uploadingKind !== null}
          className="px-2.5 py-2 text-xs font-medium oni-input rounded-lg focus:outline-none"
        >
          <option value="replace">{opts.replaceLabel}</option>
          <option value="add">Ajouter au cumul</option>
        </select>

        {isAuthenticated ? (
          <label
            className={`flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold text-white whitespace-nowrap transition-colors ${
              uploadingKind !== null
                ? 'bg-slate-400 cursor-wait'
                : 'hover:opacity-90 cursor-pointer'
            }`}
            style={
              uploadingKind === null
                ? { backgroundColor: opts.accentColor }
                : undefined
            }
          >
            <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {uploadingKind === opts.kind
                ? 'Importation en cours...'
                : opts.buttonLabel}
            </span>
            <input
              ref={(el) => {
                inputRefs.current[opts.kind] = el;
              }}
              type="file"
              accept=".xlsx,.csv"
              data-testid={opts.testId}
              aria-label={`${opts.title} (.xlsx ou .csv)`}
              disabled={uploadingKind !== null}
              onChange={(e) => handleFileUpload(opts.kind, e.target.files?.[0])}
              className="sr-only"
            />
          </label>
        ) : (
          <button
            type="button"
            onClick={onRequireSignIn}
            className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold oni-card oni-heading transition-colors cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            Se connecter pour importer
          </button>
        )}
      </div>
    </div>
  );

  return (
    <section
      aria-label="Importation de fichiers Excel et CSV"
      data-testid="livraison-import-panel"
      className="oni-card p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold oni-heading flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#F37321]" aria-hidden="true" />
            Importation Excel / CSV vers PostgreSQL
          </h2>
          <p className="text-xs oni-muted mt-0.5">
            Chargez vos fichiers territoriaux et démographiques (tranches d&apos;âge &amp; sexe) pour actualiser le portail.
          </p>
        </div>

        {!isAuthenticated && (
          <button
            type="button"
            onClick={onRequireSignIn}
            data-testid="import-require-signin-btn"
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg oni-theme-primary-bg text-xs font-semibold transition-colors cursor-pointer shrink-0"
          >
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            Connexion Admin requise
          </button>
        )}
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          data-testid="import-feedback-banner"
          className={`rounded-lg border px-3.5 py-2.5 text-xs flex items-start gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1 min-w-0">
            <div className="font-semibold">{feedback.message}</div>
            {feedback.warnings && feedback.warnings.length > 0 && (
              <ul className="list-disc pl-4 text-[11px] opacity-90 space-y-0.5">
                {feedback.warnings.slice(0, 4).map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {renderCard({
          kind: 'livraisons',
          badge: 'Fichier 1 · Livraisons',
          title: 'Cartes Remises par Commune',
          accentColor: '#15803D',
          headers: LIVRAISON_HEADERS,
          replaceLabel: 'Remplacer toutes les livraisons',
          buttonLabel: 'Importer Livraisons (.xlsx / .csv)',
          testId: 'import-livraisons-input',
        })}

        {renderCard({
          kind: 'inscriptions',
          badge: 'Fichier 2 · Inscriptions',
          title: 'Enrôlements Biométriques par Commune',
          accentColor: '#1E73E8',
          headers: INSCRIPTION_HEADERS,
          replaceLabel: 'Remplacer toutes les inscriptions',
          buttonLabel: 'Importer Inscriptions (.xlsx / .csv)',
          testId: 'import-inscriptions-input',
        })}

        {renderCard({
          kind: 'inscriptions-age-sexe',
          badge: "Fichier 3 · Inscriptions Âge & Sexe",
          title: "Inscriptions par Tranche d'Âge et Sexe",
          accentColor: '#0284C7',
          headers: AGE_SEX_HEADERS,
          replaceLabel: "Remplacer les inscriptions âge/sexe",
          buttonLabel: "Importer Inscriptions (.xlsx / .csv)",
          testId: 'import-inscriptions-age-sexe-input',
        })}

        {renderCard({
          kind: 'livraisons-age-sexe',
          badge: "Fichier 4 · Livraisons Âge & Sexe",
          title: "Livraisons par Tranche d'Âge et Sexe",
          accentColor: '#059669',
          headers: AGE_SEX_HEADERS,
          replaceLabel: "Remplacer les livraisons âge/sexe",
          buttonLabel: "Importer Livraisons (.xlsx / .csv)",
          testId: 'import-livraisons-age-sexe-input',
        })}
      </div>

      {isAuthenticated && batches.length > 0 && (
        <div
          className="pt-3 border-t"
          style={{ borderColor: 'var(--oni-border)' }}
        >
          <div className="flex items-center gap-1.5 text-xs font-bold oni-heading mb-2">
            <History className="w-3.5 h-3.5 oni-muted" aria-hidden="true" />
            Derniers imports enregistrés
          </div>
          <div className="overflow-x-auto oni-table-wrap">
            <table
              className="w-full text-left border-collapse text-xs"
              data-testid="import-batches-table"
            >
              <thead className="oni-table-head text-[11px] font-semibold">
                <tr>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3">Fichier</th>
                  <th className="py-2 px-3">Mode</th>
                  <th className="py-2 px-3 text-right">Zones / Tranches</th>
                  <th className="py-2 px-3 text-right">Volume</th>
                  <th className="py-2 px-3 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="oni-table-divide">
                {batches.slice(0, 8).map((b) => {
                  const meta = formatBatchTypeLabel(b.importType);
                  return (
                    <tr key={b.id} className="oni-table-row">
                      <td className="py-2 px-3 font-semibold whitespace-nowrap">
                        <span style={{ color: meta.color }}>{meta.label}</span>
                      </td>
                      <td className="py-2 px-3 oni-heading truncate max-w-[200px]">
                        {b.fileName}
                      </td>
                      <td className="py-2 px-3 oni-muted whitespace-nowrap">
                        {b.mode === 'add' ? 'Cumul' : 'Remplacement'}
                      </td>
                      <td className="py-2 px-3 text-right font-tabular oni-heading">
                        {b.communesAffected}
                      </td>
                      <td className="py-2 px-3 text-right font-tabular font-semibold oni-heading">
                        {formatIntegerCount(b.totalQuantity)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num text-[11px] oni-muted whitespace-nowrap">
                        {new Date(b.createdAt).toLocaleString('fr-FR', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
