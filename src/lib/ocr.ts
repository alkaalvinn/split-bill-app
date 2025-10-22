import Tesseract from 'tesseract.js';
import { ReceiptItem, OCRResult } from '@/types';

// Rupiah currency patterns
const RUPIAH_PATTERNS = [
  /Rp\s*([\d,.]+)/gi,
  /([\d,.]+)\s*rp/gi,
  /([Rr][Pp]\s*[\d,.]+)/gi,
  /IDR\s*([\d,.]+)/gi,
  /([\d,.]+)\s*IDR/gi,
  /(\d{1,3}(?:\.\d{3})*(?:,\d{2})?)/g // General number with Indonesian format
];

// Item patterns - looks for food items followed by prices
const ITEM_PATTERNS = [
  /([A-Za-z\s]+?)(?:\s+)(Rp\s*[\d,.]+|\d+[\d,.]*\d+)/gi,
  /([A-Za-z\s]+?)(?:\s+)([\d,.]+)\s*(?:x|@)/gi,
  /(.+?)(?:\n|\r)(Rp\s*[\d,.]+|\d+[\d,.]*\d+)/gi
];

export function parseRupiah(text: string): number {
  const cleaned = text.replace(/[^\d,]/g, '');
  const normalized = cleaned.replace(/\./g, '').replace(/,/, '.');
  const number = parseFloat(normalized);
  return isNaN(number) ? 0 : number;
}

export function extractItemsFromText(text: string): ReceiptItem[] {
  const lines = text.split('\n').filter(line => line.trim().length > 0);
  const items: ReceiptItem[] = [];
  let itemId = 1;

  for (const line of lines) {
    // Skip headers, totals, and metadata
    if (line.match(/total|subtotal|tax|service|cash|credit|debit|payment|nama|meja|no/i)) {
      continue;
    }

    // Try to extract item and price
    const itemMatch = line.match(/(.+?)(?:\s+)(Rp\s*[\d,.]+|[\d,.]+)$/i);

    if (itemMatch) {
      let itemName = itemMatch[1].trim();
      let priceText = itemMatch[2].trim();

      // Clean up item name (remove quantities, etc.)
      itemName = itemName.replace(/\d+[xX]?\s*$/, '').trim();

      // Extract quantity if present
      const quantityMatch = itemName.match(/(\d+)\s*(.*)/);
      let quantity = 1;
      if (quantityMatch) {
        quantity = parseInt(quantityMatch[1]) || 1;
        itemName = quantityMatch[2].trim();
      }

      const price = parseRupiah(priceText);

      if (price > 0 && itemName.length > 0) {
        items.push({
          id: `item-${itemId++}`,
          name: itemName,
          price,
          quantity,
          assignedTo: []
        });
      }
    }
  }

  // If no items found with patterns, try alternative approach
  if (items.length === 0) {
    for (const line of lines) {
      // Look for lines with price patterns
      const priceMatch = line.match(/(Rp\s*[\d,.]+|[\d,.]+)$/i);
      if (priceMatch) {
        const price = parseRupiah(priceMatch[1]);
        const itemName = line.replace(priceMatch[1], '').trim();

        if (price > 0 && itemName.length > 2) {
          items.push({
            id: `item-${itemId++}`,
            name: itemName,
            price,
            quantity: 1,
            assignedTo: []
          });
        }
      }
    }
  }

  return items;
}

export async function performOCR(imageFile: File): Promise<OCRResult> {
  try {
    const { data: { text, confidence } } = await Tesseract.recognize(
      imageFile,
      'eng+ind', // English and Indonesian
      {
        logger: (m) => console.log(m)
      }
    );

    const items = extractItemsFromText(text);

    return {
      text,
      items,
      confidence: confidence / 100
    };
  } catch (error) {
    console.error('OCR Error:', error);
    throw new Error('Failed to perform OCR on the image');
  }
}

export function enhanceIndonesianOCR(text: string): string {
  // Common OCR corrections for Indonesian receipts
  const corrections: { [key: string]: string } = {
    'R p': 'Rp',
    'R p.': 'Rp.',
    'IDR': 'Rp',
    'Narna': 'Nama',
    'Me ja': 'Meja',
    'No.': 'No.',
    'Harga': 'Harga',
    'Jumlah': 'Jumlah',
    'Total': 'Total'
  };

  let enhancedText = text;
  for (const [wrong, correct] of Object.entries(corrections)) {
    enhancedText = enhancedText.replace(new RegExp(wrong, 'gi'), correct);
  }

  return enhancedText;
}