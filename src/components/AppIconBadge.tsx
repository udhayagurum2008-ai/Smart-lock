import {
  Calculator,
  Calendar,
  Camera,
  FileText,
  Globe,
  HardDrive,
  Image,
  Landmark,
  Mail,
  MessageSquare,
  Users,
  Wallet,
} from 'lucide-react';
import type { SimulatedApp } from '../safelock/engine';

interface AppIconBadgeProps {
  app: SimulatedApp;
  size?: 'sm' | 'md' | 'lg';
}

export function AppIconBadge({ app, size = 'md' }: AppIconBadgeProps) {
  const boxClass =
    size === 'lg'
      ? 'w-14 h-14 rounded-2xl'
      : size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : 'w-11 h-11 rounded-2xl';
  const iconSize = size === 'lg' ? 28 : size === 'sm' ? 18 : 22;

  const renderIcon = () => {
    switch (app.iconKey) {
      case 'messages':
        return <MessageSquare size={iconSize} strokeWidth={2} />;
      case 'photos':
        return <Image size={iconSize} strokeWidth={2} />;
      case 'bank':
        return <Landmark size={iconSize} strokeWidth={2} />;
      case 'mail':
        return <Mail size={iconSize} strokeWidth={2} />;
      case 'notes':
        return <FileText size={iconSize} strokeWidth={2} />;
      case 'calendar':
        return <Calendar size={iconSize} strokeWidth={2} />;
      case 'camera':
        return <Camera size={iconSize} strokeWidth={2} />;
      case 'wallet':
        return <Wallet size={iconSize} strokeWidth={2} />;
      case 'drive':
        return <HardDrive size={iconSize} strokeWidth={2} />;
      case 'contacts':
        return <Users size={iconSize} strokeWidth={2} />;
      case 'browser':
        return <Globe size={iconSize} strokeWidth={2} />;
      case 'calculator':
        return <Calculator size={iconSize} strokeWidth={2} />;
    }
  };

  return (
    <div
      className={`${boxClass} flex items-center justify-center shrink-0 shadow-xs`}
      style={{ backgroundColor: app.accentBg, color: app.accentText }}
      aria-hidden="true"
    >
      {renderIcon()}
    </div>
  );
}
