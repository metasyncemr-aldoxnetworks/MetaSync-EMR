-- =====================================================================
-- MetaSync EMR · Esquema inicial
-- Ejecutar completo en Supabase > SQL Editor (una sola vez).
-- =====================================================================

-- ---------- Tipos ----------------------------------------------------
create type public.rol_usuario as enum ('medico', 'secretaria', 'enfermera', 'paciente');
create type public.origen_medicion as enum ('consultorio', 'laboratorio', 'paciente', 'sensor', 'armed');
create type public.tipo_nota as enum ('primera_vez', 'evolucion');
create type public.estado_cita as enum ('programada', 'confirmada', 'en_sala', 'atendida', 'cancelada', 'no_asistio');
create type public.tipo_archivo as enum ('foto', 'estudio', 'video', 'documento');

-- ---------- Sedes ----------------------------------------------------
create table public.sedes (
  id smallint generated always as identity primary key,
  nombre text not null unique,
  ciudad text not null,
  zona_horaria text not null,
  activa boolean not null default true
);
-- Tepic usa la hora del Pacífico; Puerto Vallarta (Jalisco), la del centro
insert into public.sedes (nombre, ciudad, zona_horaria) values
  ('Tepic', 'Tepic, Nayarit', 'America/Mazatlan'),
  ('Puerto Vallarta', 'Puerto Vallarta, Jalisco', 'America/Mexico_City');

-- ---------- Perfiles del personal -----------------------------------
-- Cada usuario de Supabase Auth tiene un perfil. El rol NUNCA se toma de lo
-- que el usuario envía al registrarse: lo asigna el médico.
create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null default '',
  email text,
  rol public.rol_usuario,
  activo boolean not null default false,
  sede_id smallint references public.sedes (id),
  cedula text,
  creado_en timestamptz not null default now()
);

create or replace function public.crear_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfiles (id, email, nombre)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'nombre', ''));
  return new;
end $$;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil();

-- Rol del usuario actual (null si no tiene perfil activo)
create or replace function public.mi_rol()
returns public.rol_usuario language sql stable security definer set search_path = public as $$
  select rol from public.perfiles where id = auth.uid() and activo
$$;

create or replace function public.es_personal()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.mi_rol() in ('medico', 'secretaria', 'enfermera'), false)
$$;

create or replace function public.es_clinico()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.mi_rol() in ('medico', 'enfermera'), false)
$$;

create or replace function public.es_medico()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.mi_rol() = 'medico', false)
$$;

-- ---------- Pacientes (datos generales) ------------------------------
create table public.pacientes (
  id uuid primary key default gen_random_uuid(),
  folio bigint generated always as identity unique,
  nombre text not null,
  apellido_paterno text not null,
  apellido_materno text,
  fecha_nacimiento date,
  sexo text check (sexo in ('F', 'M')),
  curp text,
  telefono text,
  email text,
  sede_id smallint references public.sedes (id),
  -- Trazabilidad de la migración desde ARMED
  armed_sede text,
  armed_expediente text,
  notas_administrativas text,
  archivado boolean not null default false,
  creado_en timestamptz not null default now(),
  creado_por uuid references public.perfiles (id) default auth.uid()
);
create index pacientes_busqueda on public.pacientes
  using gin (to_tsvector('simple', nombre || ' ' || apellido_paterno || ' ' || coalesce(apellido_materno, '')));
create unique index pacientes_armed on public.pacientes (armed_sede, armed_expediente)
  where armed_expediente is not null;

-- ---------- Catálogo de indicadores ----------------------------------
create table public.indicadores (
  codigo text primary key,
  nombre text not null,
  unidad text not null,
  categoria text not null,
  decimales smallint not null default 1,
  -- Meta por omisión: el valor está en meta si cumple meta_min <= v <= meta_max
  meta_min numeric,
  meta_max numeric,
  meta_texto text,
  orden smallint not null default 100
);

insert into public.indicadores (codigo, nombre, unidad, categoria, decimales, meta_min, meta_max, meta_texto, orden) values
  ('peso',            'Peso',                    'kg',     'somatometria', 1, null, null, null, 10),
  ('talla',           'Talla',                   'cm',     'somatometria', 0, null, null, null, 11),
  ('cintura',         'Cintura',                 'cm',     'somatometria', 0, null, null, null, 12),
  ('cadera',          'Cadera',                  'cm',     'somatometria', 0, null, null, null, 13),
  ('grasa_pct',       'Grasa corporal',          '%',      'somatometria', 1, null, null, null, 14),
  ('musculo_kg',      'Masa muscular',           'kg',     'somatometria', 1, null, null, null, 15),
  ('grasa_visceral',  'Grasa visceral',          'nivel',  'somatometria', 0, null, null, null, 16),
  ('ta_sistolica',    'TA sistólica',            'mmHg',   'signos',       0, null, 129.99, '< 130', 20),
  ('ta_diastolica',   'TA diastólica',           'mmHg',   'signos',       0, null, 79.99,  '< 80', 21),
  ('fc',              'Frecuencia cardiaca',     'lpm',    'signos',       0, null, null, null, 22),
  ('glucosa_capilar', 'Glucosa capilar',         'mg/dl',  'signos',       0, 70, 180, '70–180', 23),
  ('hba1c',           'HbA1c',                   '%',      'glucemia',     1, null, 6.99, '< 7.0', 30),
  ('glucosa_ayuno',   'Glucosa en ayuno',        'mg/dl',  'glucemia',     0, 70, 130, '70–130', 31),
  ('glucosa_pp',      'Glucosa posprandial',     'mg/dl',  'glucemia',     0, null, 179.99, '< 180', 32),
  ('insulina',        'Insulina en ayuno',       'µU/ml',  'glucemia',     1, null, null, null, 33),
  ('colesterol_total','Colesterol total',        'mg/dl',  'lipidos',      0, null, 199.99, '< 200', 40),
  ('ldl',             'LDL',                     'mg/dl',  'lipidos',      0, null, 99.99, '< 100', 41),
  ('hdl',             'HDL',                     'mg/dl',  'lipidos',      0, 40, null, '≥ 40', 42),
  ('trigliceridos',   'Triglicéridos',           'mg/dl',  'lipidos',      0, null, 149.99, '< 150', 43),
  ('creatinina',      'Creatinina',              'mg/dl',  'renal',        2, null, null, null, 50),
  ('uacr',            'Albúmina/creatinina',     'mg/g',   'renal',        0, null, 29.99, '< 30', 51),
  ('alt',             'ALT',                     'U/l',    'hepatico',     0, null, null, null, 60),
  ('ast',             'AST',                     'U/l',    'hepatico',     0, null, null, null, 61),
  ('plaquetas',       'Plaquetas',               '10³/µl', 'hepatico',     0, null, null, null, 62),
  ('tsh',             'TSH',                     'µUI/ml', 'tiroides',     2, 0.4, 4.0, '0.4–4.0', 70),
  ('t4_libre',        'T4 libre',                'ng/dl',  'tiroides',     2, null, null, null, 71);

-- ---------- Mediciones (todo dato que se grafica) --------------------
create table public.mediciones (
  id bigint generated always as identity primary key,
  paciente_id uuid not null references public.pacientes (id),
  indicador text not null references public.indicadores (codigo),
  valor numeric not null,
  medido_en timestamptz not null default now(),
  origen public.origen_medicion not null default 'consultorio',
  nota text,
  registrado_por uuid references public.perfiles (id) default auth.uid(),
  registrado_en timestamptz not null default now()
);
create index mediciones_paciente on public.mediciones (paciente_id, indicador, medido_en desc);

-- ---------- Metas por paciente (sobrescriben la meta por omisión) ----
create table public.metas_paciente (
  paciente_id uuid not null references public.pacientes (id),
  indicador text not null references public.indicadores (codigo),
  meta_min numeric,
  meta_max numeric,
  motivo text,
  definida_por uuid references public.perfiles (id) default auth.uid(),
  definida_en timestamptz not null default now(),
  primary key (paciente_id, indicador)
);

-- ---------- Notas clínicas -------------------------------------------
create table public.notas_clinicas (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes (id),
  tipo public.tipo_nota not null default 'evolucion',
  fecha timestamptz not null default now(),
  sede_id smallint references public.sedes (id),
  motivo text,
  subjetivo text,
  objetivo text,
  analisis text,
  plan text,
  diagnosticos text,
  medico_id uuid references public.perfiles (id) default auth.uid(),
  firmada boolean not null default false,
  firmada_en timestamptz,
  armed_origen text,
  creado_en timestamptz not null default now()
);
create index notas_paciente on public.notas_clinicas (paciente_id, fecha desc);

-- Una nota firmada no se puede modificar (NOM-004)
create or replace function public.proteger_nota_firmada()
returns trigger language plpgsql set search_path = public as $$
begin
  if old.firmada then
    raise exception 'La nota ya está firmada y no puede modificarse. Agregue una nota nueva.';
  end if;
  if new.firmada and new.firmada_en is null then
    new.firmada_en := now();
  end if;
  return new;
end $$;
create trigger nota_firmada_inmutable
  before update on public.notas_clinicas
  for each row execute function public.proteger_nota_firmada();

-- ---------- Tratamientos (marcan cambios en las gráficas) ------------
create table public.tratamientos (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes (id),
  medicamento text not null,
  dosis text,
  inicio date not null default current_date,
  fin date,
  nota text,
  registrado_por uuid references public.perfiles (id) default auth.uid(),
  registrado_en timestamptz not null default now()
);
create index tratamientos_paciente on public.tratamientos (paciente_id, inicio);

-- ---------- Agenda ---------------------------------------------------
create table public.citas (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes (id),
  sede_id smallint not null references public.sedes (id),
  inicio timestamptz not null,
  fin timestamptz not null,
  motivo text,
  estado public.estado_cita not null default 'programada',
  notas text,
  creado_por uuid references public.perfiles (id) default auth.uid(),
  creado_en timestamptz not null default now(),
  check (fin > inicio)
);
create index citas_fecha on public.citas (sede_id, inicio);

-- ---------- Archivos del expediente ----------------------------------
create table public.archivos (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.pacientes (id),
  tipo public.tipo_archivo not null,
  ruta text not null unique,          -- ruta dentro del bucket "expedientes"
  nombre text not null,
  tomado_en date,
  descripcion text,
  subido_por uuid references public.perfiles (id) default auth.uid(),
  subido_en timestamptz not null default now()
);

-- ---------- Bitácora (quién, qué, cuándo) ----------------------------
create table public.bitacora (
  id bigint generated always as identity primary key,
  tabla text not null,
  registro text,
  accion text not null,
  usuario uuid default auth.uid(),
  fecha timestamptz not null default now(),
  antes jsonb,
  despues jsonb
);
create index bitacora_registro on public.bitacora (tabla, registro);

create or replace function public.registrar_bitacora()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.bitacora (tabla, registro, accion, antes, despues)
  values (
    tg_table_name,
    coalesce((case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'id',
             (case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'paciente_id'),
    tg_op,
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['pacientes','mediciones','metas_paciente','notas_clinicas','tratamientos','citas','archivos','perfiles']
  loop
    execute format('create trigger bitacora_%1$s after insert or update or delete on public.%1$I
                    for each row execute function public.registrar_bitacora()', t);
  end loop;
end $$;

-- =====================================================================
-- Seguridad por rol (Row Level Security)
-- Nada se borra: no hay políticas DELETE en tablas clínicas.
-- =====================================================================
alter table public.sedes enable row level security;
alter table public.perfiles enable row level security;
alter table public.pacientes enable row level security;
alter table public.indicadores enable row level security;
alter table public.mediciones enable row level security;
alter table public.metas_paciente enable row level security;
alter table public.notas_clinicas enable row level security;
alter table public.tratamientos enable row level security;
alter table public.citas enable row level security;
alter table public.archivos enable row level security;
alter table public.bitacora enable row level security;

-- Catálogos: cualquier miembro del personal los lee
create policy sedes_leer on public.sedes for select to authenticated using (public.es_personal());
create policy indicadores_leer on public.indicadores for select to authenticated using (public.es_personal());

-- Perfiles: cada quien ve el suyo; el médico ve y administra a todos
create policy perfiles_leer on public.perfiles for select to authenticated
  using (id = auth.uid() or public.es_personal());
create policy perfiles_editar_medico on public.perfiles for update to authenticated
  using (public.es_medico()) with check (public.es_medico());

-- Pacientes: todo el personal los ve; médico y secretaria los dan de alta y editan
create policy pacientes_leer on public.pacientes for select to authenticated using (public.es_personal());
create policy pacientes_crear on public.pacientes for insert to authenticated
  with check (public.mi_rol() in ('medico', 'secretaria'));
create policy pacientes_editar on public.pacientes for update to authenticated
  using (public.mi_rol() in ('medico', 'secretaria')) with check (public.mi_rol() in ('medico', 'secretaria'));

-- Mediciones: médico y enfermera
create policy mediciones_leer on public.mediciones for select to authenticated using (public.es_clinico());
create policy mediciones_crear on public.mediciones for insert to authenticated with check (public.es_clinico());
create policy mediciones_corregir on public.mediciones for update to authenticated
  using (public.es_medico()) with check (public.es_medico());

-- Metas: las ve el equipo clínico; solo el médico las define
create policy metas_leer on public.metas_paciente for select to authenticated using (public.es_clinico());
create policy metas_crear on public.metas_paciente for insert to authenticated with check (public.es_medico());
create policy metas_editar on public.metas_paciente for update to authenticated
  using (public.es_medico()) with check (public.es_medico());

-- Notas clínicas: solo el médico
create policy notas_leer on public.notas_clinicas for select to authenticated using (public.es_medico());
create policy notas_crear on public.notas_clinicas for insert to authenticated with check (public.es_medico());
create policy notas_editar on public.notas_clinicas for update to authenticated
  using (public.es_medico()) with check (public.es_medico());

-- Tratamientos: los ve el equipo clínico; los registra el médico
create policy trat_leer on public.tratamientos for select to authenticated using (public.es_clinico());
create policy trat_crear on public.tratamientos for insert to authenticated with check (public.es_medico());
create policy trat_editar on public.tratamientos for update to authenticated
  using (public.es_medico()) with check (public.es_medico());

-- Citas: todo el personal las ve; médico y secretaria las administran
create policy citas_leer on public.citas for select to authenticated using (public.es_personal());
create policy citas_crear on public.citas for insert to authenticated
  with check (public.mi_rol() in ('medico', 'secretaria'));
create policy citas_editar on public.citas for update to authenticated
  using (public.es_personal()) with check (public.es_personal());

-- Archivos: el equipo clínico los ve; la secretaria solo puede subir estudios
create policy archivos_leer on public.archivos for select to authenticated using (public.es_clinico());
create policy archivos_crear on public.archivos for insert to authenticated
  with check (public.es_clinico() or (public.mi_rol() = 'secretaria' and tipo = 'estudio'));

-- Bitácora: solo el médico la consulta; se escribe por trigger
create policy bitacora_leer on public.bitacora for select to authenticated using (public.es_medico());

-- =====================================================================
-- Almacenamiento de archivos (bucket privado)
-- =====================================================================
insert into storage.buckets (id, name, public) values ('expedientes', 'expedientes', false)
  on conflict (id) do nothing;

create policy expedientes_leer on storage.objects for select to authenticated
  using (bucket_id = 'expedientes' and public.es_clinico());
create policy expedientes_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'expedientes' and public.es_personal());
