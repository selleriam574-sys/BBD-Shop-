import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { SearchOverlay } from './components/SearchOverlay';
import { HomePage } from './pages/HomePage';
import { MenuPage } from './pages/MenuPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { PolicyPageView } from './pages/PolicyPageView';
import { CheckoutPage } from './pages/CheckoutPage';
import { ThankYouPage } from './pages/ThankYouPage';
import { CustomerProfilePage } from './pages/CustomerProfilePage';
import { AdminPage } from './pages/AdminPage';

function RouterShell() {
  const { pathname, loading, error, refreshStore, toast } = useStore();

  const renderRoute = () => {
    if (loading) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center text-[15px] text-[#66615A]">
          Loading Solis Goods...
        </div>
      );
    }

    if (error) {
      return (
        <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
          <h1 className="font-display text-2xl text-[#1A1918]">Unable to load storefront</h1>
          <p className="text-[14px] text-[#66615A]">{error}</p>
          <button
            type="button"
            onClick={() => refreshStore()}
            className="px-5 py-2.5 bg-[#1E3A34] text-white text-[14px] font-medium rounded-sm cursor-pointer"
          >
            Try Again
          </button>
        </div>
      );
    }

    if (pathname === '/' || pathname === '') return <HomePage />;

    if (pathname.startsWith('/products/')) {
      const slug = decodeURIComponent(pathname.slice('/products/'.length).split('/')[0]);
      return <ProductDetailPage slug={slug} />;
    }

    if (pathname.startsWith('/menu/')) {
      const slug = decodeURIComponent(pathname.slice('/menu/'.length).split('/')[0]);
      return <MenuPage slug={slug} />;
    }

    if (pathname.startsWith('/about/')) {
      const slug = decodeURIComponent(pathname.slice('/about/'.length).split('/')[0]);
      return <PolicyPageView slug={slug} />;
    }

    if (pathname === '/about') {
      return <PolicyPageView slug="privacy-policy" />;
    }

    if (pathname === '/checkout') return <CheckoutPage />;

    if (pathname.startsWith('/thank-you/')) {
      const orderNumber = decodeURIComponent(pathname.slice('/thank-you/'.length).split('/')[0]);
      return <ThankYouPage orderNumber={orderNumber} />;
    }

    if (pathname === '/profile') return <CustomerProfilePage />;
    if (pathname === '/admin') return <AdminPage />;

    return <HomePage />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1A1918]">
      <Header />
      <main className="flex-1">{renderRoute()}</main>
      <Footer />
      <CartDrawer />
      <SearchOverlay />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-sm shadow-lg text-[13px] font-medium border whitespace-nowrap max-w-[92vw] truncate ${
            toast.tone === 'error'
              ? 'bg-[#8B2635] text-white border-[#8B2635]'
              : 'bg-[#1A1918] text-[#FAF9F6] border-[#1A1918]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <RouterShell />
    </StoreProvider>
  );
}
