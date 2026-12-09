import React, { useState } from 'react';
import { X, Save, Plus, Trash2 } from 'lucide-react';
import { Quote, QuoteTest } from '../../types';

interface QuoteEditorModalProps {
  quote: Quote;
  onClose: () => void;
  onSave: (quoteData: any) => void;
}

const QuoteEditorModal: React.FC<QuoteEditorModalProps> = ({ quote, onClose, onSave }) => {
  // Discounts are per test. A quote made when there was one percentage for the whole quote keeps its prices:
  // that percentage moves onto each test that had no percentage of its own.
  const legacyQuoteDiscount = Number(quote.discountPercent) || 0;
  const [editedQuote, setEditedQuote] = useState({
    ...quote,
    discountPercent: 0,
    tests: quote.tests.map(t => ({ ...t, discountPercent: t.discountPercent ?? (legacyQuoteDiscount > 0 ? legacyQuoteDiscount : null) }))
  });
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});   // what is being typed in a discounted-price box

  // The discount % is only used to work out the price: the printed quote shows the price per sample and the
  // volume based package discounted price, never the percentage.
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const lineDiscount = (t: QuoteTest) => Math.min(100, Math.max(0, Number(t.discountPercent) || 0));
  const discountedPriceOf = (t: QuoteTest) => round2(t.unitPrice * (100 - lineDiscount(t)) / 100);
  const lineTotalOf = (t: QuoteTest) => round2(discountedPriceOf(t) * t.quantity);

  const handleTestChange = (testId: string, field: string, value: any) => {
    setEditedQuote(prev => ({
      ...prev,
      tests: prev.tests.map(test => (test.id === testId ? { ...test, [field]: value } : test))
    }));
  };

  const handleRemoveTest = (testId: string) => {
    setEditedQuote(prev => ({
      ...prev,
      tests: prev.tests.filter(test => test.id !== testId)
    }));
  };

  const calculateTotals = () => {
    const subtotal = editedQuote.tests.reduce((sum, test) => sum + lineTotalOf(test), 0);
    const cgst = subtotal * 0.09;
    const sgst = subtotal * 0.09;
    const total = subtotal + cgst + sgst;
    
    return { subtotal, cgst, sgst, total };
  };

  const { subtotal, cgst, sgst, total } = calculateTotals();

  const handleSave = () => {
    const updatedQuote = {
      ...editedQuote,
      status: editedQuote.status,
      priority: editedQuote.priority,
      title: editedQuote.title,
      discountPercent: 0,
      tat: (editedQuote.tat ?? '').trim(),
      notesAfterTat: (editedQuote.notesAfterTat ?? '').trim(),
      tests: editedQuote.tests.map(t => ({ ...t, discountedPrice: discountedPriceOf(t), totalPrice: lineTotalOf(t) })),
      notes: editedQuote.notes,
      totalAmount: subtotal,
      cgstAmount: cgst,
      sgstAmount: sgst,
      totalTaxAmount: cgst + sgst,
      finalAmount: total,
      updatedAt: new Date().toISOString()
    };
    onSave(updatedQuote);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Edit Quote: {quote.id}</h2>
              <p className="text-gray-600">Modify quotation details and tests</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-600"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Quote Basic Info */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Quote Title
              </label>
              <input
                type="text"
                value={editedQuote.title}
                onChange={(e) => setEditedQuote(prev => ({ ...prev, title: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                TAT (turnaround time) shown on the quote, printed exactly as typed
              </label>
              <input
                type="text"
                maxLength={500}
                value={editedQuote.tat ?? ''}
                onChange={(e) => setEditedQuote(prev => ({ ...prev, tat: e.target.value }))}
                placeholder="e.g. 5-7 working days"
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notes printed after the TAT
              </label>
              <textarea
                rows={6}
                maxLength={4000}
                value={editedQuote.notesAfterTat ?? ''}
                onChange={(e) => setEditedQuote(prev => ({ ...prev, notesAfterTat: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Priority
              </label>
              <select
                value={editedQuote.priority}
                onChange={(e) => setEditedQuote(prev => ({ ...prev, priority: e.target.value as any }))}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Status
              </label>
              <select
                value={editedQuote.status}
                onChange={(e) => setEditedQuote(prev => ({ ...prev, status: e.target.value as any }))}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="draft">Draft</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>

          {/* Tests Table */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Tests</h3>
              <button
                onClick={() => {
                  const newTest: QuoteTest = {
                    id: `test-${Date.now()}`,
                    testId: '',
                    productMaterial: '',
                    testMethod: '',
                    discountPercent: null,
                    testName: 'New Test',
                    category: 'General',
                    unitPrice: 0,
                    quantity: 1,
                    totalPrice: 0,
                    turnaroundTime: 24
                  };
                  setEditedQuote(prev => ({
                    ...prev,
                    tests: [...prev.tests, newTest]
                  }));
                }}
                className="bg-black hover:bg-gray-800 text-white font-medium py-2 px-3 rounded-lg flex items-center transition-colors duration-200"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Test
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border border-gray-200">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="border border-gray-200 p-3 text-left">Test Name</th>
                    <th className="border border-gray-200 p-3 text-left">Category</th>
                    <th className="border border-gray-200 p-3 text-left">Quantity</th>
                    <th className="border border-gray-200 p-3 text-left">Price per sample (₹)</th>
                    <th className="border border-gray-200 p-3 text-left">Discount % (not shown on the quote)</th>
                    <th className="border border-gray-200 p-3 text-left">Volume based package discounted price (₹)</th>
                    <th className="border border-gray-200 p-3 text-right">Amount (₹)</th>
                    <th className="border border-gray-200 p-3 text-left">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {editedQuote.tests.map((test) => (
                    <tr key={test.id}>
                      <td className="border border-gray-200 p-3">
                        <input
                          type="text"
                          value={test.testName}
                          onChange={(e) => handleTestChange(test.id, 'testName', e.target.value)}
                          className="w-full px-2 py-1 border border-gray-200 rounded focus:ring-1 focus:ring-blue-500"
                        />
                      </td>
                      <td className="border border-gray-200 p-3">
                        <input
                          type="text"
                          value={test.category}
                          onChange={(e) => handleTestChange(test.id, 'category', e.target.value)}
                          className="w-full px-2 py-1 border border-gray-200 rounded focus:ring-1 focus:ring-blue-500"
                        />
                      </td>
                      <td className="border border-gray-200 p-3">
                        <input
                          type="number"
                          min="1"
                          value={test.quantity}
                          onChange={(e) => handleTestChange(test.id, 'quantity', parseInt(e.target.value) || 1)}
                          className="w-full px-2 py-1 border border-gray-200 rounded focus:ring-1 focus:ring-blue-500"
                        />
                      </td>
                      <td className="border border-gray-200 p-3">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={test.unitPrice}
                          onChange={(e) => handleTestChange(test.id, 'unitPrice', parseFloat(e.target.value) || 0)}
                          className="w-full px-2 py-1 border border-gray-200 rounded focus:ring-1 focus:ring-blue-500"
                        />
                      </td>
                      <td className="border border-gray-200 p-3">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          placeholder="0"
                          value={test.discountPercent == null ? '' : String(round2(test.discountPercent))}
                          onChange={(e) => handleTestChange(test.id, 'discountPercent', e.target.value === '' ? null : Number(e.target.value))}
                          className="w-full px-2 py-1 border border-gray-200 rounded focus:ring-1 focus:ring-blue-500"
                        />
                      </td>
                      <td className="border border-gray-200 p-3">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={priceDrafts[test.id] ?? String(discountedPriceOf(test))}
                          onBlur={() => setPriceDrafts(prev => { const { [test.id]: _gone, ...rest } = prev; return rest; })}
                          onChange={(e) => {
                            // typing the discounted price sets the percentage that gives exactly that price
                            setPriceDrafts(prev => ({ ...prev, [test.id]: e.target.value }));
                            if (e.target.value.trim() === '') return;
                            const typed = Number(e.target.value);
                            if (!Number.isFinite(typed) || test.unitPrice <= 0) return;
                            handleTestChange(test.id, 'discountPercent', Math.min(100, Math.max(0, (1 - typed / test.unitPrice) * 100)));
                          }}
                          className="w-full px-2 py-1 border border-gray-200 rounded text-right focus:ring-1 focus:ring-blue-500"
                        />
                      </td>
                      <td className="border border-gray-200 p-3 text-right font-medium">
                        ₹{lineTotalOf(test).toLocaleString('en-IN')}
                      </td>
                      <td className="border border-gray-200 p-3">
                        <button
                          onClick={() => handleRemoveTest(test.id)}
                          className="p-1 text-red-600 hover:text-red-800 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals */}
          <div className="mb-6">
            <div className="flex justify-end">
              <div className="w-80 bg-gray-50 rounded-lg p-4">
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span>Sub Total:</span>
                    <span className="font-medium">₹{subtotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>CGST (9%):</span>
                    <span className="font-medium">₹{cgst.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>SGST (9%):</span>
                    <span className="font-medium">₹{sgst.toLocaleString()}</span>
                  </div>
                  <div className="border-t pt-2 flex justify-between">
                    <span className="font-bold">Final Amount:</span>
                    <span className="font-bold text-lg">₹{total.toLocaleString()}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Notes */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Notes
            </label>
            <textarea
              value={editedQuote.notes || ''}
              onChange={(e) => setEditedQuote(prev => ({ ...prev, notes: e.target.value }))}
              rows={3}
              className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Add any additional notes..."
            />
          </div>

          {/* Actions */}
          <div className="flex space-x-3 pt-6 border-t">
            <button
              onClick={handleSave}
              className="flex-1 bg-black hover:bg-gray-800 text-white font-medium py-3 px-4 rounded-lg transition-colors duration-200 flex items-center justify-center"
            >
              <Save className="h-4 w-4 mr-2" />
              Save Changes
            </button>
            <button
              onClick={onClose}
              className="px-6 py-3 border border-gray-200 rounded-lg font-medium text-gray-700 hover:bg-gray-50 transition-colors duration-200"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default QuoteEditorModal;