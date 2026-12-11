import {
  categoriaA,
  categoriaG,
  estadoValor,
  fib4,
  homaIr,
  interpretarFib4,
  metaEfectiva,
  recordatorios,
  redondear,
  riesgoKdigo,
  serieImc,
  seriesPorIndicador,
  serieTfge,
  textoMeta,
  type Estado,
  type Indicador,
  type Medicion,
  type Meta,
  type Punto,
  type Tratamiento,
} from '@/lib/clinica'
import { edadEn, formatoFecha } from '@/lib/fechas'
import GraficaTendencia from './GraficaTendencia'

type Props = {
  mediciones: Medicion[]
  indicadores: Indicador[]
  metas: Meta[]
  tratamientos: Tratamiento[]
  fechaNacimiento: string | null
  sexo: string | null
  zona: string
}

const ETIQUETA: Record<Estado, { clase: string; texto: string } | null> = {
  en_meta: { clase: 'ok', texto: 'En meta' },
  fuera: { clase: 'mal', texto: 'Fuera de meta' },
  sin_meta: null,
}

// Indicadores calculados por el sistema (no se capturan)
const CALCULADOS: Indicador[] = [
  { codigo: 'imc', nombre: 'IMC', unidad: 'kg/m²', categoria: 'somatometria', decimales: 1, meta_min: null, meta_max: null, meta_texto: null, orden: 12 },
  { codigo: 'tfge', nombre: 'TFGe (CKD-EPI 2021)', unidad: 'ml/min/1.73m²', categoria: 'renal', decimales: 0, meta_min: 60, meta_max: null, meta_texto: '≥ 60', orden: 52 },
]

const TARJETAS = ['hba1c', 'glucosa_ayuno', 'peso', 'imc', 'cintura', 'ta', 'ldl', 'trigliceridos', 'renal', 'tsh', 'fib4', 'homa']
const GRAFICAS = ['hba1c', 'peso', 'glucosa_ayuno', 'imc', 'ldl', 'trigliceridos', 'tfge', 'ta_sistolica', 'cintura', 'tsh']

function claseImc(v: number) {
  if (v < 18.5) return 'Bajo peso'
  if (v < 25) return 'Normal'
  if (v < 30) return 'Sobrepeso'
  if (v < 35) return 'Obesidad grado 1'
  if (v < 40) return 'Obesidad grado 2'
  return 'Obesidad grado 3'
}

export default function Tablero({ mediciones, indicadores, metas, tratamientos, fechaNacimiento, sexo, zona }: Props) {
  const series: Record<string, Punto[]> = seriesPorIndicador(mediciones)
  series.imc = serieImc(series)
  series.tfge = serieTfge(series, fechaNacimiento, sexo)

  const catalogo = new Map([...indicadores, ...CALCULADOS].map((i) => [i.codigo, i]))
  const avisos = recordatorios(series)

  const marcadores = tratamientos.flatMap((t) => [
    { fecha: t.inicio, texto: `Inicia ${t.medicamento}` },
    ...(t.fin ? [{ fecha: t.fin, texto: `Suspende ${t.medicamento}` }] : []),
  ])

  // ---------- Tarjetas ----------
  type Tarjeta = { clave: string; nombre: string; valor: string; unidad: string; detalle: string; etiqueta: { clase: string; texto: string } | null }
  const tarjetas: Tarjeta[] = []

  const tarjetaSimple = (codigo: string): Tarjeta | null => {
    const ind = catalogo.get(codigo)
    const s = series[codigo]
    if (!ind || !s?.length) return null
    const u = s.at(-1)!
    const prev = s.at(-2)
    const meta = metaEfectiva(ind, metas)
    const estado = estadoValor(u.valor, meta.min, meta.max)
    const partes = [formatoFecha(u.fecha, zona)]
    const tm = meta.propia ? textoMeta(meta.min, meta.max, ind.decimales) : ind.meta_texto
    if (tm) partes.push(`meta ${tm}${meta.propia ? ' (propia)' : ''}`)
    if (prev) {
      const d = u.valor - prev.valor
      partes.push(`${d > 0 ? '+' : d < 0 ? '−' : '±'}${redondear(Math.abs(d), ind.decimales)} vs. anterior`)
    }
    return { clave: codigo, nombre: ind.nombre, valor: redondear(u.valor, ind.decimales), unidad: ind.unidad, detalle: partes.join(' · '), etiqueta: ETIQUETA[estado] }
  }

  for (const clave of TARJETAS) {
    if (clave === 'peso') {
      const t = tarjetaSimple('peso')
      const s = series.peso
      if (t && s.length > 1) {
        const cambio = ((s.at(-1)!.valor - s[0].valor) / s[0].valor) * 100
        t.detalle = `${formatoFecha(s.at(-1)!.fecha, zona)} · ${cambio <= 0 ? '−' : '+'}${redondear(Math.abs(cambio), 1)} % desde ${formatoFecha(s[0].fecha, zona, { day: undefined })}`
      }
      if (t) tarjetas.push(t)
    } else if (clave === 'imc') {
      const t = tarjetaSimple('imc')
      if (t) {
        const v = series.imc.at(-1)!.valor
        t.etiqueta = { clase: v >= 30 ? 'mal' : v >= 25 ? 'alerta' : 'ok', texto: claseImc(v) }
        tarjetas.push(t)
      }
    } else if (clave === 'ta') {
      const s = series.ta_sistolica
      const d = series.ta_diastolica
      if (s?.length && d?.length) {
        const ms = metaEfectiva(catalogo.get('ta_sistolica')!, metas)
        const md = metaEfectiva(catalogo.get('ta_diastolica')!, metas)
        const fuera = estadoValor(s.at(-1)!.valor, ms.min, ms.max) === 'fuera' || estadoValor(d.at(-1)!.valor, md.min, md.max) === 'fuera'
        tarjetas.push({
          clave,
          nombre: 'Presión arterial',
          valor: `${redondear(s.at(-1)!.valor, 0)}/${redondear(d.at(-1)!.valor, 0)}`,
          unidad: 'mmHg',
          detalle: `${formatoFecha(s.at(-1)!.fecha, zona)} · meta < 130/80`,
          etiqueta: fuera ? ETIQUETA.fuera : ETIQUETA.en_meta,
        })
      }
    } else if (clave === 'renal') {
      const g = series.tfge.at(-1)
      const a = series.uacr?.at(-1)
      if (g || a) {
        const cg = g ? categoriaG(g.valor) : null
        const ca = a ? categoriaA(a.valor) : null
        const riesgo = cg && ca ? riesgoKdigo(cg, ca) : null
        tarjetas.push({
          clave,
          nombre: 'Riñón (KDIGO)',
          valor: [cg, ca].filter(Boolean).join(' · '),
          unidad: '',
          detalle: [g && `TFGe ${redondear(g.valor, 0)}`, a && `albúmina/creat. ${redondear(a.valor, 0)} mg/g`].filter(Boolean).join(' · '),
          etiqueta: riesgo
            ? { clase: riesgo === 'bajo' ? 'ok' : riesgo === 'moderado' ? 'alerta' : 'mal', texto: `Riesgo ${riesgo}` }
            : { clase: 'neutra', texto: cg ? 'Falta albuminuria' : 'Falta creatinina' },
        })
      }
    } else if (clave === 'fib4') {
      const edad = edadEn(fechaNacimiento)
      const ast = series.ast?.at(-1)
      const alt = series.alt?.at(-1)
      const plq = series.plaquetas?.at(-1)
      if (edad != null && ast && alt && plq) {
        const v = fib4(edad, ast.valor, alt.valor, plq.valor)
        const i = interpretarFib4(v)
        tarjetas.push({
          clave,
          nombre: 'FIB-4 (hígado graso)',
          valor: redondear(v, 2),
          unidad: '',
          detalle: i.texto,
          etiqueta: { clase: i.estado === 'en_meta' ? 'ok' : v > 2.67 ? 'mal' : 'alerta', texto: v < 1.3 ? '< 1.3' : v <= 2.67 ? '1.3–2.67' : '> 2.67' },
        })
      }
    } else if (clave === 'homa') {
      const g = series.glucosa_ayuno?.at(-1)
      const ins = series.insulina?.at(-1)
      if (g && ins && g.fecha.slice(0, 10) === ins.fecha.slice(0, 10)) {
        const v = homaIr(g.valor, ins.valor)
        tarjetas.push({ clave, nombre: 'HOMA-IR', valor: redondear(v, 1), unidad: '', detalle: formatoFecha(g.fecha, zona), etiqueta: null })
      }
    } else {
      const t = tarjetaSimple(clave)
      if (t) tarjetas.push(t)
    }
  }

  if (!tarjetas.length) {
    return (
      <div className="tarjeta vacio">
        <p>Este paciente aún no tiene mediciones.</p>
        <p className="ayuda">Captura una preconsulta o un laboratorio para que el tablero empiece a llenarse.</p>
      </div>
    )
  }

  return (
    <div className="pila">
      <div className="rejilla">
        {tarjetas.map((t) => (
          <div className="tarjeta indicador" key={t.clave}>
            <p className="nombre">{t.nombre}</p>
            <p className="valor">
              {t.valor}
              {t.unidad && <small>{t.unidad}</small>}
            </p>
            <p className="detalle">{t.detalle}</p>
            {t.etiqueta && <span className={`etiqueta ${t.etiqueta.clase}`}>{t.etiqueta.texto}</span>}
          </div>
        ))}
      </div>

      {avisos.length > 0 && (
        <div className="acciones" aria-label="Recordatorios de seguimiento">
          {avisos.map((a) => (
            <span key={a.texto} className="etiqueta alerta" title={a.detalle}>
              {a.texto} · {a.detalle}
            </span>
          ))}
        </div>
      )}

      <div className="rejilla-2">
        {GRAFICAS.filter((c) => series[c]?.length).map((codigo) => {
          const ind = catalogo.get(codigo)!
          const meta = metaEfectiva(ind, metas)
          return (
            <section className="tarjeta" key={codigo}>
              <div className="grafica-titulo">
                <h3>
                  {ind.nombre} <span className="ayuda">({ind.unidad})</span>
                </h3>
                <span className="ayuda">{series[codigo].length} registros</span>
              </div>
              <GraficaTendencia
                titulo={ind.nombre}
                puntos={series[codigo]}
                unidad={ind.unidad}
                decimales={ind.decimales}
                zona={zona}
                metaMin={meta.min}
                metaMax={meta.max}
                marcadores={marcadores}
              />
              <div className="leyenda">
                {(meta.min != null || meta.max != null) && (
                  <span>
                    <svg width="18" height="6" aria-hidden="true">
                      <line x1="0" x2="18" y1="3" y2="3" stroke="#1d7a4f" strokeDasharray="5 4" strokeWidth="1.5" />
                    </svg>
                    Meta {meta.propia ? textoMeta(meta.min, meta.max, ind.decimales) : ind.meta_texto}
                  </span>
                )}
                {marcadores.length > 0 && (
                  <span>
                    <svg width="10" height="12" aria-hidden="true">
                      <line x1="5" x2="5" y1="0" y2="12" stroke="#b7861a" strokeDasharray="3 3" />
                    </svg>
                    Cambio de tratamiento
                  </span>
                )}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
