// Períodos letivos no formato "AAAA.S" (S = 1 ou 2), como em "2026.2".
// O banco aplica o mesmo formato (check em periodos_letivos.periodo).

const FORMATO_PERIODO = /^\d{4}\.[12]$/

export function periodoValido(periodo: string): boolean {
  return FORMATO_PERIODO.test(periodo)
}

// Período seguinte ao informado: 2026.1 → 2026.2, 2026.2 → 2027.1.
export function proximoPeriodo(periodo: string): string {
  if (!periodoValido(periodo)) {
    const ano = new Date().getFullYear()
    return `${ano}.1`
  }
  const [ano, semestre] = periodo.split('.').map(Number) as [number, number]
  return semestre === 1 ? `${ano}.2` : `${ano + 1}.1`
}

// Une listas de períodos, sem repetição, em ordem crescente.
export function unirPeriodos(...listas: string[][]): string[] {
  return Array.from(new Set(listas.flat().filter(Boolean))).sort()
}
