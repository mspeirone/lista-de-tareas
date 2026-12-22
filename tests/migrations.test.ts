import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient, type Client } from "@libsql/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { migrate, MIGRATIONS } from "@/lib/migrations";

const LATEST_VERSION = MIGRATIONS.at(-1)!.version;

let dir: string;
let clients: Client[];

/** Cada cliente sobre el mismo archivo ve la misma base, como dos instancias. */
function openClient(): Client {
  const client = createClient({ url: `file:${join(dir, "tasks.db")}` });
  clients.push(client);
  return client;
}

async function versions(db: Client): Promise<number[]> {
  const { rows } = await db.execute("SELECT version FROM schema_migrations ORDER BY version");
  return rows.map((row) => Number(row.version));
}

async function columns(db: Client): Promise<Record<string, { notNull: boolean }>> {
  const { rows } = await db.execute("PRAGMA table_info(tasks)");
  return Object.fromEntries(rows.map((row) => [row.name, { notNull: row.notnull === 1 }]));
}

async function titlesInOrder(db: Client): Promise<string[]> {
  const { rows } = await db.execute("SELECT title FROM tasks ORDER BY position");
  return rows.map((row) => String(row.title));
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "tasks-migrations-"));
  clients = [];
});

afterEach(() => {
  clients.forEach((client) => client.close());
  rmSync(dir, { recursive: true, force: true });
});

describe("migraciones", () => {
  it("crean el esquema completo en una base vacía", async () => {
    const db = openClient();
    await migrate(db);

    expect(await versions(db)).toEqual(MIGRATIONS.map((migration) => migration.version));
    expect(await columns(db)).toEqual({
      id: { notNull: false },
      title: { notNull: true },
      status: { notNull: true },
      position: { notNull: true },
      created_at: { notNull: true },
      updated_at: { notNull: true },
      due_date: { notNull: false },
    });
  });

  it("conservan las tareas y su orden de creación en una base anterior al reordenamiento", async () => {
    const db = openClient();
    await db.execute("CREATE TABLE tasks (id TEXT PRIMARY KEY, title TEXT NOT NULL, status TEXT NOT NULL)");
    const seed: [string, string][] = [["c", "Primera"], ["a", "Segunda"], ["b", "Tercera"]];
    for (const [id, title] of seed) {
      await db.execute({ sql: "INSERT INTO tasks VALUES (?, ?, 'pending')", args: [id, title] });
    }

    await migrate(db);

    expect(await titlesInOrder(db)).toEqual(["Primera", "Segunda", "Tercera"]);
    const { rows } = await db.execute("SELECT position, created_at, updated_at FROM tasks ORDER BY position");
    expect(rows.map((row) => row.position)).toEqual([1, 2, 3]);
    for (const row of rows) {
      expect(String(row.created_at)).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
      expect(row.updated_at).toBe(row.created_at);
    }
  });

  it("conservan el orden elegido en una base con la columna position", async () => {
    const db = openClient();
    await db.execute(
      "CREATE TABLE tasks (id TEXT PRIMARY KEY, title TEXT NOT NULL, status TEXT NOT NULL, position INTEGER)",
    );
    const seed: [string, string, number | null][] = [["a", "Segunda", 7], ["b", "Primera", 2], ["c", "Tercera", null]];
    for (const [id, title, position] of seed) {
      await db.execute({ sql: "INSERT INTO tasks VALUES (?, ?, 'pending', ?)", args: [id, title, position] });
    }

    await migrate(db);

    // La que no tenía posición toma su rowid (3) y queda entre 2 y 7.
    expect(await titlesInOrder(db)).toEqual(["Primera", "Tercera", "Segunda"]);
  });

  it("agregan la fecha sin cambiar las tareas de una base anterior", async () => {
    const db = openClient();
    await migrate(db, MIGRATIONS.filter(({ version }) => version < 4));
    await db.execute(
      `INSERT INTO tasks (id, title, status, position)
       VALUES ('a', 'Primera', 'completed', 1), ('b', 'Segunda', 'pending', 2)`,
    );
    const list = async () => {
      const { rows } = await db.execute("SELECT * FROM tasks ORDER BY position");
      return rows.map((row) => ({ ...row }));
    };
    const before = await list();

    await migrate(db);

    expect(await versions(db)).toContain(4);
    expect(await list()).toEqual(before.map((row) => ({ ...row, due_date: null })));
  });

  it("no hacen nada si la base ya está al día", async () => {
    const db = openClient();
    await migrate(db);
    await db.execute("INSERT INTO tasks (id, title, status, position) VALUES ('a', 'Tarea', 'pending', 1)");

    await migrate(db);

    expect(await versions(db)).toHaveLength(LATEST_VERSION);
    expect(await titlesInOrder(db)).toEqual(["Tarea"]);
  });

  it("siguen sin error si otra instancia aplica la misma migración mientras tanto", async () => {
    const [first, second] = [openClient(), openClient()];
    const initial = MIGRATIONS[0]!;
    const rest = MIGRATIONS.slice(1);
    // Mientras la primera prepara la migración, la segunda la aplica antes.
    const racing = {
      ...initial,
      statements: async (db: Client) => {
        await migrate(second, [initial]);
        return initial.statements(db);
      },
    };

    await migrate(first, [racing, ...rest]);

    expect(await versions(first)).toEqual(MIGRATIONS.map((migration) => migration.version));
  });

  it("revierten una migración que falla y no la registran", async () => {
    const db = openClient();
    const failing = {
      version: LATEST_VERSION + 1,
      description: "Migración con error",
      statements: async () => [
        "ALTER TABLE tasks ADD COLUMN priority INTEGER",
        "SELECT * FROM tabla_inexistente",
      ],
    };

    await expect(migrate(db, [...MIGRATIONS, failing])).rejects.toThrow();

    expect(await versions(db)).toHaveLength(LATEST_VERSION);
    expect(Object.keys(await columns(db))).not.toContain("priority");
  });
});
