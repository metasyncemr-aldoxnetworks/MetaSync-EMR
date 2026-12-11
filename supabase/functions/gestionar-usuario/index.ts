// MetaSync EMR · Gestión de cuentas del personal
// Corre dentro de Supabase con la llave de servicio, que nunca sale del servidor.
// Acciones:
//   crear                  (solo administrador) alta de una persona con contraseña inicial
//   restablecer            (solo administrador) asigna una nueva contraseña inicial
//   cambiar_mi_contrasena  (cualquier usuario activo) cambia su propia contraseña
import { createClient } from 'jsr:@supabase/supabase-js@2'

const ROLES = ['administrador', 'medico', 'secretaria', 'enfermera']
const MIN_CONTRASENA = 10

const respuesta = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } })

const contrasenaValida = (p: unknown): p is string =>
  typeof p === 'string' && p.length >= MIN_CONTRASENA && /[A-Za-z]/.test(p) && /\d/.test(p)

Deno.serve(async (req) => {
  if (req.method !== 'POST') return respuesta({ error: 'Método no permitido' }, 405)

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // Quién llama
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: quien } = await sb.auth.getUser(token)
  if (!quien?.user) return respuesta({ error: 'Sesión no válida' }, 401)
  const { data: yo } = await sb.from('perfiles').select('rol, activo').eq('id', quien.user.id).single()
  if (!yo?.activo) return respuesta({ error: 'Cuenta inactiva' }, 403)

  let datos: Record<string, unknown>
  try {
    datos = await req.json()
  } catch {
    return respuesta({ error: 'Solicitud no válida' }, 400)
  }

  const bitacora = (accion: string, registro: string, detalle: Record<string, unknown>) =>
    sb.from('bitacora').insert({ tabla: 'cuentas', registro, accion, usuario: quien.user.id, despues: detalle })

  // ---------- Cambiar mi propia contraseña ----------
  if (datos.accion === 'cambiar_mi_contrasena') {
    if (!contrasenaValida(datos.contrasena)) {
      return respuesta({ error: `La contraseña debe tener al menos ${MIN_CONTRASENA} caracteres, con letras y números.` }, 400)
    }
    const { error } = await sb.auth.admin.updateUserById(quien.user.id, { password: datos.contrasena })
    if (error) return respuesta({ error: error.message }, 400)
    await sb.from('perfiles').update({ debe_cambiar_contrasena: false }).eq('id', quien.user.id)
    await bitacora('CAMBIO_CONTRASENA', quien.user.id, {})
    return respuesta({ ok: true })
  }

  // ---------- Lo demás: solo administrador ----------
  if (yo.rol !== 'administrador') return respuesta({ error: 'Solo el administrador puede hacer esto' }, 403)

  if (datos.accion === 'crear') {
    const email = String(datos.email ?? '').trim().toLowerCase()
    const nombre = String(datos.nombre ?? '').trim()
    const rol = String(datos.rol ?? '')
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return respuesta({ error: 'Correo no válido.' }, 400)
    if (!nombre) return respuesta({ error: 'Escribe el nombre.' }, 400)
    if (!ROLES.includes(rol)) return respuesta({ error: 'Rol no válido.' }, 400)
    if (!contrasenaValida(datos.contrasena)) {
      return respuesta({ error: `La contraseña inicial debe tener al menos ${MIN_CONTRASENA} caracteres, con letras y números.` }, 400)
    }

    const { data: creado, error } = await sb.auth.admin.createUser({
      email,
      password: datos.contrasena as string,
      email_confirm: true,
      user_metadata: { nombre },
    })
    if (error) {
      const msg = /already|registered|exists/i.test(error.message) ? 'Ya existe una cuenta con ese correo.' : error.message
      return respuesta({ error: msg }, 400)
    }

    const { error: errPerfil } = await sb
      .from('perfiles')
      .update({
        nombre,
        rol,
        activo: true,
        sede_id: datos.sede_id ? Number(datos.sede_id) : null,
        cedula: datos.cedula ? String(datos.cedula).trim() : null,
        debe_cambiar_contrasena: true,
      })
      .eq('id', creado.user.id)
    if (errPerfil) return respuesta({ error: errPerfil.message }, 400)

    await bitacora('ALTA_CUENTA', creado.user.id, { email, nombre, rol })
    return respuesta({ ok: true, id: creado.user.id })
  }

  if (datos.accion === 'restablecer') {
    const id = String(datos.id ?? '')
    if (!contrasenaValida(datos.contrasena)) {
      return respuesta({ error: `La contraseña inicial debe tener al menos ${MIN_CONTRASENA} caracteres, con letras y números.` }, 400)
    }
    const { error } = await sb.auth.admin.updateUserById(id, { password: datos.contrasena as string })
    if (error) return respuesta({ error: error.message }, 400)
    await sb.from('perfiles').update({ debe_cambiar_contrasena: true }).eq('id', id)
    await bitacora('RESTABLECER_CONTRASENA', id, {})
    return respuesta({ ok: true })
  }

  return respuesta({ error: 'Acción desconocida' }, 400)
})
