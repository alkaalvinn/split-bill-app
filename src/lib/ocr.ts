import { ReceiptItem, OCRResult } from '@/types';
import { performOCR, performBatchOCR, checkAPIHealth } from './api';

// Re-export the main OCR function with the same interface
export { performOCR, performBatchOCR };

// Legacy compatibility exports
export { parseRupiah, enhanceIndonesianOCR } from './utils';

// Export API health check for use in components
export { checkAPIHealth };

// Legacy function for extracting items from text (keep for compatibility)
export function extractItemsFromText(text: string): ReceiptItem[] {
  // This is now handled by the API, but keep a basic fallback
  const lines = text.split('\n').filter(line => line.trim().length > 0);
  const items: ReceiptItem[] = [];

  // Basic pattern matching for item extraction
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    // Skip obvious non-item lines
    if (line.match(/total|subtotal|tax|service|cash|payment|nama|meja|kasir|date|waktu|alamat|thank|terima kasih|dibayar|change|kembali|disc|discount|voucher|promo/i)) {
      continue;
    }

    // Look for item patterns
    const patterns = [
      // Item name followed by price
      /([A-Za-z\u00C0-\u017F\s\-\(\)]+?)\s+(Rp\s*[\d,.]+|\d+[\d,.]*\d+)\s*$/gi,
      // Quantity x item name price
      /(\d+[xX]\s*[A-Za-z\u00C0-\u017F\s\-\(\)]+?)\s+(Rp\s*[\d,.]+|\d+[\d,.]*\d+)\s*$/gi,
    ];

    for (const pattern of patterns) {
      const match = line.match(pattern);
      if (match) {
        let itemName = match[1].trim();
        let priceText = match[2].trim();
        let quantity = 1;

        // Extract quantity if present
        const qtyMatch = itemName.match(/^(\d+)[xX]\s*(.*)/);
        if (qtyMatch) {
          quantity = parseInt(qtyMatch[1]) || 1;
          itemName = qtyMatch[2].trim();
        }

        const price = parseRupiah(priceText);
        if (price > 100 && itemName.length > 2) {
          items.push({
            id: `item-${items.length + 1}`,
            name: itemName,
            price,
            quantity,
            assignedTo: []
          });
          break; // Found a match, move to next line
        }
      }
    }
  }

  return items;
}