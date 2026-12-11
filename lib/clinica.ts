// Cálculos clínicos del tablero metabólico.
// El sistema calcula y recuerda; las decisiones clínicas son del médico.
import { edadEn } from './fechas'

export type Indicador = {
  codigo: string
  nombre: string
  unidad: string
  categoria: string
  decimales: number
  meta_min: number | null
  meta_max: number | null
  meta_texto: string | null
  orden: number
}

export type Medicion = {
  id: number
  indicador: string
  valor: number
  medido_en: string
  origen: string
}

export type Meta = { indicador: string; meta_min: number | null; meta_max: number | null; motivo: string | null }

export type Punto = { fecha: string; valor: number }

export type Tratamiento = { id: string; medicamento: string; dosis: string | null; inicio: string; fin: string | null }

export type Estado = 'en_meta' | 'fuera' | 'sin_meta'

// Agrupa mediciones por indicador, ordenadas por fecha ascendente.
export function seriesPorIndicador(mediciones: Medicion[]): Record<string, Punto[]> {
  const series: Record<string, Punto[]> = {}
  for (const m of mediciones) {
    ;(series[m.indicador] ??= []).push({ fecha: m.medido_en, valor: Number(m.valor) })
  }
  for (const k of Object.keys(series)) series[k].sort((a, b) => a.fecha.localeCompare(b.fecha))
  return series
}

// Meta efectiva: la del paciente si el médico la definió, si no la del catálogo.
export function metaEfectiva(ind: Indicador, metas: Meta[]) {
  const propia = metas.find((m) => m.indicador === ind.codigo)
  if (propia) return { min: propia.meta_min, max: propia.meta_max, propia: true, motivo: propia.motivo }
  return { min: ind.meta_min, max: ind.meta_max, propia: false, motivo: null }
}

export function estadoValor(valor: number, min: number | null, max: number | null): Estado {
  if (min == null && max == null) return 'sin_meta'
  if (min != null && valor < min) return 'fuera'
  if (max != null && valor > max) return 'fuera'
  return 'en_meta'
}

export function textoMeta(min: number | null, max: number | null, decimales: number): string | null {
  const f = (n: number) => redondear(n, decimales)
  if (min != null && max != null) return `${f(min)}–${f(max)}`
  if (max != null) return `≤ ${f(max)}`
  if (min != null) return `≥ ${f(min)}`
  return null
}

export function redondear(n: number, decimales: number) {
  return Number(n.toFixed(decimales)).toLocaleString('es-MX', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  })
}

// ---------- Calculadoras ----------

export function imc(pesoKg: number, tallaCm: number) {
  const m = tallaCm / 100
  return pesoKg / (m * m)
}

// TFGe por CKD-EPI 2021 (sin raza). Creatinina en mg/dl.
export function tfgeCkdEpi2021(creatinina: number, edad: number, sexo: 'F' | 'M') {
  const k = sexo === 'F' ? 0.7 : 0.9
  const a = sexo === 'F' ? -0.241 : -0.302
  const r = creatinina / k
  return 142 * Math.pow(Math.min(r, 1), a) * Math.pow(Math.max(r, 1), -1.2) * Math.pow(0.9938, edad) * (sexo === 'F' ? 1.012 : 1)
}

// FIB-4 = (edad × AST) / (plaquetas[10⁹/l] × √ALT)
export function fib4(edad: number, ast: number, alt: number, plaquetas: number) {
  return (edad * ast) / (plaquetas * Math.sqrt(alt))
}

export function interpretarFib4(v: number) {
  if (v < 1.3) return { texto: 'Riesgo bajo de fibrosis avanzada', estado: 'en_meta' as Estado }
  if (v <= 2.67) return { texto: 'Indeterminado: considerar elastografía', estado: 'fuera' as Estado }
  return { texto: 'Riesgo alto: considerar referir', estado: 'fuera' as Estado }
}

// HOMA-IR = glucosa (mg/dl) × insulina (µU/ml) / 405
export function homaIr(glucosa: number, insulina: number) {
  return (glucosa * insulina) / 405
}

// Categorías KDIGO de TFGe (G) y albuminuria (A), y nivel de riesgo del mapa.
export function categoriaG(tfge: number) {
  if (tfge >= 90) return 'G1'
  if (tfge >= 60) return 'G2'
  if (tfge >= 45) return 'G3a'
  if (tfge >= 30) return 'G3b'
  if (tfge >= 15) return 'G4'
  return 'G5'
}
export function categoriaA(uacr: number) {
  if (uacr < 30) return 'A1'
  if (uacr <= 300) return 'A2'
  return 'A3'
}
const MAPA_KDIGO: Record<string, string[]> = {
  // A1, A2, A3
  G1: ['bajo', 'moderado', 'alto'],
  G2: ['bajo', 'moderado', 'alto'],
  G3a: ['moderado', 'alto', 'muy alto'],
  G3b: ['alto', 'muy alto', 'muy alto'],
  G4: ['muy alto', 'muy alto', 'muy alto'],
  G5: ['muy alto', 'muy alto', 'muy alto'],
}
export function riesgoKdigo(g: string, a: string) {
  return MAPA_KDIGO[g][['A1', 'A2', 'A3'].indexOf(a)]
}

// ---------- Series calculadas ----------

// IMC en cada fecha con peso, usando la talla más reciente registrada hasta esa fecha (o la primera disponible).
export function serieImc(series: Record<string, Punto[]>): Punto[] {
  const pesos = series.peso ?? []
  const tallas = series.talla ?? []
  if (!tallas.length) return []
  return pesos.map((p) => {
    const talla = [...tallas].reverse().find((t) => t.fecha <= p.fecha) ?? tallas[0]
    return { fecha: p.fecha, valor: imc(p.valor, talla.valor) }
  })
}

export function serieTfge(series: Record<string, Punto[]>, fechaNacimiento: string | null, sexo: string | null): Punto[] {
  if (!fechaNacimiento || (sexo !== 'F' && sexo !== 'M')) return []
  return (series.creatinina ?? []).map((c) => {
    const edad = edadEn(fechaNacimiento, new Date(c.fecha)) ?? 0
    return { fecha: c.fecha, valor: tfgeCkdEpi2021(c.valor, edad, sexo) }
  })
}

// ---------- Recordatorios de seguimiento ----------
// Meses máximos sin un estudio antes de avisar (configurable).
export const VIGENCIA_MESES: { indicador: string; meses: number; texto: string }[] = [
  { indicador: 'hba1c', meses: 6, texto: 'HbA1c' },
  { indicador: 'uacr', meses: 12, texto: 'Albuminuria (albúmina/creatinina)' },
  { indicador: 'ldl', meses: 12, texto: 'Perfil de lípidos' },
  { indicador: 'creatinina', meses: 12, texto: 'Creatinina / TFGe' },
]

export function recordatorios(series: Record<string, Punto[]>, ahora = new Date()) {
  const avisos: { texto: string; detalle: string }[] = []
  for (const v of VIGENCIA_MESES) {
    const s = series[v.indicador]
    const ultima = s?.at(-1)
    if (!ultima) {
      avisos.push({ texto: `${v.texto}: sin registro`, detalle: `Se sugiere cada ${v.meses} meses` })
      continue
    }
    const meses = (ahora.getTime() - new Date(ultima.fecha).getTime()) / (30.44 * 24 * 3600 * 1000)
    if (meses > v.meses) avisos.push({ texto: `${v.texto} vencida`, detalle: `Último registro hace ${Math.floor(meses)} meses` })
  }
  return avisos
}
