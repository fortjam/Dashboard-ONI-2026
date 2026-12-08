import React from 'react';
import {
  BarChart3,
  CalendarDays,
  FileText,
  Info,
  MapPin,
  Megaphone,
  Shield,
  Users,
} from 'lucide-react';
import type { CustomMenuIcon } from '../../utils/siteConfig';

export const CUSTOM_MENU_ICON_OPTIONS: Array<{
  value: CustomMenuIcon;
  label: string;
}> = [
  { value: 'file', label: 'Document' },
  { value: 'info', label: 'Information' },
  { value: 'bar-chart', label: 'Statistiques' },
  { value: 'map', label: 'Territoire' },
  { value: 'shield', label: 'Institution' },
  { value: 'users', label: 'Citoyens' },
  { value: 'calendar', label: 'Calendrier' },
  { value: 'megaphone', label: 'Annonce' },
];

export function CustomMenuIconGlyph({
  icon,
  className = 'w-4 h-4 shrink-0',
}: {
  icon: CustomMenuIcon;
  className?: string;
}) {
  switch (icon) {
    case 'info':
      return <Info className={className} aria-hidden="true" />;
    case 'bar-chart':
      return <BarChart3 className={className} aria-hidden="true" />;
    case 'map':
      return <MapPin className={className} aria-hidden="true" />;
    case 'shield':
      return <Shield className={className} aria-hidden="true" />;
    case 'users':
      return <Users className={className} aria-hidden="true" />;
    case 'calendar':
      return <CalendarDays className={className} aria-hidden="true" />;
    case 'megaphone':
      return <Megaphone className={className} aria-hidden="true" />;
    case 'file':
    default:
      return <FileText className={className} aria-hidden="true" />;
  }
}
