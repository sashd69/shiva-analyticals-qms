// Number to Words conversion utility for Indian Rupees (crore / lakh / thousand system)
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
  'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

const belowHundred = (n: number) => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : ''));
const belowThousand = (n: number) =>
  (n >= 100 ? `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? ' ' : ''}` : '') + (n % 100 ? belowHundred(n % 100) : '');

export function convertNumberToWords(num: number): string {
  if (!Number.isFinite(num)) return '';
  const n = Math.round(Math.abs(num));
  if (n === 0) return 'Zero Rupees Only';

  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;

  const parts: string[] = [];
  if (crore) parts.push(`${belowThousand(crore)} Crore`);
  if (lakh) parts.push(`${belowHundred(lakh)} Lakh`);
  if (thousand) parts.push(`${belowHundred(thousand)} Thousand`);
  if (rest) parts.push(belowThousand(rest));
  return `${parts.join(' ')} Rupees Only`;
}

export function calculateTax(amount: number, taxType: 'CGST_SGST' | 'IGST' | 'LUT') {
  // LUT: zero-rated supply under a letter of undertaking, so no tax is charged
  if (taxType === 'LUT') {
    return { cgstRate: 0, sgstRate: 0, igstRate: 0, cgstAmount: 0, sgstAmount: 0, igstAmount: 0, totalTaxAmount: 0 };
  }
  if (taxType === 'CGST_SGST') {
    const cgstRate = 9;
    const sgstRate = 9;
    const cgstAmount = (amount * cgstRate) / 100;
    const sgstAmount = (amount * sgstRate) / 100;
    
    return {
      cgstRate,
      sgstRate,
      igstRate: 0,
      cgstAmount,
      sgstAmount,
      igstAmount: 0,
      totalTaxAmount: cgstAmount + sgstAmount
    };
  } else {
    const igstRate = 18;
    const igstAmount = (amount * igstRate) / 100;
    
    return {
      cgstRate: 0,
      sgstRate: 0,
      igstRate,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount,
      totalTaxAmount: igstAmount
    };
  }
}