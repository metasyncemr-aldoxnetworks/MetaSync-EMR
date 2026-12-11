import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { exigirRol, NOMBRE_ROL, type Rol } from '@/lib/auth'
import { sugerirContrasena } from '@/lib/cuentas'
import { createClient } from '@/lib/supabase/server'
import { actualizarPerfil, crearCuenta, restablecerContrasena } from './actions'

export const metadata: Metadata = { title: 'Personal' }

const ROLES: Rol[] = ['medico', 'secretaria', 'enfermera', 'administrador']

const MENSAJES: Record<string, string> = {
  creada: 'Cuenta creada.',
  restablecida: 'Contraseña restablecida.',
  guardado: 'Cambios guardados.',
}

export default async function Usuarios({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const yo = await exigirRol('administrador')
  const { ok, error } = await searchParams
  const supabase = await createClient()
  const [{ data: perfiles }, { data: sedes }] = await Promise.all([
    supabase.from('perfiles').select('id, nombre, email, rol, activo, sede_id, cedula, debe_cambiar_contrasena').order('creado_en'),
    supabase.from('sedes').select('id, nombre').order('id'),
  ])

  let credencial: { email: string; contrasena: string } | null = null
  try {
    const c = (await cookies()).get('credencial_nueva')?.value
    if (c && ok) credencial = JSON.parse(c)
  } catch {
    credencial = null
  }

  return (
    <>
      <div className="encabezado">
        <div>
          <h1>Personal</h1>
          <p className="sub">Da de alta al doctor y a su equipo, asigna su rol y su sede.</p>
        </div>
      </div>

      {ok && <div className="aviso exito">{MENSAJES[ok] ?? 'Listo.'}</div>}
      {error && <div className="aviso error">{error}</div>}

      {credencial && (
        <div className="tarjeta" style={{ borderColor: 'var(--ambar)', background: 'var(--ambar-suave)', marginBottom: 16 }}>
          <h2 style={{ marginBottom: 8 }}>Entrega estos datos a la persona</h2>
          <div className="campos">
            <div>
              <p className="ayuda">Correo</p>
              <p style={{ fontWeight: 600 }}>{credencial.email}</p>
            </div>
            <div>
              <p className="ayuda">Contraseña inicial</p>
              <p style={{ fontWeight: 600, fontFamily: 'ui-monospace, monospace', fontSize: 18, letterSpacing: '0.05em' }}>{credencial.contrasena}</p>
            </div>
          </div>
          <p className="ayuda" style={{ marginTop: 8 }}>
            Se muestra solo un minuto. Al entrar por primera vez, el sistema le pedirá cambiarla.
          </p>
        </div>
      )}

      <div className="pila">
        <form className="tarjeta" action={crearCuenta}>
          <h2 style={{ marginBottom: 12 }}>Dar de alta</h2>
          <div className="campos" style={{ marginBottom: 14 }}>
            <label>
              Nombre completo
              <input name="nombre" required placeholder="Dr. Jorge Fausto Bustamante Martínez" />
            </label>
            <label>
              Correo
              <input name="email" type="email" required placeholder="nombre@correo.com" />
            </label>
            <label>
              Rol
              <select name="rol" required defaultValue="">
                <option value="" disabled>
                  Selecciona
                </option>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {NOMBRE_ROL[r]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Sede
              <select name="sede_id" defaultValue="">
                <option value="">Todas</option>
                {(sedes ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Cédula profesional
              <input name="cedula" placeholder="Solo médicos y enfermeras" />
            </label>
            <label>
              Contraseña inicial
              <input name="contrasena" required minLength={10} defaultValue={sugerirContrasena()} autoComplete="off" spellCheck={false} />
              <span className="ayuda">Sugerida al azar; puedes cambiarla.</span>
            </label>
          </div>
          <button className="boton" type="submit">
            Dar de alta
          </button>
        </form>

        <div className="tarjeta tabla-caja">
          <h2 style={{ marginBottom: 12 }}>Cuentas</h2>
          <table>
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Rol</th>
                <th>Sede</th>
                <th>Cédula</th>
                <th>Activo</th>
                <th></th>
                <th>Contraseña</th>
              </tr>
            </thead>
            <tbody>
              {(perfiles ?? []).map((p) => {
                const formId = `perfil-${p.id}`
                const esYo = p.id === yo.id
                return (
                  <tr key={p.id}>
                    <td style={{ minWidth: 180 }}>
                      <form id={formId} action={actualizarPerfil}>
                        <input type="hidden" name="id" value={p.id} />
                      </form>
                      <input form={formId} name="nombre" defaultValue={p.nombre ?? ''} aria-label="Nombre" />
                      {p.debe_cambiar_contrasena && <span className="etiqueta alerta" style={{ marginTop: 6 }}>No ha entrado aún</span>}
                    </td>
                    <td>{p.email}</td>
                    <td>
                      <select form={formId} name="rol" defaultValue={p.rol ?? ''} aria-label="Rol" disabled={esYo} style={{ minWidth: 140 }}>
                        <option value="">Sin rol</option>
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {NOMBRE_ROL[r]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select form={formId} name="sede_id" defaultValue={p.sede_id ?? ''} aria-label="Sede" style={{ minWidth: 130 }}>
                        <option value="">Todas</option>
                        {(sedes ?? []).map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.nombre}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input form={formId} name="cedula" defaultValue={p.cedula ?? ''} aria-label="Cédula profesional" style={{ minWidth: 110 }} />
                    </td>
                    <td>
                      <input
                        form={formId}
                        type="checkbox"
                        name="activo"
                        defaultChecked={p.activo}
                        disabled={esYo}
                        aria-label="Activo"
                        style={{ width: 20, minHeight: 20 }}
                      />
                    </td>
                    <td>
                      <button form={formId} className="boton secundario chico" type="submit">
                        Guardar
                      </button>
                    </td>
                    <td>
                      {!esYo && (
                        <form action={restablecerContrasena} className="acciones" style={{ flexWrap: 'nowrap' }}>
                          <input type="hidden" name="id" value={p.id} />
                          <input type="hidden" name="email" value={p.email ?? ''} />
                          <input
                            name="contrasena"
                            defaultValue={sugerirContrasena()}
                            minLength={10}
                            autoComplete="off"
                            spellCheck={false}
                            aria-label={`Nueva contraseña inicial para ${p.nombre || p.email}`}
                            style={{ width: 150 }}
                          />
                          <button className="boton secundario chico" type="submit">
                            Restablecer
                          </button>
                        </form>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="ayuda" style={{ marginTop: 12 }}>
            Las cuentas nunca se borran: para quitar el acceso a alguien, desmarca «Activo». Así su historial queda en la bitácora.
          </p>
        </div>
      </div>
    </>
  )
}
