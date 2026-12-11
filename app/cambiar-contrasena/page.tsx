import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { cerrarSesion } from '../login/actions'
import { cambiarMiContrasena } from './actions'

export const metadata: Metadata = { title: 'Cambiar contraseña' }

export default async function CambiarContrasena({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: perfil } = await supabase.from('perfiles').select('nombre, debe_cambiar_contrasena').eq('id', user.id).single()

  return (
    <main className="login">
      <form className="tarjeta" action={cambiarMiContrasena}>
        <img src="/logo.png" alt="MetaSync EMR" width={240} height={48} />
        <div>
          <h1>{perfil?.debe_cambiar_contrasena ? 'Crea tu contraseña' : 'Cambiar contraseña'}</h1>
          <p className="ayuda" style={{ marginTop: 4 }}>
            {perfil?.debe_cambiar_contrasena
              ? `Hola${perfil.nombre ? `, ${perfil.nombre.split(' ')[0]}` : ''}. Por seguridad, reemplaza la contraseña que te dio el administrador por una que solo tú conozcas.`
              : 'Elige una contraseña nueva.'}
          </p>
        </div>
        {error && <div className="aviso error">{error}</div>}
        <label>
          Contraseña nueva
          <input name="contrasena" type="password" autoComplete="new-password" required minLength={10} />
          <span className="ayuda">Al menos 10 caracteres, con letras y números.</span>
        </label>
        <label>
          Repite la contraseña
          <input name="confirmacion" type="password" autoComplete="new-password" required minLength={10} />
        </label>
        <button className="boton" type="submit">
          Guardar contraseña
        </button>
      </form>
      <form action={cerrarSesion} style={{ position: 'absolute', top: 16, right: 16 }}>
        <button className="boton secundario chico" type="submit">
          Cerrar sesión
        </button>
      </form>
    </main>
  )
}
