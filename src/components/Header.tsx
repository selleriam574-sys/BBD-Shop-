import { useState, useRef, useEffect } from 'react';
import { ChevronDown, Menu, Search, ShoppingBag, User, X, MapPin } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useLiveLocation } from '../lib/useLiveLocation';

export function Header() {
  const {
    pathname,
    navigate,
    menuItems,
    policyPages,
    settings,
    cartCount,
    setBagOpen,
    setSearchOpen,
    liveLocation,
    setLiveLocation,
    showToast,
  } = useStore();

  const [aboutOpen, setAboutOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const aboutRef = useRef<HTMLDivElement>(null);
  const { locating, detectLocation } = useLiveLocation();

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (aboutRef.current && !aboutRef.current.contains(e.target as Node)) {
        setAboutOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAboutOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  const handleLink = (e: React.MouseEvent, to: string) => {
    e.preventDefault();
    setAboutOpen(false);
    setMobileOpen(false);
    navigate(to);
  };

  const handleDetectLocation = async () => {
    const loc = await detectLocation();
    if (loc) {
      setLiveLocation(loc);
      showToast(`Live location saved: ${loc.city || 'Pinned coordinates'}`, 'success');
    } else {
      showToast('Could not detect location. Allow GPS or enter manually at checkout.', 'error');
    }
  };

  const visibleMenus = menuItems.filter((m) => m.isVisible);
  const desktopMenus = visibleMenus.slice(0, 4);

  return (
    <header className="sticky top-0 z-40 no-print bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E5E1D8]">
      {!bannerDismissed && settings.announcementText && (
        <div className="bg-[#1E3A34] text-[#FAF9F6] text-[12px] leading-none h-8 px-4 flex items-center justify-between gap-4">
          <div className="w-4 hidden sm:block shrink-0" />
          <p className="truncate text-center tracking-[0.01em]">{settings.announcementText}</p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            className="text-[#FAF9F6]/80 hover:text-white p-1 shrink-0 cursor-pointer"
            aria-label="Dismiss announcement"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand wordmark (single text element, one line) */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden -ml-2 p-2.5 text-[#1A1918] hover:text-[#1E3A34] cursor-pointer"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <a
            href="/"
            onClick={(e) => handleLink(e, '/')}
            className="font-display text-[22px] font-semibold tracking-[-0.02em] text-[#1A1918] whitespace-nowrap shrink-0"
          >
            {settings.storeName}
          </a>
        </div>

        {/* Zone 2: Clean single-line navigation links + About Us dropdown */}
        <nav className="hidden lg:flex items-center gap-7 text-[14px] font-medium text-[#66615A]" aria-label="Main navigation">
          {desktopMenus.map((item) => {
            const target = `/menu/${item.slug}`;
            const active = pathname === target;
            return (
              <a
                key={item.id}
                href={target}
                onClick={(e) => handleLink(e, target)}
                className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors duration-150 ${
                  active
                    ? 'text-[#1A1918] border-[#1A1918]'
                    : 'border-transparent hover:text-[#1A1918] hover:border-[#E5E1D8]'
                }`}
              >
                {item.label}
              </a>
            );
          })}

          <div className="relative" ref={aboutRef}>
            <button
              type="button"
              onClick={() => setAboutOpen((prev) => !prev)}
              aria-expanded={aboutOpen}
              aria-haspopup="menu"
              className={`flex items-center gap-1 whitespace-nowrap shrink-0 py-1 border-b transition-colors duration-150 cursor-pointer ${
                pathname.startsWith('/about/')
                  ? 'text-[#1A1918] border-[#1A1918]'
                  : 'border-transparent hover:text-[#1A1918] hover:border-[#E5E1D8]'
              }`}
            >
              <span>About Us</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                  aboutOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {aboutOpen && (
              <div
                role="menu"
                className="absolute left-0 top-full mt-2 w-64 bg-white border border-[#E5E1D8] rounded-md shadow-lg py-2 z-50"
              >
                {policyPages.map((policy, idx) => {
                  const target = `/about/${policy.slug}`;
                  const active = pathname === target;
                  return (
                    <a
                      key={policy.id}
                      role="menuitem"
                      href={target}
                      onClick={(e) => handleLink(e, target)}
                      className={`block px-4 py-2.5 text-[14px] transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#F2F0EB] text-[#1E3A34] font-semibold'
                          : 'text-[#1A1918] hover:bg-[#FAF9F6]'
                      }`}
                    >
                      <span className="font-mono-tabular text-[11px] text-[#66615A] mr-2.5">
                        0{idx + 1}.
                      </span>
                      {policy.title}
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        {/* Zone 3: Compact action group */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="p-2.5 text-[#1A1918] hover:text-[#1E3A34] transition-colors cursor-pointer"
            aria-label="Search products"
          >
            <Search className="w-[18px] h-[18px]" />
          </button>

          <a
            href="/profile"
            onClick={(e) => handleLink(e, '/profile')}
            className={`hidden sm:inline-flex p-2.5 transition-colors ${
              pathname === '/profile'
                ? 'text-[#1E3A34]'
                : 'text-[#1A1918] hover:text-[#1E3A34]'
            }`}
            aria-label="Customer profile"
          >
            <User className="w-[18px] h-[18px]" />
          </a>

          <button
            type="button"
            onClick={() => setBagOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#1E3A34] hover:bg-[#152925] text-[#FAF9F6] text-[13px] font-medium rounded-sm transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Bag ({cartCount})</span>
          </button>
        </div>
      </div>

      {/* Mobile slide-over navigation drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#1A1918]/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-[84%] max-w-sm bg-[#FAF9F6] h-full overflow-y-auto flex flex-col border-r border-[#E5E1D8]">
            <div className="h-16 px-5 border-b border-[#E5E1D8] flex items-center justify-between">
              <span className="font-display text-xl font-semibold text-[#1A1918]">
                {settings.storeName}
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-2 text-[#1A1918] cursor-pointer"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 flex-1 space-y-6">
              <div>
                <p className="text-[12px] font-medium text-[#66615A] mb-3">Menus</p>
                <div className="divide-y divide-[#E5E1D8] border-y border-[#E5E1D8]">
                  <a
                    href="/"
                    onClick={(e) => handleLink(e, '/')}
                    className="flex items-center justify-between py-3.5 text-[15px] font-medium text-[#1A1918]"
                  >
                    Home
                  </a>
                  {visibleMenus.map((item) => (
                    <a
                      key={item.id}
                      href={`/menu/${item.slug}`}
                      onClick={(e) => handleLink(e, `/menu/${item.slug}`)}
                      className="flex items-center justify-between py-3.5 text-[15px] font-medium text-[#1A1918]"
                    >
                      <span>{item.label}</span>
                      <span className="text-[12px] text-[#66615A]">View</span>
                    </a>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-[12px] font-medium text-[#66615A] mb-3">About Us</p>
                <div className="divide-y divide-[#E5E1D8] border-y border-[#E5E1D8]">
                  {policyPages.map((policy, idx) => (
                    <a
                      key={policy.id}
                      href={`/about/${policy.slug}`}
                      onClick={(e) => handleLink(e, `/about/${policy.slug}`)}
                      className="flex items-center py-3 text-[14px] text-[#1A1918]"
                    >
                      <span className="font-mono-tabular text-[12px] text-[#66615A] w-7">
                        0{idx + 1}.
                      </span>
                      <span>{policy.title}</span>
                    </a>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleDetectLocation}
                  disabled={locating}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 border border-[#E5E1D8] bg-white text-[14px] font-medium text-[#1A1918] rounded-sm cursor-pointer disabled:opacity-60"
                >
                  <MapPin className="w-4 h-4 text-[#1E3A34]" />
                  <span>
                    {locating
                      ? 'Detecting live location...'
                      : liveLocation?.city
                        ? `Deliver to: ${liveLocation.city}`
                        : 'Use live location'}
                  </span>
                </button>
                <a
                  href="/profile"
                  onClick={(e) => handleLink(e, '/profile')}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 border border-[#E5E1D8] bg-white text-[14px] font-medium text-[#1A1918] rounded-sm"
                >
                  <User className="w-4 h-4" />
                  <span>Customer Profile</span>
                </a>
                <a
                  href="/admin"
                  onClick={(e) => handleLink(e, '/admin')}
                  className="w-full flex items-center justify-center py-3 px-4 bg-[#1A1918] text-[#FAF9F6] text-[14px] font-medium rounded-sm"
                >
                  Admin Control Panel
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
