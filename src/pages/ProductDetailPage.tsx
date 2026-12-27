import { useState, useEffect } from 'react';
import { ArrowLeft, ArrowRight, Check, MapPin, Minus, Plus } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatMoney } from '../../shared/types';
import { useLiveLocation } from '../lib/useLiveLocation';
import { ProductVisual } from '../components/ProductVisual';
import { ProductCard } from '../components/ProductCard';

export function ProductDetailPage({ slug }: { slug: string }) {
  const {
    products,
    settings,
    navigate,
    addToCart,
    liveLocation,
    setLiveLocation,
    showToast,
  } = useStore();
  const product = products.find((p) => p.slug === slug);

  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const { locating, error: locError, detectLocation } = useLiveLocation();

  useEffect(() => {
    if (product) {
      setSelectedVariantId(product.variants[0]?.id || 'default');
      setQuantity(1);
    }
  }, [product?.id]);

  if (!product) {
    return (
      <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <h1 className="font-display text-3xl text-[#1A1918]">Product not found</h1>
        <p className="mt-2 text-[15px] text-[#66615A]">
          This product may have been removed or renamed.
        </p>
        <button
          type="button"
          onClick={() => navigate('/menu/shop')}
          className="mt-6 px-6 py-3 bg-[#1E3A34] text-white text-[14px] font-medium rounded-sm cursor-pointer"
        >
          Browse All Products
        </button>
      </div>
    );
  }

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0] || null;
  const variantLabel = activeVariant ? activeVariant.label : 'Standard';
  const unitPrice = product.price + (activeVariant ? activeVariant.priceDelta : 0);
  const availableStock = activeVariant ? activeVariant.stock : product.stock;

  const related = products.filter((p) => p.id !== product.id).slice(0, 3);

  const handleBuyNow = () => {
    addToCart(product, variantLabel, unitPrice, quantity);
    navigate('/checkout');
  };

  const handleDetect = async () => {
    const loc = await detectLocation();
    if (loc) {
      setLiveLocation(loc);
      showToast(`Delivery location pinned: ${loc.city || 'GPS saved'}`, 'success');
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 pb-28 lg:pb-16">
      <button
        type="button"
        onClick={() => navigate('/menu/shop')}
        className="inline-flex items-center gap-1.5 text-[13px] text-[#66615A] hover:text-[#1A1918] mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>All Products</span>
      </button>

      {/* Main Split PDP */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Sticky Gallery Left */}
        <div className="lg:col-span-7 lg:sticky lg:top-24">
          <div className="aspect-[4/3] w-full bg-[#F2F0EB] border border-[#E5E1D8] rounded-sm overflow-hidden">
            <ProductVisual
              src={product.imageUrl}
              alt={product.name}
              category={product.category}
              sku={product.sku}
            />
          </div>
        </div>

        {/* Contiguous Purchase Module Right */}
        <div className="lg:col-span-5 space-y-6">
          <div className="border-b border-[#E5E1D8] pb-5">
            <p className="text-[13px] text-[#66615A]">
              {product.category}
              <span aria-hidden="true" className="mx-1.5">·</span>
              <span className="font-mono-tabular">{product.sku}</span>
            </p>
            <h1 className="mt-2 font-display text-[clamp(1.85rem,3vw,2.5rem)] font-normal leading-[1.12] text-[#1A1918]">
              {product.name}
            </h1>
            <div className="mt-4 flex items-baseline gap-3">
              <span className="font-mono-tabular text-[24px] font-medium text-[#1A1918]">
                {formatMoney(unitPrice, settings.currencySymbol)}
              </span>
              {product.compareAtPrice && product.compareAtPrice > unitPrice && (
                <span className="font-mono-tabular text-[15px] text-[#66615A] line-through">
                  {formatMoney(product.compareAtPrice, settings.currencySymbol)}
                </span>
              )}
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-[#403D38]">
              {product.shortDescription}
            </p>
          </div>

          {/* Variants */}
          {product.variants.length > 0 && (
            <div>
              <p className="text-[13px] font-medium text-[#1A1918] mb-2.5">
                Finish / Option: <span className="text-[#66615A] font-normal">{variantLabel}</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => {
                  const selected = v.id === (activeVariant?.id || '');
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`px-4 py-2.5 text-[13px] font-medium rounded-sm border transition-colors cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'border-[#1E3A34] bg-[#1E3A34] text-[#FAF9F6]'
                          : 'border-[#E5E1D8] bg-white text-[#1A1918] hover:border-[#1A1918]'
                      }`}
                    >
                      {v.label}
                      {v.priceDelta > 0
                        ? ` (+${formatMoney(v.priceDelta, settings.currencySymbol)})`
                        : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity & Availability */}
          <div className="flex items-center justify-between gap-4">
            <div className="inline-flex items-center border border-[#E5E1D8] bg-white rounded-sm">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-11 h-11 flex items-center justify-center hover:bg-[#F2F0EB] text-[#1A1918] cursor-pointer"
                aria-label="Decrease quantity"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-11 text-center font-mono-tabular text-[15px]">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))}
                className="w-11 h-11 flex items-center justify-center hover:bg-[#F2F0EB] text-[#1A1918] cursor-pointer"
                aria-label="Increase quantity"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[13px] text-[#66615A]">
              {availableStock > 0 ? `${availableStock} available to ship` : 'Currently sold out'}
            </p>
          </div>

          {/* Primary Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              disabled={availableStock <= 0}
              onClick={() => addToCart(product, variantLabel, unitPrice, quantity)}
              className="py-3.5 px-5 border border-[#1E3A34] text-[#1E3A34] hover:bg-[#F2F0EB] text-[14px] font-medium rounded-sm transition-colors cursor-pointer disabled:opacity-50"
            >
              Add to Bag
            </button>
            <button
              type="button"
              disabled={availableStock <= 0}
              onClick={handleBuyNow}
              className="py-3.5 px-5 bg-[#1E3A34] hover:bg-[#152925] text-[#FAF9F6] text-[14px] font-medium rounded-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <span>Next: Payment Method</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Live Location Delivery Check */}
          <div className="p-4 bg-[#F2F0EB] border border-[#E5E1D8] rounded-sm space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-[13px] font-medium text-[#1A1918]">
                <MapPin className="w-4 h-4 text-[#1E3A34] shrink-0" />
                <span>Live Location Delivery</span>
              </div>
              <button
                type="button"
                onClick={handleDetect}
                disabled={locating}
                className="text-[12px] font-medium text-[#1E3A34] underline underline-offset-4 hover:text-[#152925] cursor-pointer disabled:opacity-60"
              >
                {locating ? 'Detecting...' : liveLocation ? 'Update pin' : 'Detect now'}
              </button>
            </div>
            {liveLocation ? (
              <div className="text-[13px] text-[#403D38] space-y-0.5">
                <p>
                  Estimated delivery to <strong>{liveLocation.city || 'your area'}</strong>: {product.deliveryDays}
                </p>
                <p className="font-mono-tabular text-[11px] text-[#66615A]">
                  {liveLocation.lat.toFixed(5)}, {liveLocation.lng.toFixed(5)}
                </p>
              </div>
            ) : (
              <p className="text-[13px] text-[#66615A]">
                Estimated nationwide dispatch: {product.deliveryDays}. Free shipping above{' '}
                {formatMoney(settings.freeShippingThreshold, settings.currencySymbol)}.
              </p>
            )}
            {locError && <p className="text-[12px] text-[#8B2635]">{locError}</p>}
          </div>

          {/* Full Story & Specifications */}
          <div className="space-y-5 pt-2 border-t border-[#E5E1D8]">
            <div>
              <h2 className="font-sans text-[14px] font-semibold text-[#1A1918] mb-2">
                About this piece
              </h2>
              <p className="text-[14px] leading-[1.7] text-[#403D38]">{product.description}</p>
            </div>

            {product.highlights.length > 0 && (
              <ul className="space-y-2 text-[14px] text-[#403D38]">
                {product.highlights.map((h, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#1E3A34] shrink-0 mt-0.5" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            )}

            <dl className="divide-y divide-[#E5E1D8] border-y border-[#E5E1D8] text-[13px]">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#66615A]">Material</dt>
                <dd className="text-[#1A1918] text-right">{product.material || 'Mixed studio material'}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#66615A]">Dimensions</dt>
                <dd className="text-[#1A1918] text-right">{product.dimensions || 'Standard'}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#66615A]">Packed Weight</dt>
                <dd className="font-mono-tabular text-[#1A1918] text-right">
                  {product.weightGrams} g
                </dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-[#66615A]">Cash on Delivery</dt>
                <dd className="text-[#1A1918] text-right">Available (admin controlled)</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-20 pt-14 border-t border-[#E5E1D8]">
          <h2 className="font-display text-2xl sm:text-3xl text-[#1A1918] mb-8">
            Pair With
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-12">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      {/* Mobile Sticky Quick Buy Bar (slim <= 64px) */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FAF9F6]/95 backdrop-blur-sm border-t border-[#E5E1D8] px-4 py-2.5 flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] text-[#66615A] truncate max-w-[140px]">{variantLabel}</p>
          <p className="font-mono-tabular text-[15px] font-semibold text-[#1A1918]">
            {formatMoney(unitPrice, settings.currencySymbol)}
          </p>
        </div>
        <button
          type="button"
          disabled={availableStock <= 0}
          onClick={handleBuyNow}
          className="px-5 py-2.5 bg-[#1E3A34] text-white text-[13px] font-medium rounded-sm whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
        >
          Buy · Payment Page
        </button>
      </div>
    </div>
  );
}
