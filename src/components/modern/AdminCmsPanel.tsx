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
  Search,
  Trash2,
  Type,
} from 'lucide-react';
import {
  DASHBOARD_TEMPLATES,
  DASHBOARD_TEXT_CATALOG,
  DEFAULT_SECTION_TEXTS,
  DEFAULT_SITE_DESIGN,
  type BuiltinMenuKey,
  type CustomMenuIcon,
  type CustomPageBlock,
  type CustomPageDto,
  type CustomPageLayout,
  type DashboardSectionTextKey,
  type DashboardTemplateMeta,
  type DashboardTextGroup,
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
      <section className="oni-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold oni-heading">
              Menus principaux du tableau de bord
            </h2>
            <p className="text-xs oni-muted mt-0.5">
              Renommez les rubriques principales ou masquez celles dont vous n&apos;avez pas besoin.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSaveBuiltins}
            disabled={savingBuiltins}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg oni-theme-primary-bg text-xs font-semibold hover:opacity-95 disabled:opacity-60 cursor-pointer shrink-0"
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
                className="oni-surface-sub rounded-xl p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={`builtin-label-${item.key}`}
                    className="text-[11px] font-semibold oni-muted"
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
                  className="w-full oni-input rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--oni-primary)]"
                />
              </div>
            );
          })}
        </div>
      </section>

      {/* Custom Pages List + Create/Edit Form */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Pages List */}
        <section className="xl:col-span-5 oni-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold oni-heading">
                Pages &amp; Menus personnalisés ({pages.length})
              </h2>
              <p className="text-xs oni-muted mt-0.5">
                Chaque page visible crée automatiquement un lien dans le menu latéral.
              </p>
            </div>
            {editingId !== null && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold oni-heading hover:underline cursor-pointer"
              >
                + Nouvelle page
              </button>
            )}
          </div>

          {pages.length === 0 ? (
            <div className="border border-dashed border-[var(--oni-border)] rounded-xl p-6 text-center text-xs oni-muted">
              Aucune page personnalisée pour le moment. Utilisez le formulaire à droite pour ajouter un nouveau menu et sa page.
            </div>
          ) : (
            <div className="space-y-2.5">
              {pages.map((page, index) => (
                <div
                  key={page.id}
                  className={`border rounded-xl p-3.5 transition-colors ${
                    editingId === page.id
                      ? 'border-[var(--oni-primary)] oni-surface-sub'
                      : 'border-[var(--oni-border)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg oni-surface-sub oni-heading flex items-center justify-center shrink-0 mt-0.5">
                        <CustomMenuIconGlyph icon={page.icon} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-xs oni-heading truncate">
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
                        <div className="text-[11px] oni-muted truncate mt-0.5">
                          {page.title}
                        </div>
                        <div className="text-[10px] oni-muted opacity-80 mt-0.5">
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
                        className="p-1.5 rounded border border-[var(--oni-border)] oni-muted hover:opacity-80 disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMovePage(index, 1)}
                        disabled={index === pages.length - 1 || busyPageId === page.id}
                        aria-label={`Descendre "${page.menuLabel}"`}
                        className="p-1.5 rounded border border-[var(--oni-border)] oni-muted hover:opacity-80 disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 mt-3 pt-2.5 border-t border-[var(--oni-border)]">
                    {page.visible && (
                      <button
                        type="button"
                        onClick={() => onPreviewPage(page.slug)}
                        className="px-2.5 py-1 rounded border border-[var(--oni-border)] text-[11px] font-semibold oni-heading hover:opacity-85 cursor-pointer"
                      >
                        Ouvrir la page
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleEditPage(page)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--oni-border)] text-[11px] font-semibold oni-heading hover:opacity-85 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      Modifier
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTogglePageVisibility(page)}
                      disabled={busyPageId === page.id}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--oni-border)] text-[11px] font-semibold oni-heading hover:opacity-85 cursor-pointer"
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
                          className="px-2 py-1 rounded border border-[var(--oni-border)] text-[11px] oni-muted hover:opacity-85 cursor-pointer"
                        >
                          Annuler
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(page.id)}
                        aria-label={`Supprimer "${page.menuLabel}"`}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold text-red-500 hover:bg-red-500/10 ml-auto cursor-pointer"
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
        <section className="xl:col-span-7 oni-card p-5">
          <form onSubmit={handleSavePage} className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm sm:text-base font-bold oni-heading">
                {editingId !== null
                  ? 'Modifier le menu & la page'
                  : 'Ajouter un menu & une page'}
              </h2>
              {editingId !== null && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold oni-muted hover:opacity-80 cursor-pointer"
                >
                  Annuler l&apos;édition
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="cms-menu-label"
                  className="block text-xs font-semibold oni-heading mb-1"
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
                  className="w-full oni-input rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[var(--oni-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="cms-menu-icon"
                  className="block text-xs font-semibold oni-heading mb-1"
                >
                  Icône dans le menu
                </label>
                <select
                  id="cms-menu-icon"
                  value={icon}
                  onChange={(e) => setIcon(e.target.value as CustomMenuIcon)}
                  className="w-full oni-input rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[var(--oni-primary)]"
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
                  className="block text-xs font-semibold oni-heading mb-1"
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
                  className="w-full oni-input rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[var(--oni-primary)]"
                />
              </div>

              <div>
                <label
                  htmlFor="cms-page-layout"
                  className="block text-xs font-semibold oni-heading mb-1"
                >
                  Disposition de la page
                </label>
                <select
                  id="cms-page-layout"
                  value={layout}
                  onChange={(e) => setLayout(e.target.value as CustomPageLayout)}
                  className="w-full oni-input rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[var(--oni-primary)]"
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
                className="block text-xs font-semibold oni-heading mb-1"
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
                className="w-full oni-input rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[var(--oni-primary)]"
              />
            </div>

            {/* Content Blocks Builder */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold oni-heading">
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
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--oni-border)] text-xs font-semibold oni-heading hover:opacity-85 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Ajouter un bloc
                </button>
              </div>

              {blocks.map((block, idx) => (
                <div
                  key={block.id}
                  className="oni-surface-sub rounded-xl p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold oni-muted">
                      Bloc #{idx + 1}
                    </span>
                    {blocks.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setBlocks((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-[11px] font-semibold text-red-500 hover:underline cursor-pointer"
                      >
                        Retirer ce bloc
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor={`block-heading-${idx}`}
                        className="block text-[11px] font-medium oni-muted mb-1"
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
                        className="w-full oni-input rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--oni-primary)]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`block-badge-${idx}`}
                        className="block text-[11px] font-medium oni-muted mb-1"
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
                        className="w-full oni-input rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--oni-primary)]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor={`block-metric-val-${idx}`}
                        className="block text-[11px] font-medium oni-muted mb-1"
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
                        className="w-full oni-input rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--oni-primary)]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`block-metric-lbl-${idx}`}
                        className="block text-[11px] font-medium oni-muted mb-1"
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
                        className="w-full oni-input rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--oni-primary)]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor={`block-body-${idx}`}
                      className="block text-[11px] font-medium oni-muted mb-1"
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
                      className="w-full oni-input rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--oni-primary)]"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--oni-border)]">
              <label className="inline-flex items-center gap-2 text-xs font-medium oni-heading cursor-pointer">
                <input
                  type="checkbox"
                  checked={visible}
                  onChange={(e) => setVisible(e.target.checked)}
                  className="w-4 h-4 rounded accent-[var(--oni-primary)]"
                />
                <span>Afficher immédiatement dans le menu latéral</span>
              </label>

              <button
                type="submit"
                disabled={submittingPage}
                data-testid="cms-save-page-btn"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg oni-theme-accent-bg text-xs font-semibold hover:opacity-95 disabled:opacity-60 cursor-pointer"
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
  pages?: CustomPageDto[];
  getFreshToken: () => Promise<string | null>;
  onConfigUpdated: () => Promise<void> | void;
  onOpenMenusTab?: () => void;
}

function TemplateMiniPreview({
  template,
}: {
  template: DashboardTemplateMeta;
}) {
  const kpiColors =
    template.kpiStyle === 'solid-colorblock'
      ? ['#1D4ED8', '#8B5CF6', '#0EA5E9', '#FB923C']
      : template.kpiStyle === 'border-glow'
      ? ['#10B981', '#3B82F6', '#F59E0B', '#06B6D4']
      : null;

  return (
    <div
      className="w-full h-24 rounded-lg overflow-hidden border flex text-[0px]"
      style={{
        backgroundColor: template.patch.canvasBgColor,
        borderColor: template.isDark
          ? 'rgba(56, 189, 248, 0.28)'
          : 'rgba(15, 23, 42, 0.12)',
      }}
      aria-hidden="true"
    >
      {/* Mini Sidebar */}
      <div
        className="w-8 h-full p-1.5 flex flex-col gap-1 shrink-0 border-r"
        style={{
          backgroundColor: template.patch.sidebarBgColor,
          borderColor: template.isDark
            ? 'rgba(255,255,255,0.08)'
            : 'rgba(148,163,184,0.2)',
        }}
      >
        <div
          className="w-3 h-3 rounded-sm mb-1"
          style={{ backgroundColor: template.patch.accentColor }}
        />
        <div
          className="h-1.5 w-full rounded-xs"
          style={{ backgroundColor: template.patch.accentColor }}
        />
        <div
          className="h-1 w-4/5 rounded-xs opacity-45"
          style={{
            backgroundColor: template.id === 'donezo-emerald' ? '#334155' : '#FFFFFF',
          }}
        />
        <div
          className="h-1 w-3/5 rounded-xs opacity-30"
          style={{
            backgroundColor: template.id === 'donezo-emerald' ? '#334155' : '#FFFFFF',
          }}
        />
      </div>

      {/* Mini Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mini Header */}
        <div
          className="h-3.5 px-2 flex items-center justify-between border-b shrink-0"
          style={{
            backgroundColor:
              template.headerStyle === 'vivid-banner'
                ? '#2563EB'
                : template.surfaceBg,
            borderColor: template.borderColor,
          }}
        >
          <div
            className="h-1 w-10 rounded-xs"
            style={{
              backgroundColor:
                template.headerStyle === 'vivid-banner'
                  ? '#FFFFFF'
                  : template.textPrimary,
              opacity: 0.7,
            }}
          />
          <div
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: template.patch.accentColor }}
          />
        </div>

        {/* Mini KPI Row + Charts */}
        <div className="flex-1 p-1.5 flex flex-col gap-1.5">
          <div className="grid grid-cols-4 gap-1 h-5">
            {[0, 1, 2, 3].map((idx) => {
              let bg = template.surfaceBg;
              let border = template.borderColor;
              if (template.kpiStyle === 'hero-dark' && idx === 0) {
                bg = '#171717';
                border = '#27272A';
              } else if (template.kpiStyle === 'hero-emerald' && idx === 0) {
                bg = '#15803D';
                border = '#166534';
              } else if (template.kpiStyle === 'solid-colorblock' && kpiColors) {
                bg = kpiColors[idx];
                border = kpiColors[idx];
              } else if (template.kpiStyle === 'border-glow' && kpiColors) {
                border = kpiColors[idx];
              }
              return (
                <div
                  key={idx}
                  className="rounded-xs border p-0.5 flex flex-col justify-between"
                  style={{ backgroundColor: bg, borderColor: border }}
                >
                  <div
                    className="h-0.5 w-3 rounded-xs opacity-60"
                    style={{
                      backgroundColor:
                        (idx === 0 &&
                          (template.kpiStyle === 'hero-dark' ||
                            template.kpiStyle === 'hero-emerald')) ||
                        template.kpiStyle === 'solid-colorblock'
                          ? '#FFFFFF'
                          : template.textMuted,
                    }}
                  />
                  <div
                    className="h-1 w-4 rounded-xs"
                    style={{
                      backgroundColor:
                        (idx === 0 &&
                          (template.kpiStyle === 'hero-dark' ||
                            template.kpiStyle === 'hero-emerald')) ||
                        template.kpiStyle === 'solid-colorblock'
                          ? '#FFFFFF'
                          : template.textPrimary,
                    }}
                  />
                </div>
              );
            })}
          </div>

          <div className="flex-1 grid grid-cols-3 gap-1">
            <div
              className="col-span-2 rounded-xs border p-1 flex items-end gap-0.5"
              style={{
                backgroundColor: template.surfaceBg,
                borderColor: template.borderColor,
              }}
            >
              {[50, 80, 65, 95, 70].map((h, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-t-xs"
                  style={{
                    height: `${h}%`,
                    backgroundColor:
                      i % 2 === 0
                        ? template.chartColors.femme
                        : template.chartColors.homme,
                  }}
                />
              ))}
            </div>
            <div
              className="rounded-xs border flex items-center justify-center"
              style={{
                backgroundColor: template.surfaceBg,
                borderColor: template.borderColor,
              }}
            >
              <div
                className="w-5 h-5 rounded-full border-[3px]"
                style={{
                  borderColor: template.chartColors.femme,
                  borderTopColor: template.chartColors.homme,
                  borderRightColor: template.chartColors.delivered,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminDesignPanel({
  design,
  pages = [],
  getFreshToken,
  onConfigUpdated,
  onOpenMenusTab,
}: AdminDesignPanelProps) {
  const [draft, setDraft] = useState<SiteDesignConfig>(design);
  const [saving, setSaving] = useState(false);
  const [textGroup, setTextGroup] = useState<DashboardTextGroup>('menus');
  const [textSearch, setTextSearch] = useState('');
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

  const handleSelectTemplate = (template: DashboardTemplateMeta) => {
    const nextConfig: SiteDesignConfig = {
      ...draft,
      ...template.patch,
    };
    setDraft(nextConfig);
    void submitDesign(
      nextConfig,
      `Modèle « ${template.label} » appliqué et enregistré.`
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    void submitDesign(
      draft,
      'Le design, les titres et les sous-titres du portail ont été mis à jour.'
    );
  };

  const handleReset = () => {
    const resetPayload: SiteDesignConfig = {
      ...DEFAULT_SITE_DESIGN,
      builtinMenuLabels: draft.builtinMenuLabels,
      builtinMenuSubtitles: draft.builtinMenuSubtitles,
      hiddenBuiltinMenus: draft.hiddenBuiltinMenus,
      sectionTexts: draft.sectionTexts,
    };
    setDraft(resetPayload);
    void submitDesign(
      resetPayload,
      'Le modèle et thème visuel par défaut de l\'ONI ont été restaurés.'
    );
  };

  const handleResetTexts = () => {
    const nextConfig: SiteDesignConfig = {
      ...draft,
      builtinMenuLabels: { ...DEFAULT_SITE_DESIGN.builtinMenuLabels },
      builtinMenuSubtitles: { ...DEFAULT_SITE_DESIGN.builtinMenuSubtitles },
      sectionTexts: { ...DEFAULT_SECTION_TEXTS },
    };
    setDraft(nextConfig);
    void submitDesign(
      nextConfig,
      'Tous les titres et sous-titres des menus, parties et diagrammes ont été réinitialisés.'
    );
  };

  const updateSectionText = (
    key: DashboardSectionTextKey,
    field: 'title' | 'subtitle',
    value: string
  ) => {
    setDraft((prev) => ({
      ...prev,
      sectionTexts: {
        ...prev.sectionTexts,
        [key]: {
          ...prev.sectionTexts[key],
          [field]: value,
        },
      },
    }));
  };

  const colorFields: Array<{
    key: 'primaryColor' | 'sidebarBgColor' | 'accentColor' | 'canvasBgColor';
    label: string;
    hint: string;
  }> = [
    {
      key: 'primaryColor',
      label: 'Couleur principale (titres & boutons)',
      hint: 'Ex: #000863',
    },
    {
      key: 'sidebarBgColor',
      label: 'Fond du menu latéral',
      hint: 'Ex: #060D42 ou #F8FAFC',
    },
    {
      key: 'accentColor',
      label: 'Couleur d\'accent (onglets actifs & actions)',
      hint: 'Ex: #F37321',
    },
    {
      key: 'canvasBgColor',
      label: 'Arrière-plan de la page',
      hint: 'Ex: #F5F7FB ou #050B18',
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

      {/* Dashboard Templates Gallery */}
      <section className="oni-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 oni-heading" aria-hidden="true" />
              <h2 className="font-display text-sm sm:text-base font-bold oni-heading">
                Modèles de Tableau de Bord (Templates)
              </h2>
            </div>
            <p className="text-xs oni-muted mt-0.5">
              Choisissez un modèle complet (mise en page des KPI, palette graphique, menu et ambiance). L&apos;application est instantanée.
            </p>
          </div>
          {saving && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold oni-muted shrink-0">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Application...
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {DASHBOARD_TEMPLATES.map((template) => {
            const selected = draft.dashboardTemplate === template.id;
            return (
              <button
                key={template.id}
                type="button"
                disabled={saving}
                data-testid={`template-card-${template.id}`}
                aria-pressed={selected}
                onClick={() => handleSelectTemplate(template)}
                className={`text-left border rounded-xl p-3.5 transition-all cursor-pointer space-y-3 oni-surface-sub ${
                  selected
                    ? 'ring-2 ring-[var(--oni-accent)] border-[var(--oni-accent)]'
                    : 'hover:opacity-90'
                }`}
              >
                <TemplateMiniPreview template={template} />

                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold oni-heading">
                        {template.label}
                      </span>
                      <span className="text-[10px] font-medium oni-muted">
                        · {template.subtitle} ({template.modeLabel})
                      </span>
                    </div>
                    <p className="text-[11px] oni-muted mt-1 leading-snug">
                      {template.description}
                    </p>
                  </div>

                  {selected && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md oni-theme-accent-bg text-[10px] font-bold shrink-0">
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      Actif
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Identity & Typography */}
        <section className="lg:col-span-6 oni-card p-5 space-y-4">
          <h2 className="font-display text-sm sm:text-base font-bold oni-heading">
            Identité, Bandeau &amp; Typographie
          </h2>

          <div>
            <label
              htmlFor="design-app-title"
              className="block text-xs font-semibold oni-heading mb-1"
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
              className="w-full oni-input rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[var(--oni-accent)]"
            />
          </div>

          <div>
            <label
              htmlFor="design-app-subtitle"
              className="block text-xs font-semibold oni-heading mb-1"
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
              className="w-full oni-input rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[var(--oni-accent)]"
            />
          </div>

          <div>
            <label
              htmlFor="design-banner-msg"
              className="block text-xs font-semibold oni-heading mb-1"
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
              className="w-full oni-input rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[var(--oni-accent)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="design-font-family"
                className="block text-xs font-semibold oni-heading mb-1"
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
                className="w-full oni-input rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[var(--oni-accent)]"
              >
                <option value="plus-jakarta">Plus Jakarta Sans (Standard)</option>
                <option value="outfit">Outfit (Moderne)</option>
                <option value="system">Système (Classique)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="design-card-radius"
                className="block text-xs font-semibold oni-heading mb-1"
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
                className="w-full oni-input rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[var(--oni-accent)]"
              >
                <option value="sharp">Angulaire (6px)</option>
                <option value="rounded">Équilibré (12px)</option>
                <option value="soft">Doux (20px)</option>
              </select>
            </div>
          </div>
        </section>

        {/* Custom Colors */}
        <section className="lg:col-span-6 oni-card p-5 space-y-4">
          <h2 className="font-display text-sm sm:text-base font-bold oni-heading">
            Couleurs personnalisées
          </h2>

          <div className="space-y-3">
            {colorFields.map((field) => (
              <div
                key={field.key}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 oni-surface-sub rounded-xl p-3"
              >
                <div>
                  <label
                    htmlFor={`color-hex-${field.key}`}
                    className="block text-xs font-semibold oni-heading"
                  >
                    {field.label}
                  </label>
                  <span className="text-[11px] oni-muted">{field.hint}</span>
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
                    className="w-9 h-8 rounded border oni-input cursor-pointer"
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
                    className="w-24 font-mono-num oni-input rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--oni-accent)]"
                  />
                </div>
              </div>
            ))}
          </div>

          <div
            className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t"
            style={{ borderColor: 'var(--oni-border)' }}
          >
            <button
              type="button"
              onClick={handleReset}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg oni-surface-sub text-xs font-semibold oni-heading hover:opacity-85 cursor-pointer disabled:opacity-60"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Réinitialiser par défaut
            </button>

            <button
              type="submit"
              disabled={saving}
              data-testid="cms-save-design-btn"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg oni-theme-accent-bg text-xs font-semibold hover:opacity-95 cursor-pointer disabled:opacity-60"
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

      {/* Customizable Titles & Subtitles for Every Menu, Part & Diagram */}
      <section
        data-testid="design-texts-editor"
        className="oni-card p-5 space-y-4"
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold oni-heading flex items-center gap-2">
              <Type className="w-4 h-4 text-[var(--oni-accent)]" aria-hidden="true" />
              Titres &amp; Sous-titres (Menus, Parties &amp; Diagrammes)
            </h2>
            <p className="text-xs oni-muted mt-0.5">
              Personnalisez le titre et le sous-titre de chaque menu, carte KPI, tableau, carte géographique et diagramme.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetTexts}
              disabled={saving}
              data-testid="design-reset-texts-btn"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg oni-surface-sub text-xs font-semibold oni-heading hover:opacity-85 cursor-pointer disabled:opacity-60"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Réinitialiser les textes
            </button>
            <button
              type="submit"
              disabled={saving}
              data-testid="design-save-texts-btn"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg oni-theme-accent-bg text-xs font-semibold hover:opacity-95 cursor-pointer disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              Enregistrer
            </button>
          </div>
        </div>

        {/* Group Filter Tabs + Search */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div
            role="tablist"
            aria-label="Catégories de titres et sous-titres"
            className="flex flex-wrap items-center gap-1 oni-surface-sub p-1 rounded-lg"
          >
            {(
              [
                { id: 'menus', label: 'Menus & Navigation' },
                { id: 'inscriptions', label: 'Vue Globale' },
                { id: 'livraison', label: 'Production & Livraison' },
                { id: 'bureaus', label: 'Réseau des Bureaux' },
              ] as Array<{ id: DashboardTextGroup; label: string }>
            ).map((grp) => {
              const selected = textGroup === grp.id && textSearch.trim() === '';
              return (
                <button
                  key={grp.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-testid={`design-text-group-${grp.id}`}
                  onClick={() => {
                    setTextGroup(grp.id);
                    setTextSearch('');
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    selected
                      ? 'oni-theme-primary-bg'
                      : 'oni-muted hover:opacity-80'
                  }`}
                >
                  {grp.label}
                </button>
              );
            })}
          </div>

          <div className="relative min-w-[240px]">
            <Search
              className="w-3.5 h-3.5 oni-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={textSearch}
              onChange={(e) => setTextSearch(e.target.value)}
              placeholder="Rechercher un titre ou diagramme..."
              aria-label="Rechercher un titre ou diagramme"
              data-testid="design-texts-search"
              className="w-full oni-input rounded-lg pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[var(--oni-accent)]"
            />
          </div>
        </div>

        {/* Builtin Menus Editor (shown under Menus group or when search matches) */}
        {(textGroup === 'menus' || textSearch.trim() !== '') && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {(
                [
                  { key: 'inscriptions', name: 'Menu 1 · Vue Globale' },
                  { key: 'livraison', name: 'Menu 2 · Production & Livraison' },
                  { key: 'bureaus', name: 'Menu 3 · Réseau des Bureaux' },
                ] as Array<{ key: BuiltinMenuKey; name: string }>
              )
                .filter((m) => {
                  const q = textSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    m.name.toLowerCase().includes(q) ||
                    draft.builtinMenuLabels[m.key].toLowerCase().includes(q) ||
                    draft.builtinMenuSubtitles[m.key].toLowerCase().includes(q)
                  );
                })
                .map((m) => (
                  <div
                    key={m.key}
                    className="oni-surface-sub rounded-xl p-3.5 space-y-2.5"
                  >
                    <div className="text-[11px] font-semibold oni-muted">
                      Menu principal · {m.name}
                    </div>
                    <div>
                      <label
                        htmlFor={`menu-title-${m.key}`}
                        className="block text-[11px] font-semibold oni-heading mb-1"
                      >
                        Titre du menu
                      </label>
                      <input
                        id={`menu-title-${m.key}`}
                        data-testid={`menu-title-${m.key}`}
                        type="text"
                        required
                        maxLength={40}
                        value={draft.builtinMenuLabels[m.key]}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            builtinMenuLabels: {
                              ...prev.builtinMenuLabels,
                              [m.key]: e.target.value,
                            },
                          }))
                        }
                        className="w-full oni-input rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--oni-accent)]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`menu-subtitle-${m.key}`}
                        className="block text-[11px] font-semibold oni-heading mb-1"
                      >
                        Sous-titre du menu
                      </label>
                      <input
                        id={`menu-subtitle-${m.key}`}
                        data-testid={`menu-subtitle-${m.key}`}
                        type="text"
                        maxLength={80}
                        value={draft.builtinMenuSubtitles[m.key]}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            builtinMenuSubtitles: {
                              ...prev.builtinMenuSubtitles,
                              [m.key]: e.target.value,
                            },
                          }))
                        }
                        placeholder="Sous-titre discret sous le menu"
                        className="w-full oni-input rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--oni-accent)]"
                      />
                    </div>
                  </div>
                ))}
            </div>

            {pages.length > 0 && textSearch.trim() === '' && (
              <div className="oni-surface-sub rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="text-xs oni-muted">
                  <strong className="oni-heading">{pages.length} page(s) personnalisée(s)</strong>{' '}
                  ({pages.map((p) => p.menuLabel).join(', ')}) — modifiez leurs titres et sous-titres dans l&apos;onglet Menus &amp; Pages.
                </div>
                {onOpenMenusTab && (
                  <button
                    type="button"
                    onClick={onOpenMenusTab}
                    className="px-3 py-1.5 rounded-lg oni-card text-xs font-semibold oni-heading hover:opacity-85 cursor-pointer shrink-0"
                  >
                    Ouvrir Menus &amp; Pages
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Section / KPI / Diagram / Map / Table Catalog */}
        {(() => {
          const q = textSearch.trim().toLowerCase();
          const items = DASHBOARD_TEXT_CATALOG.filter((item) => {
            if (!q) return item.group === textGroup;
            const pair = draft.sectionTexts[item.key];
            return (
              item.label.toLowerCase().includes(q) ||
              item.kind.toLowerCase().includes(q) ||
              pair.title.toLowerCase().includes(q) ||
              pair.subtitle.toLowerCase().includes(q)
            );
          });

          if (items.length === 0 && textGroup !== 'menus') {
            return (
              <div className="oni-surface-sub rounded-xl p-6 text-center text-xs oni-muted">
                Aucun élément trouvé pour « {textSearch} ».
              </div>
            );
          }

          return (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {items.map((item) => {
                const pair = draft.sectionTexts[item.key];
                return (
                  <div
                    key={item.key}
                    className="oni-surface-sub rounded-xl p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold oni-muted truncate">
                        {item.kind} · {item.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label
                          htmlFor={`section-title-${item.key}`}
                          className="block text-[11px] font-semibold oni-heading mb-1"
                        >
                          Titre
                        </label>
                        <input
                          id={`section-title-${item.key}`}
                          data-testid={`text-title-${item.key}`}
                          type="text"
                          required
                          maxLength={90}
                          value={pair.title}
                          onChange={(e) =>
                            updateSectionText(item.key, 'title', e.target.value)
                          }
                          className="w-full oni-input rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--oni-accent)]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`section-subtitle-${item.key}`}
                          className="block text-[11px] font-semibold oni-heading mb-1"
                        >
                          Sous-titre
                        </label>
                        <input
                          id={`section-subtitle-${item.key}`}
                          data-testid={`text-subtitle-${item.key}`}
                          type="text"
                          maxLength={140}
                          value={pair.subtitle}
                          onChange={(e) =>
                            updateSectionText(item.key, 'subtitle', e.target.value)
                          }
                          placeholder={item.subtitlePlaceholder || 'Sous-titre descriptif'}
                          className="w-full oni-input rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-[var(--oni-accent)]"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}
      </section>
    </form>
  );
}
