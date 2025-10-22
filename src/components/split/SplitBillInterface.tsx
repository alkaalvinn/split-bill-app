'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ReceiptItem, Person, SplitBill } from '@/types';
import { Plus, Trash2, Users, Calculator } from 'lucide-react';
import { generateId } from '@/lib/utils';

interface SplitBillInterfaceProps {
  items: ReceiptItem[];
  onComplete: (splitBill: SplitBill) => void;
}

const PERSON_COLORS = [
  'bg-blue-500',
  'bg-green-500',
  'bg-purple-500',
  'bg-orange-500',
  'bg-pink-500',
  'bg-teal-500',
  'bg-red-500',
  'bg-indigo-500'
];

export function SplitBillInterface({ items, onComplete }: SplitBillInterfaceProps) {
  const [people, setPeople] = useState<Person[]>([]);
  const [newPersonName, setNewPersonName] = useState('');
  const [splitItems, setSplitItems] = useState<ReceiptItem[]>(items);
  const [title, setTitle] = useState('Split Bill');

  useEffect(() => {
    setSplitItems(items);
  }, [items]);

  const addPerson = () => {
    if (!newPersonName.trim()) return;

    const newPerson: Person = {
      id: generateId(),
      name: newPersonName.trim(),
      color: PERSON_COLORS[people.length % PERSON_COLORS.length]
    };

    setPeople([...people, newPerson]);
    setNewPersonName('');
  };

  const removePerson = (personId: string) => {
    setPeople(people.filter(p => p.id !== personId));

    // Remove assignments for removed person
    setSplitItems(splitItems.map(item => ({
      ...item,
      assignedTo: item.assignedTo.filter(id => id !== personId)
    })));
  };

  const toggleItemAssignment = (itemId: string, personId: string) => {
    setSplitItems(splitItems.map(item => {
      if (item.id === itemId) {
        const assignedTo = item.assignedTo.includes(personId)
          ? item.assignedTo.filter(id => id !== personId)
          : [...item.assignedTo, personId];
        return { ...item, assignedTo };
      }
      return item;
    }));
  };

  const calculatePersonTotal = (personId: string) => {
    return splitItems
      .filter(item => item.assignedTo.includes(personId))
      .reduce((total, item) => {
        const pricePerPerson = item.price / item.assignedTo.length;
        return total + (pricePerPerson * item.quantity);
      }, 0);
  };

  const calculateGrandTotal = () => {
    return splitItems.reduce((total, item) => total + (item.price * item.quantity), 0);
  };

  const updateItemPrice = (itemId: string, newPrice: string) => {
    const price = parseFloat(newPrice.replace(/[^\d.]/g, '')) || 0;
    setSplitItems(splitItems.map(item =>
      item.id === itemId ? { ...item, price } : item
    ));
  };

  const updateItemQuantity = (itemId: string, newQuantity: string) => {
    const quantity = parseInt(newQuantity) || 1;
    setSplitItems(splitItems.map(item =>
      item.id === itemId ? { ...item, quantity } : item
    ));
  };

  const updateItemName = (itemId: string, newName: string) => {
    setSplitItems(splitItems.map(item =>
      item.id === itemId ? { ...item, name: newName } : item
    ));
  };

  const removeItem = (itemId: string) => {
    setSplitItems(splitItems.filter(item => item.id !== itemId));
  };

  const handleComplete = () => {
    const splitBill: SplitBill = {
      id: generateId(),
      title,
      items: splitItems,
      people,
      total: calculateGrandTotal(),
      createdAt: new Date(),
      createdBy: '', // This will be set from auth context
      isSettled: false
    };

    onComplete(splitBill);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      {/* People Management */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            People
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="Add person"
              value={newPersonName}
              onChange={(e) => setNewPersonName(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && addPerson()}
            />
            <Button onClick={addPerson} size="sm">
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          <div className="space-y-2">
            {people.map((person) => (
              <div
                key={person.id}
                className="flex items-center justify-between p-2 rounded-lg border"
              >
                <div className="flex items-center gap-2">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className={person.color}>
                      {person.name.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="font-medium">{person.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-500">
                    {formatCurrency(calculatePersonTotal(person.id))}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removePerson(person.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t">
            <div className="flex justify-between items-center">
              <span className="font-semibold">Total:</span>
              <span className="font-bold text-lg">
                {formatCurrency(calculateGrandTotal())}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Items and Assignment */}
      <div className="lg:col-span-2">
        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <CardTitle className="flex items-center gap-2">
                <Calculator className="h-5 w-5" />
                Items
              </CardTitle>
              <div className="flex items-center gap-2">
                <Label htmlFor="bill-title">Title:</Label>
                <Input
                  id="bill-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-48"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {splitItems.map((item) => (
                <div
                  key={item.id}
                  className="border rounded-lg p-4 space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <Input
                      value={item.name}
                      onChange={(e) => updateItemName(item.id, e.target.value)}
                      className="font-medium"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeItem(item.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="flex gap-2">
                    <div className="flex items-center gap-1">
                      <Label className="text-sm">Qty:</Label>
                      <Input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => updateItemQuantity(item.id, e.target.value)}
                        className="w-16 h-8"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <Label className="text-sm">Price:</Label>
                      <Input
                        type="text"
                        value={formatCurrency(item.price)}
                        onChange={(e) => updateItemPrice(item.id, e.target.value)}
                        className="w-24 h-8"
                      />
                    </div>
                    <div className="flex items-center gap-1 ml-auto">
                      <span className="text-sm text-gray-500">Total:</span>
                      <span className="font-medium">
                        {formatCurrency(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>

                  {people.length > 0 && (
                    <div className="space-y-2">
                      <Label className="text-sm">Assign to:</Label>
                      <div className="flex flex-wrap gap-2">
                        {people.map((person) => (
                          <Badge
                            key={person.id}
                            variant={
                              item.assignedTo.includes(person.id)
                                ? 'default'
                                : 'outline'
                            }
                            className="cursor-pointer"
                            onClick={() => toggleItemAssignment(item.id, person.id)}
                          >
                            {person.name}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {people.length > 0 && splitItems.length > 0 && (
              <div className="mt-6 flex justify-end">
                <Button onClick={handleComplete} size="lg">
                  Complete Split
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}