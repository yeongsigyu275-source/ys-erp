import { Bell, Boxes, Briefcase, ChevronRight, Cpu, Download, Factory, FolderKanban, Menu, Plus, Printer, RotateCcw, Search, ShieldCheck, ShoppingCart, Table2, PieChart, BarChart3, X, Trash2, Star } from 'lucide-react'

const MAP = {
  bell: Bell, boxes: Boxes, briefcase: Briefcase, chev: ChevronRight, cpu: Cpu, download: Download, factory: Factory,
  folder: FolderKanban, menu: Menu, plus: Plus, print: Printer, reset: RotateCcw, search: Search, shield: ShieldCheck,
  cart: ShoppingCart, table: Table2, pie: PieChart, bar: BarChart3, x: X, trash: Trash2, star: Star,
} as const

export function Icon({ name, size = 16 }: { name: string; size?: number }) {
  const C = MAP[name as keyof typeof MAP] ?? Star
  return <C size={size} strokeWidth={1.8} />
}
