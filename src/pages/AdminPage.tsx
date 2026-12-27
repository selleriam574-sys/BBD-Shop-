import { useState, useEffect, useCallback } from 'react';
import { LogOut, Printer, MapPin, Save } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api } from '../lib/api';
import {
  formatMoney,
  type AdminAuthStatus,
  type CustomerProfile,
  type MenuItem,
  type Order,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
  type PolicyPage,
  type Product,
  type StoreSettings,
} from '../../shared/types';
import { ShippingLabelModal } from '../components/ShippingLabelModal';
import { AdminMenusTab } from '../components/admin/AdminMenusTab';
import { AdminPaymentsTab } from '../components/admin/AdminPaymentsTab';
import { AdminProductsTab } from '../components/admin/AdminProductsTab';
import { AdminPoliciesTab } from '../components/admin/AdminPoliciesTab';

type AdminTab = 'orders' | 'menus' | 'products' | 'payments' | 'policies' | 'customers' | 'settings';

export function AdminPage() {
  const { adminToken, setAdminToken, refreshStore, navigate, showToast } = useStore();
  const [status, setStatus] = useState<AdminAuthStatus | null>(null);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [tab, setTab] = useState<AdminTab>('orders');
  const [loadingData, setLoadingData] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [policyPages, setPolicyPages] = useState<PolicyPage[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [dbMode, setDbMode] = useState<'cloudflare-d1' | 'local-file'>('local-file');
  const [printOrder, setPrintOrder] = useState<Order | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    api
      .adminStatus(adminToken)
      .then((res) => {
        setStatus(res);
        setDbMode(res.databaseMode);
      })
      .catch(() => {
        setStatus({
          configured: false,
          requiresSetup: true,
          authenticated: false,
          databaseMode: 'local-file',
        });
      });
  }, [adminToken]);

  const loadOverview = useCallback(async (token: string) => {
    setLoadingData(true);
    try {
      const res = await api.adminOverview(token);
      setOrders(res.orders);
      setProducts(res.products);
      setMenuItems(res.menuItems);
      setPolicyPages(res.policyPages);
      setPaymentMethods(res.paymentMethods);
      setCustomers(res.customers);
      setSettings(res.settings);
      setDbMode(res.databaseMode);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Admin session expired.', 'error');
      setAdminToken(null);
    } finally {
      setLoadingData(false);
    }
  }, [setAdminToken, showToast]);

  useEffect(() => {
    if (adminToken) {
      loadOverview(adminToken);
    }
  }, [adminToken, loadOverview]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res = status?.requiresSetup
        ? await api.adminSetup(password)
        : await api.adminLogin(password);
      setAdminToken(res.token);
      setPassword('');
      showToast(
        status?.requiresSetup ? 'Admin password claimed and unlocked.' : 'Signed in to Admin Panel.',
        'success'
      );
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to unlock admin panel.');
    } finally {
      setAuthBusy(false);
    }
  };

  if (!status) {
    return (
      <div className="max-w-[520px] mx-auto px-4 py-20 text-center text-[#66615A]">
        Checking admin access...
      </div>
    );
  }

  if (!adminToken) {
    return (
      <div className="max-w-[480px] mx-auto px-4 py-14 sm:py-20">
        <form
          onSubmit={handleAuth}
          className="bg-white border border-[#E5E1D8] rounded-sm p-7 space-y-5"
        >
          <div>
            <p className="text-[12px] text-[#66615A]">Store Administration</p>
            <h1 className="mt-1 font-display text-3xl text-[#1A1918]">
              {status.requiresSetup ? 'Set up admin password' : 'Admin sign in'}
            </h1>
            <p className="mt-2 text-[14px] text-[#66615A]">
              {status.requiresSetup
                ? 'Choose your initial admin password to lock and manage menus, products, payment methods, policies, and printable order labels.'
                : 'Enter your admin password to manage menus, products, payment methods, and orders.'}
            </p>
          </div>

          <label className="block space-y-1.5">
            <span className="text-[13px] font-medium text-[#1A1918]">
              {status.requiresSetup ? 'New Admin Password (min 6 chars)' : 'Admin Password'}
            </span>
            <input
              required
              minLength={6}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-11 px-3.5 border border-[#E5E1D8] rounded-sm text-[14px] focus:border-[#1E3A34] focus:outline-none"
            />
          </label>

          {authError && (
            <p className="p-3 bg-[#FDF3F2] border border-[#E5B8B3] text-[#8B2635] text-[13px] rounded-sm">
              {authError}
            </p>
          )}

          <button
            type="submit"
            disabled={authBusy}
            className="w-full py-3 bg-[#1E3A34] hover:bg-[#152925] text-white text-[14px] font-medium rounded-sm cursor-pointer disabled:opacity-60"
          >
            {authBusy
              ? 'Verifying...'
              : status.requiresSetup
                ? 'Save Password & Open Admin'
                : 'Unlock Admin Panel'}
          </button>
        </form>
      </div>
    );
  }

  const currency = settings?.currencySymbol || '₹';
  const totalRevenue = orders
    .filter((o) => o.orderStatus !== 'cancelled')
    .reduce((sum, o) => sum + o.total, 0);

  const tabs: Array<{ id: AdminTab; label: string }> = [
    { id: 'orders', label: `Orders (${orders.length})` },
    { id: 'menus', label: `Menus (${menuItems.length})` },
    { id: 'products', label: `Products (${products.length})` },
    { id: 'payments', label: `Payments (${paymentMethods.length})` },
    { id: 'policies', label: 'About Us Pages' },
    { id: 'customers', label: `Customers (${customers.length})` },
    { id: 'settings', label: 'Store Settings' },
  ];

  const handleOrderUpdate = async (
    id: string,
    updates: { orderStatus?: OrderStatus; paymentStatus?: PaymentStatus; trackingNumber?: string }
  ) => {
    try {
      const res = await api.adminUpdateOrder(adminToken, id, updates);
      setOrders((prev) => prev.map((o) => (o.id === res.order.id ? res.order : o)));
      showToast('Order updated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update order.', 'error');
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#E5E1D8]">
        <div>
          <p className="text-[13px] text-[#66615A]">
            Admin Control Panel · Storage: {dbMode === 'cloudflare-d1' ? 'Cloudflare D1' : 'Local Store (D1 Ready)'}
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl text-[#1A1918]">
            Store Management
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="px-4 py-2 border border-[#E5E1D8] bg-white hover:border-[#1A1918] text-[13px] font-medium rounded-sm cursor-pointer"
          >
            View Storefront
          </button>
          <button
            type="button"
            onClick={() => {
              setAdminToken(null);
              showToast('Signed out of Admin Panel.');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1A1918] text-white text-[13px] font-medium rounded-sm cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Compact Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white border border-[#E5E1D8] rounded-sm">
          <p className="text-[12px] text-[#66615A]">Order Revenue</p>
          <p className="mt-1 font-mono-tabular text-2xl font-semibold text-[#1A1918]">
            {formatMoney(totalRevenue, currency)}
          </p>
        </div>
        <div className="p-4 bg-white border border-[#E5E1D8] rounded-sm">
          <p className="text-[12px] text-[#66615A]">Total Orders</p>
          <p className="mt-1 font-mono-tabular text-2xl font-semibold text-[#1A1918]">
            {orders.length}
          </p>
        </div>
        <div className="p-4 bg-white border border-[#E5E1D8] rounded-sm">
          <p className="text-[12px] text-[#66615A]">Active Products</p>
          <p className="mt-1 font-mono-tabular text-2xl font-semibold text-[#1A1918]">
            {products.filter((p) => p.isActive).length}
          </p>
        </div>
        <div className="p-4 bg-white border border-[#E5E1D8] rounded-sm">
          <p className="text-[12px] text-[#66615A]">Active Payments</p>
          <p className="mt-1 font-mono-tabular text-2xl font-semibold text-[#1A1918]">
            {paymentMethods.filter((pm) => pm.isEnabled).length}
          </p>
        </div>
      </div>

      {/* Tab Bar */}
      <div className="flex items-center gap-1 p-1 bg-[#F2F0EB] rounded-sm overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-[13px] font-medium rounded-sm whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              tab === t.id
                ? 'bg-white text-[#1A1918] shadow-xs'
                : 'text-[#66615A] hover:text-[#1A1918]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loadingData ? (
        <div className="py-16 text-center text-[#66615A]">Loading admin records...</div>
      ) : (
        <>
          {tab === 'orders' && (
            <div className="space-y-4">
              <h2 className="font-display text-2xl text-[#1A1918]">Orders &amp; Print Labels</h2>
              {orders.length === 0 ? (
                <p className="p-8 bg-white border border-[#E5E1D8] text-center text-[#66615A]">
                  No orders yet.
                </p>
              ) : (
                <div className="space-y-4">
                  {orders.map((ord) => (
                    <div
                      key={ord.id}
                      className="p-5 bg-white border border-[#E5E1D8] rounded-sm space-y-4"
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        <div>
                          <p className="text-[15px] font-semibold text-[#1A1918]">
                            <span className="font-mono-tabular">{ord.orderNumber}</span>
                            <span className="mx-2 text-[#E5E1D8]">|</span>
                            {ord.customerName}
                          </p>
                          <p className="text-[13px] text-[#66615A]">
                            {ord.customerPhone} · {ord.city}, {ord.postalCode} · {ord.paymentMethodName}
                            {ord.paymentReference ? ` (Ref: ${ord.paymentReference})` : ''}
                          </p>
                          {ord.liveLat !== null && ord.liveLng !== null && (
                            <p className="text-[12px] font-mono-tabular text-[#1E3A34] inline-flex items-center gap-1 mt-1">
                              <MapPin className="w-3.5 h-3.5" />
                              <span>
                                GPS: {ord.liveLat.toFixed(5)}, {ord.liveLng.toFixed(5)}
                              </span>
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <span className="font-mono-tabular text-[16px] font-semibold text-[#1A1918] mr-2">
                            {formatMoney(ord.total, currency)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setPrintOrder(ord)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1E3A34] hover:bg-[#152925] text-white text-[13px] font-medium rounded-sm cursor-pointer"
                          >
                            <Printer className="w-4 h-4" />
                            <span>Print Label</span>
                          </button>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[#E5E1D8] grid grid-cols-1 sm:grid-cols-3 gap-3 text-[13px]">
                        <label className="space-y-1">
                          <span className="text-[11px] text-[#66615A]">Order Status</span>
                          <select
                            value={ord.orderStatus}
                            onChange={(e) =>
                              handleOrderUpdate(ord.id, {
                                orderStatus: e.target.value as OrderStatus,
                              })
                            }
                            className="w-full h-9 px-2.5 border border-[#E5E1D8] rounded-sm bg-white"
                          >
                            <option value="confirmed">Confirmed</option>
                            <option value="packed">Packed</option>
                            <option value="shipped">Shipped</option>
                            <option value="delivered">Delivered</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="text-[11px] text-[#66615A]">Payment Status</span>
                          <select
                            value={ord.paymentStatus}
                            onChange={(e) =>
                              handleOrderUpdate(ord.id, {
                                paymentStatus: e.target.value as PaymentStatus,
                              })
                            }
                            className="w-full h-9 px-2.5 border border-[#E5E1D8] rounded-sm bg-white"
                          >
                            <option value="pending">Pending</option>
                            <option value="awaiting_verification">Awaiting Verification</option>
                            <option value="paid">Paid</option>
                            <option value="refunded">Refunded</option>
                          </select>
                        </label>
                        <div className="space-y-1">
                          <span className="text-[11px] text-[#66615A]">Tracking ID</span>
                          <p className="h-9 px-2.5 flex items-center bg-[#FAF9F6] border border-[#E5E1D8] rounded-sm font-mono-tabular text-[12px]">
                            {ord.trackingNumber}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'menus' && (
            <AdminMenusTab
              menuItems={menuItems}
              onPreview={(slug) => navigate(`/menu/${slug}`)}
              onSave={async (item) => {
                await api.adminSaveMenu(adminToken, item);
                await loadOverview(adminToken);
                await refreshStore();
                showToast('Menu item & personal page saved.', 'success');
              }}
              onDelete={async (id) => {
                await api.adminDeleteMenu(adminToken, id);
                await loadOverview(adminToken);
                await refreshStore();
                showToast('Menu item deleted.');
              }}
            />
          )}

          {tab === 'products' && (
            <AdminProductsTab
              products={products}
              currencySymbol={currency}
              onPreview={(slug) => navigate(`/products/${slug}`)}
              onSave={async (p) => {
                await api.adminSaveProduct(adminToken, p);
                await loadOverview(adminToken);
                await refreshStore();
                showToast('Product saved.', 'success');
              }}
              onDelete={async (id) => {
                await api.adminDeleteProduct(adminToken, id);
                await loadOverview(adminToken);
                await refreshStore();
                showToast('Product deleted.');
              }}
            />
          )}

          {tab === 'payments' && (
            <AdminPaymentsTab
              paymentMethods={paymentMethods}
              currencySymbol={currency}
              onSave={async (pm) => {
                await api.adminSavePaymentMethod(adminToken, pm);
                await loadOverview(adminToken);
                await refreshStore();
                showToast('Payment method updated live.', 'success');
              }}
              onDelete={async (id) => {
                await api.adminDeletePaymentMethod(adminToken, id);
                await loadOverview(adminToken);
                await refreshStore();
                showToast('Payment method deleted.');
              }}
            />
          )}

          {tab === 'policies' && (
            <AdminPoliciesTab
              policyPages={policyPages}
              onPreview={(slug) => navigate(`/about/${slug}`)}
              onSave={async (slug, page) => {
                await api.adminSavePolicy(adminToken, slug, page);
                await loadOverview(adminToken);
                await refreshStore();
                showToast('About Us page updated.', 'success');
              }}
            />
          )}

          {tab === 'customers' && (
            <div className="space-y-4">
              <h2 className="font-display text-2xl text-[#1A1918]">Registered Customer Profiles</h2>
              {customers.length === 0 ? (
                <p className="p-8 bg-white border border-[#E5E1D8] text-center text-[#66615A]">
                  No registered customer accounts yet. Customers can register from `/profile`.
                </p>
              ) : (
                <div className="bg-white border border-[#E5E1D8] rounded-sm divide-y divide-[#E5E1D8]">
                  {customers.map((c) => (
                    <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="text-[15px] font-semibold text-[#1A1918]">{c.fullName}</p>
                        <p className="text-[13px] text-[#66615A]">
                          {c.email} · {c.phone || 'No phone'}
                        </p>
                        <p className="text-[12px] text-[#403D38] mt-0.5">
                          {c.addressLine || 'No saved address'} {c.city ? `, ${c.city}` : ''}{' '}
                          {c.postalCode ? ` ${c.postalCode}` : ''}
                        </p>
                      </div>
                      {c.liveLat !== null && c.liveLng !== null && (
                        <p className="font-mono-tabular text-[12px] text-[#1E3A34]">
                          GPS: {c.liveLat.toFixed(4)}, {c.liveLng.toFixed(4)}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'settings' && settings && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingSettings(true);
                try {
                  await api.adminSaveSettings(adminToken, settings);
                  await refreshStore();
                  showToast('Store settings saved.', 'success');
                } finally {
                  setSavingSettings(false);
                }
              }}
              className="bg-white border border-[#E5E1D8] rounded-sm p-6 space-y-5 max-w-3xl"
            >
              <h2 className="font-display text-2xl text-[#1A1918]">Store &amp; Shipping Label Settings</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="space-y-1">
                  <span className="text-[12px] font-medium">Store Name</span>
                  <input
                    type="text"
                    value={settings.storeName}
                    onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[12px] font-medium">Currency Symbol</span>
                  <input
                    type="text"
                    value={settings.currencySymbol}
                    onChange={(e) => setSettings({ ...settings, currencySymbol: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[12px] font-medium">Free Shipping Threshold</span>
                  <input
                    type="number"
                    value={settings.freeShippingThreshold}
                    onChange={(e) =>
                      setSettings({ ...settings, freeShippingThreshold: Number(e.target.value) })
                    }
                    className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[12px] font-medium">Standard Shipping Fee</span>
                  <input
                    type="number"
                    value={settings.standardShippingFee}
                    onChange={(e) =>
                      setSettings({ ...settings, standardShippingFee: Number(e.target.value) })
                    }
                    className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-[12px] font-medium">Hero Headline</span>
                  <input
                    type="text"
                    value={settings.heroTitle}
                    onChange={(e) => setSettings({ ...settings, heroTitle: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-[12px] font-medium">Announcement Strip</span>
                  <input
                    type="text"
                    value={settings.announcementText}
                    onChange={(e) => setSettings({ ...settings, announcementText: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[12px] font-medium">Label Sender Name</span>
                  <input
                    type="text"
                    value={settings.senderName}
                    onChange={(e) => setSettings({ ...settings, senderName: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[12px] font-medium">Label Sender Phone</span>
                  <input
                    type="text"
                    value={settings.senderPhone}
                    onChange={(e) => setSettings({ ...settings, senderPhone: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-[12px] font-medium">Label Sender Street Address</span>
                  <input
                    type="text"
                    value={settings.senderAddress}
                    onChange={(e) => setSettings({ ...settings, senderAddress: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[12px] font-medium">Label Sender City &amp; State</span>
                  <input
                    type="text"
                    value={settings.senderCity}
                    onChange={(e) => setSettings({ ...settings, senderCity: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[12px] font-medium">Label Sender Postal Code</span>
                  <input
                    type="text"
                    value={settings.senderPostal}
                    onChange={(e) => setSettings({ ...settings, senderPostal: e.target.value })}
                    className="w-full h-10 px-3 border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-[#1E3A34] text-white text-[14px] font-medium rounded-sm cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{savingSettings ? 'Saving...' : 'Save Settings'}</span>
              </button>
            </form>
          )}
        </>
      )}

      {printOrder && settings && (
        <ShippingLabelModal
          order={printOrder}
          settings={settings}
          onClose={() => setPrintOrder(null)}
        />
      )}
    </div>
  );
}
