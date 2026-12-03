'use client';

import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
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
  HardHat,
  History,
  Image,
  Inbox,
  Info,
  LayoutDashboard,
  Loader2,
  LocateFixed,
  Lock,
  LogIn,
  LogOut,
  type LucideIcon,
  Mail,
  MapPin,
  Menu,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  User,
  Users,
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
  camera: Camera,
  check: Check,
  checkCircle: CheckCircle2,
  chevronDown: ChevronDown,
  chevronLeft: ChevronLeft,
  chevronRight: ChevronRight,
  clipboardCheck: ClipboardCheck,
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
  hardHat: HardHat,
  history: History,
  image: Image,
  inbox: Inbox,
  info: Info,
  layoutDashboard: LayoutDashboard,
  loader: Loader2,
  locateFixed: LocateFixed,
  lock: Lock,
  logIn: LogIn,
  logOut: LogOut,
  mail: Mail,
  mapPin: MapPin,
  menu: Menu,
  phone: Phone,
  plus: Plus,
  refresh: RefreshCw,
  search: Search,
  send: Send,
  shieldAlert: ShieldAlert,
  shieldCheck: ShieldCheck,
  sparkles: Sparkles,
  trash: Trash2,
  upload: Upload,
  user: User,
  users: Users,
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
