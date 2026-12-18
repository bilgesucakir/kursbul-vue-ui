/**
 * The search filters (API doc 18) and their place in the address (DESIGN.md section 6, item 8: back and shared links work).
 *
 * The address keys are the API's own parameter names (`?types=SPORTS&age=9&districtId=12`), so the address of the page and the
 * request to the API are made by the same code. The address is read defensively: an unknown key, a bad value or a combination
 * the API would refuse (400) is dropped, never sent. This file has no Vue in it, so it can be tested alone.
 */
import { LIST_SIZE } from '@/pageSize'
import type {
  AccessibilityFeature,
  CourseDisabilityApproach,
  CourseType,
  DeliveryMode,
  DisabilityType,
  EquipmentFilter,
  LessonFormat,
  PeriodType,
  ProviderType,
  SearchSort,
} from '@/api/types'

export const COURSE_TYPES: readonly CourseType[] = ['SPORTS', 'ART', 'MUSIC', 'CRAFTS_HOBBIES', 'EDUCATION']
export const LESSON_FORMATS: readonly LessonFormat[] = ['GROUP', 'ONE_TO_ONE']
export const PERIOD_TYPES: readonly PeriodType[] = ['ALL_YEAR', 'SEASONAL', 'FIXED_DURATION']
export const PROVIDER_TYPES: readonly ProviderType[] = ['CLUB', 'SCHOOL', 'MUNICIPALITY', 'INDIVIDUAL']
export const DISABILITY_TYPES: readonly DisabilityType[] = ['PHYSICAL', 'VISUAL', 'HEARING', 'INTELLECTUAL', 'AUTISM_SPECTRUM', 'OTHER']
export const DISABILITY_APPROACHES: readonly CourseDisabilityApproach[] = ['STANDARD', 'INCLUSIVE', 'DISABILITY_SPECIFIC']
export const ACCESSIBILITY_FEATURES: readonly AccessibilityFeature[] = [
  'STEP_FREE_ACCESS',
  'LIFT_OR_SINGLE_FLOOR',
  'ACCESSIBLE_TOILET',
  'ACCESSIBLE_CHANGING_ROOM',
  'ACCESSIBLE_PARKING',
]
export const EQUIPMENT_FILTERS: readonly EquipmentFilter[] = ['NONE_NEEDED', 'PROVIDED', 'RENTAL']
export const SORTS: readonly SearchSort[] = ['DISTANCE', 'PRICE', 'PRICE_DESC', 'NEWEST', 'OLDEST', 'NAME_ASC', 'NAME_DESC', 'RELEVANCE']
export const DELIVERY_MODES: readonly DeliveryMode[] = ['IN_PERSON', 'ONLINE']
export const GENDERS = ['MALE', 'FEMALE'] as const
/** The distances the select offers (km). The API takes 0.1 to 50 and uses 10 when none is sent. */
export const RADIUS_STEPS: readonly number[] = [1, 2, 5, 10, 20, 50]
export const DEFAULT_RADIUS = 10
export const MAX_QUERY_LENGTH = 100
export const PAGE_SIZE = LIST_SIZE
/** The API refuses a page above 10000. */
export const MAX_PAGE = 10001

export interface SearchFilters {
  q?: string
  types?: CourseType[]
  categoryIds?: number[]
  branchIds?: number[]
  subBranchIds?: number[]
  /** One or both; none = no filter. */
  lessonFormat?: LessonFormat[]
  age?: number
  grade?: number
  gender?: 'MALE' | 'FEMALE'
  days?: number[]
  startAfter?: string
  endBefore?: string
  minSessionsPerWeek?: number
  maxSessionsPerWeek?: number
  minHoursPerWeek?: number
  maxHoursPerWeek?: number
  /** true: free only, false: paid only. */
  free?: boolean
  discounted?: true
  minPrice?: number
  maxPrice?: number
  periodTypes?: PeriodType[]
  dateFrom?: string
  dateTo?: string
  para?: true
  /** true / false, sports only. */
  tryoutRequired?: boolean
  freeTrial?: true
  acceptingApplications?: true
  providerTypes?: ProviderType[]
  openToDisabilities?: true
  disabilityTypes?: DisabilityType[]
  disabilityApproach?: CourseDisabilityApproach
  wheelchairAccessible?: true
  accessibilityFeatures?: AccessibilityFeature[]
  equipment?: EquipmentFilter[]
  noExtraFees?: true
  /** IN_PERSON and / or ONLINE; none or both = no restriction (with a place, online courses are then added). Old `online=` links are read into this. */
  deliveryModes?: DeliveryMode[]
  lat?: number
  lng?: number
  radiusKm?: number
  cityId?: number
  districtId?: number
  neighborhoodId?: number
  includeOnline?: true
  sort?: SearchSort
}

type FilterKey = keyof SearchFilters

type Spec =
  | { kind: 'text'; max: number }
  | { kind: 'int'; min: number; max: number }
  | { kind: 'num'; min: number; max: number }
  | { kind: 'flag' }
  | { kind: 'tri' }
  | { kind: 'time' }
  | { kind: 'date' }
  | { kind: 'one'; values: readonly string[] }
  | { kind: 'many'; values: readonly string[] }
  | { kind: 'ids' }
  | { kind: 'ints'; min: number; max: number }

const MAX_IDS = 50
const ID = { kind: 'int', min: 1, max: 2_147_483_647 } as const
const MONEY = { kind: 'num', min: 0, max: 1_000_000 } as const

/** What each key may hold. The order here is the order of the address. */
const SPECS: Record<FilterKey, Spec> = {
  q: { kind: 'text', max: MAX_QUERY_LENGTH },
  types: { kind: 'many', values: COURSE_TYPES },
  categoryIds: { kind: 'ids' },
  branchIds: { kind: 'ids' },
  subBranchIds: { kind: 'ids' },
  lessonFormat: { kind: 'many', values: LESSON_FORMATS },
  age: { kind: 'int', min: 0, max: 120 },
  grade: { kind: 'int', min: 1, max: 13 },
  gender: { kind: 'one', values: GENDERS },
  days: { kind: 'ints', min: 1, max: 7 },
  startAfter: { kind: 'time' },
  endBefore: { kind: 'time' },
  minSessionsPerWeek: { kind: 'int', min: 0, max: 100 },
  maxSessionsPerWeek: { kind: 'int', min: 0, max: 100 },
  minHoursPerWeek: { kind: 'num', min: 0, max: 168 },
  maxHoursPerWeek: { kind: 'num', min: 0, max: 168 },
  free: { kind: 'tri' },
  discounted: { kind: 'flag' },
  minPrice: MONEY,
  maxPrice: MONEY,
  periodTypes: { kind: 'many', values: PERIOD_TYPES },
  dateFrom: { kind: 'date' },
  dateTo: { kind: 'date' },
  para: { kind: 'flag' },
  tryoutRequired: { kind: 'tri' },
  freeTrial: { kind: 'flag' },
  acceptingApplications: { kind: 'flag' },
  providerTypes: { kind: 'many', values: PROVIDER_TYPES },
  openToDisabilities: { kind: 'flag' },
  disabilityTypes: { kind: 'many', values: DISABILITY_TYPES },
  disabilityApproach: { kind: 'one', values: DISABILITY_APPROACHES },
  wheelchairAccessible: { kind: 'flag' },
  accessibilityFeatures: { kind: 'many', values: ACCESSIBILITY_FEATURES },
  equipment: { kind: 'many', values: EQUIPMENT_FILTERS },
  noExtraFees: { kind: 'flag' },
  deliveryModes: { kind: 'many', values: DELIVERY_MODES },
  lat: { kind: 'num', min: -90, max: 90 },
  lng: { kind: 'num', min: -180, max: 180 },
  radiusKm: { kind: 'num', min: 0.1, max: 50 },
  cityId: ID,
  districtId: ID,
  neighborhoodId: ID,
  includeOnline: { kind: 'flag' },
  sort: { kind: 'one', values: SORTS },
}

const KEYS = Object.keys(SPECS) as FilterKey[]

/** Keys that are the place (own inputs on the page), not "filters" in the side panel. */
export const PLACE_KEYS: readonly FilterKey[] = ['lat', 'lng', 'radiusKm', 'cityId', 'districtId', 'neighborhoodId', 'includeOnline']
const NOT_COUNTED: readonly FilterKey[] = ['q', 'sort', ...PLACE_KEYS]
/** What the map never sends: the area of the map replaces the place, and online courses have no pin. */
const MAP_DROPPED: readonly FilterKey[] = ['sort', 'includeOnline', 'lat', 'lng', 'radiusKm', 'cityId', 'districtId', 'neighborhoodId']

type Raw = string | null | undefined | (string | null)[]

function flat(raw: Raw): string[] {
  const list = Array.isArray(raw) ? raw : [raw]
  return list.filter((x): x is string => typeof x === 'string')
}

function splitList(raw: Raw): string[] {
  return flat(raw)
    .flatMap((s) => s.split(','))
    .map((s) => s.trim())
    .filter((s) => s !== '')
}

const NUMBER_RE = /^-?\d+(\.\d+)?$/
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

function validDate(v: string): boolean {
  const m = DATE_RE.exec(v)
  if (!m) return false
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  const date = new Date(y, mo - 1, d)
  return y >= 1900 && y <= 2200 && date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d
}

function parseNumber(v: string, min: number, max: number, whole: boolean): number | undefined {
  if (!NUMBER_RE.test(v)) return undefined
  const n = Number(v)
  if (!Number.isFinite(n) || n < min || n > max) return undefined
  if (whole && !Number.isInteger(n)) return undefined
  return n
}

/** Coordinates in an address are kept to two decimals (about 1 km): a shared link must not carry an exact position. */
export function roundCoord(n: number): number {
  return Math.round(n * 100) / 100
}

function parseOne(key: FilterKey, spec: Spec, raw: Raw): unknown {
  const first = flat(raw)[0]
  switch (spec.kind) {
    case 'text': {
      const v = (first ?? '').trim().replace(/\s+/g, ' ')
      return v === '' ? undefined : v.slice(0, spec.max)
    }
    case 'int':
      return first === undefined ? undefined : parseNumber(first.trim(), spec.min, spec.max, true)
    case 'num': {
      if (first === undefined) return undefined
      const n = parseNumber(first.trim(), spec.min, spec.max, false)
      if (n === undefined) return undefined
      return key === 'lat' || key === 'lng' ? roundCoord(n) : Math.round(n * 100) / 100
    }
    case 'flag':
      return first === 'true' ? true : undefined
    case 'tri':
      return first === 'true' ? true : first === 'false' ? false : undefined
    case 'time':
      return first !== undefined && TIME_RE.test(first.trim()) ? first.trim() : undefined
    case 'date':
      return first !== undefined && validDate(first.trim()) ? first.trim() : undefined
    case 'one': {
      const v = first?.trim()
      return v !== undefined && spec.values.includes(v) ? v : undefined
    }
    case 'many': {
      const picked = new Set(splitList(raw).filter((v) => spec.values.includes(v)))
      const list = spec.values.filter((v) => picked.has(v))
      return list.length ? list : undefined
    }
    case 'ids': {
      const ids = new Set<number>()
      for (const part of splitList(raw)) {
        const n = parseNumber(part, 1, 2_147_483_647, true)
        if (n !== undefined) ids.add(n)
      }
      const list = [...ids].sort((a, b) => a - b).slice(0, MAX_IDS)
      return list.length ? list : undefined
    }
    case 'ints': {
      const ids = new Set<number>()
      for (const part of splitList(raw)) {
        const n = parseNumber(part, spec.min, spec.max, true)
        if (n !== undefined) ids.add(n)
      }
      const list = [...ids].sort((a, b) => a - b)
      return list.length ? list : undefined
    }
  }
}

/**
 * Drops what the API would refuse or what makes no sense together (see doc 18): a point needs both coordinates, a district needs its
 * city, a maximum below its minimum, a sort that needs a point or a text, and the filters that belong to one course type.
 * The page never sends a request that is certain to be a 400.
 */
export function normalizeFilters(input: SearchFilters): SearchFilters {
  const f: SearchFilters = { ...input }
  const drop = (...keys: FilterKey[]) => {
    for (const k of keys) delete f[k]
  }
  if (f.lat === undefined || f.lng === undefined) drop('lat', 'lng', 'radiusKm')
  if (onlineOnly(f)) drop(...PLACE_KEYS)
  if (f.deliveryModes) drop('includeOnline')
  if (f.districtId === undefined || f.cityId === undefined) drop('districtId', 'neighborhoodId')
  if (f.neighborhoodId !== undefined && f.districtId === undefined) drop('neighborhoodId')
  if (f.includeOnline && f.lat === undefined && f.cityId === undefined) drop('includeOnline')
  if (f.minPrice !== undefined && f.maxPrice !== undefined && f.maxPrice < f.minPrice) drop('maxPrice')
  if (f.minSessionsPerWeek !== undefined && f.maxSessionsPerWeek !== undefined && f.maxSessionsPerWeek < f.minSessionsPerWeek) drop('maxSessionsPerWeek')
  if (f.minHoursPerWeek !== undefined && f.maxHoursPerWeek !== undefined && f.maxHoursPerWeek < f.minHoursPerWeek) drop('maxHoursPerWeek')
  if (f.dateFrom !== undefined && f.dateTo !== undefined && f.dateTo < f.dateFrom) drop('dateTo')
  if (f.free === true) drop('minPrice', 'maxPrice', 'discounted')
  if (!f.types?.includes('SPORTS')) drop('gender', 'para', 'tryoutRequired')
  if (!f.types?.includes('EDUCATION')) drop('grade')
  if (f.sort === 'DISTANCE' && f.lat === undefined) drop('sort')
  if (f.sort === 'RELEVANCE' && f.q === undefined) drop('sort')
  return f
}

/** Only online courses are asked for: the place does not apply. */
export function onlineOnly(f: SearchFilters): boolean {
  return f.deliveryModes?.length === 1 && f.deliveryModes[0] === 'ONLINE'
}

type QueryInput = Record<string, Raw>

export type SearchView = 'list' | 'map'

export interface SearchState {
  filters: SearchFilters
  view: SearchView
  /** 1-based, as the address shows it. */
  page: number
}

/** Reads the address. Anything unknown or bad is ignored. */
export function parseSearchQuery(query: QueryInput): SearchState {
  const f: Record<string, unknown> = {}
  for (const key of KEYS) {
    const v = parseOne(key, SPECS[key], query[key])
    if (v !== undefined) f[key] = v
  }
  // An old link with online=true / false
  if (f.deliveryModes === undefined) {
    const old = parseOne('online' as FilterKey, { kind: 'tri' }, query.online)
    if (old !== undefined) f.deliveryModes = [old ? 'ONLINE' : 'IN_PERSON']
  }
  const first = flat(query.page)[0]
  const n = first === undefined ? NaN : Number(first)
  const page = Number.isInteger(n) && n >= 1 && n <= MAX_PAGE ? n : 1
  return { filters: normalizeFilters(f as SearchFilters), view: flat(query.view)[0] === 'map' ? 'map' : 'list', page }
}

function serializeValue(key: FilterKey, v: unknown): string {
  if (!Array.isArray(v)) return String(v)
  const spec = SPECS[key]
  // One fixed order, so the same choice is always the same address
  const list = spec.kind === 'many' ? spec.values.filter((x) => v.includes(x)) : [...v].sort((a, b) => Number(a) - Number(b))
  return list.join(',')
}

/** The filters as address (and API) parameters, in a fixed order. Nothing empty is written. */
export function serializeFilters(filters: SearchFilters): Record<string, string> {
  const out: Record<string, string> = {}
  const f = normalizeFilters(filters) as Record<string, unknown>
  for (const key of KEYS) {
    const v = f[key]
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)) continue
    out[key] = serializeValue(key, v)
  }
  return out
}

/** The address of a search: the filters, the view (only when it is the map) and the page (only after the first). */
export function serializeSearch(state: SearchState): Record<string, string> {
  const out = serializeFilters(state.filters)
  if (state.view === 'map') out.view = 'map'
  if (state.page > 1) out.page = String(state.page)
  return out
}

/** The query string of `GET /courses/search`: the filters plus the 0-based page. */
export function searchParams(filters: SearchFilters, page: number, size = PAGE_SIZE): URLSearchParams {
  const p = new URLSearchParams(serializeFilters(filters))
  // Nothing picked means every kind of course: with a place the API then has to be asked for the online ones too
  const hasPlace = filters.lat !== undefined || filters.cityId !== undefined
  if (hasPlace && filters.deliveryModes === undefined) p.set('includeOnline', 'true')
  p.set('page', String(Math.max(0, page - 1)))
  p.set('size', String(size))
  return p
}

/** The filters of the map request, without the place and the sort (the visible area replaces them). */
export function mapFilterParams(filters: SearchFilters): Record<string, string> {
  const f: SearchFilters = { ...filters }
  for (const k of MAP_DROPPED) delete f[k]
  // Online courses have no pin: online only is never asked of the map (the page says so), "both" is no restriction
  if (f.deliveryModes?.includes('ONLINE')) delete f.deliveryModes
  return serializeFilters(f)
}

/** How many side-panel filters are set (the text, the place and the sort are not counted: they have their own inputs). */
export function activeFilterCount(filters: SearchFilters): number {
  const f = filters as Record<string, unknown>
  return KEYS.filter((k) => !NOT_COUNTED.includes(k) && f[k] !== undefined).length
}

/** Removes the side-panel filters; the text, the place and the sort stay. */
export function clearPanelFilters(filters: SearchFilters): SearchFilters {
  const keep: SearchFilters = {}
  for (const k of NOT_COUNTED) {
    const v = (filters as Record<string, unknown>)[k]
    if (v !== undefined) (keep as Record<string, unknown>)[k] = v
  }
  return normalizeFilters(keep)
}

/** The next distance step above the one in use, or null when it is already the widest. */
export function widerRadius(filters: SearchFilters): number | null {
  if (filters.lat === undefined) return null
  const now = filters.radiusKm ?? DEFAULT_RADIUS
  return RADIUS_STEPS.find((r) => r > now) ?? null
}

/** Types given a change that makes ids of other types meaningless: the branch and category choices start again. */
export function withTypes(filters: SearchFilters, types: CourseType[]): SearchFilters {
  const next: SearchFilters = { ...filters }
  delete next.categoryIds
  delete next.branchIds
  delete next.subBranchIds
  if (types.length) next.types = COURSE_TYPES.filter((t) => types.includes(t))
  else delete next.types
  return normalizeFilters(next)
}

/** One in person / online mode switched on or off (both on is allowed; none is no filter), in the canonical order. */
export function withDeliveryMode(filters: SearchFilters, mode: DeliveryMode, on: boolean): SearchFilters {
  return withValue(filters, 'deliveryModes', toggleIn(filters.deliveryModes, mode, on).sort((x, y) => DELIVERY_MODES.indexOf(x) - DELIVERY_MODES.indexOf(y)))
}

/** One lesson format (Grup, Birebir) switched on or off; both on is allowed, none is no filter. */
export function withLessonFormat(filters: SearchFilters, format: LessonFormat, on: boolean): SearchFilters {
  return withValue(filters, 'lessonFormat', toggleIn(filters.lessonFormat, format, on).sort((x, y) => LESSON_FORMATS.indexOf(x) - LESSON_FORMATS.indexOf(y)))
}

/** Course types and branches together (the grouped list): sub-branches and categories go, both lists are set. */
export function withTypesAndBranches(filters: SearchFilters, types: CourseType[], branchIds: number[]): SearchFilters {
  const next: SearchFilters = { ...filters }
  delete next.categoryIds
  delete next.subBranchIds
  if (types.length) next.types = COURSE_TYPES.filter((x) => types.includes(x))
  else delete next.types
  if (branchIds.length) next.branchIds = [...branchIds].sort((a, b) => a - b)
  else delete next.branchIds
  return normalizeFilters(next)
}

/** Sets or removes one key (an empty list, an empty string or undefined removes it). */
export function withValue<K extends FilterKey>(filters: SearchFilters, key: K, value: SearchFilters[K] | '' | null): SearchFilters {
  const next: SearchFilters = { ...filters }
  if (value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)) delete next[key]
  else next[key] = value as never
  return normalizeFilters(next)
}

/** A list with one value switched on or off, in the canonical order of the list of allowed values. */
export function toggleIn<T extends string | number>(list: readonly T[] | undefined, value: T, on: boolean): T[] {
  const set = new Set(list ?? [])
  if (on) set.add(value)
  else set.delete(value)
  return [...set].sort((a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : 0))
}

/** A chosen city: the district and neighbourhood of the old city are dropped, and so is a near-me point (one place at a time). */
export function withCity(filters: SearchFilters, cityId: number | null): SearchFilters {
  const next: SearchFilters = { ...filters }
  for (const k of ['districtId', 'neighborhoodId', 'lat', 'lng', 'radiusKm'] as const) delete next[k]
  if (cityId === null) delete next.cityId
  else next.cityId = cityId
  return normalizeFilters(next)
}

export function withDistrict(filters: SearchFilters, districtId: number | null): SearchFilters {
  const next: SearchFilters = { ...filters }
  delete next.neighborhoodId
  if (districtId === null) delete next.districtId
  else next.districtId = districtId
  return normalizeFilters(next)
}

/** The browser's position (rounded to about 1 km). It replaces a chosen place, and the sort starts at the distance. */
export function withPoint(filters: SearchFilters, lat: number, lng: number): SearchFilters {
  const next: SearchFilters = { ...filters }
  for (const k of ['cityId', 'districtId', 'neighborhoodId'] as const) delete next[k]
  if (onlineOnly(next)) delete next.deliveryModes
  next.lat = roundCoord(lat)
  next.lng = roundCoord(lng)
  return normalizeFilters(next)
}

export function withoutPoint(filters: SearchFilters): SearchFilters {
  const next: SearchFilters = { ...filters }
  for (const k of ['lat', 'lng', 'radiusKm'] as const) delete next[k]
  if (next.sort === 'DISTANCE') delete next.sort
  return normalizeFilters(next)
}

/** The sort in use: the one in the address, else the API's default (distance with a point, newest without). */
export function effectiveSort(filters: SearchFilters): SearchSort {
  return filters.sort ?? (filters.lat !== undefined ? 'DISTANCE' : 'NEWEST')
}

/** The sorts that can be chosen now (distance needs a point, match needs a text). */
export function availableSorts(filters: SearchFilters): SearchSort[] {
  return SORTS.filter((s) => (s === 'DISTANCE' ? filters.lat !== undefined : s === 'RELEVANCE' ? filters.q !== undefined : true))
}
