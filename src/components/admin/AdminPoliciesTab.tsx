import { useState } from 'react';
import { ExternalLink, Trash2 } from 'lucide-react';
import type { PageSection, PolicyPage } from '../../../shared/types';

export function AdminPoliciesTab({
  policyPages,
  onSave,
  onPreview,
}: {
  policyPages: PolicyPage[];
  onSave: (slug: string, page: Partial<PolicyPage>) => Promise<void>;
  onPreview: (slug: string) => void;
}) {
  const [selectedSlug, setSelectedSlug] = useState<string>(policyPages[0]?.slug || 'privacy-policy');
  const current = policyPages.find((p) => p.slug === selectedSlug) || policyPages[0];
  const [draft, setDraft] = useState<PolicyPage | null>(current || null);
  const [busy, setBusy] = useState(false);

  const selectPolicy = (policy: PolicyPage) => {
    setSelectedSlug(policy.slug);
    setDraft(structuredClone(policy));
  };

  const updateSection = (idx: number, field: keyof PageSection, value: string) => {
    if (!draft) return;
    const next = [...draft.sections];
    next[idx] = { ...next[idx], [field]: value };
    setDraft({ ...draft, sections: next });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    try {
      await onSave(draft.slug, draft);
    } finally {
      setBusy(false);
    }
  };

  if (!draft) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl text-[#1A1918]">About Us Dropdown Pages</h2>
        <p className="text-[13px] text-[#66615A]">
          Edit all 5 About Us pages: Privacy Policy, Return and Refund Policy, Order Policy, Shipping Policy, and Customer Support.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 bg-white border border-[#E5E1D8] rounded-sm divide-y divide-[#E5E1D8]">
          {policyPages.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              onClick={() => selectPolicy(p)}
              className={`w-full text-left px-4 py-3.5 text-[14px] transition-colors cursor-pointer ${
                p.slug === draft.slug
                  ? 'bg-[#F2F0EB] font-semibold text-[#1E3A34]'
                  : 'text-[#1A1918] hover:bg-[#FAF9F6]'
              }`}
            >
              <span className="font-mono-tabular text-[11px] text-[#66615A] mr-2">
                0{idx + 1}.
              </span>
              {p.title}
            </button>
          ))}
        </div>

        <form
          onSubmit={handleSave}
          className="lg:col-span-8 bg-white border border-[#E5E1D8] rounded-sm p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E1D8]">
            <h3 className="font-display text-xl text-[#1A1918]">Editing: {draft.title}</h3>
            <button
              type="button"
              onClick={() => onPreview(draft.slug)}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#1E3A34] underline cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Preview Page</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Page Title</span>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Effective Date</span>
              <input
                type="text"
                value={draft.effectiveDate}
                onChange={(e) => setDraft({ ...draft, effectiveDate: e.target.value })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>
            <label className="space-y-1 sm:col-span-2">
              <span className="text-[12px] font-medium text-[#1A1918]">Subtitle</span>
              <input
                type="text"
                value={draft.subtitle}
                onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
              />
            </label>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-[#1A1918]">Policy Sections</span>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    sections: [...draft.sections, { heading: '', body: '' }],
                  })
                }
                className="text-[12px] font-medium text-[#1E3A34] underline cursor-pointer"
              >
                + Add Section
              </button>
            </div>
            {draft.sections.map((sec, idx) => (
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
                      setDraft({
                        ...draft,
                        sections: draft.sections.filter((_, i) => i !== idx),
                      })
                    }
                    className="p-2 text-[#8B2635] cursor-pointer"
                    aria-label="Remove section"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={sec.body}
                  onChange={(e) => updateSection(idx, 'body', e.target.value)}
                  className="w-full p-2.5 bg-white border border-[#E5E1D8] rounded-sm text-[13px]"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#E5E1D8]">
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Contact Email</span>
              <input
                type="email"
                value={draft.contactEmail}
                onChange={(e) => setDraft({ ...draft, contactEmail: e.target.value })}
                className="w-full h-9 px-3 border border-[#E5E1D8] rounded-sm text-[13px]"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Contact Phone</span>
              <input
                type="text"
                value={draft.contactPhone}
                onChange={(e) => setDraft({ ...draft, contactPhone: e.target.value })}
                className="w-full h-9 px-3 border border-[#E5E1D8] rounded-sm text-[13px] font-mono-tabular"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[12px] font-medium text-[#1A1918]">Support Hours</span>
              <input
                type="text"
                value={draft.contactHours}
                onChange={(e) => setDraft({ ...draft, contactHours: e.target.value })}
                className="w-full h-9 px-3 border border-[#E5E1D8] rounded-sm text-[13px]"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="px-6 py-2.5 bg-[#1E3A34] text-white text-[14px] font-medium rounded-sm cursor-pointer disabled:opacity-60"
          >
            {busy ? 'Saving...' : 'Save Policy Page'}
          </button>
        </form>
      </div>
    </div>
  );
}
