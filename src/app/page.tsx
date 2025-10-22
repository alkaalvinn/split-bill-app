'use client';

import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { LoginForm } from '@/components/auth/LoginForm';
import { ReceiptUpload } from '@/components/receipt/ReceiptUpload';
import { SplitBillInterface } from '@/components/split/SplitBillInterface';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SplitBill as SplitBillType, OCRResult } from '@/types';
import { Camera, Receipt, LogOut, Plus } from 'lucide-react';

export default function Home() {
  const { user, logout } = useAuth();
  const [ocrResult, setOcrResult] = useState<OCRResult | null>(null);
  const [error, setError] = useState('');
  const [currentView, setCurrentView] = useState<'home' | 'upload' | 'split'>('home');
  const [completedSplit, setCompletedSplit] = useState<SplitBillType | null>(null);

  if (!user) {
    return <LoginForm />;
  }

  const handleOCRComplete = (result: OCRResult) => {
    setOcrResult(result);
    setCurrentView('split');
    setError('');
  };

  const handleError = (errorMessage: string) => {
    setError(errorMessage);
  };

  const handleSplitComplete = (splitBill: SplitBillType) => {
    setCompletedSplit(splitBill);
    setCurrentView('home');
  };

  const handleNewSplit = () => {
    setOcrResult(null);
    setCompletedSplit(null);
    setCurrentView('upload');
  };

  const handleLogout = async () => {
    await logout();
    setOcrResult(null);
    setCompletedSplit(null);
    setCurrentView('home');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center gap-2">
              <Receipt className="h-8 w-8 text-blue-600" />
              <h1 className="text-2xl font-bold text-gray-900">Split Bill</h1>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-600">
                Welcome, {user.displayName || user.email}
              </span>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                <LogOut className="h-4 w-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {currentView === 'home' && (
          <div className="space-y-8">
            {/* Welcome Section */}
            <div className="text-center">
              <h2 className="text-3xl font-bold text-gray-900 mb-4">
                Split Bills Easily
              </h2>
              <p className="text-lg text-gray-600 max-w-2xl mx-auto">
                Upload or take a photo of your receipt, and let AI automatically extract items and prices.
                Then easily assign items to people and calculate who owes what.
              </p>
            </div>

            {/* Quick Actions */}
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              <Card className="cursor-pointer hover:shadow-lg transition-shadow" onClick={handleNewSplit}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Camera className="h-5 w-5" />
                    New Split Bill
                  </CardTitle>
                  <CardDescription>
                    Upload or take a photo of a receipt to start splitting
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button className="w-full">
                    <Plus className="h-4 w-4 mr-2" />
                    Create New
                  </Button>
                </CardContent>
              </Card>

              {completedSplit && (
                <Card>
                  <CardHeader>
                    <CardTitle>Last Split Bill</CardTitle>
                    <CardDescription>{completedSplit.title}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>Total:</span>
                        <span className="font-medium">
                          {new Intl.NumberFormat('id-ID', {
                            style: 'currency',
                            currency: 'IDR',
                            minimumFractionDigits: 0
                          }).format(completedSplit.total)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>People:</span>
                        <span className="font-medium">{completedSplit.people.length}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Items:</span>
                        <span className="font-medium">{completedSplit.items.length}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Features */}
            <div className="grid md:grid-cols-3 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">📸 OCR Scanning</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-gray-600">
                    Automatically extract items and prices from receipt photos using advanced OCR technology
                    with support for Indonesian Rupiah format.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">🤖 Smart Assignment</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-gray-600">
                    AI-powered item classification helps assign items to people, with manual override
                    for complete control.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">💰 Fair Splitting</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-gray-600">
                    Calculate exactly who owes what with support for shared items, quantities, and
                    automatic total calculation.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {currentView === 'upload' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold">Upload Receipt</h2>
              <Button variant="outline" onClick={() => setCurrentView('home')}>
                Back
              </Button>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <p className="text-red-600">{error}</p>
              </div>
            )}

            <ReceiptUpload onOCRComplete={handleOCRComplete} onError={handleError} />
          </div>
        )}

        {currentView === 'split' && ocrResult && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold">Split Bill</h2>
              <Button variant="outline" onClick={() => setCurrentView('upload')}>
                Back
              </Button>
            </div>

            {ocrResult.items.length > 0 ? (
              <SplitBillInterface
                items={ocrResult.items}
                onComplete={handleSplitComplete}
              />
            ) : (
              <Card>
                <CardContent className="text-center py-8">
                  <p className="text-gray-600">
                    No items were detected in the receipt. Please try uploading a clearer image
                    or add items manually.
                  </p>
                  <Button className="mt-4" onClick={() => setCurrentView('upload')}>
                    Try Again
                  </Button>
                </CardContent>
              </Card>
            )}

            {ocrResult.text && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Extracted Text (Confidence: {Math.round(ocrResult.confidence * 100)}%)</CardTitle>
                </CardHeader>
                <CardContent>
                  <pre className="text-sm text-gray-600 whitespace-pre-wrap">
                    {ocrResult.text}
                  </pre>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </main>
    </div>
  );
}