import { useHashRouter } from './routerBase'
import type { BarProfile, Ingredient } from '../types'

export interface SharedShelfItem {
  name: string
  genericName: string
  company?: string
  category?: string
}

export interface SharedShelfData {
  v: 1 | 2
  name: string
  sharedAt: string
  items: SharedShelfItem[]
  ids?: string[]
}

/** Byte mode, ECC L, version 40 max is 2953. Leave headroom for camera scanners. */
const QR_MAX_BYTES = 2200

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  bytes.forEach((b) => { binary += String.fromCharCode(b) })
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(encoded: string): string {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/')
  const pad = padded.length % 4 === 0 ? padded : padded + '='.repeat(4 - (padded.length % 4))
  const binary = atob(pad)
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

function toItem(ing: Ingredient): SharedShelfItem {
  return {
    name: ing.name,
    genericName: ing.genericName,
    company: ing.company,
    category: ing.category,
  }
}

export function buildSharedShelf(bar: BarProfile, ingredientMap: Map<string, Ingredient>): SharedShelfData {
  const ids: string[] = []
  const extra: SharedShelfItem[] = []
  for (const id of bar.ingredientIds) {
    const ing = ingredientMap.get(id)
    if (!ing) continue
    if (ing.isCustom) extra.push(toItem(ing))
    else ids.push(ing.id)
  }
  ids.sort()
  extra.sort((a, b) => a.name.localeCompare(b.name))

  return {
    v: 2,
    name: bar.name.replace(/\n/g, ' ').trim() || 'Shelf',
    sharedAt: new Date().toISOString(),
    items: extra,
    ids,
  }
}

export function encodeSharedShelf(data: SharedShelfData): string {
  if (data.v === 2) {
    const extra = data.items.length ? JSON.stringify(data.items) : ''
    const body = `2\n${data.name}\n${data.sharedAt}\n${(data.ids ?? []).join(',')}\n${extra}`
    return toBase64Url(body)
  }
  return toBase64Url(JSON.stringify(data))
}

export function decodeSharedShelf(encoded: string): SharedShelfData | null {
  try {
    const text = fromBase64Url(encoded)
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
  if (data.v !== 2 || !data.ids?.length) {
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
