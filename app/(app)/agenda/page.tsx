import type { Metadata } from 'next'
import Link from 'next/link'
import { obtenerPerfil } from '@/lib/auth'
import { formatoFecha, formatoHora, hoyLocal, rangoDia } from '@/lib/fechas'
import { ESTADO_CITA, nombreCompleto, type PacienteBasico } from '@/lib/pacientes'
import { createClient } from '@/lib/supabase/server'
import { cambiarEstadoCita, crearCita } from './actions'

export const metadata: Metadata = { title: 'Agenda' }

export default async function Agenda({
  searchParams,
}: {
  searchParams: Promise<{ dia?: string; sede?: string; paciente?: string; ok?: string; error?: string }>
}) {
  const perfil = await obtenerPerfil()
  const sp = await searchParams
  const supabase = await createClient()
  const { data: sedes } = await supabase.from('sedes').select('id, nombre, zona_horaria').eq('activa', true).order('id')

  const sedeId = Number(sp.sede ?? perfil.sede_id ?? sedes?.[0]?.id ?? 1)
  const sede = sedes?.find((s) => s.id === sedeId) ?? sedes?.[0]
  const zona = sede?.zona_horaria ?? perfil.zona_horaria
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(sp.dia ?? '') ? sp.dia! : hoyLocal(zona)
  const { inicio, fin } = rangoDia(dia, zona)

  const { data: citas } = await supabase
    .from('citas')
    .select('id, inicio, fin, motivo, estado, notas, pacientes(id, folio, nombre, apellido_paterno, apellido_materno)')
    .eq('sede_id', sedeId)
    .gte('inicio', inicio)
    .lt('inicio', fin)
    .order('inicio')

  let folioPrevio = ''
  if (sp.paciente) {
    const { data } = await supabase.from('pacientes').select('folio').eq('id', sp.paciente).single()
    folioPrevio = data ? String(data.folio) : ''
  }

  const mover = (dias: number) => {
    const d = new Date(dia + 'T12:00:00Z')
    d.setUTCDate(d.getUTCDate() + dias)
    return `/agenda?dia=${d.toISOString().slice(0, 10)}&sede=${sedeId}`
  }
  const puedeAgendar = perfil.rol === 'medico' || perfil.rol === 'secretaria'

  return (
    <>
      <div className="encabezado">
        <div>
          <h1>Agenda</h1>
          <p className="sub">
            {sede?.nombre} · {formatoFecha(dia + 'T12:00:00Z', 'UTC', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
        <form className="acciones" action="/agenda">
          <select name="sede" defaultValue={sedeId} aria-label="Sede">
            {(sedes ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </select>
          <input type="date" name="dia" defaultValue={dia} aria-label="Día" />
          <button className="boton secundario" type="submit">
            Ver
          </button>
          <Link className="boton secundario" href={mover(-1)} aria-label="Día anterior">
            ‹
          </Link>
          <Link className="boton secundario" href={mover(1)} aria-label="Día siguiente">
            ›
          </Link>
        </form>
      </div>

      {sp.ok && <div className="aviso exito">Cita guardada.</div>}
      {sp.error && <div className="aviso error">{sp.error}</div>}

      <div className="pila">
        <div className="tarjeta tabla-caja">
          {!citas?.length ? (
            <p className="vacio">Sin citas este día.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Hora</th>
                  <th>Paciente</th>
                  <th>Motivo</th>
                  <th>Estado</th>
                  <th>Cambiar estado</th>
                </tr>
              </thead>
              <tbody>
                {citas.map((c) => {
                  const p = c.pacientes as unknown as PacienteBasico
                  const est = ESTADO_CITA[c.estado]
                  return (
                    <tr key={c.id}>
                      <td>
                        {formatoHora(c.inicio, zona)}–{formatoHora(c.fin, zona)}
                      </td>
                      <td>
                        <Link href={`/pacientes/${p.id}`}>{nombreCompleto(p)}</Link>
                        <div className="ayuda">Folio {p.folio}</div>
                      </td>
                      <td>{c.motivo}</td>
                      <td>
                        <span className={`etiqueta ${est.clase}`}>{est.texto}</span>
                      </td>
                      <td>
                        <form action={cambiarEstadoCita} className="acciones">
                          <input type="hidden" name="cita_id" value={c.id} />
                          <input type="hidden" name="volver" value={`/agenda?dia=${dia}&sede=${sedeId}`} />
                          <select name="estado" defaultValue={c.estado} aria-label="Estado de la cita" style={{ width: 'auto' }}>
                            {Object.entries(ESTADO_CITA).map(([k, v]) => (
                              <option key={k} value={k}>
                                {v.texto}
                              </option>
                            ))}
                          </select>
                          <button className="boton secundario chico" type="submit">
                            Guardar
                          </button>
                        </form>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        {puedeAgendar && (
          <form className="tarjeta" action={crearCita}>
            <h2 style={{ marginBottom: 12 }}>Nueva cita</h2>
            <input type="hidden" name="sede_id" value={sedeId} />
            <div className="campos" style={{ marginBottom: 14 }}>
              <label>
                Folio del paciente
                <input name="folio" required inputMode="numeric" pattern="\d+" defaultValue={folioPrevio} />
                <span className="ayuda">
                  Búscalo en <Link href="/pacientes">Pacientes</Link>
                </span>
              </label>
              <label>
                Fecha
                <input name="dia" type="date" required defaultValue={dia} />
              </label>
              <label>
                Hora
                <input name="hora" type="time" required step={900} defaultValue="09:00" />
              </label>
              <label>
                Duración
                <select name="minutos" defaultValue="30">
                  <option value="15">15 min</option>
                  <option value="30">30 min</option>
                  <option value="45">45 min</option>
                  <option value="60">60 min</option>
                </select>
              </label>
              <label>
                Motivo
                <select name="motivo" defaultValue="Seguimiento">
                  <option>Primera vez</option>
                  <option>Seguimiento</option>
                  <option>Revisión de laboratorios</option>
                  <option>Control de peso</option>
                </select>
              </label>
            </div>
            <p className="ayuda" style={{ marginBottom: 12 }}>
              Hora de {sede?.nombre} ({zona === 'America/Mexico_City' ? 'tiempo del centro' : 'tiempo del Pacífico'}).
            </p>
            <button className="boton" type="submit">
              Agendar
            </button>
          </form>
        )}
      </div>
    </>
  )
}
