-- MetaSync EMR · Rol Administrador (parte 1)
-- Se aplica sola: un valor nuevo de enum no puede usarse en la misma transacción.
alter type public.rol_usuario add value if not exists 'administrador';
