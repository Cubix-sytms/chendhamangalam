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

export interface ReceiptMergeableItem {
  Name?: unknown;
  Star?: unknown;
  Name2?: unknown;
  Star2?: unknown;
  Remarks?: unknown;
  Qty?: unknown;
  Rate?: unknown;
  Amount?: unknown;
  VazhipadDate?: unknown;
  EvazDate?: unknown;
}

export interface MergeReceiptItemsOptions {
  includeDate?: boolean;
}

function normalizeReceiptKeyPart(value: unknown): string {
  return String(value ?? '').normalize('NFC').trim().toLowerCase();
}

function resolveItemAmount(item: ReceiptMergeableItem, qty: number, rate: number): number {
  const raw = item.Amount;
  if (raw !== undefined && raw !== null && String(raw).trim() !== '') {
    return Number(raw) || 0;
  }
  return qty * rate;
}

/**
 * Merges repeated entries for the same devotee/star/rate within a receipt group
 * while summing quantities and amounts and preserving first-seen order.
 */
export function mergeReceiptItems<T extends ReceiptMergeableItem>(
  items: readonly T[],
  options: MergeReceiptItemsOptions = {},
): T[] {
  const merged: T[] = [];
  const byFullKey = new Map<string, number>();
  const firstByBaseKey = new Map<string, number>();

  for (const item of items) {
    const qty = Number(item.Qty ?? 0) || 0;
    const rate = Number(item.Rate ?? 0) || 0;
    const amount = resolveItemAmount(item, qty, rate);

    const datePart = options.includeDate
      ? normalizeReceiptKeyPart(item.VazhipadDate ?? item.EvazDate)
      : '';
    const baseKey = [
      normalizeReceiptKeyPart(item.Name),
      normalizeReceiptKeyPart(item.Star),
      normalizeReceiptKeyPart(item.Name2),
      normalizeReceiptKeyPart(item.Star2),
      normalizeReceiptKeyPart(item.Remarks),
      datePart,
    ].join('\u0000');

    const isZeroContinuation = qty === 0 && rate === 0 && amount === 0;
    const fullKey = `${baseKey}\u0000${rate}`;
    const targetIndex = isZeroContinuation
      ? firstByBaseKey.get(baseKey)
      : byFullKey.get(fullKey);

    if (targetIndex === undefined) {
      const nextIndex = merged.length;
      if (!isZeroContinuation) {
        byFullKey.set(fullKey, nextIndex);
      }
      if (!firstByBaseKey.has(baseKey)) {
        firstByBaseKey.set(baseKey, nextIndex);
      }
      merged.push({ ...item });
      continue;
    }

    const existing = merged[targetIndex];
    const existingQty = Number(existing.Qty ?? 0) || 0;
    const existingRate = Number(existing.Rate ?? 0) || 0;
    const existingAmount = resolveItemAmount(existing, existingQty, existingRate);

    merged[targetIndex] = {
      ...existing,
      Qty: existingQty + qty,
      Amount: existingAmount + amount,
    };
  }

  return merged;
}
