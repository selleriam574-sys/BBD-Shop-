import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  CustomerProfile,
  MenuItem,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PolicyPage,
  Product,
  StoreSettings,
} from '../shared/types.ts';
import {
  SEED_MENU_ITEMS,
  SEED_ORDERS,
  SEED_PAYMENT_METHODS,
  SEED_POLICY_PAGES,
  SEED_PRODUCTS,
  SEED_SETTINGS,
} from './seedData.ts';

type StoredCustomer = CustomerProfile & { passwordHash: string };

type LocalStoreShape = {
  products: Product[];
  menuItems: MenuItem[];
  policyPages: PolicyPage[];
  paymentMethods: PaymentMethod[];
  customers: StoredCustomer[];
  orders: Order[];
  settings: StoreSettings;
  adminPasswordHash: string | null;
};

type D1Config = {
  accountId: string;
  databaseId: string;
  apiToken: string;
};

function getD1Config(): D1Config | null {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const databaseId = process.env.CLOUDFLARE_D1_DATABASE_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (accountId && databaseId && apiToken) {
    return { accountId, databaseId, apiToken };
  }
  return null;
}

export function getDatabaseMode(): 'cloudflare-d1' | 'local-file' {
  return getD1Config() ? 'cloudflare-d1' : 'local-file';
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.resolve(DATA_DIR, 'store.json');

let memoryStore: LocalStoreShape | null = null;
let d1Ready = false;

async function d1Query<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  const cfg = getD1Config();
  if (!cfg) {
    throw new Error('Cloudflare D1 is not configured.');
  }
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfg.accountId)}/d1/database/${encodeURIComponent(cfg.databaseId)}/query`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ sql, params }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Cloudflare D1 request failed (${res.status}): ${text.slice(0, 200)}`);
  }
  const json = (await res.json()) as {
    success: boolean;
    errors?: Array<{ message: string }>;
    result?: Array<{ results?: T[]; success?: boolean }>;
  };
  if (!json.success) {
    const msg = json.errors?.map((e) => e.message).join('; ') || 'Unknown D1 error';
    throw new Error(`Cloudflare D1 error: ${msg}`);
  }
  return (json.result?.[0]?.results ?? []) as T[];
}

function loadLocalStore(): LocalStoreShape {
  if (memoryStore) return memoryStore;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DATA_FILE)) {
    try {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as LocalStoreShape;
      memoryStore = {
        products: Array.isArray(parsed.products) ? parsed.products : [...SEED_PRODUCTS],
        menuItems: Array.isArray(parsed.menuItems) ? parsed.menuItems : [...SEED_MENU_ITEMS],
        policyPages: Array.isArray(parsed.policyPages) ? parsed.policyPages : [...SEED_POLICY_PAGES],
        paymentMethods: Array.isArray(parsed.paymentMethods)
          ? parsed.paymentMethods
          : [...SEED_PAYMENT_METHODS],
        customers: Array.isArray(parsed.customers) ? parsed.customers : [],
        orders: Array.isArray(parsed.orders) ? parsed.orders : [...SEED_ORDERS],
        settings: parsed.settings ? { ...SEED_SETTINGS, ...parsed.settings } : { ...SEED_SETTINGS },
        adminPasswordHash: parsed.adminPasswordHash ?? null,
      };
      return memoryStore;
    } catch {
      // fall through to fresh seed
    }
  }
  memoryStore = {
    products: structuredClone(SEED_PRODUCTS),
    menuItems: structuredClone(SEED_MENU_ITEMS),
    policyPages: structuredClone(SEED_POLICY_PAGES),
    paymentMethods: structuredClone(SEED_PAYMENT_METHODS),
    customers: [],
    orders: structuredClone(SEED_ORDERS),
    settings: structuredClone(SEED_SETTINGS),
    adminPasswordHash: null,
  };
  saveLocalStore(memoryStore);
  return memoryStore;
}

function saveLocalStore(store: LocalStoreShape): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf8');
}

function safeJsonParse<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string') return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function mapProductRow(r: Record<string, unknown>): Product {
  return {
    id: String(r.id),
    slug: String(r.slug),
    sku: String(r.sku),
    name: String(r.name),
    category: String(r.category),
    price: Number(r.price),
    compareAtPrice: r.compare_at_price === null || r.compare_at_price === undefined ? null : Number(r.compare_at_price),
    stock: Number(r.stock),
    shortDescription: String(r.short_description ?? ''),
    description: String(r.description ?? ''),
    material: String(r.material ?? ''),
    dimensions: String(r.dimensions ?? ''),
    weightGrams: Number(r.weight_grams ?? 500),
    imageUrl: String(r.image_url ?? ''),
    variants: safeJsonParse(r.variants_json, []),
    highlights: safeJsonParse(r.highlights_json, []),
    featured: Boolean(r.featured),
    isActive: Boolean(r.is_active),
    deliveryDays: String(r.delivery_days ?? '3-5 business days'),
    createdAt: String(r.created_at ?? new Date().toISOString()),
  };
}

function mapMenuRow(r: Record<string, unknown>): MenuItem {
  return {
    id: String(r.id),
    slug: String(r.slug),
    label: String(r.label),
    sortOrder: Number(r.sort_order ?? 0),
    isVisible: Boolean(r.is_visible),
    isSystem: Boolean(r.is_system),
    pageEyebrow: String(r.page_eyebrow ?? ''),
    pageTitle: String(r.page_title ?? ''),
    pageSubtitle: String(r.page_subtitle ?? ''),
    pageBody: safeJsonParse(r.page_body_json, []),
    filterCategory: String(r.filter_category ?? ''),
    updatedAt: String(r.updated_at ?? new Date().toISOString()),
  };
}

function mapPolicyRow(r: Record<string, unknown>): PolicyPage {
  return {
    id: String(r.id),
    slug: String(r.slug),
    title: String(r.title),
    subtitle: String(r.subtitle ?? ''),
    sortOrder: Number(r.sort_order ?? 0),
    effectiveDate: String(r.effective_date ?? ''),
    sections: safeJsonParse(r.sections_json, []),
    contactEmail: String(r.contact_email ?? ''),
    contactPhone: String(r.contact_phone ?? ''),
    contactHours: String(r.contact_hours ?? ''),
    updatedAt: String(r.updated_at ?? new Date().toISOString()),
  };
}

function mapPaymentRow(r: Record<string, unknown>): PaymentMethod {
  return {
    id: String(r.id),
    code: String(r.code),
    name: String(r.name),
    type: String(r.type ?? 'cod') as PaymentMethod['type'],
    description: String(r.description ?? ''),
    instructions: String(r.instructions ?? ''),
    upiId: String(r.upi_id ?? ''),
    accountHolder: String(r.account_holder ?? ''),
    bankName: String(r.bank_name ?? ''),
    accountNumber: String(r.account_number ?? ''),
    ifscOrRouting: String(r.ifsc_or_routing ?? ''),
    extraFee: Number(r.extra_fee ?? 0),
    minOrderAmount: Number(r.min_order_amount ?? 0),
    isEnabled: Boolean(r.is_enabled),
    sortOrder: Number(r.sort_order ?? 0),
    updatedAt: String(r.updated_at ?? new Date().toISOString()),
  };
}

function mapCustomerRow(r: Record<string, unknown>): StoredCustomer {
  return {
    id: String(r.id),
    email: String(r.email),
    passwordHash: String(r.password_hash ?? ''),
    fullName: String(r.full_name ?? ''),
    phone: String(r.phone ?? ''),
    addressLine: String(r.address_line ?? ''),
    city: String(r.city ?? ''),
    stateRegion: String(r.state_region ?? ''),
    postalCode: String(r.postal_code ?? ''),
    country: String(r.country ?? 'India'),
    landmark: String(r.landmark ?? ''),
    liveLat: r.live_lat === null || r.live_lat === undefined ? null : Number(r.live_lat),
    liveLng: r.live_lng === null || r.live_lng === undefined ? null : Number(r.live_lng),
    liveAddress: String(r.live_address ?? ''),
    createdAt: String(r.created_at ?? new Date().toISOString()),
    updatedAt: String(r.updated_at ?? new Date().toISOString()),
  };
}

function mapOrderRow(r: Record<string, unknown>): Order {
  return {
    id: String(r.id),
    orderNumber: String(r.order_number),
    trackingNumber: String(r.tracking_number),
    customerId: r.customer_id ? String(r.customer_id) : null,
    customerName: String(r.customer_name),
    customerEmail: String(r.customer_email ?? ''),
    customerPhone: String(r.customer_phone ?? ''),
    shippingAddress: String(r.shipping_address ?? ''),
    city: String(r.city ?? ''),
    stateRegion: String(r.state_region ?? ''),
    postalCode: String(r.postal_code ?? ''),
    country: String(r.country ?? 'India'),
    landmark: String(r.landmark ?? ''),
    liveLat: r.live_lat === null || r.live_lat === undefined ? null : Number(r.live_lat),
    liveLng: r.live_lng === null || r.live_lng === undefined ? null : Number(r.live_lng),
    liveAddress: String(r.live_address ?? ''),
    paymentMethodId: String(r.payment_method_id ?? ''),
    paymentMethodName: String(r.payment_method_name ?? ''),
    paymentMethodCode: String(r.payment_method_code ?? ''),
    paymentReference: String(r.payment_reference ?? ''),
    paymentStatus: String(r.payment_status ?? 'pending') as PaymentStatus,
    orderStatus: String(r.order_status ?? 'confirmed') as OrderStatus,
    items: safeJsonParse<OrderItem[]>(r.items_json, []),
    subtotal: Number(r.subtotal ?? 0),
    shippingFee: Number(r.shipping_fee ?? 0),
    paymentFee: Number(r.payment_fee ?? 0),
    total: Number(r.total ?? 0),
    notes: String(r.notes ?? ''),
    createdAt: String(r.created_at ?? new Date().toISOString()),
    updatedAt: String(r.updated_at ?? new Date().toISOString()),
  };
}

export function stripPassword(c: StoredCustomer): CustomerProfile {
  const { passwordHash: _ignored, ...rest } = c;
  return rest;
}

export async function initDatabase(): Promise<void> {
  if (!getD1Config()) {
    loadLocalStore();
    return;
  }
  if (d1Ready) return;
  const schemaPath = path.resolve(process.cwd(), 'schema.sql');
  if (fs.existsSync(schemaPath)) {
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    const statements = schemaSql
      .split(';')
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && !s.startsWith('--'));
    for (const stmt of statements) {
      await d1Query(stmt);
    }
  }
  const existingProducts = await d1Query<{ cnt: number }>('SELECT COUNT(*) as cnt FROM products');
  if (Number(existingProducts[0]?.cnt ?? 0) === 0) {
    for (const p of SEED_PRODUCTS) {
      await repo.upsertProduct(p);
    }
  }
  const existingMenus = await d1Query<{ cnt: number }>('SELECT COUNT(*) as cnt FROM menu_items');
  if (Number(existingMenus[0]?.cnt ?? 0) === 0) {
    for (const m of SEED_MENU_ITEMS) {
      await repo.upsertMenuItem(m);
    }
  }
  const existingPolicies = await d1Query<{ cnt: number }>('SELECT COUNT(*) as cnt FROM policy_pages');
  if (Number(existingPolicies[0]?.cnt ?? 0) === 0) {
    for (const p of SEED_POLICY_PAGES) {
      await repo.upsertPolicyPage(p);
    }
  }
  const existingPay = await d1Query<{ cnt: number }>('SELECT COUNT(*) as cnt FROM payment_methods');
  if (Number(existingPay[0]?.cnt ?? 0) === 0) {
    for (const pm of SEED_PAYMENT_METHODS) {
      await repo.upsertPaymentMethod(pm);
    }
  }
  const existingSettings = await d1Query<{ cnt: number }>(
    'SELECT COUNT(*) as cnt FROM store_settings WHERE key = ?',
    ['general']
  );
  if (Number(existingSettings[0]?.cnt ?? 0) === 0) {
    await repo.saveSettings(SEED_SETTINGS);
  }
  const existingOrders = await d1Query<{ cnt: number }>('SELECT COUNT(*) as cnt FROM orders');
  if (Number(existingOrders[0]?.cnt ?? 0) === 0) {
    for (const o of SEED_ORDERS) {
      await repo.insertOrder(o);
    }
  }
  d1Ready = true;
}

export const repo = {
  async listProducts(): Promise<Product[]> {
    if (getD1Config()) {
      const rows = await d1Query('SELECT * FROM products ORDER BY featured DESC, created_at DESC');
      return rows.map(mapProductRow);
    }
    return [...loadLocalStore().products].sort((a, b) => Number(b.featured) - Number(a.featured));
  },

  async getProductByIdOrSlug(idOrSlug: string): Promise<Product | null> {
    if (getD1Config()) {
      const rows = await d1Query('SELECT * FROM products WHERE id = ? OR slug = ? LIMIT 1', [
        idOrSlug,
        idOrSlug,
      ]);
      return rows[0] ? mapProductRow(rows[0]) : null;
    }
    return (
      loadLocalStore().products.find((p) => p.id === idOrSlug || p.slug === idOrSlug) ?? null
    );
  },

  async upsertProduct(product: Product): Promise<Product> {
    if (getD1Config()) {
      await d1Query(
        `INSERT INTO products (
          id, slug, sku, name, category, price, compare_at_price, stock,
          short_description, description, material, dimensions, weight_grams,
          image_url, variants_json, highlights_json, featured, is_active, delivery_days, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          slug=excluded.slug, sku=excluded.sku, name=excluded.name, category=excluded.category,
          price=excluded.price, compare_at_price=excluded.compare_at_price, stock=excluded.stock,
          short_description=excluded.short_description, description=excluded.description,
          material=excluded.material, dimensions=excluded.dimensions, weight_grams=excluded.weight_grams,
          image_url=excluded.image_url, variants_json=excluded.variants_json,
          highlights_json=excluded.highlights_json, featured=excluded.featured,
          is_active=excluded.is_active, delivery_days=excluded.delivery_days`,
        [
          product.id,
          product.slug,
          product.sku,
          product.name,
          product.category,
          product.price,
          product.compareAtPrice,
          product.stock,
          product.shortDescription,
          product.description,
          product.material,
          product.dimensions,
          product.weightGrams,
          product.imageUrl,
          JSON.stringify(product.variants),
          JSON.stringify(product.highlights),
          product.featured ? 1 : 0,
          product.isActive ? 1 : 0,
          product.deliveryDays,
          product.createdAt,
        ]
      );
      return product;
    }
    const store = loadLocalStore();
    const idx = store.products.findIndex((p) => p.id === product.id);
    if (idx >= 0) store.products[idx] = product;
    else store.products.unshift(product);
    saveLocalStore(store);
    return product;
  },

  async deleteProduct(id: string): Promise<boolean> {
    if (getD1Config()) {
      await d1Query('DELETE FROM products WHERE id = ?', [id]);
      return true;
    }
    const store = loadLocalStore();
    const before = store.products.length;
    store.products = store.products.filter((p) => p.id !== id);
    saveLocalStore(store);
    return store.products.length < before;
  },

  async listMenuItems(): Promise<MenuItem[]> {
    if (getD1Config()) {
      const rows = await d1Query('SELECT * FROM menu_items ORDER BY sort_order ASC, label ASC');
      return rows.map(mapMenuRow);
    }
    return [...loadLocalStore().menuItems].sort((a, b) => a.sortOrder - b.sortOrder);
  },

  async upsertMenuItem(item: MenuItem): Promise<MenuItem> {
    if (getD1Config()) {
      await d1Query(
        `INSERT INTO menu_items (
          id, slug, label, sort_order, is_visible, is_system,
          page_eyebrow, page_title, page_subtitle, page_body_json, filter_category, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          slug=excluded.slug, label=excluded.label, sort_order=excluded.sort_order,
          is_visible=excluded.is_visible, is_system=excluded.is_system,
          page_eyebrow=excluded.page_eyebrow, page_title=excluded.page_title,
          page_subtitle=excluded.page_subtitle, page_body_json=excluded.page_body_json,
          filter_category=excluded.filter_category, updated_at=excluded.updated_at`,
        [
          item.id,
          item.slug,
          item.label,
          item.sortOrder,
          item.isVisible ? 1 : 0,
          item.isSystem ? 1 : 0,
          item.pageEyebrow,
          item.pageTitle,
          item.pageSubtitle,
          JSON.stringify(item.pageBody),
          item.filterCategory,
          item.updatedAt,
        ]
      );
      return item;
    }
    const store = loadLocalStore();
    const idx = store.menuItems.findIndex((m) => m.id === item.id);
    if (idx >= 0) store.menuItems[idx] = item;
    else store.menuItems.push(item);
    store.menuItems.sort((a, b) => a.sortOrder - b.sortOrder);
    saveLocalStore(store);
    return item;
  },

  async deleteMenuItem(id: string): Promise<boolean> {
    if (getD1Config()) {
      await d1Query('DELETE FROM menu_items WHERE id = ? AND is_system = 0', [id]);
      return true;
    }
    const store = loadLocalStore();
    const target = store.menuItems.find((m) => m.id === id);
    if (!target || target.isSystem) return false;
    store.menuItems = store.menuItems.filter((m) => m.id !== id);
    saveLocalStore(store);
    return true;
  },

  async listPolicyPages(): Promise<PolicyPage[]> {
    if (getD1Config()) {
      const rows = await d1Query('SELECT * FROM policy_pages ORDER BY sort_order ASC');
      return rows.map(mapPolicyRow);
    }
    return [...loadLocalStore().policyPages].sort((a, b) => a.sortOrder - b.sortOrder);
  },

  async upsertPolicyPage(page: PolicyPage): Promise<PolicyPage> {
    if (getD1Config()) {
      await d1Query(
        `INSERT INTO policy_pages (
          id, slug, title, subtitle, sort_order, effective_date,
          sections_json, contact_email, contact_phone, contact_hours, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          title=excluded.title, subtitle=excluded.subtitle, sort_order=excluded.sort_order,
          effective_date=excluded.effective_date, sections_json=excluded.sections_json,
          contact_email=excluded.contact_email, contact_phone=excluded.contact_phone,
          contact_hours=excluded.contact_hours, updated_at=excluded.updated_at`,
        [
          page.id,
          page.slug,
          page.title,
          page.subtitle,
          page.sortOrder,
          page.effectiveDate,
          JSON.stringify(page.sections),
          page.contactEmail,
          page.contactPhone,
          page.contactHours,
          page.updatedAt,
        ]
      );
      return page;
    }
    const store = loadLocalStore();
    const idx = store.policyPages.findIndex((p) => p.id === page.id || p.slug === page.slug);
    if (idx >= 0) store.policyPages[idx] = page;
    else store.policyPages.push(page);
    store.policyPages.sort((a, b) => a.sortOrder - b.sortOrder);
    saveLocalStore(store);
    return page;
  },

  async listPaymentMethods(): Promise<PaymentMethod[]> {
    if (getD1Config()) {
      const rows = await d1Query('SELECT * FROM payment_methods ORDER BY sort_order ASC');
      return rows.map(mapPaymentRow);
    }
    return [...loadLocalStore().paymentMethods].sort((a, b) => a.sortOrder - b.sortOrder);
  },

  async upsertPaymentMethod(method: PaymentMethod): Promise<PaymentMethod> {
    if (getD1Config()) {
      await d1Query(
        `INSERT INTO payment_methods (
          id, code, name, type, description, instructions, upi_id,
          account_holder, bank_name, account_number, ifsc_or_routing,
          extra_fee, min_order_amount, is_enabled, sort_order, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          code=excluded.code, name=excluded.name, type=excluded.type,
          description=excluded.description, instructions=excluded.instructions,
          upi_id=excluded.upi_id, account_holder=excluded.account_holder,
          bank_name=excluded.bank_name, account_number=excluded.account_number,
          ifsc_or_routing=excluded.ifsc_or_routing, extra_fee=excluded.extra_fee,
          min_order_amount=excluded.min_order_amount, is_enabled=excluded.is_enabled,
          sort_order=excluded.sort_order, updated_at=excluded.updated_at`,
        [
          method.id,
          method.code,
          method.name,
          method.type,
          method.description,
          method.instructions,
          method.upiId,
          method.accountHolder,
          method.bankName,
          method.accountNumber,
          method.ifscOrRouting,
          method.extraFee,
          method.minOrderAmount,
          method.isEnabled ? 1 : 0,
          method.sortOrder,
          method.updatedAt,
        ]
      );
      return method;
    }
    const store = loadLocalStore();
    const idx = store.paymentMethods.findIndex((p) => p.id === method.id);
    if (idx >= 0) store.paymentMethods[idx] = method;
    else store.paymentMethods.push(method);
    store.paymentMethods.sort((a, b) => a.sortOrder - b.sortOrder);
    saveLocalStore(store);
    return method;
  },

  async deletePaymentMethod(id: string): Promise<boolean> {
    if (getD1Config()) {
      await d1Query('DELETE FROM payment_methods WHERE id = ?', [id]);
      return true;
    }
    const store = loadLocalStore();
    const before = store.paymentMethods.length;
    store.paymentMethods = store.paymentMethods.filter((p) => p.id !== id);
    saveLocalStore(store);
    return store.paymentMethods.length < before;
  },

  async findCustomerByEmail(email: string): Promise<StoredCustomer | null> {
    const normalized = email.trim().toLowerCase();
    if (getD1Config()) {
      const rows = await d1Query('SELECT * FROM customers WHERE lower(email) = ? LIMIT 1', [
        normalized,
      ]);
      return rows[0] ? mapCustomerRow(rows[0]) : null;
    }
    return (
      loadLocalStore().customers.find((c) => c.email.toLowerCase() === normalized) ?? null
    );
  },

  async findCustomerById(id: string): Promise<StoredCustomer | null> {
    if (getD1Config()) {
      const rows = await d1Query('SELECT * FROM customers WHERE id = ? LIMIT 1', [id]);
      return rows[0] ? mapCustomerRow(rows[0]) : null;
    }
    return loadLocalStore().customers.find((c) => c.id === id) ?? null;
  },

  async listCustomers(): Promise<CustomerProfile[]> {
    if (getD1Config()) {
      const rows = await d1Query('SELECT * FROM customers ORDER BY created_at DESC');
      return rows.map((r) => stripPassword(mapCustomerRow(r)));
    }
    return loadLocalStore().customers.map(stripPassword);
  },

  async upsertCustomer(customer: StoredCustomer): Promise<CustomerProfile> {
    if (getD1Config()) {
      await d1Query(
        `INSERT INTO customers (
          id, email, password_hash, full_name, phone, address_line,
          city, state_region, postal_code, country, landmark,
          live_lat, live_lng, live_address, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          email=excluded.email, password_hash=excluded.password_hash,
          full_name=excluded.full_name, phone=excluded.phone,
          address_line=excluded.address_line, city=excluded.city,
          state_region=excluded.state_region, postal_code=excluded.postal_code,
          country=excluded.country, landmark=excluded.landmark,
          live_lat=excluded.live_lat, live_lng=excluded.live_lng,
          live_address=excluded.live_address, updated_at=excluded.updated_at`,
        [
          customer.id,
          customer.email,
          customer.passwordHash,
          customer.fullName,
          customer.phone,
          customer.addressLine,
          customer.city,
          customer.stateRegion,
          customer.postalCode,
          customer.country,
          customer.landmark,
          customer.liveLat,
          customer.liveLng,
          customer.liveAddress,
          customer.createdAt,
          customer.updatedAt,
        ]
      );
      return stripPassword(customer);
    }
    const store = loadLocalStore();
    const idx = store.customers.findIndex((c) => c.id === customer.id);
    if (idx >= 0) store.customers[idx] = customer;
    else store.customers.push(customer);
    saveLocalStore(store);
    return stripPassword(customer);
  },

  async listOrders(): Promise<Order[]> {
    if (getD1Config()) {
      const rows = await d1Query('SELECT * FROM orders ORDER BY created_at DESC');
      return rows.map(mapOrderRow);
    }
    return [...loadLocalStore().orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async listOrdersByCustomer(customerId: string): Promise<Order[]> {
    if (getD1Config()) {
      const rows = await d1Query(
        'SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC',
        [customerId]
      );
      return rows.map(mapOrderRow);
    }
    return loadLocalStore()
      .orders.filter((o) => o.customerId === customerId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getOrderByNumber(orderNumber: string): Promise<Order | null> {
    if (getD1Config()) {
      const rows = await d1Query(
        'SELECT * FROM orders WHERE order_number = ? OR id = ? LIMIT 1',
        [orderNumber, orderNumber]
      );
      return rows[0] ? mapOrderRow(rows[0]) : null;
    }
    return (
      loadLocalStore().orders.find(
        (o) => o.orderNumber === orderNumber || o.id === orderNumber
      ) ?? null
    );
  },

  async insertOrder(order: Order): Promise<Order> {
    if (getD1Config()) {
      await d1Query(
        `INSERT INTO orders (
          id, order_number, tracking_number, customer_id, customer_name,
          customer_email, customer_phone, shipping_address, city, state_region,
          postal_code, country, landmark, live_lat, live_lng, live_address,
          payment_method_id, payment_method_name, payment_method_code,
          payment_reference, payment_status, order_status, items_json,
          subtotal, shipping_fee, payment_fee, total, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          order.id,
          order.orderNumber,
          order.trackingNumber,
          order.customerId,
          order.customerName,
          order.customerEmail,
          order.customerPhone,
          order.shippingAddress,
          order.city,
          order.stateRegion,
          order.postalCode,
          order.country,
          order.landmark,
          order.liveLat,
          order.liveLng,
          order.liveAddress,
          order.paymentMethodId,
          order.paymentMethodName,
          order.paymentMethodCode,
          order.paymentReference,
          order.paymentStatus,
          order.orderStatus,
          JSON.stringify(order.items),
          order.subtotal,
          order.shippingFee,
          order.paymentFee,
          order.total,
          order.notes,
          order.createdAt,
          order.updatedAt,
        ]
      );
      return order;
    }
    const store = loadLocalStore();
    store.orders.unshift(order);
    saveLocalStore(store);
    return order;
  },

  async updateOrderStatus(
    id: string,
    updates: { orderStatus?: OrderStatus; paymentStatus?: PaymentStatus; trackingNumber?: string }
  ): Promise<Order | null> {
    const existing = await repo.getOrderByNumber(id);
    if (!existing) return null;
    const next: Order = {
      ...existing,
      orderStatus: updates.orderStatus ?? existing.orderStatus,
      paymentStatus: updates.paymentStatus ?? existing.paymentStatus,
      trackingNumber: updates.trackingNumber ?? existing.trackingNumber,
      updatedAt: new Date().toISOString(),
    };
    if (getD1Config()) {
      await d1Query(
        'UPDATE orders SET order_status = ?, payment_status = ?, tracking_number = ?, updated_at = ? WHERE id = ?',
        [next.orderStatus, next.paymentStatus, next.trackingNumber, next.updatedAt, existing.id]
      );
      return next;
    }
    const store = loadLocalStore();
    const idx = store.orders.findIndex((o) => o.id === existing.id);
    if (idx >= 0) store.orders[idx] = next;
    saveLocalStore(store);
    return next;
  },

  async getSettings(): Promise<StoreSettings> {
    if (getD1Config()) {
      const rows = await d1Query<{ value_json: string }>(
        'SELECT value_json FROM store_settings WHERE key = ? LIMIT 1',
        ['general']
      );
      if (rows[0]) {
        return { ...SEED_SETTINGS, ...safeJsonParse(rows[0].value_json, {}) };
      }
      return { ...SEED_SETTINGS };
    }
    return { ...SEED_SETTINGS, ...loadLocalStore().settings };
  },

  async saveSettings(settings: StoreSettings): Promise<StoreSettings> {
    const now = new Date().toISOString();
    if (getD1Config()) {
      await d1Query(
        `INSERT INTO store_settings (key, value_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json, updated_at=excluded.updated_at`,
        ['general', JSON.stringify(settings), now]
      );
      return settings;
    }
    const store = loadLocalStore();
    store.settings = settings;
    saveLocalStore(store);
    return settings;
  },

  async getAdminPasswordHash(): Promise<string | null> {
    if (getD1Config()) {
      const rows = await d1Query<{ value_json: string }>(
        'SELECT value_json FROM store_settings WHERE key = ? LIMIT 1',
        ['admin_auth']
      );
      if (rows[0]) {
        const parsed = safeJsonParse<{ hash?: string }>(rows[0].value_json, {});
        return parsed.hash || null;
      }
      return null;
    }
    return loadLocalStore().adminPasswordHash;
  },

  async saveAdminPasswordHash(hash: string): Promise<void> {
    const now = new Date().toISOString();
    if (getD1Config()) {
      await d1Query(
        `INSERT INTO store_settings (key, value_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json, updated_at=excluded.updated_at`,
        ['admin_auth', JSON.stringify({ hash }), now]
      );
      return;
    }
    const store = loadLocalStore();
    store.adminPasswordHash = hash;
    saveLocalStore(store);
  },

  newId(prefix: string): string {
    return `${prefix}-${crypto.randomBytes(6).toString('hex')}`;
  },
};
