/**
 * In-memory table fake for the reading user route scope tests.
 *
 * The fake stores rows per Drizzle table and evaluates the query shapes used
 * by the two controllers and the app access helper: select with field
 * projection, eq, inArray, ne, gte, lte, lt, gt, innerJoin, leftJoin, limit.
 * Seed rows use the Drizzle JS field names (camelCase).
 */
import { Column, Param, SQL, getTableColumns } from "drizzle-orm";

export type Row = Record<string, unknown>;

interface Cond {
  table: object;
  key: string;
  op: "eq" | "in" | "ne" | "gte" | "lte" | "lt" | "gt" | "like";
  value?: unknown;
  values?: unknown[];
}

interface CandidatePart {
  table: object;
  row: Row;
}

interface JoinSpec {
  table: object;
  columns: [Column, Column] | null;
  left: boolean;
}

type Token =
  | { kind: "col"; table: object; column: Column }
  | { kind: "param"; value: unknown }
  | { kind: "list"; values: unknown[] }
  | { kind: "text"; text: string };

const keyMaps = new Map<object, Map<string, string>>();

/** Maps a column name to the Drizzle JS field for a table. */
function keyOf(table: object, column: Column): string {
  let map = keyMaps.get(table);
  if (!map) {
    map = new Map<string, string>();
    const cols = getTableColumns(table as never) as Record<string, Column>;
    for (const [jsKey, col] of Object.entries(cols)) {
      map.set((col as unknown as { name: string }).name, jsKey);
    }
    keyMaps.set(table, map);
  }
  return map.get((column as unknown as { name: string }).name) ?? (column as unknown as { name: string }).name;
}

/** Reads the string value of a StringChunk-like object. */
function chunkText(node: unknown): string | null {
  if (typeof node === "string") return node;
  if (
    node !== null &&
    typeof node === "object" &&
    (node as { constructor?: { name?: string } }).constructor?.name === "StringChunk"
  ) {
    const value = (node as { value?: unknown }).value;
    if (typeof value === "string") return value;
    if (Array.isArray(value)) return value.join("");
    return "";
  }
  return null;
}

/** Collects tokens from a Drizzle SQL node. */
function collectTokens(node: unknown, out: Token[]): void {
  if (node === null || node === undefined) return;
  if (node instanceof Column) {
    out.push({
      kind: "col",
      table: (node as unknown as { table: object }).table,
      column: node,
    });
    return;
  }
  if (node instanceof SQL) {
    for (const chunk of (node as unknown as { queryChunks: unknown[] }).queryChunks) {
      collectTokens(chunk, out);
    }
    return;
  }
  if (node instanceof Param) {
    out.push({ kind: "param", value: (node as unknown as { value: unknown }).value });
    return;
  }
  if (Array.isArray(node)) {
    out.push({
      kind: "list",
      values: node.map((item) => (item instanceof Param ? (item as unknown as { value: unknown }).value : item)),
    });
    return;
  }
  const text = chunkText(node);
  if (text !== null) {
    if (text !== "") out.push({ kind: "text", text });
    return;
  }
  if (typeof node === "object" && node !== null && "value" in node) {
    out.push({ kind: "param", value: (node as { value: unknown }).value });
  }
}

/** Reads where conditions from a Drizzle where clause. */
function parseConds(where: unknown): Cond[] {
  const tokens: Token[] = [];
  collectTokens(where, tokens);
  const conds: Cond[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token.kind !== "col") continue;
    let j = i + 1;
    let opText = "";
    while (j < tokens.length && tokens[j].kind === "text") {
      opText += `${(tokens[j] as { text: string }).text} `;
      j += 1;
    }
    const next = tokens[j];
    if (!next) break;
    if (next.kind === "col") {
      i = j;
      continue;
    }
    let op: Cond["op"] = "eq";
    if (/<>|!=/.test(opText)) op = "ne";
    else if (/>/.test(opText) && /=/.test(opText)) op = "gte";
    else if (/</.test(opText) && /=/.test(opText)) op = "lte";
    else if (/\bin\b/i.test(opText)) op = "in";
    else if (/\blike\b/i.test(opText)) op = "like";
    else if (/>/.test(opText)) op = "gt";
    else if (/</.test(opText)) op = "lt";
    const table = token.table;
    const key = keyOf(table, token.column);
    if (next.kind === "param") {
      conds.push({ table, key, op, value: next.value });
      i = j;
    } else if (next.kind === "list") {
      conds.push({ table, key, op, values: next.values });
      i = j;
    } else if (next.kind === "text") {
      if (/is\s+null/i.test(opText) || /is\s+null/i.test(next.text)) {
        conds.push({ table, key, op: "eq", value: null });
      }
    }
  }
  return conds;
}

/** Reads the two columns of a join condition. */
function parseJoinColumns(on: unknown): [Column, Column] | null {
  const tokens: Token[] = [];
  collectTokens(on, tokens);
  const cols = tokens.filter((t) => t.kind === "col") as { kind: "col"; column: Column }[];
  if (cols.length < 2) return null;
  return [cols[0].column, cols[1].column];
}

/** Reads a value from a joined candidate by table and JS key. */
function valueFor(candidate: CandidatePart[], table: object, key: string): unknown {
  for (const part of candidate) {
    if (part.table === table) return part.row[key];
  }
  return undefined;
}

/** Compares two values for one condition. */
function compare(left: unknown, op: Cond["op"], cond: Cond): boolean {
  if (op === "in") return (cond.values ?? []).some((value) => left === value);
  if (op === "like") {
    const value = cond.value;
    if (typeof left !== "string" || typeof value !== "string") return false;
    const pattern = new RegExp(
      `^${value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".")}$`,
    );
    return pattern.test(left);
  }
  const right = cond.value;
  if (op === "eq") return left === right;
  if (op === "ne") return left !== right;
  const leftComparable = left instanceof Date ? left.getTime() : left;
  const rightComparable = right instanceof Date ? right.getTime() : right;
  if (typeof leftComparable !== "number" && typeof leftComparable !== "string") return false;
  if (typeof rightComparable !== "number" && typeof rightComparable !== "string") return false;
  if (leftComparable < rightComparable) return op === "lte" || op === "lt";
  if (leftComparable > rightComparable) return op === "gte" || op === "gt";
  return op === "gte" || op === "lte";
}

/** True when a candidate matches all conditions. */
function matches(candidate: CandidatePart[], conds: Cond[]): boolean {
  return conds.every((cond) =>
    compare(valueFor(candidate, cond.table, cond.key), cond.op, cond),
  );
}

/** Projects the requested select fields from a candidate. */
function project(fields: Record<string, unknown> | undefined, candidate: CandidatePart[]): Row {
  if (!fields) return { ...(candidate[0]?.row ?? {}) };
  const out: Row = {};
  for (const [alias, field] of Object.entries(fields)) {
    if (field instanceof Column) {
      const table = (field as unknown as { table: object }).table;
      out[alias] = valueFor(candidate, table, keyOf(table, field));
    } else {
      out[alias] = null;
    }
  }
  return out;
}

class SelectQuery implements PromiseLike<Row[]> {
  private baseTable: object | null = null;
  private fields: Record<string, unknown> | undefined;
  private conds: Cond[] = [];
  private joins: JoinSpec[] = [];
  private take: number | null = null;

  constructor(private state: ScopeTableDb) {}

  from(table: object): this {
    this.baseTable = table;
    return this;
  }

  where(where: unknown): this {
    this.conds.push(...parseConds(where));
    return this;
  }

  innerJoin(table: object, on: unknown): this {
    this.joins.push({ table, columns: parseJoinColumns(on), left: false });
    return this;
  }

  leftJoin(table: object, on: unknown): this {
    this.joins.push({ table, columns: parseJoinColumns(on), left: true });
    return this;
  }

  orderBy(..._args: unknown[]): this {
    return this;
  }
  groupBy(..._args: unknown[]): this {
    return this;
  }
  having(..._args: unknown[]): this {
    return this;
  }
  offset(_n: number): this {
    return this;
  }
  for(_lock: string): this {
    return this;
  }
  limit(n: number): Promise<Row[]> {
    this.take = n;
    return this.run();
  }
  then<R, E>(
    resolve?: ((value: Row[]) => R | PromiseLike<R>) | null,
    reject?: ((reason: unknown) => E | PromiseLike<E>) | null,
  ): Promise<R | E> {
    return this.run().then(resolve, reject);
  }

  private run(): Promise<Row[]> {
    if (!this.baseTable) return Promise.resolve([]);
    let candidates: CandidatePart[][] = (this.state.rowsOf(this.baseTable)).map((row) => [
      { table: this.baseTable as object, row },
    ]);
    for (const join of this.joins) {
      const next: CandidatePart[][] = [];
      for (const candidate of candidates) {
        let matched = false;
        for (const row of this.state.rowsOf(join.table)) {
          if (join.columns) {
            const [leftCol, rightCol] = join.columns;
            const leftTable = (leftCol as unknown as { table: object }).table;
            const rightTable = (rightCol as unknown as { table: object }).table;
            const leftKey = keyOf(leftTable, leftCol);
            const rightKey = keyOf(rightTable, rightCol);
            const leftVal = valueFor(candidate, leftTable, leftKey);
            const rightVal = rightKey !== undefined ? row[rightKey] : undefined;
            const matchLeft = leftTable === join.table ? row[leftKey] : leftVal;
            const matchRight = rightTable === join.table ? row[rightKey] : valueFor(candidate, rightTable, rightKey);
            if (matchLeft !== matchRight) continue;
          }
          matched = true;
          next.push([...candidate, { table: join.table, row }]);
        }
        if (!matched && join.left) next.push(candidate);
      }
      candidates = next;
    }
    let rows = candidates
      .filter((candidate) => matches(candidate, this.conds))
      .map((candidate) => project(this.fields, candidate));
    if (this.take !== null) rows = rows.slice(0, this.take);
    return Promise.resolve(rows);
  }

  selectFields(fields: Record<string, unknown> | undefined): SelectQuery {
    this.fields = fields;
    return this;
  }
}

/** In-memory Drizzle db fake keyed by table object. */
export class ScopeTableDb {
  private rows = new Map<object, Row[]>();

  /** Clears all stored rows. */
  reset(): void {
    this.rows.clear();
  }

  /** Replaces the rows of one table. */
  seed(table: object, rows: Row[]): void {
    this.rows.set(table, rows.map((row) => ({ ...row })));
  }

  /** Returns the current rows of one table. */
  rowsOf(table: object): Row[] {
    return this.rows.get(table) ?? [];
  }

  /** Drizzle-compatible db facade. */
  get db(): Record<string, unknown> {
    return {
      select: (fields?: Record<string, unknown>) => {
        const query = new SelectQuery(this);
        query.selectFields(fields);
        return query;
      },
      insert: () => ({ values: () => Promise.resolve([]), returning: () => Promise.resolve([]) }),
      update: () => ({ set: () => ({ where: () => Promise.resolve([]), returning: () => Promise.resolve([]), then: (r: (v: Row[]) => unknown) => Promise.resolve([]).then(r) }) }),
      delete: () => ({ where: () => Promise.resolve([]), then: (r: (v: Row[]) => unknown) => Promise.resolve([]).then(r) }),
      execute: () => Promise.resolve([]),
      transaction: (fn: (tx: unknown) => Promise<unknown>) => fn(this.db),
      query: {},
    };
  }
}
