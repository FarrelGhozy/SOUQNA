import React from 'react';
import {
  Home,
  Search,
  ShoppingCart,
  Package,
  User,
  Store,
  Plus,
  Minus,
  Trash2,
  Check,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  SlidersHorizontal,
  Pencil,
  Star,
  MessageSquare,
  Settings,
  LayoutDashboard,
  Grid,
  Tag,
  FileText,
  ShieldCheck,
  Truck,
  Heart,
  ArrowLeft,
  Filter,
  MapPin,
  Clock,
  Send,
  Eye,
  EyeOff,
  Users,
  X,
  ExternalLink,
} from 'lucide-react';

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
}

export function HomeIcon({ size = 20, ...props }: IconProps) {
  return <Home size={size} aria-hidden="true" {...(props as any)} />;
}

export function SearchIcon({ size = 20, ...props }: IconProps) {
  return <Search size={size} aria-hidden="true" {...(props as any)} />;
}

export function CartIcon({ size = 20, ...props }: IconProps) {
  return <ShoppingCart size={size} aria-hidden="true" {...(props as any)} />;
}

export function OrdersIcon({ size = 20, ...props }: IconProps) {
  return <Package size={size} aria-hidden="true" {...(props as any)} />;
}

export function UserIcon({ size = 20, ...props }: IconProps) {
  return <User size={size} aria-hidden="true" {...(props as any)} />;
}

export function StoreIcon({ size = 20, ...props }: IconProps) {
  return <Store size={size} aria-hidden="true" {...(props as any)} />;
}

export function PlusIcon({ size = 20, ...props }: IconProps) {
  return <Plus size={size} aria-hidden="true" {...(props as any)} />;
}

export function MinusIcon({ size = 20, ...props }: IconProps) {
  return <Minus size={size} aria-hidden="true" {...(props as any)} />;
}

export function TrashIcon({ size = 20, ...props }: IconProps) {
  return <Trash2 size={size} aria-hidden="true" {...(props as any)} />;
}

export function CheckIcon({ size = 20, ...props }: IconProps) {
  return <Check size={size} aria-hidden="true" {...(props as any)} />;
}

export function CheckCircleIcon({ size = 20, ...props }: IconProps) {
  return <CheckCircle2 size={size} aria-hidden="true" {...(props as any)} />;
}

export function AlertCircleIcon({ size = 20, ...props }: IconProps) {
  return <AlertCircle size={size} aria-hidden="true" {...(props as any)} />;
}

export function AlertTriangleIcon({ size = 20, ...props }: IconProps) {
  return <AlertTriangle size={size} aria-hidden="true" {...(props as any)} />;
}

export function ChevronRightIcon({ size = 20, ...props }: IconProps) {
  return <ChevronRight size={size} aria-hidden="true" {...(props as any)} />;
}

export function ChevronLeftIcon({ size = 20, ...props }: IconProps) {
  return <ChevronLeft size={size} aria-hidden="true" {...(props as any)} />;
}

export function SlidersIcon({ size = 20, ...props }: IconProps) {
  return <SlidersHorizontal size={size} aria-hidden="true" {...(props as any)} />;
}

export function ChevronDownIcon({ size = 20, ...props }: IconProps) {
  return <ChevronDown size={size} aria-hidden="true" {...(props as any)} />;
}

export function StarIcon({ size = 20, fill = 'currentColor', ...props }: IconProps & { fill?: string }) {
  return <Star size={size} fill={fill} aria-hidden="true" {...(props as any)} />;
}

export function ChatIcon({ size = 20, ...props }: IconProps) {
  return <MessageSquare size={size} aria-hidden="true" {...(props as any)} />;
}

export function SettingsIcon({ size = 20, ...props }: IconProps) {
  return <Settings size={size} aria-hidden="true" {...(props as any)} />;
}

export function DashboardIcon({ size = 20, ...props }: IconProps) {
  return <LayoutDashboard size={size} aria-hidden="true" {...(props as any)} />;
}

export function CategoryIcon({ size = 20, ...props }: IconProps) {
  return <Grid size={size} aria-hidden="true" {...(props as any)} />;
}

export function VoucherIcon({ size = 20, ...props }: IconProps) {
  return <Tag size={size} aria-hidden="true" {...(props as any)} />;
}

export function FileTextIcon({ size = 20, ...props }: IconProps) {
  return <FileText size={size} aria-hidden="true" {...(props as any)} />;
}

export function ShieldIcon({ size = 20, ...props }: IconProps) {
  return <ShieldCheck size={size} aria-hidden="true" {...(props as any)} />;
}

export function TruckIcon({ size = 20, ...props }: IconProps) {
  return <Truck size={size} aria-hidden="true" {...(props as any)} />;
}

export function HeartIcon({ size = 20, fill = 'none', ...props }: IconProps & { fill?: string }) {
  return <Heart size={size} fill={fill} aria-hidden="true" {...(props as any)} />;
}

export function ArrowLeftIcon({ size = 20, ...props }: IconProps) {
  return <ArrowLeft size={size} aria-hidden="true" {...(props as any)} />;
}

export function FilterIcon({ size = 20, ...props }: IconProps) {
  return <Filter size={size} aria-hidden="true" {...(props as any)} />;
}

export function MapPinIcon({ size = 20, ...props }: IconProps) {
  return <MapPin size={size} aria-hidden="true" {...(props as any)} />;
}

export function ClockIcon({ size = 20, ...props }: IconProps) {
  return <Clock size={size} aria-hidden="true" {...(props as any)} />;
}

export function SendIcon({ size = 20, ...props }: IconProps) {
  return <Send size={size} aria-hidden="true" {...(props as any)} />;
}

export function EditIcon({ size = 20, ...props }: IconProps) {
  return <Pencil size={size} aria-hidden="true" {...(props as any)} />;
}

export function EyeIcon({ size = 20, ...props }: IconProps) {
  return <Eye size={size} aria-hidden="true" {...(props as any)} />;
}

export function EyeOffIcon({ size = 20, ...props }: IconProps) {
  return <EyeOff size={size} aria-hidden="true" {...(props as any)} />;
}

export function UsersIcon({ size = 20, ...props }: IconProps) {
  return <Users size={size} aria-hidden="true" {...(props as any)} />;
}

export function XIcon({ size = 20, ...props }: IconProps) {
  return <X size={size} aria-hidden="true" {...(props as any)} />;
}

export function ExternalLinkIcon({ size = 20, ...props }: IconProps) {
  return <ExternalLink size={size} aria-hidden="true" {...(props as any)} />;
}

/** Official Google brand colorful SVG for SSO button */
export function GoogleIcon({ size = 18, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" {...props}>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
    </svg>
  );
}
