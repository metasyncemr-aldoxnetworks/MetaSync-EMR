-- MetaSync EMR · Funciones internas fuera de la API pública
-- Las funciones de rol se mueven a un esquema que Supabase no publica.
-- Las políticas siguen funcionando porque apuntan a la función, no a su nombre.

create schema if not exists privado;
grant usage on schema privado to authenticated;

alter function public.mi_rol() set schema privado;
alter function public.es_personal() set schema privado;
alter function public.es_clinico() set schema privado;
alter function public.es_medico() set schema privado;

create or replace function privado.es_personal()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(privado.mi_rol() in ('medico', 'secretaria', 'enfermera'), false)
$$;

create or replace function privado.es_clinico()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(privado.mi_rol() in ('medico', 'enfermera'), false)
$$;

create or replace function privado.es_medico()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(privado.mi_rol() = 'medico', false)
$$;

revoke execute on all functions in schema privado from public, anon;
grant execute on all functions in schema privado to authenticated;

-- Funciones de disparadores: nadie las llama directamente
revoke execute on function public.crear_perfil() from public, anon, authenticated;
revoke execute on function public.registrar_bitacora() from public, anon, authenticated;
revoke execute on function public.proteger_nota_firmada() from public, anon, authenticated;
