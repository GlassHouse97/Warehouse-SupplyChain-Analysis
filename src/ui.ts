import {
  Flag,
  ChartNoAxesCombined,
  Truck,
  ShoppingCart,
  SlidersHorizontal,
  BookOpen,
  Database,
  ArrowUpRight,
  Warehouse,
  CalendarDays,
  ArrowRight,
  Download,
  Search,
  ChevronRight,
  ChevronLeft,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  X,
  Menu,
  Plus,
  Coffee,
  Backpack,
  LampFloor,
  Tent,
  BottleWine,
  Bed,
  Armchair,
  Compass,
  Bookmark,
  CircleHelp,
  RotateCcw,
  Trash2,
  TriangleAlert,
  GraduationCap,
  Settings2,
  CircleCheck,
  CircleAlert,
  FileText,
  ListChecks,
} from 'lucide'
import { asOf, items } from './dataset'
import { dateAt } from './model'
import type { Row, Status } from './report'
import type { Item } from './types'

const icons = {
  Flag,
  ChartNoAxesCombined,
  Truck,
  ShoppingCart,
  SlidersHorizontal,
  BookOpen,
  Database,
  ArrowUpRight,
  Warehouse,
  CalendarDays,
  ArrowRight,
  Download,
  Search,
  ChevronRight,
  ChevronLeft,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  X,
  Menu,
  Plus,
  Coffee,
  Backpack,
  LampFloor,
  Tent,
  BottleWine,
  Bed,
  Armchair,
  Compass,
  Bookmark,
  CircleHelp,
  RotateCcw,
  Trash2,
  TriangleAlert,
  GraduationCap,
  Settings2,
  CircleCheck,
  CircleAlert,
  FileText,
  ListChecks,
}
export type Icon = keyof typeof icons
export function icon(name: Icon, size = 17) {
  const content = icons[name]
    .map(([tag, attrs]) => {
      const props = Object.entries(attrs)
        .map(([k, v]) => `${k}="${v}"`)
        .join(' ')
      return `<${tag} ${props}/>`
    })
    .join('')
  return `<svg aria-hidden="true" class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${content}</svg>`
}
export const repo = 'https://github.com/GlassHouse97/Warehouse-SupplyChain-Analysis'
export const esc = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
export const whole = (value: number | null) =>
  value === null ? '—' : (Math.sign(value) * Math.round(Math.abs(value)) || 0).toLocaleString('en-US')
export const exact = (value: number | null) => (value === null ? '—' : Number(value.toFixed(6)).toString())
export const money = (value: number) => value.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
export const date = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('en-US', {
        timeZone: 'UTC',
        month: 'short',
        day: 'numeric',
        year: iso.slice(0, 4) === asOf.slice(0, 4) ? undefined : 'numeric',
      })
    : 'No ETA'
export const day = (d: number | null) => (d === null ? '—' : date(dateAt(asOf, d)))
export const when = (d: number | null, unknown = false) =>
  unknown ? 'Unknown' : d === null ? 'None' : d === 0 ? 'Today' : day(d)
export const statuses: Record<Status, string> = {
  Healthy: 'Healthy',
  Low: 'Below safety',
  Stockout: 'Stockout',
  Review: 'Needs review',
}
export const pill = (status: Status) => `<span class="pill ${status}"><i></i>${statuses[status]}</span>`
export const options = (values: string[], current: string) =>
  values
    .map((v) => `<option ${v === current ? 'selected' : ''} value="${esc(v)}">${esc(v)}</option>`)
    .join('')
export const productOptions = (sku: string) =>
  items
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((i) => `<option value="${i.sku}" ${sku === i.sku ? 'selected' : ''}>${i.name} · ${i.sku}</option>`)
    .join('')
export const unique = (key: 'category' | 'vendor' | 'group') => [...new Set(items.map((i) => i[key]))].sort()
const art: Record<string, [Icon, string, string]> = {
  'Camp kitchen': ['Coffee', '#986329', '#fbefdc'],
  Lighting: ['LampFloor', '#c17919', '#fff3cd'],
  Packs: ['Backpack', '#47689b', '#e7eef8'],
  Shelter: ['Tent', '#2c7259', '#dff0e6'],
  Hydration: ['BottleWine', '#2c767e', '#def1f2'],
  'Sleep systems': ['Bed', '#8264a0', '#f0e8f7'],
  Furniture: ['Armchair', '#995240', '#fae9e1'],
  'Trail gear': ['Compass', '#536f40', '#e9f1db'],
}
export function identity(item: Item) {
  const [mark, ink, bg] = art[item.category]
  return `<span class="product"><span class="tile" style="color:${ink};background:${bg}">${icon(mark, 19)}</span><span>${item.name}<small>${item.sku}</small></span></span>`
}
export const itemLink = (row: Row) =>
  `<button class="item-link" data-detail="${row.item.sku}">${identity(row.item)}</button>`
export const unit = (n: number | null) =>
  n == null ? 'Unknown' : `${whole(n)} case${Math.round(n) === 1 ? '' : 's'}`
export function download(filename: string, value: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob(['\uFEFF', value], { type: 'text/csv;charset=utf-8' }))
  link.download = filename + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

// Three ridges and a seeded tree line frame the navigation.
export function landscape() {
  const trees = (count: number, offset: number) =>
    Array.from({ length: count }, (_, i) => {
      const h = 9 + ((i * 47 + 13) % 27)
      const x = (i * 250) / count
      const y = offset + 15 * Math.sin((i / count) * 4.3)
      return `<use href="#pine" transform="translate(${x},${y}) scale(${h / 30})"/>`
    }).join('')
  return `<svg class="landscape" aria-hidden="true" viewBox="0 0 240 204" preserveAspectRatio="xMidYMax slice">
    <defs><path id="pine" d="M0 -30 -5 -16 -2 -18 -8 -8 -4 -10 -10 0 10 0 4 -10 8 -8 2 -18 5 -16Z"/></defs>
    <circle fill="#f7c672" cx="164" cy="60" r="31"/>
    <path fill="#739b84" d="M0 121V85L33 67 44 70 80 37 102 57 109 56 153 93 204 62 240 88V167Z"/>
    <path fill="#b4c8aa" d="M80 37 53 72 68 63 71 68 80 54 90 63 94 61 113 73 97 55Z"/>
    <path fill="#497c6a" d="M0 96 44 79 68 90 80 78 117 102 156 76 188 97 227 72 240 76V165H0Z"/>
    <path fill="#2f6556" d="M0 80Q72 107 102 121L124 108 146 110 175 91 240 114V181H0Z"/>
    <g fill="#1e5045">${trees(48, 144)}<path d="M0 129Q79 163 146 136T240 111V204H0Z"/></g>
    <path fill="#78aa93" d="M122 132Q100 140 132 146T99 166L96 177H66Q79 160 114 156T123 148Q92 142 122 132Z"/>
    <g fill="#0c322d">${trees(35, 174)}<path d="M0 154Q75 192 126 173T240 146V205H0Z"/>
    <use href="#pine" transform="translate(22 177) scale(2.7)"/><use href="#pine" transform="translate(207 172) scale(2.2)"/>
    <use href="#pine" transform="translate(236 172) scale(3.6)"/><use href="#pine" transform="translate(49 177) scale(1.8)"/></g>
  </svg>`
}
