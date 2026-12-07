import { SEED_INGREDIENTS } from '../data/catalogStore'
import { useHashRouter } from './routerBase'
import type { BarProfile, Ingredient, IngredientCategory } from '../types'

const CATEGORIES: IngredientCategory[] = [
  'Spirits',
  'Liqueurs',
  'Mixers',
  'Juices',
  'Fruits',
  'Garnishes',
  'Other',
]

export interface SharedShelfItem {
  name: string
  genericName: string
  company?: string
  country?: string
  state?: string
  flavor?: string
  type?: string
  category?: string
  barcode?: string
  abv?: number
  vintage?: number
  notes?: string
  image?: string
}

export interface SharedShelfData {
  v: 1 | 2 | 3
  name: string
  sharedAt: string
  items: SharedShelfItem[]
  ids?: string[]
  catalogFp?: string
}

/** QR version 40, ECC L, byte mode. */
const QR_MAX_BYTES = 2953

function toBase64Url(text: string): string {
  return bytesToBase64Url(new TextEncoder().encode(text))
}

function fromBase64Url(encoded: string): string {
  return new TextDecoder().decode(base64UrlToBytes(encoded))
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ''
  bytes.forEach((b) => { binary += String.fromCharCode(b) })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlToBytes(encoded: string): Uint8Array {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/')
  const pad = padded.length % 4 === 0 ? padded : padded + '='.repeat(4 - (padded.length % 4))
  const binary = atob(pad)
  return Uint8Array.from(binary, (c) => c.charCodeAt(0))
}

function shareableImage(image?: string): string | undefined {
  if (!image || image.startsWith('data:')) return undefined
  return image
}

function toItem(ing: Ingredient): SharedShelfItem {
  return {
    name: ing.name,
    genericName: ing.genericName,
    company: ing.company,
    country: ing.country,
    state: ing.state,
    flavor: ing.flavor,
    type: ing.type,
    category: ing.category,
    barcode: ing.barcode,
    abv: ing.abv,
    vintage: ing.vintage,
    notes: ing.notes,
    image: shareableImage(ing.image),
  }
}

/** Stable catalog order so a bitset is the same size for 1 bottle or 2,000. */
export function catalogShareIds(): string[] {
  return SEED_INGREDIENTS.map((i) => i.id).sort()
}

function catalogFingerprint(ids: string[]): string {
  let h = 2166136261
  for (const id of ids) {
    for (let i = 0; i < id.length; i++) {
      h ^= id.charCodeAt(i)
      h = Math.imul(h, 16777619)
    }
    h ^= 124
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16)
}

function idsToBitset(allIds: string[], selected: Set<string>): string {
  const bytes = new Uint8Array(Math.ceil(allIds.length / 8) || 1)
  for (let i = 0; i < allIds.length; i++) {
    if (selected.has(allIds[i])) bytes[i >> 3] |= 1 << (i & 7)
  }
  return bytesToBase64Url(bytes)
}

function bitsetToIds(allIds: string[], encoded: string): string[] {
  const bytes = base64UrlToBytes(encoded)
  const ids: string[] = []
  for (let i = 0; i < allIds.length; i++) {
    const byte = bytes[i >> 3]
    if (byte !== undefined && (byte & (1 << (i & 7)))) ids.push(allIds[i])
  }
  return ids
}

export function buildSharedShelf(
  bar: BarProfile,
  ingredientMap: Map<string, Ingredient>,
  customizedIds: Set<string> = new Set(),
): SharedShelfData {
  const catalog = new Set(catalogShareIds())
  const ids: string[] = []
  const extra: SharedShelfItem[] = []
  for (const id of bar.ingredientIds) {
    const ing = ingredientMap.get(id)
    if (!ing) continue
    if (ing.isCustom || customizedIds.has(ing.id) || !catalog.has(ing.id)) extra.push(toItem(ing))
    else ids.push(ing.id)
  }
  ids.sort()
  extra.sort((a, b) => a.name.localeCompare(b.name))

  return {
    v: 3,
    name: bar.name.replace(/\n/g, ' ').trim() || 'Shelf',
    sharedAt: new Date().toISOString(),
    items: extra,
    ids,
    catalogFp: catalogFingerprint(catalogShareIds()),
  }
}

export function encodeSharedShelf(data: SharedShelfData): string {
  if (data.v === 3) {
    const allIds = catalogShareIds()
    const extra = data.items.length ? JSON.stringify(data.items) : ''
    const bits = idsToBitset(allIds, new Set(data.ids ?? []))
    const body = `3\n${data.name}\n${data.sharedAt}\n${data.catalogFp ?? catalogFingerprint(allIds)}\n${bits}\n${extra}`
    return toBase64Url(body)
  }
  if (data.v === 2) {
    const extra = data.items.length ? JSON.stringify(data.items) : ''
    const body = `2\n${data.name}\n${data.sharedAt}\n${(data.ids ?? []).join(',')}\n${extra}`
    return toBase64Url(body)
  }
  return toBase64Url(JSON.stringify(data))
}

function parseV3(text: string): SharedShelfData | null {
  const parts = text.split('\n')
  if (parts.length < 5) return null
  const name = parts[1]?.trim()
  const sharedAt = parts[2] ?? ''
  const catalogFp = parts[3] ?? ''
  const bits = parts[4] ?? ''
  const extraRaw = parts.slice(5).join('\n')
  let items: SharedShelfItem[] = []
  if (extraRaw) {
    const parsed = JSON.parse(extraRaw) as unknown
    if (!Array.isArray(parsed)) return null
    items = parsed as SharedShelfItem[]
  }
  if (!name) return null
  const allIds = catalogShareIds()
  const ids = catalogFp === catalogFingerprint(allIds) ? bitsetToIds(allIds, bits) : []
  return { v: 3, name, sharedAt, items, ids, catalogFp }
}

export function decodeSharedShelf(encoded: string): SharedShelfData | null {
  try {
    const text = fromBase64Url(encoded)
    if (text.startsWith('3\n')) return parseV3(text)
    if (text.startsWith('2\n')) {
      const parts = text.split('\n')
      if (parts.length < 4) return null
      const name = parts[1]?.trim()
      const sharedAt = parts[2] ?? ''
      const ids = parts[3] ? parts[3].split(',').filter(Boolean) : []
      const extraRaw = parts.slice(4).join('\n')
      let items: SharedShelfItem[] = []
      if (extraRaw) {
        const parsed = JSON.parse(extraRaw) as unknown
        if (!Array.isArray(parsed)) return null
        items = parsed as SharedShelfItem[]
      }
      if (!name) return null
      return { v: 2, name, sharedAt, ids, items }
    }
    const data = JSON.parse(text) as SharedShelfData
    if (data.v !== 1 || !data.name || !Array.isArray(data.items)) return null
    return data
  } catch {
    return null
  }
}

export function resolveSharedShelfItems(
  data: SharedShelfData,
  ingredientMap: Map<string, Ingredient>,
): SharedShelfItem[] {
  if ((data.v !== 2 && data.v !== 3) || !data.ids?.length) {
    return [...data.items].sort((a, b) => a.name.localeCompare(b.name))
  }
  const fromCatalog = data.ids
    .map((id) => ingredientMap.get(id))
    .filter((i): i is Ingredient => !!i)
    .map(toItem)
  return [...fromCatalog, ...data.items].sort((a, b) => a.name.localeCompare(b.name))
}

export function getShareUrl(encoded: string): string {
  const origin = window.location.origin
  const basePath = import.meta.env.BASE_URL.replace(/\/?$/, '/')
  if (useHashRouter()) {
    return `${origin}${basePath}#/share/${encoded}`
  }
  return `${origin}${basePath}share/${encoded}`
}

export function shareUrlFitsQr(shareUrl: string): boolean {
  return new TextEncoder().encode(shareUrl).length <= QR_MAX_BYTES
}

export function extraItemCategory(raw?: string): IngredientCategory {
  if (raw && (CATEGORIES as string[]).includes(raw)) return raw as IngredientCategory
  return 'Other'
}

export function extraItemToIngredient(item: SharedShelfItem, id: string): Ingredient {
  return {
    id,
    name: item.name.trim() || 'Custom bottle',
    genericName: item.genericName?.trim() || item.name.trim() || 'Other',
    company: item.company,
    country: item.country,
    state: item.state,
    flavor: item.flavor,
    type: item.type,
    category: extraItemCategory(item.category),
    barcode: item.barcode,
    abv: item.abv,
    vintage: item.vintage,
    notes: item.notes,
    image: shareableImage(item.image),
    isCustom: true,
    importedFromShare: true,
  }
}

/** Catalog ids to put on the copy, plus custom bottles the receiver must create. */
export function sharedShelfImportPlan(
  data: SharedShelfData,
  catalog: Ingredient[],
): { catalogIds: string[]; extras: SharedShelfItem[] } {
  const byId = new Map(catalog.map((i) => [i.id, i]))
  const byName = new Map(catalog.map((i) => [i.name.trim().toLowerCase(), i]))

  if (data.v === 1) {
    const catalogIds: string[] = []
    const extras: SharedShelfItem[] = []
    const seen = new Set<string>()
    for (const item of data.items) {
      const hit = byName.get(item.name.trim().toLowerCase())
      if (hit && !seen.has(hit.id)) {
        seen.add(hit.id)
        catalogIds.push(hit.id)
      } else {
        extras.push(item)
      }
    }
    return { catalogIds, extras }
  }

  const catalogIds: string[] = []
  const seen = new Set<string>()
  for (const id of data.ids ?? []) {
    if (byId.has(id) && !seen.has(id)) {
      seen.add(id)
      catalogIds.push(id)
    }
  }
  return { catalogIds, extras: data.items }
}

export function uniqueImportedBarName(existingNames: string[], wanted: string): string {
  const set = new Set(existingNames)
  const base = wanted.trim() || 'Shared shelf'
  if (!set.has(base)) return base
  if (!set.has(`${base} (copy)`)) return `${base} (copy)`
  let n = 2
  while (set.has(`${base} (copy ${n})`)) n++
  return `${base} (copy ${n})`
}
