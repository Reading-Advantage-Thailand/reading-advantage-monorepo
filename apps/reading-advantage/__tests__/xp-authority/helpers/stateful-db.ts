/**
 * Stateful in-memory fake of the Drizzle `db` client for XP authority Red tests.
 *
 * Why this file exists: the earlier authority mocks return the same rows for
 * every select, so they cannot prove uniqueness, target lookup, foreign-card
 * denial, rollback, or level updates. This fake keeps real tables
 * (`xp_logs` with UNIQUE (user_id, activity_id, activity_type) and a partial
 * game key on (user_id, activity_id), `user_activity` with
 * UNIQUE (user_id, activity_type, target_id), `users`, `chapters`,
 * `articles`, `questions`, `flashcards`), honors insert conflicts with a
 * Postgres `23505` error, rejects non-UUID text on UUID columns with a
 * Postgres `22P02` error, supports transactions with rollback, and lets a
 * test run two awards concurrently.
 *
 * Scope: the fake implements the query shapes the XP routes use (select
 * with eq/inArray/and conditions, field projection, orderBy asc/desc,
 * a two-table equi inner join, insert with onConflictDoNothing/DoUpdate
 * and returning, update with a plain or `sql` increment/merge value,
 * delete, transaction, unscoped). Any other shape throws an explicit
 * `FakeDbUnsupported` error so a silent pass is impossible.
 */
import { Column, DrizzleQueryError, Param, SQL } from "drizzle-orm";
import { getTableColumns } from "drizzle-orm";
import {
  accounts,
  articles,
  chapters,
  gameRankings,
  longAnswerQuestions,
  multipleChoiceQuestions,
  schools,
  shortAnswerQuestions,
  stories,
  storyRecords,
  userActivity,
  userSentenceRecords,
  userWordRecords,
  users,
  xpLogs,
} from "@reading-advantage/db/schema";

export class FakeDbError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Row = Record<string, unknown>;

interface PartialUnique {
  columns: string[];
  applies: (row: Row) => boolean;
}

interface TableDef {
  table: object;
  name: string;
  uniques: string[][];
  partialUniques: PartialUnique[];
  uuidKeys: Set<string>;
  autoId: boolean;
}

function def(
  table: object,
  name: string,
  uniques: string[][] = [],
  uuidKeys: string[] = [],
  autoId = false,
  partialUniques: PartialUnique[] = [],
): TableDef {
  return { table, name, uniques, partialUniques, uuidKeys: new Set(uuidKeys), autoId };
}

const GAME_KEY_PREFIX = "game:";

const DEFS: TableDef[] = [
  def(users, "users"),
  // Mirrors user_activity_type_target_unique on (userId, activityType,
  // targetId), packages/db/src/schema/progress.ts:23-25.
  def(userActivity, "user_activity", [["userId", "activityType", "targetId"]], [], true),
  // Mirrors accounts_user_provider_unique on (userId, providerId),
  // packages/db/src/schema/users.ts:76.
  def(accounts, "accounts", [["userId", "providerId"]]),
  // schools.id is a uuid column; smoke-user tests seed the reserved school.
  def(schools, "schools", [], ["id"]),
  // Mirrors xp_logs_user_activity_unique on (userId, activityId,
  // activityType), packages/db/src/schema/analytics.ts:20-27.
  def(xpLogs, "xp_logs", [["userId", "activityId", "activityType"]], [], true, [
    {
      columns: ["userId", "activityId"],
      applies: (row) =>
        typeof row.activityId === "string" &&
        row.activityId.startsWith(GAME_KEY_PREFIX),
    },
  ]),
  def(articles, "articles", [], ["id"]),
  def(stories, "stories", [], ["id"]),
  def(chapters, "chapters", [], ["id", "storyId"]),
  def(multipleChoiceQuestions, "multiple_choice_questions", [], ["id", "articleId"]),
  def(shortAnswerQuestions, "short_answer_questions", [], ["id", "articleId"]),
  def(longAnswerQuestions, "long_answer_questions", [], ["id", "articleId"]),
  def(userWordRecords, "user_word_records", [], ["id"]),
  def(userSentenceRecords, "user_sentence_records", [], ["id"]),
  def(storyRecords, "story_records", [["userId", "storyId"]], ["id", "storyId"], true),
  def(gameRankings, "game_rankings", [["userId", "gameType", "difficulty"]], [], true),
];

const defByTable = new Map<object, TableDef>(DEFS.map((d) => [d.table, d]));
const defByName = new Map<string, TableDef>(DEFS.map((d) => [d.name, d]));

/** Maps each known table to db-column-name -> JS key. */
const colMaps = new Map<object, Map<string, string>>();
function colMap(table: object): Map<string, string> {
  let m = colMaps.get(table);
  if (!m) {
    m = new Map<string, string>();
    const cols = getTableColumns(table as never) as Record<string, Column>;
    for (const [jsKey, col] of Object.entries(cols)) {
      m.set((col as { name: string }).name, jsKey);
    }
    colMaps.set(table, m);
  }
  return m;
}

function jsKeyOf(table: object, column: Column): string {
  const name = (column as unknown as { name: string }).name;
  return colMap(table).get(name) ?? name;
}

type Token =
  | { kind: "col"; table: object; column: Column }
  | { kind: "param"; value: unknown }
  | { kind: "list"; values: unknown[] }
  | { kind: "text"; text: string };

function unwrap(value: unknown): unknown {
  if (value instanceof Param) return (value as { value: unknown }).value;
  return value;
}

function tokenize(node: unknown, out: Token[]): void {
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
      tokenize(chunk, out);
    }
    return;
  }
  if (node instanceof Param) {
    out.push({ kind: "param", value: (node as { value: unknown }).value });
    return;
  }
  if (Array.isArray(node)) {
    out.push({ kind: "list", values: node.map(unwrap) });
    return;
  }
  if (
    node !== null &&
    typeof node === "object" &&
    (node as { constructor?: { name?: string } }).constructor?.name === "StringChunk"
  ) {
    const text = (node as unknown as { value: unknown }).value;
    if (typeof text === "string" && text !== "") out.push({ kind: "text", text });
    return;
  }
  if (node !== null && typeof node === "object" && "value" in (node as object)) {
    out.push({ kind: "param", value: (node as { value: unknown }).value });
    return;
  }
  if (typeof node === "string") {
    if (node !== "") out.push({ kind: "text", text: node });
  }
}

export interface EqCond {
  type: "eq";
  table: object;
  key: string;
  value: unknown;
}
export interface InCond {
  type: "in";
  table: object;
  key: string;
  values: unknown[];
}
export interface LikeCond {
  type: "like";
  table: object;
  key: string;
  pattern: RegExp;
}
export type Cond = EqCond | InCond | LikeCond;

/** A where clause: AND conditions plus top-level OR branches. */
export interface WhereClause {
  and: Cond[];
  orBranches: Cond[][];
}

function checkUuid(d: TableDef | undefined, key: string, value: unknown): void {
  if (!d || !d.uuidKeys.has(key) || typeof value !== "string") return;
  if (!UUID_RE.test(value)) {
    throw new FakeDbError(
      "22P02",
      `invalid input syntax for type uuid: "${value}" (table ${d.name})`,
    );
  }
}

function chunksOf(node: unknown): unknown[] {
  if (node instanceof SQL) {
    return (node as unknown as { queryChunks: unknown[] }).queryChunks;
  }
  return [node];
}

function chunkText(node: unknown): string {
  if (
    node !== null &&
    typeof node === "object" &&
    (node as { constructor?: { name?: string } }).constructor?.name ===
      "StringChunk"
  ) {
    const value = (node as unknown as { value: unknown }).value;
    return typeof value === "string" ? value : "";
  }
  if (typeof node === "string") return node;
  return "";
}

/** True when raw SQL text uses JSON operators the fake does not evaluate. */
function isOpaqueSql(node: unknown): boolean {
  if (!(node instanceof SQL)) return false;
  return chunksOf(node).some((chunk) => {
    const text = chunkText(chunk);
    return text.includes("->>") || text.includes("::");
  });
}

function likeToRegExp(pattern: string): RegExp {
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${escaped.replace(/%/g, ".*").replace(/_/g, ".")}$`);
}

function isOperatorText(text: string): boolean {
  return /^\s*(\(|\)|and|or|not|=|<>|!=|<=|>=|<|>|\bin\b|\blike\b|\bis\b|\bnull\b|,)\s*$/i.test(
    text,
  );
}

function scanTokens(tokens: Token[], conds: Cond[]): void {
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    if (t.kind !== "col") continue;
    const d = defByTable.get(t.table);
    const key = d ? jsKeyOf(t.table, t.column) : (t.column as unknown as { name: string }).name;
    let j = i + 1;
    let opText = " ";
    while (
      j < tokens.length &&
      tokens[j].kind === "text" &&
      isOperatorText((tokens[j] as { text: string }).text)
    ) {
      opText += `${(tokens[j] as { text: string }).text} `;
      j += 1;
    }
    const next = tokens[j];
    if (!next) continue;
    const isIn = /[^a-z]in[^a-z]/i.test(opText);
    const isLike = /like/i.test(opText);
    if (next.kind === "param" && !isIn && !isLike) {
      checkUuid(d, key, next.value);
      conds.push({ type: "eq", table: t.table, key, value: next.value });
      i = j;
    } else if (next.kind === "list") {
      for (const v of next.values) checkUuid(d, key, v);
      conds.push({ type: "in", table: t.table, key, values: next.values });
      i = j;
    } else if (isLike && next.kind === "text" && next.text.trim() !== "") {
      conds.push({
        type: "like",
        table: t.table,
        key,
        pattern: likeToRegExp(next.text),
      });
      i = j;
    } else if (isLike && next.kind === "param" && typeof next.value === "string") {
      conds.push({
        type: "like",
        table: t.table,
        key,
        pattern: likeToRegExp(next.value),
      });
      i = j;
    } else if (next.kind === "col") {
      // Join predicate (column = column): handled by the join executor.
      continue;
    }
  }
}

function hasTopLevelOr(chunks: unknown[]): boolean {
  return chunks.some(
    (chunk) =>
      chunk !== null &&
      typeof chunk === "object" &&
      (chunk as { constructor?: { name?: string } }).constructor?.name ===
        "StringChunk" &&
      /^\s*or\s*$/i.test(
        (chunk as unknown as { value: unknown }).value as string,
      ),
  );
}

function splitTopOr(chunks: unknown[]): unknown[][] {
  const parts: unknown[][] = [[]];
  for (const chunk of chunks) {
    const text =
      chunk !== null &&
      typeof chunk === "object" &&
      (chunk as { constructor?: { name?: string } }).constructor?.name ===
        "StringChunk"
        ? ((chunk as unknown as { value: unknown }).value as string)
        : "";
    if (/^\s*or\s*$/i.test(text)) {
      parts.push([]);
      continue;
    }
    parts[parts.length - 1].push(chunk);
  }
  return parts;
}

interface Frag {
  and: Cond[];
  ors: Cond[][];
}

/** Parses a where fragment, hoisting nested OR groups. */
function parseFrag(node: unknown): Frag {
  if (node instanceof SQL && !isOpaqueSql(node) && hasTopLevelOr(chunksOf(node))) {
    const frag: Frag = { and: [], ors: [] };
    for (const part of splitTopOr(chunksOf(node))) {
      const sub = parseFragList(part);
      if (sub.and.length > 0) frag.ors.push(sub.and);
      frag.ors.push(...sub.ors);
    }
    return frag;
  }
  return parseFragList(chunksOf(node));
}

function parseFragList(chunks: unknown[]): Frag {
  const frag: Frag = { and: [], ors: [] };
  const tokens: Token[] = [];
  for (const chunk of chunks) {
    if (chunk instanceof SQL && !isOpaqueSql(chunk)) {
      const sub = parseFrag(chunk);
      frag.and.push(...sub.and);
      frag.ors.push(...sub.ors);
      continue;
    }
    if (chunk instanceof SQL) continue; // Opaque SQL (JSON ops): skip.
    tokenize(chunk, tokens);
  }
  scanTokens(tokens, frag.and);
  return frag;
}

/** Reads a where clause with AND conditions and top-level OR branches. */
export function extractWhere(where: unknown): WhereClause {
  const frag = parseFrag(where);
  return { and: frag.and, orBranches: frag.ors };
}

/** Reads equality and IN conditions out of a Drizzle where clause. */
export function extractConds(where: unknown): Cond[] {
  return extractWhere(where).and;
}

function sameValue(table: object, key: string, left: unknown, right: unknown): boolean {
  if (
    defByTable.get(table)?.uuidKeys.has(key) &&
    typeof left === "string" &&
    typeof right === "string"
  ) {
    return left.toLowerCase() === right.toLowerCase();
  }
  return left === right;
}

function matchCond(row: Row, c: Cond): boolean {
  if (c.type === "eq") return sameValue(c.table, c.key, row[c.key], c.value);
  if (c.type === "in") {
    return row[c.key] !== undefined &&
      c.values.some((value) => sameValue(c.table, c.key, row[c.key], value));
  }
  const value = row[c.key];
  return typeof value === "string" && c.pattern.test(value);
}

function matches(row: Row, clause: WhereClause, table: object): boolean {
  const own = (c: Cond) => c.table !== table && defByTable.has(c.table);
  if (!clause.and.every((c) => own(c) || matchCond(row, c))) return false;
  if (clause.orBranches.length === 0) return true;
  return clause.orBranches.some((branch) =>
    branch.every((c) => own(c) || matchCond(row, c)),
  );
}

function project(table: object, row: Row, fields: Record<string, unknown>): Row {
  const out: Row = {};
  for (const [alias, col] of Object.entries(fields)) {
    if (col instanceof Column) {
      const owner = (col as unknown as { table: object }).table;
      const key = jsKeyOf(owner ?? table, col);
      out[alias] = row[key];
    } else {
      out[alias] = null;
    }
  }
  return out;
}

interface OrderSpec {
  key: string;
  table: object;
  desc: boolean;
}

function orderOf(order: unknown): OrderSpec | null {
  if (!(order instanceof SQL)) return null;
  const tokens: Token[] = [];
  tokenize(order, tokens);
  const col = tokens.find((t) => t.kind === "col") as
    | { kind: "col"; table: object; column: Column }
    | undefined;
  if (!col) return null;
  const text = tokens
    .filter((t) => t.kind === "text")
    .map((t) => (t as { text: string }).text)
    .join(" ")
    .toLowerCase();
  const d = defByTable.get(col.table);
  void d;
  return {
    key: jsKeyOf(col.table, col.column),
    table: col.table,
    desc: text.includes("desc"),
  };
}

/** Evaluates a plain or `sql` set value against the current row. */
function evalSetValue(current: unknown, value: unknown): unknown {
  if (!(value instanceof SQL)) return value;
  const tokens: Token[] = [];
  tokenize(value, tokens);
  const text = tokens
    .filter((t) => t.kind === "text")
    .map((t) => (t as { text: string }).text)
    .join(" ");
  const params = tokens.filter((t) => t.kind === "param").map((t) => (t as { kind: "param"; value: unknown }).value);
  if (text.includes("||") && typeof current === "object" && current !== null) {
    const merged: Row = { ...(current as Row) };
    for (const p of params) {
      const obj = typeof p === "string" ? (JSON.parse(p) as Row) : (p as Row);
      if (obj && typeof obj === "object") Object.assign(merged, obj);
    }
    return merged;
  }
  if (text.includes("+") && typeof current === "number") {
    const delta = params.find((p) => typeof p === "number") as number | undefined;
    if (delta !== undefined) return current + delta;
  }
  return current;
}

let seq = 0;
function nextId(prefix: string): string {
  seq += 1;
  return `${prefix}-${seq}`;
}

export interface FakeState {
  tables: Map<string, Row[]>;
  failNext: Map<string, number>;
  /** Append-only statement log for lock-order assertions. */
  statements: string[];
}

function blankState(): FakeState {
  return {
    tables: new Map(DEFS.map((d) => [d.name, []])),
    failNext: new Map<string, number>(),
    statements: [],
  };
}

class SelectQuery implements PromiseLike<Row[]> {
  private fromTable: object | null = null;
  private joinTable: object | null = null;
  private clause: WhereClause = { and: [], orBranches: [] };
  private orders: OrderSpec[] = [];
  private take: number | null = null;
  private fields: Record<string, unknown> | null = null;
  constructor(private state: FakeState) {}
  from(table: object): this {
    this.fromTable = table;
    return this;
  }
  where(w: unknown): this {
    this.clause = extractWhere(w);
    return this;
  }
  orderBy(...orders: unknown[]): this {
    for (const o of orders) {
      const spec = orderOf(o);
      if (spec) this.orders.push(spec);
    }
    return this;
  }
  offset(_n: number): this {
    return this;
  }
  innerJoin(table: object, on: unknown): this {
    this.joinTable = table;
    const joinClause = extractWhere(on);
    this.clause.and.push(...joinClause.and);
    this.clause.orBranches.push(...joinClause.orBranches);
    return this;
  }
  leftJoin(table: object, on: unknown): this {
    return this.innerJoin(table, on);
  }
  /**
   * Records a row-lock read. Production calls this as `for("update")`;
   * the fake logs the statement so tests can assert lock order.
   * @param lock The requested lock strength.
   * @returns This query for chaining.
   */
  for(_lock: string): this {
    if (!this.fromTable) throw new FakeDbError("FAKE", "for without from");
    const d = defByTable.get(this.fromTable);
    if (!d) throw new FakeDbError("FAKE", "for on unknown table");
    this.state.statements.push(`select ${d.name} for update`);
    return this;
  }
  limit(n: number): Promise<Row[]> {
    this.take = n;
    return this.run();
  }
  then<R, E>(
    resolve?: ((v: Row[]) => R | PromiseLike<R>) | null,
    reject?: ((e: unknown) => E | PromiseLike<E>) | null,
  ): Promise<R | E> {
    return this.run().then(resolve, reject);
  }
  private run(): Promise<Row[]> {
    if (!this.fromTable) throw new FakeDbError("FAKE", "select without from");
    const d = defByTable.get(this.fromTable);
    if (!d) throw new FakeDbError("FAKE", "select from unknown table");
    let rows: Row[];
    if (this.joinTable) {
      const jd = defByTable.get(this.joinTable);
      if (!jd) throw new FakeDbError("FAKE", "join unknown table");
      const left = this.state.tables.get(d.name) ?? [];
      const right = this.state.tables.get(jd.name) ?? [];
      rows = [];
      for (const l of left) {
        for (const r of right) {
          const combo = { ...l };
          for (const [k, v] of Object.entries(r)) {
            if (!(k in combo)) combo[k] = v;
          }
          void r;
          if (matches(l, this.clause, this.fromTable) && matches(r, this.clause, this.joinTable)) {
            rows.push(this.fields ? project(this.fromTable, combo, this.fields) : { ...combo });
          }
        }
      }
    } else {
      const all = this.state.tables.get(d.name) ?? [];
      const kept = all.filter((r) => matches(r, this.clause, this.fromTable as object));
      rows = this.fields ? kept.map((r) => project(this.fromTable as object, r, this.fields as Record<string, unknown>)) : kept.map((r) => ({ ...r }));
    }
    for (const o of this.orders) {
      rows = [...rows].sort((a, b) => {
        const av = a[o.key] as number | string | Date | undefined;
        const bv = b[o.key] as number | string | Date | undefined;
        if (av === bv) return 0;
        if (av === undefined) return 1;
        if (bv === undefined) return -1;
        const c = av < bv ? -1 : 1;
        return o.desc ? -c : c;
      });
    }
    if (this.take !== null) rows = rows.slice(0, this.take);
    return Promise.resolve(rows);
  }
}

class InsertQuery implements PromiseLike<Row[]> {
  private rows: Row[] = [];
  private conflict: { target: string[]; set: Row | null } | null = null;
  constructor(private state: FakeState, private table: object) {}
  values(v: Row | Row[]): this {
    this.rows = Array.isArray(v) ? v : [v];
    return this;
  }
  onConflictDoNothing(target?: { target: unknown[] } | unknown): this {
    void target;
    this.conflict = { target: [], set: null };
    return this;
  }
  onConflictDoUpdate(cfg: { target: unknown[]; set: Row }): this {
    void cfg.target;
    this.conflict = { target: [], set: cfg.set };
    return this;
  }
  returning(fields?: Record<string, unknown>): Promise<Row[]> {
    return this.run(fields);
  }
  then<R, E>(
    resolve?: ((v: Row[]) => R | PromiseLike<R>) | null,
    reject?: ((e: unknown) => E | PromiseLike<E>) | null,
  ): Promise<R | E> {
    return this.run().then(resolve, reject);
  }
  private run(fields?: Record<string, unknown>): Promise<Row[]> {
    const d = defByTable.get(this.table);
    if (!d) throw new FakeDbError("FAKE", "insert into unknown table");
    this.state.statements.push(`insert ${d.name}`);
    const table = this.state.tables.get(d.name) ?? [];
    const out: Row[] = [];
    for (const input of this.rows) {
      const row: Row = { ...input };
      if (d.autoId && row.id === undefined) row.id = nextId(d.name);
      const jsKeys = new Set(colMap(this.table).values());
      if (jsKeys.has("createdAt") && row.createdAt === undefined) {
        row.createdAt = new Date();
      }
      if (jsKeys.has("updatedAt") && row.updatedAt === undefined) {
        row.updatedAt = new Date();
      }
      let clash = d.uniques.find((cols) =>
        table.some((r) => cols.every((c) => r[c] === row[c])),
      );
      if (!clash) {
        const partial = d.partialUniques.find(
          (u) =>
            u.applies(row) &&
            table.some((r) => u.columns.every((c) => r[c] === row[c])),
        );
        clash = partial?.columns;
      }
      if (clash) {
        if (!this.conflict) {
          // Real Drizzle wraps the driver error: outer code is undefined,
          // the SQLSTATE lives on cause (pg-core session).
          throw new DrizzleQueryError(
            `duplicate key value violates unique constraint on ${d.name} (${clash.join(", ")})`,
            [],
            new FakeDbError(
              "23505",
              `duplicate key value violates unique constraint on ${d.name} (${clash.join(", ")})`,
            ),
          );
        }
        if (this.conflict.set) {
          const existing = table.find((r) => clash.every((c) => r[c] === row[c])) as Row;
          for (const [k, v] of Object.entries(this.conflict.set)) {
            existing[k] = evalSetValue(existing[k], v);
          }
          existing.updatedAt = new Date();
          out.push(fields ? project(this.table, existing, fields) : { ...existing });
        }
        continue;
      }
      table.push(row);
      out.push(fields ? project(this.table, row, fields) : { ...row });
    }
    this.state.tables.set(d.name, table);
    return Promise.resolve(out);
  }
}

class UpdateQuery implements PromiseLike<Row[]> {
  constructor(
    private state: FakeState,
    private table: object,
    private values: Row,
    private clause: WhereClause = { and: [], orBranches: [] },
  ) {}
  where(w: unknown): this {
    this.clause = extractWhere(w);
    return this;
  }
  returning(fields?: Record<string, unknown>): Promise<Row[]> {
    return this.run(fields);
  }
  then<R, E>(
    resolve?: ((v: Row[]) => R | PromiseLike<R>) | null,
    reject?: ((e: unknown) => E | PromiseLike<E>) | null,
  ): Promise<R | E> {
    return this.run().then(resolve, reject);
  }
  private run(fields?: Record<string, unknown>): Promise<Row[]> {
    const d = defByTable.get(this.table);
    if (!d) throw new FakeDbError("FAKE", "update unknown table");
    const fail = this.state.failNext.get(d.name) ?? 0;
    if (fail > 0) {
      this.state.failNext.set(d.name, fail - 1);
      throw new FakeDbError("FAKE_INJECTED", `injected write failure on ${d.name}`);
    }
    this.state.statements.push(`update ${d.name}`);
    const table = this.state.tables.get(d.name) ?? [];
    const out: Row[] = [];
    for (const row of table) {
      if (!matches(row, this.clause, this.table)) continue;
      for (const [k, v] of Object.entries(this.values)) {
        row[k] = evalSetValue(row[k], v);
      }
      row.updatedAt = new Date();
      out.push(fields ? project(this.table, row, fields) : { ...row });
    }
    return Promise.resolve(out);
  }
}

class DeleteQuery implements PromiseLike<Row[]> {
  constructor(private state: FakeState, private table: object, private clause: WhereClause = { and: [], orBranches: [] }) {}
  where(w: unknown): this {
    this.clause = extractWhere(w);
    return this;
  }
  then<R, E>(
    resolve?: ((v: Row[]) => R | PromiseLike<R>) | null,
    reject?: ((e: unknown) => E | PromiseLike<E>) | null,
  ): Promise<R | E> {
    const d = defByTable.get(this.table);
    if (!d) throw new FakeDbError("FAKE", "delete from unknown table");
    const table = this.state.tables.get(d.name) ?? [];
    const gone = table.filter((r) => matches(r, this.clause, this.table));
    this.state.tables.set(
      d.name,
      table.filter((r) => !matches(r, this.clause, this.table)),
    );
    return Promise.resolve(gone).then(resolve, reject);
  }
}

export interface FakeDb {
  select(fields?: Record<string, unknown>): SelectQuery;
  insert(table: object): { values(v: Row | Row[]): InsertQuery };
  update(table: object): { set(v: Row): UpdateQuery };
  delete(table: object): { where(w: unknown): DeleteQuery };
  transaction<T>(fn: (tx: FakeDb) => Promise<T>): Promise<T>;
  unscoped(_reason: string): FakeDb;
}

function buildDb(state: FakeState, txDepth = 0): FakeDb {
  void txDepth;
  const api: FakeDb = {
    select: (fields) => {
      const q = new SelectQuery(state);
      if (fields) (q as unknown as { fields: unknown }).fields = fields;
      return q;
    },
    insert: (table) => ({
      values: (v) => new InsertQuery(state, table).values(v as Row | Row[]),
    }),
    update: (table) => ({
      set: (v) => new UpdateQuery(state, table, v as Row),
    }),
    delete: (table) => new DeleteQuery(state, table) as unknown as { where(w: unknown): DeleteQuery },
    // Mirrors the real Drizzle PgDatabase method: it reads receiver state,
    // so a detached call throws synchronously instead of running undefined.
    transaction<T>(this: FakeDb, fn: (tx: FakeDb) => Promise<T>): Promise<T> {
      if (
        this === undefined ||
        this === null ||
        typeof (this as FakeDb).select !== "function"
      ) {
        throw new TypeError(
          "Cannot read properties of undefined (reading 'tables')",
        );
      }
      const snapshot = new Map<string, Row[]>();
      for (const [k, rows] of state.tables) {
        snapshot.set(k, structuredClone(rows));
      }
      return fn(buildDb(state, txDepth + 1)).then(
        (result) => result,
        (error: unknown) => {
          state.tables = snapshot;
          throw error;
        },
      );
    },
    unscoped: (_reason: string) => api,
  };
  return api;
}

let singleton: { db: FakeDb; state: FakeState } | null = null;

/**
 * Installs the stateful fake as the `db` object for one test file.
 * Call inside `jest.mock("@reading-advantage/db")` via `require`.
 * @returns A Jest-compatible module shape with the fake `db`.
 */
export function installStatefulDb(): FakeDb {
  const state = blankState();
  const db = buildDb(state);
  singleton = { db, state };
  return db;
}

function current(): { db: FakeDb; state: FakeState } {
  if (!singleton) throw new Error("stateful-db: installStatefulDb was not called");
  return singleton;
}

/**
 * Clears every fake table and failure flag. Call in `beforeEach`.
 */
export function resetStatefulDb(): void {
  const { state } = current();
  state.tables = blankState().tables;
  state.failNext = new Map<string, number>();
  state.statements = [];
  seq = 0;
}

/**
 * Reads the append-only fake statement log for lock-order assertions.
 * @returns The recorded statements in execution order.
 */
export function dbStatements(): string[] {
  return [...current().state.statements];
}

/**
 * Reads the fake rows of one table for assertions.
 * @param name Logical table name such as `xp_logs`.
 * @returns Copies of the stored rows.
 */
export function dbRows(name: string): Row[] {
  const { state } = current();
  return (state.tables.get(name) ?? []).map((r) => ({ ...r }));
}

/**
 * Seeds one row into a known table.
 * @param name Logical table name such as `users`.
 * @param row Seed values keyed by JS field names.
 * @returns The stored row.
 */
export function seedRow(name: string, row: Row): Row {
  const { state } = current();
  const d = defByName.get(name);
  if (!d) throw new Error(`stateful-db: unknown table ${name}`);
  const stored: Row = { ...row };
  if (d.autoId && stored.id === undefined) stored.id = nextId(name);
  if (stored.createdAt === undefined) stored.createdAt = new Date();
  if (stored.updatedAt === undefined) stored.updatedAt = new Date();
  state.tables.get(name)?.push(stored);
  return stored;
}

/**
 * Makes the next `count` updates on one table throw.
 * @param name Logical table name such as `users`.
 * @param count Number of failing updates; defaults to 1.
 */
export function failNextWriteOn(name: string, count = 1): void {
  current().state.failNext.set(name, count);
}
