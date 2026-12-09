import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Quote } from '../types';
import { SHIVA_LOGO, SHIVA_LOGO_RATIO } from '../assets/shivaLogo';
import { api, apiEnabled } from '../services/api';

// The built-in PDF fonts have no rupee glyph, so amounts are printed as plain numbers under an "INR" heading.
const inr = (n: number) => (n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

/** Company and bank details printed on every quotation. They are edited on the "Company & Bank Details" screen. */
export interface CompanyProfile {
  name: string; addressLine1: string; addressLine2: string; phone: string; email: string; website: string;
  msme: string; gst: string; pan: string; hsn: string; state: string;
  /** Standard notes printed after the TAT; each new quote starts from them. */
  quoteNotes: string;
  bankAccountName: string; bankName: string; bankBranch: string; bankAccountNumber: string;
  bankAccountType: string; bankIfsc: string; bankSwift: string;
}

/** Used when there is no server (the public demo) or it cannot be reached. Matches the server's starting values. */
export const DEFAULT_PROFILE: CompanyProfile = {
  name: 'Shiva Analyticals (India) Private Limited',
  addressLine1: 'Plot No.24D (P) & 34D, KIADB Industrial Area,',
  addressLine2: 'Hoskote, Bangalore-562114, INDIA',
  phone: '+91-80-28015333',
  email: 'seetepalli.rao@shivaanalyticals.com',
  website: 'www.shivaanalyticals.com',
  msme: 'UDYAM-KR-02-0000566',
  gst: '29AACCS8434K1ZV',
  pan: 'AACCS8434K',
  hsn: '998346',
  state: 'Karnataka (KA)',
  quoteNotes: [
    'Sample Preparation Charges are not applicable where the Customer submits pulp samples of 300g having a particle size of less than 75 \u00b5m. In the case of rock and rock chip samples, the Customer shall provide a sample quantity ranging from 1.0 kg to 2.0 kg, as may be required by the Laboratory, depending upon the particle size, homogeneity, and representativeness of the material.',
    'GST: 18% applicable on Invoice Value as per Govt. Rules, Sample Quantity: 300g in the case of pulp samples of <75 microns.',
    'Please pack the samples suitably to ensure the integrity of the samples is maintained, avoiding intermixing of the samples due to mishandling during the transportation. May pack the samples in thick polythene covers sealed and further packed in thick cloth covers with indelible identification.'
  ].join('\n\n'),
  bankAccountName: 'Shiva Analyticals (India) Private Limited',
  bankName: 'Kotak Mahindra Bank Ltd.',
  bankBranch: '',
  bankAccountNumber: '204044006280',
  bankAccountType: '',
  bankIfsc: 'KKBK0000422',
  bankSwift: ''
};

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');

type PdfTest = Quote['tests'][number] & { discountedPrice?: number; tat?: string; sampleRequirements?: string };

/** Distinct, non-empty values in the order they first appear. */
const distinct = (values: (string | undefined)[]) => [...new Set(values.map(v => (v ?? '').trim()).filter(Boolean))];

/**
 * Sample quantity and turnaround for the terms table. Both are printed exactly as typed: the turnaround
 * on the quote if there is one, otherwise what the tests on it say. Nothing is invented when they are blank.
 */
const termsFromQuote = (quote: Quote) => {
  const tests = quote.tests as PdfTest[];
  if (!apiEnabled) return { sample: '500 gm', tat: 'Within 8 working days' };   // the public demo keeps its fixed wording
  const quoteTat = ((quote as Quote & { tat?: string }).tat ?? '').trim();
  return {
    sample: distinct(tests.map(t => t.sampleRequirements)).join('; '),
    tat: quoteTat || distinct(tests.map(t => t.tat)).join('; ')
  };
};

/** The Terms and Conditions rows, in order. No validity and no payment method; blank items are left out. */
export const termRows = (quote: Quote): string[][] => {
  const terms = termsFromQuote(quote);
  const rows: string[][] = [];
  if (terms.sample) rows.push(['Note', `Sample quantity: ${terms.sample}`]);
  if (terms.tat) rows.push(['TAT', terms.tat]);
  // The notes that follow the turnaround, exactly as typed
  const notes = ((quote as Quote & { notesAfterTat?: string }).notesAfterTat ?? '').trim();
  if (notes) rows.push(['Notes', notes]);
  rows.push(['Liability', 'Total liability of our lab is limited to the invoiced amount']);
  rows.push(['Payment', '100% advance or against Proforma Invoice before the testing is completed.']);
  return rows;
};

/** Every bank detail that has been filled in. */
export const bankRows = (profile: CompanyProfile): string[][] =>
  [
    ['Account name', profile.bankAccountName], ['Bank', profile.bankName], ['Branch', profile.bankBranch],
    ['Account number', profile.bankAccountNumber], ['Account type', profile.bankAccountType],
    ['IFSC code', profile.bankIfsc], ['SWIFT / BIC code', profile.bankSwift]
  ].filter(r => (r[1] ?? '').trim() !== '');

export const companyRows = (profile: CompanyProfile): string[][] =>
  [
    ['MSME registration number', profile.msme], ['GST ID', profile.gst], ['PAN Number', profile.pan],
    ['HSN / SAC Code', profile.hsn], ['State Name', profile.state]
  ].filter(r => (r[1] ?? '').trim() !== '');

export const generateQuotePDF = (quote: Quote, profile: CompanyProfile = DEFAULT_PROFILE): string => {
  const doc = new jsPDF();
  const W = doc.internal.pageSize.getWidth();
  const L = 14;
  const R = W - 14;

  const header = () => {
    const logoW = 38;
    doc.addImage(SHIVA_LOGO, 'PNG', L, 9, logoW, logoW / SHIVA_LOGO_RATIO);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(profile.name, W / 2, 16, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(profile.addressLine1, W / 2, 21, { align: 'center' });
    doc.text([profile.addressLine2, profile.phone ? `Phone: ${profile.phone}` : ''].filter(Boolean).join('. '), W / 2, 25.5, { align: 'center' });
    doc.text([profile.email ? `E-mail: ${profile.email}` : '', profile.website ? `Web: ${profile.website}` : ''].filter(Boolean).join('; '), W / 2, 30, { align: 'center' });
    doc.setDrawColor(120);
    doc.line(L, 33, R, 33);
  };

  header();
  // Tables that run onto another page continue below the letterhead
  const headed = new Set<number>([1]);   // pages that already have the letterhead (several tables can end up on one page)
  const nextPage = () => {
    const page = doc.getCurrentPageInfo().pageNumber;
    if (!headed.has(page)) { headed.add(page); header(); }
  };
  const topMargin = { top: 40, left: L, right: 14 };

  // Reference line
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(`Our Reference Number: ${quote.id}`, L, 40);
  doc.text(`Date: ${fmtDate(quote.createdAt)}`, R, 40, { align: 'right' });

  doc.setFontSize(13);
  doc.text('QUOTATION', W / 2, 49, { align: 'center' });

  // Subject and customer
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Sub:', L, 57);
  doc.setFont('helvetica', 'normal');
  doc.text(doc.splitTextToSize(quote.title || '-', R - L - 20), L + 20, 57);

  doc.setFont('helvetica', 'bold');
  doc.text('Customer:', L, 64);
  doc.setFont('helvetica', 'normal');
  const customerLines = [quote.companyName || quote.customerName, ...(quote.customerAddress || '').split('\n')].filter(Boolean);
  const wrappedCustomer = doc.splitTextToSize(customerLines.join(', '), R - L - 20);
  doc.text(wrappedCustomer, L + 20, 64);

  const attnY = 64 + wrappedCustomer.length * 4.6 + 3;
  autoTable(doc, {
    startY: attnY,
    margin: topMargin, didDrawPage: nextPage,
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 1.8, lineColor: [0, 0, 0], lineWidth: 0.2, textColor: [0, 0, 0] },
    body: [[
      { content: 'Kind Attention', styles: { fontStyle: 'bold' } }, quote.kindAttention || '-',
      { content: 'Email Id', styles: { fontStyle: 'bold' } }, quote.emailId || '-',
      { content: 'Phone / Mobile', styles: { fontStyle: 'bold' } }, quote.mobileNumber || quote.phoneNumber || '-'
    ]]
  });

  let y = (doc as any).lastAutoTable.finalY + 7;
  doc.setFontSize(10);
  doc.text('Dear Sir/ Madam,', L, y);
  doc.text('We thank you for the enquiry and wish to quote our charges below:', L, y + 5);

  // Tests table. Discounts are worked out while making the quote and never shown here:
  // the price column is simply what the customer pays per sample.
  autoTable(doc, {
    startY: y + 9,
    margin: topMargin, didDrawPage: nextPage,
    theme: 'grid',
    head: [['S.No', 'Product / Material', 'Parameter', 'Method', 'Qty', 'Price per sample (INR)', 'Total Amount in INR']],
    body: (quote.tests as PdfTest[]).map((t, i) => [
      String(i + 1), t.productMaterial, t.testName, t.testMethod, String(t.quantity), inr(t.discountedPrice ?? t.unitPrice), inr(t.totalPrice)
    ]),
    headStyles: { fillColor: [255, 255, 255], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'center', fontSize: 7.5 },
    styles: { fontSize: 8, cellPadding: 1.8, lineColor: [0, 0, 0], lineWidth: 0.2, textColor: [0, 0, 0] },
    columnStyles: {
      0: { cellWidth: 10 }, 1: { cellWidth: 32 }, 2: { cellWidth: 36 }, 3: { cellWidth: 32 },
      4: { cellWidth: 12, halign: 'center' }, 5: { cellWidth: 30, halign: 'right' }, 6: { cellWidth: 30, halign: 'right' }
    }
  });

  // Totals
  const summary: [string, string, boolean?][] = [['Sub Total', inr(quote.subtotal)]];
  const extra = quote.totalAmount - quote.subtotal;
  if (extra > 0) summary.push(['Additional Charges', inr(extra)]);
  summary.push(['Total', inr(quote.totalAmount)]);
  if (quote.taxType === 'CGST_SGST') {
    summary.push([`CGST (${quote.cgstRate}%)`, inr(quote.cgstAmount)], [`SGST (${quote.sgstRate}%)`, inr(quote.sgstAmount)]);
  } else if (quote.taxType === 'IGST') {
    summary.push([`IGST (${quote.igstRate}%)`, inr(quote.igstAmount)]);
  }
  summary.push(['Total Amount', inr(quote.totalAmount + quote.totalTaxAmount)]);
  if (quote.roundOff) summary.push(['Round Off', quote.roundOff.toFixed(2)]);
  summary.push(['Final Amount', inr(quote.finalAmount), true]);

  autoTable(doc, {
    startY: (doc as any).lastAutoTable.finalY + 4,
    theme: 'grid',
    margin: topMargin, didDrawPage: nextPage,
    styles: { fontSize: 9, cellPadding: 1.6, lineColor: [0, 0, 0], lineWidth: 0.2, textColor: [0, 0, 0] },
    columnStyles: { 0: { cellWidth: 'auto' }, 1: { cellWidth: 30, halign: 'right' } },
    body: summary.map(([k, v, bold]) => [
      { content: k, styles: { fontStyle: bold ? 'bold' : 'normal' } },
      { content: v, styles: { fontStyle: bold ? 'bold' : 'normal', halign: 'right' } }
    ])
  });

  y = (doc as any).lastAutoTable.finalY + 5;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('In Words: ', L, y);
  doc.setFont('helvetica', 'normal');
  doc.text(doc.splitTextToSize(quote.amountInWords || '', R - L - 20), L + 20, y);

  // Terms: sample quantity and turnaround as typed; no validity and no payment method
  autoTable(doc, {
    startY: y + 8,
    margin: topMargin, didDrawPage: nextPage,
    theme: 'grid',
    head: [[{ content: 'Terms and Conditions', colSpan: 2, styles: { halign: 'left' } }]],
    headStyles: { fillColor: [255, 255, 255], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'center', fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 1.8, lineColor: [0, 0, 0], lineWidth: 0.2, textColor: [0, 0, 0] },
    columnStyles: { 0: { cellWidth: 32, fontStyle: 'bold' } },
    body: termRows(quote)
  });

  // Bank details: every detail that has been filled in
  // Keep the bank table whole: if it will not fit under the terms, it starts a fresh page
  let bankY = (doc as any).lastAutoTable.finalY + 6;
  const bankHeight = 10 + bankRows(profile).length * 7;
  if (bankY + bankHeight > doc.internal.pageSize.getHeight() - 12) { doc.addPage(); nextPage(); bankY = 46; }
  autoTable(doc, {
    startY: bankY,
    margin: topMargin, didDrawPage: nextPage,
    theme: 'grid',
    head: [[{ content: 'Bank Details', colSpan: 2, styles: { halign: 'left' } }]],
    headStyles: { fillColor: [255, 255, 255], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'center', fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 1.8, lineColor: [0, 0, 0], lineWidth: 0.2, textColor: [0, 0, 0] },
    columnStyles: { 0: { cellWidth: 40, fontStyle: 'bold' } },
    body: bankRows(profile)
  });

  // Company details follow the bank details (on a new page only when there is no room)
  autoTable(doc, {
    startY: (doc as any).lastAutoTable.finalY + 6,
    margin: topMargin, didDrawPage: nextPage,
    theme: 'grid',
    head: [[{ content: 'Company Details', colSpan: 2, styles: { halign: 'left' } }]],
    headStyles: { fillColor: [255, 255, 255], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'center', fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 2, lineColor: [0, 0, 0], lineWidth: 0.2, textColor: [0, 0, 0] },
    columnStyles: { 0: { cellWidth: 55, fontStyle: 'bold' } },
    body: companyRows(profile)
  });
  y = (doc as any).lastAutoTable.finalY + 8;
  if (y > 270) { doc.addPage(); header(); y = 46; }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Please quote this number while making the payment: ${quote.id}`, L, y);
  doc.text(`Prepared On: ${fmtDate(quote.updatedAt || quote.createdAt)}`, L, y + 6);
  doc.setFontSize(8);
  doc.text('Note: This document has been generated electronically and is valid without signature.', L, y + 16);

  return doc.output('datauristring');
};

/** Fetches the current company and bank details, so a change on the settings screen shows on the next download. */
export const loadCompanyProfile = async (): Promise<CompanyProfile> => {
  if (!apiEnabled) return DEFAULT_PROFILE;
  try {
    return { ...DEFAULT_PROFILE, ...(await api.getCompanyProfile()) };
  } catch {
    return DEFAULT_PROFILE;
  }
};

export const downloadQuotePDF = async (quote: Quote): Promise<void> => {
  const pdfOutput = generateQuotePDF(quote, await loadCompanyProfile());

  const link = document.createElement('a');
  link.href = pdfOutput;
  link.download = `Quotation_${quote.id}.pdf`;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
