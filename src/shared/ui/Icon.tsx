import {
  ArrowLeft, ArrowRight, ArrowRightLeft, Award, Bell, Briefcase, Building2, Calendar, Car, Check,
  ChevronRight, Circle, CircleAlert, CircleCheck, CircleX, ClipboardList, Clock, CloudCheck,
  Coins, Download, ExternalLink, Eye, EyeOff, File, FileText, FlaskConical, Gauge, GraduationCap,
  House, Info, KeyRound, Languages, Layers, LayoutGrid, ListChecks, Lock, LogIn, LogOut, Mail,
  MailOpen, Map as MapIcon, MapPin, Activity, Phone, Plane, Plus, CirclePlus, Receipt, RefreshCw,
  Rocket, Search, Send, Settings, Shield, ShieldCheck, SlidersHorizontal, Sparkles, SquarePen,
  SquareCheck, Stethoscope, TrainFront, User, UserPlus, Users, Utensils, Wallet, X, GalleryVerticalEnd,
  type LucideIcon,
} from 'lucide-react-native';

/** Line icons matching the Yowyob mockups, keyed by the names used across the screens. */
const ICONS = {
  add: Plus, 'add-circle-outline': CirclePlus, 'airplane-outline': Plane,
  'albums-outline': GalleryVerticalEnd, 'alert-circle-outline': CircleAlert, 'arrow-back': ArrowLeft,
  'arrow-forward': ArrowRight, 'arrow-forward-outline': ArrowRight, 'briefcase-outline': Briefcase,
  'business-outline': Building2, calendar: Calendar, 'calendar-outline': Calendar,
  'call-outline': Phone, 'cash-outline': Coins, 'checkbox-outline': SquareCheck, checkmark: Check,
  'checkmark-circle': CircleCheck, 'checkmark-circle-outline': CircleCheck,
  'checkmark-done-outline': ListChecks, 'chevron-forward': ChevronRight,
  'clipboard-outline': ClipboardList, close: X, 'close-circle-outline': CircleX,
  'cloud-done-outline': CloudCheck, 'create-outline': SquarePen, 'document-outline': File,
  'document-text-outline': FileText, 'download-outline': Download, 'ellipse-outline': Circle,
  'eye-off-outline': EyeOff, 'eye-outline': Eye, 'flask-outline': FlaskConical,
  'grid-outline': LayoutGrid, 'home-outline': House, 'information-circle-outline': Info,
  'key-outline': KeyRound, 'language-outline': Languages, 'layers-outline': Layers,
  'location-outline': MapPin, 'lock-closed-outline': Lock, 'log-in-outline': LogIn,
  'log-out-outline': LogOut, 'mail-open-outline': MailOpen, 'mail-outline': Mail,
  'map-outline': MapIcon, 'medkit-outline': Stethoscope, 'notifications-outline': Bell,
  'open-outline': ExternalLink, 'options-outline': SlidersHorizontal, 'people-outline': Users,
  'person-add-outline': UserPlus, 'person-outline': User, 'pulse-outline': Activity,
  'receipt-outline': Receipt, 'refresh-outline': RefreshCw, 'restaurant-outline': Utensils,
  'ribbon-outline': Award, 'rocket-outline': Rocket, 'school-outline': GraduationCap,
  'search-outline': Search, 'send-outline': Send, 'settings-outline': Settings,
  'shield-checkmark-outline': ShieldCheck, 'shield-outline': Shield, 'sparkles-outline': Sparkles,
  'speedometer-outline': Gauge, 'swap-horizontal': ArrowRightLeft, time: Clock,
  'time-outline': Clock, 'train-outline': TrainFront, 'wallet-outline': Wallet,
  'car-outline': Car,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const Glyph = ICONS[name];
  return <Glyph size={size} color={color} strokeWidth={1.8} />;
}
