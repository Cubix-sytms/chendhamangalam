/** Keep matching vazhipads together in first-entry order, preserving every row. */
export function groupRowsByVazhipad<T extends { Vazhipad?: unknown }>(items: readonly T[]): T[] {
  const groups = new Map<string, T[]>();

  for (const item of items) {
    const key = String(item.Vazhipad ?? '').trim();
    const group = groups.get(key);
    if (group) {
      group.push(item);
    } else {
      groups.set(key, [item]);
    }
  }

  return Array.from(groups.values()).flat();
}

function cleanAddressValue(value: unknown): string {
  const trimmed = String(value ?? '').trim();
  const normalized = trimmed.toLowerCase();
  return trimmed && normalized !== 'null' && normalized !== 'undefined' ? trimmed : '';
}

/** Resolves a displayable temple address from cached storage or a component field. */
export function resolveTempleAddress(templeAddress: unknown): string {
  const storedAddress = typeof localStorage !== 'undefined' ? localStorage.getItem('Address') : '';
  return cleanAddressValue(storedAddress) || cleanAddressValue(templeAddress);
}
