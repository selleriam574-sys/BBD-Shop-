import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { formatMoney, type PaymentMethod, type PaymentMethodType } from '../../../shared/types';

export function AdminPaymentsTab({
  paymentMethods,
  currencySymbol,
  onSave,
  onDelete,
}: {
  paymentMethods: PaymentMethod[];
  currencySymbol: string;
  onSave: (method: Partial<PaymentMethod>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState<Partial<PaymentMethod> | null>(null);
  const [busy, setBusy] = useState(false);

  const startNew = () => {
    setEditing({
      name: '',
      code: '',
      type: 'upi',
      description: '',
      instructions: '',
      upiId: '',
      accountHolder: '',
      bankName: '',
      accountNumber: '',
      ifscOrRouting: '',
      extraFee: 0,
      minOrderAmount: 0,
      isEnabled: true,
      sortOrder: paymentMethods.length + 1,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name?.trim()) return;
    setBusy(true);
    try {
      await onSave(editing);
      setEditing(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-[#1A1918]">Payment Method Control</h2>
          <p className="text-[13px] text-[#66615A]">
            Add, edit, toggle, reorder, or delete payment options displayed live on the checkout page.
          </p>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#1E3A34] text-white text-[13px] font-medium rounded-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Payment Method</span>
        </button>
      </div>

      {editing && (
        <form
          onSubmit={handleSubmit}
          className="p-6 bg-white border border-[#1E3A34] rounded-sm space-y-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-sans text-[16px] font-semibold text-[#1A1918]">
              {editing.id ? `Edit Payment: ${editing.name}` : 'New Payment Method'}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-[13px] text-[#66615A] hover:text-[#1A1918] cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="space-y-1 lg:col-span-2">
              <span className="text-[12px] font-medium text-[#1A1918]">Display Name *</span>
              <input
                required
                type="text"
                value={editing.name || ''}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Type</span>
              <select
                value={editing.type || 'cod'}
                onChange={(e) =>
                  setEditing({ ...editing, type: e.target.value as PaymentMethodType })
                }
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px] bg-white"
              >
                <option value="cod">Cash on Delivery</option>
                <option value="upi">UPI</option>
                <option value="bank">Bank Transfer</option>
                <option value="card">Card / Link</option>
                <option value="wallet">Wallet</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Code</span>
              <input
                type="text"
                value={editing.code || ''}
                onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase() })}
                placeholder="COD / UPI"
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular"
              />
            </label>

            <label className="space-y-1 sm:col-span-2">
              <span className="text-[12px] font-medium text-[#1A1918]">Short Description</span>
              <input
                type="text"
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Extra Fee ({currencySymbol})</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={editing.extraFee ?? 0}
                onChange={(e) => setEditing({ ...editing, extraFee: Number(e.target.value) })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Min Order ({currencySymbol})</span>
              <input
                type="number"
                min="0"
                value={editing.minOrderAmount ?? 0}
                onChange={(e) => setEditing({ ...editing, minOrderAmount: Number(e.target.value) })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular"
              />
            </label>

            <label className="space-y-1 sm:col-span-2 lg:col-span-4">
              <span className="text-[12px] font-medium text-[#1A1918]">Checkout Instructions</span>
              <textarea
                rows={2}
                value={editing.instructions || ''}
                onChange={(e) => setEditing({ ...editing, instructions: e.target.value })}
                className="w-full p-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">UPI ID</span>
              <input
                type="text"
                value={editing.upiId || ''}
                onChange={(e) => setEditing({ ...editing, upiId: e.target.value })}
                placeholder="name@okbank"
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Account Holder</span>
              <input
                type="text"
                value={editing.accountHolder || ''}
                onChange={(e) => setEditing({ ...editing, accountHolder: e.target.value })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Bank Name</span>
              <input
                type="text"
                value={editing.bankName || ''}
                onChange={(e) => setEditing({ ...editing, bankName: e.target.value })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Sort Order</span>
              <input
                type="number"
                value={editing.sortOrder ?? 1}
                onChange={(e) => setEditing({ ...editing, sortOrder: Number(e.target.value) })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-[12px] font-medium text-[#1A1918]">Bank Account Number</span>
              <input
                type="text"
                value={editing.accountNumber || ''}
                onChange={(e) => setEditing({ ...editing, accountNumber: e.target.value })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-[12px] font-medium text-[#1A1918]">IFSC / Routing Code</span>
              <input
                type="text"
                value={editing.ifscOrRouting || ''}
                onChange={(e) => setEditing({ ...editing, ifscOrRouting: e.target.value })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular"
              />
            </label>
          </div>

          <label className="inline-flex items-center gap-2 text-[13px] text-[#1A1918] cursor-pointer">
            <input
              type="checkbox"
              checked={editing.isEnabled !== false}
              onChange={(e) => setEditing({ ...editing, isEnabled: e.target.checked })}
              className="accent-[#1E3A34]"
            />
            <span>Enable this payment method at checkout</span>
          </label>

          <div>
            <button
              type="submit"
              disabled={busy}
              className="px-6 py-2.5 bg-[#1E3A34] text-white text-[14px] font-medium rounded-sm cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Saving...' : 'Save Payment Method'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#E5E1D8] rounded-sm divide-y divide-[#E5E1D8]">
        {paymentMethods.map((pm) => (
          <div
            key={pm.id}
            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-[#1A1918]">
                {pm.name}
                <span className="ml-2 font-mono-tabular text-[12px] font-normal text-[#66615A]">
                  {pm.code}
                </span>
                <span
                  className={`ml-2 text-[12px] font-normal ${
                    pm.isEnabled ? 'text-[#1E3A34]' : 'text-[#8B2635]'
                  }`}
                >
                  · {pm.isEnabled ? 'Active' : 'Disabled'}
                </span>
              </p>
              <p className="text-[13px] text-[#66615A] truncate">
                {pm.description}
                {pm.extraFee > 0 ? ` · Fee: ${formatMoney(pm.extraFee, currencySymbol)}` : ''}
                {pm.upiId ? ` · UPI: ${pm.upiId}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onSave({ ...pm, isEnabled: !pm.isEnabled })}
                className="px-3 py-1.5 border border-[#E5E1D8] text-[12px] font-medium rounded-sm hover:border-[#1A1918] cursor-pointer"
              >
                {pm.isEnabled ? 'Disable' : 'Enable'}
              </button>
              <button
                type="button"
                onClick={() => setEditing(pm)}
                className="px-3 py-1.5 bg-[#F2F0EB] hover:bg-[#E5E1D8] text-[12px] font-medium rounded-sm cursor-pointer"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => onDelete(pm.id)}
                className="p-1.5 text-[#8B2635] hover:bg-[#FDF3F2] rounded-sm cursor-pointer"
                aria-label={`Delete ${pm.name}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
