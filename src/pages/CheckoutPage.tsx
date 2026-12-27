import { useState, useEffect } from 'react';
import { ArrowLeft, MapPin, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api } from '../lib/api';
import { useLiveLocation } from '../lib/useLiveLocation';
import { formatMoney } from '../../shared/types';
import { ProductVisual } from '../components/ProductVisual';

export function CheckoutPage() {
  const {
    cart,
    cartSubtotal,
    clearCart,
    paymentMethods,
    settings,
    customer,
    customerToken,
    liveLocation,
    setLiveLocation,
    setLastOrder,
    navigate,
    showToast,
  } = useStore();

  const { locating, error: locError, detectLocation } = useLiveLocation();

  const [customerName, setCustomerName] = useState(customer?.fullName || '');
  const [customerEmail, setCustomerEmail] = useState(customer?.email || '');
  const [customerPhone, setCustomerPhone] = useState(customer?.phone || '');
  const [shippingAddress, setShippingAddress] = useState(
    customer?.addressLine || liveLocation?.address || ''
  );
  const [city, setCity] = useState(customer?.city || liveLocation?.city || '');
  const [stateRegion, setStateRegion] = useState(
    customer?.stateRegion || liveLocation?.stateRegion || ''
  );
  const [postalCode, setPostalCode] = useState(
    customer?.postalCode || liveLocation?.postalCode || ''
  );
  const [country, setCountry] = useState(customer?.country || liveLocation?.country || 'India');
  const [landmark, setLandmark] = useState(customer?.landmark || '');
  const [notes, setNotes] = useState('');

  const [selectedPaymentId, setSelectedPaymentId] = useState<string>(
    paymentMethods[0]?.id || ''
  );
  const [paymentReference, setPaymentReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedPaymentId && paymentMethods.length > 0) {
      setSelectedPaymentId(paymentMethods[0].id);
    }
  }, [paymentMethods, selectedPaymentId]);

  const handleUseLiveLocation = async () => {
    const loc = await detectLocation();
    if (!loc) return;
    setLiveLocation(loc);
    setShippingAddress(loc.address);
    if (loc.city) setCity(loc.city);
    if (loc.stateRegion) setStateRegion(loc.stateRegion);
    if (loc.postalCode) setPostalCode(loc.postalCode);
    if (loc.country) setCountry(loc.country);
    showToast('Live location applied to shipping address.', 'success');
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-[760px] mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <h1 className="font-display text-3xl text-[#1A1918]">Your bag is empty</h1>
        <p className="mt-3 text-[15px] text-[#66615A]">
          Select a product first to proceed to the payment method page.
        </p>
        <button
          type="button"
          onClick={() => navigate('/menu/shop')}
          className="mt-6 px-6 py-3 bg-[#1E3A34] text-white text-[14px] font-medium rounded-sm cursor-pointer"
        >
          Browse Shop
        </button>
      </div>
    );
  }

  const activePayment = paymentMethods.find((m) => m.id === selectedPaymentId) || paymentMethods[0];
  const shippingFee =
    cartSubtotal >= settings.freeShippingThreshold ? 0 : settings.standardShippingFee;
  const paymentFee = activePayment ? Math.max(0, activePayment.extraFee || 0) : 0;
  const orderTotal = cartSubtotal + shippingFee + paymentFee;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!activePayment) {
      setFormError('No active payment method is currently available.');
      return;
    }

    if (!customerName.trim() || !customerPhone.trim() || !shippingAddress.trim() || !city.trim() || !postalCode.trim()) {
      setFormError('Please fill in your name, phone, street address, city, and postal code.');
      return;
    }

    setSubmitting(true);
    try {
      const { order } = await api.createOrder(
        {
          items: cart.map((item) => ({
            productId: item.productId,
            variantLabel: item.variantLabel,
            quantity: item.quantity,
          })),
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          shippingAddress: shippingAddress.trim(),
          city: city.trim(),
          stateRegion: stateRegion.trim(),
          postalCode: postalCode.trim(),
          country: country.trim() || 'India',
          landmark: landmark.trim(),
          liveLat: liveLocation?.lat ?? customer?.liveLat ?? null,
          liveLng: liveLocation?.lng ?? customer?.liveLng ?? null,
          liveAddress: liveLocation?.address ?? customer?.liveAddress ?? '',
          paymentMethodId: activePayment.id,
          paymentReference: paymentReference.trim(),
          notes: notes.trim(),
        },
        customerToken
      );

      setLastOrder(order);
      clearCart();
      showToast(`Order ${order.orderNumber} placed successfully.`, 'success');
      navigate(`/thank-you/${order.orderNumber}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <button
        type="button"
        onClick={() => navigate('/menu/shop')}
        className="inline-flex items-center gap-1.5 text-[13px] text-[#66615A] hover:text-[#1A1918] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Continue Shopping</span>
      </button>

      <div className="mb-8 border-b border-[#E5E1D8] pb-5">
        <p className="text-[13px] text-[#66615A]">Step 2 of 2 · Secure Checkout</p>
        <h1 className="mt-1 font-display text-[30px] sm:text-[38px] font-normal text-[#1A1918]">
          Delivery &amp; Payment Method
        </h1>
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Left: Delivery + Live Location + Payment Methods */}
        <div className="lg:col-span-7 space-y-10">
          {/* 1. Delivery Details */}
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-2xl text-[#1A1918]">01. Customer &amp; Live Location</h2>
              <button
                type="button"
                onClick={handleUseLiveLocation}
                disabled={locating}
                className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#1E3A34] text-[#1E3A34] hover:bg-[#F2F0EB] text-[13px] font-medium rounded-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                <MapPin className="w-4 h-4" />
                <span>{locating ? 'Detecting GPS...' : 'Detect Live Location'}</span>
              </button>
            </div>

            {locError && <p className="text-[13px] text-[#8B2635]">{locError}</p>}

            {liveLocation && (
              <div className="p-3.5 bg-[#F2F0EB] border border-[#E5E1D8] rounded-sm text-[13px]">
                <p className="font-medium text-[#1A1918]">Live GPS Pin Attached to Label</p>
                <p className="font-mono-tabular text-[12px] text-[#66615A] mt-0.5">
                  {liveLocation.lat.toFixed(5)}, {liveLocation.lng.toFixed(5)}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-[13px] font-medium text-[#1A1918]">Full Name *</span>
                <input
                  required
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Rohan Kulkarni"
                  className="w-full h-11 px-3.5 bg-white border border-[#E5E1D8] rounded-sm text-[14px] focus:border-[#1E3A34] focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-[13px] font-medium text-[#1A1918]">Phone Number *</span>
                <input
                  required
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full h-11 px-3.5 bg-white border border-[#E5E1D8] rounded-sm text-[14px] focus:border-[#1E3A34] focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-[13px] font-medium text-[#1A1918]">Email Address</span>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="you@example.com (for order receipt)"
                  className="w-full h-11 px-3.5 bg-white border border-[#E5E1D8] rounded-sm text-[14px] focus:border-[#1E3A34] focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-[13px] font-medium text-[#1A1918]">Street Address *</span>
                <textarea
                  required
                  rows={2}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="House / Flat number, street, area"
                  className="w-full p-3.5 bg-white border border-[#E5E1D8] rounded-sm text-[14px] focus:border-[#1E3A34] focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-[13px] font-medium text-[#1A1918]">City *</span>
                <input
                  required
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full h-11 px-3.5 bg-white border border-[#E5E1D8] rounded-sm text-[14px] focus:border-[#1E3A34] focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-[13px] font-medium text-[#1A1918]">State / Region</span>
                <input
                  type="text"
                  value={stateRegion}
                  onChange={(e) => setStateRegion(e.target.value)}
                  className="w-full h-11 px-3.5 bg-white border border-[#E5E1D8] rounded-sm text-[14px] focus:border-[#1E3A34] focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-[13px] font-medium text-[#1A1918]">Postal / PIN Code *</span>
                <input
                  required
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="w-full h-11 px-3.5 bg-white border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular focus:border-[#1E3A34] focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-[13px] font-medium text-[#1A1918]">Landmark (Optional)</span>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  placeholder="Near park / gate"
                  className="w-full h-11 px-3.5 bg-white border border-[#E5E1D8] rounded-sm text-[14px] focus:border-[#1E3A34] focus:outline-none"
                />
              </label>
            </div>
          </section>

          {/* 2. Admin-Controlled Payment Methods */}
          <section className="space-y-4 pt-6 border-t border-[#E5E1D8]">
            <div>
              <h2 className="font-display text-2xl text-[#1A1918]">02. Select Payment Method</h2>
              <p className="text-[13px] text-[#66615A] mt-1">
                All active payment methods below are configured directly by the store admin.
              </p>
            </div>

            {paymentMethods.length === 0 ? (
              <p className="p-4 border border-[#E5E1D8] bg-white text-[14px] text-[#8B2635]">
                No payment methods are currently enabled. Enable one inside the Admin Panel.
              </p>
            ) : (
              <div className="space-y-3">
                {paymentMethods.map((method) => {
                  const selected = method.id === activePayment?.id;
                  const belowMin = cartSubtotal < method.minOrderAmount;
                  return (
                    <div
                      key={method.id}
                      onClick={() => !belowMin && setSelectedPaymentId(method.id)}
                      className={`p-5 rounded-sm border transition-colors ${
                        belowMin
                          ? 'opacity-55 bg-[#F2F0EB] border-[#E5E1D8] cursor-not-allowed'
                          : selected
                            ? 'border-[#1E3A34] bg-white cursor-pointer'
                            : 'border-[#E5E1D8] bg-white hover:border-[#1A1918] cursor-pointer'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3">
                          <input
                            type="radio"
                            name="paymentMethod"
                            checked={selected}
                            disabled={belowMin}
                            onChange={() => setSelectedPaymentId(method.id)}
                            className="mt-1 accent-[#1E3A34]"
                          />
                          <div>
                            <p className="text-[15px] font-semibold text-[#1A1918]">
                              {method.name}
                            </p>
                            <p className="text-[13px] text-[#66615A] mt-0.5">
                              {method.description}
                            </p>
                            {belowMin && (
                              <p className="text-[12px] text-[#8B2635] mt-1">
                                Minimum order {formatMoney(method.minOrderAmount, settings.currencySymbol)} required.
                              </p>
                            )}
                          </div>
                        </div>
                        <span className="font-mono-tabular text-[13px] font-medium text-[#1A1918] shrink-0">
                          {method.extraFee > 0
                            ? `+${formatMoney(method.extraFee, settings.currencySymbol)}`
                            : 'No fee'}
                        </span>
                      </div>

                      {selected && (
                        <div className="mt-4 pt-4 border-t border-[#E5E1D8] space-y-3 text-[13px] text-[#403D38]">
                          {method.instructions && <p>{method.instructions}</p>}

                          {method.upiId && (
                            <div className="p-3 bg-[#FAF9F6] border border-[#E5E1D8] rounded-sm font-mono-tabular">
                              UPI ID: <strong className="text-[#1A1918]">{method.upiId}</strong>
                              {method.accountHolder && ` · ${method.accountHolder}`}
                            </div>
                          )}

                          {method.accountNumber && (
                            <div className="p-3 bg-[#FAF9F6] border border-[#E5E1D8] rounded-sm space-y-1 font-mono-tabular">
                              <p>Account Holder: {method.accountHolder}</p>
                              <p>Bank: {method.bankName}</p>
                              <p>Account No: {method.accountNumber}</p>
                              <p>IFSC / Routing: {method.ifscOrRouting}</p>
                            </div>
                          )}

                          {(method.type === 'upi' || method.type === 'bank' || method.type === 'wallet') && (
                            <label className="block space-y-1">
                              <span className="text-[12px] font-medium text-[#1A1918]">
                                Transaction / UTR Reference ID (optional now, recommended for faster dispatch)
                              </span>
                              <input
                                type="text"
                                value={paymentReference}
                                onChange={(e) => setPaymentReference(e.target.value)}
                                placeholder="e.g. 436108294712"
                                className="w-full h-10 px-3 bg-white border border-[#E5E1D8] rounded-sm text-[13px] font-mono-tabular focus:border-[#1E3A34] focus:outline-none"
                              />
                            </label>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <label className="block space-y-1.5 pt-2">
              <span className="text-[13px] font-medium text-[#1A1918]">Delivery Notes (Optional)</span>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Gate code, call timing, or gift note"
                className="w-full h-11 px-3.5 bg-white border border-[#E5E1D8] rounded-sm text-[14px] focus:border-[#1E3A34] focus:outline-none"
              />
            </label>
          </section>
        </div>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#E5E1D8] rounded-sm p-6 space-y-5">
          <h2 className="font-display text-2xl text-[#1A1918]">Order Summary</h2>

          <div className="divide-y divide-[#E5E1D8] border-y border-[#E5E1D8] max-h-[300px] overflow-y-auto">
            {cart.map((item) => (
              <div key={item.key} className="py-3.5 flex items-center gap-3.5">
                <div className="w-14 h-14 bg-[#F2F0EB] border border-[#E5E1D8] rounded-sm overflow-hidden shrink-0">
                  <ProductVisual src={item.imageUrl} alt={item.name} sku={item.sku} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[14px] font-semibold text-[#1A1918] truncate">{item.name}</p>
                  <p className="text-[12px] text-[#66615A]">
                    {item.variantLabel} × {item.quantity}
                  </p>
                </div>
                <span className="font-mono-tabular text-[14px] text-[#1A1918] shrink-0">
                  {formatMoney(item.unitPrice * item.quantity, settings.currencySymbol)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-2 text-[14px]">
            <div className="flex justify-between text-[#66615A]">
              <span>Subtotal</span>
              <span className="font-mono-tabular text-[#1A1918]">
                {formatMoney(cartSubtotal, settings.currencySymbol)}
              </span>
            </div>
            <div className="flex justify-between text-[#66615A]">
              <span>Shipping</span>
              <span className="font-mono-tabular text-[#1A1918]">
                {shippingFee === 0 ? 'Free' : formatMoney(shippingFee, settings.currencySymbol)}
              </span>
            </div>
            {paymentFee > 0 && (
              <div className="flex justify-between text-[#66615A]">
                <span>Payment Fee</span>
                <span className="font-mono-tabular text-[#1A1918]">
                  {formatMoney(paymentFee, settings.currencySymbol)}
                </span>
              </div>
            )}
            <div className="flex justify-between pt-3 border-t border-[#E5E1D8] text-[16px] font-semibold text-[#1A1918]">
              <span>Total</span>
              <span className="font-mono-tabular">
                {formatMoney(orderTotal, settings.currencySymbol)}
              </span>
            </div>
          </div>

          {formError && (
            <p className="p-3 bg-[#FDF3F2] border border-[#E5B8B3] text-[#8B2635] text-[13px] rounded-sm">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || paymentMethods.length === 0}
            className="w-full py-3.5 px-5 bg-[#1E3A34] hover:bg-[#152925] text-[#FAF9F6] text-[14px] font-medium rounded-sm transition-colors cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'Confirming Order...' : 'Place Order'}
          </button>

          <p className="text-[12px] text-[#66615A] flex items-center justify-center gap-1.5 text-center">
            <ShieldCheck className="w-4 h-4 text-[#1E3A34] shrink-0" />
            <span>Totals are verified on the server before saving your order.</span>
          </p>
        </aside>
      </form>
    </div>
  );
}
