// src/components/RelatoriosGestao.tsx

/**
 * @file RelatoriosGestao.tsx
 * @description Relatórios de atendimentos e prestação de contas.
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Download, FileSpreadsheet, RefreshCw, Filter } from 'lucide-react';
import { apiService, BackendSinteseRelatorioResponse } from '../services/api';
import { PageHeader } from './ui/PageHeader';
import { Alert, EmptyState, LoadingState } from './ui/FeedbackStates';

const MESES_LABEL = [
  { key: 'jan', label: 'Jan' },
  { key: 'fev', label: 'Fev' },
  { key: 'mar', label: 'Mar' },
  { key: 'abr', label: 'Abr' },
  { key: 'mai', label: 'Mai' },
  { key: 'jun', label: 'Jun' },
  { key: 'jul', label: 'Jul' },
  { key: 'ago', label: 'Ago' },
  { key: 'set', label: 'Set' },
  { key: 'out', label: 'Out' },
  { key: 'nov', label: 'Nov' },
  { key: 'dez', label: 'Dez' },
];

const getAvailableYears = (): number[] => {
  const currentYear = new Date().getFullYear();
  const years: number[] = [];
  for (let i = 5; i >= 0; i--) {
    years.push(currentYear - i);
  }
  years.push(currentYear + 1);
  return years;
};

export const RelatoriosGestao = () => {
  const availableYears = useMemo(() => getAvailableYears(), []);
  const defaultYear = new Date().getFullYear();

  const [anoReferencia, setAnoReferencia] = useState<string>(String(defaultYear));
  const [sinteseData, setSinteseData] = useState<BackendSinteseRelatorioResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isExportingCSV, setIsExportingCSV] = useState<boolean>(false);
  const [isExportingPDF, setIsExportingPDF] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [filterOncologico, setFilterOncologico] = useState<boolean | null>(null);

  const fetchSintese = async (anoStr: string) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const anoNum = parseInt(anoStr, 10);
      const data = await apiService.fetchSinteseRelatorio(anoNum, filterOncologico ?? undefined);
      if (!data) {
        throw new Error('Não foi possível carregar os dados para o ano selecionado.');
      }
      setSinteseData(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro de comunicação com o servidor.';
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchSintese(anoReferencia);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anoReferencia, filterOncologico]);

  const handleExportCSV = async () => {
    setIsExportingCSV(true);
    try {
      await apiService.downloadRelatorioCSV(parseInt(anoReferencia, 10));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao exportar CSV.';
      alert(message);
    } finally {
      setIsExportingCSV(false);
    }
  };

  const handleExportPDF = async () => {
    setIsExportingPDF(true);
    try {
      await apiService.downloadRelatorioPDF(parseInt(anoReferencia, 10));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao exportar PDF.';
      alert(message);
    } finally {
      setIsExportingPDF(false);
    }
  };

  return (
    <div className="bg-brand-bg-card rounded-2xl shadow-sm border border-brand-border overflow-hidden">
      <div className="border-b border-brand-border p-6 bg-brand-primary-light">
        <PageHeader
          title="Atendimentos realizados"
          description="Acompanhe a quantidade de atendimentos por mês e tipo de procedimento."
          actions={(
            <button
              type="button"
              onClick={() => void fetchSintese(anoReferencia)}
              className="p-2.5 text-brand-text-secondary hover:text-brand-primary bg-brand-bg-card border border-brand-border rounded-xl hover:bg-brand-primary-light transition cursor-pointer"
              title="Atualizar"
              aria-label="Atualizar"
            >
              <RefreshCw
                className={`w-4 h-4 ${isLoading ? 'animate-spin text-brand-text-accent' : ''}`}
                aria-hidden="true"
              />
            </button>
          )}
        />
      </div>

      <div className="p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
          <div className="flex items-center gap-3">
            <label className="text-sm font-bold text-brand-text-secondary">Ano:</label>
            <select
              value={anoReferencia}
              onChange={(e) => setAnoReferencia(e.target.value)}
              className="border border-brand-border rounded-xl px-4 py-2 text-sm font-bold text-brand-primary bg-brand-bg-card focus:ring-2 focus:ring-brand-accent-strong/20 outline-none cursor-pointer"
            >
              {availableYears.map((year) => (
                <option key={year} value={String(year)}>
                  {year}{year === defaultYear ? ' (atual)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-brand-primary-light rounded-xl border border-brand-border">
              <Filter className="w-4 h-4 text-brand-text-secondary" aria-hidden="true" />
              <span className="text-xs font-medium text-brand-text-secondary">Filtro:</span>
              <label className="flex items-center gap-1.5 text-xs font-medium text-brand-text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={filterOncologico === true}
                  onChange={() => setFilterOncologico(filterOncologico === true ? null : true)}
                  className="accent-brand-primary w-3.5 h-3.5 rounded"
                />
                Oncológicos
              </label>
              <label className="flex items-center gap-1.5 text-xs font-medium text-brand-text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={filterOncologico === false}
                  onChange={() => setFilterOncologico(filterOncologico === false ? null : false)}
                  className="accent-brand-primary w-3.5 h-3.5 rounded"
                />
                Não oncológicos
              </label>
              {filterOncologico !== null && (
                <button
                  onClick={() => setFilterOncologico(null)}
                  className="text-[10px] text-brand-text-accent hover:underline font-medium"
                >
                  Limpar
                </button>
              )}
            </div>

            <button
              onClick={handleExportCSV}
              disabled={isExportingCSV || isLoading}
              className="flex items-center gap-2 px-4 py-2.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold hover:bg-emerald-100 transition disabled:opacity-50 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              {isExportingCSV ? 'Gerando...' : 'CSV'}
            </button>

            <button
              onClick={handleExportPDF}
              disabled={isExportingPDF || isLoading}
              className="flex items-center gap-2 px-4 py-2.5 bg-brand-accent-light text-brand-text-accent border border-brand-accent-border rounded-xl text-xs font-bold hover:bg-brand-accent/10 transition disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              {isExportingPDF ? 'Gerando...' : 'PDF'}
            </button>
          </div>
        </div>

        {errorMessage && (
          <div className="mb-6">
            <Alert variant="error" title="Erro ao carregar" onRetry={() => void fetchSintese(anoReferencia)}>
              {errorMessage}
            </Alert>
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-brand-border">
          <table className="w-full text-xs text-left text-brand-text-secondary">
            <thead className="text-[11px] font-bold text-brand-text-secondary uppercase bg-brand-primary-light border-b border-brand-border">
              <tr>
                <th className="px-4 py-3 min-w-[180px]">Procedimento</th>
                {MESES_LABEL.map(m => (
                  <th key={m.key} className="px-3 py-3 text-center">{m.label}</th>
                ))}
                <th className="px-4 py-3 text-center text-brand-primary">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-border">
              {isLoading ? (
                <tr>
                  <td colSpan={14}><LoadingState label="Carregando..." compact /></td>
                </tr>
              ) : !sinteseData?.dados?.length ? (
                <tr>
                  <td colSpan={14} className="p-4">
                    <EmptyState
                      title="Nenhum atendimento registrado"
                      description={`Para o ano de ${anoReferencia}${filterOncologico !== null ? ' com o filtro aplicado' : ''}.`}
                    />
                  </td>
                </tr>
              ) : (
                sinteseData.dados.map((row) => (
                  <tr key={row.procedimento_id} className="hover:bg-brand-primary-light transition-colors">
                    <td className="px-4 py-3 font-bold text-brand-primary">{row.procedimento_nome}</td>
                    {MESES_LABEL.map(m => {
                      const val = row.meses?.[m.key as keyof typeof row.meses] || 0;
                      return (
                        <td
                          key={m.key}
                          className={`px-3 py-3 text-center ${
                            val > 0 ? 'font-semibold text-brand-text-primary' : 'text-brand-text-secondary opacity-60'
                          }`}
                        >
                          {val > 0 ? val : '-'}
                        </td>
                      );
                    })}
                    <td className="px-4 py-3 text-center font-bold text-brand-text-accent bg-brand-accent-light/50">
                      {row.total_procedimento}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {sinteseData?.totais_mensais && (
              <tfoot className="bg-brand-primary-light font-bold text-brand-primary border-t-2 border-brand-border">
                <tr>
                  <td className="px-4 py-3 uppercase">Total</td>
                  {MESES_LABEL.map(m => {
                    const val = sinteseData.totais_mensais?.[m.key as keyof typeof sinteseData.totais_mensais] || 0;
                    return (
                      <td key={m.key} className="px-3 py-3 text-center">
                        {val > 0 ? val : '-'}
                      </td>
                    );
                  })}
                  <td className="px-4 py-3 text-center text-brand-text-accent text-sm">
                    {sinteseData.total_geral_ano}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {filterOncologico !== null && (
          <div className="mt-4 text-xs text-brand-text-secondary flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-brand-accent" aria-hidden="true" />
            Filtro: <strong>{filterOncologico ? 'Oncológicos' : 'Não oncológicos'}</strong>
            <button
              onClick={() => setFilterOncologico(null)}
              className="text-brand-text-accent hover:underline font-medium"
            >
              Remover
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default RelatoriosGestao;