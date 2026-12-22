import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Filter,
  Grid,
  Heart,
  Home,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  Minus,
  Package,
  Pencil,
  Plus,
  Search,
  Send,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Star,
  Store,
  Tag,
  Trash2,
  Truck,
  User,
  Users,
  X,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react';

export interface IconProps extends Omit<LucideProps, 'size'> {
  size?: number;
}

function makeIcon(IconComp: LucideIcon, defaultFill = 'none') {
  return function Icon({ size = 20, fill, ...props }: IconProps) {
    return (
      <IconComp
        size={size}
        fill={fill ?? defaultFill}
        aria-hidden="true"
        {...props}
      />
    );
  };
}

export const HomeIcon = makeIcon(Home);
export const SearchIcon = makeIcon(Search);
export const CartIcon = makeIcon(ShoppingCart);
export const OrdersIcon = makeIcon(Package);
export const UserIcon = makeIcon(User);
export const StoreIcon = makeIcon(Store);
export const PlusIcon = makeIcon(Plus);
export const MinusIcon = makeIcon(Minus);
export const TrashIcon = makeIcon(Trash2);
export const CheckIcon = makeIcon(Check);
export const CheckCircleIcon = makeIcon(CheckCircle2);
export const AlertCircleIcon = makeIcon(AlertCircle);
export const AlertTriangleIcon = makeIcon(AlertTriangle);
export const ChevronRightIcon = makeIcon(ChevronRight);
export const ChevronLeftIcon = makeIcon(ChevronLeft);
export const SlidersIcon = makeIcon(SlidersHorizontal);
export const ChevronDownIcon = makeIcon(ChevronDown);
export const StarIcon = makeIcon(Star, 'currentColor');
export const ChatIcon = makeIcon(MessageSquare);
export const SettingsIcon = makeIcon(Settings);
export const DashboardIcon = makeIcon(LayoutDashboard);
export const CategoryIcon = makeIcon(Grid);
export const VoucherIcon = makeIcon(Tag);
export const FileTextIcon = makeIcon(FileText);
export const ShieldIcon = makeIcon(ShieldCheck);
export const TruckIcon = makeIcon(Truck);
export const HeartIcon = makeIcon(Heart, 'none');
export const ArrowLeftIcon = makeIcon(ArrowLeft);
export const FilterIcon = makeIcon(Filter);
export const MapPinIcon = makeIcon(MapPin);
export const ClockIcon = makeIcon(Clock);
export const SendIcon = makeIcon(Send);
export const EditIcon = makeIcon(Pencil);
export const EyeIcon = makeIcon(Eye);
export const EyeOffIcon = makeIcon(EyeOff);
export const UsersIcon = makeIcon(Users);
export const XIcon = makeIcon(X);
export const ExternalLinkIcon = makeIcon(ExternalLink);
export const ShareIcon = makeIcon(Share2);

export interface GoogleIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
}

/** Official Google brand colorful SVG for SSO button */
export function GoogleIcon({ size = 18, ...props }: GoogleIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" {...props}>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
