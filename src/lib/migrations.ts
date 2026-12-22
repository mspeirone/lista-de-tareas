import type { Client, InStatement } from "@libsql/client";
import { statusSchema } from "@/lib/task-schema";

/**
 * Migraciones del esquema, en orden. Una migración aplicada no se modifica:
 * cada cambio nuevo se agrega al final con el número siguiente.
 *
 * Cada una se aplica en un batch, que es una transacción: o se aplica entera o
 * no se aplica. El batch empieza registrando la versión en schema_migrations;
 * si dos instancias arrancan a la vez, la segunda choca con la clave primaria
 * y su batch se revierte sin tocar nada.
 */
type Migration = {
  version: number;
  description: string;
  /** Devuelve las sentencias; puede consultar la base para decidirlas. */
  statements: (db: Client) => Promise<InStatement[]>;
};

const STATUS_VALUES = statusSchema.options.map((status) => `'${status}'`).join(", ");

/** Fecha y hora UTC en ISO 8601, con milisegundos. */
export const NOW_SQL = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    description: "Crear la tabla de tareas",
    // IF NOT EXISTS: las bases anteriores a las migraciones ya tienen la tabla.
    statements: async () => [
      `CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN (${STATUS_VALUES}))
      )`,
    ],
  },
  {
    version: 2,
    description: "Agregar la posición para ordenar la lista",
    // Las bases creadas con el reordenamiento ya tienen la columna.
    // rowid conserva el orden de creación.
    statements: async (db) => {
      const { rows } = await db.execute("PRAGMA table_info(tasks)");
      const hasPosition = rows.some((column) => column.name === "position");
      return [
        ...(hasPosition ? [] : ["ALTER TABLE tasks ADD COLUMN position INTEGER"]),
        "UPDATE tasks SET position = rowid WHERE position IS NULL",
      ];
    },
  },
  {
    version: 3,
    description: "Hacer obligatoria la posición y agregar fechas de creación y modificación",
    // SQLite no permite agregar NOT NULL a una columna: se reconstruye la tabla.
    // Las posiciones se renumeran desde 1 sin cambiar el orden. Las tareas
    // existentes reciben como fechas el momento de la migración.
    // position no es UNIQUE porque SQLite verifica la restricción fila por fila
    // y el reordenamiento intercambia posiciones en una sola sentencia.
    statements: async () => [
      `CREATE TABLE tasks_new (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN (${STATUS_VALUES})),
        position INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT (${NOW_SQL}),
        updated_at TEXT NOT NULL DEFAULT (${NOW_SQL})
      )`,
      `INSERT INTO tasks_new (id, title, status, position)
        SELECT id, title, status, ROW_NUMBER() OVER (ORDER BY position, rowid) FROM tasks`,
      "DROP TABLE tasks",
      "ALTER TABLE tasks_new RENAME TO tasks",
      "CREATE INDEX tasks_position ON tasks (position)",
    ],
  },
  {
    version: 4,
    description: "Agregar la fecha en la que se debe realizar la tarea",
    // Admite NULL: las tareas existentes quedan sin fecha.
    statements: async () => ["ALTER TABLE tasks ADD COLUMN due_date TEXT"],
  },
];

const CREATE_MIGRATIONS_TABLE = `
  CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    description TEXT NOT NULL,
    applied_at TEXT NOT NULL DEFAULT (${NOW_SQL})
  )`;

async function appliedVersions(db: Client): Promise<Set<number>> {
  const { rows } = await db.execute("SELECT version FROM schema_migrations");
  return new Set(rows.map((row) => Number(row.version)));
}

/** Aplica las migraciones pendientes, en orden. */
export async function migrate(db: Client, migrations = MIGRATIONS): Promise<void> {
  await db.execute(CREATE_MIGRATIONS_TABLE);
  const applied = await appliedVersions(db);

  for (const migration of migrations) {
    if (applied.has(migration.version)) continue;
    try {
      await db.batch(
        [
          {
            sql: "INSERT INTO schema_migrations (version, description) VALUES (?, ?)",
            args: [migration.version, migration.description],
          },
          ...(await migration.statements(db)),
        ],
        "write",
      );
    } catch (error) {
      // Si otra instancia la aplicó mientras tanto, se sigue con la próxima.
      if (!(await appliedVersions(db)).has(migration.version)) throw error;
    }
  }
}
