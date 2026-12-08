// src/components/modals/DossiePacienteModal/hooks/useDossieData.ts

/**
 * @file useDossieData.ts
 * @description Hook para gerenciar os dados do dossiê da paciente.
 * 
 * 🔄 ATUALIZAÇÕES (2026):
 * - Mensagens mais curtas e diretas
 * - Remoção de textos genéricos
 * - Logs condicionais para desenvolvimento (import.meta.env.DEV)
 * - Melhor organização do código com seções claras
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { UserRegistration } from '../../../../types';
import { apiService } from '../../../../services/api';
import { maskCEP, maskPhone, formatToDateInput } from '../../../../utils/masks';
import { CadastralFormData } from '../../../PatientCadastralForm';
import { DEFAULT_TEMPLATES } from '../constants';
import { HistoricoItem, PreventivoItem, TemplateProntuarioItem } from '../types';

// ============================================================================
// INTERFACE DO HOOK
// ============================================================================

interface UseDossieDataProps {
  paciente: UserRegistration | null;
  pacienteIdClean: number;
  isOpen: boolean;
  isClinico: boolean;
  agendamentoId?: number | null;
  showToast: (message: string, type?: 'success' | 'error') => void;
  onSuccessRefresh?: () => void;
}

// ============================================================================
// HOOK PRINCIPAL
// ============================================================================

export const useDossieData = ({
  paciente,
  pacienteIdClean,
  isOpen,
  isClinico,
  agendamentoId,
  showToast,
  onSuccessRefresh,
}: UseDossieDataProps) => {
  // ==========================================================================
  // ESTADOS CLÍNICOS
  // ==========================================================================

  const [historicoProntuario, setHistoricoProntuario] = useState<HistoricoItem[]>([]);
  const [procedimentosDisponiveis, setProcedimentosDisponiveis] = useState<any[]>([]);
  const [procedimentosSelecionados, setProcedimentosSelecionados] = useState<number[]>([]);
  const [descricaoClinica, setDescricaoClinica] = useState('');
  const [dataNascimentoForm, setDataNascimentoForm] = useState('');
  const [isLoadingProntuario, setIsLoadingProntuario] = useState(false);
  const [isSubmittingProntuario, setIsSubmittingProntuario] = useState(false);

  // ==========================================================================
  // ESTADOS DE TEMPLATES
  // ==========================================================================

  const [templates, setTemplates] = useState<TemplateProntuarioItem[]>(DEFAULT_TEMPLATES);
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(1);
  const [dadosDinamicos, setDadosDinamicos] = useState<Record<string, any>>({});
  const [procedimentosCarregados, setProcedimentosCarregados] = useState(false);

  // ==========================================================================
  // ESTADOS DE PREVENTIVOS
  // ==========================================================================

  const [historicoPreventivos, setHistoricoPreventivos] = useState<PreventivoItem[]>([]);
  const [isLoadingPreventivos, setIsLoadingPreventivos] = useState(false);

  // ==========================================================================
  // ESTADOS DE AGENDAMENTOS
  // ==========================================================================

  const [agendamentosPaciente, setAgendamentosPaciente] = useState<any[]>([]);
  const [isLoadingAgendamentos, setIsLoadingAgendamentos] = useState(false);
  const [agendamentosError, setAgendamentosError] = useState<string | null>(null);

  // ==========================================================================
  // ESTADOS CADASTRAIS
  // ==========================================================================

  const [cadastralData, setCadastralData] = useState<CadastralFormData>({
    nome: '',
    cpf: '',
    telefone: '',
    cns: '',
    rua: '',
    numero: '',
    bairro: '',
    cidade: 'Tubarão',
    estado: 'SC',
    cep: '',
    dataNascimento: '',
    sexo: 'Feminino',
    raca_cor: 'Não Declarada',
  });
  const [isSubmittingCadastral, setIsSubmittingCadastral] = useState(false);

  // ==========================================================================
  // NOVOS CAMPOS (SUS)
  // ==========================================================================

  const [dataAtendimento, setDataAtendimento] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [pacienteOncologico, setPacienteOncologico] = useState<boolean>(false);

  // ==========================================================================
  // COMPUTED
  // ==========================================================================

  const currentTemplate = useMemo(() => {
    return templates.find((t) => t.id === selectedTemplateId) || templates[0] || null;
  }, [templates, selectedTemplateId]);

  // ==========================================================================
  // FUNÇÕES AUXILIARES
  // ==========================================================================

  const resetFormulario = () => {
    setDescricaoClinica('');
    setProcedimentosSelecionados([]);
    setDadosDinamicos({});
  };

  // ==========================================================================
  // SINCRONIZAÇÃO INICIAL
  // ==========================================================================

  useEffect(() => {
    if (isOpen && paciente) {
      const birthDateFormatted = formatToDateInput(
        paciente.birthDate || (paciente as any).data_nascimento
      );
      setDataNascimentoForm(birthDateFormatted);

      setCadastralData({
        nome: paciente.name || '',
        cpf: paciente.cpf || '',
        telefone: maskPhone(paciente.phone || ''),
        cns: paciente.cns || '',
        rua: paciente.address?.split(',')[0] || '',
        numero: paciente.number || '',
        bairro: paciente.neighborhood || '',
        cidade: paciente.city || 'Tubarão',
        estado: paciente.state || 'SC',
        cep: maskCEP(paciente.cep || ''),
        dataNascimento: birthDateFormatted,
        sexo: (paciente as any).sexo || (paciente as any).gender || 'Feminino',
        raca_cor: (paciente as any).raca_cor || (paciente as any).raceColor || 'Não Declarada',
      });

      setDataAtendimento(new Date().toISOString().split('T')[0]);
      setPacienteOncologico(false);

      // Carregar dados do agendamento se existir
      if (agendamentoId && apiService.getAtendimentoPorAgendamento) {
        apiService
          .getAtendimentoPorAgendamento(agendamentoId)
          .then((atendimentoExistente) => {
            if (atendimentoExistente) {
              setDescricaoClinica(atendimentoExistente.descricao_clinica || '');
              setProcedimentosSelecionados(atendimentoExistente.procedimentos_ids || []);
              setDadosDinamicos(atendimentoExistente.dados_dinamicos || {});
              if (atendimentoExistente.template_id) {
                setSelectedTemplateId(atendimentoExistente.template_id);
              }
              if (atendimentoExistente.data_atendimento) {
                setDataAtendimento(atendimentoExistente.data_atendimento);
              }
              if (atendimentoExistente.paciente_oncologico !== undefined) {
                setPacienteOncologico(atendimentoExistente.paciente_oncologico);
              }
            } else {
              resetFormulario();
            }
          })
          .catch(() => resetFormulario());
      } else {
        resetFormulario();
      }
    }
  }, [isOpen, paciente?.id, agendamentoId]);

  // ==========================================================================
  // CARREGAR PROCEDIMENTOS E TEMPLATES
  // ==========================================================================

  useEffect(() => {
    if (isOpen && isClinico && !procedimentosCarregados) {
      Promise.all([
        apiService.fetchProcedimentos?.().catch(() => []),
        apiService.fetchTemplates?.().catch(() => []),
      ])
        .then(([procs, tList]) => {
          if (procs && procs.length > 0) setProcedimentosDisponiveis(procs);
          if (tList && tList.length > 0) {
            setTemplates(tList);
            setSelectedTemplateId((prev) => prev ?? tList[0].id);
          }
        })
        .finally(() => {
          setProcedimentosCarregados(true);
        });
    }
  }, [isOpen, isClinico, procedimentosCarregados]);

  // ==========================================================================
  // CARREGAR DADOS POR ABA
  // ==========================================================================

  const loadDossieData = useCallback(
    async (activeTab: string) => {
      if (!isOpen || !pacienteIdClean) return;

      if (activeTab === 'atendimento' && isClinico) {
        setIsLoadingProntuario(true);
        setAgendamentosError(null);
        Promise.all([
          apiService.getProntuarioHistory(pacienteIdClean),
          apiService.fetchAgendamentosByPaciente?.(String(paciente?.id)),
        ])
          .then(([dataProntuario, dataAgendamentos]) => {
            setHistoricoProntuario((dataProntuario?.historico_clinico as HistoricoItem[]) || []);
            if (dataAgendamentos) setAgendamentosPaciente(dataAgendamentos as any);
          })
          .catch((err) => {
            setAgendamentosError(
              err instanceof Error
                ? err.message
                : 'Não foi possível carregar os agendamentos desta paciente.'
            );
            if (import.meta.env.DEV) {
              console.error('Erro ao carregar histórico:', err);
            }
          })
          .finally(() => setIsLoadingProntuario(false));
      }

      if (activeTab === 'laudos' && isClinico) {
        setIsLoadingPreventivos(true);
        apiService
          .fetchHistoricoPreventivos?.(pacienteIdClean)
          .then((data) => setHistoricoPreventivos(data || []))
          .catch((err) => {
            if (import.meta.env.DEV) {
              console.error('Erro ao carregar preventivos:', err);
            }
          })
          .finally(() => setIsLoadingPreventivos(false));
      }

      if (activeTab === 'agendamentos' && isClinico && pacienteIdClean) {
        setIsLoadingAgendamentos(true);
        setAgendamentosError(null);
        apiService
          .fetchAgendamentosByPaciente?.(pacienteIdClean)
          .then((data) => {
            if (data) setAgendamentosPaciente(data as any);
          })
          .catch((err) => {
            setAgendamentosError(
              err instanceof Error
                ? err.message
                : 'Não foi possível carregar os agendamentos desta paciente.'
            );
            if (import.meta.env.DEV) {
              console.error('Erro ao carregar agendamentos:', err);
            }
          })
          .finally(() => setIsLoadingAgendamentos(false));
      }
    },
    [isOpen, pacienteIdClean, isClinico, paciente?.id]
  );

  // ==========================================================================
  // HANDLERS - FORMULÁRIO DINÂMICO
  // ==========================================================================

  const handleDynamicFieldChange = (fieldId: string, value: any) => {
    setDadosDinamicos((prev) => ({ ...prev, [fieldId]: value }));
  };

  // ==========================================================================
  // HANDLERS - SALVAR PRONTUÁRIO
  // ==========================================================================

  const handleSalvarProntuario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paciente) return;

    const temDescricao = descricaoClinica.trim().length > 0;
    const temProcedimentos = procedimentosSelecionados.length > 0;
    const temDadosDinamicos = Object.keys(dadosDinamicos).some((key) => {
      const val = dadosDinamicos[key];
      return Array.isArray(val) ? val.length > 0 : String(val).trim().length > 0;
    });

    // ✅ Mensagem mais curta
    if (!temDescricao && !temProcedimentos && !temDadosDinamicos) {
      showToast('Preencha o formulário ou selecione um procedimento.', 'error');
      return;
    }

    // ✅ Mensagem mais curta
    if (paciente.isPartial && !dataNascimentoForm) {
      showToast('Informe a data de nascimento.', 'error');
      return;
    }

    setIsSubmittingProntuario(true);

    try {
      const payload = {
        descricao_clinica: descricaoClinica,
        procedimentos_ids: procedimentosSelecionados,
        dados_dinamicos: dadosDinamicos,
        agendamento_id: agendamentoId,
        template_id: selectedTemplateId,
        data_atendimento: dataAtendimento,
        paciente_oncologico: pacienteOncologico,
        ...(paciente.isPartial
          ? {
              data_nascimento: dataNascimentoForm,
              telefone: cadastralData.telefone.replace(/\D/g, ''),
            }
          : {}),
      };

      const res = await apiService.saveProntuarioAndCompleteRegistration(pacienteIdClean, payload);

      if (res && res.success !== false) {
        // ✅ Mensagem mais curta
        showToast(res.msg || 'Atendimento salvo!', 'success');
        setDescricaoClinica('');
        setProcedimentosSelecionados([]);
        setDadosDinamicos({});

        const dataHist = await apiService.getProntuarioHistory(pacienteIdClean);
        if (dataHist) setHistoricoProntuario((dataHist.historico_clinico as HistoricoItem[]) || []);

        if (onSuccessRefresh) onSuccessRefresh();
      } else {
        showToast(res?.error || res?.msg || 'Erro ao salvar atendimento.', 'error');
      }
    } catch (err) {
      // ✅ Log condicional
      if (import.meta.env.DEV) {
        console.error('Erro ao salvar atendimento:', err);
      }
      // ✅ Mensagem mais curta
      showToast('Erro de comunicação.', 'error');
    } finally {
      setIsSubmittingProntuario(false);
    }
  };

  // ==========================================================================
  // HANDLERS - SALVAR CADASTRO
  // ==========================================================================

  const handleSalvarCadastral = async () => {
    if (!paciente) return;

    setIsSubmittingCadastral(true);

    try {
      const payload = {
        nome: cadastralData.nome,
        cpf: cadastralData.cpf,
        telefone: cadastralData.telefone.replace(/\D/g, ''),
        cns: cadastralData.cns,
        rua: cadastralData.rua,
        numero: cadastralData.numero,
        bairro: cadastralData.bairro,
        cidade: cadastralData.cidade,
        estado: cadastralData.estado,
        cep: cadastralData.cep.replace(/\D/g, ''),
        data_nascimento: cadastralData.dataNascimento || dataNascimentoForm || null,
        cadastro_parcial: false,
        sexo: cadastralData.sexo || 'Feminino',
        raca_cor: cadastralData.raca_cor || 'Não Declarada',
      };

      const res = await apiService.updatePatient(String(paciente.id), payload);
      if (res.success) {
        // ✅ Mensagem mais curta
        showToast('Dados atualizados!', 'success');
        if (onSuccessRefresh) onSuccessRefresh();
      } else {
        // ✅ Mensagem mais curta
        showToast(res.error || 'Erro ao atualizar.', 'error');
      }
    } catch (err) {
      // ✅ Log condicional
      if (import.meta.env.DEV) {
        console.error('Erro ao atualizar cadastro:', err);
      }
      // ✅ Mensagem mais curta
      showToast('Erro de comunicação.', 'error');
    } finally {
      setIsSubmittingCadastral(false);
    }
  };

  // ==========================================================================
  // HANDLERS - REFRESH AGENDAMENTOS
  // ==========================================================================

  const refreshAgendamentos = useCallback(() => {
    if (pacienteIdClean) {
      apiService
        .fetchAgendamentosByPaciente?.(pacienteIdClean)
        .then((data) => {
          if (data) setAgendamentosPaciente(data as any);
        })
        .catch((err) => {
          if (import.meta.env.DEV) {
            console.error('Erro ao recarregar agendamentos:', err);
          }
        });
    }
  }, [pacienteIdClean]);

  // ==========================================================================
  // RETORNO DO HOOK
  // ==========================================================================

  return {
    // Dados
    historicoProntuario,
    procedimentosDisponiveis,
    procedimentosSelecionados,
    setProcedimentosSelecionados,
    descricaoClinica,
    setDescricaoClinica,
    dataNascimentoForm,
    setDataNascimentoForm,
    isLoadingProntuario,
    isSubmittingProntuario,
    templates,
    selectedTemplateId,
    setSelectedTemplateId,
    dadosDinamicos,
    cadastralData,
    setCadastralData,
    isSubmittingCadastral,
    historicoPreventivos,
    isLoadingPreventivos,
    agendamentosPaciente,
    isLoadingAgendamentos,
    agendamentosError,
    setAgendamentosPaciente,
    dataAtendimento,
    setDataAtendimento,
    pacienteOncologico,
    setPacienteOncologico,
    currentTemplate,
    // Handlers
    handleDynamicFieldChange,
    handleSalvarProntuario,
    handleSalvarCadastral,
    loadDossieData,
    refreshAgendamentos,
  };
};

export default useDossieData;
