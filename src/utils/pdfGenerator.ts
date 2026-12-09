import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Quote } from '../types';
import { SHIVA_LOGO, SHIVA_LOGO_RATIO } from '../assets/shivaLogo';
import { apiEnabled } from '../services/api';

// The built-in PDF fonts have no rupee glyph, so amounts are printed as plain numbers under an "INR" heading.
const inr = (n: number) => (n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

const COMPANY = {
  name: 'Shiva Analyticals (India) Private Limited',
  address: 'Plot No.24D (P) & 34D, KIADB Industrial Area,',
  city: 'Hoskote, Bangalore-562114, INDIA. Phone: +91-80-28015333',
  contact: 'E-mail: info@shivaanalyticals.com; Web: www.shivaanalyticals.com',
  msme: 'UDYAM-KR-02-0000566',
  gst: '29AACCS8434K1ZV',
  pan: 'AACCS8434K',
  hsn: '998346',
  state: 'Karnataka (KA)',
  bank: 'Kotak Mahindra Bank Ltd.',
  account: '204044006280',
  ifsc: 'KKBK0000422'
};

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');

const validityMonths = (quote: Quote) => {
  const days = (new Date(quote.expiresAt).getTime() - new Date(quote.createdAt).getTime()) / 86400000;
  return Math.max(1, Math.round(days / 30));
};

/** Terms taken from the tests on the quote: the longest turnaround, and every distinct sample quantity asked for. */
const termsFromTests = (quote: Quote) => {
  const tests = quote.tests as (Quote['tests'][number] & { sampleRequirements?: string })[];
  const days = Math.max(0, ...tests.map(t => Number(t.turnaroundTime) || 0));
  const samples = [...new Set(tests.map(t => (t.sampleRequirements ?? '').trim()).filter(Boolean))];
  return {
    sample: apiEnabled && samples.length > 0 ? samples.join('; ') : '500 gm',
    tat: apiEnabled && days > 0 ? `${days} working days` : '8 working days'
  };
};

export const generateQuotePDF = (quote: Quote): string => {
  const terms = termsFromTests(quote);
  const doc = new jsPDF();
  const W = doc.internal.pageSize.getWidth();
  const L = 14;
  const R = W - 14;

  const header = () => {
    const logoW = 38;
    doc.addImage(SHIVA_LOGO, 'PNG', L, 9, logoW, logoW / SHIVA_LOGO_RATIO);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(COMPANY.name, W / 2, 16, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(COMPANY.address, W / 2, 21, { align: 'center' });
    doc.text(COMPANY.city, W / 2, 25.5, { align: 'center' });
    doc.text(COMPANY.contact, W / 2, 30, { align: 'center' });
    doc.setDrawColor(120);
    doc.line(L, 33, R, 33);
  };

  header();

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
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 1.8, lineColor: [150, 150, 150] },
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

  // Tests table
  autoTable(doc, {
    startY: y + 9,
    theme: 'grid',
    head: [['S.No', 'Product / Material', 'Parameter', 'Method', 'Feasibility', 'Qty', 'Price / batch (INR)', 'Amount (INR)']],
    body: quote.tests.map((t, i) => [
      String(i + 1), t.productMaterial, t.testName, t.testMethod, 'Yes', String(t.quantity), inr(t.unitPrice), inr(t.totalPrice)
    ]),
    headStyles: { fillColor: [43, 76, 126], fontSize: 8 },
    styles: { fontSize: 8, cellPadding: 1.8, lineColor: [150, 150, 150] },
    columnStyles: {
      0: { cellWidth: 11 }, 4: { cellWidth: 19, halign: 'center' }, 5: { cellWidth: 11, halign: 'right' },
      6: { halign: 'right' }, 7: { halign: 'right' }
    }
  });

  // Totals
  const summary: [string, string, boolean?][] = [['Sub Total', inr(quote.subtotal)]];
  // Derived from the totals so the lines always add up
  const extra = quote.totalAmount - quote.subtotal;
  if (extra > 0) {
    summary.push(['Additional Charges', inr(extra)]);
  }
  summary.push(['Total', inr(quote.totalAmount)]);
  if (quote.taxType === 'CGST_SGST') {
    summary.push([`CGST (${quote.cgstRate}%)`, inr(quote.cgstAmount)], [`SGST (${quote.sgstRate}%)`, inr(quote.sgstAmount)]);
  } else {
    summary.push([`IGST (${quote.igstRate}%)`, inr(quote.igstAmount)]);
  }
  summary.push(['Total Amount', inr(quote.totalAmount + quote.totalTaxAmount)]);
  if (quote.roundOff) summary.push(['Round Off', quote.roundOff.toFixed(2)]);
  summary.push(['Final Amount', inr(quote.finalAmount), true]);

  autoTable(doc, {
    startY: (doc as any).lastAutoTable.finalY + 4,
    theme: 'plain',
    margin: { left: W - 14 - 82 },
    tableWidth: 82,
    styles: { fontSize: 9, cellPadding: 1.4 },
    columnStyles: { 1: { halign: 'right' } },
    body: summary.map(([k, v, bold]) => [
      { content: k, styles: { fontStyle: bold ? 'bold' : 'normal' } },
      { content: v, styles: { fontStyle: bold ? 'bold' : 'normal' } }
    ]),
    didParseCell: (d) => {
      if (d.row.index === summary.length - 1) d.cell.styles.fillColor = [235, 240, 248];
    }
  });

  y = (doc as any).lastAutoTable.finalY + 5;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('In Words: ', L, y);
  doc.setFont('helvetica', 'normal');
  doc.text(doc.splitTextToSize(quote.amountInWords || '', R - L - 20), L + 20, y);

  // Terms
  autoTable(doc, {
    startY: y + 8,
    theme: 'grid',
    head: [['Terms and Conditions', '']],
    headStyles: { fillColor: [43, 76, 126], fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 1.8, lineColor: [150, 150, 150] },
    columnStyles: { 0: { cellWidth: 32, fontStyle: 'bold' } },
    body: [
      ['Note', `Sample quantity: ${terms.sample}`],
      ['TAT', `Within ${terms.tat}`],
      ['Validity', `This offer is valid for ${validityMonths(quote)} month(s) from the date of this quotation`],
      ['Liability', 'Total liability of our lab is limited to the invoiced amount'],
      ['Payment', '100% advance or Purchase Order required'],
      ['Mode of Payment', `By NEFT/DD/Cheque in favour of "${COMPANY.name}". Payable at Hoskote, Bangalore`]
    ]
  });

  // Company details page
  doc.addPage();
  header();
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(`Our Reference Number: ${quote.id}`, L, 40);
  doc.text(`Date: ${fmtDate(quote.createdAt)}`, R, 40, { align: 'right' });
  autoTable(doc, {
    startY: 46,
    theme: 'grid',
    head: [['Company Details', '']],
    headStyles: { fillColor: [43, 76, 126], fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 2, lineColor: [150, 150, 150] },
    columnStyles: { 0: { cellWidth: 55, fontStyle: 'bold' } },
    body: [
      ['MSME registration number', COMPANY.msme],
      ['GST ID', COMPANY.gst],
      ['PAN Number', COMPANY.pan],
      ['HSN / SAC Code', COMPANY.hsn],
      ['State Name', COMPANY.state],
      ['Bank', COMPANY.bank],
      ['Bank Account No.', COMPANY.account],
      ['IFSC Code', COMPANY.ifsc]
    ]
  });
  y = (doc as any).lastAutoTable.finalY + 8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Please quote this number while making the payment: ${quote.id}`, L, y);
  doc.text(`Prepared On: ${fmtDate(quote.updatedAt || quote.createdAt)}`, L, y + 6);
  doc.setFontSize(8);
  doc.text('Note: This document has been generated electronically and is valid without signature.', L, y + 16);

  return doc.output('datauristring');
};

export const downloadQuotePDF = (quote: Quote): void => {
  const pdfOutput = generateQuotePDF(quote);

  const link = document.createElement('a');
  link.href = pdfOutput;
  link.download = `Quotation_${quote.id}.pdf`;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
