import { Database } from 'bun:sqlite';
import { config } from '../config';

export interface User {
  id: number;
  name: string;
  email: string;
  passwordHash: string;
  tokenVersion: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUser {
  id: number;
  name: string;
  email: string;
  createdAt: string;
}

export interface Todo {
  id: number;
  userId: number;
  title: string;
  isDone: boolean;
  createdAt: string;
  updatedAt: string;
}

const database = new Database(config.databaseFile);

database.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    token_version INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS todos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    is_done INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_todos_user_id ON todos(user_id);
`);

const userByIdStmt = database.prepare('SELECT * FROM users WHERE id = ?');
const userByEmailStmt = database.prepare('SELECT * FROM users WHERE email = ?');
const insertUserStmt = database.prepare(
  'INSERT INTO users (name, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
);
const updateUserStmt = database.prepare('UPDATE users SET name = ?, email = ? WHERE id = ?');
const updateUserVersionStmt = database.prepare('UPDATE users SET token_version = ? WHERE id = ?');
const deleteUserStmt = database.prepare('DELETE FROM users WHERE id = ?');
const deleteTodosByUserStmt = database.prepare('DELETE FROM todos WHERE user_id = ?');

const todoByIdStmt = database.prepare('SELECT * FROM todos WHERE id = ? AND user_id = ?');
const todosByUserStmt = database.prepare('SELECT * FROM todos WHERE user_id = ? ORDER BY id DESC');
const insertTodoStmt = database.prepare(
  'INSERT INTO todos (user_id, title, is_done, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
);
const updateTodoStmt = database.prepare(
  'UPDATE todos SET title = ?, is_done = ?, updated_at = ? WHERE id = ? AND user_id = ?',
);
const deleteTodoStmt = database.prepare('DELETE FROM todos WHERE id = ? AND user_id = ?');
const pingStmt = database.prepare('SELECT 1 AS ok');

const toPublicUser = (row: User): PublicUser => ({
  id: row.id,
  name: row.name,
  email: row.email,
  createdAt: row.createdAt,
});

const toUserRow = (row: Record<string, unknown>): User => ({
  id: Number(row.id),
  name: String(row.name),
  email: String(row.email),
  passwordHash: String(row.password_hash),
  tokenVersion: Number(row.token_version ?? 0),
  createdAt: String(row.created_at ?? ''),
  updatedAt: String(row.updated_at ?? ''),
});

const toTodoRow = (row: Record<string, unknown>): Todo => ({
  id: Number(row.id),
  userId: Number(row.user_id),
  title: String(row.title),
  isDone: Boolean(row.is_done),
  createdAt: String(row.created_at ?? ''),
  updatedAt: String(row.updated_at ?? ''),
});

const nowIso = (): string => new Date().toISOString();

// ---------------------------------------------------------------------------
// MySQL / MariaDB
// ---------------------------------------------------------------------------

const mysql = new Bun.SQL(config.mysqlUrl, {
  adapter: 'mysql',
  allowPublicKeyRetrieval: true,
});

const mysqlUserById = async (id: number): Promise<User | undefined> => {
  const rows = (await mysql`SELECT * FROM users WHERE id = ${id}`) as Record<string, unknown>[];
  const row = rows[0];
  return row ? toUserRow(row) : undefined;
};

const mysqlUserByEmail = async (email: string): Promise<User | undefined> => {
  const rows = (await mysql`SELECT * FROM users WHERE email = ${email}`) as Record<
    string,
    unknown
  >[];
  const row = rows[0];
  return row ? toUserRow(row) : undefined;
};

const mysqlCreateUser = async (
  name: string,
  email: string,
  passwordHash: string,
): Promise<User> => {
  const now = nowIso();
  const result = (await mysql`
    INSERT INTO users (name, email, password_hash, token_version, created_at, updated_at)
    VALUES (${name}, ${email}, ${passwordHash}, 0, ${now}, ${now})
  `) as unknown as { lastInsertRowid?: number | bigint };
  const user: User = {
    id: Number(result?.lastInsertRowid ?? 0),
    name,
    email,
    passwordHash,
    tokenVersion: 0,
    createdAt: now,
    updatedAt: now,
  };
  return user;
};

// ---------------------------------------------------------------------------
// SQLite implementation
// ---------------------------------------------------------------------------

const sqliteDb = {
  async getUserById(id: number): Promise<User | undefined> {
    const row = userByIdStmt.get(id);
    return row ? toUserRow(row as Record<string, unknown>) : undefined;
  },
  async getUserByEmail(email: string): Promise<User | undefined> {
    const row = userByEmailStmt.get(email);
    return row ? toUserRow(row as Record<string, unknown>) : undefined;
  },
  async createUser(name: string, email: string, passwordHash: string): Promise<User> {
    const now = nowIso();
    const result = insertUserStmt.run(name, email, passwordHash, now, now) as {
      lastInsertRowid: number | bigint;
    };
    const user: User = {
      id: Number(result.lastInsertRowid),
      name,
      email,
      passwordHash,
      tokenVersion: 0,
      createdAt: now,
      updatedAt: now,
    };
    return user;
  },
  async updateUser(id: number, name: string, email: string): Promise<User | undefined> {
    updateUserStmt.run(name, email, id);
    return db.getUserById(id);
  },
  async updateUserTokenVersion(id: number, version: number): Promise<void> {
    updateUserVersionStmt.run(version, id);
  },
  async deleteUser(id: number): Promise<void> {
    deleteUserStmt.run(id);
  },
  async deleteTodosByUser(userId: number): Promise<void> {
    deleteTodosByUserStmt.run(userId);
  },
  async getTodoById(id: number, userId: number): Promise<Todo | undefined> {
    const row = todoByIdStmt.get(id, userId);
    return row ? toTodoRow(row as Record<string, unknown>) : undefined;
  },
  async getTodosByUser(userId: number): Promise<Todo[]> {
    const rows = todosByUserStmt.all(userId) as unknown as Record<string, unknown>[];
    return rows.map(toTodoRow);
  },
  async createTodo(userId: number, title: string): Promise<Todo> {
    const now = nowIso();
    const result = insertTodoStmt.run(userId, title, 0, now, now) as {
      lastInsertRowid: number | bigint;
    };
    const todo: Todo = {
      id: Number(result.lastInsertRowid),
      userId,
      title,
      isDone: false,
      createdAt: now,
      updatedAt: now,
    };
    return todo;
  },
  async updateTodo(
    id: number,
    userId: number,
    title: string,
    isDone: boolean,
  ): Promise<Todo | undefined> {
    updateTodoStmt.run(title, isDone ? 1 : 0, nowIso(), id, userId);
    return db.getTodoById(id, userId);
  },
  async deleteTodo(id: number, userId: number): Promise<boolean> {
    const result = deleteTodoStmt.run(id, userId);
    return Number(result.changes) > 0;
  },
  async ping(): Promise<boolean> {
    const row = pingStmt.get();
    return Boolean(row);
  },
};

// ---------------------------------------------------------------------------
// MySQL implementation
// ---------------------------------------------------------------------------

const mysqlDb = {
  async getUserById(id: number): Promise<User | undefined> {
    return mysqlUserById(id);
  },
  async getUserByEmail(email: string): Promise<User | undefined> {
    return mysqlUserByEmail(email);
  },
  async createUser(name: string, email: string, passwordHash: string): Promise<User> {
    return mysqlCreateUser(name, email, passwordHash);
  },
  async updateUser(id: number, name: string, email: string): Promise<User | undefined> {
    await mysql`UPDATE users SET name = ${name}, email = ${email} WHERE id = ${id}`;
    return mysqlUserById(id);
  },
  async updateUserTokenVersion(id: number, version: number): Promise<void> {
    await mysql`UPDATE users SET token_version = ${version} WHERE id = ${id}`;
  },
  async deleteUser(id: number): Promise<void> {
    await mysql`DELETE FROM users WHERE id = ${id}`;
  },
  async deleteTodosByUser(userId: number): Promise<void> {
    await mysql`DELETE FROM todos WHERE user_id = ${userId}`;
  },
  async getTodoById(id: number, userId: number): Promise<Todo | undefined> {
    const rows =
      (await mysql`SELECT * FROM todos WHERE id = ${id} AND user_id = ${userId}`) as Record<
        string,
        unknown
      >[];
    const row = rows[0];
    return row ? toTodoRow(row) : undefined;
  },
  async getTodosByUser(userId: number): Promise<Todo[]> {
    const rows =
      (await mysql`SELECT * FROM todos WHERE user_id = ${userId} ORDER BY id DESC`) as Record<
        string,
        unknown
      >[];
    return rows.map(toTodoRow);
  },
  async createTodo(userId: number, title: string): Promise<Todo> {
    const now = nowIso();
    const result = (await mysql`
      INSERT INTO todos (user_id, title, is_done, created_at, updated_at)
      VALUES (${userId}, ${title}, 0, ${now}, ${now})
    `) as unknown as { lastInsertRowid?: number | bigint };
    const todo: Todo = {
      id: Number(result?.lastInsertRowid ?? 0),
      userId,
      title,
      isDone: false,
      createdAt: now,
      updatedAt: now,
    };
    return todo;
  },
  async updateTodo(
    id: number,
    userId: number,
    title: string,
    isDone: boolean,
  ): Promise<Todo | undefined> {
    await mysql`
      UPDATE todos
      SET title = ${title}, is_done = ${isDone ? 1 : 0}, updated_at = ${nowIso()}
      WHERE id = ${id} AND user_id = ${userId}
    `;
    return mysqlGetTodoById(id, userId);
  },
  async deleteTodo(id: number, userId: number): Promise<boolean> {
    const result = await mysql`DELETE FROM todos WHERE id = ${id} AND user_id = ${userId}`;
    const affectedRows = Number((result as { affectedRows?: number }).affectedRows ?? 0);
    return affectedRows > 0;
  },
  async ping(): Promise<boolean> {
    const rows = (await mysql`SELECT 1 AS ok`) as Record<string, unknown>[];
    return rows.length > 0;
  },
};

const mysqlGetTodoById = async (id: number, userId: number): Promise<Todo | undefined> => {
  const rows =
    (await mysql`SELECT * FROM todos WHERE id = ${id} AND user_id = ${userId}`) as Record<
      string,
      unknown
    >[];
  const row = rows[0];
  return row ? toTodoRow(row) : undefined;
};

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export const db = config.dbType === 'mysql' ? mysqlDb : sqliteDb;

export { toPublicUser };
