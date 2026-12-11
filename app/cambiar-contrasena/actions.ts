'use server'

import { redirect } from 'next/navigation'
import { gestionarCuenta } from '@/lib/cuentas'

export async function cambiarMiContrasena(f: FormData) {
  const contrasena = String(f.get('contrasena') ?? '')
  const confirmacion = String(f.get('confirmacion') ?? '')
  const err = (m: string) => redirect(`/cambiar-contrasena?error=${encodeURIComponent(m)}`)

  if (contrasena !== confirmacion) err('Las contraseñas no coinciden.')
  if (contrasena.length < 10 || !/[A-Za-z]/.test(contrasena) || !/\d/.test(contrasena)) {
    err('La contraseña debe tener al menos 10 caracteres, con letras y números.')
  }

  const r = await gestionarCuenta({ accion: 'cambiar_mi_contrasena', contrasena })
  if (r.error) err(r.error)
  redirect('/')
}
