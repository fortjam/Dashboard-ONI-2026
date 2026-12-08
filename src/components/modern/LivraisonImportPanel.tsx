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

type ImportKind = 'livraisons' | 'inscriptions';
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

export function LivraisonImportPanel({
  isAuthenticated,
  getFreshToken,
  onRequireSignIn,
  onImportSuccess,
}: LivraisonImportPanelProps) {
  const [livraisonMode, setLivraisonMode] = useState<ImportMode>('replace');
  const [inscriptionMode, setInscriptionMode] = useState<ImportMode>('replace');
  const [uploadingKind, setUploadingKind] = useState<ImportKind | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    warnings?: string[];
  } | null>(null);
  const [batches, setBatches] = useState<ImportBatchDto[]>([]);

  const livraisonInputRef = useRef<HTMLInputElement | null>(null);
  const inscriptionInputRef = useRef<HTMLInputElement | null>(null);

  const loadBatches = useCallback(async () => {
    if (!isAuthenticated) {
      setBatches([]);
      return;
    }
    const token = await getFreshToken();
    if (!token) return;
    try {
      const res = await fetch('/api/import/batches', {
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
      const mode = kind === 'livraisons' ? livraisonMode : inscriptionMode;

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
          payload.error || 'Échec de l\'importation du fichier dans PostgreSQL.'
        );
      }

      const b = payload.batch;
      setFeedback({
        type: 'success',
        message:
          kind === 'livraisons'
            ? `Import Livraisons réussi (${b.fileName}) : ${b.rowsProcessed} ligne(s), ${b.communesAffected} commune(s), ${formatIntegerCount(b.totalQuantity)} cartes livrées.`
            : `Import Inscriptions réussi (${b.fileName}) : ${b.rowsProcessed} ligne(s), ${b.communesAffected} commune(s), ${formatIntegerCount(b.totalQuantity)} inscrits.`,
        warnings: b.warnings,
      });

      await Promise.all([loadBatches(), Promise.resolve(onImportSuccess())]);
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Erreur lors de l\'envoi du fichier.',
      });
    } finally {
      setUploadingKind(null);
      if (kind === 'livraisons' && livraisonInputRef.current) {
        livraisonInputRef.current.value = '';
      }
      if (kind === 'inscriptions' && inscriptionInputRef.current) {
        inscriptionInputRef.current.value = '';
      }
    }
  };

  return (
    <section
      aria-label="Importation de fichiers Excel et CSV"
      data-testid="livraison-import-panel"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-[#000863] flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#F37321]" aria-hidden="true" />
            Importation Excel / CSV vers PostgreSQL
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Chargez vos fichiers Livraisons et Inscriptions pour actualiser les données dans PostgreSQL.
          </p>
        </div>

        {!isAuthenticated && (
          <button
            type="button"
            onClick={onRequireSignIn}
            data-testid="import-require-signin-btn"
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#000863] hover:bg-[#09127A] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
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
        {/* Card 1: Livraisons */}
        <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/60 flex flex-col justify-between gap-3">
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#15803D]">
                  <span className="w-2 h-2 rounded-sm bg-[#548235]" aria-hidden="true" />
                  Fichier 1 · Livraisons
                </div>
                <h3 className="font-display text-sm font-bold text-[#000863] mt-0.5">
                  Cartes Remises par Commune
                </h3>
              </div>

              <a
                href="/api/import/template/livraisons"
                download="modele-oni-livraisons.xlsx"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#000863] hover:text-[#F37321] border border-slate-200 bg-white px-2.5 py-1.5 rounded-lg shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Modèle .xlsx
              </a>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-slate-600 mb-1.5">
                En-têtes attendues :
              </div>
              <div className="flex flex-wrap gap-1.5">
                {LIVRAISON_HEADERS.map((h) => (
                  <code
                    key={h}
                    className="px-2 py-0.5 rounded bg-[#548235]/10 border border-[#548235]/30 text-[#1E4620] text-[11px] font-mono-num font-semibold"
                  >
                    {h}
                  </code>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2 border-t border-slate-200/80">
            <select
              aria-label="Mode d'importation Livraisons"
              value={livraisonMode}
              onChange={(e) => setLivraisonMode(e.target.value as ImportMode)}
              disabled={uploadingKind !== null}
              className="px-2.5 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-[#000863] focus:outline-none focus:ring-2 focus:ring-[#15803D]"
            >
              <option value="replace">Remplacer toutes les livraisons</option>
              <option value="add">Ajouter au cumul</option>
            </select>

            {isAuthenticated ? (
              <label
                className={`flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold text-white transition-colors ${
                  uploadingKind !== null
                    ? 'bg-slate-400 cursor-wait'
                    : 'bg-[#15803D] hover:bg-[#166534] cursor-pointer'
                }`}
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {uploadingKind === 'livraisons'
                    ? 'Importation en cours...'
                    : 'Importer Livraisons (.xlsx / .csv)'}
                </span>
                <input
                  ref={livraisonInputRef}
                  type="file"
                  accept=".xlsx,.csv"
                  data-testid="import-livraisons-input"
                  aria-label="Importer le fichier Livraisons (.xlsx ou .csv)"
                  disabled={uploadingKind !== null}
                  onChange={(e) => handleFileUpload('livraisons', e.target.files?.[0])}
                  className="sr-only"
                />
              </label>
            ) : (
              <button
                type="button"
                onClick={onRequireSignIn}
                className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-200 hover:bg-slate-300 text-[#000863] transition-colors cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                Se connecter pour importer
              </button>
            )}
          </div>
        </div>

        {/* Card 2: Inscriptions */}
        <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/60 flex flex-col justify-between gap-3">
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#000863]">
                  <span className="w-2 h-2 rounded-sm bg-[#000863]" aria-hidden="true" />
                  Fichier 2 · Inscriptions
                </div>
                <h3 className="font-display text-sm font-bold text-[#000863] mt-0.5">
                  Enrôlements Biométriques par Commune
                </h3>
              </div>

              <a
                href="/api/import/template/inscriptions"
                download="modele-oni-inscriptions.xlsx"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#000863] hover:text-[#F37321] border border-slate-200 bg-white px-2.5 py-1.5 rounded-lg shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Modèle .xlsx
              </a>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-slate-600 mb-1.5">
                En-têtes attendues :
              </div>
              <div className="flex flex-wrap gap-1.5">
                {INSCRIPTION_HEADERS.map((h) => (
                  <code
                    key={h}
                    className="px-2 py-0.5 rounded bg-[#000863]/8 border border-[#000863]/20 text-[#000863] text-[11px] font-mono-num font-semibold"
                  >
                    {h}
                  </code>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pt-2 border-t border-slate-200/80">
            <select
              aria-label="Mode d'importation Inscriptions"
              value={inscriptionMode}
              onChange={(e) => setInscriptionMode(e.target.value as ImportMode)}
              disabled={uploadingKind !== null}
              className="px-2.5 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-[#000863] focus:outline-none focus:ring-2 focus:ring-[#000863]"
            >
              <option value="replace">Remplacer toutes les inscriptions</option>
              <option value="add">Ajouter au cumul</option>
            </select>

            {isAuthenticated ? (
              <label
                className={`flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold text-white transition-colors ${
                  uploadingKind !== null
                    ? 'bg-slate-400 cursor-wait'
                    : 'bg-[#000863] hover:bg-[#09127A] cursor-pointer'
                }`}
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {uploadingKind === 'inscriptions'
                    ? 'Importation en cours...'
                    : 'Importer Inscriptions (.xlsx / .csv)'}
                </span>
                <input
                  ref={inscriptionInputRef}
                  type="file"
                  accept=".xlsx,.csv"
                  data-testid="import-inscriptions-input"
                  aria-label="Importer le fichier Inscriptions (.xlsx ou .csv)"
                  disabled={uploadingKind !== null}
                  onChange={(e) => handleFileUpload('inscriptions', e.target.files?.[0])}
                  className="sr-only"
                />
              </label>
            ) : (
              <button
                type="button"
                onClick={onRequireSignIn}
                className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-200 hover:bg-slate-300 text-[#000863] transition-colors cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                Se connecter pour importer
              </button>
            )}
          </div>
        </div>
      </div>

      {isAuthenticated && batches.length > 0 && (
        <div className="pt-2 border-t border-slate-200">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#000863] mb-2">
            <History className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            Derniers imports enregistrés
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table
              className="w-full text-left border-collapse text-xs"
              data-testid="import-batches-table"
            >
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600 font-semibold">
                <tr>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3">Fichier</th>
                  <th className="py-2 px-3">Mode</th>
                  <th className="py-2 px-3 text-right">Communes</th>
                  <th className="py-2 px-3 text-right">Volume</th>
                  <th className="py-2 px-3 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {batches.slice(0, 6).map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/80">
                    <td className="py-2 px-3 font-semibold whitespace-nowrap">
                      <span
                        className={
                          b.importType === 'livraisons'
                            ? 'text-[#15803D]'
                            : b.importType === 'bureaus'
                            ? 'text-[#F37321]'
                            : 'text-[#000863]'
                        }
                      >
                        {b.importType === 'livraisons'
                          ? 'Livraisons'
                          : b.importType === 'bureaus'
                          ? 'Bureaux'
                          : 'Inscriptions'}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-slate-700 truncate max-w-[200px]">
                      {b.fileName}
                    </td>
                    <td className="py-2 px-3 text-slate-500 whitespace-nowrap">
                      {b.mode === 'add' ? 'Cumul' : 'Remplacement'}
                    </td>
                    <td className="py-2 px-3 text-right font-tabular text-slate-700">
                      {b.communesAffected}
                    </td>
                    <td className="py-2 px-3 text-right font-tabular font-semibold text-[#000863]">
                      {formatIntegerCount(b.totalQuantity)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-num text-[11px] text-slate-500 whitespace-nowrap">
                      {new Date(b.createdAt).toLocaleString('fr-FR', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
