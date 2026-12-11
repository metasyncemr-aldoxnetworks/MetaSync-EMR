import { createClient } from './supabase/server'

type Respuesta = { ok?: boolean; id?: string; error?: string }

// Llama a la función segura de Supabase que administra las cuentas.
// Viaja con la sesión del usuario; la función verifica su rol del lado del servidor.
export async function gestionarCuenta(datos: Record<string, unknown>): Promise<Respuesta> {
  const supabase = await createClient()
  const {
    data: { session },
  } = await supabase.auth.getSession()
  if (!session) return { error: 'Tu sesión expiró. Vuelve a iniciar sesión.' }

  try {
    const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/gestionar-usuario`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
        apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      },
      body: JSON.stringify(datos),
      cache: 'no-store',
    })
    const cuerpo = (await r.json().catch(() => ({}))) as Respuesta
    if (!r.ok) return { error: cuerpo.error ?? `Error ${r.status}` }
    return cuerpo
  } catch {
    return { error: 'No se pudo conectar con el servidor. Inténtalo de nuevo.' }
  }
}

// Sugerencia de contraseña inicial: 12 caracteres, letras y números, sin caracteres confusos.
export function sugerirContrasena() {
  const letras = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ'
  const numeros = '23456789'
  const todos = letras + numeros
  const azar = (s: string) => s[crypto.getRandomValues(new Uint32Array(1))[0] % s.length]
  const base = Array.from({ length: 10 }, () => azar(todos)).join('')
  return azar(letras) + base + azar(numeros)
}
