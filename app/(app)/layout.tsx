import Link from 'next/link'
import Menu from '@/components/Menu'
import { NOMBRE_ROL, obtenerPerfil } from '@/lib/auth'
import { cerrarSesion } from '../login/actions'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const perfil = await obtenerPerfil()

  const items = [
    { href: '/', texto: 'Inicio' },
    { href: '/agenda', texto: 'Agenda' },
    { href: '/pacientes', texto: 'Pacientes' },
  ]
  if (perfil.rol === 'administrador') items.push({ href: '/usuarios', texto: 'Personal' })

  return (
    <div className="marco">
      <aside className="lateral">
        <Link href="/" aria-label="Inicio">
          <img className="logo" src="/logo.png" alt="MetaSync EMR" width={200} height={40} />
        </Link>
        <Menu items={items} />
        <div className="usuario">
          <div>
            <strong style={{ color: 'var(--texto)' }}>{perfil.nombre}</strong>
            <div>{perfil.rol ? NOMBRE_ROL[perfil.rol] : ''}</div>
          </div>
          <form action={cerrarSesion}>
            <button className="boton secundario chico" type="submit">
              Cerrar sesión
            </button>
          </form>
        </div>
      </aside>
      <main className="contenido">{children}</main>
    </div>
  )
}
