\set ON_ERROR_STOP 0
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage on all sequences in schema public to authenticated;
grant select, insert on storage.objects to authenticated;

insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-000000000001','medico@x.mx'),
 ('00000000-0000-0000-0000-000000000002','secre@x.mx'),
 ('00000000-0000-0000-0000-000000000003','enfer@x.mx'),
 ('00000000-0000-0000-0000-000000000004','nuevo@x.mx');
update public.perfiles set rol='medico', activo=true where email='medico@x.mx';
update public.perfiles set rol='secretaria', activo=true where email='secre@x.mx';
update public.perfiles set rol='enfermera', activo=true where email='enfer@x.mx';

set role authenticated;

\echo '--- secretaria crea paciente (debe funcionar)'
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000002';
insert into public.pacientes (id, nombre, apellido_paterno, sexo, fecha_nacimiento, sede_id)
values ('11111111-1111-1111-1111-111111111111','Ana','Prueba','F','1970-05-01',1);
select count(*) as pacientes_vistos_secretaria from public.pacientes;
\echo '--- secretaria intenta capturar medición (debe FALLAR)'
insert into public.mediciones (paciente_id, indicador, valor) values ('11111111-1111-1111-1111-111111111111','peso',90);
\echo '--- secretaria no ve mediciones ni notas (0 y 0)'
select (select count(*) from public.mediciones) med, (select count(*) from public.notas_clinicas) notas;

\echo '--- enfermera captura preconsulta (debe funcionar)'
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000003';
insert into public.mediciones (paciente_id, indicador, valor) values
 ('11111111-1111-1111-1111-111111111111','peso',90.5),('11111111-1111-1111-1111-111111111111','talla',165);
\echo '--- enfermera intenta crear nota clínica (debe FALLAR)'
insert into public.notas_clinicas (paciente_id, motivo) values ('11111111-1111-1111-1111-111111111111','x');
\echo '--- enfermera intenta definir meta (debe FALLAR)'
insert into public.metas_paciente (paciente_id, indicador, meta_max) values ('11111111-1111-1111-1111-111111111111','hba1c',8);

\echo '--- médico crea y firma nota (debe funcionar)'
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000001';
insert into public.notas_clinicas (id, paciente_id, motivo) values ('22222222-2222-2222-2222-222222222222','11111111-1111-1111-1111-111111111111','Control');
update public.notas_clinicas set firmada = true where id='22222222-2222-2222-2222-222222222222';
\echo '--- médico intenta editar nota firmada (debe FALLAR)'
update public.notas_clinicas set plan='cambio' where id='22222222-2222-2222-2222-222222222222';
\echo '--- médico define meta (debe funcionar)'
insert into public.metas_paciente (paciente_id, indicador, meta_max, motivo) values ('11111111-1111-1111-1111-111111111111','hba1c',7.99,'Adulto mayor');
\echo '--- nadie puede borrar mediciones (0 filas borradas)'
delete from public.mediciones;
select count(*) as mediciones_quedan from public.mediciones;

\echo '--- usuario sin rol asignado no ve nada (0)'
set request.jwt.claim.sub = '00000000-0000-0000-0000-000000000004';
select count(*) as pacientes_sin_rol from public.pacientes;
\echo '--- usuario sin rol intenta hacerse médico (0 filas)'
update public.perfiles set rol='medico', activo=true where id='00000000-0000-0000-0000-000000000004';

reset role;
select rol, activo from public.perfiles where email='nuevo@x.mx';
\echo '--- bitácora'
select tabla, accion, count(*) from public.bitacora group by 1,2 order by 1,2;
