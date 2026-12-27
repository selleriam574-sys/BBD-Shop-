import dotenv from 'dotenv';
dotenv.config();

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import {
  extractBearerToken,
  hashPassword,
  safeEqualString,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
  type SessionClaims,
} from './server/auth.ts';
import { getDatabaseMode, initDatabase, repo, stripPassword } from './server/db.ts';
import {
  isSafeUrl,
  slugify,
  type MenuItem,
  type Order,
  type OrderItem,
  type OrderStatus,
  type PageSection,
  type PaymentMethod,
  type PaymentStatus,
  type PolicyPage,
  type Product,
  type StoreSettings,
} from './shared/types.ts';

type AuthedRequest = Request & { session?: SessionClaims };

function cleanStr(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function cleanNum(val: unknown, fallback = 0, min = 0, max = 10_000_000): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function cleanOptionalNum(val: unknown, min = -180, max = 180): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
}

function cleanSections(val: unknown): PageSection[] {
  if (!Array.isArray(val)) return [];
  return val
    .slice(0, 20)
    .map((s) => ({
      heading: cleanStr((s as Record<string, unknown>)?.heading, 200),
      body: cleanStr((s as Record<string, unknown>)?.body, 4000),
    }))
    .filter((s) => s.heading.length > 0 || s.body.length > 0);
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req.headers.authorization);
  const claims = verifySessionToken(token);
  if (!claims || claims.role !== 'admin') {
    res.status(401).json({ error: 'Admin sign-in required.' });
    return;
  }
  req.session = claims;
  next();
}

function requireCustomer(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req.headers.authorization);
  const claims = verifySessionToken(token);
  if (!claims || claims.role !== 'customer') {
    res.status(401).json({ error: 'Please sign in to access your profile.' });
    return;
  }
  req.session = claims;
  next();
}

function getOptionalSession(req: Request): SessionClaims | null {
  const token = extractBearerToken(req.headers.authorization);
  return verifySessionToken(token);
}

const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  'confirmed',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
]);

const VALID_PAYMENT_STATUSES = new Set<PaymentStatus>([
  'pending',
  'awaiting_verification',
  'paid',
  'refunded',
]);

const VALID_PAYMENT_TYPES = new Set(['cod', 'upi', 'bank', 'card', 'wallet']);

async function startServer(): Promise<void> {
  await initDatabase();

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Public bootstrap data for fast initial storefront load
  app.get('/api/bootstrap', async (_req: Request, res: Response) => {
    try {
      const [products, menuItems, policyPages, paymentMethods, settings] = await Promise.all([
        repo.listProducts(),
        repo.listMenuItems(),
        repo.listPolicyPages(),
        repo.listPaymentMethods(),
        repo.getSettings(),
      ]);
      res.json({
        products: products.filter((p) => p.isActive),
        menuItems: menuItems.filter((m) => m.isVisible),
        policyPages,
        paymentMethods: paymentMethods.filter((pm) => pm.isEnabled),
        settings,
        databaseMode: getDatabaseMode(),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load store data.' });
    }
  });

  // Safe server-side reverse geocoder (Nominatim only; strict numeric coordinate bounds)
  app.get('/api/geocode', async (req: Request, res: Response) => {
    const lat = cleanOptionalNum(req.query.lat, -90, 90);
    const lng = cleanOptionalNum(req.query.lng, -180, 180);
    if (lat === null || lng === null) {
      res.status(400).json({ error: 'Valid latitude and longitude are required.' });
      return;
    }
    try {
      const url = new URL('https://nominatim.openstreetmap.org/reverse');
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('lat', lat.toFixed(6));
      url.searchParams.set('lon', lng.toFixed(6));
      url.searchParams.set('zoom', '18');
      url.searchParams.set('addressdetails', '1');

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const geoRes = await fetch(url.toString(), {
        signal: controller.signal,
        headers: {
          'User-Agent': 'SolisGoodsStorefront/1.0',
          Accept: 'application/json',
        },
      });
      clearTimeout(timeout);

      if (!geoRes.ok) {
        res.json({
          lat,
          lng,
          address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          city: '',
          stateRegion: '',
          postalCode: '',
          country: '',
        });
        return;
      }

      const data = (await geoRes.json()) as {
        display_name?: string;
        address?: Record<string, string>;
      };
      const addr = data.address ?? {};
      const city = addr.city || addr.town || addr.village || addr.suburb || addr.county || '';
      const stateRegion = addr.state || '';
      const postalCode = addr.postcode || '';
      const country = addr.country || '';
      res.json({
        lat,
        lng,
        address: data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        city,
        stateRegion,
        postalCode,
        country,
      });
    } catch {
      res.json({
        lat,
        lng,
        address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        city: '',
        stateRegion: '',
        postalCode: '',
        country: '',
      });
    }
  });

  // Public single product detail fetch
  app.get('/api/products/:slug', async (req: Request, res: Response) => {
    try {
      const product = await repo.getProductByIdOrSlug(cleanStr(req.params.slug, 140));
      if (!product || !product.isActive) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ product });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Database error.' });
    }
  });

  // --- Customer Auth & Profile Routes ---
  app.post('/api/auth/register', async (req: Request, res: Response) => {
    try {
      const email = cleanStr(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const fullName = cleanStr(req.body?.fullName, 120);
      const phone = cleanStr(req.body?.phone, 40);

      if (!email || !email.includes('@')) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'Password must be at least 6 characters.' });
        return;
      }
      if (!fullName) {
        res.status(400).json({ error: 'Please enter your full name.' });
        return;
      }

      const existing = await repo.findCustomerByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const now = new Date().toISOString();
      const passwordHash = await hashPassword(password);
      const id = repo.newId('cust');
      const profile = await repo.upsertCustomer({
        id,
        email,
        passwordHash,
        fullName,
        phone,
        addressLine: cleanStr(req.body?.addressLine, 260),
        city: cleanStr(req.body?.city, 100),
        stateRegion: cleanStr(req.body?.stateRegion, 100),
        postalCode: cleanStr(req.body?.postalCode, 30),
        country: cleanStr(req.body?.country, 80) || 'India',
        landmark: cleanStr(req.body?.landmark, 160),
        liveLat: cleanOptionalNum(req.body?.liveLat, -90, 90),
        liveLng: cleanOptionalNum(req.body?.liveLng, -180, 180),
        liveAddress: cleanStr(req.body?.liveAddress, 320),
        createdAt: now,
        updatedAt: now,
      });

      const token = signSessionToken({ sub: id, role: 'customer', email });
      res.status(201).json({ token, customer: profile });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Registration failed.' });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const email = cleanStr(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!email || !password) {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }
      const customer = await repo.findCustomerByEmail(email);
      if (!customer || !(await verifyPassword(password, customer.passwordHash))) {
        res.status(401).json({ error: 'Incorrect email or password.' });
        return;
      }
      const token = signSessionToken({ sub: customer.id, role: 'customer', email: customer.email });
      res.json({ token, customer: stripPassword(customer) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Sign-in failed.' });
    }
  });

  app.get('/api/profile', requireCustomer, async (req: AuthedRequest, res: Response) => {
    try {
      const customer = await repo.findCustomerById(req.session!.sub);
      if (!customer) {
        res.status(404).json({ error: 'Profile not found.' });
        return;
      }
      const orders = await repo.listOrdersByCustomer(customer.id);
      res.json({ customer: stripPassword(customer), orders });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load profile.' });
    }
  });

  app.put('/api/profile', requireCustomer, async (req: AuthedRequest, res: Response) => {
    try {
      const existing = await repo.findCustomerById(req.session!.sub);
      if (!existing) {
        res.status(404).json({ error: 'Profile not found.' });
        return;
      }
      const updated = await repo.upsertCustomer({
        ...existing,
        fullName: cleanStr(req.body?.fullName, 120) || existing.fullName,
        phone: cleanStr(req.body?.phone, 40),
        addressLine: cleanStr(req.body?.addressLine, 260),
        city: cleanStr(req.body?.city, 100),
        stateRegion: cleanStr(req.body?.stateRegion, 100),
        postalCode: cleanStr(req.body?.postalCode, 30),
        country: cleanStr(req.body?.country, 80) || 'India',
        landmark: cleanStr(req.body?.landmark, 160),
        liveLat: cleanOptionalNum(req.body?.liveLat, -90, 90),
        liveLng: cleanOptionalNum(req.body?.liveLng, -180, 180),
        liveAddress: cleanStr(req.body?.liveAddress, 320),
        updatedAt: new Date().toISOString(),
      });
      res.json({ customer: updated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save profile.' });
    }
  });

  // --- Orders (Public Placement + Receipt Lookup) ---
  app.post('/api/orders', async (req: Request, res: Response) => {
    try {
      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      if (rawItems.length === 0 || rawItems.length > 30) {
        res.status(400).json({ error: 'Your bag is empty.' });
        return;
      }

      const customerName = cleanStr(req.body?.customerName, 120);
      const customerPhone = cleanStr(req.body?.customerPhone, 40);
      const customerEmail = cleanStr(req.body?.customerEmail, 160);
      const shippingAddress = cleanStr(req.body?.shippingAddress, 260);
      const city = cleanStr(req.body?.city, 100);
      const stateRegion = cleanStr(req.body?.stateRegion, 100);
      const postalCode = cleanStr(req.body?.postalCode, 30);
      const country = cleanStr(req.body?.country, 80) || 'India';
      const landmark = cleanStr(req.body?.landmark, 160);
      const paymentMethodId = cleanStr(req.body?.paymentMethodId, 100);
      const paymentReference = cleanStr(req.body?.paymentReference, 120);
      const notes = cleanStr(req.body?.notes, 500);
      const liveLat = cleanOptionalNum(req.body?.liveLat, -90, 90);
      const liveLng = cleanOptionalNum(req.body?.liveLng, -180, 180);
      const liveAddress = cleanStr(req.body?.liveAddress, 320);

      if (!customerName || !customerPhone || !shippingAddress || !city || !postalCode) {
        res.status(400).json({ error: 'Please complete your name, phone, address, city, and postal code.' });
        return;
      }

      const [allProducts, allMethods, settings] = await Promise.all([
        repo.listProducts(),
        repo.listPaymentMethods(),
        repo.getSettings(),
      ]);

      const paymentMethod = allMethods.find((m) => m.id === paymentMethodId && m.isEnabled);
      if (!paymentMethod) {
        res.status(400).json({ error: 'Please select an available payment method.' });
        return;
      }

      const orderItems: OrderItem[] = [];
      let subtotal = 0;

      for (const raw of rawItems) {
        const pid = cleanStr((raw as Record<string, unknown>)?.productId, 100);
        const variantLabel = cleanStr((raw as Record<string, unknown>)?.variantLabel, 80);
        const qty = Math.floor(cleanNum((raw as Record<string, unknown>)?.quantity, 1, 1, 50));
        const prod = allProducts.find((p) => p.id === pid && p.isActive);
        if (!prod) continue;
        const matchedVariant = prod.variants.find((v) => v.label === variantLabel);
        const unitPrice = prod.price + (matchedVariant ? matchedVariant.priceDelta : 0);
        subtotal += unitPrice * qty;
        orderItems.push({
          productId: prod.id,
          slug: prod.slug,
          sku: prod.sku,
          name: prod.name,
          variantLabel: matchedVariant ? matchedVariant.label : variantLabel || 'Standard',
          unitPrice,
          quantity: qty,
          weightGrams: prod.weightGrams,
          imageUrl: prod.imageUrl,
        });
      }

      if (orderItems.length === 0) {
        res.status(400).json({ error: 'None of the selected products are currently available.' });
        return;
      }

      if (subtotal < paymentMethod.minOrderAmount) {
        res.status(400).json({
          error: `${paymentMethod.name} requires a minimum order of ${settings.currencySymbol}${paymentMethod.minOrderAmount}.`,
        });
        return;
      }

      const shippingFee = subtotal >= settings.freeShippingThreshold ? 0 : settings.standardShippingFee;
      const paymentFee = Math.max(0, paymentMethod.extraFee || 0);
      const total = subtotal + shippingFee + paymentFee;

      const session = getOptionalSession(req);
      const customerId = session?.role === 'customer' ? session.sub : null;

      const orderCode = crypto.randomBytes(3).toString('hex').toUpperCase();
      const orderNumber = `SG-${new Date().getFullYear()}-${orderCode}`;
      const trackingCode = crypto.randomBytes(4).toString('hex').toUpperCase();
      const trackingNumber = `TRK-${trackingCode}`;
      const now = new Date().toISOString();

      const order: Order = {
        id: repo.newId('ord'),
        orderNumber,
        trackingNumber,
        customerId,
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress,
        city,
        stateRegion,
        postalCode,
        country,
        landmark,
        liveLat,
        liveLng,
        liveAddress,
        paymentMethodId: paymentMethod.id,
        paymentMethodName: paymentMethod.name,
        paymentMethodCode: paymentMethod.code,
        paymentReference,
        paymentStatus:
          paymentMethod.type === 'cod'
            ? 'pending'
            : paymentReference
              ? 'awaiting_verification'
              : 'pending',
        orderStatus: 'confirmed',
        items: orderItems,
        subtotal,
        shippingFee,
        paymentFee,
        total,
        notes,
        createdAt: now,
        updatedAt: now,
      };

      const saved = await repo.insertOrder(order);
      res.status(201).json({ order: saved });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Order creation failed.' });
    }
  });

  app.get('/api/orders/:orderNumber', async (req: Request, res: Response) => {
    try {
      const order = await repo.getOrderByNumber(cleanStr(req.params.orderNumber, 80));
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      res.json({ order });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Database error.' });
    }
  });

  // --- Admin Auth (env passcode override + one-time first-run claim hash) ---
  app.get('/api/admin/status', async (req: Request, res: Response) => {
    const envPass = process.env.ADMIN_PASSCODE?.trim() || '';
    const storedHash = await repo.getAdminPasswordHash();
    const configured = Boolean(envPass || storedHash);
    const claims = getOptionalSession(req);
    res.json({
      configured,
      requiresSetup: !configured,
      authenticated: claims?.role === 'admin',
      databaseMode: getDatabaseMode(),
    });
  });

  app.post('/api/admin/setup', async (req: Request, res: Response) => {
    try {
      const envPass = process.env.ADMIN_PASSCODE?.trim() || '';
      const storedHash = await repo.getAdminPasswordHash();
      if (envPass || storedHash) {
        res.status(403).json({ error: 'Admin password is already configured.' });
        return;
      }
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: 'Choose an admin password with at least 6 characters.' });
        return;
      }
      const hash = await hashPassword(password);
      await repo.saveAdminPasswordHash(hash);
      const token = signSessionToken({ sub: 'admin', role: 'admin' });
      res.status(201).json({ token });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Admin setup failed.' });
    }
  });

  app.post('/api/admin/login', async (req: Request, res: Response) => {
    try {
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!password) {
        res.status(400).json({ error: 'Please enter the admin password.' });
        return;
      }
      const envPass = process.env.ADMIN_PASSCODE?.trim() || '';
      if (envPass) {
        if (!safeEqualString(password, envPass)) {
          res.status(401).json({ error: 'Incorrect admin password.' });
          return;
        }
        const token = signSessionToken({ sub: 'admin', role: 'admin' });
        res.json({ token });
        return;
      }
      const storedHash = await repo.getAdminPasswordHash();
      if (!storedHash) {
        res.status(403).json({ error: 'Admin password has not been set up yet.' });
        return;
      }
      const valid = await verifyPassword(password, storedHash);
      if (!valid) {
        res.status(401).json({ error: 'Incorrect admin password.' });
        return;
      }
      const token = signSessionToken({ sub: 'admin', role: 'admin' });
      res.json({ token });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Admin login failed.' });
    }
  });

  // --- Protected Admin Data Routes ---
  app.get('/api/admin/overview', requireAdmin, async (_req: AuthedRequest, res: Response) => {
    try {
      const [products, menuItems, policyPages, paymentMethods, orders, customers, settings] =
        await Promise.all([
          repo.listProducts(),
          repo.listMenuItems(),
          repo.listPolicyPages(),
          repo.listPaymentMethods(),
          repo.listOrders(),
          repo.listCustomers(),
          repo.getSettings(),
        ]);
      res.json({
        products,
        menuItems,
        policyPages,
        paymentMethods,
        orders,
        customers,
        settings,
        databaseMode: getDatabaseMode(),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load admin overview.' });
    }
  });

  // Products CRUD
  app.post('/api/admin/products', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const name = cleanStr(req.body?.name, 140);
      if (!name) {
        res.status(400).json({ error: 'Product name is required.' });
        return;
      }
      const imageUrl = cleanStr(req.body?.imageUrl, 500);
      if (!isSafeUrl(imageUrl)) {
        res.status(400).json({ error: 'Product image URL must use https://, http://, or a relative path.' });
        return;
      }
      const id = cleanStr(req.body?.id, 100) || repo.newId('prod');
      const slug = slugify(cleanStr(req.body?.slug, 140) || name) || id;
      const product: Product = {
        id,
        slug,
        sku: cleanStr(req.body?.sku, 40) || `SG-${id.slice(-5).toUpperCase()}`,
        name,
        category: cleanStr(req.body?.category, 60) || 'Ceramics',
        price: cleanNum(req.body?.price, 0, 0, 10_000_000),
        compareAtPrice:
          req.body?.compareAtPrice === null || req.body?.compareAtPrice === '' || req.body?.compareAtPrice === undefined
            ? null
            : cleanNum(req.body.compareAtPrice, 0, 0, 10_000_000),
        stock: Math.floor(cleanNum(req.body?.stock, 0, 0, 100_000)),
        shortDescription: cleanStr(req.body?.shortDescription, 280),
        description: cleanStr(req.body?.description, 4000),
        material: cleanStr(req.body?.material, 140),
        dimensions: cleanStr(req.body?.dimensions, 140),
        weightGrams: Math.floor(cleanNum(req.body?.weightGrams, 500, 10, 100_000)),
        imageUrl,
        variants: Array.isArray(req.body?.variants)
          ? req.body.variants.slice(0, 10).map((v: Record<string, unknown>, idx: number) => ({
              id: cleanStr(v?.id, 60) || `v-${idx + 1}`,
              label: cleanStr(v?.label, 60) || 'Standard',
              priceDelta: cleanNum(v?.priceDelta, 0, -100000, 100000),
              stock: Math.floor(cleanNum(v?.stock, 10, 0, 100000)),
            }))
          : [],
        highlights: Array.isArray(req.body?.highlights)
          ? req.body.highlights.slice(0, 10).map((h: unknown) => cleanStr(h, 200)).filter(Boolean)
          : [],
        featured: Boolean(req.body?.featured),
        isActive: req.body?.isActive !== false,
        deliveryDays: cleanStr(req.body?.deliveryDays, 80) || '3-5 business days',
        createdAt: cleanStr(req.body?.createdAt, 60) || new Date().toISOString(),
      };
      const saved = await repo.upsertProduct(product);
      res.json({ product: saved });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save product.' });
    }
  });

  app.delete('/api/admin/products/:id', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      await repo.deleteProduct(cleanStr(req.params.id, 100));
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete product.' });
    }
  });

  // Menus CRUD (All menu items editable + personal page content)
  app.post('/api/admin/menus', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const label = cleanStr(req.body?.label, 60);
      if (!label) {
        res.status(400).json({ error: 'Menu label is required.' });
        return;
      }
      const id = cleanStr(req.body?.id, 100) || repo.newId('menu');
      const slug = slugify(cleanStr(req.body?.slug, 80) || label) || id;
      const item: MenuItem = {
        id,
        slug,
        label,
        sortOrder: Math.floor(cleanNum(req.body?.sortOrder, 10, 0, 999)),
        isVisible: req.body?.isVisible !== false,
        isSystem: Boolean(req.body?.isSystem),
        pageEyebrow: cleanStr(req.body?.pageEyebrow, 80) || 'Collection',
        pageTitle: cleanStr(req.body?.pageTitle, 140) || label,
        pageSubtitle: cleanStr(req.body?.pageSubtitle, 500),
        pageBody: cleanSections(req.body?.pageBody),
        filterCategory: cleanStr(req.body?.filterCategory, 80),
        updatedAt: new Date().toISOString(),
      };
      const saved = await repo.upsertMenuItem(item);
      res.json({ menuItem: saved });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save menu item.' });
    }
  });

  app.delete('/api/admin/menus/:id', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const deleted = await repo.deleteMenuItem(cleanStr(req.params.id, 100));
      if (!deleted) {
        res.status(400).json({ error: 'Core system menu cannot be deleted. You can edit or hide it instead.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete menu item.' });
    }
  });

  // Policy Pages (About Us dropdown pages editable by admin)
  app.put('/api/admin/policies/:slug', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const slug = cleanStr(req.params.slug, 100);
      const policies = await repo.listPolicyPages();
      const existing = policies.find((p) => p.slug === slug);
      if (!existing) {
        res.status(404).json({ error: 'Policy page not found.' });
        return;
      }
      const next: PolicyPage = {
        ...existing,
        title: cleanStr(req.body?.title, 120) || existing.title,
        subtitle: cleanStr(req.body?.subtitle, 400),
        effectiveDate: cleanStr(req.body?.effectiveDate, 60) || existing.effectiveDate,
        sections: cleanSections(req.body?.sections),
        contactEmail: cleanStr(req.body?.contactEmail, 140),
        contactPhone: cleanStr(req.body?.contactPhone, 60),
        contactHours: cleanStr(req.body?.contactHours, 120),
        updatedAt: new Date().toISOString(),
      };
      const saved = await repo.upsertPolicyPage(next);
      res.json({ policyPage: saved });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save policy page.' });
    }
  });

  // Payment Methods CRUD (controlled by admin)
  app.post('/api/admin/payment-methods', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const name = cleanStr(req.body?.name, 100);
      if (!name) {
        res.status(400).json({ error: 'Payment method name is required.' });
        return;
      }
      const id = cleanStr(req.body?.id, 100) || repo.newId('pay');
      const rawType = cleanStr(req.body?.type, 20).toLowerCase();
      const method: PaymentMethod = {
        id,
        code: (cleanStr(req.body?.code, 30) || slugify(name).replace(/-/g, '_')).toUpperCase(),
        name,
        type: (VALID_PAYMENT_TYPES.has(rawType) ? rawType : 'cod') as PaymentMethod['type'],
        description: cleanStr(req.body?.description, 400),
        instructions: cleanStr(req.body?.instructions, 1200),
        upiId: cleanStr(req.body?.upiId, 120),
        accountHolder: cleanStr(req.body?.accountHolder, 120),
        bankName: cleanStr(req.body?.bankName, 140),
        accountNumber: cleanStr(req.body?.accountNumber, 80),
        ifscOrRouting: cleanStr(req.body?.ifscOrRouting, 60),
        extraFee: cleanNum(req.body?.extraFee, 0, 0, 50000),
        minOrderAmount: cleanNum(req.body?.minOrderAmount, 0, 0, 10_000_000),
        isEnabled: req.body?.isEnabled !== false,
        sortOrder: Math.floor(cleanNum(req.body?.sortOrder, 10, 0, 999)),
        updatedAt: new Date().toISOString(),
      };
      const saved = await repo.upsertPaymentMethod(method);
      res.json({ paymentMethod: saved });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save payment method.' });
    }
  });

  app.delete('/api/admin/payment-methods/:id', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      await repo.deletePaymentMethod(cleanStr(req.params.id, 100));
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to delete payment method.' });
    }
  });

  // Order status updates (admin)
  app.patch('/api/admin/orders/:id', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const orderStatus = cleanStr(req.body?.orderStatus, 30) as OrderStatus;
      const paymentStatus = cleanStr(req.body?.paymentStatus, 30) as PaymentStatus;
      const trackingNumber = cleanStr(req.body?.trackingNumber, 80);

      const updates: {
        orderStatus?: OrderStatus;
        paymentStatus?: PaymentStatus;
        trackingNumber?: string;
      } = {};
      if (VALID_ORDER_STATUSES.has(orderStatus)) updates.orderStatus = orderStatus;
      if (VALID_PAYMENT_STATUSES.has(paymentStatus)) updates.paymentStatus = paymentStatus;
      if (trackingNumber) updates.trackingNumber = trackingNumber;

      const updated = await repo.updateOrderStatus(cleanStr(req.params.id, 100), updates);
      if (!updated) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }
      res.json({ order: updated });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update order.' });
    }
  });

  // Store Settings update (admin)
  app.put('/api/admin/settings', requireAdmin, async (req: AuthedRequest, res: Response) => {
    try {
      const current = await repo.getSettings();
      const next: StoreSettings = {
        storeName: cleanStr(req.body?.storeName, 80) || current.storeName,
        senderName: cleanStr(req.body?.senderName, 120) || current.senderName,
        senderAddress: cleanStr(req.body?.senderAddress, 240) || current.senderAddress,
        senderCity: cleanStr(req.body?.senderCity, 120) || current.senderCity,
        senderPostal: cleanStr(req.body?.senderPostal, 40) || current.senderPostal,
        senderPhone: cleanStr(req.body?.senderPhone, 60) || current.senderPhone,
        currencySymbol: cleanStr(req.body?.currencySymbol, 6) || current.currencySymbol,
        freeShippingThreshold: cleanNum(req.body?.freeShippingThreshold, current.freeShippingThreshold, 0, 10_000_000),
        standardShippingFee: cleanNum(req.body?.standardShippingFee, current.standardShippingFee, 0, 100_000),
        supportEmail: cleanStr(req.body?.supportEmail, 140) || current.supportEmail,
        supportPhone: cleanStr(req.body?.supportPhone, 60) || current.supportPhone,
        heroTitle: cleanStr(req.body?.heroTitle, 140) || current.heroTitle,
        heroSubtitle: cleanStr(req.body?.heroSubtitle, 320) || current.heroSubtitle,
        announcementText: cleanStr(req.body?.announcementText, 240),
      };
      const saved = await repo.saveSettings(next);
      res.json({ settings: saved });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save settings.' });
    }
  });

  // Catch unknown /api routes cleanly
  app.all('/api/{*splat}', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const PORT = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(process.cwd(), 'dist/index.html'));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Solis Goods server running on http://0.0.0.0:${PORT} (db: ${getDatabaseMode()})`);
  });
}

startServer().catch((err) => {
  console.error('Server boot error:', err);
  process.exit(1);
});
