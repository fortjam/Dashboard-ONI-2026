import React from 'react';
import { Edit3 } from 'lucide-react';
import type { CustomPageDto } from '../../utils/siteConfig';
import { CustomMenuIconGlyph } from './CustomMenuIconBadge';

interface CustomPageViewProps {
  page: CustomPageDto;
  isAuthenticated: boolean;
  onEditInAdmin: () => void;
}

export function CustomPageView({
  page,
  isAuthenticated,
  onEditInAdmin,
}: CustomPageViewProps) {
  const formattedDate = page.updatedAt
    ? new Date(page.updatedAt).toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '';

  return (
    <div className="space-y-5" data-testid={`custom-page-${page.slug}`}>
      {/* Page Hero */}
      <section className="oni-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl oni-theme-primary-bg flex items-center justify-center shrink-0">
            <CustomMenuIconGlyph icon={page.icon} className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold oni-theme-accent-bg">
                {page.menuLabel}
              </span>
              {formattedDate && (
                <span className="text-[11px] oni-muted">
                  Mis à jour le {formattedDate}
                </span>
              )}
            </div>
            <h1 className="font-display text-lg sm:text-xl font-bold oni-heading mt-1.5">
              {page.title}
            </h1>
            {page.subtitle && (
              <p className="text-xs sm:text-sm oni-muted mt-1 leading-relaxed">
                {page.subtitle}
              </p>
            )}
          </div>
        </div>

        {isAuthenticated && (
          <button
            type="button"
            onClick={onEditInAdmin}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg oni-surface-sub oni-heading hover:opacity-85 text-xs font-semibold transition-colors cursor-pointer shrink-0 self-start sm:self-center"
          >
            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
            Modifier dans Administration
          </button>
        )}
      </section>

      {/* Blocks Layout */}
      {page.layout === 'editorial' ? (
        <div className="space-y-4 max-w-4xl">
          {page.blocks.map((block) => (
            <article
              key={block.id}
              className="oni-card p-5 sm:p-6 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold oni-heading">
                  {block.heading}
                </h2>
                {block.badge && (
                  <span className="px-2.5 py-0.5 rounded-md oni-surface-sub oni-heading text-[11px] font-semibold">
                    {block.badge}
                  </span>
                )}
              </div>
              {block.metricValue && (
                <div className="flex items-baseline gap-2.5 pt-1">
                  <span className="font-display text-2xl font-bold oni-heading font-tabular">
                    {block.metricValue}
                  </span>
                  {block.metricLabel && (
                    <span className="text-xs oni-muted">
                      {block.metricLabel}
                    </span>
                  )}
                </div>
              )}
              <p className="text-sm oni-muted leading-relaxed whitespace-pre-line">
                {block.body}
              </p>
            </article>
          ))}
        </div>
      ) : page.layout === 'split' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {page.blocks.map((block) => (
            <article
              key={block.id}
              className="oni-card p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-display text-base font-bold oni-heading">
                    {block.heading}
                  </h2>
                  {block.badge && (
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold oni-surface-sub oni-heading shrink-0">
                      {block.badge}
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm oni-muted leading-relaxed whitespace-pre-line">
                  {block.body}
                </p>
              </div>
              {block.metricValue && (
                <div
                  className="pt-3 border-t flex items-baseline justify-between gap-2"
                  style={{ borderColor: 'var(--oni-border)' }}
                >
                  <span className="text-xs font-medium oni-muted">
                    {block.metricLabel || 'Indicateur'}
                  </span>
                  <span className="font-display text-xl font-bold oni-heading font-tabular">
                    {block.metricValue}
                  </span>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {page.blocks.map((block) => (
            <article
              key={block.id}
              className="oni-card p-5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-display text-sm sm:text-base font-bold oni-heading">
                    {block.heading}
                  </h2>
                  {block.badge && (
                    <span className="px-2 py-0.5 rounded oni-surface-sub oni-heading text-[11px] font-semibold shrink-0">
                      {block.badge}
                    </span>
                  )}
                </div>
                {block.metricValue && (
                  <div className="oni-surface-sub rounded-lg px-3 py-2">
                    <div className="font-display text-xl font-bold oni-heading font-tabular">
                      {block.metricValue}
                    </div>
                    {block.metricLabel && (
                      <div className="text-[11px] oni-muted">
                        {block.metricLabel}
                      </div>
                    )}
                  </div>
                )}
                <p className="text-xs sm:text-sm oni-muted leading-relaxed whitespace-pre-line">
                  {block.body}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
