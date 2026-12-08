import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Download,
  History,
  Lock,
  Upload,
} from 'lucide-react';
import {
  formatIntegerCount,
  type ImportBatchDto,
} from '../../utils/oniMetrics';

interface BureauImportPanelProps {
  isAuthenticated: boolean;
  getFreshToken: () => Promise<string | null>;
  onRequireSignIn: () => void;
  onImportSuccess: () => Promise<void> | void;
}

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

const BUREAU_HEADERS = [
  'LONGITUDE X',
  'LATITUDE Y',
  'BUREAU',
  'DEPARTEMENT',
  'COMMUNE',
  'ID_Bureau',
  'TOTAL ...',
  'Adresse',
  'Heure de Fonctionnement',
  'Personne de Contact',
  'Téléphone',
  'Latitude',
  'Longitude',
];

export function BureauImportPanel({
  isAuthenticated,
  getFreshToken,
  onRequireSignIn,
  onImportSuccess,
}: BureauImportPanelProps) {
  const [mode, setMode] = useState<ImportMode>('replace');
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    warnings?: string[];
  } | null>(null);
  const [batches, setBatches] = useState<ImportBatchDto[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadBatches = useCallback(async () => {
    if (!isAuthenticated) {
      setBatches([]);
      return;
    }
    const token = await getFreshToken();
    if (!token) return;
    try {
      const res = await fetch('/api/import/batches?type=bureaus', {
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

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;

    if (!isAuthenticated) {
      onRequireSignIn();
      return;
    }

    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.xlsx') && !lowerName.endsWith('.csv')) {
      setFeedback({
        type: 'error',
        message:
          'Format non pris en charge. Veuillez sélectionner un fichier .xlsx ou .csv.',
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

    setUploading(true);
    setFeedback(null);

    try {
      const token = await getFreshToken();
      if (!token) {
        onRequireSignIn();
        setUploading(false);
        return;
      }

      const buffer = await file.arrayBuffer();
      const fileBase64 = arrayBufferToBase64(buffer);

      const res = await fetch('/api/import/bureaus', {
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
          payload.error || 'Échec de l\'importation du réseau des bureaux.'
        );
      }

      const b = payload.batch;
      setFeedback({
        type: 'success',
        message: `Import Réseau des Bureaux réussi (${b.fileName}) : ${b.communesAffected} bureau(x), ${formatIntegerCount(b.totalQuantity)} poste(s) enregistré(s).`,
        warnings: b.warnings,
      });

      await Promise.all([loadBatches(), Promise.resolve(onImportSuccess())]);
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Erreur lors de l\'envoi du fichier des bureaux.',
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <section
      aria-label="Importation du réseau des bureaux"
      data-testid="bureau-import-panel"
      className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h2 className="font-display text-sm sm:text-base font-bold text-[#000863] flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#F37321]" aria-hidden="true" />
            Importer le Réseau des Bureaux (.xlsx / .csv)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Chargez la liste des bureaux avec leurs coordonnées GPS, horaires, contacts et volumes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/import/template/bureaus"
            download="modele-oni-bureaus.xlsx"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#000863] hover:text-[#F37321] border border-slate-200 bg-slate-50 px-3 py-2 rounded-lg"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Modèle .xlsx
          </a>

          <select
            aria-label="Mode d'importation des bureaux"
            value={mode}
            onChange={(e) => setMode(e.target.value as ImportMode)}
            disabled={uploading}
            className="px-2.5 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-[#000863] focus:outline-none focus:ring-2 focus:ring-[#000863]"
          >
            <option value="replace">Remplacer le réseau</option>
            <option value="add">Fusionner (ajouter / maj)</option>
          </select>

          {isAuthenticated ? (
            <label
              className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold text-white transition-colors ${
                uploading
                  ? 'bg-slate-400 cursor-wait'
                  : 'bg-[#000863] hover:bg-[#09127A] cursor-pointer'
              }`}
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {uploading
                  ? 'Importation en cours...'
                  : 'Importer Bureaux (.xlsx / .csv)'}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv"
                data-testid="import-bureaus-input"
                aria-label="Importer le fichier Réseau des Bureaux (.xlsx ou .csv)"
                disabled={uploading}
                onChange={(e) => handleFileUpload(e.target.files?.[0])}
                className="sr-only"
              />
            </label>
          ) : (
            <button
              type="button"
              onClick={onRequireSignIn}
              data-testid="bureau-import-signin-btn"
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#000863] hover:bg-[#09127A] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              Connexion Admin requise
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-semibold text-slate-500 mr-1">
          Colonnes du modèle :
        </span>
        {BUREAU_HEADERS.map((h) => (
          <code
            key={h}
            className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[#000863] text-[10px] font-mono-num font-semibold"
          >
            {h}
          </code>
        ))}
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          data-testid="bureau-import-feedback"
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

      {isAuthenticated && batches.length > 0 && (
        <div className="pt-2 border-t border-slate-200">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#000863] mb-1.5">
            <History className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            Derniers imports du réseau
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table
              className="w-full text-left border-collapse text-xs"
              data-testid="bureau-import-batches-table"
            >
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-600 font-semibold">
                <tr>
                  <th className="py-1.5 px-3">Fichier</th>
                  <th className="py-1.5 px-3">Mode</th>
                  <th className="py-1.5 px-3 text-right">Bureaux</th>
                  <th className="py-1.5 px-3 text-right">Postes</th>
                  <th className="py-1.5 px-3 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {batches.slice(0, 4).map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/80">
                    <td className="py-1.5 px-3 text-slate-700 truncate max-w-[220px]">
                      {b.fileName}
                    </td>
                    <td className="py-1.5 px-3 text-slate-500 whitespace-nowrap">
                      {b.mode === 'add' ? 'Fusion' : 'Remplacement'}
                    </td>
                    <td className="py-1.5 px-3 text-right font-tabular text-slate-700">
                      {b.communesAffected}
                    </td>
                    <td className="py-1.5 px-3 text-right font-tabular font-semibold text-[#000863]">
                      {formatIntegerCount(b.totalQuantity)}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono-num text-[11px] text-slate-500 whitespace-nowrap">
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
