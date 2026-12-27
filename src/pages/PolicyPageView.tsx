import { Mail, Phone, Clock } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function PolicyPageView({ slug }: { slug: string }) {
  const { policyPages, navigate } = useStore();
  const page = policyPages.find((p) => p.slug === slug) || policyPages[0];

  if (!page) {
    return (
      <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <h1 className="font-display text-3xl text-[#1A1918]">Page not found</h1>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        {/* Sidebar switching cleanly across all 5 About Us dropdown items */}
        <aside className="lg:col-span-3">
          <p className="text-[12px] font-semibold text-[#66615A] mb-3">About Us</p>
          <nav className="divide-y divide-[#E5E1D8] border-y border-[#E5E1D8]" aria-label="About Us pages">
            {policyPages.map((p, idx) => {
              const active = p.slug === page.slug;
              return (
                <a
                  key={p.id}
                  href={`/about/${p.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(`/about/${p.slug}`);
                  }}
                  className={`flex items-baseline gap-2.5 py-3 text-[14px] transition-colors ${
                    active
                      ? 'text-[#1E3A34] font-semibold'
                      : 'text-[#66615A] hover:text-[#1A1918]'
                  }`}
                >
                  <span className="font-mono-tabular text-[11px] shrink-0">0{idx + 1}.</span>
                  <span>{p.title}</span>
                </a>
              );
            })}
          </nav>
        </aside>

        {/* Main Policy / Support content */}
        <article className="lg:col-span-9 space-y-10">
          <header className="pb-8 border-b border-[#E5E1D8]">
            <p className="text-[13px] text-[#66615A]">
              About Us · Effective {page.effectiveDate}
            </p>
            <h1 className="mt-2 font-display text-[clamp(2rem,3.4vw,2.9rem)] font-normal leading-tight text-[#1A1918]">
              {page.title}
            </h1>
            {page.subtitle && (
              <p className="mt-3 text-[16px] leading-relaxed text-[#66615A] max-w-[65ch]">
                {page.subtitle}
              </p>
            )}
          </header>

          <div className="space-y-9 max-w-[68ch]">
            {page.sections.map((sec, idx) => (
              <section key={idx} className="space-y-2.5">
                <h2 className="font-display text-[22px] text-[#1A1918]">{sec.heading}</h2>
                <p className="text-[15px] leading-[1.7] text-[#403D38] whitespace-pre-line">
                  {sec.body}
                </p>
              </section>
            ))}
          </div>

          {(page.contactEmail || page.contactPhone || page.contactHours) && (
            <div className="pt-8 border-t border-[#E5E1D8] grid grid-cols-1 sm:grid-cols-3 gap-6">
              {page.contactEmail && (
                <div>
                  <p className="text-[12px] text-[#66615A] flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#1E3A34]" />
                    <span>Email</span>
                  </p>
                  <p className="mt-1 text-[14px] font-medium text-[#1A1918]">
                    {page.contactEmail}
                  </p>
                </div>
              )}
              {page.contactPhone && (
                <div>
                  <p className="text-[12px] text-[#66615A] flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#1E3A34]" />
                    <span>Phone</span>
                  </p>
                  <p className="mt-1 text-[14px] font-mono-tabular font-medium text-[#1A1918]">
                    {page.contactPhone}
                  </p>
                </div>
              )}
              {page.contactHours && (
                <div>
                  <p className="text-[12px] text-[#66615A] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#1E3A34]" />
                    <span>Support Hours</span>
                  </p>
                  <p className="mt-1 text-[14px] font-medium text-[#1A1918]">
                    {page.contactHours}
                  </p>
                </div>
              )}
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
