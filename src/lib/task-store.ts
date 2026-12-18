import { createClient, type Client } from "@libsql/client";
import { statusSchema, taskSchema, type CreateTask, type Task, type UpdateTask } from "@/lib/task-schema";

/**
 * Almacenamiento en una base libSQL (compatible con SQLite).
 *
 * En Vercel apunta a una base de Turso, que comparten todas las instancias.
 * Sin TURSO_DATABASE_URL usa el archivo local tasks.db, que sirve en desarrollo
 * y en la integración continua, pero no en Vercel: ahí el disco es de solo
 * lectura y cada instancia tendría su propia copia.
 *
 * El cliente se crea en el primer pedido, no al importar el archivo, para que
 * el build no abra la base.
 */
const LOCAL_DATABASE_URL = "file:tasks.db";

const STATUS_VALUES = statusSchema.options.map((status) => `'${status}'`).join(", ");

// rowid conserva el orden de creación, que es el orden de la lista.
const CREATE_TABLE = `
  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN (${STATUS_VALUES}))
  )`;

const globalStore = globalThis as typeof globalThis & {
  __taskDb?: Promise<Client>;
};

function openDatabase(): Promise<Client> {
  // Se guarda en globalThis por el mismo motivo que antes la lista: que la
  // recarga de este archivo en desarrollo no abra una conexión nueva.
  return (globalStore.__taskDb ??= (async () => {
    const url = process.env.TURSO_DATABASE_URL;
    if (!url && process.env.VERCEL) {
      throw new Error("Falta la variable de entorno TURSO_DATABASE_URL.");
    }

    const client = createClient({
      url: url ?? LOCAL_DATABASE_URL,
      authToken: process.env.TURSO_AUTH_TOKEN,
    });
    await client.execute(CREATE_TABLE);
    return client;
  })());
}

export const taskStore = {
  async list(): Promise<Task[]> {
    const db = await openDatabase();
    const { rows } = await db.execute("SELECT id, title, status FROM tasks ORDER BY rowid");
    return rows.map((row) => taskSchema.parse(row));
  },

  async create({ title }: CreateTask): Promise<Task> {
    const db = await openDatabase();
    const task: Task = { id: crypto.randomUUID(), title, status: "pending" };
    await db.execute({
      sql: "INSERT INTO tasks (id, title, status) VALUES (?, ?, ?)",
      args: [task.id, task.title, task.status],
    });
    return task;
  },

  async update(id: string, changes: UpdateTask): Promise<Task | undefined> {
    const db = await openDatabase();
    const { rows } = await db.execute({
      sql: `UPDATE tasks
            SET title = COALESCE(?, title), status = COALESCE(?, status)
            WHERE id = ?
            RETURNING id, title, status`,
      args: [changes.title ?? null, changes.status ?? null, id],
    });
    return rows[0] ? taskSchema.parse(rows[0]) : undefined;
  },

  async remove(id: string): Promise<boolean> {
    const db = await openDatabase();
    const { rowsAffected } = await db.execute({ sql: "DELETE FROM tasks WHERE id = ?", args: [id] });
    return rowsAffected > 0;
  },

  async clear(): Promise<void> {
    const db = await openDatabase();
    await db.execute("DELETE FROM tasks");
  },
};
