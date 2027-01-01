// Mock de entorno Cloudflare (D1 respaldado por node:sqlite real + R2 en memoria) para tests.
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.resolve(__dirname, "../../migrations");

class MockD1PreparedStatement {
  constructor(db, sql, params = []) {
    this.db = db;
    this.sql = sql;
    this.params = params;
  }

  bind(...values) {
    // D1 serializes undefined -> null? D1 throws on undefined, keep strict!
    for (const v of values) {
      if (v === undefined) {
        throw new TypeError("D1_TYPE_ERROR: undefined passed to bind()");
      }
    }
    return new MockD1PreparedStatement(this.db, this.sql, values);
  }

  async first(colName) {
    const stmt = this.db.prepare(this.sql);
    const row = stmt.get(...this.params);
    if (!row) return null;
    if (colName) return row[colName] ?? null;
    return { ...row };
  }

  async all() {
    const stmt = this.db.prepare(this.sql);
    const rows = stmt.all(...this.params).map((r) => ({ ...r }));
    return { success: true, results: rows, meta: { changes: 0 } };
  }

  async run() {
    const stmt = this.db.prepare(this.sql);
    const info = stmt.run(...this.params);
    return {
      success: true,
      meta: {
        changes: Number(info.changes || 0),
        last_row_id: Number(info.lastInsertRowid || 0),
      },
    };
  }
}

class MockD1Database {
  constructor() {
    this.db = new DatabaseSync(":memory:");
    const files = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter((f) => f.endsWith(".sql"))
      .sort();
    for (const f of files) {
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, f), "utf-8");
      this.db.exec(sql);
    }
  }

  prepare(sql) {
    return new MockD1PreparedStatement(this.db, sql);
  }

  async batch(statements) {
    const results = [];
    this.db.exec("BEGIN");
    try {
      for (const st of statements) {
        const trimmed = st.sql.trim().toUpperCase();
        if (trimmed.startsWith("SELECT")) {
          results.push(await st.all());
        } else {
          results.push(await st.run());
        }
      }
      this.db.exec("COMMIT");
      return results;
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
  }

  close() {
    this.db.close();
  }
}

class MockR2Bucket {
  constructor() {
    this.store = new Map();
  }

  async put(key, value, options = {}) {
    let bytes;
    if (value instanceof ArrayBuffer) {
      bytes = new Uint8Array(value);
    } else if (ArrayBuffer.isView(value)) {
      bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    } else if (typeof value === "string") {
      bytes = new TextEncoder().encode(value);
    } else {
      bytes = new Uint8Array(0);
    }
    const entry = {
      key,
      bytes,
      size: bytes.byteLength,
      httpMetadata: options.httpMetadata || {},
      customMetadata: options.customMetadata || {},
    };
    this.store.set(key, entry);
    return entry;
  }

  async get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;
    return {
      key: entry.key,
      size: entry.size,
      httpMetadata: entry.httpMetadata,
      customMetadata: entry.customMetadata,
      body: entry.bytes,
      async arrayBuffer() {
        return entry.bytes.buffer.slice(
          entry.bytes.byteOffset,
          entry.bytes.byteOffset + entry.bytes.byteLength,
        );
      },
      writeHttpMetadata(headers) {
        if (entry.httpMetadata?.contentType) {
          headers.set("content-type", entry.httpMetadata.contentType);
        }
      },
    };
  }

  async delete(key) {
    this.store.delete(key);
  }
}

export function createMockEnv(overrides = {}) {
  return {
    DB: new MockD1Database(),
    BUCKET: new MockR2Bucket(),
    GOOGLE_CLIENT_ID: "test-google-client-id",
    GOOGLE_CLIENT_SECRET: "test-google-client-secret",
    MCP_ALLOW_WRITE: "false",
    ...overrides,
  };
}

export function extractCookiePair(response, cookieName = "ganancy_session") {
  const raw = response.headers.get("set-cookie") || "";
  const match = raw.match(new RegExp(`${cookieName}=([^;]+)`));
  return match ? `${cookieName}=${match[1]}` : "";
}
