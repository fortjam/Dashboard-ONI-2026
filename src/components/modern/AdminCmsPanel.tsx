import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_SITE_DESIGN,
  DESIGN_PRESETS,
  type BuiltinMenuKey,
  type CustomMenuIcon,
  type CustomPageBlock,
  type CustomPageDto,
  type CustomPageLayout,
  type DesignCardRadius,
  type DesignFontFamily,
  type SiteDesignConfig,
} from '../../utils/siteConfig';
import {
  CUSTOM_MENU_ICON_OPTIONS,
  CustomMenuIconGlyph,
} from './CustomMenuIconBadge';

interface AdminMenusPagesPanelProps {
  design: SiteDesignConfig;
  pages: CustomPageDto[];
  getFreshToken: () => Promise<string | null>;
  onConfigUpdated: () => Promise<void> | void;
  onPreviewPage: (slug: string) => void;
}

function makeEmptyBlock(index: number): CustomPageBlock {
  return {
    id: `blk-${Date.now()}-${index}`,
    heading: '',
    body: '',
    badge: '',
    metricValue: '',
    metricLabel: '',
  };
}

export function AdminMenusPagesPanel({
  design,
  pages,
  getFreshToken,
  onConfigUpdated,
  onPreviewPage,
}: AdminMenusPagesPanelProps) {
  const [builtinLabels, setBuiltinLabels] = useState(design.builtinMenuLabels);
  const [hiddenBuiltins, setHiddenBuiltins] = useState<BuiltinMenuKey[]>(
    design.hiddenBuiltinMenus
  );
  const [savingBuiltins, setSavingBuiltins] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [menuLabel, setMenuLabel] = useState('');
  const [icon, setIcon] = useState<CustomMenuIcon>('file');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [layout, setLayout] = useState<CustomPageLayout>('cards');
  const [visible, setVisible] = useState(true);
  const [blocks, setBlocks] = useState<CustomPageBlock[]>([makeEmptyBlock(1)]);

  const [submittingPage, setSubmittingPage] = useState(false);
  const [busyPageId, setBusyPageId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    setBuiltinLabels(design.builtinMenuLabels);
    setHiddenBuiltins(design.hiddenBuiltinMenus);
  }, [design]);

  const resetForm = () => {
    setEditingId(null);
    setMenuLabel('');
    setIcon('file');
    setTitle('');
    setSubtitle('');
    setLayout('cards');
    setVisible(true);
    setBlocks([makeEmptyBlock(1)]);
  };

  const handleEditPage = (page: CustomPageDto) => {
    setEditingId(page.id);
    setMenuLabel(page.menuLabel);
    setIcon(page.icon);
    setTitle(page.title);
    setSubtitle(page.subtitle);
    setLayout(page.layout);
    setVisible(page.visible);
    setBlocks(
      page.blocks.length > 0
        ? page.blocks.map((b) => ({
            id: b.id,
            heading: b.heading,
            body: b.body,
            badge: b.badge ?? '',
            metricValue: b.metricValue ?? '',
            metricLabel: b.metricLabel ?? '',
          }))
        : [makeEmptyBlock(1)]
    );
    setFeedback(null);
  };

  const handleToggleBuiltinHidden = (key: BuiltinMenuKey) => {
    setHiddenBuiltins((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSaveBuiltins = async () => {
    setFeedback(null);
    setSavingBuiltins(true);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error('Session expirée. Veuillez vous reconnecter.');

      const payload: SiteDesignConfig = {
        ...design,
        builtinMenuLabels: {
          inscriptions:
            builtinLabels.inscriptions.trim() ||
            DEFAULT_SITE_DESIGN.builtinMenuLabels.inscriptions,
          livraison:
            builtinLabels.livraison.trim() ||
            DEFAULT_SITE_DESIGN.builtinMenuLabels.livraison,
          bureaus:
            builtinLabels.bureaus.trim() ||
            DEFAULT_SITE_DESIGN.builtinMenuLabels.bureaus,
        },
        hiddenBuiltinMenus: hiddenBuiltins,
      };

      const res = await fetch('/api/admin/design', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || 'Impossible de mettre à jour les menus.');
      }

      await onConfigUpdated();
      setFeedback({
        type: 'success',
        message: 'Les libellés et la visibilité des menus intégrés ont été enregistrés.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.',
      });
    } finally {
      setSavingBuiltins(false);
    }
  };

  const handleBlockChange = (
    idx: number,
    field: keyof CustomPageBlock,
    value: string
  ) => {
    setBlocks((prev) =>
      prev.map((blk, i) => (i === idx ? { ...blk, [field]: value } : blk))
    );
  };

  const handleSavePage = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const cleanMenu = menuLabel.trim();
    const cleanTitle = title.trim();
    const validBlocks = blocks
      .map((b, i) => ({
        id: b.id || `blk-${i + 1}`,
        heading: b.heading.trim(),
        body: b.body.trim(),
        badge: b.badge?.trim() || undefined,
        metricValue: b.metricValue?.trim() || undefined,
        metricLabel: b.metricLabel?.trim() || undefined,
      }))
      .filter((b) => b.heading && b.body);

    if (cleanMenu.length < 2 || cleanTitle.length < 2) {
      setFeedback({
        type: 'error',
        message: 'Le libellé du menu et le titre de la page doivent contenir au moins 2 caractères.',
      });
      return;
    }

    if (validBlocks.length === 0) {
      setFeedback({
        type: 'error',
        message: 'Ajoutez au moins un bloc avec un titre et un texte de contenu.',
      });
      return;
    }

    setSubmittingPage(true);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error('Session expirée. Veuillez vous reconnecter.');

      const endpoint =
        editingId !== null ? `/api/admin/pages/${editingId}` : '/api/admin/pages';
      const method = editingId !== null ? 'PATCH' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          menuLabel: cleanMenu,
          icon,
          title: cleanTitle,
          subtitle: subtitle.trim(),
          layout,
          blocks: validBlocks,
          visible,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || 'Impossible d\'enregistrer la page.');
      }

      await onConfigUpdated();
      setFeedback({
        type: 'success',
        message:
          editingId !== null
            ? `La page "${cleanMenu}" a été mise à jour.`
            : `Le menu et la page "${cleanMenu}" ont été ajoutés au portail.`,
      });
      resetForm();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Erreur lors de l\'enregistrement.',
      });
    } finally {
      setSubmittingPage(false);
    }
  };

  const handleTogglePageVisibility = async (page: CustomPageDto) => {
    setBusyPageId(page.id);
    setFeedback(null);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error('Session expirée.');
      const res = await fetch(`/api/admin/pages/${page.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ visible: !page.visible }),
      });
      if (!res.ok) throw new Error('Mise à jour impossible.');
      await onConfigUpdated();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Erreur.',
      });
    } finally {
      setBusyPageId(null);
    }
  };

  const handleMovePage = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= pages.length) return;
    const current = pages[index];
    const swapWith = pages[targetIdx];

    setBusyPageId(current.id);
    try {
      const token = await getFreshToken();
      if (!token) return;

      const nextOrderA = swapWith.sortOrder;
      const nextOrderB =
        current.sortOrder === swapWith.sortOrder
          ? current.sortOrder + direction
          : current.sortOrder;

      await Promise.all([
        fetch(`/api/admin/pages/${current.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ sortOrder: nextOrderA }),
        }),
        fetch(`/api/admin/pages/${swapWith.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ sortOrder: nextOrderB }),
        }),
      ]);
      await onConfigUpdated();
    } finally {
      setBusyPageId(null);
    }
  };

  const handleDeletePage = async (id: number) => {
    setBusyPageId(id);
    setFeedback(null);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error('Session expirée.');
      const res = await fetch(`/api/admin/pages/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!res.ok) throw new Error('Suppression impossible.');
      if (editingId === id) resetForm();
      setConfirmDeleteId(null);
      await onConfigUpdated();
      setFeedback({
        type: 'success',
        message: 'Le menu et la page personnalisée ont été supprimés.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Erreur lors de la suppression.',
      });
    } finally {
      setBusyPageId(null);
    }
  };

  const builtinEntries: Array<{ key: BuiltinMenuKey; defaultTitle: string }> = [
    { key: 'inscriptions', defaultTitle: 'Vue principale (Inscriptions)' },
    { key: 'livraison', defaultTitle: 'Production & Livraison' },
    { key: 'bureaus', defaultTitle: 'Réseau des Bureaux' },
  ];

  return (
    <div className="space-y-5" data-testid="admin-menus-pages-panel">
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl px-4 py-3 text-xs font-medium flex items-center gap-2 border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Built-in Menus Customization */}
      <section className="bg-white border border-slate-200 oni-theme-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold oni-theme-primary-text">
              Menus principaux du tableau de bord
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Renommez les rubriques principales ou masquez celles dont vous n&apos;avez pas besoin.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSaveBuiltins}
            disabled={savingBuiltins}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg oni-theme-primary-bg text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60 cursor-pointer shrink-0"
          >
            {savingBuiltins ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            Enregistrer les menus
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {builtinEntries.map((item) => {
            const isHidden = hiddenBuiltins.includes(item.key);
            return (
              <div
                key={item.key}
                className="border border-slate-200 rounded-xl p-3.5 space-y-2.5 bg-slate-50/70"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`builtin-label-${item.key}`}
                    className="text-[11px] font-semibold text-slate-600"
                  >
                    {item.defaultTitle}
                  </label>
                  <button
                    type="button"
                    onClick={() => handleToggleBuiltinHidden(item.key)}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                      isHidden
                        ? 'bg-slate-200 text-slate-700'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {isHidden ? (
                      <>
                        <EyeOff className="w-3 h-3" /> Masqué
                      </>
                    ) : (
                      <>
                        <Eye className="w-3 h-3" /> Visible
                      </>
                    )}
                  </button>
                </div>
                <input
                  id={`builtin-label-${item.key}`}
                  type="text"
                  maxLength={40}
                  value={builtinLabels[item.key]}
                  onChange={(e) =>
                    setBuiltinLabels((prev) => ({
                      ...prev,
                      [item.key]: e.target.value,
                    }))
                  }
                  className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[var(--oni-primary)]"
                />
              </div>
            );
          })}
        </div>
      </section>

      {/* Custom Pages List + Create/Edit Form */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Pages List */}
        <section className="xl:col-span-5 bg-white border border-slate-200 oni-theme-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold oni-theme-primary-text">
                Pages &amp; Menus personnalisés ({pages.length})
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Chaque page visible crée automatiquement un lien dans le menu latéral.
              </p>
            </div>
            {editingId !== null && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold oni-theme-primary-text hover:underline cursor-pointer"
              >
                + Nouvelle page
              </button>
            )}
          </div>

          {pages.length === 0 ? (
            <div className="border border-dashed border-slate-300 rounded-xl p-6 text-center text-xs text-slate-500">
              Aucune page personnalisée pour le moment. Utilisez le formulaire à droite pour ajouter un nouveau menu et sa page.
            </div>
          ) : (
            <div className="space-y-2.5">
              {pages.map((page, index) => (
                <div
                  key={page.id}
                  className={`border rounded-xl p-3.5 transition-colors ${
                    editingId === page.id
                      ? 'border-[#000863] bg-slate-50'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-slate-100 oni-theme-primary-text flex items-center justify-center shrink-0 mt-0.5">
                        <CustomMenuIconGlyph icon={page.icon} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-xs oni-theme-primary-text truncate">
                            {page.menuLabel}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                              page.visible
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {page.visible ? 'Visible' : 'Masqué'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 truncate mt-0.5">
                          {page.title}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          /{page.slug} · {page.blocks.length} bloc(s) · {page.layout}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMovePage(index, -1)}
                        disabled={index === 0 || busyPageId === page.id}
                        aria-label={`Monter "${page.menuLabel}"`}
                        className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMovePage(index, 1)}
                        disabled={index === pages.length - 1 || busyPageId === page.id}
                        aria-label={`Descendre "${page.menuLabel}"`}
                        className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 mt-3 pt-2.5 border-t border-slate-100">
                    {page.visible && (
                      <button
                        type="button"
                        onClick={() => onPreviewPage(page.slug)}
                        className="px-2.5 py-1 rounded border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        Ouvrir la page
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleEditPage(page)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-[11px] font-semibold oni-theme-primary-text hover:bg-slate-100 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      Modifier
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTogglePageVisibility(page)}
                      disabled={busyPageId === page.id}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      {page.visible ? (
                        <>
                          <EyeOff className="w-3 h-3" /> Masquer
                        </>
                      ) : (
                        <>
                          <Eye className="w-3 h-3" /> Afficher
                        </>
                      )}
                    </button>

                    {confirmDeleteId === page.id ? (
                      <div className="inline-flex items-center gap-1 ml-auto">
                        <button
                          type="button"
                          onClick={() => handleDeletePage(page.id)}
                          disabled={busyPageId === page.id}
                          className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-semibold hover:bg-red-700 cursor-pointer"
                        >
                          Confirmer
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded border border-slate-300 text-[11px] text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          Annuler
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(page.id)}
                        aria-label={`Supprimer "${page.menuLabel}"`}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold text-red-700 hover:bg-red-50 ml-auto cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Supprimer
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Create / Edit Page Form */}
        <section className="xl:col-span-7 bg-white border border-slate-200 oni-theme-card p-5">
          <form onSubmit={handleSavePage} className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm sm:text-base font-bold oni-theme-primary-text">
                {editingId !== null
                  ? 'Modifier le menu & la page'
                  : 'Ajouter un menu & une page'}
              </h2>
              {editingId !== null && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Annuler l&apos;édition
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="cms-menu-label"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Libellé du menu *
                </label>
                <input
                  id="cms-menu-label"
                  type="text"
                  required
                  maxLength={40}
                  value={menuLabel}
                  onChange={(e) => setMenuLabel(e.target.value)}
                  placeholder="Ex: Procédures ONI"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[var(--oni-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="cms-menu-icon"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Icône dans le menu
                </label>
                <select
                  id="cms-menu-icon"
                  value={icon}
                  onChange={(e) => setIcon(e.target.value as CustomMenuIcon)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 bg-white focus:outline-none focus:border-[var(--oni-primary)]"
                >
                  {CUSTOM_MENU_ICON_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="cms-page-title"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Titre affiché sur la page *
                </label>
                <input
                  id="cms-page-title"
                  type="text"
                  required
                  maxLength={100}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Guide National d'Identification"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[var(--oni-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="cms-page-layout"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Disposition de la page
                </label>
                <select
                  id="cms-page-layout"
                  value={layout}
                  onChange={(e) => setLayout(e.target.value as CustomPageLayout)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 bg-white focus:outline-none focus:border-[var(--oni-primary)]"
                >
                  <option value="cards">Grille de cartes (3 colonnes)</option>
                  <option value="split">Colonnes doubles (2 colonnes)</option>
                  <option value="editorial">Sections éditoriales (lecture)</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="cms-page-subtitle"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Sous-titre / Introduction
              </label>
              <input
                id="cms-page-subtitle"
                type="text"
                maxLength={180}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Ex: Pièces requises, délais de délivrance et horaires des guichets"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#000863]"
              />
            </div>

            {/* Content Blocks Builder */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Blocs de contenu ({blocks.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setBlocks((prev) =>
                      prev.length < 12
                        ? [...prev, makeEmptyBlock(prev.length + 1)]
                        : prev
                    )
                  }
                  disabled={blocks.length >= 12}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold oni-theme-primary-text hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Ajouter un bloc
                </button>
              </div>

              {blocks.map((block, idx) => (
                <div
                  key={block.id}
                  className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-600">
                      Bloc #{idx + 1}
                    </span>
                    {blocks.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setBlocks((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[11px] font-semibold text-red-700 hover:underline cursor-pointer"
                      >
                        Retirer ce bloc
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor={`block-heading-${idx}`}
                        className="block text-[11px] font-medium text-slate-600 mb-1"
                      >
                        Titre du bloc *
                      </label>
                      <input
                        id={`block-heading-${idx}`}
                        type="text"
                        required
                        maxLength={100}
                        value={block.heading}
                        onChange={(e) =>
                          handleBlockChange(idx, 'heading', e.target.value)
                        }
                        placeholder="Ex: Première inscription"
                        className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#000863]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`block-badge-${idx}`}
                        className="block text-[11px] font-medium text-slate-600 mb-1"
                      >
                        Badge (optionnel)
                      </label>
                      <input
                        id={`block-badge-${idx}`}
                        type="text"
                        maxLength={40}
                        value={block.badge ?? ''}
                        onChange={(e) =>
                          handleBlockChange(idx, 'badge', e.target.value)
                        }
                        placeholder="Ex: Obligatoire"
                        className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#000863]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor={`block-metric-val-${idx}`}
                        className="block text-[11px] font-medium text-slate-600 mb-1"
                      >
                        Chiffre clé (optionnel)
                      </label>
                      <input
                        id={`block-metric-val-${idx}`}
                        type="text"
                        maxLength={40}
                        value={block.metricValue ?? ''}
                        onChange={(e) =>
                          handleBlockChange(idx, 'metricValue', e.target.value)
                        }
                        placeholder="Ex: 15 jours"
                        className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#000863]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`block-metric-lbl-${idx}`}
                        className="block text-[11px] font-medium text-slate-600 mb-1"
                      >
                        Libellé du chiffre (optionnel)
                      </label>
                      <input
                        id={`block-metric-lbl-${idx}`}
                        type="text"
                        maxLength={60}
                        value={block.metricLabel ?? ''}
                        onChange={(e) =>
                          handleBlockChange(idx, 'metricLabel', e.target.value)
                        }
                        placeholder="Ex: Délai moyen de retrait"
                        className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#000863]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor={`block-body-${idx}`}
                      className="block text-[11px] font-medium text-slate-600 mb-1"
                    >
                      Texte du bloc *
                    </label>
                    <textarea
                      id={`block-body-${idx}`}
                      required
                      rows={3}
                      maxLength={1200}
                      value={block.body}
                      onChange={(e) =>
                        handleBlockChange(idx, 'body', e.target.value)
                      }
                      placeholder="Saisissez le contenu détaillé affiché sur la page..."
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#000863]"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={visible}
                  onChange={(e) => setVisible(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#000863]"
                />
                <span>Afficher immédiatement dans le menu latéral</span>
              </label>

              <button
                type="submit"
                disabled={submittingPage}
                data-testid="cms-save-page-btn"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg oni-theme-accent-bg text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60 cursor-pointer"
              >
                {submittingPage ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                {editingId !== null
                  ? 'Enregistrer les modifications'
                  : 'Créer le menu et la page'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}

interface AdminDesignPanelProps {
  design: SiteDesignConfig;
  getFreshToken: () => Promise<string | null>;
  onConfigUpdated: () => Promise<void> | void;
}

export function AdminDesignPanel({
  design,
  getFreshToken,
  onConfigUpdated,
}: AdminDesignPanelProps) {
  const [draft, setDraft] = useState<SiteDesignConfig>(design);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    setDraft(design);
  }, [design]);

  const submitDesign = async (nextConfig: SiteDesignConfig, successMsg: string) => {
    setFeedback(null);
    setSaving(true);
    try {
      const token = await getFreshToken();
      if (!token) throw new Error('Session expirée. Veuillez vous reconnecter.');

      const res = await fetch('/api/admin/design', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(nextConfig),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || 'Impossible d\'enregistrer le design.');
      }
      await onConfigUpdated();
      setFeedback({ type: 'success', message: successMsg });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    void submitDesign(
      draft,
      'Le design et l\'identité visuelle du tableau de bord ont été mis à jour.'
    );
  };

  const handleReset = () => {
    const resetPayload: SiteDesignConfig = {
      ...DEFAULT_SITE_DESIGN,
      builtinMenuLabels: draft.builtinMenuLabels,
      hiddenBuiltinMenus: draft.hiddenBuiltinMenus,
    };
    setDraft(resetPayload);
    void submitDesign(
      resetPayload,
      'Le thème visuel par défaut de l\'ONI a été restauré.'
    );
  };

  const colorFields: Array<{
    key: 'primaryColor' | 'sidebarBgColor' | 'accentColor' | 'canvasBgColor';
    label: string;
    hint: string;
  }> = [
    {
      key: 'primaryColor',
      label: 'Couleur principale (titres & en-têtes)',
      hint: 'Ex: #000863',
    },
    {
      key: 'sidebarBgColor',
      label: 'Fond du menu latéral',
      hint: 'Ex: #060D42',
    },
    {
      key: 'accentColor',
      label: 'Couleur d\'accent (onglets actifs & actions)',
      hint: 'Ex: #F37321',
    },
    {
      key: 'canvasBgColor',
      label: 'Arrière-plan de la page',
      hint: 'Ex: #F5F7FB',
    },
  ];

  return (
    <form
      onSubmit={handleSave}
      className="space-y-5"
      data-testid="admin-design-panel"
    >
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl px-4 py-3 text-xs font-medium flex items-center gap-2 border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{feedback.message}</span>
        </div>
      )}

      {/* One-Click Presets */}
      <section className="bg-white border border-slate-200 oni-theme-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Palette className="w-4 h-4 oni-theme-primary-text" aria-hidden="true" />
          <h2 className="font-display text-sm sm:text-base font-bold oni-theme-primary-text">
            Thèmes prédéfinis (1 clic)
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {DESIGN_PRESETS.map((preset) => {
            const selected =
              draft.primaryColor === preset.patch.primaryColor &&
              draft.sidebarBgColor === preset.patch.sidebarBgColor &&
              draft.accentColor === preset.patch.accentColor;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, ...preset.patch }))}
                className={`text-left border rounded-xl p-3.5 transition-all cursor-pointer ${
                  selected
                    ? 'border-[var(--oni-primary)] ring-2 ring-slate-900/10 bg-slate-50'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center gap-1.5 mb-2">
                  <span
                    className="w-4 h-4 rounded-full border border-black/10"
                    style={{ backgroundColor: preset.patch.sidebarBgColor }}
                  />
                  <span
                    className="w-4 h-4 rounded-full border border-black/10"
                    style={{ backgroundColor: preset.patch.primaryColor }}
                  />
                  <span
                    className="w-4 h-4 rounded-full border border-black/10"
                    style={{ backgroundColor: preset.patch.accentColor }}
                  />
                </div>
                <div className="text-xs font-bold text-slate-900">
                  {preset.label}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {preset.description}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Identity & Typography */}
        <section className="lg:col-span-6 bg-white border border-slate-200 oni-theme-card p-5 space-y-4">
          <h2 className="font-display text-sm sm:text-base font-bold oni-theme-primary-text">
            Identité, Bandeau &amp; Typographie
          </h2>

          <div>
            <label
              htmlFor="design-app-title"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Nom du portail (en-tête &amp; menu)
            </label>
            <input
              id="design-app-title"
              type="text"
              required
              maxLength={60}
              value={draft.appTitle}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, appTitle: e.target.value }))
              }
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#000863]"
            />
          </div>

          <div>
            <label
              htmlFor="design-app-subtitle"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Sous-titre institutionnel
            </label>
            <input
              id="design-app-subtitle"
              type="text"
              required
              maxLength={80}
              value={draft.appSubtitle}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, appSubtitle: e.target.value }))
              }
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#000863]"
            />
          </div>

          <div>
            <label
              htmlFor="design-banner-msg"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Bandeau d&apos;information (affiché en haut si rempli)
            </label>
            <input
              id="design-banner-msg"
              type="text"
              maxLength={220}
              value={draft.bannerMessage}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, bannerMessage: e.target.value }))
              }
              placeholder="Ex: Campagne nationale d'enrôlement ouverte du lundi au samedi."
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#000863]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="design-font-family"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Police de caractères
              </label>
              <select
                id="design-font-family"
                value={draft.fontFamily}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    fontFamily: e.target.value as DesignFontFamily,
                  }))
                }
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 bg-white focus:outline-none focus:border-[#000863]"
              >
                <option value="plus-jakarta">Plus Jakarta Sans (Standard)</option>
                <option value="outfit">Outfit (Moderne)</option>
                <option value="system">Système (Classique)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="design-card-radius"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Style des cartes &amp; blocs
              </label>
              <select
                id="design-card-radius"
                value={draft.cardRadius}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    cardRadius: e.target.value as DesignCardRadius,
                  }))
                }
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 bg-white focus:outline-none focus:border-[#000863]"
              >
                <option value="sharp">Angulaire (6px)</option>
                <option value="rounded">Équilibré (12px)</option>
                <option value="soft">Doux (20px)</option>
              </select>
            </div>
          </div>
        </section>

        {/* Custom Colors */}
        <section className="lg:col-span-6 bg-white border border-slate-200 oni-theme-card p-5 space-y-4">
          <h2 className="font-display text-sm sm:text-base font-bold oni-theme-primary-text">
            Couleurs personnalisées
          </h2>

          <div className="space-y-3">
            {colorFields.map((field) => (
              <div
                key={field.key}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border border-slate-200 rounded-xl p-3 bg-slate-50/70"
              >
                <div>
                  <label
                    htmlFor={`color-hex-${field.key}`}
                    className="block text-xs font-semibold text-slate-800"
                  >
                    {field.label}
                  </label>
                  <span className="text-[11px] text-slate-500">{field.hint}</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label={field.label}
                    value={draft[field.key]}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        [field.key]: e.target.value.toUpperCase(),
                      }))
                    }
                    className="w-9 h-8 rounded border border-slate-300 bg-white cursor-pointer"
                  />
                  <input
                    id={`color-hex-${field.key}`}
                    type="text"
                    maxLength={7}
                    value={draft[field.key]}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        [field.key]: e.target.value.toUpperCase(),
                      }))
                    }
                    className="w-24 font-mono-num bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-[#000863]"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={handleReset}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-60"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Réinitialiser par défaut
            </button>

            <button
              type="submit"
              disabled={saving}
              data-testid="cms-save-design-btn"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg oni-theme-accent-bg text-white text-xs font-semibold hover:opacity-95 cursor-pointer disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              Enregistrer le design
            </button>
          </div>
        </section>
      </div>
    </form>
  );
}
