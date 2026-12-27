import { Printer, X } from 'lucide-react';
import { formatMoney, type Order, type StoreSettings } from '../../shared/types';

function BarcodeSvg({ value }: { value: string }) {
  const chars = value.split('');
  const bars: Array<{ x: number; w: number }> = [];
  let cursor = 6;
  chars.forEach((ch, idx) => {
    const code = ch.charCodeAt(0) + idx * 7;
    const pattern = [
      (code % 3) + 1,
      ((code >> 2) % 2) + 1,
      ((code >> 3) % 3) + 1,
      1,
    ];
    pattern.forEach((w, pIdx) => {
      if (pIdx % 2 === 0) bars.push({ x: cursor, w: w * 1.4 });
      cursor += w * 1.8;
    });
  });

  return (
    <svg
      viewBox={`0 0 ${cursor + 6} 48`}
      className="w-full max-w-[260px] h-12 mx-auto"
      role="img"
      aria-label={`Barcode for ${value}`}
    >
      <rect x="0" y="0" width={cursor + 6} height="48" fill="#FFFFFF" />
      {bars.map((b, i) => (
        <rect key={i} x={b.x} y="4" width={b.w} height="34" fill="#000000" />
      ))}
    </svg>
  );
}

export function ShippingLabelModal({
  order,
  settings,
  onClose,
}: {
  order: Order;
  settings: StoreSettings;
  onClose: () => void;
}) {
  const totalWeightGrams = order.items.reduce(
    (sum, item) => sum + (item.weightGrams || 400) * item.quantity,
    0
  );
  const weightKg = (totalWeightGrams / 1000).toFixed(2);
  const isCod = order.paymentMethodCode.toUpperCase() === 'COD';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1918]/50 overflow-y-auto">
      <div className="w-full max-w-[560px] bg-white rounded-md shadow-2xl border border-[#E5E1D8] overflow-hidden">
        <div className="no-print px-5 py-3.5 border-b border-[#E5E1D8] bg-[#FAF9F6] flex items-center justify-between gap-4">
          <div>
            <h3 className="font-sans text-[15px] font-semibold text-[#1A1918]">
              Printable Shipping Label
            </h3>
            <p className="text-[12px] text-[#66615A]">
              Formatted for 4×6 thermal printers and standard A4 sheets.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1E3A34] hover:bg-[#152925] text-white text-[13px] font-medium rounded-sm cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print Label</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-[#66615A] hover:text-[#1A1918] cursor-pointer"
              aria-label="Close shipping label"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6">
          <div className="print-only-area border-2 border-[#1A1918] bg-white text-[#1A1918] p-5 space-y-4">
            {/* Top Header */}
            <div className="flex items-start justify-between border-b-2 border-[#1A1918] pb-3">
              <div>
                <p className="font-display text-2xl font-semibold leading-none">
                  {settings.storeName}
                </p>
                <p className="text-[11px] uppercase tracking-[0.12em] mt-1">
                  Express Parcel Dispatch Label
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono-tabular text-[13px] font-semibold">
                  {isCod ? 'COLLECT COD' : 'PREPAID'}
                </p>
                <p className="font-mono-tabular text-[18px] font-bold">
                  {isCod ? formatMoney(order.total, settings.currencySymbol) : 'PAID / VERIFY'}
                </p>
              </div>
            </div>

            {/* Barcode */}
            <div className="text-center border-b border-[#1A1918] pb-3">
              <BarcodeSvg value={order.trackingNumber} />
              <p className="font-mono-tabular text-[13px] font-medium tracking-[0.08em]">
                {order.trackingNumber}
              </p>
              <p className="text-[11px] font-mono-tabular text-[#444] mt-0.5">
                Order: {order.orderNumber} · Date: {new Date(order.createdAt).toLocaleDateString('en-IN')}
              </p>
            </div>

            {/* Ship To */}
            <div className="border-b border-[#1A1918] pb-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#444]">
                Deliver To (Recipient)
              </p>
              <p className="text-[17px] font-bold mt-1">{order.customerName}</p>
              <p className="text-[13px] leading-snug mt-0.5">{order.shippingAddress}</p>
              {order.landmark && (
                <p className="text-[12px] text-[#333]">Landmark: {order.landmark}</p>
              )}
              <p className="text-[13px] font-semibold mt-0.5">
                {order.city}, {order.stateRegion} – {order.postalCode}
              </p>
              <p className="text-[12px]">{order.country}</p>
              <p className="font-mono-tabular text-[13px] font-semibold mt-1">
                Phone: {order.customerPhone}
              </p>
              {order.liveLat !== null && order.liveLng !== null && (
                <p className="font-mono-tabular text-[11px] mt-1.5 bg-[#F2F0EB] px-2 py-1 border border-[#1A1918]/30 inline-block">
                  GPS Pin: {order.liveLat.toFixed(5)}, {order.liveLng.toFixed(5)}
                </p>
              )}
            </div>

            {/* Manifest */}
            <div className="border-b border-[#1A1918] pb-3">
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#444]">
                  Contents Manifest
                </p>
                <p className="font-mono-tabular text-[11px]">Weight: {weightKg} kg</p>
              </div>
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="border-b border-[#1A1918]/40 text-left">
                    <th className="py-1 font-semibold">Item / SKU</th>
                    <th className="py-1 text-center font-semibold w-12">Qty</th>
                    <th className="py-1 text-right font-semibold w-20">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item, idx) => (
                    <tr key={`${item.sku}-${idx}`} className="border-b border-[#1A1918]/15">
                      <td className="py-1">
                        {item.name} ({item.variantLabel})
                        <span className="block font-mono-tabular text-[10px] text-[#555]">
                          {item.sku}
                        </span>
                      </td>
                      <td className="py-1 text-center font-mono-tabular">{item.quantity}</td>
                      <td className="py-1 text-right font-mono-tabular">
                        {formatMoney(item.unitPrice * item.quantity, settings.currencySymbol)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-2 flex items-center justify-between text-[12px] font-semibold">
                <span>Payment: {order.paymentMethodName}</span>
                <span className="font-mono-tabular">
                  Total: {formatMoney(order.total, settings.currencySymbol)}
                </span>
              </div>
            </div>

            {/* Ship From */}
            <div className="flex items-end justify-between text-[11px] leading-snug">
              <div>
                <p className="font-semibold uppercase tracking-[0.1em] text-[#444]">Return Address (From)</p>
                <p className="font-semibold mt-0.5">{settings.senderName}</p>
                <p>{settings.senderAddress}</p>
                <p>
                  {settings.senderCity} – {settings.senderPostal}
                </p>
                <p className="font-mono-tabular">Tel: {settings.senderPhone}</p>
              </div>
              <div className="text-right font-mono-tabular text-[10px] text-[#444]">
                Handle with care
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
