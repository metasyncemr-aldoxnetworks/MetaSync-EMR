\set ON_ERROR_STOP 0
-- Correr después de pruebas.sql
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000005','admin@x.mx');
update public.perfiles set rol='administrador', activo=true where email='admin@x.mx';
grant select, insert, update on public.perfiles to authenticated;

set role authenticated;

\echo '--- admin ve notas, mediciones y bitácora (1, 2, >0)'
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000005';
select (select count(*) from public.notas_clinicas) notas, (select count(*) from public.mediciones) med, (select count(*) > 0 from public.bitacora) bitacora;
\echo '--- admin da de alta paciente (debe funcionar)'
insert into public.pacientes (nombre, apellido_paterno) values ('Beto','Admin');
\echo '--- admin intenta capturar medición (debe FALLAR)'
insert into public.mediciones (paciente_id, indicador, valor) values ('11111111-1111-1111-1111-111111111111','peso',80);
\echo '--- admin intenta crear nota clínica (debe FALLAR)'
insert into public.notas_clinicas (paciente_id, motivo) values ('11111111-1111-1111-1111-111111111111','x');
\echo '--- admin asigna rol a usuario nuevo (1 fila)'
update public.perfiles set rol='enfermera', activo=true where email='nuevo@x.mx' returning email, rol;

\echo '--- médico ya no puede cambiar roles (0 filas)'
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
update public.perfiles set rol='administrador' where email='secre@x.mx' returning email;

\echo '--- secretaria no puede hacerse administradora (0 filas)'
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
update public.perfiles set rol='administrador' where email='secre@x.mx' returning email;

reset role;
select email, rol from public.perfiles order by email;
