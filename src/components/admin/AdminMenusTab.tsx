import { useState } from 'react';
import { Plus, Trash2, ExternalLink } from 'lucide-react';
import { slugify, type MenuItem, type PageSection } from '../../../shared/types';

export function AdminMenusTab({
  menuItems,
  onSave,
  onDelete,
  onPreview,
}: {
  menuItems: MenuItem[];
  onSave: (item: Partial<MenuItem>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onPreview: (slug: string) => void;
}) {
  const [editing, setEditing] = useState<Partial<MenuItem> | null>(null);
  const [busy, setBusy] = useState(false);

  const startNew = () => {
    setEditing({
      label: '',
      slug: '',
      sortOrder: menuItems.length + 1,
      isVisible: true,
      isSystem: false,
      pageEyebrow: 'Curated Collection',
      pageTitle: '',
      pageSubtitle: '',
      filterCategory: '',
      pageBody: [{ heading: 'About this collection', body: '' }],
    });
  };

  const updateSection = (idx: number, field: keyof PageSection, val: string) => {
    if (!editing) return;
    const next = [...(editing.pageBody || [])];
    next[idx] = { ...next[idx], [field]: val };
    setEditing({ ...editing, pageBody: next });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.label?.trim()) return;
    setBusy(true);
    try {
      await onSave({
        ...editing,
        slug: editing.slug?.trim() || slugify(editing.label),
        pageTitle: editing.pageTitle?.trim() || editing.label,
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
          <h2 className="font-display text-2xl text-[#1A1918]">Menu &amp; Personal Page Control</h2>
          <p className="text-[13px] text-[#66615A]">
            Every menu item edits both the top navigation bar and its own dedicated personal page (`/menu/:slug`).
          </p>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#1E3A34] text-white text-[13px] font-medium rounded-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Menu Item</span>
        </button>
      </div>

      {editing && (
        <form
          onSubmit={handleSubmit}
          className="p-6 bg-white border border-[#1E3A34] rounded-sm space-y-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-sans text-[16px] font-semibold text-[#1A1918]">
              {editing.id ? `Edit Menu: ${editing.label}` : 'New Menu Item & Personal Page'}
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
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Menu Label *</span>
              <input
                required
                type="text"
                value={editing.label || ''}
                onChange={(e) => setEditing({ ...editing, label: e.target.value })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Page Slug</span>
              <input
                type="text"
                value={editing.slug || ''}
                onChange={(e) => setEditing({ ...editing, slug: slugify(e.target.value) })}
                placeholder="auto-from-label"
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Filter Category</span>
              <input
                type="text"
                value={editing.filterCategory || ''}
                onChange={(e) => setEditing({ ...editing, filterCategory: e.target.value })}
                placeholder="All, Ceramics, Lighting..."
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Sort Order</span>
              <input
                type="number"
                value={editing.sortOrder ?? 1}
                onChange={(e) => setEditing({ ...editing, sortOrder: Number(e.target.value) })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Page Eyebrow</span>
              <input
                type="text"
                value={editing.pageEyebrow || ''}
                onChange={(e) => setEditing({ ...editing, pageEyebrow: e.target.value })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Personal Page Title *</span>
              <input
                required
                type="text"
                value={editing.pageTitle || ''}
                onChange={(e) => setEditing({ ...editing, pageTitle: e.target.value })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-[12px] font-medium text-[#1A1918]">Personal Page Subtitle</span>
              <textarea
                rows={2}
                value={editing.pageSubtitle || ''}
                onChange={(e) => setEditing({ ...editing, pageSubtitle: e.target.value })}
                className="w-full p-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-[#1A1918]">Personal Page Content Sections</span>
              <button
                type="button"
                onClick={() =>
                  setEditing({
                    ...editing,
                    pageBody: [...(editing.pageBody || []), { heading: '', body: '' }],
                  })
                }
                className="text-[12px] font-medium text-[#1E3A34] underline cursor-pointer"
              >
                + Add Section
              </button>
            </div>
            {(editing.pageBody || []).map((sec, idx) => (
              <div key={idx} className="p-3.5 bg-[#FAF9F6] border border-[#E5E1D8] rounded-sm space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={sec.heading}
                    onChange={(e) => updateSection(idx, 'heading', e.target.value)}
                    placeholder="Section heading"
                    className="flex-1 h-9 px-3 bg-white border border-[#E5E1D8] rounded-sm text-[13px]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        pageBody: (editing.pageBody || []).filter((_, i) => i !== idx),
                      })
                    }
                    className="p-2 text-[#8B2635] cursor-pointer"
                    aria-label="Remove section"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={sec.body}
                  onChange={(e) => updateSection(idx, 'body', e.target.value)}
                  placeholder="Section body text"
                  className="w-full p-2.5 bg-white border border-[#E5E1D8] rounded-sm text-[13px]"
                />
              </div>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-[13px] text-[#1A1918] cursor-pointer">
            <input
              type="checkbox"
              checked={editing.isVisible !== false}
              onChange={(e) => setEditing({ ...editing, isVisible: e.target.checked })}
              className="accent-[#1E3A34]"
            />
            <span>Visible in storefront navigation bar</span>
          </label>

          <div>
            <button
              type="submit"
              disabled={busy}
              className="px-6 py-2.5 bg-[#1E3A34] text-white text-[14px] font-medium rounded-sm cursor-pointer disabled:opacity-60"
            >
              {busy ? 'Saving...' : 'Save Menu & Page'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#E5E1D8] rounded-sm divide-y divide-[#E5E1D8]">
        {menuItems.map((item) => (
          <div
            key={item.id}
            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-[#1A1918]">
                <span className="font-mono-tabular text-[12px] text-[#66615A] mr-2">
                  #{item.sortOrder}
                </span>
                {item.label}
                {!item.isVisible && (
                  <span className="ml-2 text-[12px] font-normal text-[#8B2635]">(Hidden)</span>
                )}
              </p>
              <p className="text-[13px] text-[#66615A] truncate">
                /menu/{item.slug} · Filter: {item.filterCategory || 'All'} · {item.pageTitle}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onPreview(item.slug)}
                className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#E5E1D8] text-[12px] font-medium rounded-sm hover:border-[#1A1918] cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Page</span>
              </button>
              <button
                type="button"
                onClick={() => setEditing(item)}
                className="px-3 py-1.5 bg-[#F2F0EB] hover:bg-[#E5E1D8] text-[12px] font-medium rounded-sm cursor-pointer"
              >
                Edit
              </button>
              {!item.isSystem && (
                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  className="p-1.5 text-[#8B2635] hover:bg-[#FDF3F2] rounded-sm cursor-pointer"
                  aria-label={`Delete ${item.label}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
