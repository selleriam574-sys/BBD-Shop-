import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../lib/api';
import type {
  BootstrapPayload,
  CustomerProfile,
  LiveLocationData,
  MenuItem,
  Order,
  PaymentMethod,
  PolicyPage,
  Product,
  StoreSettings,
} from '../../shared/types';

export type CartItem = {
  key: string;
  productId: string;
  slug: string;
  sku: string;
  name: string;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
  imageUrl: string;
};

type ToastState = {
  message: string;
  tone: 'neutral' | 'error' | 'success';
} | null;

type StoreContextValue = {
  loading: boolean;
  error: string | null;
  pathname: string;
  navigate: (to: string) => void;
  refreshStore: () => Promise<void>;
  products: Product[];
  menuItems: MenuItem[];
  policyPages: PolicyPage[];
  paymentMethods: PaymentMethod[];
  settings: StoreSettings;
  databaseMode: 'cloudflare-d1' | 'local-file';
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  bagOpen: boolean;
  setBagOpen: (open: boolean) => void;
  addToCart: (product: Product, variantLabel: string, unitPrice: number, quantity?: number) => void;
  updateCartQuantity: (key: string, quantity: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  liveLocation: LiveLocationData | null;
  setLiveLocation: (loc: LiveLocationData | null) => void;
  customerToken: string | null;
  customer: CustomerProfile | null;
  setCustomerSession: (token: string | null, profile: CustomerProfile | null) => void;
  adminToken: string | null;
  setAdminToken: (token: string | null) => void;
  lastOrder: Order | null;
  setLastOrder: (order: Order | null) => void;
  toast: ToastState;
  showToast: (message: string, tone?: 'neutral' | 'error' | 'success') => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
};

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'Solis Goods',
  senderName: 'Solis Goods Dispatch',
  senderAddress: 'Plot 14, Indiranagar 12th Main',
  senderCity: 'Bengaluru, Karnataka',
  senderPostal: '560038',
  senderPhone: '+91 80 4128 9900',
  currencySymbol: '₹',
  freeShippingThreshold: 2500,
  standardShippingFee: 149,
  supportEmail: 'support@solisgoods.com',
  supportPhone: '+91 80 4128 9900',
  heroTitle: 'Calm objects crafted for daily living.',
  heroSubtitle: '',
  announcementText: '',
};

const CART_STORAGE_KEY = 'solis_goods_bag_v1';
const LOCATION_STORAGE_KEY = 'solis_goods_location_v1';

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');
  const [data, setData] = useState<BootstrapPayload>({
    products: [],
    menuItems: [],
    policyPages: [],
    paymentMethods: [],
    settings: DEFAULT_SETTINGS,
    databaseMode: 'local-file',
  });

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [liveLocation, setLiveLocationState] = useState<LiveLocationData | null>(() => {
    try {
      const raw = localStorage.getItem(LOCATION_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as LiveLocationData) : null;
    } catch {
      return null;
    }
  });

  const [bagOpen, setBagOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  // Auth tokens kept strictly in JS memory
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState<ToastState>(null);

  const showToast = useCallback((message: string, tone: 'neutral' | 'error' | 'success' = 'neutral') => {
    setToast({ message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const refreshStore = useCallback(async () => {
    try {
      setError(null);
      const payload = await api.bootstrap();
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load store catalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStore();
  }, [refreshStore]);

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string) => {
    if (to === window.location.pathname) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    window.history.pushState({}, '', to);
    setPathname(to);
    setBagOpen(false);
    setSearchOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  const setLiveLocation = useCallback((loc: LiveLocationData | null) => {
    setLiveLocationState(loc);
    try {
      if (loc) localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(loc));
      else localStorage.removeItem(LOCATION_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const addToCart = useCallback(
    (product: Product, variantLabel: string, unitPrice: number, quantity = 1) => {
      const key = `${product.id}::${variantLabel}`;
      setCart((prev) => {
        const existing = prev.find((i) => i.key === key);
        if (existing) {
          return prev.map((i) =>
            i.key === key ? { ...i, quantity: Math.min(50, i.quantity + quantity) } : i
          );
        }
        return [
          ...prev,
          {
            key,
            productId: product.id,
            slug: product.slug,
            sku: product.sku,
            name: product.name,
            variantLabel,
            unitPrice,
            quantity,
            imageUrl: product.imageUrl,
          },
        ];
      });
      showToast(`Added ${product.name} to bag`, 'success');
    },
    [showToast]
  );

  const updateCartQuantity = useCallback((key: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((i) => i.key !== key));
      return;
    }
    setCart((prev) => prev.map((i) => (i.key === key ? { ...i, quantity: Math.min(50, quantity) } : i)));
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const setCustomerSession = useCallback((token: string | null, profile: CustomerProfile | null) => {
    setCustomerToken(token);
    setCustomer(profile);
  }, []);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        loading,
        error,
        pathname,
        navigate,
        refreshStore,
        products: data.products,
        menuItems: data.menuItems,
        policyPages: data.policyPages,
        paymentMethods: data.paymentMethods,
        settings: data.settings,
        databaseMode: data.databaseMode,
        cart,
        cartCount,
        cartSubtotal,
        bagOpen,
        setBagOpen,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        liveLocation,
        setLiveLocation,
        customerToken,
        customer,
        setCustomerSession,
        adminToken,
        setAdminToken,
        lastOrder,
        setLastOrder,
        toast,
        showToast,
        searchOpen,
        setSearchOpen,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
