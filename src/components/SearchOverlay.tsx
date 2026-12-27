import { useState, useEffect, useRef } from 'react';
import { Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatMoney } from '../../shared/types';
import { ProductVisual } from './ProductVisual';

export function SearchOverlay() {
  const { searchOpen, setSearchOpen, products, settings, navigate } = useStore();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [searchOpen, setSearchOpen]);

  if (!searchOpen) return null;

  const q = query.trim().toLowerCase();
  const matches = q
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q)
      )
    : products.slice(0, 4);

  return (
    <div className="fixed inset-0 z-50 no-print flex items-start justify-center pt-16 sm:pt-24 px-4">
      <div
        className="fixed inset-0 bg-[#1A1918]/45"
        onClick={() => setSearchOpen(false)}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-2xl bg-[#FAF9F6] border border-[#E5E1D8] rounded-md shadow-xl overflow-hidden">
        <div className="flex items-center gap-3 px-5 h-14 border-b border-[#E5E1D8] bg-white">
          <Search className="w-4 h-4 text-[#66615A] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products, categories, or SKU..."
            className="flex-1 bg-transparent text-[15px] text-[#1A1918] placeholder:text-[#66615A] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="p-1.5 text-[#66615A] hover:text-[#1A1918] cursor-pointer"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto divide-y divide-[#E5E1D8]">
          {matches.length === 0 ? (
            <p className="p-8 text-center text-[14px] text-[#66615A]">
              No products match “{query}”.
            </p>
          ) : (
            matches.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => navigate(`/products/${p.slug}`)}
                className="w-full p-4 flex items-center gap-4 hover:bg-white text-left transition-colors cursor-pointer"
              >
                <div className="w-16 h-16 bg-[#F2F0EB] rounded-sm overflow-hidden shrink-0 border border-[#E5E1D8]">
                  <ProductVisual src={p.imageUrl} alt={p.name} sku={p.sku} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] text-[#66615A]">
                    {p.category} · <span className="font-mono-tabular">{p.sku}</span>
                  </p>
                  <p className="text-[15px] font-semibold text-[#1A1918] truncate">{p.name}</p>
                </div>
                <span className="text-[14px] font-semibold font-mono-tabular text-[#1A1918] shrink-0">
                  {formatMoney(p.price, settings.currencySymbol)}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
