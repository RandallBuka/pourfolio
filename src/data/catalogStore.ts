import { useSyncExternalStore } from 'react'
import type { Drink, Ingredient } from '../types'
import { enrichWithUsState } from './ingredientStates'
import { CORE_SEED_INGREDIENTS, pruneRedundantGenerics } from './ingredients'
import { CORE_SEED_DRINKS } from './drinks'

const CACHE_KEY = 'pourfolio-catalog-v3'

/** Catalog rows removed from the server — skip when merging stale local cache. */
const REMOVED_CATALOG_IDS = new Set([
  'brand-aperol-liqueur-aperitif',
  'brand-grand-marnier-liqueur',
  'brand-jagermeister-liqueur',
  'brand-apple-pie-liqueur',
  'brand-appleton-estate-rum',
  'brand-bacardi-solera-rum',
  'brand-bacardi-superior-white-rum',
  'brand-baileys-hint-of-coffee',
  'brand-bakers-7-year-old-single-barrel',
  'brand-bombay-gin',
  'brand-bonnet-creme-de-cassis-black-currant',
  'brand-bonnet-creme-de-fraise-strawberry',
  'brand-bonnet-creme-de-framboise-raspberry',
  'brand-bonnet-creme-de-mure-blackberry',
  'brand-bonnet-creme-de-myrtle-blueberry',
  'brand-bonnet-creme-de-peche-peach',
  'brand-bonnet-creme-de-poire-pear',
  'brand-pages-parfait-amour-liqueur',
  'brand-brandy-peak-aged-pear-brandy',
  'brand-randys-fernet',
  'brand-randys-terrarium-bitters',
  'brand-bulleit-straight-rye-whiskey',
  'brand-cardinal-calvados-brandy',
  'brand-carpano-antica-sweet-vermouth',
  'brand-celtic-crossing-liqueur',
  'brand-charbay-tropical-rum',
  'brand-ciroc-snap-frost-vodka',
  'brand-clear-creek-nv-grappa-pinot-grigio',
  'brand-clear-creek-nv-grappa-pinot-noir',
  'brand-clear-madness-moonshine',
  'brand-coconut-jack-banana-rum',
  'brand-coconut-jack-grape-rum',
  'brand-coconut-jack-orange-rum',
  'brand-cotton-candy-liqueur',
  'brand-cruz-del-sol-blanco-tequila',
  'brand-cruzan-aged-rum-151-proof',
  'brand-cruzan-estate-dark-rum',
  'brand-dekuyper-bluesberry-schnapps',
  'brand-dekuyper-blustery-peppermint-100-proof',
  'brand-dekuyper-crantasia-schnapps',
  'brand-dekuyper-raspberry-rush',
  'brand-dekuyper-melon-dew',
  'brand-dekuyper-orange-liqueur',
  'brand-dekuyper-ragin-root-beer',
  'brand-dolin-de-chambery-dry-vermouth',
  'brand-don-patricio-reposado',
  'brand-el-senor-mezcal-de-oaxaca',
])

/** Rename retired catalog ids when stale caches still carry the old rows. */
const RENAMED_CATALOG_IDS: Record<string, { id: string; name: string }> = {
  'brand-broken-bell-single-batch-bourbon': {
    id: 'brand-broken-bell-small-batch-bourbon',
    name: 'Broken Bell Small Batch Bourbon',
  },
  'brand-bruichladdich-trilogy-peat': {
    id: 'brand-bruichladdich-peat',
    name: 'Bruichladdich Peat',
  },
  'brand-bruichladdich-trilogy-waves': {
    id: 'brand-bruichladdich-waves',
    name: 'Bruichladdich Waves',
  },
  'brand-bunnahabhain-malt': {
    id: 'brand-bunnahabhain',
    name: 'Bunnahabhain',
  },
  'brand-bulleit-straight-rye-whiskey': {
    id: 'brand-bulleit-rye',
    name: 'Bulleit Rye',
  },
  'brand-calvados-coquerel': {
    id: 'brand-coquerel-calvados-vs',
    name: 'Coquerel Calvados VS',
  },
  'brand-calvados-coqurel-fine': {
    id: 'brand-coquerel-calvados-vs',
    name: 'Coquerel Calvados VS',
  },
  'brand-campari-aperitivo-liqueur': {
    id: 'brand-campari',
    name: 'Campari',
  },
  'brand-canadian-club-blended-canadian-reserve': {
    id: 'brand-canadian-club-whisky',
    name: 'Canadian Club Whisky',
  },
  'brand-cardinal-calvados-brandy': {
    id: 'brand-cardinal-fine-calvados',
    name: 'Cardinal Fine Calvados',
  },
  'brand-carpano-antica-sweet-vermouth': {
    id: 'brand-carpano-antica-formula',
    name: 'Carpano Antica Formula',
  },
  'brand-celtic-crossing-liqueur': {
    id: 'brand-celtic-honey-liqueur',
    name: 'Celtic Honey Liqueur',
  },
  'brand-charbay-tropical-rum': {
    id: 'brand-charbay-tropical-islands-cane-rum',
    name: 'Charbay Tropical Islands Cane Rum',
  },
  'brand-ciroc-snap-frost-vodka': {
    id: 'brand-ciroc-premium-vodka',
    name: 'Ciroc Premium Vodka',
  },
  'brand-clear-creek-nv-grappa-pinot-grigio': {
    id: 'brand-clear-creek-grappa-of-pinot-grigio',
    name: 'Clear Creek Grappa of Pinot Grigio',
  },
  'brand-clear-creek-nv-grappa-pinot-noir': {
    id: 'brand-clear-creek-grappa-of-oregon-pinot-noir',
    name: 'Clear Creek Grappa of Oregon Pinot Noir',
  },
  'brand-cream-of-coconut': {
    id: 'gen-cream-of-coconut',
    name: 'Cream of Coconut',
  },
  'brand-courvoisier-c-cognac': {
    id: 'brand-courvoisier-c-cognac',
    name: 'C by Courvoisier',
  },
  'brand-courvoisier-vsop-exclusif': {
    id: 'brand-courvoisier-vsop-exclusif',
    name: 'Courvoisier VSOP Exclusif',
  },
  'brand-cruz-tequila': {
    id: 'brand-cruz-tequila',
    name: 'Cruz Silver Tequila',
  },
  'brand-dekuyper-bluesberry-schnapps': {
    id: 'brand-dekuyper-blueberry-schnapps',
    name: 'DeKuyper Blueberry Schnapps',
  },
  'brand-dekuyper-melon-dew': {
    id: 'brand-dekuyper-melon',
    name: 'DeKuyper Melon Schnapps',
  },
  'brand-dekuyper-orange-liqueur': {
    id: 'brand-dekuyper-curacao-orange',
    name: 'DeKuyper Orange Curacao',
  },
  'brand-dekuyper-ragin-root-beer': {
    id: 'brand-dekuyper-root-beer-schnapps',
    name: 'DeKuyper Root Beer Schnapps',
  },
  'brand-dekuyper-wilderberry-schnapps': {
    id: 'brand-dekuyper-berry-fusion-schnapps',
    name: 'DeKuyper Berry Fusion Pucker',
  },
  'brand-dekuyper-hot-damn': {
    id: 'brand-dekuyper-hot-damn-100-proof',
    name: 'DeKuyper Hot Damn! 100 Proof Schnapps',
  },
  'brand-dekuyper-island-blue-pucker': {
    id: 'brand-dekuyper-island-punch-pucker',
    name: 'DeKuyper Island Punch Pucker',
  },
  'brand-dekuyper-curacao-blue': {
    id: 'brand-dekuyper-curacao-blue',
    name: 'DeKuyper Blue Curacao',
  },
  'brand-dekuyper-curacao-orange': {
    id: 'brand-dekuyper-curacao-orange',
    name: 'DeKuyper Orange Curacao',
  },
  'brand-dekuyper-maui-tropical-schnapps': {
    id: 'brand-maui-tropical-schnapps',
    name: 'Maui Tropical Schnapps',
  },
  'brand-dekuyper-cheri-beri-pucker': {
    id: 'brand-dekuyper-cheri-beri-pucker',
    name: 'DeKuyper Cheri-Beri Pucker',
  },
  'brand-dekuyper-melon': {
    id: 'brand-dekuyper-melon',
    name: 'DeKuyper Melon Schnapps',
  },
  'brand-dekuyper-berry-fusion-schnapps': {
    id: 'brand-dekuyper-berry-fusion-schnapps',
    name: 'DeKuyper Berry Fusion Pucker',
  },
  'brand-dekuyper-blustery-peppermint': {
    id: 'brand-dekuyper-blustery-peppermint',
    name: 'DeKuyper Blustery Peppermint Schnapps',
  },
  'brand-dekuyper-buttershot-schnapps': {
    id: 'brand-dekuyper-buttershot-schnapps',
    name: 'DeKuyper Buttershots Schnapps',
  },
  'brand-dekuyper-cactus-juice': {
    id: 'brand-dekuyper-cactus-juice',
    name: 'DeKuyper Cactus Juice Schnapps',
  },
  'brand-dekuyper-cassis': {
    id: 'brand-dekuyper-cassis',
    name: 'DeKuyper Creme de Cassis',
  },
  'brand-dekuyper-cherry-pucker-schnapps': {
    id: 'brand-dekuyper-cherry-pucker-schnapps',
    name: 'DeKuyper Cherry Pucker',
  },
  'brand-dekuyper-hot-damn-100-proof': {
    id: 'brand-dekuyper-hot-damn-100-proof',
    name: 'DeKuyper Hot Damn! 100 Proof Schnapps',
  },
  'brand-dekuyper-peach-pucker-schnapps': {
    id: 'brand-dekuyper-peach-pucker-schnapps',
    name: 'DeKuyper Peach Pucker',
  },
  'brand-dekuyper-pomegranate': {
    id: 'brand-dekuyper-pomegranate',
    name: 'DeKuyper Pomegranate Liqueur',
  },
  'brand-dekuyper-razzmatazz-schnapps': {
    id: 'brand-dekuyper-razzmatazz-schnapps',
    name: 'DeKuyper Razzmatazz',
  },
  'brand-dekuyper-sour-apple-pucker-schnapps': {
    id: 'brand-dekuyper-sour-apple-pucker-schnapps',
    name: 'DeKuyper Sour Apple Pucker',
  },
  'brand-dekuyper-watermelon-pucker-schnapps': {
    id: 'brand-dekuyper-watermelon-pucker-schnapps',
    name: 'DeKuyper Watermelon Pucker',
  },
  'brand-el-agave-silver-tequila': {
    id: 'brand-el-agave-blanco-tequila',
    name: 'El Agave Blanco Tequila',
  },
  'brand-el-tesoro-tequila-plata': {
    id: 'brand-el-tesoro-tequila-blanco',
    name: 'El Tesoro Tequila Blanco',
  },
  'brand-dr-mcgillicuddy-s-mint-schnapps': {
    id: 'brand-dr-mcgillicuddy-s-peppermint-schnapps',
    name: "Dr. McGillicuddy's Peppermint Schnapps",
  },
  'brand-dr-mcgillicuddy-s-vanilla-schapps': {
    id: 'brand-dr-mcgillicuddy-s-vanilla-schnapps',
    name: "Dr. McGillicuddy's Vanilla Schnapps",
  },
  'brand-don-viejo-tequila-extra-gold': {
    id: 'brand-don-viejo-tequila-reposado',
    name: 'Don Viejo Tequila Reposado',
  },
  'brand-don-camilo-reposadotequila': {
    id: 'brand-don-camilo-reposado-tequila',
    name: 'Don Camilo Reposado Tequila',
  },
  'brand-dolin-de-chambery-rogue-vermouth': {
    id: 'brand-dolin-rouge-vermouth',
    name: 'Dolin Rouge Vermouth',
  },
  'brand-dolin-dry-vermouth': {
    id: 'brand-dolin-dry-vermouth',
    name: 'Dolin Dry Vermouth',
  },
  'brand-courvosier-rose-cognac': {
    id: 'brand-courvosier-rose-cognac',
    name: 'Courvoisier Rose Cognac',
  },
  'brand-coconut-jack-cherry-rum': {
    id: 'brand-calico-jack-cherry-rum',
    name: 'Calico Jack Cherry Rum',
  },
  'brand-coconut-jack-mango-rum': {
    id: 'brand-calico-jack-mango-rum',
    name: 'Calico Jack Mango Rum',
  },
  'brand-coconut-jack-pineapple-rum': {
    id: 'brand-calico-jack-pineapple-coconut-rum',
    name: 'Calico Jack Pineapple Coconut Rum',
  },
  'brand-coconut-jack-whipped-cream-rum': {
    id: 'brand-calico-jack-whipped-rum',
    name: 'Calico Jack Whipped Rum',
  },
  'brand-coconut-jack-coconut-rum': {
    id: 'brand-calico-jack-coconut-rum',
    name: 'Calico Jack Coconut Rum',
  },
  'gen-coconut-cream': {
    id: 'gen-cream-of-coconut',
    name: 'Cream of Coconut',
  },
}

function migrateCatalogIngredients(ingredients: Ingredient[]): Ingredient[] {
  const out: Ingredient[] = []
  const seen = new Set<string>()

  for (const item of ingredients) {
    const rename = RENAMED_CATALOG_IDS[item.id]
    if (REMOVED_CATALOG_IDS.has(item.id) && !rename) continue

    let next: Ingredient = rename
      ? { ...item, id: rename.id, name: rename.name }
      : item

    if (
      next.id === 'brand-broken-bell-small-batch-bourbon' &&
      /single\s+batch/i.test(next.name)
    ) {
      next = { ...next, name: 'Broken Bell Small Batch Bourbon' }
    }

    if (/bruichladdich trilogy/i.test(next.name)) {
      next = { ...next, name: next.name.replace(/\s*Trilogy\s*/i, ' ').replace(/\s+/g, ' ').trim() }
    }

    if (seen.has(next.id)) continue
    seen.add(next.id)
    out.push(next)
  }

  return out
}

interface CatalogCache {
  version: number
  ingredients: Ingredient[]
  drinks: Drink[]
}

/** Live bindings — importers see updates after loadCatalog() completes. */
export let SEED_INGREDIENTS: Ingredient[] = [...CORE_SEED_INGREDIENTS]
export let SEED_DRINKS: Drink[] = [...CORE_SEED_DRINKS]

let catalogLoaded = false
let catalogRevision = 0
let loadPromise: Promise<void> | null = null
const catalogListeners = new Set<() => void>()

const CATALOG_FETCH_MS = 20_000

function notifyCatalogListeners(): void {
  catalogRevision += 1
  for (const listener of catalogListeners) listener()
}

export function getCatalogRevision(): number {
  return catalogRevision
}

export function subscribeCatalogLoaded(listener: () => void): () => void {
  catalogListeners.add(listener)
  return () => catalogListeners.delete(listener)
}

async function fetchWithTimeout(
  url: string,
  ms = CATALOG_FETCH_MS,
  cache: RequestCache = 'no-cache'
): Promise<Response> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), ms)
  try {
    return await fetch(url, { signal: controller.signal, cache })
  } finally {
    window.clearTimeout(timer)
  }
}

function readCache(): CatalogCache | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CatalogCache
    if (!parsed?.ingredients?.length || !parsed?.drinks?.length || parsed.version == null) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

function writeCache(version: number, ingredients: Ingredient[], drinks: Drink[]): void {
  try {
    const payload: CatalogCache = { version, ingredients, drinks }
    localStorage.setItem(CACHE_KEY, JSON.stringify(payload))
  } catch {
    // Quota or private mode — still works without cache
  }
}

function applyCatalog(extIngredients: Ingredient[], extDrinks: Drink[]): void {
  const migrated = migrateCatalogIngredients(extIngredients)
  SEED_INGREDIENTS = pruneRedundantGenerics([
    ...CORE_SEED_INGREDIENTS,
    ...migrated.map((item) => enrichWithUsState(item)),
  ])
  const extDrinkIds = new Set(extDrinks.map((d) => d.id))
  SEED_DRINKS = [...CORE_SEED_DRINKS.filter((d) => !extDrinkIds.has(d.id)), ...extDrinks]
  catalogLoaded = true
  notifyCatalogListeners()
}

/** Drop cached catalog JSON so the next load fetches fresh data from the server. */
export function clearCatalogCache(): void {
  try {
    localStorage.removeItem(CACHE_KEY)
    localStorage.removeItem('pourfolio-catalog-v2')
  } catch {
    // private mode
  }
}

async function fetchRemoteVersion(base: string): Promise<number> {
  try {
    const versionRes = await fetchWithTimeout(`${base}catalog/version.json`, CATALOG_FETCH_MS, 'no-store')
    if (!versionRes.ok) return 0
    const data = (await versionRes.json()) as { version?: number }
    return data.version ?? 0
  } catch {
    return 0
  }
}

function markCatalogReady(): void {
  if (catalogLoaded) return
  catalogLoaded = true
  notifyCatalogListeners()
}

export function isCatalogLoaded(): boolean {
  return catalogLoaded
}

export function useCatalogReady(): boolean {
  return useSyncExternalStore(
    subscribeCatalogLoaded,
    () => catalogLoaded,
    () => true
  )
}

export async function loadCatalog(): Promise<void> {
  if (loadPromise) return loadPromise

  loadPromise = (async () => {
    const base = import.meta.env.BASE_URL
    const cached = readCache()
    const remoteVersion = await fetchRemoteVersion(base)
    const cacheIsFresh = cached != null && remoteVersion > 0 && cached.version >= remoteVersion

    if (cacheIsFresh) {
      if (!catalogLoaded) applyCatalog(cached.ingredients, cached.drinks)
      return
    }

    if (cached && remoteVersion === 0) {
      if (!catalogLoaded) applyCatalog(cached.ingredients, cached.drinks)
      return
    }

    try {
      const qs = remoteVersion > 0 ? `?v=${remoteVersion}` : ''
      const [ingRes, drinkRes] = await Promise.all([
        fetchWithTimeout(`${base}catalog/ingredients.json${qs}`),
        fetchWithTimeout(`${base}catalog/drinks.json${qs}`),
      ])
      if (!ingRes.ok || !drinkRes.ok) {
        if (cached) applyCatalog(cached.ingredients, cached.drinks)
        else markCatalogReady()
        return
      }

      const extIngredients = migrateCatalogIngredients((await ingRes.json()) as Ingredient[])
      const extDrinks = (await drinkRes.json()) as Drink[]
      const version = remoteVersion || Date.now()

      applyCatalog(extIngredients, extDrinks)
      writeCache(version, extIngredients, extDrinks)
    } catch {
      if (cached) applyCatalog(cached.ingredients, cached.drinks)
      else markCatalogReady()
    }
  })()

  return loadPromise
}

// Warm catalog from localStorage before React mounts (repeat visits).
hydrateCatalogFromStorage()

function hydrateCatalogFromStorage(): void {
  if (catalogLoaded) return
  const cached = readCache()
  if (cached) applyCatalog(cached.ingredients, cached.drinks)
}

export function getIngredientByGeneric(genericName: string): Ingredient | undefined {
  return SEED_INGREDIENTS.find((i) => i.genericName === genericName && i.name === genericName)
    ?? SEED_INGREDIENTS.find((i) => i.genericName === genericName)
}
