// Order persistence: sqlite (node:sqlite) by default, in-memory fallback.
// Orders are persisted BEFORE the gateway payment_url call (status
// 'created'), then flipped to 'payment_pending' once Lago answers.
import * as fs from 'node:fs';
import * as path from 'node:path';
declare const require: (id: string) => any;

export interface OrderItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export interface Order {
  id: number;
  invoiceId: string | null;
  externalRef: string;
  customer: string;
  items: OrderItem[];
  total: number;
  method: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface NewOrder {
  invoiceId?: string | null;
  externalRef: string;
  customer: string;
  items: OrderItem[];
  total: number;
  method: string;
  status?: string;
}

export interface OrderStatusPatch {
  invoiceId?: string;
  status?: string;
}

export interface OrderRepository {
  create(order: NewOrder): Order;
  updateStatus(invoiceId: string, patch: OrderStatusPatch): void;
  findByInvoice(invoiceId: string): Order | null;
  list?(): Order[];
}

// updateStatus keys rows by invoice_id, but a freshly created order has no
// Lago id yet — so it also matches the internal row id. Callers updating a
// pre-payment order pass String(order.id); post-payment callers pass lago_id.
function matchesRow(row: Order, key: string): boolean {
  return row.invoiceId === key || String(row.id) === key;
}

function now(): string {
  return new Date().toISOString();
}

// Minimal structural type so we never depend on @types/node shipping
// node:sqlite declarations.
interface DbSync {
  exec(sql: string): void;
  prepare(
    sql: string,
  ): {
    run(...params: unknown[]): { lastInsertRowid: number | bigint };
    get(...params: unknown[]): Record<string, unknown> | undefined;
    all(...params: unknown[]): Record<string, unknown>[];
  };
  close(): void;
}

type DbSyncCtor = new (path: string) => DbSync;

interface SqliteRow {
  id: number;
  invoice_id: string | null;
  external_ref: string;
  customer: string;
  items_json: string;
  total: number;
  method: string;
  status: string;
  created_at: string;
  updated_at: string;
}

function mapRow(r: SqliteRow): Order {
  let items: OrderItem[] = [];
  try {
    items = JSON.parse(r.items_json) as OrderItem[];
  } catch {
    items = [];
  }
  return {
    id: r.id,
    invoiceId: r.invoice_id,
    externalRef: r.external_ref,
    customer: r.customer,
    items,
    total: r.total,
    method: r.method,
    status: r.status,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export class SqliteOrderRepository implements OrderRepository {
  private db: DbSync;

  constructor(dbPath?: string) {
    const file = dbPath || process.env.SQLITE_PATH || './data/orders.db';
    fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: DbSyncCtor };
    this.db = new DatabaseSync(file);
    this.db.exec(
      `CREATE TABLE IF NOT EXISTS orders(
        id INTEGER PRIMARY KEY,
        invoice_id TEXT UNIQUE,
        external_ref TEXT NOT NULL,
        customer TEXT NOT NULL,
        items_json TEXT NOT NULL,
        total INTEGER NOT NULL,
        method TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
    );
  }

  create(order: NewOrder): Order {
    const ts = now();
    const status = order.status || 'created';
    const result = this.db
      .prepare(
        `INSERT INTO orders
          (invoice_id, external_ref, customer, items_json, total, method, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        order.invoiceId ?? null,
        order.externalRef,
        order.customer,
        JSON.stringify(order.items),
        order.total,
        order.method,
        status,
        ts,
        ts,
      );
    const id = Number(result.lastInsertRowid);
    const row = this.db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id) as unknown as SqliteRow;
    return mapRow(row);
  }

  updateStatus(invoiceId: string, patch: OrderStatusPatch): void {
    const existing = this.findByInvoice(invoiceId);
    if (!existing) return;
    this.db
      .prepare(`UPDATE orders SET invoice_id = ?, status = ?, updated_at = ? WHERE id = ?`)
      .run(
        patch.invoiceId !== undefined ? patch.invoiceId : existing.invoiceId,
        patch.status !== undefined ? patch.status : existing.status,
        now(),
        existing.id,
      );
  }

  findByInvoice(invoiceId: string): Order | null {
    const row = this.db
      .prepare(`SELECT * FROM orders WHERE invoice_id = ? OR CAST(id AS TEXT) = ? LIMIT 1`)
      .get(invoiceId, invoiceId) as unknown as SqliteRow | undefined;
    return row ? mapRow(row) : null;
  }

  list(): Order[] {
    const rows = this.db
      .prepare(`SELECT * FROM orders ORDER BY id DESC LIMIT 100`)
      .all() as unknown as SqliteRow[];
    return rows.map(mapRow);
  }
}

export class InMemoryOrderRepository implements OrderRepository {
  private orders: Order[] = [];
  private nextId = 1;

  create(order: NewOrder): Order {
    const ts = now();
    const saved: Order = {
      id: this.nextId++,
      invoiceId: order.invoiceId ?? null,
      externalRef: order.externalRef,
      customer: order.customer,
      items: order.items,
      total: order.total,
      method: order.method,
      status: order.status || 'created',
      createdAt: ts,
      updatedAt: ts,
    };
    this.orders.push(saved);
    return { ...saved };
  }

  updateStatus(invoiceId: string, patch: OrderStatusPatch): void {
    const row = this.orders.find((o) => matchesRow(o, invoiceId));
    if (!row) return;
    if (patch.invoiceId !== undefined) row.invoiceId = patch.invoiceId;
    if (patch.status !== undefined) row.status = patch.status;
    row.updatedAt = now();
  }

  findByInvoice(invoiceId: string): Order | null {
    const row = this.orders.find((o) => matchesRow(o, invoiceId));
    return row ? { ...row } : null;
  }

  list(): Order[] {
    return [...this.orders].reverse().map((o) => ({ ...o }));
  }
}

export function createRepository(): OrderRepository {
  if (process.env.SQLITE_DISABLE === '1') {
    console.warn('orders: SQLITE_DISABLE=1, using in-memory repository');
    return new InMemoryOrderRepository();
  }
  try {
    return new SqliteOrderRepository();
  } catch (e) {
    console.warn('orders: node:sqlite unavailable, using in-memory repository:', (e as Error)?.message || e);
    return new InMemoryOrderRepository();
  }
}
