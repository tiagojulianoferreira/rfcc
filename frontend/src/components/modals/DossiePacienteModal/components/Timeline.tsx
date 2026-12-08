// src/components/modals/DossiePacienteModal/components/Timeline.tsx

import React from 'react';
import { Clock, Stethoscope, Calendar } from 'lucide-react';
import { HistoricoItem } from '../types';
import { BackendAgendamento } from '../../../../services/api';

interface TimelineProps {
  historicoProntuario: HistoricoItem[];
  agendamentosPaciente: BackendAgendamento[];
  isLoading: boolean;
}

export const Timeline: React.FC<TimelineProps> = ({
  historicoProntuario,
  agendamentosPaciente,
  isLoading,
}) => {
  const formatKeyName = (key: string) => {
    return key.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
  };

  const eventos = [...historicoProntuario, ...agendamentosPaciente]
    .map((item) => {
      if ('descricao_clinica' in item) {
        const pront = item as HistoricoItem;
        return {
          id: `pront-${pront.id}`,
          tipo: 'prontuario' as const,
          dataSort: new Date(pront.data_registro),
          dataStr: new Date(pront.data_registro).toLocaleString('pt-BR'),
          titulo: `${pront.profissional_nome}`,
          dados: pront,
        };
      } else {
        const ag = item as BackendAgendamento;
        const dataHoraStr = `${ag.data}T${ag.horario}:00`;
        return {
          id: `ag-${ag.id}`,
          tipo: 'agendamento' as const,
          dataSort: new Date(dataHoraStr),
          dataStr: `${ag.data.split('-').reverse().join('/')} às ${ag.horario}`,
          titulo: ag.especialidade?.nome || 'Atendimento',
          subtitulo: ag.status,
          dados: ag,
        };
      }
    })
    .sort((a, b) => b.dataSort.getTime() - a.dataSort.getTime());

  if (isLoading) {
    return (
      <div className="text-center py-8 text-sm text-slate-400 animate-pulse font-medium">
        Carregando histórico...
      </div>
    );
  }

  if (eventos.length === 0) {
    return (
      <div className="bg-white p-8 text-center text-sm text-slate-400 rounded-2xl italic border border-slate-200">
        Nenhum registro anterior encontrado.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h4 className="text-xs font-black text-slate-500 uppercase tracking-wider flex items-center gap-2">
        <Clock className="w-4 h-4 text-[#1D2E60]" /> Histórico da paciente
      </h4>

      <div className="space-y-4">
        {eventos.map((evento) => (
          <div
            key={evento.id}
            className={`p-5 rounded-2xl border shadow-2xs space-y-3 ${
              evento.tipo === 'prontuario'
                ? 'bg-white border-slate-200'
                : 'bg-slate-50 border-slate-200/80'
            }`}
          >
            <div className="flex justify-between items-center text-sm border-b border-slate-100 pb-3">
              <span className="font-bold text-[#1D2E60] flex items-center gap-2">
                {evento.tipo === 'prontuario' ? (
                  <Stethoscope className="w-4 h-4 text-[#EA4A7A]" />
                ) : (
                  <Calendar className="w-4 h-4 text-slate-500" />
                )}
                {evento.titulo}
              </span>
              <span className="text-xs font-mono text-slate-500 bg-white border px-2.5 py-1 rounded-md">
                {evento.dataStr}
              </span>
            </div>

            {evento.tipo === 'prontuario' && evento.dados && (
              <>
                {evento.dados.dados_dinamicos &&
                  Object.keys(evento.dados.dados_dinamicos).length > 0 && (
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-sm space-y-2">
                      <span className="font-extrabold text-[#1D2E60] block uppercase text-xs tracking-wider">
                        Respostas do formulário
                      </span>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {Object.entries(evento.dados.dados_dinamicos).map(([chave, valor]) => (
                          <div key={chave} className="bg-white p-3 rounded-lg border border-slate-200">
                            <strong className="text-slate-800 block text-xs uppercase font-bold mb-0.5">
                              {formatKeyName(chave)}:
                            </strong>
                            <span className="text-slate-700 font-medium text-sm">
                              {Array.isArray(valor) ? valor.join(', ') : String(valor || '—')}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                {evento.dados.descricao_clinica &&
                  evento.dados.descricao_clinica !==
                    'Atendimento registrado sem observações textuais adicionais.' && (
                    <p className="text-sm text-slate-800 leading-relaxed bg-slate-50/60 p-3 rounded-lg">
                      {evento.dados.descricao_clinica}
                    </p>
                  )}

                {evento.dados.procedimentos && evento.dados.procedimentos.length > 0 && (
                  <div className="flex items-center gap-2 pt-1 flex-wrap">
                    <span className="text-xs font-bold text-slate-500 uppercase">Procedimentos:</span>
                    {evento.dados.procedimentos.map((p: any) => (
                      <span
                        key={p.id}
                        className="text-xs bg-pink-50 text-pink-700 border border-pink-200 px-3 py-1 rounded-lg font-bold"
                      >
                        {p.nome}
                      </span>
                    ))}
                  </div>
                )}
              </>
            )}

            {evento.tipo === 'agendamento' && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">Status: {evento.subtitulo}</span>
                <span
                  className={`font-bold px-2.5 py-0.5 rounded ${
                    evento.dados.status === 'faltou'
                      ? 'bg-red-100 text-red-800'
                      : evento.dados.status === 'realizado'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {String(evento.dados.status).toUpperCase()}
                </span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};