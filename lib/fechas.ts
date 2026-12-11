// Fechas: se guardan en UTC y se muestran en la zona horaria de la sede.

const LOCALE = 'es-MX'

export function formatoFecha(iso: string | Date, zona: string, opciones?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(LOCALE, { timeZone: zona, day: 'numeric', month: 'short', year: 'numeric', ...opciones }).format(
    typeof iso === 'string' ? new Date(iso) : iso,
  )
}

export function formatoHora(iso: string | Date, zona: string) {
  return new Intl.DateTimeFormat(LOCALE, { timeZone: zona, hour: '2-digit', minute: '2-digit', hour12: false }).format(
    typeof iso === 'string' ? new Date(iso) : iso,
  )
}

export function formatoMesCorto(iso: string | Date, zona: string) {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  const mes = new Intl.DateTimeFormat(LOCALE, { timeZone: zona, month: 'short' }).format(d).replace('.', '')
  const anio = new Intl.DateTimeFormat(LOCALE, { timeZone: zona, year: '2-digit' }).format(d)
  return `${mes} ${anio}`
}

// Diferencia en minutos entre la zona y UTC para un instante dado.
function desfaseMinutos(instante: Date, zona: string) {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: zona,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instante)
  const v = (t: string) => Number(partes.find((p) => p.type === t)?.value)
  const comoUtc = Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute'), v('second'))
  return (comoUtc - instante.getTime()) / 60000
}

// Convierte "AAAA-MM-DDTHH:mm" (hora local de la sede) a ISO en UTC.
export function localAUtc(valorLocal: string, zona: string): string {
  const [fecha, hora = '00:00'] = valorLocal.split('T')
  const [a, m, d] = fecha.split('-').map(Number)
  const [h, min] = hora.split(':').map(Number)
  const supuesto = new Date(Date.UTC(a, m - 1, d, h, min))
  const desfase = desfaseMinutos(supuesto, zona)
  return new Date(supuesto.getTime() - desfase * 60000).toISOString()
}

// "AAAA-MM-DD" de hoy en la zona de la sede.
export function hoyLocal(zona: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zona }).format(new Date())
}

// "AAAA-MM-DDTHH:mm" de ahora en la zona de la sede (para inputs datetime-local).
export function ahoraLocal(zona: string): string {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: zona,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(new Date())
  const v = (t: string) => p.find((x) => x.type === t)?.value
  return `${v('year')}-${v('month')}-${v('day')}T${v('hour')}:${v('minute')}`
}

// Inicio y fin (UTC) de un día local de la sede.
export function rangoDia(diaLocal: string, zona: string) {
  const inicio = localAUtc(`${diaLocal}T00:00`, zona)
  const fin = new Date(new Date(inicio).getTime() + 24 * 3600 * 1000).toISOString()
  return { inicio, fin }
}

export function edadEn(fechaNacimiento: string | null, en: Date = new Date()): number | null {
  if (!fechaNacimiento) return null
  const n = new Date(fechaNacimiento + 'T12:00:00Z')
  let edad = en.getUTCFullYear() - n.getUTCFullYear()
  const m = en.getUTCMonth() - n.getUTCMonth()
  if (m < 0 || (m === 0 && en.getUTCDate() < n.getUTCDate())) edad--
  return edad
}
