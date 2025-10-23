import Tesseract from 'tesseract.js';
import { ReceiptItem, OCRResult } from '@/types';

// Advanced image preprocessing pipeline inspired by n8n
async function preprocessImage(imageFile: File): Promise<File> {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d')!;
    const img = new Image();

    img.onload = () => {
      try {
        // Scale up small images for better OCR
        const scaleFactor = Math.max(2, 2000 / Math.max(img.width, img.height));
        canvas.width = img.width * scaleFactor;
        canvas.height = img.height * scaleFactor;

        // Enable image smoothing for better scaling
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        // Draw scaled image
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        // Get image data for advanced processing
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;

        // Advanced preprocessing pipeline
        preprocessImageData(data, canvas.width, canvas.height);

        // Put processed image back
        ctx.putImageData(imageData, 0, 0);

        // Convert back to File with high quality
        canvas.toBlob((blob) => {
          if (blob) {
            const processedFile = new File([blob], imageFile.name, {
              type: 'image/png', // PNG for better quality
              lastModified: Date.now()
            });
            console.log(`Preprocessed image: ${img.width}x${img.height} -> ${canvas.width}x${canvas.height}`);
            resolve(processedFile);
          } else {
            resolve(imageFile);
          }
        }, 'image/png', 1.0);
      } catch (error) {
        console.error('Preprocessing error:', error);
        resolve(imageFile);
      }
    };

    img.onerror = () => {
      console.error('Failed to load image for preprocessing');
      resolve(imageFile);
    };

    img.src = URL.createObjectURL(imageFile);
  });
}

// Advanced image data processing
function preprocessImageData(data: Uint8ClampedArray, width: number, height: number): void {
  // Step 1: Grayscale conversion with improved formula
  for (let i = 0; i < data.length; i += 4) {
    const gray = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    data[i] = gray;
    data[i + 1] = gray;
    data[i + 2] = gray;
  }

  // Step 2: Adaptive histogram equalization for better contrast
  adaptiveHistogramEqualization(data, width, height);

  // Step 3: Noise reduction using median filter
  medianFilter(data, width, height);

  // Step 4: Sharpening for text clarity
  sharpenImage(data, width, height);

  // Step 5: Binarization (Otsu's method)
  const threshold = calculateOtsuThreshold(data, width, height);
  binarizeImage(data, threshold);
}

// Adaptive histogram equalization
function adaptiveHistogramEqualization(data: Uint8ClampedArray, width: number, height: number): void {
  const tileSize = 64;
  const clipLimit = 2.0;

  for (let y = 0; y < height; y += tileSize) {
    for (let x = 0; x < width; x += tileSize) {
      const tileWidth = Math.min(tileSize, width - x);
      const tileHeight = Math.min(tileSize, height - y);

      equalizeTile(data, width, x, y, tileWidth, tileHeight, clipLimit);
    }
  }
}

function equalizeTile(data: Uint8ClampedArray, width: number, x: number, y: number, tileWidth: number, tileHeight: number, clipLimit: number): void {
  const histogram = new Array(256).fill(0);
  const pixels = [];

  // Calculate histogram
  for (let ty = y; ty < y + tileHeight; ty++) {
    for (let tx = x; tx < x + tileWidth; tx++) {
      const idx = (ty * width + tx) * 4;
      const pixel = data[idx];
      histogram[pixel]++;
      pixels.push(idx);
    }
  }

  // Apply contrast limiting
  const limit = Math.floor((pixels.length * clipLimit) / 256);
  let excess = 0;

  for (let i = 0; i < 256; i++) {
    if (histogram[i] > limit) {
      excess += histogram[i] - limit;
      histogram[i] = limit;
    }
  }

  // Redistribute excess
  const redistribute = Math.floor(excess / 256);
  for (let i = 0; i < 256; i++) {
    histogram[i] += redistribute;
  }

  // Create lookup table
  const cdf = [];
  let sum = 0;
  for (let i = 0; i < 256; i++) {
    sum += histogram[i];
    cdf[i] = Math.floor((sum * 255) / pixels.length);
  }

  // Apply equalization
  for (const idx of pixels) {
    const pixel = data[idx];
    data[idx] = cdf[pixel];
    data[idx + 1] = cdf[pixel];
    data[idx + 2] = cdf[pixel];
  }
}

// Median filter for noise reduction
function medianFilter(data: Uint8ClampedArray, width: number, height: number): void {
  const tempData = new Uint8ClampedArray(data);
  const kernelSize = 3;
  const offset = Math.floor(kernelSize / 2);

  for (let y = offset; y < height - offset; y++) {
    for (let x = offset; x < width - offset; x++) {
      const neighbors = [];

      for (let ky = -offset; ky <= offset; ky++) {
        for (let kx = -offset; kx <= offset; kx++) {
          const idx = ((y + ky) * width + (x + kx)) * 4;
          neighbors.push(tempData[idx]);
        }
      }

      neighbors.sort((a, b) => a - b);
      const median = neighbors[Math.floor(neighbors.length / 2)];

      const idx = (y * width + x) * 4;
      data[idx] = median;
      data[idx + 1] = median;
      data[idx + 2] = median;
    }
  }
}

// Sharpening filter
function sharpenImage(data: Uint8ClampedArray, width: number, height: number): void {
  const tempData = new Uint8ClampedArray(data);
  const kernel = [
    0, -1, 0,
    -1, 5, -1,
    0, -1, 0
  ];
  const offset = 1;

  for (let y = offset; y < height - offset; y++) {
    for (let x = offset; x < width - offset; x++) {
      let sum = 0;

      for (let ky = -offset; ky <= offset; ky++) {
        for (let kx = -offset; kx <= offset; kx++) {
          const kernelIdx = (ky + offset) * 3 + (kx + offset);
          const pixelIdx = ((y + ky) * width + (x + kx)) * 4;
          sum += tempData[pixelIdx] * kernel[kernelIdx];
        }
      }

      const idx = (y * width + x) * 4;
      data[idx] = Math.min(255, Math.max(0, sum));
      data[idx + 1] = Math.min(255, Math.max(0, sum));
      data[idx + 2] = Math.min(255, Math.max(0, sum));
    }
  }
}

// Otsu's threshold calculation
function calculateOtsuThreshold(data: Uint8ClampedArray, width: number, height: number): number {
  const histogram = new Array(256).fill(0);
  const totalPixels = width * height;

  // Calculate histogram
  for (let i = 0; i < data.length; i += 4) {
    histogram[data[i]]++;
  }

  // Calculate Otsu's threshold
  let sum = 0;
  for (let i = 0; i < 256; i++) {
    sum += i * histogram[i];
  }

  let sumB = 0;
  let wB = 0;
  let wF = 0;
  let varMax = 0;
  let threshold = 0;

  for (let t = 0; t < 256; t++) {
    wB += histogram[t];
    if (wB === 0) continue;

    wF = totalPixels - wB;
    if (wF === 0) break;

    sumB += t * histogram[t];

    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;

    const varBetween = wB * wF * (mB - mF) * (mB - mF);

    if (varBetween > varMax) {
      varMax = varBetween;
      threshold = t;
    }
  }

  return threshold;
}

// Binarization
function binarizeImage(data: Uint8ClampedArray, threshold: number): void {
  for (let i = 0; i < data.length; i += 4) {
    const value = data[i] > threshold ? 255 : 0;
    data[i] = value;
    data[i + 1] = value;
    data[i + 2] = value;
  }
}

// Validate image quality before OCR
async function validateImageQuality(file: File): Promise<{ valid: boolean; reason?: string }> {
  // Check file size (minimum 10KB to ensure it's not corrupted)
  if (file.size < 10 * 1024) {
    return { valid: false, reason: 'Image terlalu kecil atau corrupted' };
  }

  // Check file size (maximum 15MB for reasonable processing time)
  if (file.size > 15 * 1024 * 1024) {
    return { valid: false, reason: 'Image terlalu besar (>15MB)' };
  }

  // Check image dimensions by loading it
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(img.src);

      // Minimum dimensions for OCR
      if (img.width < 300 || img.height < 300) {
        resolve({ valid: false, reason: 'Resolusi terlalu rendah (minimal 300x300px)' });
      }

      // Check aspect ratio (avoid extreme ratios that are unlikely receipts)
      const aspectRatio = img.width / img.height;
      if (aspectRatio < 0.3 || aspectRatio > 3.0) {
        resolve({ valid: false, reason: 'Rasio aspek gambar tidak sesuai' });
      }

      resolve({ valid: true });
    };

    img.onerror = () => {
      URL.revokeObjectURL(img.src);
      resolve({ valid: false, reason: 'Gambar tidak dapat dimuat' });
    };

    img.src = URL.createObjectURL(file);
  });
}

// Rupiah currency patterns
const RUPIAH_PATTERNS = [
  /Rp\s*([\d,.]+)/gi,
  /([\d,.]+)\s*rp/gi,
  /([Rr][Pp]\s*[\d,.]+)/gi,
  /IDR\s*([\d,.]+)/gi,
  /([\d,.]+)\s*IDR/gi,
  /(\d{1,3}(?:\.\d{3})*(?:,\d{2})?)/g // General number with Indonesian format
];

// Enhanced item patterns - looks for food items followed by prices
const ITEM_PATTERNS = [
  // Standard pattern: item name followed by price
  /([A-Za-z\u00C0-\u017F\s]+?)(?:\s+)(Rp\s*[\d,.]+|\d+[\d,.]*\d+)/gi,
  // Quantity pattern: quantity x item name price
  /(\d+[xX]\s*)([A-Za-z\u00C0-\u017F\s]+)(?:\s+)(Rp\s*[\d,.]+|\d+[\d,.]*\d+)/gi,
  // End of line price pattern
  /([A-Za-z\u00C0-\u017F\s\.]+?)(?:\n|\r)(Rp\s*[\d,.]+|\d+[\d,.]*\d+)/gi,
  // Simple pattern: item name then price
  /([A-Za-z\u00C0-\u017F\s]+)([\d,.]+)$/gi,
  // Indonesian food name pattern with special characters
  /([A-Za-z\u00C0-\u017F\s\-\(\)]+?)(?:\s+)(Rp\s*[\d,.]+|\d+[\d,.]*\d+)/gi,
  // Price first pattern (some receipts show price first)
  /(Rp\s*[\d,.]+|\d+[\d,.]*\d+)(?:\s+)([A-Za-z\u00C0-\u017F\s]+)/gi
];

export function parseRupiah(text: string): number {
  const cleaned = text.replace(/[^\d,]/g, '');
  const normalized = cleaned.replace(/\./g, '').replace(/,/, '.');
  const number = parseFloat(normalized);
  return isNaN(number) ? 0 : number;
}

// Advanced item extraction with ML-like patterns
export function extractItemsFromText(text: string): ReceiptItem[] {
  console.log('🔍 Starting advanced item extraction...');

  const lines = text.split('\n').filter(line => line.trim().length > 0);
  const items: ReceiptItem[] = [];
  let itemId = 1;

  // Enhanced keywords to skip (Indonesian receipt metadata)
  const skipKeywords = /total|subtotal|tax|service|cash|credit|debit|payment|nama|meja|no|toko|warung|resto|kasir|date|waktu|alamat|phone|email|website|thank|terima kasih|dibayar|change|kembali|disc|discount|voucher|promo/i;

  for (const line of lines) {
    // Skip headers, totals, and metadata
    if (line.match(skipKeywords) || line.length < 3) {
      continue;
    }

    let extracted = false;

    // Try advanced extraction methods
    for (const [methodName, extractor] of Object.entries(EXTRACTION_METHODS)) {
      try {
        const result = extractor(line, itemId);
        if (result) {
          items.push(result);
          itemId++;
          extracted = true;
          console.log(`   ✅ ${methodName}: "${result.name}" - Rp ${result.price}`);
          break;
        }
      } catch (error) {
        console.log(`   ❌ ${methodName} failed:`, error);
      }
    }

    // If no method worked, try smart fallback
    if (!extracted) {
      const fallbackResult = smartItemExtraction(line, itemId);
      if (fallbackResult) {
        items.push(fallbackResult);
        itemId++;
        console.log(`   ✅ Smart fallback: "${fallbackResult.name}" - Rp ${fallbackResult.price}`);
      }
    }
  }

  // Advanced post-processing
  const processedItems = advancedPostProcessing(items);
  console.log(`📊 Extraction complete: ${processedItems.length} items extracted`);

  return processedItems;
}

// Advanced extraction methods with pattern matching
const EXTRACTION_METHODS: { [key: string]: (line: string, itemId: number) => ReceiptItem | null } = {
  // Method 1: Standard Indonesian receipt format
  standardFormat: (line: string, itemId: number) => {
    const patterns = [
      /([A-Za-z\u00C0-\u017F\s\-\(\)]+?)\s+(Rp\s*[\d,.]+|\d+[\d,.]*\d+)\s*$/gi,
      /(\d+[xX]\s*[A-Za-z\u00C0-\u017F\s\-\(\)]+?)\s+(Rp\s*[\d,.]+|\d+[\d,.]*\d+)\s*$/gi,
      /([A-Za-z\u00C0-\u017F\s\-\(\)]+?)\s+([\d,.]+)\s*$/gi
    ];

    for (const pattern of patterns) {
      const match = line.match(pattern);
      if (match) {
        let itemName = match[1].trim();
        let priceText = match[2].trim();
        let quantity = 1;

        // Extract quantity
        const qtyMatch = itemName.match(/^(\d+)[xX]\s*(.*)/);
        if (qtyMatch) {
          quantity = parseInt(qtyMatch[1]) || 1;
          itemName = qtyMatch[2].trim();
        }

        const price = parseRupiah(priceText);
        if (price > 100 && itemName.length > 2) {
          return {
            id: `item-${itemId}`,
            name: cleanItemName(itemName),
            price,
            quantity,
            assignedTo: []
          };
        }
      }
    }
    return null;
  },

  // Method 2: Price-first format (some receipts show price first)
  priceFirst: (line: string, itemId: number) => {
    const match = line.match(/^(Rp\s*[\d,.]+|\d+[\d,.]*\d+)\s+([A-Za-z\u00C0-\u017F\s\-\(\)]+)$/);
    if (match) {
      const price = parseRupiah(match[1]);
      const itemName = match[2].trim();

      if (price > 100 && itemName.length > 2) {
        return {
          id: `item-${itemId}`,
          name: cleanItemName(itemName),
          price,
          quantity: 1,
          assignedTo: []
        };
      }
    }
    return null;
  },

  // Method 3: Multi-line item detection
  multiLine: (line: string, itemId: number) => {
    // Look for lines that likely contain item names (common Indonesian foods)
    const foodPatterns = [
      /\b(nasi|ayam|mie|soto|sate|bakso|gudeg|rendang|gado|pecel|rawon|babi|ikan|udang|cumi|tahu|tempe|telur|sayur|sup|es|teh|kopi|jus)\b/gi
    ];

    for (const pattern of foodPatterns) {
      if (pattern.test(line)) {
        // Try to find price in the same line
        const priceMatch = line.match(/(Rp\s*[\d,.]+|\d+[\d,.]*\d+)/);
        if (priceMatch) {
          const price = parseRupiah(priceMatch[1]);
          const itemName = line.replace(priceMatch[1], '').trim();

          if (price > 100 && itemName.length > 2) {
            return {
              id: `item-${itemId}`,
              name: cleanItemName(itemName),
              price,
              quantity: 1,
              assignedTo: []
            };
          }
        }
      }
    }
    return null;
  },

  // Method 4: Number pattern detection
  numberPattern: (line: string, itemId: number) => {
    // Look for lines with price-like numbers
    const numberMatches = line.match(/\b(\d{1,3}(?:\.\d{3})*(?:,\d{2})?|\d{4,6})\b/g);
    if (numberMatches && numberMatches.length > 0) {
      const lastNumber = numberMatches[numberMatches.length - 1];
      const price = parseRupiah(lastNumber);

      if (price > 100 && price < 1000000) {
        const itemName = line.substring(0, line.lastIndexOf(lastNumber)).trim();

        if (itemName.length > 2) {
          return {
            id: `item-${itemId}`,
            name: cleanItemName(itemName),
            price,
            quantity: 1,
            assignedTo: []
          };
        }
      }
    }
    return null;
  }
};

// Smart fallback extraction with context awareness
function smartItemExtraction(line: string, itemId: number): ReceiptItem | null {
  // Remove common noise patterns
  const cleanLine = line
    .replace(/^\s*[\d\.\-\*]+\s*/, '') // Remove leading numbers/bullets
    .replace(/\s*[\d\.\-\*]+\s*$/, '') // Remove trailing numbers
    .trim();

  if (cleanLine.length < 3) return null;

  // Context-based detection
  const contexts = [
    // Indonesian food context
    {
      keywords: ['nasi', 'ayam', 'mie', 'soto', 'sate', 'bakso', 'goreng', 'bakar', 'rebus', 'kuah'],
      extract: (text: string) => {
        const priceMatch = text.match(/(\d{3,6})/);
        if (priceMatch) {
          const price = parseInt(priceMatch[1]);
          const itemName = text.replace(priceMatch[1], '').trim();
          return { name: itemName, price: price * 1000 }; // Assume thousands
        }
        return null;
      }
    },
    // Beverage context
    {
      keywords: ['es', 'teh', 'kopi', 'jus', 'susu', 'air', 'minum'],
      extract: (text: string) => {
        const priceMatch = text.match(/(\d{3,5})/);
        if (priceMatch) {
          const price = parseInt(priceMatch[1]);
          const itemName = text.replace(priceMatch[1], '').trim();
          return { name: itemName, price: price * 1000 };
        }
        return null;
      }
    }
  ];

  for (const context of contexts) {
    if (context.keywords.some(keyword => cleanLine.toLowerCase().includes(keyword))) {
      const result = context.extract(cleanLine);
      if (result && result.price > 100) {
        return {
          id: `item-${itemId}`,
          name: cleanItemName(result.name),
          price: result.price,
          quantity: 1,
          assignedTo: []
        };
      }
    }
  }

  return null;
}

// Advanced post-processing with deduplication and validation
function advancedPostProcessing(items: ReceiptItem[]): ReceiptItem[] {
  console.log(`🔄 Post-processing ${items.length} items...`);

  // Step 1: Filter out low-quality items
  const filtered = items.filter(item => {
    const nameValid = item.name.length > 2 &&
                     !/^[0-9\W]+$/.test(item.name) &&
                     !item.name.match(/^[^\w\s]+$/);

    const priceValid = item.price > 100 &&
                      item.price < 10000000 &&
                      !isNaN(item.price);

    return nameValid && priceValid;
  });

  // Step 2: Remove exact duplicates
  const uniqueItems = filtered.filter((item, index, arr) =>
    arr.findIndex(i =>
      i.name.toLowerCase() === item.name.toLowerCase() &&
      Math.abs(i.price - item.price) < 100
    ) === index
  );

  // Step 3: Merge similar items (same name, similar price)
  const merged: ReceiptItem[] = [];
  const processed = new Set<string>();

  for (const item of uniqueItems) {
    const key = item.name.toLowerCase().replace(/\s+/g, ' ');

    if (processed.has(key)) {
      continue;
    }

    // Find similar items
    const similar = uniqueItems.filter(i =>
      i.name.toLowerCase().replace(/\s+/g, ' ') === key &&
      Math.abs(i.price - item.price) < 1000 // Within 1000 Rupiah
    );

    if (similar.length > 1) {
      // Merge quantities
      const totalQty = similar.reduce((sum, i) => sum + i.quantity, 0);
      const avgPrice = similar.reduce((sum, i) => sum + i.price, 0) / similar.length;

      merged.push({
        ...item,
        price: Math.round(avgPrice),
        quantity: totalQty
      });

      similar.forEach(i => processed.add(i.name.toLowerCase().replace(/\s+/g, ' ')));
    } else {
      merged.push(item);
      processed.add(key);
    }
  }

  // Step 4: Sort by price (descending - usually more expensive items first)
  merged.sort((a, b) => b.price - a.price);

  console.log(`✅ Post-processing complete: ${merged.length} final items`);
  return merged;
}

// Helper function to clean item names
function cleanItemName(itemName: string): string {
  return itemName
    .replace(/^\d+[xX]\s*/, '') // Remove quantity from beginning
    .replace(/\s*\d+[xX]?$/, '') // Remove quantity from end
    .replace(/\s*(Rp|IDR)$/, '') // Remove currency at end
    .replace(/^[^\w\s]+/, '') // Remove special chars from beginning
    .replace(/[^\w\s]+$/, '') // Remove special chars from end
    .replace(/\s+/g, ' ') // Normalize whitespace
    .trim();
}

// Fallback extraction method
function extractItemFallback(line: string): ReceiptItem | null {
  // Look for price at the end
  const priceMatch = line.match(/(Rp\s*[\d,.]+|[\d,.]+)$/i);
  if (priceMatch) {
    const price = parseRupiah(priceMatch[1]);
    const itemName = line.replace(priceMatch[1], '').trim();

    if (price > 100 && itemName.length > 2) {
      return {
        id: `item-fallback-${Date.now()}`, // Temporary ID, will be reassigned
        name: cleanItemName(itemName),
        price,
        quantity: 1,
        assignedTo: []
      };
    }
  }
  return null;
}

// Post-process items to improve quality
function postProcessItems(items: ReceiptItem[]): ReceiptItem[] {
  const filtered = items.filter(item => {
    // Filter out items that are likely errors
    return item.name.length > 2 &&
           item.price > 100 &&
           item.price < 10000000 && // Reasonable price range
           !/^[0-9\W]+$/.test(item.name); // Not just numbers/symbols
  });

  // Remove exact duplicates
  const unique = filtered.filter((item, index, arr) =>
    arr.findIndex(i => i.name === item.name && i.price === item.price) === index
  );

  return unique;
}

// Multi-engine OCR pipeline like n8n
export async function performOCR(imageFile: File): Promise<OCRResult> {
  try {
    console.log('🚀 Starting Advanced OCR Pipeline for:', imageFile.name, 'Size:', imageFile.size);

    // Step 1: Validate image quality
    const qualityCheck = await validateImageQuality(imageFile);
    if (!qualityCheck.valid) {
      console.log('⚠️ Image quality check failed:', qualityCheck.reason);
      // Continue with warning for development
    }

    // Step 2: Advanced preprocessing
    console.log('🔧 Preprocessing image...');
    const preprocessedImage = await preprocessImage(imageFile);

    // Step 3: Multi-engine OCR with fallback strategies
    const ocrResults = await runMultiEngineOCR(preprocessedImage, imageFile);

    // Step 4: Intelligent result merging
    const mergedResult = mergeOCRResults(ocrResults);

    // Step 5: Structured data extraction
    const items = extractItemsFromText(mergedResult.text);

    // Step 6: Quality assessment and confidence calculation
    const finalConfidence = calculateIntelligentConfidence(mergedResult, items);

    console.log('✅ OCR Pipeline Complete:');
    console.log(`   - Final confidence: ${Math.round(finalConfidence * 100)}%`);
    console.log(`   - Items extracted: ${items.length}`);
    console.log(`   - Text length: ${mergedResult.text.length}`);

    return {
      text: mergedResult.text,
      items,
      confidence: finalConfidence
    };
  } catch (error) {
    console.error('❌ OCR Pipeline Error:', error);
    throw new Error(`Gagal melakukan OCR: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

// Multi-engine OCR with different configurations
async function runMultiEngineOCR(preprocessedImage: File, originalImage: File): Promise<Array<{text: string, confidence: number, source: string}>> {
  const results: Array<{text: string, confidence: number, source: string}> = [];

  // Engine 1: Preprocessed image with Indonesian language focus
  try {
    console.log('📝 Engine 1: Preprocessed + Indonesian focus...');
    const result1 = await Tesseract.recognize(
      preprocessedImage,
      'ind+eng',
      {
        logger: (m) => {
          if (m.status === 'recognizing text' && m.progress % 0.25 < 0.01) {
            console.log(`   Engine 1 Progress: ${Math.round(m.progress * 100)}%`);
          }
        }
      }
    );
    results.push({
      text: result1.data.text,
      confidence: result1.data.confidence,
      source: 'preprocessed-indonesian'
    });
    console.log(`   ✅ Engine 1 Complete: ${Math.round(result1.data.confidence)}% confidence`);
  } catch (error) {
    console.log('   ❌ Engine 1 failed:', error);
  }

  // Engine 2: Original image with standard configuration
  try {
    console.log('📝 Engine 2: Original + Standard...');
    const result2 = await Tesseract.recognize(
      originalImage,
      'eng',
      {
        logger: (m) => {
          if (m.status === 'recognizing text' && m.progress % 0.25 < 0.01) {
            console.log(`   Engine 2 Progress: ${Math.round(m.progress * 100)}%`);
          }
        }
      }
    );
    results.push({
      text: result2.data.text,
      confidence: result2.data.confidence,
      source: 'original-english'
    });
    console.log(`   ✅ Engine 2 Complete: ${Math.round(result2.data.confidence)}% confidence`);
  } catch (error) {
    console.log('   ❌ Engine 2 failed:', error);
  }

  // Engine 3: Original image with Indonesian only (fallback)
  if (results.length === 0 || results.every(r => r.confidence < 40)) {
    try {
      console.log('📝 Engine 3: Original + Indonesian only...');
      const result3 = await Tesseract.recognize(
        originalImage,
        'ind',
        {
          logger: (m) => {
            if (m.status === 'recognizing text' && m.progress % 0.25 < 0.01) {
              console.log(`   Engine 3 Progress: ${Math.round(m.progress * 100)}%`);
            }
          }
        }
      );
      results.push({
        text: result3.data.text,
        confidence: result3.data.confidence,
        source: 'original-indonesian'
      });
      console.log(`   ✅ Engine 3 Complete: ${Math.round(result3.data.confidence)}% confidence`);
    } catch (error) {
      console.log('   ❌ Engine 3 failed:', error);
    }
  }

  return results;
}

// Intelligent result merging
function mergeOCRResults(results: Array<{text: string, confidence: number, source: string}>): {text: string, confidence: number} {
  if (results.length === 0) {
    return { text: '', confidence: 0 };
  }

  if (results.length === 1) {
    return { text: results[0].text, confidence: results[0].confidence };
  }

  // Sort by confidence
  results.sort((a, b) => b.confidence - a.confidence);

  const best = results[0];
  const second = results[1];

  // If confidence gap is significant, use best result
  if (best.confidence - second.confidence > 20) {
    console.log(`📊 Using best result (${best.source}) - ${Math.round(best.confidence)}% vs ${Math.round(second.confidence)}%`);
    return { text: best.text, confidence: best.confidence };
  }

  // Otherwise, try to merge results intelligently
  console.log(`📊 Merging results: ${Math.round(best.confidence)}% vs ${Math.round(second.confidence)}%`);

  // Use text length and content quality as additional factors
  const bestQuality = calculateTextQuality(best.text);
  const secondQuality = calculateTextQuality(second.text);

  const bestScore = best.confidence * 0.7 + bestQuality * 0.3;
  const secondScore = second.confidence * 0.7 + secondQuality * 0.3;

  if (bestScore > secondScore) {
    return { text: best.text, confidence: bestScore };
  } else {
    return { text: second.text, confidence: secondScore };
  }
}

// Calculate text quality metrics
function calculateTextQuality(text: string): number {
  if (!text || text.length === 0) return 0;

  let quality = 50; // Base score

  // Length factor (longer text is generally better)
  const lengthFactor = Math.min(30, text.length / 10);
  quality += lengthFactor;

  // Indonesian receipt indicators
  const indonesianTerms = (text.match(/\b(nasi|ayam|mie|goreng|warung|resto|total|Rp)\b/gi) || []).length;
  quality += indonesianTerms * 5;

  // Currency format detection
  const currencyFormats = (text.match(/Rp\s*[\d,.]+/gi) || []).length;
  quality += currencyFormats * 10;

  // Penalty for too many special characters
  const specialChars = (text.match(/[^\w\s\n\r.,-]/g) || []).length;
  quality -= specialChars * 2;

  // Penalty for repetitive patterns
  const repetitivePatterns = (text.match(/(.)\1{5,}/g) || []).length;
  quality -= repetitivePatterns * 10;

  return Math.max(0, Math.min(100, quality));
}

// Intelligent confidence calculation
function calculateIntelligentConfidence(mergedResult: {text: string, confidence: number}, items: ReceiptItem[]): number {
  let confidence = mergedResult.confidence;

  // Boost confidence based on extracted items
  if (items.length > 0) {
    const itemBonus = Math.min(20, items.length * 3);
    confidence += itemBonus;
  }

  // Boost confidence for Indonesian receipt patterns
  const text = mergedResult.text;
  const hasCurrency = /Rp\s*[\d,.]+/gi.test(text);
  const hasIndonesian = /\b(nasi|ayam|mie|goreng|warung|total)\b/gi.test(text);

  if (hasCurrency) confidence += 5;
  if (hasIndonesian) confidence += 5;

  // Penalty for very low text quality
  const textQuality = calculateTextQuality(text);
  if (textQuality < 30) {
    confidence -= 10;
  }

  return Math.max(0, Math.min(100, confidence));
}

// Calculate adjusted confidence based on text quality indicators
function calculateAdjustedConfidence(text: string, originalConfidence: number): number {
  let adjustedConfidence = originalConfidence;

  // Boost confidence if we detect good indicators
  const goodIndicators = [
    /Rp\s*[\d,.]+/gi, // Proper currency format
    /nama|meja|no\./gi, // Common receipt terms
    /\d{3,6}/gi, // Numbers in reasonable ranges
  ];

  const goodMatches = goodIndicators.reduce((count, pattern) => {
    const matches = text.match(pattern);
    return count + (matches ? matches.length : 0);
  }, 0);

  // Penalty for bad indicators
  const badIndicators = [
    /[^\w\s\.\,\-\@\/Rp]/gi, // Weird characters
    /(.)\1{3,}/gi, // Repeated characters
  ];

  const badMatches = badIndicators.reduce((count, pattern) => {
    const matches = text.match(pattern);
    return count + (matches ? matches.length : 0);
  }, 0);

  // Adjust confidence
  adjustedConfidence += (goodMatches * 2) - (badMatches * 5);
  adjustedConfidence = Math.max(0, Math.min(100, adjustedConfidence));

  return adjustedConfidence;
}

export function enhanceIndonesianOCR(text: string): string {
  let enhancedText = text;
  console.log('Original text for enhancement:', text.substring(0, 100));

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
    'Date': 'Tanggal',
    'Waktu': 'Waktu',
    'Alamat': 'Alamat',

    // Common receipt terms
    'Total': 'Total',
    'Subtotal': 'Subtotal',
    'Tax': 'Pajak',
    'Service': 'Layanan',
    'Cash': 'Tunai',
    'Credit': 'Kartu',
    'Payment': 'Pembayaran',
    'Change': 'Kembali',
    'Terima kasih': 'Terima kasih',
    'Thank you': 'Terima kasih'
  };

  // Apply corrections - be more specific with word boundaries
  for (const [wrong, correct] of Object.entries(corrections)) {
    const regex = new RegExp(`\\b${wrong}\\b`, 'gi');
    enhancedText = enhancedText.replace(regex, correct);
  }

  // Fix spacing issues around currency symbols
  enhancedText = enhancedText.replace(/Rp\s+/g, 'Rp ');
  enhancedText = enhancedText.replace(/\s+Rp/g, ' Rp');

  // Fix number formatting (Indonesian format uses . for thousands, , for decimals)
  enhancedText = enhancedText.replace(/(\d+)\.(\d{1,2})\b/g, '$1,$2'); // .00 -> ,00
  enhancedText = enhancedText.replace(/(\d+),(\d{3,})/g, '$1.$2'); // 1,000 -> 1.000

  // Remove excessive whitespace
  enhancedText = enhancedText.replace(/\s+/g, ' ');
  enhancedText = enhancedText.replace(/\n\s*\n/g, '\n');

  console.log('Enhanced text result:', enhancedText.substring(0, 100));
  return enhancedText.trim();
}

// Export additional utility functions for testing
export { validateImageQuality, preprocessImage, cleanItemName, postProcessItems };