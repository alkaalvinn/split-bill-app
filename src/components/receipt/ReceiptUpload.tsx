'use client';

import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Upload, Camera, Loader2, X, AlertTriangle, Wifi, WifiOff } from 'lucide-react';
import { performOCR, checkAPIHealth } from '@/lib/ocr';
import { ReceiptItem, OCRResult } from '@/types';

interface ReceiptUploadProps {
  onOCRComplete: (result: OCRResult) => void;
  onError: (error: string) => void;
}

export function ReceiptUpload({ onOCRComplete, onError }: ReceiptUploadProps) {
  const [processing, setProcessing] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [apiStatus, setApiStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Check API health on component mount
  useEffect(() => {
    const checkHealth = async () => {
      setApiStatus('checking');
      const isOnline = await checkAPIHealth();
      setApiStatus(isOnline ? 'online' : 'offline');

      if (!isOnline) {
        onError('OCR service is offline. Please make sure the Flask OCR service is running on http://localhost:5000');
      }
    };

    checkHealth();

    // Check API health every 30 seconds
    const interval = setInterval(checkHealth, 30000);
    return () => clearInterval(interval);
  }, [onError]);

  const handleFile = async (file: File) => {
    console.log('handleFile called with:', file.name, file.type, file.size);

    // Check if API is available
    if (apiStatus === 'offline') {
      onError('OCR service is offline. Please start the Flask OCR service first.');
      return;
    }

    if (!file.type.startsWith('image/')) {
      console.error('Invalid file type:', file.type);
      onError('Please upload an image file');
      return;
    }

    if (file.size > 15 * 1024 * 1024) { // 15MB limit (increased for API)
      console.error('File too large:', file.size);
      onError('File size must be less than 15MB');
      return;
    }

    setPreview(URL.createObjectURL(file));
    setProcessing(true);

    try {
      console.log('Calling OCR API...');
      const result = await performOCR(file);
      console.log('OCR API completed successfully:', result);
      onOCRComplete(result);
    } catch (error) {
      console.error('OCR API Error in ReceiptUpload:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to process receipt. Please try again.';
      onError(errorMessage);

      // Check if API went offline during processing
      if (errorMessage.includes('Unable to connect') || errorMessage.includes('Network error')) {
        setApiStatus('offline');
      }
    } finally {
      setProcessing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);

    const files = e.dataTransfer.files;
    if (files && files[0]) {
      handleFile(files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = () => {
    setDragActive(false);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files[0]) {
      handleFile(files[0]);
    }
  };

  const clearPreview = () => {
    setPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  return (
    <div className="space-y-4">
      {/* API Status Indicator */}
      <div className="flex items-center justify-between p-3 rounded-lg bg-gray-50 border">
        <div className="flex items-center gap-2">
          {apiStatus === 'checking' && (
            <Loader2 className="h-4 w-4 animate-spin text-gray-500" />
          )}
          {apiStatus === 'online' && (
            <Wifi className="h-4 w-4 text-green-500" />
          )}
          {apiStatus === 'offline' && (
            <WifiOff className="h-4 w-4 text-red-500" />
          )}
          <span className="text-sm font-medium">
            OCR Service:
            {apiStatus === 'checking' && ' Checking...'}
            {apiStatus === 'online' && ' Online'}
            {apiStatus === 'offline' && ' Offline'}
          </span>
        </div>

        {apiStatus === 'offline' && (
          <div className="flex items-center gap-1 text-xs text-red-600">
            <AlertTriangle className="h-3 w-3" />
            <span>Start Flask service at localhost:5000</span>
          </div>
        )}
      </div>

      {!preview ? (
        <Card
          className={`border-2 border-dashed transition-colors ${
            dragActive
              ? 'border-blue-400 bg-blue-50'
              : 'border-gray-300 hover:border-gray-400'
          }`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        >
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Upload className="h-12 w-12 text-gray-400 mb-4" />
            <div className="space-y-2">
              <Label className="text-lg font-medium">
                Upload Receipt
              </Label>
              <p className="text-sm text-gray-500">
                Drag and drop your receipt image here, or click to browse
              </p>
            </div>

            <div className="flex gap-3 mt-6">
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={processing || apiStatus === 'offline'}
              >
                <Upload className="h-4 w-4 mr-2" />
                Browse Files
              </Button>

              <Button
                variant="outline"
                onClick={() => cameraInputRef.current?.click()}
                disabled={processing || apiStatus === 'offline'}
              >
                <Camera className="h-4 w-4 mr-2" />
                Take Photo
              </Button>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileInput}
              className="hidden"
            />

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileInput}
              className="hidden"
            />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-4">
            <div className="relative">
              <img
                src={preview}
                alt="Receipt preview"
                className="w-full h-64 object-contain rounded-lg"
              />

              <Button
                variant="outline"
                size="sm"
                className="absolute top-2 right-2 bg-white/90 hover:bg-white"
                onClick={clearPreview}
                disabled={processing}
              >
                <X className="h-4 w-4" />
              </Button>

              {processing && (
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-lg">
                  <div className="text-white text-center">
                    <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2" />
                    <p>Processing receipt...</p>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 flex gap-2">
              <Button
                variant="outline"
                onClick={clearPreview}
                disabled={processing}
                className="flex-1"
              >
                Upload Different
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="text-xs text-gray-500 text-center space-y-1">
        <p>Supported formats: JPEG, PNG, GIF, BMP, TIFF, WebP (Max 15MB)</p>
        <p>OCR service processes receipts in English and Indonesian</p>
      </div>
    </div>
  );
}