import { ReceiptItem, OCRResult } from '@/types';

// API Configuration
const API_BASE_URL = process.env.NEXT_PUBLIC_OCR_API_URL || 'http://localhost:5000';

// API Error class for better error handling
class APIError extends Error {
  constructor(
    message: string,
    public status?: number,
    public response?: any
  ) {
    super(message);
    this.name = 'APIError';
  }
}

// Validate image before sending to API
async function validateImageForAPI(file: File): Promise<{ valid: boolean; reason?: string }> {
  // Check file size (minimum 10KB to ensure it's not corrupted)
  if (file.size < 10 * 1024) {
    return { valid: false, reason: 'Image terlalu kecil atau corrupted' };
  }

  // Check file size (maximum 15MB for API processing)
  if (file.size > 15 * 1024 * 1024) {
    return { valid: false, reason: 'Image terlalu besar (>15MB)' };
  }

  // Check file type
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/bmp', 'image/tiff', 'image/webp'];
  if (!allowedTypes.includes(file.type)) {
    return { valid: false, reason: 'Format file tidak didukung. Gunakan format: JPEG, PNG, GIF, BMP, TIFF, atau WebP' };
  }

  // Check image dimensions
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

// Transform API response to match frontend OCRResult interface
function transformAPIResponse(apiResponse: any): OCRResult {
  const data = apiResponse.data;

  // Transform items from API response to match ReceiptItem interface
  const items: ReceiptItem[] = (data.items || []).map((item: any, index: number) => ({
    id: `item-${index + 1}`,
    name: item.description || item.name || `Item ${index + 1}`,
    price: item.total_price || item.price || 0,
    quantity: item.quantity || 1,
    assignedTo: []
  }));

  // Create a comprehensive text representation
  let text = '';

  // Add merchant info
  if (data.merchant) {
    text += `${data.merchant}\n`;
  }

  // Add date/time
  if (data.date) {
    text += `Tanggal: ${data.date}`;
    if (data.time) {
      text += ` ${data.time}`;
    }
    text += '\n';
  }

  // Add items
  if (data.items && data.items.length > 0) {
    text += '\nDaftar Belanja:\n';
    data.items.forEach((item: any) => {
      const quantity = item.quantity || 1;
      const price = item.total_price || item.price || 0;
      text += `- ${item.description || item.name || 'Unknown Item'}`;
      if (quantity > 1) {
        text += ` x${quantity}`;
      }
      text += `: Rp ${price.toLocaleString('id-ID')}\n`;
    });
  }

  // Add totals
  text += '\nRingkasan Pembayaran:\n';
  if (data.subtotal) {
    text += `Subtotal: Rp ${data.subtotal.toLocaleString('id-ID')}\n`;
  }
  if (data.service_charge) {
    text += `Service Charge: Rp ${data.service_charge.toLocaleString('id-ID')}\n`;
  }
  if (data.tax) {
    text += `Pajak${data.tax_percentage ? ` (${data.tax_percentage}%)` : ''}: Rp ${data.tax.toLocaleString('id-ID')}\n`;
  }
  if (data.total) {
    text += `Total: Rp ${data.total.toLocaleString('id-ID')}\n`;
  }

  // Calculate confidence based on API response quality
  let confidence = 0.7; // Base confidence

  // Boost confidence if we have good merchant name
  if (data.merchant && data.merchant !== 'Unknown Merchant') {
    confidence += 0.1;
  }

  // Boost confidence based on items extracted
  if (data.items && data.items.length > 0) {
    confidence += Math.min(0.15, data.items.length * 0.02);
  }

  // Boost confidence if totals look reasonable
  if (data.total && data.total > 0) {
    confidence += 0.05;
  }

  return {
    text: text.trim(),
    items,
    confidence: Math.min(1.0, confidence)
  };
}

// Main OCR function using Flask API
export async function performOCR(imageFile: File): Promise<OCRResult> {
  try {
    console.log('🚀 Starting OCR via API for:', imageFile.name, 'Size:', imageFile.size);

    // Step 1: Validate image
    const validation = await validateImageForAPI(imageFile);
    if (!validation.valid) {
      throw new Error(validation.reason || 'Invalid image');
    }

    // Step 2: Create FormData for API
    const formData = new FormData();
    formData.append('image', imageFile);

    console.log('📤 Sending image to OCR API...');

    // Step 3: Send to API with timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000); // 60 second timeout

    try {
      const response = await fetch(`${API_BASE_URL}/ocr`, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
        // Don't set Content-Type header when using FormData
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();

        if (response.status === 413) {
          throw new APIError('Gambar terlalu besar untuk diproses', response.status);
        } else if (response.status >= 500) {
          throw new APIError('Server OCR sedang bermasalah. Silakan coba lagi.', response.status);
        } else {
          throw new APIError(`API Error: ${errorText}`, response.status);
        }
      }

      const apiResponse = await response.json();
      console.log('✅ API Response received:', apiResponse);

      if (!apiResponse.success) {
        throw new APIError(apiResponse.error || 'OCR processing failed');
      }

      // Step 4: Transform response to match our interface
      const result = transformAPIResponse(apiResponse);

      console.log('✅ OCR Complete:');
      console.log(`   - Confidence: ${Math.round(result.confidence * 100)}%`);
      console.log(`   - Items extracted: ${result.items.length}`);
      console.log(`   - Merchant: ${apiResponse.data.merchant}`);

      return result;

    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof APIError) {
        throw error;
      }

      if (error instanceof Error && error.name === 'AbortError') {
        throw new APIError('Timeout: OCR processing took too long');
      }

      if (error instanceof TypeError) {
        throw new APIError('Network error: Unable to connect to OCR service. Make sure the Flask service is running.');
      }

      throw new APIError(`Processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

  } catch (error) {
    console.error('❌ OCR API Error:', error);

    if (error instanceof APIError) {
      throw error;
    }

    throw new APIError(
      error instanceof Error ? error.message : 'Unknown OCR error'
    );
  }
}

// Health check for API
export async function checkAPIHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE_URL}/health`, {
      method: 'GET',
      timeout: 5000
    });

    if (response.ok) {
      const result = await response.json();
      return result.status === 'healthy';
    }

    return false;
  } catch (error) {
    console.log('API Health check failed:', error);
    return false;
  }
}

// Batch processing for multiple images
export async function performBatchOCR(imageFiles: File[]): Promise<OCRResult[]> {
  try {
    console.log(`🚀 Starting batch OCR for ${imageFiles.length} images`);

    // Validate all images first
    for (const file of imageFiles) {
      const validation = await validateImageForAPI(file);
      if (!validation.valid) {
        throw new Error(`${file.name}: ${validation.reason}`);
      }
    }

    const formData = new FormData();
    imageFiles.forEach((file, index) => {
      formData.append('images', file);
    });

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 180000); // 3 minute timeout for batch

    try {
      const response = await fetch(`${API_BASE_URL}/ocr/batch`, {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        throw new APIError(`Batch API Error: ${errorText}`, response.status);
      }

      const apiResponse = await response.json();

      if (!apiResponse.success) {
        throw new APIError(apiResponse.error || 'Batch OCR processing failed');
      }

      // Transform each result
      const results = apiResponse.data.map((data: any, index: number) => {
        const mockApiResponse = { success: true, data };
        return transformAPIResponse(mockApiResponse);
      });

      console.log(`✅ Batch OCR Complete: ${results.length} receipts processed`);
      return results;

    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof APIError) {
        throw error;
      }

      if (error instanceof Error && error.name === 'AbortError') {
        throw new APIError('Timeout: Batch OCR processing took too long');
      }

      throw new APIError(`Batch processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

  } catch (error) {
    console.error('❌ Batch OCR Error:', error);
    throw error;
  }
}

// Retry function for failed OCR attempts
export async function performOCRWithRetry(imageFile: File, maxRetries: number = 2): Promise<OCRResult> {
  let lastError: Error | APIError | null = null;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`📝 OCR Attempt ${attempt}/${maxRetries}`);
      return await performOCR(imageFile);
    } catch (error) {
      lastError = error as Error | APIError;

      if (attempt < maxRetries) {
        const delay = Math.pow(2, attempt) * 1000; // Exponential backoff
        console.log(`⏳ OCR failed, retrying in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError || new Error('OCR failed after maximum retries');
}