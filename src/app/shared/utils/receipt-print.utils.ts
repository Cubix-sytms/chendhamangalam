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

/** Resolves the normalized lowercase printer layout from localStorage or a cached value. */
export function resolvePrinterLayout(cachedLayout?: string | null): string {
  const stored = typeof localStorage !== 'undefined' ? localStorage.getItem('Printer') : '';
  return String(stored || cachedLayout || '').trim().toLowerCase();
}

export interface StandardReceiptDocumentOptions {
  fontSize?: string;
  fontWeight?: string;
  absoluteDivs?: boolean;
  centerSheet?: boolean;
}

/** Builds a 6in x 4in pre-printed / laser / dot-matrix receipt HTML document. */
export function buildStandardReceiptDocument(
  bodyHtml: string,
  options: StandardReceiptDocumentOptions = {},
): string {
  const fontSize = options.fontSize ?? '12px';
  const fontWeight = options.fontWeight ?? 'bold';
  const marginRule = options.centerSheet ? 'margin: 0 auto;' : '';
  const absoluteDivCss = options.absoluteDivs ? 'div { position: absolute; }' : '';

  return `<!DOCTYPE html>
<html>
  <head>
    <title>Print Receipt</title>
    <style>
      body {
        margin: 0;
        padding: 0;
        font-family: Arial, sans-serif;
        font-size: ${fontSize};
        font-weight: ${fontWeight};
      }
      .receipt-sheet {
        width: 6in;
        min-height: 4in;
        position: relative;
        box-sizing: border-box;
        ${marginRule}
      }
      ${absoluteDivCss}
    </style>
  </head>
  <body>
    <div class="receipt-sheet">${bodyHtml}</div>
  </body>
</html>`;
}

/** Builds an 80mm thermal receipt HTML document. */
export function buildThermalReceiptDocument(bodyHtml: string): string {
  return `<!DOCTYPE html>
<html>
  <head>
    <title>Print Receipt</title>
    <style>
      body {
        margin: 6px;
        padding: 0;
        font-family: Arial, sans-serif;
        text-align: left;
        color: #000;
      }
      .receipt-page {
        position: relative;
        width: 80mm;
        height: auto;
        margin: 0 auto;
        padding: 8px;
        box-sizing: border-box;
        overflow: hidden;
      }
      .receipt-header {
        font-size: 13pt;
        font-weight: bold;
        text-align: center;
        margin-bottom: 2px;
        white-space: normal;
        word-break: break-word;
      }
      .receipt-sub-header {
        font-size: 8.5pt;
        text-align: center;
        margin-bottom: 6px;
        font-weight: bold;
        white-space: pre-line;
        word-break: break-word;
      }
      hr {
        border: 0;
        border-top: 1px dashed #000;
        margin: 6px 0;
      }
      .receipt-title {
        font-size: 11pt;
        font-weight: bold;
        text-align: center;
        margin: 4px 0 6px;
        text-transform: uppercase;
      }
      .receipt-row {
        display: flex;
        justify-content: space-between;
        gap: 8px;
        font-size: 10pt;
        font-weight: bold;
        margin: 4px 0;
      }
      .receipt-content {
        text-align: left;
        font-size: 10pt;
        margin: 4px 0;
        font-weight: bold;
        word-break: break-word;
      }
      .receipt-total {
        margin: 8px 0;
        font-weight: bold;
        font-size: 12pt;
        border-top: 1px solid #000;
        border-bottom: 1px dashed #000;
        padding: 8px 0;
        text-align: left;
      }
      .receipt-footer-ut {
        font-size: 9pt;
        margin-top: 3px;
        font-weight: bold;
        text-align: left;
      }
      @media print {
        @page { margin: 0; }
        body { margin: 4px; }
      }
    </style>
  </head>
  <body>
    ${bodyHtml}
  </body>
</html>`;
}

function printViaHiddenIframe(html: string): boolean {
  if (typeof document === 'undefined' || !document.body) {
    return false;
  }

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);

  const frameWindow = iframe.contentWindow;
  const frameDoc = iframe.contentDocument || frameWindow?.document;
  if (!frameWindow || !frameDoc) {
    iframe.remove();
    return false;
  }

  let printed = false;
  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    iframe.remove();
  };

  const triggerPrint = () => {
    if (printed) return;
    printed = true;
    try {
      frameWindow.onafterprint = cleanup;
      frameWindow.focus();
      frameWindow.print();
    } finally {
      setTimeout(cleanup, 60000);
    }
  };

  iframe.onload = triggerPrint;
  frameDoc.open();
  frameDoc.write(html);
  frameDoc.close();
  setTimeout(triggerPrint, 250);
  return true;
}

/** Opens a print dialog in a popup window, falling back to a hidden iframe if popups are blocked. */
export function openPrintDocument(html: string): boolean {
  if (typeof window === 'undefined') {
    return false;
  }

  const printWindow = window.open('', '_blank', 'height=600,width=800');
  if (!printWindow || !printWindow.document) {
    return printViaHiddenIframe(html);
  }

  let printed = false;
  const triggerPrint = () => {
    if (printed || printWindow.closed) return;
    printed = true;
    printWindow.onafterprint = () => {
      if (!printWindow.closed) {
        printWindow.close();
      }
    };
    printWindow.focus();
    printWindow.print();
  };

  printWindow.onload = triggerPrint;
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  setTimeout(triggerPrint, 250);
  return true;
}
