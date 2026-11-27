import { describe, it, expect } from 'vitest'
import { horariosDeFim, horariosDeInicio, janelaDoModulo, limitarFim, normalizarHora, podeEditar, temPapelNoModulo, temPermissaoTotal } from './permissoes'
import { HORAS, LIMITES } from '../constants/salas'
import type { AdminRole } from './permissoes'

const geral: AdminRole = { module: 'all', hora_inicio: null, hora_fim: null }
const rural: AdminRole = { module: 'rural', hora_inicio: null, hora_fim: null }
const mapManha: AdminRole = { module: 'map', hora_inicio: '07:00', hora_fim: '12:00' }

describe('normalizarHora', () => {
  it('reduz o "HH:MM:SS" do Postgres para "HH:MM"', () => {
    expect(normalizarHora('07:00:00')).toBe('07:00')
    expect(normalizarHora(null)).toBeNull()
  })
})

describe('temPapelNoModulo', () => {
  it('"all" vale para qualquer módulo', () => {
    expect(temPapelNoModulo([geral], 'map')).toBe(true)
    expect(temPapelNoModulo([geral], 'auditorio')).toBe(true)
  })

  it('papel de um módulo não vale para outro', () => {
    expect(temPapelNoModulo([rural], 'map')).toBe(false)
    expect(temPapelNoModulo([mapManha], 'rural')).toBe(false)
  })

  it('papel com janela de turno ainda conta como admin do módulo', () => {
    expect(temPapelNoModulo([mapManha], 'map')).toBe(true)
  })
})

describe('temPermissaoTotal', () => {
  it('só o papel "all" sem janela de turno tem permissão total', () => {
    expect(temPermissaoTotal([geral])).toBe(true)
    expect(temPermissaoTotal([rural, mapManha])).toBe(false)
    expect(temPermissaoTotal([{ module: 'all', hora_inicio: '07:00', hora_fim: '12:00' }])).toBe(false)
    expect(temPermissaoTotal([])).toBe(false)
  })
})

describe('podeEditar', () => {
  it('sem restrição de turno, edita qualquer horário e registros sem horário', () => {
    expect(podeEditar([geral], 'map', '20:10', '21:50')).toBe(true)
    expect(podeEditar([geral], 'map')).toBe(true)
  })

  it('com janela, edita só o que cabe inteiro nela', () => {
    expect(podeEditar([mapManha], 'map', '07:00', '12:00')).toBe(true)
    expect(podeEditar([mapManha], 'map', '08:00', '10:00')).toBe(true)
    expect(podeEditar([mapManha], 'map', '14:00', '16:00')).toBe(false)
  })

  it('intervalo que atravessa o fim da janela é recusado', () => {
    expect(podeEditar([mapManha], 'map', '08:00', '14:00')).toBe(false)
  })

  it('com janela, não edita registros sem horário (ex: infraestrutura)', () => {
    expect(podeEditar([mapManha], 'map')).toBe(false)
  })

  it('basta um papel que permita', () => {
    const semJanela: AdminRole = { module: 'map', hora_inicio: null, hora_fim: null }
    expect(podeEditar([mapManha, semJanela], 'map', '14:00', '16:00')).toBe(true)
  })

  it('sem papel no módulo, não edita nada', () => {
    expect(podeEditar([rural], 'map', '08:00', '10:00')).toBe(false)
    expect(podeEditar([], 'map', '08:00', '10:00')).toBe(false)
  })
})

describe('janelaDoModulo', () => {
  it('devolve a janela de quem só tem papel restrito', () => {
    expect(janelaDoModulo([mapManha], 'map')).toEqual({ inicio: '07:00', fim: '12:00' })
  })

  it('sem restrição (ou sem papel) não há janela', () => {
    expect(janelaDoModulo([geral], 'map')).toBeNull()
    expect(janelaDoModulo([mapManha, geral], 'map')).toBeNull()
    expect(janelaDoModulo([], 'map')).toBeNull()
  })
})

describe('opções de horário dos formulários', () => {
  const manha = { inicio: '07:00', fim: '12:00' }

  it('com janela, Início vai de 07:00 a 11:00 e Fim de 08:00 a 12:00', () => {
    expect(horariosDeInicio(HORAS, manha)).toEqual(['07:00', '08:00', '09:00', '10:00', '11:00'])
    expect(horariosDeFim(LIMITES.slice(1), manha)).toEqual(['08:00', '09:00', '10:00', '11:00', '12:00'])
  })

  it('sem janela, as listas ficam completas', () => {
    expect(horariosDeInicio(HORAS, null)).toEqual(HORAS)
    expect(horariosDeFim(LIMITES.slice(1), undefined)).toEqual(LIMITES.slice(1))
  })

  it('limitarFim encurta só o que passa da janela', () => {
    expect(limitarFim('13:00', manha)).toBe('12:00')
    expect(limitarFim('10:00', manha)).toBe('10:00')
    expect(limitarFim('16:00', null)).toBe('16:00')
  })
})
