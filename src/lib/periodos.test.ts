import { describe, it, expect } from 'vitest'
import { periodoValido, proximoPeriodo, unirPeriodos } from './periodos'

describe('periodoValido', () => {
  it('aceita AAAA.1 e AAAA.2', () => {
    expect(periodoValido('2026.1')).toBe(true)
    expect(periodoValido('2027.2')).toBe(true)
  })

  it('recusa semestre diferente de 1 ou 2 e formatos livres', () => {
    expect(periodoValido('2026.3')).toBe(false)
    expect(periodoValido('2026')).toBe(false)
    expect(periodoValido('26.1')).toBe(false)
    expect(periodoValido(' 2026.1')).toBe(false)
    expect(periodoValido('')).toBe(false)
  })
})

describe('proximoPeriodo', () => {
  it('avança do primeiro para o segundo semestre do mesmo ano', () => {
    expect(proximoPeriodo('2026.1')).toBe('2026.2')
  })

  it('avança do segundo semestre para o primeiro do ano seguinte', () => {
    expect(proximoPeriodo('2026.2')).toBe('2027.1')
  })

  it('sem período válido, sugere o primeiro semestre do ano atual', () => {
    expect(proximoPeriodo('')).toBe(`${new Date().getFullYear()}.1`)
  })
})

describe('unirPeriodos', () => {
  it('une, remove repetidos e vazios e ordena', () => {
    expect(unirPeriodos(['2026.2', '2026.1'], ['2027.1', '2026.2', ''])).toEqual(['2026.1', '2026.2', '2027.1'])
  })
})
