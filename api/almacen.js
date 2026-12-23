import postgres from 'postgres';

// Los regalos se guardan en Supabase (Postgres): una fila por persona.
// Se quitan los parámetros extra del enlace (?sslmode=…&supa=…): la conexión segura se pide aparte.
const url = (process.env.POSTGRES_URL || process.env.DATABASE_URL || '').split('?')[0];
const sql = url ? postgres(url, { ssl: 'require', prepare: false, max: 1, idle_timeout: 20 }) : null;
let lista = null;

async function db() {
  if (!sql) throw new Error('Falta conectar Supabase al proyecto');
  lista ??= sql`create table if not exists regalos (id text primary key, datos jsonb not null, actualizado timestamptz default now())`
    .catch((e) => { lista = null; throw e; });
  await lista;
  return sql;
}

export async function leerTodo() {
  const filas = await (await db())`select id, datos from regalos`;
  return Object.fromEntries(filas.map((f) => [f.id, f.datos]));
}
export async function leerUno(id) {
  const [f] = await (await db())`select datos from regalos where id = ${id}`;
  return f?.datos || null;
}
export async function cuantos() {
  const [f] = await (await db())`select count(*)::int as n from regalos`;
  return f.n;
}
export async function guardarUno(id, datos) {
  const s = await db();
  await s`insert into regalos (id, datos) values (${id}, ${s.json(datos)})
    on conflict (id) do update set datos = excluded.datos, actualizado = now()`;
}
export async function borrarUno(id) {
  await (await db())`delete from regalos where id = ${id}`;
}
