import { useStore } from '../context/StoreContext';

export function Footer() {
  const { menuItems, policyPages, settings, navigate } = useStore();

  const handleLink = (e: React.MouseEvent, to: string) => {
    e.preventDefault();
    navigate(to);
  };

  return (
    <footer className="no-print border-t border-[#E5E1D8] bg-[#F2F0EB] mt-20">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-4 space-y-4">
            <a
              href="/"
              onClick={(e) => handleLink(e, '/')}
              className="font-display text-2xl font-semibold text-[#1A1918] inline-block"
            >
              {settings.storeName}
            </a>
            <p className="text-[14px] leading-relaxed text-[#66615A] max-w-xs">
              Architectural homeware, lighting, and daily essentials crafted in small runs and shipped with live location accuracy.
            </p>
            <div className="text-[13px] text-[#66615A] space-y-1">
              <p>{settings.senderAddress}</p>
              <p>
                {settings.senderCity} {settings.senderPostal}
              </p>
              <p className="pt-1 font-mono-tabular text-[#1A1918]">{settings.supportPhone}</p>
            </div>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="font-sans text-[13px] font-semibold text-[#1A1918]">Shop Menus</h3>
            <ul className="space-y-2.5 text-[14px] text-[#66615A]">
              {menuItems.map((m) => (
                <li key={m.id}>
                  <a
                    href={`/menu/${m.slug}`}
                    onClick={(e) => handleLink(e, `/menu/${m.slug}`)}
                    className="hover:text-[#1A1918] transition-colors"
                  >
                    {m.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="font-sans text-[13px] font-semibold text-[#1A1918]">About Us</h3>
            <ul className="space-y-2.5 text-[14px] text-[#66615A]">
              {policyPages.map((p) => (
                <li key={p.id}>
                  <a
                    href={`/about/${p.slug}`}
                    onClick={(e) => handleLink(e, `/about/${p.slug}`)}
                    className="hover:text-[#1A1918] transition-colors"
                  >
                    {p.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="font-sans text-[13px] font-semibold text-[#1A1918]">Account</h3>
            <ul className="space-y-2.5 text-[14px] text-[#66615A]">
              <li>
                <a
                  href="/profile"
                  onClick={(e) => handleLink(e, '/profile')}
                  className="hover:text-[#1A1918] transition-colors"
                >
                  Customer Profile
                </a>
              </li>
              <li>
                <a
                  href="/checkout"
                  onClick={(e) => handleLink(e, '/checkout')}
                  className="hover:text-[#1A1918] transition-colors"
                >
                  Payment &amp; Checkout
                </a>
              </li>
              <li>
                <a
                  href="/admin"
                  onClick={(e) => handleLink(e, '/admin')}
                  className="hover:text-[#1A1918] transition-colors font-medium text-[#1E3A34]"
                >
                  Admin Panel
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#E5E1D8] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[13px] text-[#66615A]">
          <p>
            © {new Date().getFullYear()} {settings.storeName}. All rights reserved.
          </p>
          <p className="text-[12px]">
            {settings.supportEmail} · Fast mobile &amp; desktop storefront
          </p>
        </div>
      </div>
    </footer>
  );
}
