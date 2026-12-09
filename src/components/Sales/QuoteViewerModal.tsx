import React, { useEffect, useState } from 'react';
import { X, Download, Printer, Copy } from 'lucide-react';
import { Quote } from '../../types';
import { downloadQuotePDF, loadCompanyProfile, DEFAULT_PROFILE, CompanyProfile, termRows, bankRows, companyRows } from '../../utils/pdfGenerator';
import { SHIVA_LOGO } from '../../assets/shivaLogo';

interface QuoteViewerModalProps {
  quote: Quote;
  onClose: () => void;
}

type ViewTest = Quote['tests'][number] & { discountedPrice?: number };

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');

/** On-screen version of the quotation. It uses the same terms, bank and company details as the PDF, so the two always agree. */
const QuoteViewerModal: React.FC<QuoteViewerModalProps> = ({ quote, onClose }) => {
  const [profile, setProfile] = useState<CompanyProfile>(DEFAULT_PROFILE);
  useEffect(() => { loadCompanyProfile().then(setProfile); }, []);

  const handleDownload = () => {
    downloadQuotePDF(quote).catch(() => alert('Could not create the PDF. Please try again.'));
  };

  const handlePrint = () => {
    window.print();
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(`Quotation ${quote.id}: ${quote.title} - ₹${quote.finalAmount.toLocaleString()}`);
    alert('Quotation details copied to clipboard!');
  };

  const money = (n: number) => (n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const tests = quote.tests as ViewTest[];
  const extra = quote.totalAmount - quote.subtotal;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl max-w-5xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">QUOTATION ({quote.id})</h2>
              <p className="text-gray-600">This is how the quotation will print</p>
            </div>
            <div className="flex items-center space-x-2">
              <button onClick={handleDownload} className="p-2 text-gray-600 hover:text-black hover:bg-gray-100 rounded-lg transition-colors" title="Download PDF">
                <Download className="h-4 w-4" />
              </button>
              <button onClick={handlePrint} className="p-2 text-gray-600 hover:text-black hover:bg-gray-100 rounded-lg transition-colors" title="Print Quotation">
                <Printer className="h-4 w-4" />
              </button>
              <button onClick={handleCopy} className="p-2 text-gray-600 hover:text-black hover:bg-gray-100 rounded-lg transition-colors" title="Copy Details">
                <Copy className="h-4 w-4" />
              </button>
              <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Quotation Format */}
          <div className="border-2 border-black bg-white">
            {/* Letterhead */}
            <div className="border-b-2 border-black p-4 flex items-center">
              <img src={SHIVA_LOGO} alt="Shiva" className="h-12 mr-4" />
              <div className="flex-1 text-center text-sm">
                <div className="text-lg font-bold">{profile.name}</div>
                <div>{profile.addressLine1}</div>
                <div>{[profile.addressLine2, profile.phone ? `Phone: ${profile.phone}` : ''].filter(Boolean).join('. ')}</div>
                <div>{[profile.email ? `E-mail: ${profile.email}` : '', profile.website ? `Web: ${profile.website}` : ''].filter(Boolean).join('; ')}</div>
              </div>
            </div>

            <div className="border-b border-black p-4 flex justify-between">
              <div><span className="font-medium">Our Reference Number:</span> {quote.id}</div>
              <div><span className="font-medium">Date:</span> {fmtDate(quote.createdAt)}</div>
            </div>
            <div className="border-b border-black p-3 text-center">
              <h1 className="text-xl font-bold">QUOTATION</h1>
            </div>

            {/* Sub and customer */}
            <div className="border-b border-black p-4 space-y-1">
              <div><span className="font-medium">Sub:</span> {quote.title}</div>
              <div><span className="font-medium">Customer:</span> {[quote.companyName || quote.customerName, ...(quote.customerAddress || '').split('\n')].filter(Boolean).join(', ')}</div>
            </div>
            <div className="border-b border-black p-4 grid grid-cols-3 gap-2 text-sm">
              <div><div className="font-medium">Kind Attention</div><div className="border border-black p-2">{quote.kindAttention || '-'}</div></div>
              <div><div className="font-medium">Email Id</div><div className="border border-black p-2 break-all">{quote.emailId || '-'}</div></div>
              <div><div className="font-medium">Phone / Mobile</div><div className="border border-black p-2">{quote.mobileNumber || quote.phoneNumber || '-'}</div></div>
            </div>

            <div className="border-b border-black p-4">
              <p>Dear Sir/ Madam,</p>
              <p>We thank you for the enquiry and wish to quote our charges below:</p>
            </div>

            {/* Tests: the discount percentage is deliberately not shown */}
            <div className="border-b border-black overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-black">
                    <th className="border-r border-black p-2 text-left font-medium">S.No</th>
                    <th className="border-r border-black p-2 text-left font-medium">Product / Material</th>
                    <th className="border-r border-black p-2 text-left font-medium">Parameter</th>
                    <th className="border-r border-black p-2 text-left font-medium">Method</th>
                    <th className="border-r border-black p-2 text-right font-medium">Qty</th>
                    <th className="border-r border-black p-2 text-right font-medium">Price per sample (INR)</th>
                    <th className="border-r border-black p-2 text-right font-medium">Volume based package discounted price (INR)</th>
                    <th className="p-2 text-right font-medium">Amount (INR)</th>
                  </tr>
                </thead>
                <tbody>
                  {tests.map((test, index) => (
                    <tr key={test.id} className="border-b border-black">
                      <td className="border-r border-black p-2">{index + 1}</td>
                      <td className="border-r border-black p-2">{test.productMaterial}</td>
                      <td className="border-r border-black p-2">{test.testName}</td>
                      <td className="border-r border-black p-2">{test.testMethod}</td>
                      <td className="border-r border-black p-2 text-right">{test.quantity}</td>
                      <td className="border-r border-black p-2 text-right">{money(test.unitPrice)}</td>
                      <td className="border-r border-black p-2 text-right">{money(test.discountedPrice ?? test.unitPrice)}</td>
                      <td className="p-2 text-right">{money(test.totalPrice)}</td>
                    </tr>
                  ))}
                  <tr className="bg-gray-100 font-bold">
                    <td colSpan={5} className="border-r border-black p-2 text-right">Sub Total, INR per Sample</td>
                    <td className="border-r border-black p-2 text-right">{money(tests.reduce((sum, t) => sum + (t.unitPrice || 0), 0))}</td>
                    <td className="border-r border-black p-2 text-right">{money(tests.reduce((sum, t) => sum + (t.discountedPrice ?? t.unitPrice ?? 0), 0))}</td>
                    <td className="p-2"></td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="p-4">
              <div className="flex justify-end">
                <div className="w-80">
                  <div className="grid grid-cols-2 gap-2 text-right">
                    <div className="font-medium">Sub Total</div>
                    <div>{money(quote.subtotal)}</div>
                    {extra > 0 && (<><div className="font-medium">Additional Charges</div><div>{money(extra)}</div></>)}
                    <div className="font-medium border-t border-black pt-1">Total</div>
                    <div className="border-t border-black pt-1">{money(quote.totalAmount)}</div>
                    {quote.taxType === 'CGST_SGST' && (
                      <>
                        <div className="font-medium">CGST ({quote.cgstRate}%)</div><div>{money(quote.cgstAmount)}</div>
                        <div className="font-medium">SGST ({quote.sgstRate}%)</div><div>{money(quote.sgstAmount)}</div>
                      </>
                    )}
                    {quote.taxType === 'IGST' && (<><div className="font-medium">IGST ({quote.igstRate}%)</div><div>{money(quote.igstAmount)}</div></>)}
                    <div className="font-medium">Total Amount</div>
                    <div>{money(quote.totalAmount + quote.totalTaxAmount)}</div>
                    {quote.roundOff ? (<><div className="font-medium">Round Off</div><div>{quote.roundOff.toFixed(2)}</div></>) : null}
                    <div className="font-bold text-lg border-t border-black pt-1">Final Amount</div>
                    <div className="font-bold text-lg border-t border-black pt-1">{money(quote.finalAmount)}</div>
                  </div>
                  <div className="mt-4 text-sm text-gray-700 border-t border-black pt-2">
                    <div className="font-medium mb-1">In Words:</div>
                    <div className="italic">{quote.amountInWords}</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Terms, bank and company details: the same rows the PDF prints */}
            <div className="border-t-2 border-black p-4">
              <h3 className="font-bold mb-2">Terms and Conditions</h3>
              <table className="w-full text-sm border border-black">
                <tbody>
                  {termRows(quote).map(([k, v]) => (
                    <tr key={k} className="border-b border-black last:border-b-0">
                      <td className="border-r border-black p-2 font-medium w-32 align-top">{k}</td>
                      <td className="p-2 whitespace-pre-line">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-black p-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <h3 className="font-bold mb-2">Bank Details</h3>
                <table className="w-full border border-black">
                  <tbody>
                    {bankRows(profile).map(([k, v]) => (
                      <tr key={k} className="border-b border-black last:border-b-0">
                        <td className="border-r border-black p-2 font-medium w-40">{k}</td>
                        <td className="p-2">{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div>
                <h3 className="font-bold mb-2">Company Details</h3>
                <table className="w-full border border-black">
                  <tbody>
                    {companyRows(profile).map(([k, v]) => (
                      <tr key={k} className="border-b border-black last:border-b-0">
                        <td className="border-r border-black p-2 font-medium w-48">{k}</td>
                        <td className="p-2">{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Internal information (not printed) */}
          <div className="mt-6 p-4 bg-gray-50 rounded-lg">
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <div className="font-medium text-gray-700">Created:</div>
                <div>{new Date(quote.createdAt).toLocaleDateString()}</div>
              </div>
              <div>
                <div className="font-medium text-gray-700">Status:</div>
                <div className="capitalize">{quote.status}</div>
              </div>
              <div>
                <div className="font-medium text-gray-700">Priority:</div>
                <div className="capitalize">{quote.priority}</div>
              </div>
            </div>
            {quote.notes && (
              <div className="mt-4">
                <div className="font-medium text-gray-700 mb-1">Notes:</div>
                <div>{quote.notes}</div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex space-x-3 mt-6 pt-6 border-t">
            <button
              onClick={handleDownload}
              className="flex-1 bg-black hover:bg-gray-800 text-white font-medium py-3 px-4 rounded-lg transition-colors duration-200 flex items-center justify-center"
            >
              <Download className="h-4 w-4 mr-2" />
              Download PDF
            </button>
            <button
              onClick={onClose}
              className="px-6 py-3 border border-gray-200 rounded-lg font-medium text-gray-700 hover:bg-gray-50 transition-colors duration-200"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default QuoteViewerModal;
