import { Bell, Boxes, Briefcase, Check, ChevronRight, Cpu, Download, Factory, FileText, FolderKanban, ListTree, Menu, Pencil, Plus, Printer, RotateCcw, Save, Search, Send, ShieldCheck, ShoppingCart, Stamp, Table2, PieChart, BarChart3, Upload, Wand2, X, Trash2, Star, House, Truck, Coins, Database, Paperclip, Columns3, Filter, Bookmark } from 'lucide-react'

const MAP = {
  bell: Bell, boxes: Boxes, briefcase: Briefcase, chev: ChevronRight, cpu: Cpu, download: Download, factory: Factory,
  folder: FolderKanban, menu: Menu, plus: Plus, print: Printer, reset: RotateCcw, search: Search, shield: ShieldCheck,
  cart: ShoppingCart, table: Table2, pie: PieChart, bar: BarChart3, x: X, trash: Trash2, star: Star,
  upload: Upload, save: Save, send: Send, tree: ListTree, file: FileText, wand: Wand2, check: Check, stamp: Stamp, edit: Pencil,
  home: House, truck: Truck, coins: Coins, db: Database, clip: Paperclip, cols: Columns3, filter: Filter, views: Bookmark,
} as const

export function Icon({ name, size = 16 }: { name: string; size?: number }) {
  const C = MAP[name as keyof typeof MAP] ?? Star
  return <C size={size} strokeWidth={1.8} />
}
