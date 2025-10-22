export interface ReceiptItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  assignedTo: string[];
}

export interface Person {
  id: string;
  name: string;
  email?: string;
  avatar?: string;
  color: string;
}

export interface SplitBill {
  id: string;
  title: string;
  receiptImage?: string;
  items: ReceiptItem[];
  people: Person[];
  total: number;
  createdAt: Date;
  createdBy: string;
  isSettled: boolean;
}

export interface OCRResult {
  text: string;
  items: ReceiptItem[];
  confidence: number;
}

export interface User {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
}