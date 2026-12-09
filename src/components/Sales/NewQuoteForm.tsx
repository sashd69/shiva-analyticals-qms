import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  User, 
  Building, 
  Plus, 
  Trash2, 
  Save, 
  X,
  AlertCircle,
  Search,
  Calculator,
  Phone,
  Mail,
  MapPin
} from 'lucide-react';
import { Quote, QuoteTest, LaboratoryTest, CustomerContact } from '../../types';
import { mockTests } from '../../data/mockData';
import { api, apiEnabled } from '../../services/api';
import { useDepartments } from '../../hooks/useDepartments';
import { loadCompanyProfile } from '../../utils/pdfGenerator';
import { useAuth } from '../../contexts/AuthContext';
import { calculateTax, convertNumberToWords } from '../../utils/numberToWords';

interface NewQuoteFormProps {
  isOpen: boolean;
  onClose: () => void;
  contacts: CustomerContact[];
  onSave: (quote: Omit<Quote, 'id' | 'createdAt' | 'updatedAt' | 'version' | 'versionHistory' | 'attachments' | 'lastAutoSave'>) => void;
}

const NewQuoteForm: React.FC<NewQuoteFormProps> = ({ isOpen, onClose, contacts, onSave }) => {
  const { state } = useAuth();
  const [formData, setFormData] = useState({
    customerContactId: '',
    customerName: '',
    companyName: '',
    customerAddress: '',
    kindAttention: '',
    emailId: '',
    phoneNumber: '',
    mobileNumber: '',
    title: '',
    status: 'draft' as const,
    notes: '',
    priority: 'medium' as 'low' | 'medium' | 'high',
    additionalCharges: 0,
    tat: '',               // printed on the quote exactly as typed
    notesAfterTat: '',     // notes printed after the TAT, exactly as typed; starts from the standard notes
    taxType: 'CGST_SGST' as 'CGST_SGST' | 'IGST' | 'LUT',
    department: '',
    departmentId: ''
  });

  const [selectedTests, setSelectedTests] = useState<QuoteTest[]>([]);
  const [testSearchTerm, setTestSearchTerm] = useState('');
  const [showTestSelector, setShowTestSelector] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Set department from auth context
  useEffect(() => {
    setFormData(prev => ({
      ...prev,
      department: state.selectedDepartment || '',
      departmentId: state.selectedDepartment || ''
    }));
  }, [state.selectedDepartment]);

  // Test catalogue: from the server database when connected, otherwise the bundled prototype list
  const [catalogue, setCatalogue] = useState<LaboratoryTest[]>(apiEnabled ? [] : mockTests);
  // Reloaded every time the form opens, so tests added or changed in the Test Catalogue are always offered
  const [canSaveToCatalogue, setCanSaveToCatalogue] = useState(false);
  useEffect(() => {
    if (!apiEnabled || !isOpen) return;
    api.getTests().then(setCatalogue).catch(e => console.error('Could not load tests', e));
    api.getPublicSettings().then(s => setCanSaveToCatalogue(Boolean(s?.salesCanEditCatalogue)));
  }, [isOpen]);

  // Typing a test straight into the quote (when it is not in the catalogue yet)
  const departments = useDepartments();
  const emptyCustom = { name: '', subcategory: '', methodology: '', unitPrice: '', tat: '', sampleRequirements: '', department: '', save: true };
  const [typing, setTyping] = useState(false);
  const [custom, setCustom] = useState(emptyCustom);
  const [customError, setCustomError] = useState<string | null>(null);
  const [customBusy, setCustomBusy] = useState(false);

  // The standard notes (set under Company & Bank) are the starting text of every new quote
  useEffect(() => {
    if (!apiEnabled || !isOpen) return;
    loadCompanyProfile().then(p => setFormData(prev => (prev.notesAfterTat ? prev : { ...prev, notesAfterTat: p.quoteNotes ?? '' })));
  }, [isOpen]);

  // With nothing in the catalogue yet, open the typing form straight away
  useEffect(() => {
    if (showTestSelector && catalogue.length === 0) setTyping(true);
  }, [showTestSelector, catalogue.length]);

  const addCustomTest = async () => {
    setCustomError(null);
    const price = Number(String(custom.unitPrice).replace(/[,₹\s]/g, ''));
    if (!custom.name.trim()) return setCustomError('Enter the test name.');
    if (custom.unitPrice.trim() === '' || !Number.isFinite(price) || price < 0) return setCustomError('Enter the price as a number, for example 7500.');
    const dept = custom.department || state.selectedDepartment || departments[0] || '';

    let test: LaboratoryTest & { tat?: string } = {
      id: `custom-${Date.now()}`, name: custom.name.trim(), category: dept, subcategory: custom.subcategory.trim(), description: '',
      unitPrice: price, turnaroundTime: 0, tat: custom.tat.trim(), accreditation: [], methodology: custom.methodology.trim(),
      sampleRequirements: custom.sampleRequirements.trim(), isActive: true, popularity: 0, department: dept
    };
    if (apiEnabled && canSaveToCatalogue && custom.save) {
      setCustomBusy(true);
      try {
        const created = await api.createTest({ ...test, department: dept });
        test = created;
        setCatalogue(prev => [...prev, created]);
      } catch (error) {
        setCustomError(error instanceof Error ? error.message : 'Could not save the test.');
        return;
      } finally {
        setCustomBusy(false);
      }
    }
    addTest(test);
    setCustom(emptyCustom);
    setTyping(false);
  };

  const filteredTests = catalogue.filter(test => {
    const q = testSearchTerm.trim().toLowerCase();
    return !q || [test.name, test.category, test.subcategory, test.methodology].some(x => (x ?? '').toLowerCase().includes(q));
  });

  // Discounts are per test. The percentage is only for working out the price: the printed quote shows the price
  // per sample and the volume based package discounted price, never the percentage.
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const lineDiscount = (t: QuoteTest) => Math.min(100, Math.max(0, Number(t.discountPercent) || 0));
  const discountedPriceOf = (t: QuoteTest) => round2(t.unitPrice * (100 - lineDiscount(t)) / 100);
  const lineTotalOf = (t: QuoteTest) => round2(discountedPriceOf(t) * t.quantity);

  // The turnaround on the quote starts as what the chosen tests say, and is the typed text once he edits it
  const [tatTouched, setTatTouched] = useState(false);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});   // what is being typed in a discounted-price box
  useEffect(() => {
    if (tatTouched) return;
    const fromTests = [...new Set(selectedTests.map(t => (t.tat ?? '').trim()).filter(Boolean))].join('; ');
    setFormData(prev => (prev.tat === fromTests ? prev : { ...prev, tat: fromTests }));
  }, [selectedTests, tatTouched]);

  const calculateTotals = () => {
    const subtotal = selectedTests.reduce((sum, test) => sum + lineTotalOf(test), 0);
    const totalAfterCharges = subtotal + formData.additionalCharges;
    
    const taxCalculation = calculateTax(totalAfterCharges, formData.taxType);
    const totalWithTax = totalAfterCharges + taxCalculation.totalTaxAmount;
    const roundOff = Math.round(totalWithTax) - totalWithTax;
    const finalAmount = Math.round(totalWithTax);
    
    return {
      subtotal,
      totalAfterCharges,
      ...taxCalculation,
      lutAmount: taxCalculation.totalTaxAmount,
      roundOff,
      finalAmount,
      amountInWords: convertNumberToWords(finalAmount)
    };
  };

  const totals = calculateTotals();

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.customerContactId) {
      newErrors.customerContactId = 'Please select a customer';
    }
    if (!formData.title.trim()) {
      newErrors.title = 'Quote title is required';
    }
    if (!formData.customerAddress.trim()) {
      newErrors.customerAddress = 'Customer address is required';
    }
    if (!formData.emailId.trim()) {
      newErrors.emailId = 'Email ID is required';
    }
    if (!formData.phoneNumber.trim()) {
      newErrors.phoneNumber = 'Phone number is required';
    }
    if (selectedTests.some(t => t.discountPercent != null && (!Number.isFinite(t.discountPercent) || t.discountPercent < 0 || t.discountPercent > 100))) {
      newErrors.tests = 'A test discount must be between 0 and 100';
    }
    if (selectedTests.length === 0) {
      newErrors.tests = 'At least one test must be selected';
    }
    if (!formData.department) {
      newErrors.department = 'Department is required. Please select a department first.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    
    try {
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      onSave({
        ...formData,
        tests: selectedTests.map(t => ({ ...t, discountedPrice: discountedPriceOf(t), totalPrice: lineTotalOf(t) })),
        discountPercent: 0,
        tat: formData.tat.trim(),
        notesAfterTat: formData.notesAfterTat.trim(),
        totalAmount: totals.totalAfterCharges,
        subtotal: totals.subtotal,
        cgstRate: totals.cgstRate,
        sgstRate: totals.sgstRate,
        igstRate: totals.igstRate,
        cgstAmount: totals.cgstAmount,
        sgstAmount: totals.sgstAmount,
        igstAmount: totals.igstAmount,
        totalTaxAmount: totals.totalTaxAmount,
        roundOff: totals.roundOff, 
        department: formData.department,
        departmentId: formData.departmentId,
        finalAmount: totals.finalAmount,
        amountInWords: totals.amountInWords
      });
      
      // Reset form
      setFormData({
        customerContactId: '',
        customerName: '',
        companyName: '',
        customerAddress: '',
        kindAttention: '',
        emailId: '',
        phoneNumber: '',
        mobileNumber: '',
        title: '',
        status: 'draft',
        notes: '',
        priority: 'medium',
        additionalCharges: 0,
        tat: '',
        notesAfterTat: '',
        taxType: 'CGST_SGST',
        department: state.selectedDepartment || '',
        departmentId: state.selectedDepartment || ''
      });
      setSelectedTests([]);
      setTatTouched(false);
      
      onClose();
    } catch (error) {
      console.error('Error saving quote:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCustomerChange = (contactId: string) => {
    const contact = contacts.find(c => c.id === contactId);
    if (contact) {
      setFormData(prev => ({
        ...prev,
        customerContactId: contactId,
        customerName: contact.customerName,
        companyName: contact.companyName,
        customerAddress: contact.address,
        kindAttention: contact.contactPerson,
        emailId: contact.email,
        phoneNumber: contact.phone,
        mobileNumber: contact.phone
      }));
    }
    if (errors.customerContactId) {
      setErrors(prev => ({ ...prev, customerContactId: '' }));
    }
  };

  const addTest = (test: LaboratoryTest) => {
    const newQuoteTest: QuoteTest = {
      id: `${selectedTests.length + 1}`,
      testId: test.id,
      productMaterial: test.subcategory || '',   // blank when none was typed; it can be filled in on the quote
      testName: test.name,
      testMethod: test.methodology,
      category: test.category,
      unitPrice: test.unitPrice,
      quantity: 1,
      totalPrice: test.unitPrice,
      turnaroundTime: test.turnaroundTime,
      tat: (test as LaboratoryTest & { tat?: string }).tat ?? (test.turnaroundTime ? `${test.turnaroundTime} working days` : ''),
      discountPercent: null,
      // kept on the quote so its terms (sample quantity, turnaround) can be printed even if the test is later changed or deleted
      sampleRequirements: test.sampleRequirements
    } as QuoteTest;
    
    setSelectedTests(prev => [...prev, newQuoteTest]);
    setShowTestSelector(false);
    setTestSearchTerm('');
    
    if (errors.tests) {
      setErrors(prev => ({ ...prev, tests: '' }));
    }
  };

  const updateTestQuantity = (testId: string, quantity: number) => {
    if (quantity < 1) return;
    
    setSelectedTests(prev => prev.map(test => {
      if (test.id === testId) {
        return {
          ...test,
          quantity,
          totalPrice: test.unitPrice * quantity
        };
      }
      return test;
    }));
  };

  const updateTestField = (testId: string, field: string, value: string) => {
    setSelectedTests(prev => prev.map(test => {
      if (test.id === testId) {
        return {
          ...test,
          [field]: value
        };
      }
      return test;
    }));
  };

  const removeTest = (testId: string) => {
    setSelectedTests(prev => prev.filter(test => test.id !== testId));
  };

  const handleInputChange = (field: string, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl max-w-6xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Create New Quotation</h2>
              <p className="text-gray-600 mt-1">Generate a professional quotation with complete details</p>
              <p className="text-blue-600 font-medium mt-1">Department: {formData.department}</p>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 p-2"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Customer Selection */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center">
                <User className="h-5 w-5 mr-2 text-black" />
                Customer Information
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Select Customer <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.customerContactId}
                    onChange={(e) => handleCustomerChange(e.target.value)}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-black focus:border-transparent ${
                      errors.customerContactId ? 'border-red-500' : 'border-gray-200'
                    }`}
                  >
                    <option value="">Choose a customer...</option>
                    {contacts.map(contact => (
                      <option key={contact.id} value={contact.id}>
                        {contact.customerName} - {contact.companyName}
                      </option>
                    ))}
                  </select>
                  {errors.customerContactId && (
                    <div className="flex items-center mt-1 text-red-600 text-sm">
                      <AlertCircle className="h-4 w-4 mr-1" />
                      {errors.customerContactId}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Quote Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => handleInputChange('title', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-black focus:border-transparent ${
                      errors.title ? 'border-red-500' : 'border-gray-200'
                    }`}
                    placeholder="Enter quote title"
                  />
                  {errors.title && (
                    <div className="flex items-center mt-1 text-red-600 text-sm">
                      <AlertCircle className="h-4 w-4 mr-1" />
                      {errors.title}
                    </div>
                  )}
                </div>
              </div>

              {/* Customer Details Form */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Customer Name & Address <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    value={formData.customerAddress}
                    onChange={(e) => handleInputChange('customerAddress', e.target.value)}
                    rows={3}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-black focus:border-transparent ${
                      errors.customerAddress ? 'border-red-500' : 'border-gray-200'
                    }`}
                    placeholder="Enter complete customer address"
                  />
                  {errors.customerAddress && (
                    <div className="flex items-center mt-1 text-red-600 text-sm">
                      <AlertCircle className="h-4 w-4 mr-1" />
                      {errors.customerAddress}
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Kind Attention
                    </label>
                    <input
                      type="text"
                      value={formData.kindAttention}
                      onChange={(e) => handleInputChange('kindAttention', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                      placeholder="Contact person name"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Email ID <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="email"
                      value={formData.emailId}
                      onChange={(e) => handleInputChange('emailId', e.target.value)}
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-black focus:border-transparent ${
                        errors.emailId ? 'border-red-500' : 'border-gray-200'
                      }`}
                      placeholder="customer@company.com"
                    />
                    {errors.emailId && (
                      <div className="flex items-center mt-1 text-red-600 text-sm">
                        <AlertCircle className="h-4 w-4 mr-1" />
                        {errors.emailId}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              
              {errors.department && (
                <div className="bg-red-50 p-3 rounded-lg mb-4">
                  <div className="flex items-center text-red-700">
                    <AlertCircle className="h-5 w-5 mr-2" />
                    {errors.department}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Phone <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    value={formData.phoneNumber}
                    onChange={(e) => handleInputChange('phoneNumber', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-black focus:border-transparent ${
                      errors.phoneNumber ? 'border-red-500' : 'border-gray-200'
                    }`}
                    placeholder="+91 11 1234 5678"
                  />
                  {errors.phoneNumber && (
                    <div className="flex items-center mt-1 text-red-600 text-sm">
                      <AlertCircle className="h-4 w-4 mr-1" />
                      {errors.phoneNumber}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Mobile
                  </label>
                  <input
                    type="tel"
                    value={formData.mobileNumber}
                    onChange={(e) => handleInputChange('mobileNumber', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                    placeholder="+91 98765 43210"
                  />
                </div>
              </div>
            </div>

            {/* Quote Details */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center">
                <FileText className="h-5 w-5 mr-2 text-black" />
                Quote Details
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Priority Level
                  </label>
                  <select
                    value={formData.priority}
                    onChange={(e) => handleInputChange('priority', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tax Type
                  </label>
                  <select
                    value={formData.taxType}
                    onChange={(e) => handleInputChange('taxType', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                  >
                    <option value="CGST_SGST">CGST + SGST (9% + 9%)</option>
                    <option value="IGST">IGST (18%)</option>
                    <option value="LUT">LUT (0%)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Test Selection */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900">Test Details</h3>
                <button
                  type="button"
                  onClick={() => setShowTestSelector(!showTestSelector)}
                  className="bg-black hover:bg-gray-800 text-white font-medium py-2 px-4 rounded-lg flex items-center transition-colors duration-200"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Test
                </button>
              </div>

              {errors.tests && (
                <div className="flex items-center text-red-600 text-sm">
                  <AlertCircle className="h-4 w-4 mr-1" />
                  {errors.tests}
                </div>
              )}

              {/* Test Selector */}
              {showTestSelector && (
                <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                  {/* Type a test that is not in the list */}
                  <div className="mb-4">
                    {!typing ? (
                      <button type="button" onClick={() => setTyping(true)}
                        className="w-full py-2 px-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-800 font-medium hover:border-gray-500 hover:bg-white">
                        + Type a new test (not in the list)
                      </button>
                    ) : (
                      <div className="p-4 bg-white border border-gray-300 rounded-lg space-y-3">
                        <div className="font-medium text-gray-900">New test</div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="md:col-span-2">
                            <label className="block text-sm text-gray-700 mb-1">Test / parameter name *</label>
                            <input className="w-full px-3 py-2 border border-gray-300 rounded-lg" value={custom.name} onChange={e => setCustom({ ...custom, name: e.target.value })} placeholder="e.g. Protein" />
                          </div>
                          <div>
                            <label className="block text-sm text-gray-700 mb-1">Price per sample (₹) *</label>
                            <input className="w-full px-3 py-2 border border-gray-300 rounded-lg" inputMode="decimal" value={custom.unitPrice} onChange={e => setCustom({ ...custom, unitPrice: e.target.value })} placeholder="e.g. 7500" />
                          </div>
                          <div>
                            <label className="block text-sm text-gray-700 mb-1">Department</label>
                            <select className="w-full px-3 py-2 border border-gray-300 rounded-lg" value={custom.department || state.selectedDepartment || departments[0] || ''} onChange={e => setCustom({ ...custom, department: e.target.value })}>
                              {departments.map(d => <option key={d} value={d}>{d}</option>)}
                            </select>
                          </div>
                          <div>
                            <label className="block text-sm text-gray-700 mb-1">Product / material</label>
                            <input className="w-full px-3 py-2 border border-gray-300 rounded-lg" value={custom.subcategory} onChange={e => setCustom({ ...custom, subcategory: e.target.value })} placeholder="e.g. Bakery products" />
                          </div>
                          <div>
                            <label className="block text-sm text-gray-700 mb-1">Test method / standard</label>
                            <input className="w-full px-3 py-2 border border-gray-300 rounded-lg" value={custom.methodology} onChange={e => setCustom({ ...custom, methodology: e.target.value })} placeholder="e.g. Kjeldahl" />
                          </div>
                          <div>
                            <label className="block text-sm text-gray-700 mb-1">TAT (turnaround time)</label>
                            <input className="w-full px-3 py-2 border border-gray-300 rounded-lg" maxLength={100} value={custom.tat} onChange={e => setCustom({ ...custom, tat: e.target.value })} placeholder="e.g. 5-7 working days" />
                          </div>
                          <div>
                            <label className="block text-sm text-gray-700 mb-1">Sample quantity needed</label>
                            <input className="w-full px-3 py-2 border border-gray-300 rounded-lg" value={custom.sampleRequirements} onChange={e => setCustom({ ...custom, sampleRequirements: e.target.value })} placeholder="e.g. 500 g" />
                          </div>
                        </div>
                        {apiEnabled && canSaveToCatalogue && (
                          <label className="flex items-center text-sm text-gray-800">
                            <input type="checkbox" className="mr-2" checked={custom.save} onChange={e => setCustom({ ...custom, save: e.target.checked })} />
                            Also save it in my Test Catalogue, so I can pick it next time
                          </label>
                        )}
                        {customError && <div className="flex items-center text-sm text-red-600"><AlertCircle className="h-4 w-4 mr-1" />{customError}</div>}
                        <div className="flex gap-2">
                          <button type="button" disabled={customBusy} onClick={addCustomTest} className="px-4 py-2 bg-black text-white rounded-lg disabled:opacity-50">
                            {customBusy ? 'Saving…' : 'Add to this quote'}
                          </button>
                          <button type="button" onClick={() => { setTyping(false); setCustomError(null); }} className="px-4 py-2 border border-gray-300 rounded-lg">Cancel</button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mb-4">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                      <input
                        type="text"
                        value={testSearchTerm}
                        onChange={(e) => setTestSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                        placeholder="Search tests..."
                      />
                    </div>
                  </div>
                  
                  <div className="max-h-60 overflow-y-auto space-y-2">
                    {catalogue.length === 0 && (
                      <div className="p-4 text-sm text-gray-600 bg-white rounded-lg border border-gray-200">
                        Your Test Catalogue is empty. Use <b>+ Type a new test</b> above to add one now. To load many at once, close this form and use <b>Test Catalogue → Import from spreadsheet</b>.
                      </div>
                    )}
                    {catalogue.length > 0 && filteredTests.length === 0 && (
                      <div className="p-4 text-sm text-gray-600">No test matches "{testSearchTerm}".</div>
                    )}
                    {filteredTests.map(test => (
                      <div
                        key={test.id}
                        className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-200 hover:border-gray-300 cursor-pointer"
                        onClick={() => addTest(test)}
                      >
                        <div>
                          <div className="font-medium text-gray-900">{test.name}</div>
                          <div className="text-sm text-gray-600">{[test.category, test.subcategory, test.methodology].filter(Boolean).join(' • ')}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-gray-900">₹{test.unitPrice.toLocaleString()}</div>
                          <div className="text-sm text-gray-600">per test</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Selected Tests Table */}
              {selectedTests.length > 0 && (
                <div className="overflow-x-auto border border-gray-200 rounded-lg">
                  <table className="w-full">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="text-left py-3 px-3 font-medium text-gray-900">S.No</th>
                        <th className="text-left py-3 px-3 font-medium text-gray-900">Product / Material</th>
                        <th className="text-left py-3 px-3 font-medium text-gray-900">Parameter</th>
                        <th className="text-left py-3 px-3 font-medium text-gray-900">Method</th>
                        <th className="text-left py-3 px-3 font-medium text-gray-900">Qty</th>
                        <th className="text-right py-3 px-3 font-medium text-gray-900">Price per sample (₹)</th>
                        <th className="text-left py-3 px-3 font-medium text-gray-900">Discount % <span className="font-normal text-gray-500">(not shown on the quote)</span></th>
                        <th className="text-left py-3 px-3 font-medium text-gray-900">Volume based package discounted price (₹) <span className="font-normal text-gray-500">(type it here or use the %)</span></th>
                        <th className="text-right py-3 px-3 font-medium text-gray-900">Amount (₹)</th>
                        <th className="text-center py-3 px-3 font-medium text-gray-900">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedTests.map((test, index) => (
                        <tr key={test.id} className="border-t border-gray-200">
                          <td className="py-3 px-3">{index + 1}</td>
                          <td className="py-3 px-3">
                            <input
                              type="text"
                              value={test.productMaterial}
                              onChange={(e) => updateTestField(test.id, 'productMaterial', e.target.value)}
                              className="w-full px-2 py-1 border border-gray-200 rounded focus:ring-1 focus:ring-black text-sm"
                            />
                          </td>
                          <td className="py-3 px-3">
                            <input
                              type="text"
                              value={test.testName}
                              onChange={(e) => updateTestField(test.id, 'testName', e.target.value)}
                              className="w-full px-2 py-1 border border-gray-200 rounded focus:ring-1 focus:ring-black text-sm"
                            />
                          </td>
                          <td className="py-3 px-3">
                            <input
                              type="text"
                              value={test.testMethod}
                              onChange={(e) => updateTestField(test.id, 'testMethod', e.target.value)}
                              className="w-full px-2 py-1 border border-gray-200 rounded focus:ring-1 focus:ring-black text-sm"
                            />
                          </td>
                          <td className="py-3 px-3">
                            <input
                              type="number"
                              min={1}
                              step={1}
                              value={test.quantity}
                              onChange={(e) => updateTestQuantity(test.id, Math.floor(Number(e.target.value)) || 1)}
                              className="w-24 px-2 py-1 border border-gray-200 rounded focus:ring-1 focus:ring-black text-sm"
                            />
                          </td>
                          <td className="py-3 px-3 text-right font-medium">₹{test.unitPrice.toLocaleString('en-IN')}</td>
                          <td className="py-3 px-3">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step="0.01"
                              placeholder="0"
                              value={test.discountPercent == null ? '' : String(round2(test.discountPercent))}
                              onChange={(e) => setSelectedTests(prev => prev.map(t => (t.id === test.id ? { ...t, discountPercent: e.target.value === '' ? null : Number(e.target.value) } : t)))}
                              className="w-24 px-2 py-1 border border-gray-200 rounded focus:ring-1 focus:ring-black text-sm"
                            />
                          </td>
                          <td className="py-3 px-3">
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={priceDrafts[test.id] ?? String(discountedPriceOf(test))}
                              onBlur={() => setPriceDrafts(prev => { const { [test.id]: _gone, ...rest } = prev; return rest; })}
                              onChange={(e) => {
                                // typing the discounted price sets the percentage that gives exactly that price
                                setPriceDrafts(prev => ({ ...prev, [test.id]: e.target.value }));
                                if (e.target.value.trim() === '') return;
                                const typed = Number(e.target.value);
                                if (!Number.isFinite(typed) || test.unitPrice <= 0) return;
                                const pct = Math.min(100, Math.max(0, (1 - typed / test.unitPrice) * 100));
                                setSelectedTests(prev => prev.map(t => (t.id === test.id ? { ...t, discountPercent: pct } : t)));
                              }}
                              className="w-32 px-2 py-1 border border-gray-200 rounded focus:ring-1 focus:ring-black text-sm text-right"
                            />
                          </td>
                          <td className="py-3 px-3 text-right font-bold">₹{lineTotalOf(test).toLocaleString('en-IN')}</td>
                          <td className="py-3 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => removeTest(test.id)}
                              className="text-red-600 hover:text-red-800 p-1"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Turnaround, printed on the quote exactly as typed */}
              {selectedTests.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    TAT (turnaround time) shown on the quote
                  </label>
                  <input
                    type="text"
                    value={formData.tat}
                    maxLength={500}
                    onChange={(e) => { setTatTouched(true); handleInputChange('tat', e.target.value); }}
                    placeholder="e.g. 5-7 working days"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                  />
                  <p className="text-xs text-gray-500 mt-1">Whatever you type here is printed exactly as written. It starts from the tests you chose.</p>
                </div>
              )}

              {/* Notes printed after the TAT */}
              {selectedTests.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Notes printed after the TAT
                  </label>
                  <textarea
                    rows={7}
                    maxLength={4000}
                    value={formData.notesAfterTat}
                    onChange={(e) => handleInputChange('notesAfterTat', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                  />
                  <p className="text-xs text-gray-500 mt-1">Printed exactly as written. It starts from your standard notes, which you can change under Company &amp; Bank. Leave it empty to print none.</p>
                </div>
              )}
            </div>

            {/* Pricing Summary */}
            {selectedTests.length > 0 && (
              <div className="space-y-6">
                <div className="bg-gray-100 rounded-lg p-4">
                  <div className="flex items-center mb-3">
                    <Calculator className="h-5 w-5 text-black mr-2" />
                    <h4 className="font-semibold text-black">Price Calculation</h4>
                  </div>
                  
                  <div className="space-y-4">
                    <div className="flex justify-between">
                      <span className="text-gray-700">Sub Total:</span>
                      <span className="font-medium">₹{totals.subtotal.toLocaleString()}</span>
                    </div>
                    
                    <div className="border-t pt-4">
                      <div className="mb-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Additional Charges:
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={formData.additionalCharges}
                          onChange={(e) => handleInputChange('additionalCharges', parseFloat(e.target.value) || 0)}
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                          placeholder="0.00"
                        />
                      </div>
                      
                      <div className="flex justify-between">
                        <span className="text-gray-700">Total:</span>
                        <span className="font-medium">₹{totals.totalAfterCharges.toLocaleString()}</span>
                      </div>
                    </div>
                    
                    <div className="border-t pt-4 space-y-2">
                      {formData.taxType === 'CGST_SGST' ? (
                        <>
                          <div className="flex justify-between">
                            <span className="text-gray-700">CGST (9%):</span>
                            <span className="font-medium">₹{totals.cgstAmount.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-700">SGST (9%):</span>
                            <span className="font-medium">₹{totals.sgstAmount.toLocaleString()}</span>
                          </div>
                        </>
                      ) : formData.taxType === 'IGST' ? (
                        <div className="flex justify-between">
                          <span className="text-gray-700">IGST (18%):</span>
                          <span className="font-medium">₹{totals.igstAmount.toLocaleString()}</span>
                          </div>
                      ) : (
                        <div className="flex justify-between">
                          <span className="text-gray-700">LUT (0%):</span>
                          <span className="font-medium">₹{totals.lutAmount.toLocaleString()}</span>
                        </div>
                      )}
                    </div>
                    
                    <div className="border-t pt-4 space-y-2">
                      <div className="flex justify-between">
                        <span className="text-gray-700">Total Amount:</span>
                        <span className="font-medium">₹{(totals.totalAfterCharges + totals.totalTaxAmount).toLocaleString()}</span>
                      </div>
                      
                      <div className="flex justify-between">
                        <span className="text-gray-700">Round Off:</span>
                        <span className="font-medium">₹{totals.roundOff.toFixed(2)}</span>
                      </div>
                      
                      <div className="flex justify-between text-lg font-bold border-t pt-2">
                        <span className="text-black">Final Amount:</span>
                        <span className="text-black">₹{totals.finalAmount.toLocaleString()}</span>
                      </div>
                      
                      <div className="text-sm text-gray-600 italic mt-2">
                        Amount in Words: {totals.amountInWords}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Notes */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Notes
              </label>
              <textarea
                value={formData.notes}
                onChange={(e) => handleInputChange('notes', e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                placeholder="Enter any additional notes or terms for this quote..."
              />
            </div>

            {/* Form Actions */}
            <div className="flex space-x-3 pt-6 border-t">
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 bg-black hover:bg-gray-800 disabled:bg-gray-600 text-white font-medium py-3 px-4 rounded-lg transition-colors duration-200 flex items-center justify-center"
              >
                {isSubmitting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Creating...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    Create Quotation
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-6 py-3 border border-gray-200 rounded-lg font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors duration-200"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default NewQuoteForm;