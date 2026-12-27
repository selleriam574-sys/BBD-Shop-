import { Minus, Plus, Trash2, X, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatMoney } from '../../shared/types';
import { ProductVisual } from './ProductVisual';

export function CartDrawer() {
  const {
    bagOpen,
    setBagOpen,
    cart,
    cartSubtotal,
    updateCartQuantity,
    removeFromCart,
    settings,
    navigate,
  } = useStore();

  if (!bagOpen) return null;

  const remainingForFree = Math.max(0, settings.freeShippingThreshold - cartSubtotal);
  const shippingFee = cartSubtotal === 0 || remainingForFree === 0 ? 0 : settings.standardShippingFee;

  return (
    <div className="fixed inset-0 z-50 no-print flex justify-end">
      <div
        className="fixed inset-0 bg-[#1A1918]/45"
        onClick={() => setBagOpen(false)}
        aria-hidden="true"
      />
      <aside
        className="relative w-full max-w-md bg-[#FAF9F6] h-full flex flex-col border-l border-[#E5E1D8]"
        aria-label="Shopping bag"
      >
        <div className="h-16 px-6 border-b border-[#E5E1D8] flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-[#1A1918]">
            Shopping Bag
          </h2>
          <button
            type="button"
            onClick={() => setBagOpen(false)}
            className="p-2 -mr-2 text-[#66615A] hover:text-[#1A1918] cursor-pointer"
            aria-label="Close shopping bag"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <p className="font-display text-xl text-[#1A1918]">Your bag is empty</p>
            <p className="mt-2 text-[14px] text-[#66615A] max-w-xs">
              Explore stoneware ceramics, lighting, and daily essentials to add items to your order.
            </p>
            <button
              type="button"
              onClick={() => {
                setBagOpen(false);
                navigate('/menu/shop');
              }}
              className="mt-6 px-6 py-3 bg-[#1E3A34] hover:bg-[#152925] text-[#FAF9F6] text-[14px] font-medium rounded-sm transition-colors cursor-pointer"
            >
              Browse Shop
            </button>
          </div>
        ) : (
          <>
            <div className="px-6 py-3 bg-[#F2F0EB] border-b border-[#E5E1D8] text-[13px] text-[#1A1918]">
              {remainingForFree === 0 ? (
                <span>Complimentary insured shipping unlocked on this order.</span>
              ) : (
                <span>
                  Add <strong className="font-mono-tabular">{formatMoney(remainingForFree, settings.currencySymbol)}</strong> more for complimentary shipping.
                </span>
              )}
            </div>

            <div className="flex-1 overflow-y-auto px-6 divide-y divide-[#E5E1D8]">
              {cart.map((item) => (
                <div key={item.key} className="py-5 flex gap-4">
                  <button
                    type="button"
                    onClick={() => navigate(`/products/${item.slug}`)}
                    className="w-20 h-20 bg-[#F2F0EB] shrink-0 overflow-hidden rounded-sm border border-[#E5E1D8] cursor-pointer"
                  >
                    <ProductVisual
                      src={item.imageUrl}
                      alt={item.name}
                      sku={item.sku}
                      className="w-full h-full"
                    />
                  </button>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => navigate(`/products/${item.slug}`)}
                          className="text-left text-[15px] font-semibold text-[#1A1918] hover:text-[#1E3A34] truncate block w-full cursor-pointer"
                        >
                          {item.name}
                        </button>
                        <p className="text-[12px] text-[#66615A] mt-0.5">
                          {item.variantLabel} · <span className="font-mono-tabular">{item.sku}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.key)}
                        className="p-1 text-[#66615A] hover:text-[#8B2635] cursor-pointer"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#E5E1D8] bg-white rounded-sm">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.key, item.quantity - 1)}
                          className="w-8 h-8 flex items-center justify-center text-[#1A1918] hover:bg-[#F2F0EB] cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center text-[13px] font-mono-tabular">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.key, item.quantity + 1)}
                          className="w-8 h-8 flex items-center justify-center text-[#1A1918] hover:bg-[#F2F0EB] cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-[14px] font-semibold font-mono-tabular text-[#1A1918]">
                        {formatMoney(item.unitPrice * item.quantity, settings.currencySymbol)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-6 border-t border-[#E5E1D8] bg-white space-y-4">
              <div className="space-y-1.5 text-[14px]">
                <div className="flex justify-between text-[#66615A]">
                  <span>Subtotal</span>
                  <span className="font-mono-tabular text-[#1A1918]">
                    {formatMoney(cartSubtotal, settings.currencySymbol)}
                  </span>
                </div>
                <div className="flex justify-between text-[#66615A]">
                  <span>Estimated Shipping</span>
                  <span className="font-mono-tabular text-[#1A1918]">
                    {shippingFee === 0 ? 'Free' : formatMoney(shippingFee, settings.currencySymbol)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/checkout')}
                className="w-full py-3.5 px-5 bg-[#1E3A34] hover:bg-[#152925] text-[#FAF9F6] text-[14px] font-medium rounded-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>Next: Payment Method</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
