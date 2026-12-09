import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Upload, Download, Search, Edit, Trash2, X, FlaskConical, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';
import { useDepartments } from '../../hooks/useDepartments';

interface CatalogTest {
  id: string;
  name: string;
  department: string;
  category: string;
  subcategory: string;
  methodology: string;
  unitPrice: number;
  turnaroundTime: number;
  /** Turnaround as typed, for example "5-7 working days". */
  tat?: string;
  sampleRequirements: string;
  description: string;
  accreditation: string[];
  isActive: boolean;
}

interface Props {
  /** May this person add, change and delete tests? (Others can only look.) */
  canEdit: boolean;
  onNotify: (type: 'success' | 'error', title: string, message?: string) => void;
}

const PAGE = 25;
const EMPTY = { name: '', department: '', subcategory: '', methodology: '', unitPrice: '', tat: '', sampleRequirements: '', description: '', accreditation: '', isActive: true };

/** Column names a spreadsheet may use, mapped to the fields the server expects. */
const COLUMN_ALIASES: Record<string, string> = {
  name: 'name', test: 'name', testname: 'name', parameter: 'name', parameters: 'name',
  department: 'department', category: 'department',
  product: 'subcategory', material: 'subcategory', productmaterial: 'subcategory', 'product/material': 'subcategory', subcategory: 'subcategory',
  method: 'methodology', methodology: 'methodology', standard: 'methodology', testmethod: 'methodology',
  price: 'unitPrice', rate: 'unitPrice', unitprice: 'unitPrice', amount: 'unitPrice', 'price/batch': 'unitPrice', priceperbatch: 'unitPrice',
  'price/sample': 'unitPrice', pricepersample: 'unitPrice', persample: 'unitPrice',
  tat: 'tat', turnaround: 'tat', turnaroundtime: 'tat', days: 'tat',
  sample: 'sampleRequirements', samplequantity: 'sampleRequirements', samplerequirements: 'sampleRequirements', sampleqty: 'sampleRequirements',
  description: 'description', details: 'description',
  accreditation: 'accreditation', accreditations: 'accreditation',
  active: 'isActive', status: 'isActive', isactive: 'isActive'
};

/** Turns text copied from Excel (tabs) or a CSV file (commas or semicolons, with "quoted, values") into rows of cells. */
function parseTable(text: string): string[][] {
  const clean = text.replace(/^﻿/, '');
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = firstLine.includes('\t') ? '\t' : firstLine.split(';').length > firstLine.split(',').length ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"' && clean[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(c => c.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some(c => c.trim() !== '')) rows.push(row);
  return rows;
}

/** First row = column names. Returns the tests as objects, and the column names we could not use. */
function tableToTests(table: string[][]): { tests: any[]; ignored: string[]; missing: string[] } {
  if (table.length === 0) return { tests: [], ignored: [], missing: ['name', 'department', 'price'] };
  const header = table[0].map(h => h.trim());
  // "TAT (days)" and "Price (₹)" count as "tat" and "price": brackets, spaces and punctuation are ignored
  const normalise = (h: string) => h.toLowerCase().replace(/\(.*?\)/g, '').replace(/[\s_.\-₹]+/g, '');
  const fields = header.map(h => COLUMN_ALIASES[normalise(h)] ?? null);
  const ignored = header.filter((_, i) => !fields[i] && header[i] !== '');
  const missing = ['name', 'department', 'unitPrice'].filter(f => !fields.includes(f)).map(f => (f === 'unitPrice' ? 'price' : f));
  const tests = table.slice(1).map(cells => {
    const t: any = {};
    fields.forEach((f, i) => { if (f && (cells[i] ?? '').trim() !== '') t[f] = cells[i].trim(); });
    return t;
  });
  return { tests, ignored, missing };
}

const TEMPLATE = [
  'Name,Department,Product/Material,Method,Price per sample,TAT,Sample quantity,Description,Accreditation,Active',
  'Protein,Pharmaceutical,Bakery products,Kjeldahl,7500,8 working days,500 g,Crude protein,NABL,yes',
  'Moisture,Food and agriculture,Bakery products,Oven drying,500,5-7 working days,100 g,,,yes'
].join('\r\n');

const TestCatalogManager: React.FC<Props> = ({ canEdit, onNotify }) => {
  const departments = useDepartments();
  const [tests, setTests] = useState<CatalogTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [showInactive, setShowInactive] = useState(true);
  const [page, setPage] = useState(0);

  const [editing, setEditing] = useState<CatalogTest | 'new' | null>(null);
  const [form, setForm] = useState<any>(EMPTY);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [importing, setImporting] = useState(false);
  const [importText, setImportText] = useState('');
  const [importResult, setImportResult] = useState<{ created: number; skipped: number; errors: { row: number; message: string }[] } | null>(null);
  const [importBusy, setImportBusy] = useState(false);

  const load = () =>
    api.getTests(true)
      .then(list => setTests(list))
      .catch(() => onNotify('error', 'Could not load the tests', 'Check that the program is running.'))
      .finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tests.filter(t =>
      (deptFilter === 'all' || t.department === deptFilter) &&
      (showInactive || t.isActive) &&
      (!q || [t.name, t.department, t.subcategory, t.methodology, t.description].some(x => (x ?? '').toLowerCase().includes(q)))
    );
  }, [tests, search, deptFilter, showInactive]);

  useEffect(() => setPage(0), [search, deptFilter, showInactive]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE));
  const visible = filtered.slice(page * PAGE, page * PAGE + PAGE);

  const openNew = () => {
    setForm({ ...EMPTY, department: deptFilter !== 'all' ? deptFilter : departments[0] ?? '' });
    setFormError(null);
    setEditing('new');
  };
  const openEdit = (t: CatalogTest) => {
    setForm({
      name: t.name, department: t.department, subcategory: t.subcategory ?? '', methodology: t.methodology ?? '',
      unitPrice: String(t.unitPrice), tat: t.tat ?? (t.turnaroundTime ? `${t.turnaroundTime} working days` : ''), sampleRequirements: t.sampleRequirements ?? '',
      description: t.description ?? '', accreditation: (t.accreditation ?? []).join(', '), isActive: t.isActive
    });
    setFormError(null);
    setEditing(t);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      if (editing === 'new') {
        const created = await api.createTest(form);
        setTests(prev => [...prev, created]);
        onNotify('success', 'Test added', created.name);
      } else if (editing) {
        const saved = await api.updateTest(editing.id, form);
        setTests(prev => prev.map(t => (t.id === saved.id ? saved : t)));
        onNotify('success', 'Test saved', saved.name);
      }
      setEditing(null);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not save the test');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (t: CatalogTest) => {
    if (!window.confirm(`Delete "${t.name}"?\n\nQuotations you already made keep their own copy of this test, so they are not changed.`)) return;
    try {
      await api.deleteTest(t.id);
      setTests(prev => prev.filter(x => x.id !== t.id));
      onNotify('success', 'Test deleted', t.name);
    } catch (error) {
      onNotify('error', 'Could not delete the test', error instanceof Error ? error.message : undefined);
    }
  };

  // ---- import
  const parsed = useMemo(() => (importText.trim() ? tableToTests(parseTable(importText)) : null), [importText]);

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    setImportText(await file.text());
    setImportResult(null);
  };

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob(['﻿' + TEMPLATE], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tests-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const runImport = async () => {
    if (!parsed || parsed.missing.length > 0 || parsed.tests.length === 0) return;
    setImportBusy(true);
    setImportResult(null);
    try {
      const total = { created: 0, skipped: 0, errors: [] as { row: number; message: string }[] };
      for (let start = 0; start < parsed.tests.length; start += 500) {
        const chunk = parsed.tests.slice(start, start + 500);
        const r = await api.importTests(chunk);
        total.created += r.created;
        total.skipped += r.skipped;
        total.errors.push(...r.errors.map(e => ({ row: e.row + start, message: e.message })));
      }
      setImportResult(total);
      await load();
      if (total.created > 0) onNotify('success', 'Tests imported', `${total.created} added`);
    } catch (error) {
      onNotify('error', 'Import failed', error instanceof Error ? error.message : undefined);
    } finally {
      setImportBusy(false);
    }
  };

  const input = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Test Catalogue</h1>
          <p className="text-gray-600 mt-1">
            {loading ? 'Loading…' : `${tests.length} test${tests.length === 1 ? '' : 's'} saved. Anything you add here stays until you delete it.`}
          </p>
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <button onClick={() => { setImporting(true); setImportText(''); setImportResult(null); }}
              className="flex items-center px-4 py-2 border border-gray-300 rounded-lg text-gray-800 hover:bg-gray-50">
              <Upload className="h-4 w-4 mr-2" /> Import from spreadsheet
            </button>
            <button onClick={openNew} className="flex items-center px-4 py-2 bg-black text-white rounded-lg hover:bg-gray-800">
              <Plus className="h-4 w-4 mr-2" /> Add test
            </button>
          </div>
        )}
      </div>

      {!canEdit && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-sm">
          You can look at the catalogue but not change it. Ask an administrator to switch on "Let sales staff change the test catalogue".
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name, product, method…"
            className="w-full pl-10 pr-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500" />
        </div>
        <select value={deptFilter} onChange={e => setDeptFilter(e.target.value)} className="border border-gray-200 rounded-lg px-3 py-2">
          <option value="all">All departments</option>
          {departments.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <label className="flex items-center text-sm text-gray-700">
          <input type="checkbox" checked={showInactive} onChange={e => setShowInactive(e.target.checked)} className="mr-2" /> Show switched-off tests
        </label>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
        {!loading && tests.length === 0 ? (
          <div className="text-center py-14 px-6">
            <FlaskConical className="h-14 w-14 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-1">No tests yet</h3>
            <p className="text-gray-600 mb-5">
              {canEdit ? 'Add your first test, or load many at once from a spreadsheet.' : 'An administrator needs to add the tests.'}
            </p>
            {canEdit && (
              <div className="flex justify-center gap-2">
                <button onClick={openNew} className="px-4 py-2 bg-black text-white rounded-lg">Add a test</button>
                <button onClick={() => { setImporting(true); setImportText(''); setImportResult(null); }} className="px-4 py-2 border border-gray-300 rounded-lg">Import from spreadsheet</button>
              </div>
            )}
          </div>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-gray-200 text-sm text-gray-600">
                <th className="py-3 px-4">Test</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Product / material</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4 text-right">Price per sample</th>
                <th className="py-3 px-4">TAT</th>
                <th className="py-3 px-4">Sample</th>
                {canEdit && <th className="py-3 px-4"></th>}
              </tr>
            </thead>
            <tbody>
              {visible.map(t => (
                <tr key={t.id} className={`border-b border-gray-100 hover:bg-gray-50 ${t.isActive ? '' : 'opacity-60'}`}>
                  <td className="py-3 px-4 font-medium text-gray-900">
                    {t.name}
                    {!t.isActive && <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-gray-200 text-gray-700">Off</span>}
                  </td>
                  <td className="py-3 px-4 text-gray-700">{t.department}</td>
                  <td className="py-3 px-4 text-gray-700">{t.subcategory}</td>
                  <td className="py-3 px-4 text-gray-700">{t.methodology}</td>
                  <td className="py-3 px-4 text-right text-gray-900">₹{t.unitPrice.toLocaleString('en-IN')}</td>
                  <td className="py-3 px-4 text-gray-700">{t.tat || '—'}</td>
                  <td className="py-3 px-4 text-gray-700">{t.sampleRequirements}</td>
                  {canEdit && (
                    <td className="py-3 px-4 whitespace-nowrap text-right">
                      <button onClick={() => openEdit(t)} title="Edit test" className="p-2 text-gray-600 hover:text-green-600"><Edit className="h-4 w-4" /></button>
                      <button onClick={() => remove(t)} title="Delete test" className="p-2 text-gray-600 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                    </td>
                  )}
                </tr>
              ))}
              {tests.length > 0 && filtered.length === 0 && (
                <tr><td colSpan={8} className="py-8 px-4 text-center text-gray-500">No tests match your search.</td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {filtered.length > PAGE && (
        <div className="flex items-center justify-between text-sm text-gray-600">
          <span>Showing {page * PAGE + 1}–{Math.min(filtered.length, (page + 1) * PAGE)} of {filtered.length}</span>
          <div className="flex gap-2">
            <button disabled={page === 0} onClick={() => setPage(p => p - 1)} className="px-3 py-1.5 border border-gray-300 rounded-lg disabled:opacity-40">Previous</button>
            <span className="px-2 py-1.5">Page {page + 1} of {pageCount}</span>
            <button disabled={page >= pageCount - 1} onClick={() => setPage(p => p + 1)} className="px-3 py-1.5 border border-gray-300 rounded-lg disabled:opacity-40">Next</button>
          </div>
        </div>
      )}

      {/* ---- add / edit */}
      {editing && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <form onSubmit={save} className="bg-white rounded-xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">{editing === 'new' ? 'Add a test' : 'Edit test'}</h2>
              <button type="button" onClick={() => setEditing(null)} className="text-gray-400 hover:text-gray-600"><X className="h-6 w-6" /></button>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Test / parameter name <span className="text-red-500">*</span></label>
              <input className={input} required maxLength={200} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Protein" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Department <span className="text-red-500">*</span></label>
                <select className={input} required value={form.department} onChange={e => setForm({ ...form, department: e.target.value })}>
                  <option value="" disabled>Choose…</option>
                  {departments.map(d => <option key={d} value={d}>{d}</option>)}
                  {editing !== 'new' && form.department && !departments.includes(form.department) && <option value={form.department}>{form.department}</option>}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Product / material</label>
                <input className={input} maxLength={200} value={form.subcategory} onChange={e => setForm({ ...form, subcategory: e.target.value })} placeholder="e.g. Bakery products" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Test method / standard</label>
                <input className={input} maxLength={200} value={form.methodology} onChange={e => setForm({ ...form, methodology: e.target.value })} placeholder="e.g. IS 7219 or Kjeldahl" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Price per sample (₹) <span className="text-red-500">*</span></label>
                <input className={input} required inputMode="decimal" value={form.unitPrice} onChange={e => setForm({ ...form, unitPrice: e.target.value })} placeholder="e.g. 7500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">TAT (turnaround time)</label>
                <input className={input} maxLength={100} value={form.tat} onChange={e => setForm({ ...form, tat: e.target.value })} placeholder="e.g. 5-7 working days" />
                <p className="text-xs text-gray-500 mt-1">Printed on the quote exactly as you type it.</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Sample quantity needed</label>
                <input className={input} maxLength={200} value={form.sampleRequirements} onChange={e => setForm({ ...form, sampleRequirements: e.target.value })} placeholder="e.g. 500 g" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Accreditation (separate with commas)</label>
              <input className={input} value={form.accreditation} onChange={e => setForm({ ...form, accreditation: e.target.value })} placeholder="e.g. NABL, ISO 17025" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
              <textarea className={input} rows={2} maxLength={1000} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
            </div>
            <label className="flex items-center text-sm text-gray-700">
              <input type="checkbox" className="mr-2" checked={form.isActive} onChange={e => setForm({ ...form, isActive: e.target.checked })} />
              Offer this test on new quotations (untick to hide it without deleting)
            </label>

            {formError && <div className="flex items-center text-sm text-red-600"><AlertCircle className="h-4 w-4 mr-1" />{formError}</div>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 border border-gray-300 rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-5 py-2 bg-black text-white rounded-lg disabled:opacity-50">{saving ? 'Saving…' : 'Save test'}</button>
            </div>
          </form>
        </div>
      )}

      {/* ---- import */}
      {importing && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">Import tests from a spreadsheet</h2>
              <button onClick={() => setImporting(false)} className="text-gray-400 hover:text-gray-600"><X className="h-6 w-6" /></button>
            </div>

            <ol className="text-sm text-gray-700 list-decimal pl-5 space-y-1">
              <li>Put your tests in Excel with a header row. Needed columns: <b>Name</b>, <b>Department</b>, <b>Price</b>. Optional: Product/Material, Method, TAT (typed as you want it printed), Sample quantity, Description, Accreditation, Active.</li>
              <li>Save it as <b>CSV</b> (Excel: File → Save As → "CSV (Comma delimited)") and choose the file below. Or copy the cells in Excel and paste them into the box.</li>
              <li>Check the preview, then press Import. Tests already in the catalogue are skipped, never duplicated.</li>
            </ol>

            <div className="flex flex-wrap items-center gap-3">
              <input type="file" accept=".csv,.txt,text/csv" onChange={e => readFile(e.target.files?.[0])} className="text-sm" />
              <button onClick={downloadTemplate} className="flex items-center text-sm text-blue-600 hover:underline">
                <Download className="h-4 w-4 mr-1" /> Download an example file
              </button>
            </div>
            <textarea rows={5} value={importText} onChange={e => { setImportText(e.target.value); setImportResult(null); }}
              placeholder="…or paste your rows here (including the header row)" className={input + ' font-mono text-xs'} />

            {parsed && (
              <div className="text-sm space-y-2">
                {parsed.missing.length > 0 ? (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-800">
                    The first row must have a column for: <b>{parsed.missing.join(', ')}</b>. Check the spelling of your column names.
                  </div>
                ) : (
                  <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-green-900">
                    Found <b>{parsed.tests.length}</b> tests to import.
                    {parsed.ignored.length > 0 && <> Columns not used: {parsed.ignored.join(', ')}.</>}
                  </div>
                )}
                {parsed.tests.length > 0 && parsed.missing.length === 0 && (
                  <div className="overflow-x-auto border border-gray-200 rounded-lg">
                    <table className="w-full text-xs text-left">
                      <thead><tr className="bg-gray-50"><th className="p-2">Name</th><th className="p-2">Department</th><th className="p-2">Method</th><th className="p-2">Price</th><th className="p-2">TAT</th></tr></thead>
                      <tbody>
                        {parsed.tests.slice(0, 5).map((t, i) => (
                          <tr key={i} className="border-t border-gray-100">
                            <td className="p-2">{t.name}</td><td className="p-2">{t.department}</td><td className="p-2">{t.methodology}</td><td className="p-2">{t.unitPrice}</td><td className="p-2">{t.tat}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {importResult && (
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-900 space-y-1">
                <div><b>{importResult.created}</b> tests added, <b>{importResult.skipped}</b> were already there{importResult.errors.length > 0 && <>, <b>{importResult.errors.length}</b> rows had a problem</>}.</div>
                {importResult.errors.slice(0, 20).map(e => <div key={e.row} className="text-red-700">Row {e.row + 1} of your file: {e.message}</div>)}
                {importResult.errors.length > 20 && <div>…and {importResult.errors.length - 20} more.</div>}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button onClick={() => setImporting(false)} className="px-4 py-2 border border-gray-300 rounded-lg">Close</button>
              <button onClick={runImport} disabled={importBusy || !parsed || parsed.missing.length > 0 || parsed.tests.length === 0}
                className="px-5 py-2 bg-black text-white rounded-lg disabled:opacity-40">
                {importBusy ? 'Importing…' : `Import ${parsed && parsed.missing.length === 0 ? parsed.tests.length : ''} tests`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TestCatalogManager;
