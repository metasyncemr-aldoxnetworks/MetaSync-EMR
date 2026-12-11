import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import Tablero from '@/components/Tablero'
import { esAdministrativo, esClinico, obtenerPerfil, veClinico } from '@/lib/auth'
import { redondear, type Indicador, type Medicion, type Meta, type Tratamiento } from '@/lib/clinica'
import { edadEn, formatoFecha, formatoHora, hoyLocal } from '@/lib/fechas'
import { iniciales, nombreCompleto } from '@/lib/pacientes'
import { createClient } from '@/lib/supabase/server'
import { agregarTratamiento, firmarNota, terminarTratamiento } from '../actions'

export const metadata: Metadata = { title: 'Expediente' }

const MENSAJES: Record<string, string> = {
  creado: 'Paciente registrado.',
  guardado: 'Datos guardados.',
  firmada: 'Nota firmada. Ya no puede modificarse.',
  borrador: 'Nota guardada como borrador.',
  tratamiento: 'Tratamiento actualizado.',
}

export default async function Expediente({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ tab?: string; ok?: string; error?: string }>
}) {
  const { id } = await params
  const sp = await searchParams
  const perfil = await obtenerPerfil()
  const supabase = await createClient()
  const zona = perfil.zona_horaria
  const clinico = esClinico(perfil.rol) // captura datos clínicos
  const ve = veClinico(perfil.rol) // ve información clínica
  const medico = perfil.rol === 'medico'
  const admin = perfil.rol === 'administrador'
  const administrativo = esAdministrativo(perfil.rol)

  const { data: p } = await supabase.from('pacientes').select('*, sedes(nombre)').eq('id', id).single()
  if (!p) notFound()

  const pestanas = [
    ...(ve ? [{ id: 'tablero', texto: 'Tablero' }] : []),
    ...(medico || admin ? [{ id: 'notas', texto: 'Notas' }] : []),
    ...(ve ? [{ id: 'tratamiento', texto: 'Tratamiento' }, { id: 'mediciones', texto: 'Mediciones' }] : []),
    { id: 'datos', texto: 'Datos generales' },
  ]
  const tab = pestanas.some((t) => t.id === sp.tab) ? sp.tab! : pestanas[0].id

  const edad = edadEn(p.fecha_nacimiento)
  const sede = p.sedes as { nombre: string } | null
  const okMsg = sp.ok ? (MENSAJES[sp.ok] ?? (/^\d+$/.test(sp.ok) ? `${sp.ok} mediciones guardadas.` : null)) : null

  return (
    <>
      <div className="encabezado">
        <div className="paciente-cabecera">
          <div className="avatar" aria-hidden="true">
            {iniciales(p)}
          </div>
          <div>
            <h1>{nombreCompleto(p)}</h1>
            <p className="sub">
              Folio {p.folio}
              {edad != null && ` · ${edad} años`}
              {p.sexo && ` · ${p.sexo === 'F' ? 'Femenino' : 'Masculino'}`}
              {sede && ` · ${sede.nombre}`}
              {p.armed_expediente && ` · ARMED ${p.armed_sede ?? ''} #${p.armed_expediente}`}
            </p>
          </div>
        </div>
        <div className="acciones">
          {clinico && (
            <>
              <Link className="boton ambar" href={`/pacientes/${id}/preconsulta`}>
                Preconsulta
              </Link>
              <Link className="boton secundario" href={`/pacientes/${id}/laboratorio`}>
                Laboratorio
              </Link>
            </>
          )}
          {medico && (
            <>
              <Link className="boton" href={`/pacientes/${id}/notas/nueva`}>
                Nueva nota
              </Link>
              <Link className="boton secundario" href={`/pacientes/${id}/metas`}>
                Metas
              </Link>
            </>
          )}
          {administrativo && (
            <Link className="boton secundario" href={`/agenda?paciente=${id}`}>
              Agendar cita
            </Link>
          )}
        </div>
      </div>

      {okMsg && <div className="aviso exito">{okMsg}</div>}
      {sp.error && <div className="aviso error">{sp.error}</div>}

      <nav className="pestanas" aria-label="Secciones del expediente">
        {pestanas.map((t) => (
          <Link key={t.id} href={`/pacientes/${id}?tab=${t.id}`} className={t.id === tab ? 'activo' : undefined} aria-current={t.id === tab ? 'page' : undefined}>
            {t.texto}
          </Link>
        ))}
      </nav>

      {tab === 'tablero' && <PestanaTablero id={id} p={p} zona={zona} />}
      {tab === 'notas' && <PestanaNotas id={id} zona={zona} puedeFirmar={medico} />}
      {tab === 'tratamiento' && <PestanaTratamiento id={id} zona={zona} medico={medico} />}
      {tab === 'mediciones' && <PestanaMediciones id={id} zona={zona} />}
      {tab === 'datos' && <PestanaDatos p={p} puedeEditar={administrativo} />}
    </>
  )
}

// ---------- Pestañas ----------

async function PestanaTablero({ id, p, zona }: { id: string; p: { fecha_nacimiento: string | null; sexo: string | null }; zona: string }) {
  const supabase = await createClient()
  const [med, ind, metas, trat] = await Promise.all([
    supabase.from('mediciones').select('id, indicador, valor, medido_en, origen').eq('paciente_id', id).order('medido_en'),
    supabase.from('indicadores').select('*').order('orden'),
    supabase.from('metas_paciente').select('indicador, meta_min, meta_max, motivo').eq('paciente_id', id),
    supabase.from('tratamientos').select('id, medicamento, dosis, inicio, fin').eq('paciente_id', id).order('inicio'),
  ])
  return (
    <Tablero
      mediciones={(med.data ?? []) as Medicion[]}
      indicadores={(ind.data ?? []) as Indicador[]}
      metas={(metas.data ?? []) as Meta[]}
      tratamientos={(trat.data ?? []) as Tratamiento[]}
      fechaNacimiento={p.fecha_nacimiento}
      sexo={p.sexo}
      zona={zona}
    />
  )
}

async function PestanaNotas({ id, zona, puedeFirmar }: { id: string; zona: string; puedeFirmar: boolean }) {
  const supabase = await createClient()
  const { data: notas } = await supabase
    .from('notas_clinicas')
    .select('id, tipo, fecha, motivo, subjetivo, objetivo, analisis, plan, diagnosticos, firmada, firmada_en, perfiles(nombre)')
    .eq('paciente_id', id)
    .order('fecha', { ascending: false })

  if (!notas?.length) return <div className="tarjeta vacio">Aún no hay notas clínicas.</div>

  const secciones: [string, keyof (typeof notas)[number]][] = [
    ['Motivo de consulta', 'motivo'],
    ['Subjetivo', 'subjetivo'],
    ['Objetivo', 'objetivo'],
    ['Análisis', 'analisis'],
    ['Plan', 'plan'],
    ['Diagnósticos', 'diagnosticos'],
  ]
  return (
    <div className="pila">
      {notas.map((n) => (
        <article className="tarjeta" key={n.id}>
          <div className="grafica-titulo" style={{ marginBottom: 12 }}>
            <h2>
              {n.tipo === 'primera_vez' ? 'Nota de primera vez' : 'Nota de evolución'} · {formatoFecha(n.fecha, zona)}, {formatoHora(n.fecha, zona)}
            </h2>
            {n.firmada ? (
              <span className="etiqueta ok">Firmada</span>
            ) : !puedeFirmar ? (
              <span className="etiqueta alerta">Borrador</span>
            ) : (
              <form action={firmarNota}>
                <input type="hidden" name="paciente_id" value={id} />
                <input type="hidden" name="nota_id" value={n.id} />
                <button className="boton chico" type="submit">
                  Firmar nota
                </button>
              </form>
            )}
          </div>
          <div className="pila" style={{ gap: 10 }}>
            {secciones
              .filter(([, k]) => n[k])
              .map(([t, k]) => (
                <div key={String(k)}>
                  <h3 style={{ color: 'var(--texto-2)', fontWeight: 500, fontSize: 13 }}>{t}</h3>
                  <p style={{ whiteSpace: 'pre-line' }}>{String(n[k])}</p>
                </div>
              ))}
          </div>
          <p className="ayuda" style={{ marginTop: 12 }}>
            {(n.perfiles as unknown as { nombre: string } | null)?.nombre}
            {n.firmada_en && ` · firmada el ${formatoFecha(n.firmada_en, zona)}`}
          </p>
        </article>
      ))}
    </div>
  )
}

async function PestanaTratamiento({ id, zona, medico }: { id: string; zona: string; medico: boolean }) {
  const supabase = await createClient()
  const { data: trat } = await supabase
    .from('tratamientos')
    .select('id, medicamento, dosis, inicio, fin, nota')
    .eq('paciente_id', id)
    .order('inicio', { ascending: false })

  const fecha = (d: string) => formatoFecha(d + 'T12:00:00Z', 'UTC')
  return (
    <div className="pila">
      <div className="tarjeta tabla-caja">
        <h2 style={{ marginBottom: 8 }}>Medicamentos</h2>
        <p className="ayuda" style={{ marginBottom: 12 }}>
          Cada inicio y suspensión aparece marcado en las gráficas del tablero.
        </p>
        {!trat?.length ? (
          <p className="vacio">Sin tratamientos registrados.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Medicamento</th>
                <th>Dosis</th>
                <th>Inicio</th>
                <th>Fin</th>
                <th>Nota</th>
                {medico && <th></th>}
              </tr>
            </thead>
            <tbody>
              {trat.map((t) => (
                <tr key={t.id}>
                  <td>{t.medicamento}</td>
                  <td>{t.dosis ?? '—'}</td>
                  <td>{fecha(t.inicio)}</td>
                  <td>{t.fin ? fecha(t.fin) : <span className="etiqueta ok">Activo</span>}</td>
                  <td>{t.nota ?? ''}</td>
                  {medico && (
                    <td>
                      {!t.fin && (
                        <form action={terminarTratamiento}>
                          <input type="hidden" name="paciente_id" value={id} />
                          <input type="hidden" name="tratamiento_id" value={t.id} />
                          <button className="boton secundario chico" type="submit">
                            Suspender hoy
                          </button>
                        </form>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {medico && (
        <form className="tarjeta" action={agregarTratamiento}>
          <h2 style={{ marginBottom: 12 }}>Agregar medicamento o cambio de dosis</h2>
          <input type="hidden" name="paciente_id" value={id} />
          <div className="campos" style={{ marginBottom: 14 }}>
            <label>
              Medicamento
              <input name="medicamento" required placeholder="Metformina" />
            </label>
            <label>
              Dosis
              <input name="dosis" placeholder="850 mg c/12 h" />
            </label>
            <label>
              Inicio
              <input name="inicio" type="date" defaultValue={hoyLocal(zona)} />
            </label>
            <label>
              Nota
              <input name="nota" />
            </label>
          </div>
          <button className="boton" type="submit">
            Agregar
          </button>
        </form>
      )}
    </div>
  )
}

async function PestanaMediciones({ id, zona }: { id: string; zona: string }) {
  const supabase = await createClient()
  const [{ data: med }, { data: ind }] = await Promise.all([
    supabase.from('mediciones').select('id, indicador, valor, medido_en, origen, nota').eq('paciente_id', id).order('medido_en', { ascending: false }).limit(300),
    supabase.from('indicadores').select('codigo, nombre, unidad, decimales'),
  ])
  const cat = new Map((ind ?? []).map((i) => [i.codigo, i]))
  const ORIGEN: Record<string, string> = { consultorio: 'Consultorio', laboratorio: 'Laboratorio', paciente: 'App del paciente', sensor: 'Sensor', armed: 'ARMED' }
  if (!med?.length) return <div className="tarjeta vacio">Sin mediciones.</div>
  return (
    <div className="tarjeta tabla-caja">
      <table>
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Indicador</th>
            <th>Valor</th>
            <th>Origen</th>
            <th>Nota</th>
          </tr>
        </thead>
        <tbody>
          {med.map((m) => {
            const i = cat.get(m.indicador)
            return (
              <tr key={m.id}>
                <td>
                  {formatoFecha(m.medido_en, zona)} {formatoHora(m.medido_en, zona)}
                </td>
                <td>{i?.nombre ?? m.indicador}</td>
                <td>
                  {redondear(Number(m.valor), i?.decimales ?? 1)} {i?.unidad}
                </td>
                <td>{ORIGEN[m.origen] ?? m.origen}</td>
                <td>{m.nota ?? ''}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

type DatosPaciente = {
  id: string
  fecha_nacimiento: string | null
  curp: string | null
  telefono: string | null
  email: string | null
  notas_administrativas: string | null
  creado_en: string
}

function PestanaDatos({ p, puedeEditar }: { p: DatosPaciente; puedeEditar: boolean }) {
  const filas: [string, string | null][] = [
    ['Fecha de nacimiento', p.fecha_nacimiento ? formatoFecha(p.fecha_nacimiento + 'T12:00:00Z', 'UTC') : null],
    ['CURP', p.curp],
    ['Celular', p.telefono],
    ['Correo', p.email],
    ['Notas administrativas', p.notas_administrativas],
    ['Registrado', formatoFecha(p.creado_en, 'America/Mazatlan')],
  ]
  return (
    <div className="tarjeta">
      <div className="campos" style={{ marginBottom: 16 }}>
        {filas.map(([k, v]) => (
          <div key={k}>
            <p className="ayuda">{k}</p>
            <p style={{ whiteSpace: 'pre-line' }}>{v || '—'}</p>
          </div>
        ))}
      </div>
      {puedeEditar && (
        <Link className="boton secundario" href={`/pacientes/${p.id}/editar`}>
          Editar datos
        </Link>
      )}
    </div>
  )
}
