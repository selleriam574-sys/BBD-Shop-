import type {
  AdminAuthStatus,
  BootstrapPayload,
  CustomerProfile,
  MenuItem,
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PolicyPage,
  Product,
  StoreSettings,
} from '../../shared/types';

async function request<T>(
  url: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { ...options, headers });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  bootstrap(): Promise<BootstrapPayload> {
    return request<BootstrapPayload>('/api/bootstrap');
  },

  reverseGeocode(lat: number, lng: number): Promise<{
    lat: number;
    lng: number;
    address: string;
    city: string;
    stateRegion: string;
    postalCode: string;
    country: string;
  }> {
    return request(`/api/geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`);
  },

  registerCustomer(payload: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    addressLine?: string;
    city?: string;
    stateRegion?: string;
    postalCode?: string;
    country?: string;
    landmark?: string;
    liveLat?: number | null;
    liveLng?: number | null;
    liveAddress?: string;
  }): Promise<{ token: string; customer: CustomerProfile }> {
    return request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  loginCustomer(email: string, password: string): Promise<{ token: string; customer: CustomerProfile }> {
    return request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  getProfile(token: string): Promise<{ customer: CustomerProfile; orders: Order[] }> {
    return request('/api/profile', { method: 'GET' }, token);
  },

  updateProfile(
    token: string,
    payload: Partial<CustomerProfile>
  ): Promise<{ customer: CustomerProfile }> {
    return request(
      '/api/profile',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token
    );
  },

  createOrder(
    payload: {
      items: Array<{ productId: string; variantLabel: string; quantity: number }>;
      customerName: string;
      customerEmail: string;
      customerPhone: string;
      shippingAddress: string;
      city: string;
      stateRegion: string;
      postalCode: string;
      country: string;
      landmark: string;
      liveLat: number | null;
      liveLng: number | null;
      liveAddress: string;
      paymentMethodId: string;
      paymentReference: string;
      notes: string;
    },
    customerToken?: string | null
  ): Promise<{ order: Order }> {
    return request(
      '/api/orders',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      customerToken
    );
  },

  getOrder(orderNumber: string): Promise<{ order: Order }> {
    return request(`/api/orders/${encodeURIComponent(orderNumber)}`);
  },

  adminStatus(token?: string | null): Promise<AdminAuthStatus> {
    return request('/api/admin/status', { method: 'GET' }, token);
  },

  adminSetup(password: string): Promise<{ token: string }> {
    return request('/api/admin/setup', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },

  adminLogin(password: string): Promise<{ token: string }> {
    return request('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },

  adminOverview(token: string): Promise<{
    products: Product[];
    menuItems: MenuItem[];
    policyPages: PolicyPage[];
    paymentMethods: PaymentMethod[];
    orders: Order[];
    customers: CustomerProfile[];
    settings: StoreSettings;
    databaseMode: 'cloudflare-d1' | 'local-file';
  }> {
    return request('/api/admin/overview', { method: 'GET' }, token);
  },

  adminSaveProduct(token: string, product: Partial<Product>): Promise<{ product: Product }> {
    return request(
      '/api/admin/products',
      {
        method: 'POST',
        body: JSON.stringify(product),
      },
      token
    );
  },

  adminDeleteProduct(token: string, id: string): Promise<{ ok: boolean }> {
    return request(`/api/admin/products/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
  },

  adminSaveMenu(token: string, menuItem: Partial<MenuItem>): Promise<{ menuItem: MenuItem }> {
    return request(
      '/api/admin/menus',
      {
        method: 'POST',
        body: JSON.stringify(menuItem),
      },
      token
    );
  },

  adminDeleteMenu(token: string, id: string): Promise<{ ok: boolean }> {
    return request(`/api/admin/menus/${encodeURIComponent(id)}`, { method: 'DELETE' }, token);
  },

  adminSavePolicy(
    token: string,
    slug: string,
    policy: Partial<PolicyPage>
  ): Promise<{ policyPage: PolicyPage }> {
    return request(
      `/api/admin/policies/${encodeURIComponent(slug)}`,
      {
        method: 'PUT',
        body: JSON.stringify(policy),
      },
      token
    );
  },

  adminSavePaymentMethod(
    token: string,
    method: Partial<PaymentMethod>
  ): Promise<{ paymentMethod: PaymentMethod }> {
    return request(
      '/api/admin/payment-methods',
      {
        method: 'POST',
        body: JSON.stringify(method),
      },
      token
    );
  },

  adminDeletePaymentMethod(token: string, id: string): Promise<{ ok: boolean }> {
    return request(
      `/api/admin/payment-methods/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    );
  },

  adminUpdateOrder(
    token: string,
    id: string,
    updates: { orderStatus?: OrderStatus; paymentStatus?: PaymentStatus; trackingNumber?: string }
  ): Promise<{ order: Order }> {
    return request(
      `/api/admin/orders/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(updates),
      },
      token
    );
  },

  adminSaveSettings(token: string, settings: StoreSettings): Promise<{ settings: StoreSettings }> {
    return request(
      '/api/admin/settings',
      {
        method: 'PUT',
        body: JSON.stringify(settings),
      },
      token
    );
  },
};
