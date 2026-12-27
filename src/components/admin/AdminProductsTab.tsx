import { useState } from 'react';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { formatMoney, slugify, type Product } from '../../../shared/types';
import { ProductVisual } from '../ProductVisual';

export function AdminProductsTab({
  products,
  currencySymbol,
  onSave,
  onDelete,
  onPreview,
}: {
  products: Product[];
  currencySymbol: string;
  onSave: (p: Partial<Product>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onPreview: (slug: string) => void;
}) {
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [highlightsText, setHighlightsText] = useState('');
  const [busy, setBusy] = useState(false);

  const openEditor = (product?: Product) => {
    if (product) {
      setEditing(product);
      setHighlightsText(product.highlights.join('\n'));
    } else {
      setEditing({
        name: '',
        slug: '',
        sku: '',
        category: 'Ceramics',
        price: 1990,
        compareAtPrice: null,
        stock: 10,
        shortDescription: '',
        description: '',
        material: '',
        dimensions: '',
        weightGrams: 500,
        imageUrl: '',
        variants: [{ id: 'v-std', label: 'Standard', priceDelta: 0, stock: 10 }],
        highlights: [],
        featured: true,
        isActive: true,
        deliveryDays: '3-5 business days',
      });
      setHighlightsText('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name?.trim()) return;
    setBusy(true);
    try {
      await onSave({
        ...editing,
        slug: editing.slug?.trim() || slugify(editing.name),
        highlights: highlightsText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
      });
      setEditing(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-[#1A1918]">Products &amp; Personal Pages</h2>
          <p className="text-[13px] text-[#66615A]">
            Every product automatically gets its own dedicated page at `/products/:slug`.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openEditor()}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#1E3A34] text-white text-[13px] font-medium rounded-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Product</span>
        </button>
      </div>

      {editing && (
        <form
          onSubmit={handleSubmit}
          className="p-6 bg-white border border-[#1E3A34] rounded-sm space-y-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-sans text-[16px] font-semibold text-[#1A1918]">
              {editing.id ? `Edit Product: ${editing.name}` : 'Create New Product'}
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
              <span className="text-[12px] font-medium text-[#1A1918]">Product Name *</span>
              <input
                required
                type="text"
                value={editing.name || ''}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Category *</span>
              <input
                required
                type="text"
                value={editing.category || ''}
                onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">SKU</span>
              <input
                type="text"
                value={editing.sku || ''}
                onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
                placeholder="SG-NEW-001"
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Price ({currencySymbol}) *</span>
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={editing.price ?? 0}
                onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Compare At ({currencySymbol})</span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={editing.compareAtPrice ?? ''}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    compareAtPrice: e.target.value === '' ? null : Number(e.target.value),
                  })
                }
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Stock</span>
              <input
                type="number"
                min="0"
                value={editing.stock ?? 0}
                onChange={(e) => setEditing({ ...editing, stock: Number(e.target.value) })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Weight (grams)</span>
              <input
                type="number"
                min="10"
                value={editing.weightGrams ?? 500}
                onChange={(e) => setEditing({ ...editing, weightGrams: Number(e.target.value) })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular"
              />
            </label>

            <label className="space-y-1 sm:col-span-2">
              <span className="text-[12px] font-medium text-[#1A1918]">Image URL (https:// or /src/...)</span>
              <input
                type="text"
                value={editing.imageUrl || ''}
                onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Material</span>
              <input
                type="text"
                value={editing.material || ''}
                onChange={(e) => setEditing({ ...editing, material: e.target.value })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Dimensions</span>
              <input
                type="text"
                value={editing.dimensions || ''}
                onChange={(e) => setEditing({ ...editing, dimensions: e.target.value })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>

            <label className="space-y-1 sm:col-span-2 lg:col-span-4">
              <span className="text-[12px] font-medium text-[#1A1918]">Short Summary</span>
              <input
                type="text"
                value={editing.shortDescription || ''}
                onChange={(e) => setEditing({ ...editing, shortDescription: e.target.value })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>

            <label className="space-y-1 sm:col-span-2">
              <span className="text-[12px] font-medium text-[#1A1918]">Full Description</span>
              <textarea
                rows={3}
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full p-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>

            <label className="space-y-1 sm:col-span-2">
              <span className="text-[12px] font-medium text-[#1A1918]">Highlights (one per line)</span>
              <textarea
                rows={3}
                value={highlightsText}
                onChange={(e) => setHighlightsText(e.target.value)}
                className="w-full p-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-6 text-[13px] text-[#1A1918]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={editing.isActive !== false}
                onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })}
                className="accent-[#1E3A34]"
              />
              <span>Published in store</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(editing.featured)}
                onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
                className="accent-[#1E3A34]"
              />
              <span>Featured on homepage</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="px-6 py-2.5 bg-[#1E3A34] text-white text-[14px] font-medium rounded-sm cursor-pointer disabled:opacity-60"
          >
            {busy ? 'Saving...' : 'Save Product'}
          </button>
        </form>
      )}

      <div className="bg-white border border-[#E5E1D8] rounded-sm divide-y divide-[#E5E1D8]">
        {products.map((p) => (
          <div
            key={p.id}
            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-16 h-12 bg-[#F2F0EB] border border-[#E5E1D8] rounded-sm overflow-hidden shrink-0">
                <ProductVisual src={p.imageUrl} alt={p.name} sku={p.sku} />
              </div>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-[#1A1918] truncate">
                  {p.name}
                  {!p.isActive && (
                    <span className="ml-2 text-[12px] font-normal text-[#8B2635]">(Draft)</span>
                  )}
                </p>
                <p className="text-[12px] text-[#66615A] font-mono-tabular">
                  {p.sku} · {p.category} · {formatMoney(p.price, currencySymbol)} · Stock: {p.stock}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onPreview(p.slug)}
                className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#E5E1D8] text-[12px] font-medium rounded-sm hover:border-[#1A1918] cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Page</span>
              </button>
              <button
                type="button"
                onClick={() => openEditor(p)}
                className="px-3 py-1.5 bg-[#F2F0EB] hover:bg-[#E5E1D8] text-[12px] font-medium rounded-sm cursor-pointer"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => onDelete(p.id)}
                className="p-1.5 text-[#8B2635] hover:bg-[#FDF3F2] rounded-sm cursor-pointer"
                aria-label={`Delete ${p.name}`}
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
