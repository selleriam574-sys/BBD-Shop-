import { Plus } from 'lucide-react';
import { formatMoney, type Product } from '../../shared/types';
import { useStore } from '../context/StoreContext';
import { ProductVisual } from './ProductVisual';

export function ProductCard({ product }: { product: Product }) {
  const { navigate, addToCart, settings } = useStore();
  const defaultVariant = product.variants[0]?.label || 'Standard';

  const handleOpen = () => {
    navigate(`/products/${product.slug}`);
  };

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    addToCart(product, defaultVariant, product.price, 1);
  };

  return (
    <article
      onClick={handleOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleOpen();
        }
      }}
      role="link"
      tabIndex={0}
      className="group cursor-pointer flex flex-col h-full transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-[#1E3A34] rounded-sm"
    >
      <div className="relative aspect-[4/3] w-full bg-[#F2F0EB] overflow-hidden border border-[#E5E1D8] rounded-sm">
        <ProductVisual
          src={product.imageUrl}
          alt={product.name}
          category={product.category}
          sku={product.sku}
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <button
          type="button"
          onClick={handleQuickAdd}
          aria-label={`Quick add ${product.name} to bag`}
          className="absolute bottom-3 right-3 h-10 px-3.5 bg-[#FAF9F6]/95 hover:bg-[#1E3A34] hover:text-[#FAF9F6] text-[#1A1918] border border-[#E5E1D8] text-[12px] font-medium inline-flex items-center gap-1.5 rounded-sm transition-colors duration-150 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add</span>
        </button>
      </div>

      <div className="pt-3.5 flex flex-col flex-1">
        <p className="text-[12px] text-[#66615A]">
          {product.category}
          <span aria-hidden="true" className="mx-1.5">·</span>
          <span>{product.stock > 0 ? 'In stock' : 'Sold out'}</span>
        </p>
        <h3 className="mt-1 font-sans text-[16px] font-semibold text-[#1A1918] group-hover:text-[#1E3A34] transition-colors leading-snug">
          {product.name}
        </h3>
        <div className="mt-auto pt-2 flex items-baseline gap-2.5">
          <span className="font-mono-tabular text-[15px] font-medium text-[#1A1918]">
            {formatMoney(product.price, settings.currencySymbol)}
          </span>
          {product.compareAtPrice && product.compareAtPrice > product.price && (
            <span className="font-mono-tabular text-[13px] text-[#66615A] line-through">
              {formatMoney(product.compareAtPrice, settings.currencySymbol)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
