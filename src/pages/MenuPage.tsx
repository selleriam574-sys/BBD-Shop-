import { ArrowLeft } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';

export function MenuPage({ slug }: { slug: string }) {
  const { menuItems, products, navigate } = useStore();
  const menu = menuItems.find((m) => m.slug === slug);

  if (!menu) {
    return (
      <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <h1 className="font-display text-3xl text-[#1A1918]">Menu page not found</h1>
        <p className="mt-3 text-[15px] text-[#66615A]">
          This menu item may have been renamed or hidden by the store admin.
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

  const filterCat = menu.filterCategory.trim().toLowerCase();
  const filteredProducts =
    !filterCat || filterCat === 'all'
      ? products
      : products.filter((p) => p.category.trim().toLowerCase() === filterCat);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-14">
      <div>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-1.5 text-[13px] text-[#66615A] hover:text-[#1A1918] mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </button>

        <div className="max-w-3xl">
          <p className="text-[13px] text-[#66615A]">{menu.pageEyebrow || menu.label}</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,3.6vw,3.1rem)] font-normal leading-[1.1] tracking-[-0.02em] text-[#1A1918] text-balance">
            {menu.pageTitle || menu.label}
          </h1>
          {menu.pageSubtitle && (
            <p className="mt-4 text-[16px] leading-relaxed text-[#66615A]">
              {menu.pageSubtitle}
            </p>
          )}
        </div>
      </div>

      {/* Dedicated editorial notes managed from Admin */}
      {menu.pageBody && menu.pageBody.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 border-y border-[#E5E1D8] py-10">
          {menu.pageBody.map((sec, idx) => (
            <div key={idx} className="space-y-2">
              <h2 className="font-display text-xl text-[#1A1918]">{sec.heading}</h2>
              <p className="text-[15px] leading-relaxed text-[#66615A]">{sec.body}</p>
            </div>
          ))}
        </div>
      )}

      {/* Matching products for this menu */}
      <section>
        <div className="flex items-baseline justify-between mb-8">
          <h2 className="font-display text-2xl text-[#1A1918]">
            {menu.label} Collection
          </h2>
          <span className="font-mono-tabular text-[13px] text-[#66615A]">
            {filteredProducts.length} {filteredProducts.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="py-16 text-center border border-[#E5E1D8] bg-white rounded-sm">
            <p className="font-display text-xl text-[#1A1918]">No items in this category yet</p>
            <p className="mt-2 text-[14px] text-[#66615A]">
              Assign products to “{menu.filterCategory || menu.label}” inside the Admin Panel.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-7 gap-y-12">
            {filteredProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
