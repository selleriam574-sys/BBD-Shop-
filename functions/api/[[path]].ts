import {
  isSafeUrl,
  slugify,
  type CustomerProfile,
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
} from '../../shared/types.ts';
import {
  SEED_MENU_ITEMS,
  SEED_ORDERS,
  SEED_PAYMENT_METHODS,
  SEED_POLICY_PAGES,
  SEED_PRODUCTS,
  SEED_SETTINGS,
} from '../../server/seedData.ts';

// Minimal Cloudflare Pages & D1 types so `tsc --noEmit` succeeds without extra packages.
type D1QueryResult<T> = { results?: T[]; success?: boolean };
type D1PreparedStatement = {
  bind: (...values: unknown[]) => D1PreparedStatement;
  all: <T = Record<string, unknown>>() => Promise<D1QueryResult<T>>;
};
type D1Database = {
  prepare: (sql: string) => D1PreparedStatement;
};

type PagesEnv = {
  DB?: D1Database;
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_D1_DATABASE_ID?: string;
  CLOUDFLARE_API_TOKEN?: string;
  ADMIN_PASSCODE?: string;
  SESSION_SECRET?: string;
  GEMINI_API_KEY?: string;
  APP_URL?: string;
};

type PagesContext = {
  request: Request;
  env: PagesEnv;
  params: Record<string, string | string[] | undefined>;
};

type StoredCustomer = CustomerProfile & { passwordHash: string };
type SessionClaims = {
  sub: string;
  role: 'admin' | 'customer';
  email?: string;
  exp: number;
};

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

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    sku TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price REAL NOT NULL,
    compare_at_price REAL,
    stock INTEGER NOT NULL DEFAULT 0,
    short_description TEXT NOT NULL,
    description TEXT NOT NULL,
    material TEXT NOT NULL DEFAULT '',
    dimensions TEXT NOT NULL DEFAULT '',
    weight_grams INTEGER NOT NULL DEFAULT 500,
    image_url TEXT NOT NULL DEFAULT '',
    variants_json TEXT NOT NULL DEFAULT '[]',
    highlights_json TEXT NOT NULL DEFAULT '[]',
    featured INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    delivery_days TEXT NOT NULL DEFAULT '3-5 business days',
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS menu_items (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    label TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_visible INTEGER NOT NULL DEFAULT 1,
    is_system INTEGER NOT NULL DEFAULT 0,
    page_eyebrow TEXT NOT NULL DEFAULT '',
    page_title TEXT NOT NULL,
    page_subtitle TEXT NOT NULL DEFAULT '',
    page_body_json TEXT NOT NULL DEFAULT '[]',
    filter_category TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS policy_pages (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    effective_date TEXT NOT NULL,
    sections_json TEXT NOT NULL DEFAULT '[]',
    contact_email TEXT NOT NULL DEFAULT '',
    contact_phone TEXT NOT NULL DEFAULT '',
    contact_hours TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS payment_methods (
    id TEXT PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'cod',
    description TEXT NOT NULL DEFAULT '',
    instructions TEXT NOT NULL DEFAULT '',
    upi_id TEXT NOT NULL DEFAULT '',
    account_holder TEXT NOT NULL DEFAULT '',
    bank_name TEXT NOT NULL DEFAULT '',
    account_number TEXT NOT NULL DEFAULT '',
    ifsc_or_routing TEXT NOT NULL DEFAULT '',
    extra_fee REAL NOT NULL DEFAULT 0,
    min_order_amount REAL NOT NULL DEFAULT 0,
    is_enabled INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    address_line TEXT NOT NULL DEFAULT '',
    city TEXT NOT NULL DEFAULT '',
    state_region TEXT NOT NULL DEFAULT '',
    postal_code TEXT NOT NULL DEFAULT '',
    country TEXT NOT NULL DEFAULT 'India',
    landmark TEXT NOT NULL DEFAULT '',
    live_lat REAL,
    live_lng REAL,
    live_address TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    order_number TEXT UNIQUE NOT NULL,
    tracking_number TEXT UNIQUE NOT NULL,
    customer_id TEXT,
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    shipping_address TEXT NOT NULL,
    city TEXT NOT NULL,
    state_region TEXT NOT NULL,
    postal_code TEXT NOT NULL,
    country TEXT NOT NULL,
    landmark TEXT NOT NULL DEFAULT '',
    live_lat REAL,
    live_lng REAL,
    live_address TEXT NOT NULL DEFAULT '',
    payment_method_id TEXT NOT NULL,
    payment_method_name TEXT NOT NULL,
    payment_method_code TEXT NOT NULL,
    payment_reference TEXT NOT NULL DEFAULT '',
    payment_status TEXT NOT NULL DEFAULT 'pending',
    order_status TEXT NOT NULL DEFAULT 'confirmed',
    items_json TEXT NOT NULL DEFAULT '[]',
    subtotal REAL NOT NULL,
    shipping_fee REAL NOT NULL,
    payment_fee REAL NOT NULL,
    total REAL NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS store_settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
];

const encoder = new TextEncoder();
const decoder = new TextDecoder();

let ephemeralSecretBytes: Uint8Array | null = null;
let initializedDbKey = '';

function getSessionSecret(env: PagesEnv): string {
  const configured = env.SESSION_SECRET?.trim();
  if (configured) return configured;
  if (!ephemeralSecretBytes) {
    ephemeralSecretBytes = crypto.getRandomValues(new Uint8Array(32));
  }
  return toHex(ephemeralSecretBytes);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex: string): Uint8Array {
  const len = hex.length / 2;
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function toBase64Url(input: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < input.length; i++) binary += String.fromCharCode(input[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);
  const len = Math.max(aBytes.length, bBytes.length);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < len; i++) {
    diff |= (aBytes[i] ?? 0) ^ (bBytes[i] ?? 0);
  }
  return diff === 0;
}

function randomHex(byteCount: number): string {
  return toHex(crypto.getRandomValues(new Uint8Array(byteCount)));
}

async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt.buffer as ArrayBuffer, iterations: 100000, hash: 'SHA-256' },
    key,
    256
  );
  return `pbkdf2$100000$${toHex(salt)}$${toHex(new Uint8Array(bits))}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (!stored || !stored.startsWith('pbkdf2$')) return false;
  const parts = stored.split('$');
  if (parts.length !== 4) return false;
  const iterations = Number(parts[1]);
  if (!Number.isFinite(iterations) || iterations < 1000) return false;
  const salt = fromHex(parts[2]);
  const expectedHex = parts[3];
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveBits',
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: salt.buffer as ArrayBuffer, iterations, hash: 'SHA-256' },
    key,
    256
  );
  return timingSafeEqualStr(toHex(new Uint8Array(bits)), expectedHex);
}

async function hmacSign(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return toBase64Url(new Uint8Array(sig));
}

async function signSessionToken(
  env: PagesEnv,
  claims: Omit<SessionClaims, 'exp'>,
  ttlHours = 72
): Promise<string> {
  const fullClaims: SessionClaims = {
    ...claims,
    exp: Math.floor(Date.now() / 1000) + ttlHours * 3600,
  };
  const payload = toBase64Url(encoder.encode(JSON.stringify(fullClaims)));
  const sig = await hmacSign(getSessionSecret(env), payload);
  return `${payload}.${sig}`;
}

async function verifySessionToken(
  env: PagesEnv,
  authHeader: string | null
): Promise<SessionClaims | null> {
  if (!authHeader) return null;
  const parts = authHeader.trim().split(' ');
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') return null;
  const token = parts[1];
  if (!token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = await hmacSign(getSessionSecret(env), payload);
  if (!timingSafeEqualStr(sig, expected)) return null;
  try {
    const decoded = JSON.parse(decoder.decode(fromBase64Url(payload))) as SessionClaims;
    if (!decoded || typeof decoded.exp !== 'number' || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (decoded.role !== 'admin' && decoded.role !== 'customer') return null;
    return decoded;
  } catch {
    return null;
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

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

function safeJsonParse<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string') return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function hasD1Configured(env: PagesEnv): boolean {
  if (env.DB) return true;
  return Boolean(
    env.CLOUDFLARE_ACCOUNT_ID?.trim() &&
      env.CLOUDFLARE_D1_DATABASE_ID?.trim() &&
      env.CLOUDFLARE_API_TOKEN?.trim()
  );
}

async function runQuery<T = Record<string, unknown>>(
  env: PagesEnv,
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  if (env.DB) {
    const stmt = env.DB.prepare(sql);
    const result = params.length > 0 ? await stmt.bind(...params).all<T>() : await stmt.all<T>();
    return (result.results ?? []) as T[];
  }

  const accountId = env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const databaseId = env.CLOUDFLARE_D1_DATABASE_ID?.trim();
  const apiToken = env.CLOUDFLARE_API_TOKEN?.trim();
  if (!accountId || !databaseId || !apiToken) {
    throw new Error(
      'Cloudflare D1 is not connected. Bind DB or set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_D1_DATABASE_ID, and CLOUDFLARE_API_TOKEN in Cloudflare Pages.'
    );
  }

  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/d1/database/${encodeURIComponent(databaseId)}/query`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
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
    result?: Array<{ results?: T[] }>;
  };
  if (!json.success) {
    throw new Error(json.errors?.map((e) => e.message).join('; ') || 'Unknown D1 error');
  }
  return (json.result?.[0]?.results ?? []) as T[];
}

function mapProductRow(r: Record<string, unknown>): Product {
  return {
    id: String(r.id),
    slug: String(r.slug),
    sku: String(r.sku),
    name: String(r.name),
    category: String(r.category),
    price: Number(r.price),
    compareAtPrice:
      r.compare_at_price === null || r.compare_at_price === undefined
        ? null
        : Number(r.compare_at_price),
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

function stripPassword(c: StoredCustomer): CustomerProfile {
  const { passwordHash: _ignored, ...rest } = c;
  return rest;
}

async function upsertProduct(env: PagesEnv, product: Product): Promise<Product> {
  await runQuery(
    env,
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

async function upsertMenu(env: PagesEnv, item: MenuItem): Promise<MenuItem> {
  await runQuery(
    env,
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

async function upsertPolicy(env: PagesEnv, page: PolicyPage): Promise<PolicyPage> {
  await runQuery(
    env,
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

async function upsertPayment(env: PagesEnv, method: PaymentMethod): Promise<PaymentMethod> {
  await runQuery(
    env,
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

async function upsertCustomer(env: PagesEnv, customer: StoredCustomer): Promise<CustomerProfile> {
  await runQuery(
    env,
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

async function insertOrder(env: PagesEnv, order: Order): Promise<Order> {
  await runQuery(
    env,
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

async function getSettings(env: PagesEnv): Promise<StoreSettings> {
  const rows = await runQuery<{ value_json: string }>(
    env,
    'SELECT value_json FROM store_settings WHERE key = ? LIMIT 1',
    ['general']
  );
  if (rows[0]) {
    return { ...SEED_SETTINGS, ...safeJsonParse(rows[0].value_json, {}) };
  }
  return { ...SEED_SETTINGS };
}

async function saveSettings(env: PagesEnv, settings: StoreSettings): Promise<StoreSettings> {
  await runQuery(
    env,
    `INSERT INTO store_settings (key, value_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json, updated_at=excluded.updated_at`,
    ['general', JSON.stringify(settings), new Date().toISOString()]
  );
  return settings;
}

async function getAdminPasswordHash(env: PagesEnv): Promise<string | null> {
  const rows = await runQuery<{ value_json: string }>(
    env,
    'SELECT value_json FROM store_settings WHERE key = ? LIMIT 1',
    ['admin_auth']
  );
  if (rows[0]) {
    const parsed = safeJsonParse<{ hash?: string }>(rows[0].value_json, {});
    return parsed.hash || null;
  }
  return null;
}

async function saveAdminPasswordHash(env: PagesEnv, hash: string): Promise<void> {
  await runQuery(
    env,
    `INSERT INTO store_settings (key, value_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json, updated_at=excluded.updated_at`,
    ['admin_auth', JSON.stringify({ hash }), new Date().toISOString()]
  );
}

async function ensureInitialized(env: PagesEnv): Promise<void> {
  const key = env.DB ? 'binding' : `${env.CLOUDFLARE_D1_DATABASE_ID || ''}`;
  if (initializedDbKey === key) return;

  for (const stmt of SCHEMA_STATEMENTS) {
    await runQuery(env, stmt);
  }

  const counts = await Promise.all([
    runQuery<{ cnt: number }>(env, 'SELECT COUNT(*) as cnt FROM products'),
    runQuery<{ cnt: number }>(env, 'SELECT COUNT(*) as cnt FROM menu_items'),
    runQuery<{ cnt: number }>(env, 'SELECT COUNT(*) as cnt FROM policy_pages'),
    runQuery<{ cnt: number }>(env, 'SELECT COUNT(*) as cnt FROM payment_methods'),
    runQuery<{ cnt: number }>(env, 'SELECT COUNT(*) as cnt FROM store_settings WHERE key = ?', [
      'general',
    ]),
    runQuery<{ cnt: number }>(env, 'SELECT COUNT(*) as cnt FROM orders'),
  ]);

  if (Number(counts[0][0]?.cnt ?? 0) === 0) {
    for (const p of SEED_PRODUCTS) await upsertProduct(env, p);
  }
  if (Number(counts[1][0]?.cnt ?? 0) === 0) {
    for (const m of SEED_MENU_ITEMS) await upsertMenu(env, m);
  }
  if (Number(counts[2][0]?.cnt ?? 0) === 0) {
    for (const p of SEED_POLICY_PAGES) await upsertPolicy(env, p);
  }
  if (Number(counts[3][0]?.cnt ?? 0) === 0) {
    for (const pm of SEED_PAYMENT_METHODS) await upsertPayment(env, pm);
  }
  if (Number(counts[4][0]?.cnt ?? 0) === 0) {
    await saveSettings(env, SEED_SETTINGS);
  }
  if (Number(counts[5][0]?.cnt ?? 0) === 0) {
    for (const o of SEED_ORDERS) await insertOrder(env, o);
  }

  initializedDbKey = key;
}

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    return (await request.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function onRequest(context: PagesContext): Promise<Response> {
  const { request, env } = context;
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const rawPath = url.pathname.replace(/^\/api\/?/, '');
  const segments = rawPath
    .split('/')
    .filter(Boolean)
    .map((s) => decodeURIComponent(s));

  try {
    // Public safe reverse geocoding route (does not require D1)
    if (method === 'GET' && segments[0] === 'geocode' && segments.length === 1) {
      const lat = cleanOptionalNum(url.searchParams.get('lat'), -90, 90);
      const lng = cleanOptionalNum(url.searchParams.get('lng'), -180, 180);
      if (lat === null || lng === null) {
        return jsonResponse({ error: 'Valid latitude and longitude are required.' }, 400);
      }
      try {
        const geoUrl = new URL('https://nominatim.openstreetmap.org/reverse');
        geoUrl.searchParams.set('format', 'jsonv2');
        geoUrl.searchParams.set('lat', lat.toFixed(6));
        geoUrl.searchParams.set('lon', lng.toFixed(6));
        geoUrl.searchParams.set('zoom', '18');
        geoUrl.searchParams.set('addressdetails', '1');
        const geoRes = await fetch(geoUrl.toString(), {
          headers: {
            'User-Agent': 'SolisGoodsStorefront/1.0',
            Accept: 'application/json',
          },
        });
        if (!geoRes.ok) {
          return jsonResponse({
            lat,
            lng,
            address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
            city: '',
            stateRegion: '',
            postalCode: '',
            country: '',
          });
        }
        const data = (await geoRes.json()) as {
          display_name?: string;
          address?: Record<string, string>;
        };
        const addr = data.address ?? {};
        return jsonResponse({
          lat,
          lng,
          address: data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          city: addr.city || addr.town || addr.village || addr.suburb || addr.county || '',
          stateRegion: addr.state || '',
          postalCode: addr.postcode || '',
          country: addr.country || '',
        });
      } catch {
        return jsonResponse({
          lat,
          lng,
          address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          city: '',
          stateRegion: '',
          postalCode: '',
          country: '',
        });
      }
    }

    if (!hasD1Configured(env)) {
      return jsonResponse(
        {
          error:
            'Cloudflare D1 is not connected yet. Bind your D1 database as DB (or set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_D1_DATABASE_ID, and CLOUDFLARE_API_TOKEN) in Cloudflare Pages.',
        },
        503
      );
    }

    await ensureInitialized(env);

    // GET /api/bootstrap
    if (method === 'GET' && segments[0] === 'bootstrap' && segments.length === 1) {
      const [products, menuItems, policyPages, paymentMethods, settings] = await Promise.all([
        runQuery(env, 'SELECT * FROM products ORDER BY featured DESC, created_at DESC'),
        runQuery(env, 'SELECT * FROM menu_items ORDER BY sort_order ASC, label ASC'),
        runQuery(env, 'SELECT * FROM policy_pages ORDER BY sort_order ASC'),
        runQuery(env, 'SELECT * FROM payment_methods ORDER BY sort_order ASC'),
        getSettings(env),
      ]);
      return jsonResponse({
        products: products.map(mapProductRow).filter((p) => p.isActive),
        menuItems: menuItems.map(mapMenuRow).filter((m) => m.isVisible),
        policyPages: policyPages.map(mapPolicyRow),
        paymentMethods: paymentMethods.map(mapPaymentRow).filter((pm) => pm.isEnabled),
        settings,
        databaseMode: 'cloudflare-d1',
      });
    }

    // GET /api/products/:slug
    if (method === 'GET' && segments[0] === 'products' && segments.length === 2) {
      const slug = cleanStr(segments[1], 140);
      const rows = await runQuery(env, 'SELECT * FROM products WHERE id = ? OR slug = ? LIMIT 1', [
        slug,
        slug,
      ]);
      const product = rows[0] ? mapProductRow(rows[0]) : null;
      if (!product || !product.isActive) {
        return jsonResponse({ error: 'Product not found.' }, 404);
      }
      return jsonResponse({ product });
    }

    // POST /api/auth/register
    if (method === 'POST' && segments[0] === 'auth' && segments[1] === 'register') {
      const body = await readJsonBody(request);
      const email = cleanStr(body.email, 160).toLowerCase();
      const password = typeof body.password === 'string' ? body.password : '';
      const fullName = cleanStr(body.fullName, 120);
      if (!email || !email.includes('@')) {
        return jsonResponse({ error: 'Please enter a valid email address.' }, 400);
      }
      if (password.length < 6 || password.length > 128) {
        return jsonResponse({ error: 'Password must be at least 6 characters.' }, 400);
      }
      if (!fullName) {
        return jsonResponse({ error: 'Please enter your full name.' }, 400);
      }
      const existing = await runQuery(env, 'SELECT id FROM customers WHERE lower(email) = ? LIMIT 1', [
        email,
      ]);
      if (existing[0]) {
        return jsonResponse({ error: 'An account with this email already exists.' }, 409);
      }
      const now = new Date().toISOString();
      const id = `cust-${randomHex(6)}`;
      const profile = await upsertCustomer(env, {
        id,
        email,
        passwordHash: await hashPassword(password),
        fullName,
        phone: cleanStr(body.phone, 40),
        addressLine: cleanStr(body.addressLine, 260),
        city: cleanStr(body.city, 100),
        stateRegion: cleanStr(body.stateRegion, 100),
        postalCode: cleanStr(body.postalCode, 30),
        country: cleanStr(body.country, 80) || 'India',
        landmark: cleanStr(body.landmark, 160),
        liveLat: cleanOptionalNum(body.liveLat, -90, 90),
        liveLng: cleanOptionalNum(body.liveLng, -180, 180),
        liveAddress: cleanStr(body.liveAddress, 320),
        createdAt: now,
        updatedAt: now,
      });
      const token = await signSessionToken(env, { sub: id, role: 'customer', email });
      return jsonResponse({ token, customer: profile }, 201);
    }

    // POST /api/auth/login
    if (method === 'POST' && segments[0] === 'auth' && segments[1] === 'login') {
      const body = await readJsonBody(request);
      const email = cleanStr(body.email, 160).toLowerCase();
      const password = typeof body.password === 'string' ? body.password : '';
      if (!email || !password) {
        return jsonResponse({ error: 'Email and password are required.' }, 400);
      }
      const rows = await runQuery(env, 'SELECT * FROM customers WHERE lower(email) = ? LIMIT 1', [
        email,
      ]);
      const customer = rows[0] ? mapCustomerRow(rows[0]) : null;
      if (!customer || !(await verifyPassword(password, customer.passwordHash))) {
        return jsonResponse({ error: 'Incorrect email or password.' }, 401);
      }
      const token = await signSessionToken(env, {
        sub: customer.id,
        role: 'customer',
        email: customer.email,
      });
      return jsonResponse({ token, customer: stripPassword(customer) });
    }

    // GET / PUT /api/profile
    if (segments[0] === 'profile' && segments.length === 1) {
      const claims = await verifySessionToken(env, request.headers.get('authorization'));
      if (!claims || claims.role !== 'customer') {
        return jsonResponse({ error: 'Please sign in to access your profile.' }, 401);
      }
      const rows = await runQuery(env, 'SELECT * FROM customers WHERE id = ? LIMIT 1', [claims.sub]);
      const existing = rows[0] ? mapCustomerRow(rows[0]) : null;
      if (!existing) {
        return jsonResponse({ error: 'Profile not found.' }, 404);
      }
      if (method === 'GET') {
        const ordRows = await runQuery(
          env,
          'SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC',
          [existing.id]
        );
        return jsonResponse({
          customer: stripPassword(existing),
          orders: ordRows.map(mapOrderRow),
        });
      }
      if (method === 'PUT') {
        const body = await readJsonBody(request);
        const updated = await upsertCustomer(env, {
          ...existing,
          fullName: cleanStr(body.fullName, 120) || existing.fullName,
          phone: cleanStr(body.phone, 40),
          addressLine: cleanStr(body.addressLine, 260),
          city: cleanStr(body.city, 100),
          stateRegion: cleanStr(body.stateRegion, 100),
          postalCode: cleanStr(body.postalCode, 30),
          country: cleanStr(body.country, 80) || 'India',
          landmark: cleanStr(body.landmark, 160),
          liveLat: cleanOptionalNum(body.liveLat, -90, 90),
          liveLng: cleanOptionalNum(body.liveLng, -180, 180),
          liveAddress: cleanStr(body.liveAddress, 320),
          updatedAt: new Date().toISOString(),
        });
        return jsonResponse({ customer: updated });
      }
    }

    // POST /api/orders
    if (method === 'POST' && segments[0] === 'orders' && segments.length === 1) {
      const body = await readJsonBody(request);
      const rawItems = Array.isArray(body.items) ? body.items : [];
      if (rawItems.length === 0 || rawItems.length > 30) {
        return jsonResponse({ error: 'Your bag is empty.' }, 400);
      }
      const customerName = cleanStr(body.customerName, 120);
      const customerPhone = cleanStr(body.customerPhone, 40);
      const shippingAddress = cleanStr(body.shippingAddress, 260);
      const city = cleanStr(body.city, 100);
      const postalCode = cleanStr(body.postalCode, 30);
      if (!customerName || !customerPhone || !shippingAddress || !city || !postalCode) {
        return jsonResponse(
          { error: 'Please complete your name, phone, address, city, and postal code.' },
          400
        );
      }

      const [prodRows, payRows, settings] = await Promise.all([
        runQuery(env, 'SELECT * FROM products WHERE is_active = 1'),
        runQuery(env, 'SELECT * FROM payment_methods WHERE is_enabled = 1'),
        getSettings(env),
      ]);
      const allProducts = prodRows.map(mapProductRow);
      const allMethods = payRows.map(mapPaymentRow);
      const paymentMethodId = cleanStr(body.paymentMethodId, 100);
      const paymentMethod = allMethods.find((m) => m.id === paymentMethodId);
      if (!paymentMethod) {
        return jsonResponse({ error: 'Please select an available payment method.' }, 400);
      }

      const orderItems: OrderItem[] = [];
      let subtotal = 0;
      for (const raw of rawItems) {
        const rec = raw as Record<string, unknown>;
        const pid = cleanStr(rec.productId, 100);
        const variantLabel = cleanStr(rec.variantLabel, 80);
        const qty = Math.floor(cleanNum(rec.quantity, 1, 1, 50));
        const prod = allProducts.find((p) => p.id === pid);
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
        return jsonResponse({ error: 'None of the selected products are currently available.' }, 400);
      }
      if (subtotal < paymentMethod.minOrderAmount) {
        return jsonResponse(
          {
            error: `${paymentMethod.name} requires a minimum order of ${settings.currencySymbol}${paymentMethod.minOrderAmount}.`,
          },
          400
        );
      }

      const shippingFee =
        subtotal >= settings.freeShippingThreshold ? 0 : settings.standardShippingFee;
      const paymentFee = Math.max(0, paymentMethod.extraFee || 0);
      const total = subtotal + shippingFee + paymentFee;

      const claims = await verifySessionToken(env, request.headers.get('authorization'));
      const paymentReference = cleanStr(body.paymentReference, 120);
      const now = new Date().toISOString();

      const order: Order = {
        id: `ord-${randomHex(6)}`,
        orderNumber: `SG-${new Date().getFullYear()}-${randomHex(3).toUpperCase()}`,
        trackingNumber: `TRK-${randomHex(4).toUpperCase()}`,
        customerId: claims?.role === 'customer' ? claims.sub : null,
        customerName,
        customerEmail: cleanStr(body.customerEmail, 160),
        customerPhone,
        shippingAddress,
        city,
        stateRegion: cleanStr(body.stateRegion, 100),
        postalCode,
        country: cleanStr(body.country, 80) || 'India',
        landmark: cleanStr(body.landmark, 160),
        liveLat: cleanOptionalNum(body.liveLat, -90, 90),
        liveLng: cleanOptionalNum(body.liveLng, -180, 180),
        liveAddress: cleanStr(body.liveAddress, 320),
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
        notes: cleanStr(body.notes, 500),
        createdAt: now,
        updatedAt: now,
      };

      const saved = await insertOrder(env, order);
      return jsonResponse({ order: saved }, 201);
    }

    // GET /api/orders/:orderNumber
    if (method === 'GET' && segments[0] === 'orders' && segments.length === 2) {
      const num = cleanStr(segments[1], 80);
      const rows = await runQuery(
        env,
        'SELECT * FROM orders WHERE order_number = ? OR id = ? LIMIT 1',
        [num, num]
      );
      if (!rows[0]) return jsonResponse({ error: 'Order not found.' }, 404);
      return jsonResponse({ order: mapOrderRow(rows[0]) });
    }

    // --- Admin Auth ---
    if (segments[0] === 'admin' && segments[1] === 'status' && method === 'GET') {
      const envPass = env.ADMIN_PASSCODE?.trim() || '';
      const storedHash = await getAdminPasswordHash(env);
      const configured = Boolean(envPass || storedHash);
      const claims = await verifySessionToken(env, request.headers.get('authorization'));
      return jsonResponse({
        configured,
        requiresSetup: !configured,
        authenticated: claims?.role === 'admin',
        databaseMode: 'cloudflare-d1',
      });
    }

    if (segments[0] === 'admin' && segments[1] === 'setup' && method === 'POST') {
      const envPass = env.ADMIN_PASSCODE?.trim() || '';
      const storedHash = await getAdminPasswordHash(env);
      if (envPass || storedHash) {
        return jsonResponse({ error: 'Admin password is already configured.' }, 403);
      }
      const body = await readJsonBody(request);
      const password = typeof body.password === 'string' ? body.password : '';
      if (password.length < 6 || password.length > 128) {
        return jsonResponse({ error: 'Choose an admin password with at least 6 characters.' }, 400);
      }
      await saveAdminPasswordHash(env, await hashPassword(password));
      const token = await signSessionToken(env, { sub: 'admin', role: 'admin' });
      return jsonResponse({ token }, 201);
    }

    if (segments[0] === 'admin' && segments[1] === 'login' && method === 'POST') {
      const body = await readJsonBody(request);
      const password = typeof body.password === 'string' ? body.password : '';
      if (!password) return jsonResponse({ error: 'Please enter the admin password.' }, 400);
      const envPass = env.ADMIN_PASSCODE?.trim() || '';
      if (envPass) {
        if (!timingSafeEqualStr(password, envPass)) {
          return jsonResponse({ error: 'Incorrect admin password.' }, 401);
        }
        return jsonResponse({ token: await signSessionToken(env, { sub: 'admin', role: 'admin' }) });
      }
      const storedHash = await getAdminPasswordHash(env);
      if (!storedHash) {
        return jsonResponse({ error: 'Admin password has not been set up yet.' }, 403);
      }
      if (!(await verifyPassword(password, storedHash))) {
        return jsonResponse({ error: 'Incorrect admin password.' }, 401);
      }
      return jsonResponse({ token: await signSessionToken(env, { sub: 'admin', role: 'admin' }) });
    }

    // All remaining /api/admin/* require admin Bearer token
    if (segments[0] === 'admin') {
      const claims = await verifySessionToken(env, request.headers.get('authorization'));
      if (!claims || claims.role !== 'admin') {
        return jsonResponse({ error: 'Admin sign-in required.' }, 401);
      }

      if (segments[1] === 'overview' && method === 'GET') {
        const [products, menuItems, policyPages, paymentMethods, orders, customers, settings] =
          await Promise.all([
            runQuery(env, 'SELECT * FROM products ORDER BY featured DESC, created_at DESC'),
            runQuery(env, 'SELECT * FROM menu_items ORDER BY sort_order ASC, label ASC'),
            runQuery(env, 'SELECT * FROM policy_pages ORDER BY sort_order ASC'),
            runQuery(env, 'SELECT * FROM payment_methods ORDER BY sort_order ASC'),
            runQuery(env, 'SELECT * FROM orders ORDER BY created_at DESC'),
            runQuery(env, 'SELECT * FROM customers ORDER BY created_at DESC'),
            getSettings(env),
          ]);
        return jsonResponse({
          products: products.map(mapProductRow),
          menuItems: menuItems.map(mapMenuRow),
          policyPages: policyPages.map(mapPolicyRow),
          paymentMethods: paymentMethods.map(mapPaymentRow),
          orders: orders.map(mapOrderRow),
          customers: customers.map((r) => stripPassword(mapCustomerRow(r))),
          settings,
          databaseMode: 'cloudflare-d1',
        });
      }

      if (segments[1] === 'products' && method === 'POST') {
        const body = await readJsonBody(request);
        const name = cleanStr(body.name, 140);
        if (!name) return jsonResponse({ error: 'Product name is required.' }, 400);
        const imageUrl = cleanStr(body.imageUrl, 500);
        if (!isSafeUrl(imageUrl)) {
          return jsonResponse({ error: 'Image URL must use https://, http://, or relative path.' }, 400);
        }
        const id = cleanStr(body.id, 100) || `prod-${randomHex(6)}`;
        const product: Product = {
          id,
          slug: slugify(cleanStr(body.slug, 140) || name) || id,
          sku: cleanStr(body.sku, 40) || `SG-${id.slice(-5).toUpperCase()}`,
          name,
          category: cleanStr(body.category, 60) || 'Ceramics',
          price: cleanNum(body.price, 0, 0, 10_000_000),
          compareAtPrice:
            body.compareAtPrice === null || body.compareAtPrice === '' || body.compareAtPrice === undefined
              ? null
              : cleanNum(body.compareAtPrice, 0, 0, 10_000_000),
          stock: Math.floor(cleanNum(body.stock, 0, 0, 100_000)),
          shortDescription: cleanStr(body.shortDescription, 280),
          description: cleanStr(body.description, 4000),
          material: cleanStr(body.material, 140),
          dimensions: cleanStr(body.dimensions, 140),
          weightGrams: Math.floor(cleanNum(body.weightGrams, 500, 10, 100_000)),
          imageUrl,
          variants: Array.isArray(body.variants)
            ? body.variants.slice(0, 10).map((v, idx) => {
                const vr = v as Record<string, unknown>;
                return {
                  id: cleanStr(vr.id, 60) || `v-${idx + 1}`,
                  label: cleanStr(vr.label, 60) || 'Standard',
                  priceDelta: cleanNum(vr.priceDelta, 0, -100000, 100000),
                  stock: Math.floor(cleanNum(vr.stock, 10, 0, 100000)),
                };
              })
            : [],
          highlights: Array.isArray(body.highlights)
            ? body.highlights.slice(0, 10).map((h) => cleanStr(h, 200)).filter(Boolean)
            : [],
          featured: Boolean(body.featured),
          isActive: body.isActive !== false,
          deliveryDays: cleanStr(body.deliveryDays, 80) || '3-5 business days',
          createdAt: cleanStr(body.createdAt, 60) || new Date().toISOString(),
        };
        return jsonResponse({ product: await upsertProduct(env, product) });
      }

      if (segments[1] === 'products' && segments[2] && method === 'DELETE') {
        await runQuery(env, 'DELETE FROM products WHERE id = ?', [cleanStr(segments[2], 100)]);
        return jsonResponse({ ok: true });
      }

      if (segments[1] === 'menus' && method === 'POST') {
        const body = await readJsonBody(request);
        const label = cleanStr(body.label, 60);
        if (!label) return jsonResponse({ error: 'Menu label is required.' }, 400);
        const id = cleanStr(body.id, 100) || `menu-${randomHex(6)}`;
        const item: MenuItem = {
          id,
          slug: slugify(cleanStr(body.slug, 80) || label) || id,
          label,
          sortOrder: Math.floor(cleanNum(body.sortOrder, 10, 0, 999)),
          isVisible: body.isVisible !== false,
          isSystem: Boolean(body.isSystem),
          pageEyebrow: cleanStr(body.pageEyebrow, 80) || 'Collection',
          pageTitle: cleanStr(body.pageTitle, 140) || label,
          pageSubtitle: cleanStr(body.pageSubtitle, 500),
          pageBody: cleanSections(body.pageBody),
          filterCategory: cleanStr(body.filterCategory, 80),
          updatedAt: new Date().toISOString(),
        };
        return jsonResponse({ menuItem: await upsertMenu(env, item) });
      }

      if (segments[1] === 'menus' && segments[2] && method === 'DELETE') {
        await runQuery(env, 'DELETE FROM menu_items WHERE id = ? AND is_system = 0', [
          cleanStr(segments[2], 100),
        ]);
        return jsonResponse({ ok: true });
      }

      if (segments[1] === 'policies' && segments[2] && method === 'PUT') {
        const slug = cleanStr(segments[2], 100);
        const rows = await runQuery(env, 'SELECT * FROM policy_pages WHERE slug = ? LIMIT 1', [
          slug,
        ]);
        if (!rows[0]) return jsonResponse({ error: 'Policy page not found.' }, 404);
        const existing = mapPolicyRow(rows[0]);
        const body = await readJsonBody(request);
        const next: PolicyPage = {
          ...existing,
          title: cleanStr(body.title, 120) || existing.title,
          subtitle: cleanStr(body.subtitle, 400),
          effectiveDate: cleanStr(body.effectiveDate, 60) || existing.effectiveDate,
          sections: cleanSections(body.sections),
          contactEmail: cleanStr(body.contactEmail, 140),
          contactPhone: cleanStr(body.contactPhone, 60),
          contactHours: cleanStr(body.contactHours, 120),
          updatedAt: new Date().toISOString(),
        };
        return jsonResponse({ policyPage: await upsertPolicy(env, next) });
      }

      if (segments[1] === 'payment-methods' && method === 'POST') {
        const body = await readJsonBody(request);
        const name = cleanStr(body.name, 100);
        if (!name) return jsonResponse({ error: 'Payment method name is required.' }, 400);
        const id = cleanStr(body.id, 100) || `pay-${randomHex(6)}`;
        const rawType = cleanStr(body.type, 20).toLowerCase();
        const pm: PaymentMethod = {
          id,
          code: (cleanStr(body.code, 30) || slugify(name).replace(/-/g, '_')).toUpperCase(),
          name,
          type: (VALID_PAYMENT_TYPES.has(rawType) ? rawType : 'cod') as PaymentMethod['type'],
          description: cleanStr(body.description, 400),
          instructions: cleanStr(body.instructions, 1200),
          upiId: cleanStr(body.upiId, 120),
          accountHolder: cleanStr(body.accountHolder, 120),
          bankName: cleanStr(body.bankName, 140),
          accountNumber: cleanStr(body.accountNumber, 80),
          ifscOrRouting: cleanStr(body.ifscOrRouting, 60),
          extraFee: cleanNum(body.extraFee, 0, 0, 50000),
          minOrderAmount: cleanNum(body.minOrderAmount, 0, 0, 10_000_000),
          isEnabled: body.isEnabled !== false,
          sortOrder: Math.floor(cleanNum(body.sortOrder, 10, 0, 999)),
          updatedAt: new Date().toISOString(),
        };
        return jsonResponse({ paymentMethod: await upsertPayment(env, pm) });
      }

      if (segments[1] === 'payment-methods' && segments[2] && method === 'DELETE') {
        await runQuery(env, 'DELETE FROM payment_methods WHERE id = ?', [
          cleanStr(segments[2], 100),
        ]);
        return jsonResponse({ ok: true });
      }

      if (segments[1] === 'orders' && segments[2] && method === 'PATCH') {
        const orderId = cleanStr(segments[2], 100);
        const rows = await runQuery(
          env,
          'SELECT * FROM orders WHERE order_number = ? OR id = ? LIMIT 1',
          [orderId, orderId]
        );
        if (!rows[0]) return jsonResponse({ error: 'Order not found.' }, 404);
        const existing = mapOrderRow(rows[0]);
        const body = await readJsonBody(request);
        const nextStatus = cleanStr(body.orderStatus, 30) as OrderStatus;
        const nextPayStatus = cleanStr(body.paymentStatus, 30) as PaymentStatus;
        const nextTracking = cleanStr(body.trackingNumber, 80);
        const updated: Order = {
          ...existing,
          orderStatus: VALID_ORDER_STATUSES.has(nextStatus) ? nextStatus : existing.orderStatus,
          paymentStatus: VALID_PAYMENT_STATUSES.has(nextPayStatus)
            ? nextPayStatus
            : existing.paymentStatus,
          trackingNumber: nextTracking || existing.trackingNumber,
          updatedAt: new Date().toISOString(),
        };
        await runQuery(
          env,
          'UPDATE orders SET order_status = ?, payment_status = ?, tracking_number = ?, updated_at = ? WHERE id = ?',
          [updated.orderStatus, updated.paymentStatus, updated.trackingNumber, updated.updatedAt, existing.id]
        );
        return jsonResponse({ order: updated });
      }

      if (segments[1] === 'settings' && method === 'PUT') {
        const current = await getSettings(env);
        const body = await readJsonBody(request);
        const next: StoreSettings = {
          storeName: cleanStr(body.storeName, 80) || current.storeName,
          senderName: cleanStr(body.senderName, 120) || current.senderName,
          senderAddress: cleanStr(body.senderAddress, 240) || current.senderAddress,
          senderCity: cleanStr(body.senderCity, 120) || current.senderCity,
          senderPostal: cleanStr(body.senderPostal, 40) || current.senderPostal,
          senderPhone: cleanStr(body.senderPhone, 60) || current.senderPhone,
          currencySymbol: cleanStr(body.currencySymbol, 6) || current.currencySymbol,
          freeShippingThreshold: cleanNum(
            body.freeShippingThreshold,
            current.freeShippingThreshold,
            0,
            10_000_000
          ),
          standardShippingFee: cleanNum(
            body.standardShippingFee,
            current.standardShippingFee,
            0,
            100_000
          ),
          supportEmail: cleanStr(body.supportEmail, 140) || current.supportEmail,
          supportPhone: cleanStr(body.supportPhone, 60) || current.supportPhone,
          heroTitle: cleanStr(body.heroTitle, 140) || current.heroTitle,
          heroSubtitle: cleanStr(body.heroSubtitle, 320) || current.heroSubtitle,
          announcementText: cleanStr(body.announcementText, 240),
        };
        return jsonResponse({ settings: await saveSettings(env, next) });
      }
    }

    return jsonResponse({ error: 'API endpoint not found.' }, 404);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Internal server error.' },
      500
    );
  }
}
