-- ============================================================
-- REGISTRO DE ACTIVIDADES (partes que envían los responsables)
-- Ejecutar en Supabase: Dashboard -> SQL Editor -> pegar y "Run".
-- Es seguro ejecutarlo más de una vez.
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
