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
  id: row.id as number,
  name: row.name as string,
  email: row.email as string,
  passwordHash: row.password_hash as string,
  tokenVersion: (row.token_version as number) ?? 0,
  createdAt: (row.created_at as string) ?? '',
  updatedAt: (row.updated_at as string) ?? '',
});

const toTodoRow = (row: Record<string, unknown>): Todo => ({
  id: row.id as number,
  userId: row.user_id as number,
  title: row.title as string,
  isDone: Boolean(row.is_done),
  createdAt: (row.created_at as string) ?? '',
  updatedAt: (row.updated_at as string) ?? '',
});

export const db = {
  getUserById: (id: number): User | undefined => {
    const row = userByIdStmt.get(id);
    return row ? toUserRow(row as Record<string, unknown>) : undefined;
  },
  getUserByEmail: (email: string): User | undefined => {
    const row = userByEmailStmt.get(email);
    return row ? toUserRow(row as Record<string, unknown>) : undefined;
  },
  createUser: (name: string, email: string, passwordHash: string): User => {
    const now = new Date().toISOString();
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
  updateUser: (id: number, name: string, email: string): User | undefined => {
    updateUserStmt.run(name, email, id);
    return db.getUserById(id);
  },
  updateUserTokenVersion: (id: number, version: number): void => {
    updateUserVersionStmt.run(version, id);
  },
  deleteUser: (id: number): void => {
    deleteUserStmt.run(id);
  },
  deleteTodosByUser: (userId: number): void => {
    deleteTodosByUserStmt.run(userId);
  },
  getTodoById: (id: number, userId: number): Todo | undefined => {
    const row = todoByIdStmt.get(id, userId);
    return row ? toTodoRow(row as Record<string, unknown>) : undefined;
  },
  getTodosByUser: (userId: number): Todo[] => {
    const rows = todosByUserStmt.all(userId) as unknown as Record<string, unknown>[];
    return rows.map(toTodoRow);
  },
  createTodo: (userId: number, title: string): Todo => {
    const now = new Date().toISOString();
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
  updateTodo: (id: number, userId: number, title: string, isDone: boolean): Todo | undefined => {
    updateTodoStmt.run(title, isDone ? 1 : 0, new Date().toISOString(), id, userId);
    return db.getTodoById(id, userId);
  },
  deleteTodo: (id: number, userId: number): boolean => {
    const result = deleteTodoStmt.run(id, userId);
    return Number(result.changes) > 0;
  },
  ping: (): boolean => {
    const row = pingStmt.get();
    return Boolean(row);
  },
};

export { toPublicUser };
