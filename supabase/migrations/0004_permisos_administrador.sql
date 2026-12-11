-- MetaSync EMR · Rol Administrador (parte 2)
-- El administrador ve todo el sistema y administra al personal.
-- No captura datos clínicos ni firma notas (NOM-004: las firma el médico tratante).

-- Obliga a cambiar la contraseña inicial que asignó el administrador
alter table public.perfiles add column if not exists debe_cambiar_contrasena boolean not null default false;

create or replace function privado.es_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(privado.mi_rol() = 'administrador', false)
$$;

create or replace function privado.es_personal()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(privado.mi_rol() in ('administrador', 'medico', 'secretaria', 'enfermera'), false)
$$;

revoke execute on all functions in schema privado from public, anon;
grant execute on all functions in schema privado to authenticated;

-- Lectura total para el administrador
create policy mediciones_leer_admin on public.mediciones for select to authenticated using (privado.es_admin());
create policy metas_leer_admin on public.metas_paciente for select to authenticated using (privado.es_admin());
create policy notas_leer_admin on public.notas_clinicas for select to authenticated using (privado.es_admin());
create policy trat_leer_admin on public.tratamientos for select to authenticated using (privado.es_admin());
create policy archivos_leer_admin on public.archivos for select to authenticated using (privado.es_admin());
create policy bitacora_leer_admin on public.bitacora for select to authenticated using (privado.es_admin());
create policy expedientes_leer_admin on storage.objects for select to authenticated
  using (bucket_id = 'expedientes' and privado.es_admin());

-- Tareas administrativas: pacientes y agenda
drop policy pacientes_crear on public.pacientes;
drop policy pacientes_editar on public.pacientes;
create policy pacientes_crear on public.pacientes for insert to authenticated
  with check (privado.mi_rol() in ('administrador', 'medico', 'secretaria'));
create policy pacientes_editar on public.pacientes for update to authenticated
  using (privado.mi_rol() in ('administrador', 'medico', 'secretaria'))
  with check (privado.mi_rol() in ('administrador', 'medico', 'secretaria'));

drop policy citas_crear on public.citas;
create policy citas_crear on public.citas for insert to authenticated
  with check (privado.mi_rol() in ('administrador', 'medico', 'secretaria'));

-- El personal lo administra solo el administrador
drop policy perfiles_editar_medico on public.perfiles;
create policy perfiles_editar_admin on public.perfiles for update to authenticated
  using (privado.es_admin()) with check (privado.es_admin());
