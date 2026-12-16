import mysql from "mysql2/promise";
import { closePool } from "../../src/config/db.js";

/**
 * Tạo mock Express Response object để kiểm thử Controller và Middleware.
 */
export function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    headers: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    send(payload) {
      this.body = payload;
      return this;
    },
    setHeader(key, value) {
      this.headers[key] = value;
      return this;
    },
  };
}

/**
 * Stub mysql.createPool để cô lập hoàn toàn unit test khỏi MySQL thật.
 * Hỗ trợ cả pool.query(...) và transaction (pool.getConnection() -> beginTransaction/query/commit/rollback/release).
 */
export async function setupMockDb(queryHandler, options = {}) {
  await closePool();

  const originalCreatePool = mysql.createPool;
  const queries = [];
  const txEvents = [];

  const runQuery = async (sql, params = [], isConnection = false) => {
    queries.push({ sql, params, isConnection });
    const handler = isConnection && options.connectionQueryHandler
      ? options.connectionQueryHandler
      : queryHandler;
    if (typeof handler === "function") {
      return await handler(sql, params, { queries, txEvents, isConnection });
    }
    return [[], []];
  };

  let inTransaction = false;

  const mockConnection = {
    async beginTransaction() {
      inTransaction = true;
      txEvents.push("beginTransaction");
    },
    async commit() {
      txEvents.push("commit");
    },
    async rollback() {
      txEvents.push("rollback");
    },
    release() {
      if (inTransaction) {
        txEvents.push("release");
        inTransaction = false;
      }
    },
    async query(sql, params) {
      return await runQuery(sql, params, true);
    },
    async execute(sql, params) {
      return await runQuery(sql, params, true);
    },
  };

  const mockPool = {
    async getConnection() {
      if (options.failGetConnection) {
        throw new Error(options.failGetConnection);
      }
      return mockConnection;
    },
    async query(sql, params) {
      return await runQuery(sql, params, false);
    },
    async execute(sql, params) {
      return await runQuery(sql, params, false);
    },
    async end() {
      return undefined;
    },
  };

  mysql.createPool = () => mockPool;

  return {
    queries,
    txEvents,
    mockPool,
    mockConnection,
    async restore() {
      mysql.createPool = originalCreatePool;
      await closePool();
    },
  };
}

/**
 * Patch tạm một phương thức trên object (Service/Model) và trả về hàm restore + danh sách calls.
 */
export function patchMethod(targetObj, methodName, implementation) {
  const original = targetObj[methodName];
  const calls = [];

  targetObj[methodName] = async function (...args) {
    calls.push(args);
    return await implementation.apply(this, args);
  };

  return {
    calls,
    restore() {
      targetObj[methodName] = original;
    },
  };
}
