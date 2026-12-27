import { useState } from 'react';
import { ArrowRight, MapPin } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useLiveLocation } from '../lib/useLiveLocation';
import { ProductCard } from '../components/ProductCard';

const HERO_IMG = '/src/assets/images/hero_solis_living_1798357607571.jpg';

export function HomePage() {
  const {
    products,
    menuItems,
    settings,
    navigate,
    liveLocation,
    setLiveLocation,
    showToast,
  } = useStore();
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const { locating, detectLocation } = useLiveLocation();

  const categories = ['All', ...Array.from(new Set(products.map((p) => p.category)))];
  const displayed =
    activeCategory === 'All'
      ? products
      : products.filter((p) => p.category === activeCategory);

  const handlePinLocation = async () => {
    const loc = await detectLocation();
    if (loc) {
      setLiveLocation(loc);
      showToast(`Live location set to ${loc.city || 'current coordinates'}`, 'success');
    } else {
      showToast('Unable to detect live location. Please allow location access.', 'error');
    }
  };

  return (
    <div className="space-y-20 sm:space-y-24">
      {/* Section 1: Storefront Hero */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-between py-2 sm:py-6">
            <div>
              <p className="text-[13px] text-[#66615A] mb-4">
                Bengaluru Studio · Small-Batch Homeware
              </p>
              <h1 className="font-display text-[clamp(2.25rem,4vw,3.6rem)] font-normal leading-[1.08] tracking-[-0.025em] text-[#1A1918] text-balance">
                {settings.heroTitle}
              </h1>
              <p className="mt-5 text-[16px] leading-[1.65] text-[#66615A] max-w-[44ch]">
                {settings.heroSubtitle}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/menu/shop')}
                  className="px-6 py-3.5 bg-[#1E3A34] hover:bg-[#152925] text-[#FAF9F6] text-[14px] font-medium rounded-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Shop Collection</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handlePinLocation}
                  disabled={locating}
                  className="px-5 py-3.5 border border-[#E5E1D8] bg-white hover:border-[#1A1918] text-[#1A1918] text-[14px] font-medium rounded-sm inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  <MapPin className="w-4 h-4 text-[#1E3A34]" />
                  <span>
                    {locating
                      ? 'Locating...'
                      : liveLocation?.city
                        ? liveLocation.city
                        : 'Live Location'}
                  </span>
                </button>
              </div>
            </div>

            {liveLocation && (
              <div className="mt-8 pt-5 border-t border-[#E5E1D8] text-[13px] text-[#66615A]">
                <p className="text-[#1A1918] font-medium">
                  Delivering to pinned location
                </p>
                <p className="mt-0.5 truncate">{liveLocation.address}</p>
                <p className="font-mono-tabular text-[11px] mt-1">
                  {liveLocation.lat.toFixed(5)}, {liveLocation.lng.toFixed(5)}
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            <div className="relative h-[320px] sm:h-[440px] lg:h-full lg:min-h-[480px] rounded-sm overflow-hidden border border-[#E5E1D8] bg-[#ECE8DF]">
              <img
                src={HERO_IMG}
                alt="Sunlit living room styled with Solis Goods ceramic vases, brass lamp, and woven linen throw"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Featured Product Collection */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E5E1D8]">
          <div>
            <p className="text-[13px] text-[#66615A]">Current Editions</p>
            <h2 className="mt-1 font-display text-[28px] sm:text-[34px] font-normal tracking-[-0.02em] text-[#1A1918]">
              Featured Collection
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F2F0EB] rounded-sm overflow-x-auto max-w-full">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-2 text-[13px] font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeCategory === cat
                    ? 'bg-white text-[#1A1918] shadow-xs'
                    : 'text-[#66615A] hover:text-[#1A1918]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-12">
          {displayed.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Section 3: Dedicated Menu Pages Index */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="border-t border-[#E5E1D8] pt-14 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4">
            <p className="text-[13px] text-[#66615A]">Explore by Room</p>
            <h2 className="mt-1 font-display text-[28px] sm:text-[34px] font-normal leading-tight text-[#1A1918]">
              Curated collections built to mix effortlessly.
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-[#66615A]">
              Every menu links to its own dedicated page managed live from the Admin Control Panel, paired with direct checkout and printed dispatch tracking.
            </p>
          </div>

          <div className="lg:col-span-8 divide-y divide-[#E5E1D8] border-y border-[#E5E1D8]">
            {menuItems.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(`/menu/${item.slug}`)}
                className="w-full py-5 flex items-center justify-between gap-4 text-left group cursor-pointer"
              >
                <div className="flex items-baseline gap-5 min-w-0">
                  <span className="font-mono-tabular text-[13px] text-[#66615A] shrink-0">
                    0{idx + 1}.
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-display text-2xl text-[#1A1918] group-hover:text-[#1E3A34] transition-colors">
                      {item.label}
                    </h3>
                    <p className="text-[14px] text-[#66615A] truncate mt-0.5">
                      {item.pageSubtitle || item.pageTitle}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-[#66615A] group-hover:text-[#1E3A34] group-hover:translate-x-1 transition-all shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
