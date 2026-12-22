/* eslint-disable @typescript-eslint/no-explicit-any */
import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { vi } from "vitest";

/**
 * The local database double of the mode-local tests (L4, test-strategy 3).
 *
 * It models the Drizzle handle that mode `local` writes through (D25). Each
 * select returns the rows scripted for the table that the query names. The
 * `where` of a write is rendered with `PgDialect` into its SQL text and
 * parameters, so a test can read the id or the token hash that a write
 * targets. A transaction buffers its writes: a throw drops them and a normal
 * end commits them. The double proves WHICH handle a write used. It does not
 * prove the atomicity of real SQL.
 */

/** One recorded write. */
export interface LocalWrite {
  op: "insert" | "update" | "delete";
  table: string;
  /** The inserted row or the `set` object. */
  values?: Record<string, any>;
  /** The rendered `where` predicate of an update or a delete. */
  where?: { sql: string; params: unknown[] };
}

/** The shared state of one double. */
export interface LocalDbState {
  /** The rows that a select of each table returns, by table name. */
  tables: Record<string, any[]>;
  /** The rows that `insert().returning()` gives for a table. The default echoes the inserted row. */
  insertReturning: Record<string, any[]>;
  /** An error that an insert into a table throws, such as a unique violation. */
  insertError: Record<string, unknown>;
  /** The names of the tables that selects read, in call order. */
  reads: string[];
  /** The writes made directly on the main handle. */
  writes: LocalWrite[];
  /** The writes of transactions that ended without a throw. */
  committed: LocalWrite[];
  /** The transaction handles that `transaction` opened. */
  transactions: LocalHandle[];
}

/** A handle with its own write buffer. */
export interface LocalHandle {
  select: any;
  insert: any;
  update: any;
  delete: any;
  execute: any;
  transaction: any;
  /** The writes made on this handle. */
  writes: LocalWrite[];
}

const dialect = new PgDialect();

/** Renders a Drizzle predicate into text and parameters. */
function render(where: unknown): { sql: string; params: unknown[] } | undefined {
  if (!where) return undefined;
  const { sql, params } = dialect.sqlToQuery(where as never);
  return { sql, params };
}

/** Builds a chain that resolves to `value` when awaited and returns itself for builder calls. */
function chain(value: () => unknown, extras: Record<string, unknown> = {}) {
  const builder: Record<string, any> = {
    where: vi.fn(() => builder),
    limit: vi.fn(() => builder),
    orderBy: vi.fn(() => builder),
    offset: vi.fn(() => builder),
    for: vi.fn(() => builder),
    innerJoin: vi.fn(() => builder),
    leftJoin: vi.fn(() => builder),
    ...extras,
    then(onFulfilled?: (v: unknown) => unknown, onRejected?: (r: unknown) => unknown) {
      return Promise.resolve(value()).then(onFulfilled, onRejected);
    },
  };
  return builder;
}

function makeHandle(state: LocalDbState, writes: LocalWrite[], isRoot: boolean): LocalHandle {
  const record = (write: LocalWrite) => {
    writes.push(write);
  };
  const handle: LocalHandle = {
    writes,
    select: vi.fn((fields?: Record<string, unknown>) => ({
      from: (table: unknown) => {
        const name = getTableName(table as never);
        state.reads.push(name);
        const rows = () => {
          const scripted = state.tables[name] ?? [];
          // A `count()` select returns the number of scripted rows.
          return fields && "value" in fields ? [{ value: scripted.length }] : scripted;
        };
        return chain(rows);
      },
    })),
    insert: vi.fn((table: unknown) => {
      const name = getTableName(table as never);
      return {
        values: (values: Record<string, any>) => {
          if (state.insertError[name]) throw state.insertError[name];
          record({ op: "insert", table: name, values });
          const echoed = () => state.insertReturning[name] ?? [{ ...values }];
          const returning = chain(echoed, { returning: vi.fn(() => chain(echoed)) });
          return chain(echoed, {
            returning: vi.fn(() => chain(echoed)),
            onConflictDoUpdate: vi.fn(() => returning),
            onConflictDoNothing: vi.fn(() => returning),
          });
        },
      };
    }),
    update: vi.fn((table: unknown) => {
      const name = getTableName(table as never);
      return {
        set: (values: Record<string, any>) => ({
          where: (where: unknown) => {
            record({ op: "update", table: name, values, where: render(where) });
            const updated = () => (state.tables[name]?.length ? state.tables[name] : [{ id: "updated" }]);
            return chain(updated, { returning: vi.fn(() => chain(updated)) });
          },
        }),
      };
    }),
    delete: vi.fn((table: unknown) => {
      const name = getTableName(table as never);
      return {
        where: (where: unknown) => {
          record({ op: "delete", table: name, where: render(where) });
          const deleted = () => state.tables[name] ?? [];
          return chain(deleted, { returning: vi.fn(() => chain(deleted)) });
        },
      };
    }),
    execute: vi.fn(async () => []),
    transaction: vi.fn(async (run: (tx: LocalHandle) => Promise<unknown>) => {
      const tx = makeHandle(state, [], false);
      state.transactions.push(tx);
      const result = await run(tx);
      state.committed.push(...tx.writes);
      return result;
    }),
  };
  void isRoot;
  return handle;
}

/**
 * Builds the local database double.
 * @param tables The rows that a select of each table returns, by table name (`users`, `accounts`, `sessions`).
 * @returns The main handle (`db`), its state and a helper that lists every write.
 */
export function makeLocalDb(
  tables: Record<string, any[]> = {},
  options: { insertReturning?: Record<string, any[]>; insertError?: Record<string, unknown> } = {},
) {
  const state: LocalDbState = {
    tables,
    insertReturning: options.insertReturning ?? {},
    insertError: options.insertError ?? {},
    reads: [],
    writes: [],
    committed: [],
    transactions: [],
  };
  const db = makeHandle(state, state.writes, true);
  return {
    db,
    state,
    /** Every write of the main handle and of ended transactions, with the table name. */
    allWrites: () => [...state.writes, ...state.committed],
  };
}
