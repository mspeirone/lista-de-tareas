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

// position define el orden de la lista. Una tarea nueva va al final.
const CREATE_TABLE = `
  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN (${STATUS_VALUES})),
    position INTEGER
  )`;

/**
 * Las bases creadas antes del reordenamiento no tienen la columna position.
 * Se agrega y se completa con rowid, que conserva el orden de creación.
 */
async function migrate(db: Client) {
  const { rows } = await db.execute("PRAGMA table_info(tasks)");
  if (!rows.some((column) => column.name === "position")) {
    await db.execute("ALTER TABLE tasks ADD COLUMN position INTEGER");
  }
  await db.execute("UPDATE tasks SET position = rowid WHERE position IS NULL");
}

export type ReorderResult = { ok: true; tasks: Task[] } | { ok: false };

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
    await migrate(client);
    return client;
  })());
}

export const taskStore = {
  async list(): Promise<Task[]> {
    const db = await openDatabase();
    const { rows } = await db.execute("SELECT id, title, status FROM tasks ORDER BY position, rowid");
    return rows.map((row) => taskSchema.parse(row));
  },

  async create({ title }: CreateTask): Promise<Task> {
    const db = await openDatabase();
    const task: Task = { id: crypto.randomUUID(), title, status: "pending" };
    await db.execute({
      sql: `INSERT INTO tasks (id, title, status, position)
            VALUES (?, ?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM tasks))`,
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

  /**
   * Aplica un orden nuevo. ids debe contener exactamente las tareas actuales;
   * si otra pantalla agregó o borró alguna, no cambia nada y devuelve ok: false.
   */
  async reorder(ids: string[]): Promise<ReorderResult> {
    const db = await openDatabase();
    if (ids.length === 0) {
      const tasks = await this.list();
      return tasks.length === 0 ? { ok: true, tasks } : { ok: false };
    }

    // Una sola sentencia, atómica: solo actualiza si la base tiene exactamente
    // esas tareas (mismo total y todas presentes). Así no hace falta abrir una
    // transacción, que en la base en memoria bloquearía la única conexión.
    const { rowsAffected } = await db.execute({
      sql: `UPDATE tasks
            SET position = CASE id ${ids.map(() => "WHEN ? THEN ?").join(" ")} END
            WHERE (SELECT COUNT(*) FROM tasks) = ?
              AND (SELECT COUNT(*) FROM tasks WHERE id IN (${ids.map(() => "?").join(", ")})) = ?`,
      args: [...ids.flatMap((id, index) => [id, index + 1]), ids.length, ...ids, ids.length],
    });
    if (rowsAffected !== ids.length) return { ok: false };
    return { ok: true, tasks: await this.list() };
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
