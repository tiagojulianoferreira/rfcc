// src/components/features/UsuariosGestao.tsx

/**
 * @file UsuariosGestao.tsx
 * @description Gestão de usuários do sistema e profissionais.
 *
 * Acessibilidade:
 * - Modais de edição e histórico usam ModalShell, que aplica focus trap,
 *   restauração de foco, Escape e bloqueio de rolagem.
 * - Os anúncios de sucesso são publicados na região global via useAnnounce.
 * - Botões de ícone isolados têm aria-label.
 * - Inputs têm rótulo associado por wrapping de <label>.
 */

import React, {
  FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  CheckCircle2,
  ShieldCheck,
  ShieldOff,
  UserPlus,
  Users,
  UserX,
  Stethoscope,
  Loader2,
  UserCog,
  Phone,
  FileText,
  AlertCircle,
  Info,
  Edit2,
  Clock,
  X,
  History,
  RefreshCw,
  Search,
} from 'lucide-react';
import { apiService, BackendUser } from '../../services/api';
import { Alert, EmptyState, LoadingState } from '../ui/FeedbackStates';
import { PageHeader } from '../ui/PageHeader';
import { ModalShell } from '../ui/ModalShell';
import { useAnnounce } from '../ui/LiveRegion';
import { UserUpdateData, UserHistory, RFCCPerfil } from '../../types';
import { useSpecialties } from '../../context/SpecialtiesContext';

const PERFIS = ['Coordenadora', 'Enfermeira', 'Atendente', 'Profissional'] as const;
type PerfilAcesso = typeof PERFIS[number];

const CATEGORIAS_PROFISSIONAIS = [
  { value: 'MEDICO', label: 'Médico(a)' },
  { value: 'ENFERMEIRO', label: 'Enfermeiro(a)' },
  { value: 'FISIOTERAPEUTA', label: 'Fisioterapeuta' },
  { value: 'PSICOLOGO', label: 'Psicólogo(a)' },
  { value: 'NUTRICIONISTA', label: 'Nutricionista' },
  { value: 'FONOAUDIOLOGO', label: 'Fonoaudiólogo(a)' },
  { value: 'TERAPEUTA_OCUPACIONAL', label: 'Terapeuta Ocupacional' },
  { value: 'ASSISTENTE_SOCIAL', label: 'Assistente Social' },
  { value: 'OUTRO', label: 'Outro' },
];

const CONSELHOS_POR_CATEGORIA: Record<string, string> = {
  MEDICO: 'CRM',
  ENFERMEIRO: 'COREN',
  FISIOTERAPEUTA: 'CREFITO',
  PSICOLOGO: 'CRP',
  NUTRICIONISTA: 'CRN',
  FONOAUDIOLOGO: 'CRFa',
  TERAPEUTA_OCUPACIONAL: 'CREFITO',
  ASSISTENTE_SOCIAL: 'CRESS',
};

const PERFIS_CLINICOS = ['Coordenadora', 'Enfermeira', 'Profissional'];

const ACTION_LABELS: Record<string, string> = {
  created: 'Criação',
  updated: 'Atualização',
  activated: 'Reativação',
  deactivated: 'Desativação',
  login_changed: 'Alteração de login',
};

type FormState = {
  nome: string;
  email: string;
  senha: string;
  perfil: PerfilAcesso;
  especialidades: number[];
  categoria_profissional: string;
  telefone_profissional: string;
  registro_conselho: string;
  registro_numero: string;
  registro_uf: string;
  observacoes_profissionais: string;
};

const initialForm: FormState = {
  nome: '',
  email: '',
  senha: '',
  perfil: 'Atendente',
  especialidades: [],
  categoria_profissional: '',
  telefone_profissional: '',
  registro_conselho: '',
  registro_numero: '',
  registro_uf: 'SC',
  observacoes_profissionais: '',
};

const statusClass = (active: boolean) =>
  active
    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
    : 'bg-brand-primary-light text-brand-text-secondary border-brand-border';

const inputClass =
  'mt-1 w-full rounded-xl border border-brand-border bg-brand-bg-page/60 px-4 py-2.5 text-sm text-brand-text-primary focus:border-brand-accent-strong focus:outline-none focus:ring-2 focus:ring-brand-accent-strong/20 transition';

export const UsuariosGestao: React.FC = () => {
  const [usuarios, setUsuarios] = useState<BackendUser[]>([]);
  const [form, setForm] = useState<FormState>(initialForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    specialties: especialidades,
    isLoading: loadingEspecialidades,
    error: errorEspecialidades,
  } = useSpecialties();

  const [editingUser, setEditingUser] = useState<BackendUser | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState<UserUpdateData>({});
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [userHistory, setUserHistory] = useState<UserHistory[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [showInactive, setShowInactive] = useState(false);
  const [filterPerfil, setFilterPerfil] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const announce = useAnnounce();
  const editModalCloseRef = useRef<HTMLButtonElement>(null);
  const historyModalCloseRef = useRef<HTMLButtonElement>(null);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      setUsuarios(await apiService.fetchVolunteers());
    } catch {
      setErrorMessage('Não foi possível carregar os usuários.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const updateField = <K extends keyof FormState>(field: K, value: FormState[K]) => {
    setForm((current) => {
      const updated = { ...current, [field]: value };
      if (field === 'perfil') {
        const isProfissional = value === 'Profissional';
        if (!isProfissional) {
          updated.categoria_profissional = '';
          updated.telefone_profissional = '';
          updated.registro_conselho = '';
          updated.registro_numero = '';
          updated.registro_uf = 'SC';
          updated.observacoes_profissionais = '';
        }
      }
      if (field === 'categoria_profissional') {
        const conselho = CONSELHOS_POR_CATEGORIA[value as string];
        if (conselho) updated.registro_conselho = conselho;
      }
      return updated;
    });
  };

  const toggleEspecialidade = (id: number) => {
    setForm((current) => ({
      ...current,
      especialidades: current.especialidades.includes(id)
        ? current.especialidades.filter((e) => e !== id)
        : [...current.especialidades, id],
    }));
  };

  const resetForm = () => setForm(initialForm);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);
    setSuccessMessage(null);

    if (!form.nome.trim() || !form.email.trim() || !form.senha) {
      setErrorMessage('Informe nome, e-mail e senha.');
      return;
    }

    const isProfissional = form.perfil === 'Profissional';
    if (isProfissional && !form.categoria_profissional) {
      setErrorMessage('Selecione a categoria profissional.');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        nome: form.nome.trim(),
        email: form.email.trim().toLowerCase(),
        perfil: form.perfil,
        senha: form.senha,
        ativo: true,
        pode_login: !isProfissional,
      };

      if (isProfissional) {
        payload.categoria_profissional = form.categoria_profissional;
        payload.telefone_profissional = form.telefone_profissional || undefined;
        payload.observacoes_profissionais = form.observacoes_profissionais || undefined;
        if (form.registro_conselho && form.registro_numero) {
          payload.registro_conselho = form.registro_conselho;
          payload.registro_numero = form.registro_numero;
          payload.registro_uf = form.registro_uf || 'SC';
        }
      }

      if (form.especialidades.length > 0) {
        payload.especialista_ids = form.especialidades;
      }

      const result = await apiService.createVolunteer(payload as never);

      if (!result.success) {
        setErrorMessage(result.error || 'Não foi possível cadastrar.');
        return;
      }

      resetForm();
      const message = isProfissional
        ? `Profissional cadastrado${form.especialidades.length > 0 ? ` com ${form.especialidades.length} especialidade(s)` : ''}.`
        : 'Usuário cadastrado com login liberado.';
      setSuccessMessage(message);
      announce(message);
      await loadUsers();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erro ao cadastrar.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditUser = (usuario: BackendUser) => {
    setEditingUser(usuario);
    setEditForm({
      nome: usuario.nome,
      email: usuario.email,
      perfil: usuario.perfil as RFCCPerfil,
      ativo: usuario.ativo,
      pode_login: usuario.pode_login,
    });
    setIsEditModalOpen(true);
  };

  const handleSaveEdit = async () => {
    if (!editingUser) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const result = await apiService.updateVolunteer(editingUser.id, editForm);
      if (!result.success) {
        setErrorMessage(result.error || 'Erro ao atualizar.');
        return;
      }
      setSuccessMessage('Usuário atualizado.');
      announce('Usuário atualizado.');
      setIsEditModalOpen(false);
      setEditingUser(null);
      await loadUsers();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erro ao atualizar.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (usuario: BackendUser) => {
    const acao = usuario.ativo ? 'desativar' : 'reativar';
    if (!window.confirm(`Deseja ${acao} a conta de ${usuario.nome}?`)) return;

    setUpdatingId(usuario.id);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      if (usuario.ativo) {
        const result = await apiService.deactivateVolunteer(usuario.id);
        if (!result.success) {
          setErrorMessage(result.error || 'Não foi possível desativar.');
          return;
        }
        setSuccessMessage('Conta desativada.');
        announce('Conta desativada.');
      } else {
        const result = await apiService.reactivateUser(usuario.id);
        if (!result.success) {
          setErrorMessage(result.error || 'Não foi possível reativar.');
          return;
        }
        setSuccessMessage('Conta reativada.');
        announce('Conta reativada.');
      }
      await loadUsers();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erro ao alterar status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleViewHistory = async (usuario: BackendUser) => {
    setUpdatingId(usuario.id);
    setHistoryLoading(true);
    setErrorMessage(null);
    try {
      const history = await apiService.getUserHistory(usuario.id);
      setUserHistory(history);
      setIsHistoryModalOpen(true);
    } catch {
      setErrorMessage('Erro ao carregar histórico.');
    } finally {
      setUpdatingId(null);
      setHistoryLoading(false);
    }
  };

  const handleLoginAccess = async (usuario: BackendUser) => {
    if (!usuario.ativo || updatingId !== null) return;
    const novoEstado = !usuario.pode_login;
    const acao = novoEstado ? 'liberar' : 'revogar';
    if (!window.confirm(`Deseja ${acao} o login de ${usuario.nome}?`)) return;

    setUpdatingId(usuario.id);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const result = await apiService.updateLoginAccess(usuario.id, novoEstado);
      if (!result.success || !result.data) {
        setErrorMessage(result.error || 'Não foi possível atualizar.');
        return;
      }
      setUsuarios((current) =>
        current.map((item) => (item.id === usuario.id ? result.data! : item)),
      );
      const message = novoEstado ? 'Login liberado.' : 'Login revogado.';
      setSuccessMessage(message);
      announce(message);
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredUsuarios = usuarios.filter((usuario) => {
    if (filterPerfil !== 'all' && usuario.perfil !== filterPerfil) return false;
    if (!showInactive && !usuario.ativo) return false;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        usuario.nome.toLowerCase().includes(term) ||
        usuario.email.toLowerCase().includes(term)
      );
    }
    return true;
  });

  const renderEspecialidadesSelect = () => {
    const isClinico = PERFIS_CLINICOS.includes(form.perfil);
    if (!isClinico) return null;

    if (loadingEspecialidades) {
      return (
        <div className="flex items-center gap-2 text-sm text-brand-text-secondary py-1">
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          Carregando...
        </div>
      );
    }
    if (errorEspecialidades) {
      return (
        <div className="text-sm text-rose-700 py-1 flex items-center gap-1">
          <AlertCircle className="w-4 h-4" aria-hidden="true" />
          {errorEspecialidades}
        </div>
      );
    }
    if (especialidades.length === 0) {
      return (
        <div className="text-sm text-amber-800 bg-amber-50 p-2 rounded-lg border border-amber-200 flex items-center gap-2">
          <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Nenhuma especialidade cadastrada.</span>
        </div>
      );
    }

    return (
      <div className="space-y-1.5">
        <label className="block text-sm font-semibold text-brand-text-primary">
          <span className="flex items-center gap-1.5">
            <Stethoscope className="w-4 h-4 text-brand-text-accent" aria-hidden="true" />
            Especialidades
          </span>
        </label>
        <div className="flex flex-wrap gap-1.5">
          {especialidades.map((esp) => {
            const isSelected = form.especialidades.includes(esp.id);
            return (
              <button
                key={esp.id}
                type="button"
                onClick={() => toggleEspecialidade(esp.id)}
                aria-pressed={isSelected}
                className={`px-2.5 py-1 rounded-lg text-sm font-medium transition-all cursor-pointer border ${
                  isSelected
                    ? 'bg-brand-primary text-white border-brand-primary shadow-sm'
                    : 'bg-brand-primary-light text-brand-text-primary border-brand-border hover:bg-brand-accent-light'
                }`}
              >
                {isSelected ? 'Selecionada' : 'Adicionar'}: {esp.nome}
              </button>
            );
          })}
        </div>
        {form.especialidades.length > 0 && (
          <p className="text-sm text-emerald-700">
            {form.especialidades.length} selecionada(s)
          </p>
        )}
      </div>
    );
  };

  const renderCamposProfissionais = () => {
    if (form.perfil !== 'Profissional') return null;

    return (
      <div className="space-y-2 border-t-2 border-brand-accent-border pt-2 mt-1 bg-brand-accent-light/40 p-3 rounded-xl">
        <div className="flex items-center gap-2">
          <UserCog className="w-4 h-4 text-brand-text-accent" aria-hidden="true" />
          <p className="text-sm font-bold text-brand-primary uppercase tracking-wider">
            Dados profissionais
          </p>
          <span className="text-xs bg-brand-accent-light text-brand-text-accent px-2 py-0.5 rounded-full font-medium ml-auto border border-brand-accent-border">
            Obrigatório
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-semibold text-brand-text-primary">Categoria *</label>
            <select
              required
              value={form.categoria_profissional}
              onChange={(e) => updateField('categoria_profissional', e.target.value)}
              className={inputClass.replace('mt-1 ', '')}
            >
              <option value="">Selecione...</option>
              {CATEGORIAS_PROFISSIONAIS.map((cat) => (
                <option key={cat.value} value={cat.value}>{cat.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-brand-text-primary">
              <span className="flex items-center gap-1.5">
                <Phone className="w-4 h-4 text-brand-text-secondary" aria-hidden="true" />
                Telefone
              </span>
            </label>
            <input
              type="text"
              value={form.telefone_profissional}
              onChange={(e) => updateField('telefone_profissional', e.target.value)}
              placeholder="(48) 99999-9999"
              className={inputClass.replace('mt-1 ', '')}
            />
          </div>
        </div>

        <div className="bg-brand-bg-card p-3 rounded-lg border border-brand-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-brand-text-secondary" aria-hidden="true" />
              <p className="text-sm font-bold text-brand-text-primary">Registro</p>
            </div>
            <span className="text-xs text-brand-text-secondary">Opcional</span>
          </div>

          <div className="grid grid-cols-3 gap-2 mt-1.5">
            <input
              type="text"
              value={form.registro_conselho}
              onChange={(e) => updateField('registro_conselho', e.target.value.toUpperCase())}
              placeholder="Conselho"
              className={inputClass.replace('mt-1 ', '')}
            />
            <input
              type="text"
              value={form.registro_numero}
              onChange={(e) => updateField('registro_numero', e.target.value)}
              placeholder="Número"
              className={inputClass.replace('mt-1 ', '')}
            />
            <input
              type="text"
              value={form.registro_uf}
              onChange={(e) => updateField('registro_uf', e.target.value.toUpperCase())}
              placeholder="UF"
              maxLength={2}
              className={inputClass.replace('mt-1 ', '')}
            />
          </div>

          {form.categoria_profissional && CONSELHOS_POR_CATEGORIA[form.categoria_profissional] && (
            <p className="text-sm text-emerald-700 flex items-center gap-1 mt-1">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              Sugerido: <strong>{CONSELHOS_POR_CATEGORIA[form.categoria_profissional]}</strong>
            </p>
          )}
        </div>

        <textarea
          rows={2}
          value={form.observacoes_profissionais}
          onChange={(e) => updateField('observacoes_profissionais', e.target.value)}
          placeholder="Observações sobre a atuação profissional..."
          className={`${inputClass.replace('mt-1 ', '')} resize-none`}
        />
      </div>
    );
  };

  const renderPerfilResumo = () => {
    const isProfissional = form.perfil === 'Profissional';
    const isClinico = PERFIS_CLINICOS.includes(form.perfil);

    const descricoes: Record<PerfilAcesso, { desc: string; cor: string; icone: React.ReactNode }> = {
      Coordenadora: {
        desc: 'Acesso total',
        cor: 'text-purple-700 bg-purple-50 border-purple-200',
        icone: <ShieldCheck className="w-4 h-4 text-purple-600" aria-hidden="true" />,
      },
      Enfermeira: {
        desc: 'Atendimentos e gestão',
        cor: 'text-blue-700 bg-blue-50 border-blue-200',
        icone: <Stethoscope className="w-4 h-4 text-blue-600" aria-hidden="true" />,
      },
      Atendente: {
        desc: 'Recepção e agendamentos',
        cor: 'text-emerald-700 bg-emerald-50 border-emerald-200',
        icone: <Users className="w-4 h-4 text-emerald-600" aria-hidden="true" />,
      },
      Profissional: {
        desc: 'Sem login · Agenda',
        cor: 'text-brand-text-accent bg-brand-accent-light border-brand-accent-border',
        icone: <UserCog className="w-4 h-4 text-brand-text-accent" aria-hidden="true" />,
      },
    };

    const info = descricoes[form.perfil];

    return (
      <div className={`px-3 py-1.5 rounded-lg border ${info.cor} text-sm flex items-center gap-2`}>
        {info.icone}
        <span className="font-bold">{form.perfil}</span>
        <span className="text-brand-text-secondary" aria-hidden="true">•</span>
        <span className="text-brand-text-secondary">{info.desc}</span>
        {isProfissional && (
          <span className="ml-auto text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-medium border border-amber-200">
            Sem login
          </span>
        )}
        {isClinico && !isProfissional && (
          <span className="ml-auto text-xs bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-medium border border-emerald-200">
            Com login
          </span>
        )}
      </div>
    );
  };

  return (
    <section className="space-y-6 h-full flex flex-col w-full" aria-labelledby="usuarios-title">
      <PageHeader
        title="Usuários"
        description="Gerencie contas e profissionais."
        actions={
          <button
            type="button"
            onClick={() => void loadUsers()}
            className="rounded-xl border border-brand-border bg-brand-bg-card px-4 py-2.5 text-sm font-bold text-brand-primary hover:bg-brand-primary-light transition-colors flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Atualizar
          </button>
        }
      />

      <div className="space-y-2 shrink-0">
        {errorMessage && <Alert variant="error" title="Erro">{errorMessage}</Alert>}
        {successMessage && <Alert variant="success" title="Sucesso">{successMessage}</Alert>}
      </div>

      <div className="grid gap-6 flex-1 min-h-0 grid-cols-1 xl:grid-cols-[420px_1fr]">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-brand-border bg-brand-bg-card p-6 shadow-sm overflow-y-auto"
          aria-busy={isSubmitting}
        >
          <div className="border-b border-brand-border pb-3 mb-2">
            <p className="text-xs font-bold uppercase tracking-wide text-brand-text-accent">
              Nova conta
            </p>
            <h2 className="text-lg font-extrabold text-brand-primary">Cadastrar usuário</h2>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div>
              <label className="block text-sm font-semibold text-brand-text-primary">
                Nome completo *
                <input
                  required
                  value={form.nome}
                  onChange={(event) => updateField('nome', event.target.value)}
                  className={inputClass}
                  placeholder="Ex: Maria Silva"
                />
              </label>
            </div>
            <div>
              <label className="block text-sm font-semibold text-brand-text-primary">
                E-mail *
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(event) => updateField('email', event.target.value)}
                  className={inputClass}
                  placeholder="exemplo@saude.com"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-brand-text-primary">
                Senha *
                <input
                  required
                  minLength={8}
                  type="password"
                  value={form.senha}
                  onChange={(event) => updateField('senha', event.target.value)}
                  className={inputClass}
                  placeholder="Mínimo 8 caracteres"
                />
              </label>
            </div>
            <div>
              <label className="block text-sm font-semibold text-brand-text-primary">
                Perfil *
                <select
                  value={form.perfil}
                  onChange={(event) => updateField('perfil', event.target.value as PerfilAcesso)}
                  className={inputClass}
                >
                  {PERFIS.map((perfil) => (
                    <option key={perfil} value={perfil}>
                      {perfil} {perfil === 'Profissional' ? '(sem login)' : ''}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {renderPerfilResumo()}
          {renderEspecialidadesSelect()}
          {renderCamposProfissionais()}

          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-primary-hover disabled:opacity-60"
          >
            <UserPlus size={18} aria-hidden="true" />
            {isSubmitting
              ? 'Cadastrando...'
              : form.perfil === 'Profissional'
              ? 'Cadastrar profissional'
              : 'Cadastrar'}
          </button>
        </form>

        <div className="rounded-2xl border border-brand-border bg-brand-bg-card p-6 shadow-sm flex flex-col min-h-0">
          <div className="flex items-center justify-between mb-4 shrink-0 flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-brand-primary-light p-2.5 text-brand-primary" aria-hidden="true">
                <Users size={20} />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-brand-primary">Contas</h2>
                <p className="text-sm text-brand-text-secondary">
                  {filteredUsuarios.length} usuário(s)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={filterPerfil}
                onChange={(e) => setFilterPerfil(e.target.value)}
                className="text-sm px-3 py-2 rounded-xl border border-brand-border bg-brand-bg-page/60 text-brand-text-primary focus:border-brand-accent-strong focus:outline-none"
                aria-label="Filtrar por perfil"
              >
                <option value="all">Todos</option>
                {PERFIS.map((perfil) => (
                  <option key={perfil} value={perfil}>{perfil}</option>
                ))}
              </select>

              <label className="flex items-center gap-1.5 text-sm font-medium text-brand-text-secondary cursor-pointer whitespace-nowrap px-2">
                <input
                  type="checkbox"
                  checked={showInactive}
                  onChange={(e) => setShowInactive(e.target.checked)}
                  className="accent-brand-primary w-4 h-4 rounded"
                />
                Inativos
              </label>

              <div className="relative w-48">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-brand-text-secondary" aria-hidden="true" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar..."
                  aria-label="Buscar usuário por nome ou e-mail"
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-brand-border bg-brand-bg-page/60 text-brand-text-primary focus:border-brand-accent-strong focus:outline-none"
                />
              </div>
            </div>
          </div>

          {isLoading ? (
            <LoadingState label="Carregando..." compact />
          ) : usuarios.length === 0 ? (
            <EmptyState
              icon={<Users size={32} />}
              title="Nenhum usuário cadastrado"
              description="Cadastre a primeira conta usando o formulário ao lado."
            />
          ) : filteredUsuarios.length === 0 ? (
            <EmptyState
              icon={<Search size={32} />}
              title="Nenhum resultado"
              description="Ajuste os filtros ou a busca."
            />
          ) : (
            <div className="overflow-x-auto flex-1 -mx-2">
              <table className="w-full min-w-[800px] text-sm">
                <caption className="sr-only">Usuários cadastrados</caption>
                <thead>
                  <tr className="border-b border-brand-border text-xs uppercase tracking-wide text-brand-text-secondary">
                    <th scope="col" className="px-4 py-3 text-left">Usuário</th>
                    <th scope="col" className="px-4 py-3 text-left">Perfil</th>
                    <th scope="col" className="px-4 py-3 text-center">Conta</th>
                    <th scope="col" className="px-4 py-3 text-center">Login</th>
                    <th scope="col" className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsuarios.map((usuario) => {
                    const isProfissional = usuario.perfil === 'Profissional';
                    const hasProfessionalData = !!usuario.profissional;

                    return (
                      <tr
                        key={usuario.id}
                        className="border-b border-brand-border last:border-0 hover:bg-brand-primary-light transition-colors"
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex flex-col">
                            <span className="font-semibold text-brand-primary text-sm">
                              {usuario.nome}
                            </span>
                            {isProfissional && (
                              <span className="text-xs bg-brand-accent-light text-brand-text-accent px-2 py-0.5 rounded-full inline-flex items-center gap-1 w-fit mt-0.5 border border-brand-accent-border">
                                <UserCog className="w-3 h-3" aria-hidden="true" />
                                Profissional
                              </span>
                            )}
                            {hasProfessionalData && usuario.profissional?.categoria && (
                              <span className="text-xs text-brand-text-secondary mt-0.5">
                                {usuario.profissional.categoria.nome}
                                {usuario.profissional.registros?.length > 0 && (
                                  <span className="ml-1">
                                    • {usuario.profissional.registros[0].conselho}
                                  </span>
                                )}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-sm text-brand-text-secondary">
                          {usuario.perfil || '—'}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold border ${statusClass(usuario.ativo)}`}
                          >
                            {usuario.ativo && <CheckCircle2 size={14} aria-hidden="true" />}
                            {usuario.ativo ? 'Ativo' : 'Inativo'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          {isProfissional ? (
                            <span className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold bg-brand-primary-light text-brand-text-secondary border border-brand-border">
                              <ShieldOff size={14} aria-hidden="true" />
                              Sem acesso
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold border ${statusClass(usuario.pode_login)}`}
                            >
                              {usuario.pode_login ? (
                                <ShieldCheck size={14} aria-hidden="true" />
                              ) : (
                                <ShieldOff size={14} aria-hidden="true" />
                              )}
                              {usuario.pode_login ? 'Liberado' : 'Bloqueado'}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleEditUser(usuario)}
                              className="p-2 rounded-xl border border-blue-200 text-blue-700 hover:bg-blue-50 transition-colors"
                              title="Editar"
                              aria-label={`Editar ${usuario.nome}`}
                            >
                              <Edit2 size={16} aria-hidden="true" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleActive(usuario)}
                              disabled={updatingId === usuario.id}
                              className={`p-2 rounded-xl border transition-colors ${
                                usuario.ativo
                                  ? 'border-rose-200 text-rose-700 hover:bg-rose-50'
                                  : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                              } disabled:opacity-50`}
                              title={usuario.ativo ? 'Desativar' : 'Reativar'}
                              aria-label={usuario.ativo ? `Desativar ${usuario.nome}` : `Reativar ${usuario.nome}`}
                            >
                              {updatingId === usuario.id ? (
                                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                              ) : usuario.ativo ? (
                                <UserX size={16} aria-hidden="true" />
                              ) : (
                                <UserPlus size={16} aria-hidden="true" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleViewHistory(usuario)}
                              className="p-2 rounded-xl border border-brand-border text-brand-text-secondary hover:bg-brand-primary-light transition-colors"
                              title="Histórico"
                              aria-label={`Ver histórico de ${usuario.nome}`}
                            >
                              <Clock size={16} aria-hidden="true" />
                            </button>

                            {!isProfissional && (
                              <button
                                type="button"
                                disabled={!usuario.ativo || updatingId !== null}
                                onClick={() => void handleLoginAccess(usuario)}
                                className="p-2 rounded-xl border border-blue-200 text-blue-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
                                title={usuario.pode_login ? 'Revogar login' : 'Liberar login'}
                                aria-label={usuario.pode_login ? `Revogar login de ${usuario.nome}` : `Liberar login de ${usuario.nome}`}
                              >
                                {usuario.pode_login ? (
                                  <ShieldOff size={16} aria-hidden="true" />
                                ) : (
                                  <ShieldCheck size={16} aria-hidden="true" />
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {isEditModalOpen && editingUser && (
        <ModalShell
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          titleId="edit-user-modal-title"
          initialFocusRef={editModalCloseRef}
          isBusy={isSubmitting}
          className="max-w-md"
        >
          <div className="max-h-[90vh] overflow-y-auto p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-brand-text-accent">
                  Editar
                </p>
                <h3
                  id="edit-user-modal-title"
                  className="text-lg font-extrabold text-brand-primary"
                >
                  Editar {editingUser.nome}
                </h3>
              </div>
              <button
                ref={editModalCloseRef}
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="rounded-lg p-1 text-brand-text-secondary hover:bg-brand-primary-light"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSaveEdit();
              }}
              className="space-y-4"
              aria-busy={isSubmitting}
            >
              <div className="grid grid-cols-2 gap-4">
                <label className="block text-sm font-semibold text-brand-text-primary">
                  Nome
                  <input
                    type="text"
                    value={editForm.nome || ''}
                    onChange={(e) => setEditForm({ ...editForm, nome: e.target.value })}
                    className={inputClass}
                  />
                </label>
                <label className="block text-sm font-semibold text-brand-text-primary">
                  E-mail
                  <input
                    type="email"
                    value={editForm.email || ''}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className={inputClass}
                  />
                </label>
              </div>

              <label className="block text-sm font-semibold text-brand-text-primary">
                Perfil
                <select
                  value={editForm.perfil || 'Atendente'}
                  onChange={(e) =>
                    setEditForm({ ...editForm, perfil: e.target.value as RFCCPerfil })
                  }
                  className={inputClass}
                >
                  {PERFIS.map((perfil) => (
                    <option key={perfil} value={perfil}>{perfil}</option>
                  ))}
                </select>
              </label>

              <div className="flex items-center gap-6">
                <label className="flex items-center gap-2 text-sm font-medium text-brand-text-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.ativo ?? true}
                    onChange={(e) => setEditForm({ ...editForm, ativo: e.target.checked })}
                    className="accent-brand-primary w-4 h-4 rounded"
                  />
                  Ativo
                </label>
                <label className="flex items-center gap-2 text-sm font-medium text-brand-text-primary cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.pode_login ?? true}
                    onChange={(e) => setEditForm({ ...editForm, pode_login: e.target.checked })}
                    className="accent-brand-primary w-4 h-4 rounded"
                  />
                  Login
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-brand-border">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="rounded-xl border border-brand-border px-4 py-2 text-sm font-bold text-brand-text-secondary hover:bg-brand-primary-light"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-xl bg-brand-primary px-4 py-2 text-sm font-bold text-white hover:bg-brand-primary-hover disabled:opacity-60"
                >
                  {isSubmitting ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </ModalShell>
      )}

      {isHistoryModalOpen && (
        <ModalShell
          isOpen={isHistoryModalOpen}
          onClose={() => setIsHistoryModalOpen(false)}
          titleId="user-history-modal-title"
          initialFocusRef={historyModalCloseRef}
          className="max-w-2xl"
        >
          <div className="max-h-[90vh] overflow-y-auto p-6">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-brand-text-accent">
                  Histórico
                </p>
                <h3
                  id="user-history-modal-title"
                  className="text-lg font-extrabold text-brand-primary"
                >
                  Atividades
                </h3>
              </div>
              <button
                ref={historyModalCloseRef}
                type="button"
                onClick={() => setIsHistoryModalOpen(false)}
                className="rounded-lg p-1 text-brand-text-secondary hover:bg-brand-primary-light"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {historyLoading ? (
              <LoadingState label="Carregando..." compact />
            ) : userHistory.length === 0 ? (
              <EmptyState
                icon={<History className="w-8 h-8" />}
                title="Nenhum registro"
                description="Não há alterações registradas para este usuário."
              />
            ) : (
              <div className="space-y-3 max-h-80 overflow-y-auto">
                {userHistory.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 bg-brand-primary-light rounded-xl border border-brand-border"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-brand-primary">
                        {ACTION_LABELS[item.acao] || item.acao}
                      </span>
                      <span className="text-xs text-brand-text-secondary">
                        {new Date(item.realizado_em).toLocaleString('pt-BR')}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-brand-text-secondary">
                      Por: ID {item.realizado_por_id}
                    </div>
                    {item.dados_anteriores && (
                      <div className="mt-2 text-xs text-brand-text-secondary bg-brand-bg-card p-2 rounded border border-brand-border">
                        <span className="font-medium">Antes:</span>{' '}
                        {Object.entries(item.dados_anteriores).map(([key, value]) => (
                          <span key={key} className="inline-block mr-2">
                            {key}: <span className="font-mono">{String(value)}</span>
                          </span>
                        ))}
                      </div>
                    )}
                    {item.dados_novos && (
                      <div className="mt-1 text-xs text-emerald-700 bg-emerald-50 p-2 rounded border border-emerald-200">
                        <span className="font-medium">Depois:</span>{' '}
                        {Object.entries(item.dados_novos).map(([key, value]) => (
                          <span key={key} className="inline-block mr-2">
                            {key}: <span className="font-mono">{String(value)}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setIsHistoryModalOpen(false)}
                className="rounded-xl border border-brand-border px-4 py-2 text-sm font-bold text-brand-text-secondary hover:bg-brand-primary-light"
              >
                Fechar
              </button>
            </div>
          </div>
        </ModalShell>
      )}
    </section>
  );
};

export default UsuariosGestao;