'use client';

import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Upload, Camera, Loader2, X } from 'lucide-react';
import { performOCR } from '@/lib/ocr';
import { ReceiptItem, OCRResult } from '@/types';

interface ReceiptUploadProps {
  onOCRComplete: (result: OCRResult) => void;
  onError: (error: string) => void;
}

export function ReceiptUpload({ onOCRComplete, onError }: ReceiptUploadProps) {
  const [processing, setProcessing] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    console.log('handleFile called with:', file.name, file.type, file.size);

    if (!file.type.startsWith('image/')) {
      console.error('Invalid file type:', file.type);
      onError('Please upload an image file');
      return;
    }

    if (file.size > 10 * 1024 * 1024) { // 10MB limit
      console.error('File too large:', file.size);
      onError('File size must be less than 10MB');
      return;
    }

    setPreview(URL.createObjectURL(file));
    setProcessing(true);

    try {
      console.log('Calling performOCR...');
      const result = await performOCR(file);
      console.log('OCR completed successfully:', result);
      onOCRComplete(result);
    } catch (error) {
      console.error('OCR Error in ReceiptUpload:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to process receipt. Please try again.';
      onError(errorMessage);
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
                disabled={processing}
              >
                <Upload className="h-4 w-4 mr-2" />
                Browse Files
              </Button>

              <Button
                variant="outline"
                onClick={() => cameraInputRef.current?.click()}
                disabled={processing}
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

      <div className="text-xs text-gray-500 text-center">
        Supported formats: JPG, PNG, WebP (Max 10MB)
      </div>
    </div>
  );
}