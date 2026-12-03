'use client';

import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileImage,
  FileText,
  Filter,
  Globe,
  Image,
  Inbox,
  Info,
  LogOut,
  type LucideIcon,
  MapPin,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  User,
  WifiOff,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';

const ICON_MAP = {
  alertCircle: AlertCircle,
  alertTriangle: AlertTriangle,
  arrowLeft: ArrowLeft,
  arrowRight: ArrowRight,
  badgeCheck: BadgeCheck,
  building: Building2,
  check: Check,
  checkCircle: CheckCircle2,
  chevronDown: ChevronDown,
  chevronLeft: ChevronLeft,
  chevronRight: ChevronRight,
  clipboardList: ClipboardList,
  clock: Clock,
  copy: Copy,
  download: Download,
  externalLink: ExternalLink,
  eye: Eye,
  eyeOff: EyeOff,
  fileImage: FileImage,
  fileText: FileText,
  filter: Filter,
  globe: Globe,
  image: Image,
  inbox: Inbox,
  info: Info,
  logOut: LogOut,
  mapPin: MapPin,
  menu: Menu,
  plus: Plus,
  refresh: RefreshCw,
  search: Search,
  send: Send,
  shieldAlert: ShieldAlert,
  shieldCheck: ShieldCheck,
  trash: Trash2,
  upload: Upload,
  user: User,
  wifiOff: WifiOff,
  wrench: Wrench,
  x: X,
  xCircle: XCircle,
} as const satisfies Record<string, LucideIcon>;

export type BaseIconName = keyof typeof ICON_MAP;

export interface BaseIconProps {
  name: BaseIconName;
  size?: number | undefined;
  strokeWidth?: number | undefined;
  className?: string | undefined;
  'aria-hidden'?: boolean | undefined;
  'aria-label'?: string | undefined;
}

export function BaseIcon({
  name,
  size = 18,
  strokeWidth = 1.75,
  className,
  'aria-hidden': ariaHidden = true,
  'aria-label': ariaLabel,
}: BaseIconProps) {
  const IconComponent = ICON_MAP[name];
  return (
    <IconComponent
      size={size}
      strokeWidth={strokeWidth}
      className={className}
      aria-hidden={ariaLabel ? undefined : ariaHidden}
      aria-label={ariaLabel}
    />
  );
}
