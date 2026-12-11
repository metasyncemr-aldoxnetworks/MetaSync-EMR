import { formatoFecha, formatoMesCorto } from '@/lib/fechas'
import { redondear, type Punto } from '@/lib/clinica'

type Marcador = { fecha: string; texto: string }

type Props = {
  titulo: string
  puntos: Punto[]
  unidad: string
  decimales: number
  zona: string
  metaMin?: number | null
  metaMax?: number | null
  marcadores?: Marcador[]
}

const W = 560
const H = 250
const M = { izq: 46, der: 14, arr: 34, aba: 30 }

// Escala "bonita" para el eje Y
function marcasY(min: number, max: number) {
  const rango = max - min || Math.abs(max) || 1
  const paso0 = rango / 4
  const mag = Math.pow(10, Math.floor(Math.log10(paso0)))
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((p) => p >= paso0) ?? paso0
  const ini = Math.floor(min / paso) * paso
  const fin = Math.ceil(max / paso) * paso
  const marcas: number[] = []
  for (let v = ini; v <= fin + paso / 2; v += paso) marcas.push(Number(v.toFixed(6)))
  return { ini, fin, marcas }
}

export default function GraficaTendencia({ titulo, puntos, unidad, decimales, zona, metaMin, metaMax, marcadores = [] }: Props) {
  if (!puntos.length) return null

  const tiempos = puntos.map((p) => new Date(p.fecha).getTime())
  let t0 = Math.min(...tiempos)
  let t1 = Math.max(...tiempos)
  if (t0 === t1) {
    t0 -= 15 * 864e5
    t1 += 15 * 864e5
  }
  const valores = puntos.map((p) => p.valor)
  const extremos = [...valores, ...(metaMin != null ? [metaMin] : []), ...(metaMax != null ? [metaMax] : [])]
  const vmin = Math.min(...extremos)
  const vmax = Math.max(...extremos)
  const margen = (vmax - vmin) * 0.12 || Math.abs(vmax) * 0.1 || 1
  const { ini, fin, marcas } = marcasY(vmin - margen, vmax + margen)

  const x = (t: number) => M.izq + ((t - t0) / (t1 - t0)) * (W - M.izq - M.der)
  const y = (v: number) => M.arr + (1 - (v - ini) / (fin - ini)) * (H - M.arr - M.aba)

  const camino = puntos.map((p, i) => `${i ? 'L' : 'M'}${x(new Date(p.fecha).getTime()).toFixed(1)} ${y(p.valor).toFixed(1)}`).join(' ')

  // Etiquetas del eje X: hasta 6, repartidas
  const nEtiquetas = Math.min(6, puntos.length)
  const idxEtiquetas = Array.from(new Set(Array.from({ length: nEtiquetas }, (_, i) => Math.round((i * (puntos.length - 1)) / Math.max(1, nEtiquetas - 1)))))

  const bandaArriba = y(Math.min(metaMax ?? fin, fin))
  const bandaAbajo = y(Math.max(metaMin ?? ini, ini))
  const hayMeta = metaMin != null || metaMax != null
  const marcasVisibles = marcadores.filter((m) => {
    const t = new Date(m.fecha + (m.fecha.length === 10 ? 'T12:00:00Z' : '')).getTime()
    return t >= t0 && t <= t1
  })

  const ultimo = puntos.at(-1)!
  const resumen = `${titulo}: ${puntos.length} registros, último ${redondear(ultimo.valor, decimales)} ${unidad} el ${formatoFecha(ultimo.fecha, zona)}`

  return (
    <figure className="grafica" style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={resumen}>
        {hayMeta && (
          <rect x={M.izq} y={bandaArriba} width={W - M.izq - M.der} height={Math.max(0, bandaAbajo - bandaArriba)} fill="#1d7a4f" opacity="0.08" />
        )}
        {marcas.map((v) => (
          <g key={v}>
            <line x1={M.izq} x2={W - M.der} y1={y(v)} y2={y(v)} stroke="#e4e9f0" />
            <text x={M.izq - 8} y={y(v) + 4} textAnchor="end" fontSize="13" fill="#6b7a8f">
              {redondear(v, decimales > 0 && fin - ini < 10 ? 1 : 0)}
            </text>
          </g>
        ))}
        {metaMax != null && metaMax <= fin && (
          <line x1={M.izq} x2={W - M.der} y1={y(metaMax)} y2={y(metaMax)} stroke="#1d7a4f" strokeDasharray="5 4" strokeWidth="1.2" />
        )}
        {metaMin != null && metaMin >= ini && (
          <line x1={M.izq} x2={W - M.der} y1={y(metaMin)} y2={y(metaMin)} stroke="#1d7a4f" strokeDasharray="5 4" strokeWidth="1.2" />
        )}
        {marcasVisibles.map((m, i) => {
          const t = new Date(m.fecha + (m.fecha.length === 10 ? 'T12:00:00Z' : '')).getTime()
          const px = x(t)
          const derecha = px > W * 0.7
          return (
            <g key={i}>
              <line x1={px} x2={px} y1={M.arr - 4} y2={H - M.aba} stroke="#b7861a" strokeDasharray="3 3" />
              <text x={derecha ? px - 4 : px + 4} y={M.arr - 18 + (i % 2) * 14} textAnchor={derecha ? 'end' : 'start'} fontSize="13" fill="#8a5a00">
                {m.texto}
              </text>
            </g>
          )
        })}
        <path d={camino} fill="none" stroke="#12263f" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {puntos.map((p, i) => {
          const esUltimo = i === puntos.length - 1
          return (
            <circle
              key={i}
              cx={x(new Date(p.fecha).getTime())}
              cy={y(p.valor)}
              r={esUltimo ? 5 : 3.5}
              fill={esUltimo ? '#e7b23a' : '#12263f'}
              stroke="#fff"
              strokeWidth="2"
            >
              <title>{`${formatoFecha(p.fecha, zona)}: ${redondear(p.valor, decimales)} ${unidad}`}</title>
            </circle>
          )
        })}
        {idxEtiquetas.map((i, n) => (
          <text
            key={i}
            x={x(new Date(puntos[i].fecha).getTime())}
            y={H - 8}
            textAnchor={idxEtiquetas.length > 1 && n === 0 ? 'start' : n === idxEtiquetas.length - 1 && idxEtiquetas.length > 1 ? 'end' : 'middle'}
            fontSize="13"
            fill="#6b7a8f"
          >
            {formatoMesCorto(puntos[i].fecha, zona)}
          </text>
        ))}
      </svg>
    </figure>
  )
}
