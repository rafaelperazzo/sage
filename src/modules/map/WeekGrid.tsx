import { useEffect, useState } from 'react'
import type { Alocacao, ReservaPontual } from '../../types'
import { DIAS, HORAS, LIMITES } from '../../constants/salas'
import { buildGridMatrix, markFreeSlots, isAlocacaoAgora, formatFreeRange, dataISO } from './gridUtils'
import { reservasNoBloco } from './reservasPontuaisUtils'
import { AllocationCell } from './AllocationCell'
import { ReservasListModal } from './ReservasListModal'

interface WeekGridProps {
  alocacoes: Alocacao[]
  isAdmin: boolean
  onCellClick: (alocacao: Alocacao) => void
  onEmptyCellClick?: (dia: string, hora: string) => void
  // Reservas pontuais futuras da sala, exibidas nas células sem alocação.
  reservas?: ReservaPontual[]
  onReservaClick?: (reserva: ReservaPontual) => void
  // Pode editar o intervalo inicio–fim? Ausente = vale `isAdmin` para todos os
  // horários (admins com janela de turno só editam dentro dela).
  canEditSlot?: (inicio: string, fim: string) => boolean
}

const DIA_SHORT: Record<string, string> = {
  SEGUNDA: 'Seg',
  'TERÇA': 'Ter',
  QUARTA: 'Qua',
  QUINTA: 'Qui',
  SEXTA: 'Sex',
  'SÁBADO': 'Sáb',
}

// SAGE Map exibe apenas os dias úteis (segunda a sexta); sábado fica de fora da grade.
const DIAS_GRADE = DIAS.filter((dia) => dia !== 'SÁBADO')

export function WeekGrid({
  alocacoes,
  isAdmin,
  onCellClick,
  onEmptyCellClick,
  reservas = [],
  onReservaClick,
  canEditSlot,
}: WeekGridProps) {
  const podeEditar = (inicio: string, fim: string) => (canEditSlot ? canEditSlot(inicio, fim) : isAdmin)
  // Célula vazia: cria a partir de `hora`, ocupando ao menos o primeiro bloco.
  const podeCriarEm = (hora: string) => podeEditar(hora, LIMITES[LIMITES.indexOf(hora) + 1] ?? hora)
  const matrix = markFreeSlots(buildGridMatrix(alocacoes))

  // Bloco cujas reservas estão abertas no modal de lista.
  const [listaAberta, setListaAberta] = useState<{ dia: string; inicio: string; fim: string } | null>(null)

  // Só reservas de hoje em diante (a página pode ficar aberta após a meia-noite).
  function reservasFuturasNoBloco(dia: string, inicio: string, fim: string) {
    const hoje = dataISO()
    return reservasNoBloco(reservas, dia, inicio, fim).filter((r) => r.data >= hoje)
  }

  function renderReservas(dia: string, inicio: string, rowSpan: number) {
    const fim = LIMITES[LIMITES.indexOf(inicio) + rowSpan] ?? inicio
    const total = reservasFuturasNoBloco(dia, inicio, fim).length
    if (total === 0) return null
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          setListaAberta({ dia, inicio, fim })
        }}
        className="mt-1 block w-full text-[11px] font-semibold px-1.5 py-0.5 rounded border border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-200 transition-colors"
      >
        VER RESERVAS ({total})
      </button>
    )
  }

  // Atualiza a cada minuto para manter o destaque de "aula em andamento" correto.
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 shadow-sm">
      <table className="w-full border-collapse text-sm min-w-[640px]">
        <thead>
          <tr className="bg-gray-50">
            <th className="border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-500 w-16 text-center">
              Hora
            </th>
            {DIAS_GRADE.map((dia) => (
              <th
                key={dia}
                className="border border-gray-200 px-2 py-2 text-xs font-semibold text-gray-700 text-center"
              >
                {DIA_SHORT[dia] ?? dia}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {HORAS.map((hora) => (
            <tr key={hora}>
              <td className="border border-gray-200 px-2 py-1 text-xs text-gray-400 text-center whitespace-nowrap bg-gray-50 font-mono">
                {hora}
              </td>
              {DIAS_GRADE.map((dia) => {
                const cell = matrix[hora]?.[dia]
                if (!cell) return null
                if (cell.type === 'skip') return null
                if (cell.type === 'allocation') {
                  return (
                    <AllocationCell
                      key={dia}
                      alocacao={cell.alocacao}
                      rowSpan={cell.rowSpan}
                      isAdmin={podeEditar(cell.alocacao.inicio, cell.alocacao.fim)}
                      isNow={isAlocacaoAgora(cell.alocacao, now)}
                      onClick={onCellClick}
                    />
                  )
                }
                if (cell.type === 'free') {
                  return (
                    <td
                      key={dia}
                      rowSpan={cell.rowSpan}
                      className={`border border-cyan-200 bg-cyan-50 px-2 py-1 align-top text-center ${
                        podeCriarEm(hora)
                          ? 'cursor-pointer hover:bg-cyan-100 transition-colors'
                          : ''
                      }`}
                      onClick={() => podeCriarEm(hora) && onEmptyCellClick?.(dia, hora)}
                    >
                      <div className="text-xs font-medium text-cyan-700">LIVRE</div>
                      <div className="text-[11px] text-cyan-600">
                        {formatFreeRange(cell.hora, cell.rowSpan)}
                      </div>
                      {renderReservas(dia, cell.hora, cell.rowSpan)}
                    </td>
                  )
                }
                // Empty cell (ex: horário de almoço 12:00–13:00)
                return (
                  <td
                    key={dia}
                    className={`border border-gray-100 px-2 py-1 align-top ${
                      podeCriarEm(hora)
                        ? 'cursor-pointer hover:bg-blue-50 transition-colors'
                        : ''
                    }`}
                    onClick={() => podeCriarEm(hora) && onEmptyCellClick?.(dia, hora)}
                  >
                    {renderReservas(dia, hora, 1)}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {listaAberta && (
        <ReservasListModal
          dia={listaAberta.dia}
          reservas={reservasFuturasNoBloco(listaAberta.dia, listaAberta.inicio, listaAberta.fim)}
          onSelect={(r) => {
            setListaAberta(null)
            onReservaClick?.(r)
          }}
          onClose={() => setListaAberta(null)}
        />
      )}
    </div>
  )
}
