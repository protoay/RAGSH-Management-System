import React, { useMemo, useState } from 'react';
import { Plus, Printer, Trash2, Wallet, X } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { ExpenseRecord } from '../../domain/types';
import { calculateFinanceSummary, formatCurrency } from '../../domain/finance';
import { generateId, normalizeDigits, nowIso, toBanglaDigits } from '../../domain/utils';
import { schoolRepo } from '../../data/repositories/SchoolRepository';

const CATEGORIES = [
  { value: 'Salary & Allowance', bn: 'বেতন ও ভাতা' },
  { value: 'Utilities', bn: 'বিদ্যুৎ / ইন্টারনেট / পানি' },
  { value: 'Stationery & Print', bn: 'স্টেশনারি ও প্রিন্টিং' },
  { value: 'Maintenance', bn: 'মেরামত ও রক্ষণাবেক্ষণ' },
  { value: 'Exam Expense', bn: 'পরীক্ষা পরিচালনা ব্যয়' },
  { value: 'Event & Sports', bn: 'অনুষ্ঠান ও ক্রীড়া' },
  { value: 'Other', bn: 'অন্যান্য' },
];

export const ExpensesPage: React.FC = () => {
  const { settings, fees, expenses, refreshAll, toast, currentActor } = useApp();
  const bn = settings.language === 'bn';
  const currency = settings.currencySymbol || '৳';
  const fmtMoney = (n: number) => formatCurrency(n, currency, bn);

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    category: 'Stationery & Print',
    title: '',
    amount: '',
    paymentMethod: 'cash' as ExpenseRecord['paymentMethod'],
    note: '',
  });

  const finance = useMemo(
    () => calculateFinanceSummary(fees, expenses, settings.academicYear),
    [fees, expenses, settings.academicYear]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Math.max(0, Number(normalizeDigits(form.amount)) || 0);
    if (!form.title.trim() || amount <= 0) {
      toast('error', bn ? 'খরচের বিবরণ ও সঠিক পরিমাণ লিখুন।' : 'Enter a title and valid amount.');
      return;
    }
    const seq = String(expenses.length + 1).padStart(4, '0');
    await schoolRepo.saveExpense(
      {
        id: generateId(),
        voucherNo: `VCH-${settings.academicYear}-${seq}`,
        date: form.date,
        category: form.category,
        title: form.title.trim(),
        amount,
        paymentMethod: form.paymentMethod,
        note: form.note.trim(),
        createdAt: nowIso(),
        createdBy: currentActor,
      },
      currentActor
    );
    await refreshAll();
    setOpen(false);
    setForm((p) => ({ ...p, title: '', amount: '', note: '' }));
    toast('success', bn ? 'ব্যয় ভাউচার সংরক্ষিত হয়েছে।' : 'Expense voucher recorded.');
  };

  const handleDelete = async (id: string) => {
    await schoolRepo.deleteExpense(id, currentActor);
    await refreshAll();
    toast('info', bn ? 'ব্যয় এন্ট্রি মুছে ফেলা হয়েছে।' : 'Expense removed.');
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
          <p className="text-xs text-[#526B73]">{bn ? 'মোট আয় (ফি আদায়)' : 'Total Collected Fees'}</p>
          <p className="mt-1 text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400">{fmtMoney(finance.collectedFees)}</p>
        </div>
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
          <p className="text-xs text-[#526B73]">{bn ? 'মোট ব্যয়' : 'Total Expenses'}</p>
          <p className="mt-1 text-2xl font-bold font-mono text-rose-700 dark:text-rose-400">{fmtMoney(finance.totalExpenses)}</p>
        </div>
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
          <p className="text-xs text-[#526B73]">{bn ? 'হাতে নগদ (Cash-in-Hand)' : 'Cash-in-Hand'}</p>
          <p className={`mt-1 text-2xl font-bold font-mono ${finance.cashInHand >= 0 ? 'text-sky-700 dark:text-sky-400' : 'text-rose-700 dark:text-rose-400'}`}>
            {fmtMoney(finance.cashInHand)}
          </p>
        </div>
      </div>

      <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <Wallet className="w-4 h-4 text-[#0E5A61]" />
          {bn ? `দৈনিক হিসাব / ব্যয় রেজিস্টার (${toBanglaDigits(expenses.length)})` : `Day-Book & Expense Ledger (${expenses.length})`}
        </h2>
        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium"
          >
            <Printer className="w-3.5 h-3.5" />
            {bn ? 'প্রিন্ট' : 'Print'}
          </button>
          <button
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0E5A61] text-white text-xs font-medium hover:bg-[#0A4349]"
          >
            <Plus className="w-3.5 h-3.5" />
            {bn ? 'নতুন ব্যয় যোগ করুন' : 'Add Expense'}
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F4F7F8] dark:bg-[#1B2E35] border-b border-[#D4DEE1] dark:border-[#274049] text-[#526B73]">
              <tr>
                <th className="text-left px-3 py-2.5">{bn ? 'ভাউচার নং' : 'Voucher'}</th>
                <th className="text-left px-3 py-2.5">{bn ? 'তারিখ' : 'Date'}</th>
                <th className="text-left px-3 py-2.5">{bn ? 'খাত' : 'Category'}</th>
                <th className="text-left px-3 py-2.5">{bn ? 'বিবরণ' : 'Title'}</th>
                <th className="text-left px-3 py-2.5">{bn ? 'মাধ্যম' : 'Method'}</th>
                <th className="text-right px-3 py-2.5">{bn ? 'পরিমাণ' : 'Amount'}</th>
                <th className="no-print text-right px-3 py-2.5 w-12" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4ECEE] dark:divide-[#21363E]">
              {expenses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#526B73]">
                    {bn ? 'কোনো ব্যয় রেকর্ড নেই।' : 'No expenses recorded yet.'}
                  </td>
                </tr>
              ) : (
                expenses.map((ex) => (
                  <tr key={ex.id}>
                    <td className="px-3 py-2 font-mono font-semibold">{ex.voucherNo}</td>
                    <td className="px-3 py-2 font-mono">{ex.date}</td>
                    <td className="px-3 py-2">{ex.category}</td>
                    <td className="px-3 py-2 font-medium">{ex.title}{ex.note ? <span className="block text-[10px] text-[#526B73]">{ex.note}</span> : null}</td>
                    <td className="px-3 py-2 uppercase text-[11px]">{ex.paymentMethod}</td>
                    <td className="px-3 py-2 text-right font-mono font-semibold text-rose-700 dark:text-rose-400">{fmtMoney(ex.amount)}</td>
                    <td className="no-print px-3 py-2 text-right">
                      <button onClick={() => handleDelete(ex.id)} className="p-1 text-[#526B73] hover:text-rose-600" title="Delete">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {open && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4 animate-modal-backdrop">
          <div className="w-full max-w-md bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-6 shadow-xl animate-modal-slide-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold">{bn ? 'নতুন ব্যয় ভাউচার' : 'Record Expense'}</h3>
              <button onClick={() => setOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'তারিখ' : 'Date'}</label>
                  <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'খাত' : 'Category'}</label>
                  <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
                    {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{bn ? c.bn : c.value}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium text-[#526B73] mb-1">{bn ? 'বিবরণ *' : 'Title *'}</label>
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={bn ? 'যেমন: পরীক্ষার প্রশ্ন ফটোকপি' : 'e.g., Exam paper photocopy'} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? `পরিমাণ (${currency}) *` : `Amount (${currency}) *`}</label>
                  <input required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="1200" className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'মাধ্যম' : 'Method'}</label>
                  <select value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as ExpenseRecord['paymentMethod'] })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm">
                    <option value="cash">Cash (নগদ)</option>
                    <option value="bkash">bKash</option>
                    <option value="nagad">Nagad</option>
                    <option value="bank">Bank</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-medium text-[#526B73] mb-1">{bn ? 'মন্তব্য' : 'Note'}</label>
                <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049]">{bn ? 'বাতিল' : 'Cancel'}</button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-[#0E5A61] text-white font-medium">{bn ? 'সংরক্ষণ করুন' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
