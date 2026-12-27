import { useState, useEffect } from 'react';
import { CheckCircle2, MapPin, Printer, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api } from '../lib/api';
import { formatMoney, type Order } from '../../shared/types';
import { ShippingLabelModal } from '../components/ShippingLabelModal';

export function ThankYouPage({ orderNumber }: { orderNumber: string }) {
  const { lastOrder, settings, navigate } = useStore();
  const [order, setOrder] = useState<Order | null>(
    lastOrder && lastOrder.orderNumber === orderNumber ? lastOrder : null
  );
  const [loading, setLoading] = useState(!order);
  const [labelOpen, setLabelOpen] = useState(false);

  useEffect(() => {
    if (order && order.orderNumber === orderNumber) return;
    setLoading(true);
    api
      .getOrder(orderNumber)
      .then((res) => setOrder(res.order))
      .catch(() => setOrder(null))
      .finally(() => setLoading(false));
  }, [orderNumber]);

  if (loading) {
    return (
      <div className="max-w-[820px] mx-auto px-4 py-20 text-center text-[#66615A]">
        Loading order confirmation...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-[820px] mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl text-[#1A1918]">Order receipt not found</h1>
        <p className="mt-2 text-[15px] text-[#66615A]">
          Double-check your order number or browse your profile for past orders.
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-6 px-6 py-3 bg-[#1E3A34] text-white text-[14px] font-medium rounded-sm cursor-pointer"
        >
          Back to Home
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[860px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      <div className="text-center space-y-3 border-b border-[#E5E1D8] pb-10">
        <CheckCircle2 className="w-11 h-11 text-[#1E3A34] mx-auto" strokeWidth={1.5} />
        <p className="text-[13px] text-[#66615A]">Order Confirmed</p>
        <h1 className="font-display text-[clamp(2rem,3.6vw,3rem)] font-normal text-[#1A1918]">
          Thank you, {order.customerName.split(' ')[0]}.
        </h1>
        <p className="text-[15px] text-[#66615A] max-w-md mx-auto">
          Your order is saved and ready for packing. Use the order number below to track dispatch or print your receipt label.
        </p>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13px] font-mono-tabular text-[#1A1918]">
          <span>Order: <strong>{order.orderNumber}</strong></span>
          <span>Tracking: <strong>{order.trackingNumber}</strong></span>
          <span>Status: <strong className="capitalize">{order.orderStatus}</strong></span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-2">
          <h2 className="font-sans text-[13px] font-semibold text-[#66615A]">
            Delivery Details
          </h2>
          <p className="text-[15px] font-semibold text-[#1A1918]">{order.customerName}</p>
          <p className="text-[14px] text-[#403D38] leading-relaxed">
            {order.shippingAddress}
            <br />
            {order.city}, {order.stateRegion} {order.postalCode}
            <br />
            {order.country}
          </p>
          <p className="font-mono-tabular text-[13px] text-[#1A1918]">{order.customerPhone}</p>
          {order.liveLat !== null && order.liveLng !== null && (
            <p className="text-[12px] text-[#1E3A34] inline-flex items-center gap-1.5 pt-1 font-mono-tabular">
              <MapPin className="w-3.5 h-3.5" />
              <span>
                Pinned GPS: {order.liveLat.toFixed(5)}, {order.liveLng.toFixed(5)}
              </span>
            </p>
          )}
        </div>

        <div className="space-y-2">
          <h2 className="font-sans text-[13px] font-semibold text-[#66615A]">
            Payment Method
          </h2>
          <p className="text-[15px] font-semibold text-[#1A1918]">{order.paymentMethodName}</p>
          <p className="text-[14px] text-[#403D38] capitalize">
            Status: {order.paymentStatus.replace('_', ' ')}
          </p>
          {order.paymentReference && (
            <p className="text-[13px] font-mono-tabular text-[#66615A]">
              Reference: {order.paymentReference}
            </p>
          )}
          <p className="text-[13px] text-[#66615A] pt-1">
            Placed on {new Date(order.createdAt).toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Itemized Receipt */}
      <div className="bg-white border border-[#E5E1D8] rounded-sm overflow-hidden">
        <div className="px-6 py-4 bg-[#F2F0EB] border-b border-[#E5E1D8] flex items-center justify-between">
          <h2 className="font-sans text-[14px] font-semibold text-[#1A1918]">Order Summary</h2>
          <span className="font-mono-tabular text-[12px] text-[#66615A]">
            {order.items.length} {order.items.length === 1 ? 'line item' : 'line items'}
          </span>
        </div>
        <div className="divide-y divide-[#E5E1D8] px-6">
          {order.items.map((item, idx) => (
            <div key={idx} className="py-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-[15px] font-semibold text-[#1A1918]">{item.name}</p>
                <p className="text-[12px] text-[#66615A]">
                  {item.variantLabel} · Qty {item.quantity} ·{' '}
                  <span className="font-mono-tabular">{item.sku}</span>
                </p>
              </div>
              <span className="font-mono-tabular text-[14px] font-medium text-[#1A1918]">
                {formatMoney(item.unitPrice * item.quantity, settings.currencySymbol)}
              </span>
            </div>
          ))}
        </div>
        <div className="px-6 py-4 bg-[#FAF9F6] border-t border-[#E5E1D8] space-y-1.5 text-[14px]">
          <div className="flex justify-between text-[#66615A]">
            <span>Subtotal</span>
            <span className="font-mono-tabular text-[#1A1918]">
              {formatMoney(order.subtotal, settings.currencySymbol)}
            </span>
          </div>
          <div className="flex justify-between text-[#66615A]">
            <span>Shipping</span>
            <span className="font-mono-tabular text-[#1A1918]">
              {order.shippingFee === 0 ? 'Free' : formatMoney(order.shippingFee, settings.currencySymbol)}
            </span>
          </div>
          {order.paymentFee > 0 && (
            <div className="flex justify-between text-[#66615A]">
              <span>Payment Fee</span>
              <span className="font-mono-tabular text-[#1A1918]">
                {formatMoney(order.paymentFee, settings.currencySymbol)}
              </span>
            </div>
          )}
          <div className="flex justify-between pt-2 border-t border-[#E5E1D8] text-[16px] font-semibold text-[#1A1918]">
            <span>Total</span>
            <span className="font-mono-tabular">
              {formatMoney(order.total, settings.currencySymbol)}
            </span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => setLabelOpen(true)}
          className="px-5 py-3 border border-[#E5E1D8] bg-white hover:border-[#1A1918] text-[#1A1918] text-[14px] font-medium rounded-sm inline-flex items-center gap-2 cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>Print Order Label</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('/profile')}
          className="px-5 py-3 border border-[#E5E1D8] bg-white hover:border-[#1A1918] text-[#1A1918] text-[14px] font-medium rounded-sm cursor-pointer"
        >
          Customer Profile
        </button>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-6 py-3 bg-[#1E3A34] hover:bg-[#152925] text-[#FAF9F6] text-[14px] font-medium rounded-sm inline-flex items-center gap-2 cursor-pointer"
        >
          <span>Continue Shopping</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {labelOpen && (
        <ShippingLabelModal
          order={order}
          settings={settings}
          onClose={() => setLabelOpen(false)}
        />
      )}
    </div>
  );
}
