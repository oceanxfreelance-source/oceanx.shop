import {
  BookOpen, Briefcase, Building2, CalendarCheck, Camera, FileText, GraduationCap, Megaphone, Package, Palmtree, School, Sheet,
  UtensilsCrossed, Wallet, Folder, type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  Briefcase, Sheet, Building2, Wallet, FileText, Palmtree, UtensilsCrossed, GraduationCap, CalendarCheck, Megaphone, Camera, BookOpen, School, Package,
};

/** Category icons are stored by name; unknown names fall back to a folder. */
export function CategoryIcon({ name, className }: { name: string | null | undefined; className?: string }) {
  const Icon = (name && ICONS[name]) || Folder;
  return <Icon className={className} aria-hidden />;
}
