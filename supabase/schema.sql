-- ============================================================
-- ESQUEMA COMPLETO — Test de Árbitros FBM
-- Ejecutar en Supabase: Dashboard -> SQL Editor -> pegar y "Run"
-- ============================================================

-- ---------- PERFILES ----------
-- Extiende auth.users con rol y estado activo/inactivo.
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nick text not null unique,
  categoria text check (categoria in (
    '1ª Nacional',
    '1ª Autonómica',
    'Autonómico Grupo A',
    'Grupo de Tecnificación',
    'Autonómico Grupo B',
    'Autonómico Grupo C',
    'Autonómico Primer Año',
    'Escuela'
  )),
  rol text not null default 'usuario' check (rol in ('usuario','admin','responsable')),
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

-- Crea automáticamente una fila en profiles cuando el admin da de alta
-- un usuario nuevo en auth.users (vía la API de administración). El NICK
-- viaja en los metadatos del usuario (user_metadata.nick).
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, nick, rol, activo)
  values (new.id, coalesce(new.raw_user_meta_data->>'nick', new.id::text), 'usuario', true);
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------- PERIODOS ----------
create table if not exists periodos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  fecha_inicio date not null,
  fecha_fin date not null,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------- PREGUNTAS ----------
-- Banco compartido entre el test oficial y el modo práctica.
create table if not exists preguntas (
  id uuid primary key default gen_random_uuid(),
  enunciado text not null,
  opcion1 text not null,
  opcion2 text not null,
  opcion3 text not null,
  correcta smallint not null check (correcta in (1,2,3)),
  explicacion text,
  created_at timestamptz not null default now()
);

-- ---------- INTENTOS (test oficial) ----------
create table if not exists intentos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users(id) on delete cascade,
  periodo_id uuid not null references periodos(id) on delete cascade,
  respuestas jsonb not null,
  puntuacion int not null,
  total_preguntas int not null,
  fecha timestamptz not null default now(),
  unique (usuario_id, periodo_id) -- garantiza UN solo intento por usuario y periodo
);

-- ---------- CONTADOR DE PRÁCTICAS (anónimo) ----------
-- Se inserta una fila cada vez que alguien termina un test de práctica.
-- No guarda usuario, IP, ni nota: solo sirve para contar cuántas veces se usa.
create table if not exists practica_stats (
  id bigint generated always as identity primary key,
  fecha date not null default current_date
);

-- ============================================================
-- FUNCIÓN AUXILIAR PARA COMPROBAR EL ROL DE ADMIN
-- ============================================================
-- Se usa "security definer" para que esta consulta NO pase por las
-- políticas RLS de "profiles" al evaluarse. Si no se hiciera así, una
-- política de "profiles" que consulta "profiles" para saber si eres admin
-- dispararía esa misma política de nuevo -> error de recursión infinita.
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from profiles where id = auth.uid() and rol = 'admin'
  );
$$;

-- Admin o "responsable" (rol de solo consulta de resultados).
create or replace function public.can_ver_resultados()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from profiles where id = auth.uid() and rol in ('admin', 'responsable')
  );
$$;

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
alter table profiles enable row level security;
alter table periodos enable row level security;
alter table preguntas enable row level security;
alter table intentos enable row level security;
alter table practica_stats enable row level security;

-- PROFILES: cada usuario ve su propio perfil; el admin los ve todos.
create policy "usuario ve su propio perfil"
  on profiles for select
  using (auth.uid() = id);

create policy "admin ve todos los perfiles"
  on profiles for select
  using (public.can_ver_resultados());

-- (la creación/edición de usuarios se hace SIEMPRE desde el servidor con la
-- service_role key, que se salta RLS -> no hace falta policy de insert/update aquí)

-- PERIODOS: lectura pública (para saber si hay test abierto), escritura solo admin.
create policy "cualquiera puede leer periodos"
  on periodos for select
  using (true);

create policy "solo admin escribe periodos"
  on periodos for all
  using (public.is_admin())
  with check (public.is_admin());

-- PREGUNTAS: lectura pública (test oficial Y práctica), escritura solo admin.
create policy "cualquiera puede leer preguntas"
  on preguntas for select
  using (true);

create policy "solo admin escribe preguntas"
  on preguntas for all
  using (public.is_admin())
  with check (public.is_admin());

-- INTENTOS: el usuario solo ve/crea los suyos; el admin los ve todos.
create policy "usuario ve sus propios intentos"
  on intentos for select
  using (auth.uid() = usuario_id);

create policy "usuario crea su propio intento"
  on intentos for insert
  with check (auth.uid() = usuario_id);

create policy "admin ve todos los intentos"
  on intentos for select
  using (public.can_ver_resultados());

-- PRACTICA_STATS: cualquiera (incluso anónimo) puede INSERTAR (sumar +1),
-- pero solo el admin puede LEER el contador agregado.
create policy "cualquiera puede registrar una practica"
  on practica_stats for insert
  with check (true);

create policy "solo admin lee estadisticas de practica"
  on practica_stats for select
  using (public.is_admin());

-- ============================================================
-- REGISTRO DE ACTIVIDADES (partes que envían los responsables)
-- (Si tu base de datos ya existía, ejecuta solo supabase/migracion_actividades.sql)
-- ============================================================

-- Grupo (categoría) del usuario actual, SOLO si es un responsable activo.
-- En cualquier otro caso devuelve null. Es "security definer" para no
-- volver a pasar por las políticas de "profiles" (evita recursión).
create or replace function public.mi_grupo_responsable()
returns text
language sql
security definer
set search_path = public
stable
as $$
  select categoria from profiles
  where id = auth.uid() and rol = 'responsable' and activo;
$$;

create table if not exists actividades (
  id uuid primary key default gen_random_uuid(),
  -- Quién envió el parte. Se guarda también el NICK como copia, para que el
  -- histórico no se pierda si algún día se borra la cuenta de ese responsable.
  responsable_id uuid references profiles(id) on delete set null,
  responsable text not null,
  -- Grupo = categoría del responsable en el momento de enviar el parte.
  grupo text not null,
  -- NICKs de los técnicos (siempre al menos uno). Cada técnico cuenta las
  -- horas completas del parte.
  tecnicos text[] not null check (cardinality(tecnicos) >= 1),
  -- De 0,5 a 12, de media en media hora.
  horas numeric(3,1) not null check (horas >= 0.5 and horas <= 12 and horas * 2 = trunc(horas * 2)),
  fecha date not null,
  asistentes text not null,
  lugar text not null,
  comentario text,
  created_at timestamptz not null default now(),
  modificado_por text,
  modificado_en timestamptz
);

create index if not exists actividades_fecha_idx on actividades (fecha desc);
create index if not exists actividades_grupo_idx on actividades (grupo);

alter table actividades enable row level security;

-- LECTURA: el admin ve todos los partes; cada responsable, los de su grupo.
-- No hay políticas de escritura: crear y modificar partes solo se hace desde
-- el servidor de la app (con comprobaciones propias), nunca directamente
-- desde el navegador.
drop policy if exists "admin ve todas las actividades" on actividades;
create policy "admin ve todas las actividades"
  on actividades for select
  using (public.is_admin());

drop policy if exists "responsable ve las actividades de su grupo" on actividades;
create policy "responsable ve las actividades de su grupo"
  on actividades for select
  using (grupo = public.mi_grupo_responsable());

-- ============================================================
-- Primer usuario admin (ejecutar UNA VEZ, después de crear el usuario
-- desde Supabase Auth o desde /api/admin/usuarios la primera vez a mano).
-- Sustituye el email por el del admin real:
-- update profiles set rol = 'admin' where id = (select id from auth.users where email = 'admin@tuclub.com');
-- ============================================================
