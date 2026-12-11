import Link from 'next/link'
import { NOMBRE_ROL, obtenerPerfil } from '@/lib/auth'
import { formatoFecha, formatoHora, hoyLocal, rangoDia } from '@/lib/fechas'
import { ESTADO_CITA, nombreCompleto, type PacienteBasico } from '@/lib/pacientes'
import { createClient } from '@/lib/supabase/server'

export default async function Inicio({ searchParams }: { searchParams: Promise<{ aviso?: string }> }) {
  const perfil = await obtenerPerfil()
  const { aviso } = await searchParams
  const supabase = await createClient()
  const zona = perfil.zona_horaria
  const { inicio, fin } = rangoDia(hoyLocal(zona), zona)

  let consulta = supabase
    .from('citas')
    .select('id, inicio, motivo, estado, sedes(nombre), pacientes(id, folio, nombre, apellido_paterno, apellido_materno)')
    .gte('inicio', inicio)
    .lt('inicio', fin)
    .order('inicio')
  if (perfil.sede_id) consulta = consulta.eq('sede_id', perfil.sede_id)
  const { data: citas } = await consulta

  return (
    <>
      <div className="encabezado">
        <div>
          <h1>Hola, {perfil.nombre.split(' ')[0]}</h1>
          <p className="sub">
            {NOMBRE_ROL[perfil.rol!]} · {formatoFecha(new Date(), zona, { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
        </div>
        <form action="/pacientes" className="acciones" role="search">
          <input name="q" placeholder="Buscar paciente por nombre o folio" aria-label="Buscar paciente" style={{ minWidth: 260 }} />
          <button className="boton" type="submit">
            Buscar
          </button>
        </form>
      </div>

      {aviso === 'sin-permiso' && <div className="aviso error">No tienes permiso para abrir esa sección.</div>}

      <section className="tarjeta">
        <div className="grafica-titulo">
          <h2>Citas de hoy</h2>
          <Link href="/agenda">Ver agenda</Link>
        </div>
        {!citas?.length ? (
          <p className="vacio">No hay citas para hoy.</p>
        ) : (
          <div className="tabla-caja">
            <table>
              <thead>
                <tr>
                  <th>Hora</th>
                  <th>Paciente</th>
                  <th>Motivo</th>
                  <th>Sede</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {citas.map((c) => {
                  const p = c.pacientes as unknown as PacienteBasico
                  const sede = c.sedes as unknown as { nombre: string }
                  const est = ESTADO_CITA[c.estado]
                  return (
                    <tr key={c.id}>
                      <td>{formatoHora(c.inicio, zona)}</td>
                      <td>
                        <Link href={`/pacientes/${p.id}`}>{nombreCompleto(p)}</Link>
                      </td>
                      <td>{c.motivo}</td>
                      <td>{sede?.nombre}</td>
                      <td>
                        <span className={`etiqueta ${est.clase}`}>{est.texto}</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
