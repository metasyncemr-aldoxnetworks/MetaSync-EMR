'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { exigirRol } from '@/lib/auth'
import { gestionarCuenta } from '@/lib/cuentas'
import { createClient } from '@/lib/supabase/server'

const err = (m: string) => redirect('/usuarios?error=' + encodeURIComponent(m))

// Muestra la contraseña inicial una sola vez, para que el administrador la entregue.
async function recordarContrasena(email: string, contrasena: string) {
  const c = await cookies()
  c.set('credencial_nueva', JSON.stringify({ email, contrasena }), {
    httpOnly: true,
    secure: true,
    sameSite: 'strict',
    path: '/usuarios',
    maxAge: 60,
  })
}

export async function crearCuenta(f: FormData) {
  await exigirRol('administrador')
  const email = String(f.get('email') ?? '').trim().toLowerCase()
  const contrasena = String(f.get('contrasena') ?? '')
  const r = await gestionarCuenta({
    accion: 'crear',
    email,
    nombre: String(f.get('nombre') ?? '').trim(),
    rol: String(f.get('rol') ?? ''),
    sede_id: f.get('sede_id') ? Number(f.get('sede_id')) : null,
    cedula: String(f.get('cedula') ?? '').trim() || null,
    contrasena,
  })
  if (r.error) err(r.error)
  await recordarContrasena(email, contrasena)
  revalidatePath('/usuarios')
  redirect('/usuarios?ok=creada')
}

export async function restablecerContrasena(f: FormData) {
  await exigirRol('administrador')
  const contrasena = String(f.get('contrasena') ?? '')
  const r = await gestionarCuenta({ accion: 'restablecer', id: String(f.get('id')), contrasena })
  if (r.error) err(r.error)
  await recordarContrasena(String(f.get('email') ?? ''), contrasena)
  redirect('/usuarios?ok=restablecida')
}

export async function actualizarPerfil(f: FormData) {
  const yo = await exigirRol('administrador')
  const id = String(f.get('id'))
  const supabase = await createClient()

  const cambios: Record<string, unknown> = {
    nombre: String(f.get('nombre') ?? '').trim(),
    cedula: String(f.get('cedula') ?? '').trim() || null,
    sede_id: f.get('sede_id') ? Number(f.get('sede_id')) : null,
  }
  // El administrador no puede quitarse su propio rol ni desactivarse (evita quedar fuera del sistema).
  if (id !== yo.id) {
    cambios.rol = f.get('rol') || null
    cambios.activo = f.get('activo') === 'on' && !!f.get('rol')
  }

  const { error } = await supabase.from('perfiles').update(cambios).eq('id', id)
  if (error) err('No se pudo guardar: ' + error.message)
  revalidatePath('/usuarios')
  redirect('/usuarios?ok=guardado')
}
