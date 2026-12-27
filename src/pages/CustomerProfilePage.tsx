import { useState, useEffect } from 'react';
import { LogOut, MapPin, Package, Save } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { api } from '../lib/api';
import { useLiveLocation } from '../lib/useLiveLocation';
import { formatMoney, type Order } from '../../shared/types';

export function CustomerProfilePage() {
  const {
    customer,
    customerToken,
    setCustomerSession,
    liveLocation,
    setLiveLocation,
    settings,
    navigate,
    showToast,
  } = useStore();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [stateRegion, setStateRegion] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('India');
  const [landmark, setLandmark] = useState('');
  const [liveLat, setLiveLat] = useState<number | null>(null);
  const [liveLng, setLiveLng] = useState<number | null>(null);
  const [liveAddress, setLiveAddress] = useState('');

  const { locating, error: locError, detectLocation } = useLiveLocation();

  useEffect(() => {
    if (!customerToken) return;
    api
      .getProfile(customerToken)
      .then((res) => {
        setCustomerSession(customerToken, res.customer);
        setOrders(res.orders);
        setFullName(res.customer.fullName);
        setPhone(res.customer.phone);
        setAddressLine(res.customer.addressLine);
        setCity(res.customer.city);
        setStateRegion(res.customer.stateRegion);
        setPostalCode(res.customer.postalCode);
        setCountry(res.customer.country || 'India');
        setLandmark(res.customer.landmark);
        setLiveLat(res.customer.liveLat);
        setLiveLng(res.customer.liveLng);
        setLiveAddress(res.customer.liveAddress);
      })
      .catch(() => {
        setCustomerSession(null, null);
      });
  }, [customerToken]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      if (mode === 'register') {
        const res = await api.registerCustomer({
          email: authEmail,
          password: authPassword,
          fullName: authName,
          phone: authPhone,
          liveLat: liveLocation?.lat ?? null,
          liveLng: liveLocation?.lng ?? null,
          liveAddress: liveLocation?.address ?? '',
        });
        setCustomerSession(res.token, res.customer);
        showToast('Customer profile created.', 'success');
      } else {
        const res = await api.loginCustomer(authEmail, authPassword);
        setCustomerSession(res.token, res.customer);
        showToast(`Welcome back, ${res.customer.fullName}.`, 'success');
      }
      setAuthPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleDetectLocation = async () => {
    const loc = await detectLocation();
    if (!loc) return;
    setLiveLocation(loc);
    setLiveLat(loc.lat);
    setLiveLng(loc.lng);
    setLiveAddress(loc.address);
    if (!addressLine) setAddressLine(loc.address);
    if (loc.city && !city) setCity(loc.city);
    if (loc.stateRegion && !stateRegion) setStateRegion(loc.stateRegion);
    if (loc.postalCode && !postalCode) setPostalCode(loc.postalCode);
    if (loc.country) setCountry(loc.country);
    showToast('Live location detected. Click Save Profile to store it.', 'success');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerToken) return;
    setSaving(true);
    try {
      const res = await api.updateProfile(customerToken, {
        fullName,
        phone,
        addressLine,
        city,
        stateRegion,
        postalCode,
        country,
        landmark,
        liveLat,
        liveLng,
        liveAddress,
      });
      setCustomerSession(customerToken, res.customer);
      showToast('Profile details saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!customer || !customerToken) {
    return (
      <div className="max-w-[520px] mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="bg-white border border-[#E5E1D8] rounded-sm p-6 sm:p-8 space-y-6">
          <div>
            <p className="text-[13px] text-[#66615A]">Customer Account</p>
            <h1 className="mt-1 font-display text-3xl text-[#1A1918]">
              {mode === 'login' ? 'Sign in to your profile' : 'Create customer profile'}
            </h1>
            <p className="mt-2 text-[14px] text-[#66615A]">
              Save your delivery address, live GPS pin, and view order history in one place.
            </p>
          </div>

          <div className="grid grid-cols-2 p-1 bg-[#F2F0EB] rounded-sm">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setAuthError(null);
              }}
              className={`py-2 text-[13px] font-medium rounded-sm cursor-pointer ${
                mode === 'login' ? 'bg-white text-[#1A1918] shadow-xs' : 'text-[#66615A]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setAuthError(null);
              }}
              className={`py-2 text-[13px] font-medium rounded-sm cursor-pointer ${
                mode === 'register' ? 'bg-white text-[#1A1918] shadow-xs' : 'text-[#66615A]'
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            {mode === 'register' && (
              <>
                <label className="block space-y-1.5">
                  <span className="text-[13px] font-medium text-[#1A1918]">Full Name *</span>
                  <input
                    required
                    type="text"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    className="w-full h-11 px-3.5 border border-[#E5E1D8] rounded-sm text-[14px] focus:border-[#1E3A34] focus:outline-none"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-[13px] font-medium text-[#1A1918]">Phone Number</span>
                  <input
                    type="tel"
                    value={authPhone}
                    onChange={(e) => setAuthPhone(e.target.value)}
                    className="w-full h-11 px-3.5 border border-[#E5E1D8] rounded-sm text-[14px] focus:border-[#1E3A34] focus:outline-none"
                  />
                </label>
              </>
            )}

            <label className="block space-y-1.5">
              <span className="text-[13px] font-medium text-[#1A1918]">Email Address *</span>
              <input
                required
                type="email"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
                className="w-full h-11 px-3.5 border border-[#E5E1D8] rounded-sm text-[14px] focus:border-[#1E3A34] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-[13px] font-medium text-[#1A1918]">Password *</span>
              <input
                required
                minLength={6}
                type="password"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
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
                ? 'Please wait...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Profile'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-12">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#E5E1D8]">
        <div>
          <p className="text-[13px] text-[#66615A]">Customer Profile</p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl text-[#1A1918]">
            {customer.fullName}
          </h1>
          <p className="text-[14px] text-[#66615A] mt-0.5">{customer.email}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCustomerSession(null, null);
            showToast('Signed out of customer profile.');
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#E5E1D8] bg-white hover:border-[#1A1918] text-[13px] font-medium text-[#1A1918] rounded-sm cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-7 bg-white border border-[#E5E1D8] rounded-sm p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-2xl text-[#1A1918]">Saved Details &amp; Address</h2>
            <button
              type="button"
              onClick={handleDetectLocation}
              disabled={locating}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#1E3A34] text-[#1E3A34] hover:bg-[#F2F0EB] text-[12px] font-medium rounded-sm cursor-pointer disabled:opacity-60"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>{locating ? 'Locating...' : 'Pin Live Location'}</span>
            </button>
          </div>

          {locError && <p className="text-[12px] text-[#8B2635]">{locError}</p>}

          {liveLat !== null && liveLng !== null && (
            <div className="p-3.5 bg-[#F2F0EB] border border-[#E5E1D8] rounded-sm text-[13px] space-y-0.5">
              <p className="font-medium text-[#1A1918]">Saved Live Location</p>
              {liveAddress && <p className="text-[#403D38]">{liveAddress}</p>}
              <p className="font-mono-tabular text-[11px] text-[#66615A]">
                {liveLat.toFixed(5)}, {liveLng.toFixed(5)}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-[13px] font-medium text-[#1A1918]">Full Name</span>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-11 px-3.5 border border-[#E5E1D8] rounded-sm text-[14px] focus:border-[#1E3A34] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-[13px] font-medium text-[#1A1918]">Phone Number</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full h-11 px-3.5 border border-[#E5E1D8] rounded-sm text-[14px] focus:border-[#1E3A34] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-[13px] font-medium text-[#1A1918]">Default Shipping Address</span>
              <textarea
                rows={2}
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                className="w-full p-3.5 border border-[#E5E1D8] rounded-sm text-[14px] focus:border-[#1E3A34] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-[13px] font-medium text-[#1A1918]">City</span>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full h-11 px-3.5 border border-[#E5E1D8] rounded-sm text-[14px] focus:border-[#1E3A34] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-[13px] font-medium text-[#1A1918]">State / Region</span>
              <input
                type="text"
                value={stateRegion}
                onChange={(e) => setStateRegion(e.target.value)}
                className="w-full h-11 px-3.5 border border-[#E5E1D8] rounded-sm text-[14px] focus:border-[#1E3A34] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-[13px] font-medium text-[#1A1918]">Postal / PIN Code</span>
              <input
                type="text"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className="w-full h-11 px-3.5 border border-[#E5E1D8] rounded-sm text-[14px] font-mono-tabular focus:border-[#1E3A34] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-[13px] font-medium text-[#1A1918]">Landmark</span>
              <input
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                className="w-full h-11 px-3.5 border border-[#E5E1D8] rounded-sm text-[14px] focus:border-[#1E3A34] focus:outline-none"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#1E3A34] hover:bg-[#152925] text-white text-[14px] font-medium rounded-sm cursor-pointer disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Profile'}</span>
          </button>
        </form>

        <section className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-2xl text-[#1A1918] flex items-center gap-2">
            <Package className="w-5 h-5 text-[#1E3A34]" />
            <span>Your Orders</span>
          </h2>

          {orders.length === 0 ? (
            <div className="p-8 bg-white border border-[#E5E1D8] rounded-sm text-center">
              <p className="text-[14px] text-[#66615A]">No orders linked to this profile yet.</p>
              <button
                type="button"
                onClick={() => navigate('/menu/shop')}
                className="mt-4 px-5 py-2.5 bg-[#1E3A34] text-white text-[13px] font-medium rounded-sm cursor-pointer"
              >
                Start Shopping
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => navigate(`/thank-you/${ord.orderNumber}`)}
                  className="w-full text-left p-4 bg-white border border-[#E5E1D8] hover:border-[#1E3A34] rounded-sm transition-colors cursor-pointer space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[14px] font-semibold text-[#1A1918]">
                      {ord.orderNumber}
                    </span>
                    <span className="font-mono-tabular text-[14px] font-medium text-[#1A1918]">
                      {formatMoney(ord.total, settings.currencySymbol)}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#66615A] capitalize">
                    {ord.orderStatus} · {ord.paymentMethodName} ·{' '}
                    {new Date(ord.createdAt).toLocaleDateString('en-IN')}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
