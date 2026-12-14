import { typesData } from '@hellfall/shared/data';

export const REAL_MAGIC_SUPERTYPES = [
  'Basic',
  'Legendary',
  'Ongoing',
  'Snow',
  'World',
] as const;

export const REAL_MAGIC_CARD_TYPES = [
  'Artifact',
  'Battle',
  'Conspiracy',
  'Creature',
  'Dungeon',
  'Enchantment',
  'Instant',
  'Kindred',
  'Land',
  'Phenomenon',
  'Plane',
  'Planeswalker',
  'Scheme',
  'Sorcery',
  'Tribal',
  'Vanguard',
] as const;

/**
 * Returns `allValues` with any entries from `priorityValues` (in their given order) placed first,
 * preserving the relative order of the remaining entries.
 */
export function prioritizeValues(
  allValues: readonly string[],
  priorityValues: readonly string[]
): string[] {
  const allSet = new Set(allValues);
  const prioritySet = new Set(priorityValues);
  const prioritized = priorityValues.filter(value => allSet.has(value));
  const remaining = allValues.filter(value => !prioritySet.has(value));
  return [...prioritized, ...remaining];
}

export const SUPERTYPE_OPTIONS = prioritizeValues(typesData.data, REAL_MAGIC_SUPERTYPES);

export const TYPE_OPTIONS = prioritizeValues(typesData.data, REAL_MAGIC_CARD_TYPES);

export const SEARCH_TYPE_OPTIONS = prioritizeValues(typesData.data, [
  ...REAL_MAGIC_CARD_TYPES,
  ...REAL_MAGIC_SUPERTYPES,
]);
