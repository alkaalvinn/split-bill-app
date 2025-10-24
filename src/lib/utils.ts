import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function generateId(): string {
  return Math.random().toString(36).substring(2) + Date.now().toString(36)
}

// Format currency to Indonesian Rupiah
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

// Parse Indonesian currency string to number
export function parseCurrency(currencyString: string): number {
  // Remove all non-numeric characters except dots and commas
  const cleaned = currencyString.replace(/[^\d.,]/g, '');

  // Remove dots (thousand separators) and replace comma (decimal separator)
  const normalized = cleaned.replace(/\./g, '').replace(/,/, '.');

  const number = parseFloat(normalized);
  return isNaN(number) ? 0 : number;
}

// Format date to Indonesian format
export function formatDate(dateString: string | Date): string {
  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;

  if (isNaN(date.getTime())) {
    return dateString.toString();
  }

  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

// Format time to Indonesian format
export function formatTime(timeString: string): string {
  // Handle various time formats
  let time = timeString;

  // Remove AM/PM if present
  time = time.replace(/\s*(AM|PM|am|pm)/i, '');

  // Split by colon and format
  const parts = time.split(':');
  if (parts.length >= 2) {
    const hours = parseInt(parts[0]) || 0;
    const minutes = parseInt(parts[1]) || 0;

    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  }

  return timeString;
}

// Clean item name from OCR artifacts
export function cleanItemName(itemName: string): string {
  return itemName
    .replace(/^\d+[xX]\s*/, '') // Remove quantity from beginning
    .replace(/\s*\d+[xX]?$/, '') // Remove quantity from end
    .replace(/\s*(Rp|IDR)$/, '') // Remove currency at end
    .replace(/^[^\w\s]+/, '') // Remove special chars from beginning
    .replace(/[^\w\s]+$/, '') // Remove special chars from end
    .replace(/\s+/g, ' ') // Normalize whitespace
    .trim();
}

// Parse Indonesian Rupiah text
export function parseRupiah(text: string): number {
  const cleaned = text.replace(/[^\d,]/g, '');
  const normalized = cleaned.replace(/\./g, '').replace(/,/, '.');
  const number = parseFloat(normalized);
  return isNaN(number) ? 0 : number;
}

// Enhanced Indonesian text processing for OCR
export function enhanceIndonesianOCR(text: string): string {
  let enhancedText = text;

  // Common OCR corrections for Indonesian receipts
  const corrections: { [key: string]: string } = {
    // Currency symbol corrections
    'R p': 'Rp',
    'R p.': 'Rp.',
    'RP': 'Rp',
    'Rp .': 'Rp.',
    'I DR': 'IDR',
    'IDR': 'Rp',

    // Indonesian terms
    'Narna': 'Nama',
    'Me ja': 'Meja',
    'MeJa': 'Meja',
    'Me ja.': 'Meja.',
    'N o': 'No.',
    'Warung': 'Warung',
    'Resto': 'Resto',
    'Kasir': 'Kasir',

    // Common receipt terms
    'Total': 'Total',
    'Subtotal': 'Subtotal',
    'Tax': 'Pajak',
    'Service': 'Layanan',
    'Cash': 'Tunai',
    'Change': 'Kembali',
  };

  // Apply corrections
  for (const [wrong, correct] of Object.entries(corrections)) {
    const regex = new RegExp(`\\b${wrong}\\b`, 'gi');
    enhancedText = enhancedText.replace(regex, correct);
  }

  // Fix spacing issues around currency symbols
  enhancedText = enhancedText.replace(/Rp\s+/g, 'Rp ');
  enhancedText = enhancedText.replace(/\s+Rp/g, ' Rp');

  // Remove excessive whitespace
  enhancedText = enhancedText.replace(/\s+/g, ' ');
  enhancedText = enhancedText.replace(/\n\s*\n/g, '\n');

  return enhancedText.trim();
}

// Format file size
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Get file type from MIME type
export function getFileType(mimeType: string): string {
  const typeMap: { [key: string]: string } = {
    'image/jpeg': 'JPEG',
    'image/jpg': 'JPG',
    'image/png': 'PNG',
    'image/gif': 'GIF',
    'image/bmp': 'BMP',
    'image/tiff': 'TIFF',
    'image/webp': 'WebP',
  };

  return typeMap[mimeType] || 'Unknown';
}

// Debounce function for search inputs
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;

  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}
