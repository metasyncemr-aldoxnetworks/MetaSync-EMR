import type { Metadata } from 'next'
import { exigirRol, NOMBRE_ROL, type Rol } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { actualizarPerfil } from './actions'

export const metadata: Metadata = { title: 'Personal' }

export default async function Usuarios({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const yo = await exigirRol('medico')
  const { ok, error } = await searchParams
  const supabase = await createClient()
  const [{ data: perfiles }, { data: sedes }] = await Promise.all([
    supabase.from('perfiles').select('id, nombre, email, rol, activo, sede_id, cedula').order('creado_en'),
    supabase.from('sedes').select('id, nombre').order('id'),
  ])

  return (
    <>
      <div className="encabezado">
        <div>
          <h1>Personal</h1>
          <p className="sub">Asigna el rol y la sede de cada persona. Solo quien tenga un rol activo puede entrar.</p>
        </div>
      </div>

      {ok && <div className="aviso exito">Cambios guardados.</div>}
      {error && <div className="aviso error">{error}</div>}

      <div className="aviso info">
        Para agregar a alguien: en Supabase, abre Authentication › Users › Invite user y escribe su correo. Cuando acepte la
        invitación aparecerá aquí como pendiente.
      </div>

      <div className="tarjeta tabla-caja">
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
            </tr>
          </thead>
          <tbody>
            {(perfiles ?? []).map((p) => {
              const formId = `perfil-${p.id}`
              const esYo = p.id === yo.id
              return (
                <tr key={p.id}>
                  <td>
                    <form id={formId} action={actualizarPerfil}>
                      <input type="hidden" name="id" value={p.id} />
                    </form>
                    <input form={formId} name="nombre" defaultValue={p.nombre ?? ''} aria-label="Nombre" />
                  </td>
                  <td>{p.email}</td>
                  <td>
                    <select form={formId} name="rol" defaultValue={p.rol ?? ''} aria-label="Rol" disabled={esYo}>
                      <option value="">Sin rol</option>
                      {(['medico', 'secretaria', 'enfermera'] as Rol[]).map((r) => (
                        <option key={r} value={r}>
                          {NOMBRE_ROL[r]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <select form={formId} name="sede_id" defaultValue={p.sede_id ?? ''} aria-label="Sede">
                      <option value="">Todas</option>
                      {(sedes ?? []).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nombre}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <input form={formId} name="cedula" defaultValue={p.cedula ?? ''} aria-label="Cédula profesional" />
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
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
