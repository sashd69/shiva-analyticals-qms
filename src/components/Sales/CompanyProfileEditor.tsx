import React, { useEffect, useState } from 'react';
import { Save, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';
import { DEFAULT_PROFILE, CompanyProfile } from '../../utils/pdfGenerator';

interface Props {
  /** May this person change the details? (Others can only look.) */
  canEdit: boolean;
  onNotify: (type: 'success' | 'error', title: string, message?: string) => void;
}

const COMPANY_FIELDS: [keyof CompanyProfile, string, string][] = [
  ['name', 'Company name', 'Shown at the top of every quotation'],
  ['addressLine1', 'Address line 1', ''],
  ['addressLine2', 'Address line 2', 'Town, PIN code, country'],
  ['phone', 'Phone', ''],
  ['email', 'E-mail', 'Printed in the quotation header'],
  ['website', 'Website', ''],
  ['msme', 'MSME registration number', ''],
  ['gst', 'GST ID', ''],
  ['pan', 'PAN number', ''],
  ['hsn', 'HSN / SAC code', ''],
  ['state', 'State name and code', 'e.g. Karnataka (KA)']
];

const BANK_FIELDS: [keyof CompanyProfile, string, string][] = [
  ['bankAccountName', 'Account name', 'The name the account is in'],
  ['bankName', 'Bank', ''],
  ['bankBranch', 'Branch', ''],
  ['bankAccountNumber', 'Account number', ''],
  ['bankAccountType', 'Account type', 'e.g. Current'],
  ['bankIfsc', 'IFSC code', '11 characters, e.g. KKBK0000422'],
  ['bankSwift', 'SWIFT / BIC code', 'Only needed for payments from abroad']
];

/** Company and bank details exactly as they print on every quotation. Anything left empty is simply not printed. */
const CompanyProfileEditor: React.FC<Props> = ({ canEdit, onNotify }) => {
  const [form, setForm] = useState<CompanyProfile>(DEFAULT_PROFILE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getCompanyProfile()
      .then(p => setForm({ ...DEFAULT_PROFILE, ...p }))
      .catch(() => onNotify('error', 'Could not load the details', 'Check that the program is running.'))
      .finally(() => setLoading(false));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const saved = await api.saveCompanyProfile(form as unknown as Record<string, string>);
      setForm({ ...DEFAULT_PROFILE, ...saved });
      onNotify('success', 'Details saved', 'They will print on your next quotation or PDF.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  const input = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100';

  const section = (title: string, fields: [keyof CompanyProfile, string, string][]) => (
    <div className="bg-white rounded-xl border border-gray-200 p-6">
      <h2 className="text-lg font-bold text-gray-900 mb-4">{title}</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {fields.map(([key, label, hint]) => (
          <div key={key}>
            <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
            <input
              className={input}
              disabled={!canEdit || loading}
              maxLength={200}
              value={form[key]}
              onChange={e => setForm({ ...form, [key]: e.target.value })}
            />
            {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <form onSubmit={save} className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Company &amp; Bank Details</h1>
        <p className="text-gray-600 mt-1">These print on every quotation, exactly as written here. Leave a box empty to leave it out.</p>
      </div>

      {!canEdit && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-sm">
          You can look at these details but not change them. Ask an administrator to switch on "Let sales staff change the test catalogue and the company and bank details".
        </div>
      )}

      {section('Company', COMPANY_FIELDS)}
      {section('Bank details', BANK_FIELDS)}

      <div className="bg-white rounded-xl border border-gray-200 p-6">
        <h2 className="text-lg font-bold text-gray-900 mb-1">Standard notes printed after the TAT</h2>
        <p className="text-sm text-gray-600 mb-3">Every new quotation starts with this text, and you can still change it on each quote. Separate paragraphs with a blank line.</p>
        <textarea
          rows={9}
          maxLength={4000}
          disabled={!canEdit || loading}
          value={form.quoteNotes}
          onChange={e => setForm({ ...form, quoteNotes: e.target.value })}
          className={input}
        />
      </div>

      {error && <div className="flex items-center text-sm text-red-600"><AlertCircle className="h-4 w-4 mr-1" />{error}</div>}
      {canEdit && (
        <button type="submit" disabled={saving || loading} className="flex items-center px-5 py-2.5 bg-black text-white rounded-lg hover:bg-gray-800 disabled:opacity-50">
          <Save className="h-4 w-4 mr-2" /> {saving ? 'Saving…' : 'Save details'}
        </button>
      )}
    </form>
  );
};

export default CompanyProfileEditor;
