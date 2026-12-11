import type { Metadata } from 'next'
import { iniciarSesion } from './actions'

export const metadata: Metadata = { title: 'Iniciar sesión' }

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams
  return (
    <main className="login">
      <form className="tarjeta" action={iniciarSesion}>
        <img src="/logo.png" alt="MetaSync EMR" width={240} height={48} />
        <div>
          <h1>Iniciar sesión</h1>
          <p className="ayuda" style={{ marginTop: 4 }}>
            Acceso exclusivo para el personal del consultorio.
          </p>
        </div>
        {error && <div className="aviso error">Correo o contraseña incorrectos. Inténtalo de nuevo.</div>}
        <label>
          Correo
          <input name="email" type="email" autoComplete="email" required placeholder="nombre@consultorio.mx" />
        </label>
        <label>
          Contraseña
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        <button className="boton" type="submit">
          Entrar
        </button>
      </form>
    </main>
  )
}
