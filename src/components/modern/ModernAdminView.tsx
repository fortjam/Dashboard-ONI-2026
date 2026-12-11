import React, { useEffect, useState } from 'react';
import {
  ClipboardList,
  Database,
  LayoutTemplate,
  LogOut,
  Palette,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { LivraisonImportPanel } from './LivraisonImportPanel';
import { BureauImportPanel } from './BureauImportPanel';
import { AdminDesignPanel, AdminMenusPagesPanel } from './AdminCmsPanel';
import { AdminUsersPanel } from './AdminUsersPanel';
import type { OperatorUser } from '../../context/AuthContext';
import type { CustomPageDto, SiteDesignConfig } from '../../utils/siteConfig';

export type AdminSectionTab = 'imports' | 'menus' | 'design' | 'users';

interface ModernAdminViewProps {
  user: OperatorUser;
  hasEnvAdmin?: boolean;
  initialTab?: AdminSectionTab;
  design: SiteDesignConfig;
  pages: CustomPageDto[];
  getFreshToken: () => Promise<string | null>;
  onOpenOperatorModal: () => void;
  onImportSuccess: () => Promise<void> | void;
  onConfigUpdated: () => Promise<void> | void;
  onPreviewPage: (slug: string) => void;
  onLogout: () => Promise<void> | void;
  onResetAdmin: () => Promise<{
    ok: boolean;
    needsInitialAdmin: boolean;
    hasEnvAdmin: boolean;
    error?: string;
  }>;
}

export function ModernAdminView({
  user,
  hasEnvAdmin = false,
  initialTab = 'imports',
  design,
  pages,
  getFreshToken,
  onOpenOperatorModal,
  onImportSuccess,
  onConfigUpdated,
  onPreviewPage,
  onLogout,
  onResetAdmin,
}: ModernAdminViewProps) {
  const isAdmin = user.role === 'admin';
  const [activeTab, setActiveTab] = useState<AdminSectionTab>(
    initialTab !== 'imports' && !isAdmin ? 'imports' : initialTab
  );

  useEffect(() => {
    setActiveTab(initialTab !== 'imports' && !isAdmin ? 'imports' : initialTab);
  }, [initialTab, isAdmin]);

  const tabs: Array<{
    id: AdminSectionTab;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'imports',
      label: 'Importation Données',
      icon: <Database className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
    },
    ...(isAdmin
      ? [
          {
            id: 'menus' as const,
            label: `Menus & Pages (${pages.length})`,
            icon: <LayoutTemplate className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'design' as const,
            label: 'Design & Apparence',
            icon: <Palette className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'users' as const,
            label: 'Comptes',
            icon: <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5" data-testid="modern-admin-view">
      {/* Admin Session Header */}
      <section className="oni-card p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl oni-theme-primary-bg flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[var(--oni-accent)]" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-base sm:text-lg font-bold oni-heading">
                Administration · Données, Menus &amp; Design
              </h1>
              <p className="text-xs oni-muted mt-0.5 flex flex-wrap items-center gap-2">
                <span>
                  Connecté en tant que{' '}
                  <strong className="oni-heading">
                    {user.name ? `${user.name} (${user.email})` : user.email}
                  </strong>
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    isAdmin
                      ? 'oni-theme-primary-bg'
                      : 'oni-surface-sub oni-heading'
                  }`}
                >
                  {isAdmin ? 'Administrateur' : 'Opérateur'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenOperatorModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg oni-surface-sub oni-heading hover:opacity-85 text-xs font-semibold transition-colors cursor-pointer"
            >
              <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
              Saisie manuelle &amp; Audit
            </button>

            <button
              type="button"
              onClick={onLogout}
              data-testid="admin-logout-btn"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg oni-surface-sub oni-muted hover:opacity-85 text-xs font-semibold transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Déconnexion
            </button>
          </div>
        </div>

        {/* Admin Section Tabs */}
        <div
          role="tablist"
          aria-label="Sections d'administration"
          className="flex flex-wrap items-center gap-2 pt-3 border-t"
          style={{ borderColor: 'var(--oni-border)' }}
        >
          {tabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                data-testid={`admin-tab-${tab.id}`}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  selected
                    ? 'oni-theme-primary-bg'
                    : 'oni-surface-sub oni-muted hover:opacity-85'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {activeTab === 'imports' && (
        <div className="space-y-5">
          <LivraisonImportPanel
            isAuthenticated={true}
            getFreshToken={getFreshToken}
            onRequireSignIn={onOpenOperatorModal}
            onImportSuccess={onImportSuccess}
          />
          <BureauImportPanel
            isAuthenticated={true}
            getFreshToken={getFreshToken}
            onRequireSignIn={onOpenOperatorModal}
            onImportSuccess={onImportSuccess}
          />
        </div>
      )}

      {activeTab === 'menus' && isAdmin && (
        <AdminMenusPagesPanel
          design={design}
          pages={pages}
          getFreshToken={getFreshToken}
          onConfigUpdated={onConfigUpdated}
          onPreviewPage={onPreviewPage}
        />
      )}

      {activeTab === 'design' && isAdmin && (
        <AdminDesignPanel
          design={design}
          pages={pages}
          getFreshToken={getFreshToken}
          onConfigUpdated={onConfigUpdated}
          onOpenMenusTab={() => setActiveTab('menus')}
        />
      )}

      {activeTab === 'users' && isAdmin && (
        <AdminUsersPanel
          currentUser={user}
          hasEnvAdmin={hasEnvAdmin}
          getFreshToken={getFreshToken}
          onResetAdmin={onResetAdmin}
        />
      )}
    </div>
  );
}
