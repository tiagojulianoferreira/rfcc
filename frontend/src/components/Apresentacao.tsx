/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ShieldCheck,
  Users,
  FileSpreadsheet,
  ChevronLeft,
  Clock,
  Check,
  X,
  Award,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Logo } from './Logo';

interface ApresentacaoProps {
  onBack?: () => void;
}

type ExplainModule = 'seguranca' | 'atendimento' | 'assistencia';

export const Apresentacao: React.FC<ApresentacaoProps> = ({ onBack }) => {
  const [activeExplainModule, setActiveExplainModule] = useState<ExplainModule | null>(null);

  const toggleExplainModule = (moduleKey: ExplainModule) => {
    setActiveExplainModule((current) => (current === moduleKey ? null : moduleKey));
  };

  return (
    <div className="min-h-screen bg-brand-bg-page text-brand-text-primary font-sans selection:bg-brand-accent/20 selection:text-brand-text-accent">
      <div className="bg-brand-bg-card/80 backdrop-blur-md sticky top-0 z-40 border-b border-brand-border py-3 px-6 md:px-8 shadow-sm">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Logo showText={false} className="h-9" />
            <div className="hidden sm:block text-left">
              <p className="text-xs font-black text-brand-primary leading-none uppercase">
                Rede Feminina
              </p>
              <p className="text-[10px] text-brand-text-accent font-bold tracking-wider uppercase">
                Tubarão/SC · IFSC
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] bg-brand-accent-light text-brand-text-accent px-3 py-1 rounded-full font-bold uppercase tracking-wider border border-brand-accent-border">
              Software Livre
            </span>
            {onBack && (
              <button
                onClick={onBack}
                className="flex items-center gap-1 bg-brand-primary-light hover:bg-brand-accent-light text-brand-text-primary px-3.5 py-1.5 rounded-xl text-xs font-bold transition border border-brand-border cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                <span>Voltar</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <section className="relative overflow-hidden py-16 md:py-20 bg-gradient-to-b from-brand-accent-light via-brand-bg-page to-brand-bg-page border-b border-brand-border">
        <div className="max-w-5xl mx-auto px-4 text-center relative z-10 space-y-6">
          <div className="inline-flex items-center gap-2 bg-brand-bg-card border border-brand-accent-border rounded-full py-1.5 px-4 shadow-sm">
            <Award className="w-4 h-4 text-brand-text-accent" aria-hidden="true" />
            <span className="text-[10px] font-black uppercase text-brand-primary tracking-widest">
              Bem Público Digital · IFSC
            </span>
          </div>

          <h1 className="text-3xl md:text-5xl font-black text-brand-text-primary tracking-tight leading-tight">
            Sistema de Gestão da{' '}
            <span className="text-brand-text-accent">Rede Feminina</span>
          </h1>

          <p className="text-sm md:text-base text-brand-text-secondary max-w-3xl mx-auto leading-relaxed">
            Organizando o acolhimento e o registro de exames preventivos, apoiando o trabalho das
            voluntárias e fortalecendo a saúde da mulher em Tubarão.
          </p>

          <div className="p-6 bg-brand-bg-card/95 rounded-2xl border border-brand-accent-border shadow-xl max-w-3xl mx-auto text-left relative">
            <div className="absolute top-0 left-6 -translate-y-1/2 bg-brand-primary text-brand-accent text-[9px] font-bold px-3 py-1 rounded-full uppercase tracking-widest">
              Sobre o sistema
            </div>
            <p className="text-xs md:text-sm text-brand-text-secondary leading-relaxed pt-2">
              Desenvolvido em parceria com o{' '}
              <strong className="text-brand-text-primary">IFSC Câmpus Tubarão</strong> para digitalizar
              e simplificar o atendimento na Rede Feminina de Combate ao Câncer.
            </p>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 py-16 md:py-20 grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12">
        <div className="bg-brand-bg-card rounded-3xl border border-brand-accent-border shadow-sm p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="w-12 h-12 bg-brand-accent-light text-brand-text-accent rounded-2xl flex items-center justify-center border border-brand-accent-border">
              <Clock className="w-6 h-6" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-bold text-brand-text-primary">O desafio</h2>
            <p className="text-xs md:text-sm text-brand-text-secondary leading-relaxed">
              O controle operacional em fichas de papel ou planilhas gerava lentidão, duplicidade de
              cadastros e horas de trabalho manual para consolidar dados de prestação de contas.
            </p>
          </div>
          <div className="border-t border-brand-border pt-4 text-[10px] uppercase font-mono tracking-wider font-extrabold text-brand-text-secondary">
            Diagnóstico das rotinas
          </div>
        </div>

        <div className="bg-gradient-to-br from-brand-primary to-brand-primary-hover rounded-3xl shadow-lg p-8 flex flex-col justify-between space-y-6 text-white/90">
          <div className="space-y-4">
            <div className="w-12 h-12 bg-white/10 text-brand-accent rounded-2xl flex items-center justify-center border border-white/20">
              <ShieldCheck className="w-6 h-6" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-bold text-white">A solução</h2>
            <p className="text-xs md:text-sm text-white/80 leading-relaxed">
              Uma aplicação integrada que centraliza desde a recepção até o prontuário, garantindo
              dados consistentes, respeito à LGPD e relatórios prontos para o SUS.
            </p>
          </div>
          <div className="border-t border-white/10 pt-4 text-[10px] uppercase font-mono tracking-wider font-extrabold text-brand-accent">
            Inovação aplicada
          </div>
        </div>
      </section>

      <section className="bg-brand-accent-light border-y border-brand-border py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 space-y-12">
          <div className="text-center space-y-3">
            <span className="text-[10px] tracking-widest font-black uppercase text-brand-primary">
              Transformação
            </span>
            <h2 className="text-2xl md:text-4xl font-extrabold text-brand-text-primary">
              O que muda com o sistema?
            </h2>
            <p className="text-xs md:text-sm text-brand-text-secondary max-w-xl mx-auto">
              Compare o antes e o depois no dia a dia da recepção e atendimento.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                title: 'Recepção',
                before: 'Fichas de papel, busca manual por nome',
                after: 'Busca instantânea por nome ou CPF',
              },
              {
                title: 'Fila do dia',
                before: 'Ordem anotada em bloco',
                after: 'Painel digital com ordem e tempo de espera',
              },
              {
                title: 'Coleta de exames',
                before: 'Formulários manuais com rasuras',
                after: 'Formulários digitais com validação',
              },
              {
                title: 'Prestação de contas',
                before: 'Dias de trabalho manual',
                after: 'Relatórios gerados em segundos',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="bg-brand-bg-card rounded-2xl border border-brand-accent-border p-6 shadow-sm space-y-4"
              >
                <span className="text-[10px] font-black text-brand-primary uppercase tracking-wider">
                  {item.title}
                </span>
                <div className="space-y-2">
                  <div className="bg-rose-50/60 rounded-xl p-3 border border-rose-100">
                    <div className="flex gap-1.5 items-center text-rose-800 text-xs font-bold mb-1">
                      <X className="w-4 h-4 text-rose-500" aria-hidden="true" /> Antes
                    </div>
                    <p className="text-[11px] text-brand-text-secondary">{item.before}</p>
                  </div>
                  <div className="bg-emerald-50/60 rounded-xl p-3 border border-emerald-100">
                    <div className="flex gap-1.5 items-center text-emerald-800 text-xs font-bold mb-1">
                      <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" /> Depois
                    </div>
                    <p className="text-[11px] text-brand-text-secondary">{item.after}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-brand-bg-card py-16 md:py-20 border-b border-brand-border">
        <div className="max-w-7xl mx-auto px-4 space-y-12">
          <div className="text-center space-y-3">
            <span className="text-[10px] tracking-widest font-black uppercase text-brand-text-accent">
              Funcionalidades
            </span>
            <h2 className="text-2xl md:text-4xl font-extrabold text-brand-text-primary">
              Módulos do sistema
            </h2>
            <p className="text-xs md:text-sm text-brand-text-secondary max-w-lg mx-auto">
              Clique em cada módulo para entender suas funcionalidades.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                key: 'seguranca' as const,
                icon: <ShieldCheck className="w-6 h-6" aria-hidden="true" />,
                title: 'Segurança e LGPD',
                description: 'Perfis de acesso, auditoria e proteção de dados conforme a LGPD.',
              },
              {
                key: 'atendimento' as const,
                icon: <Users className="w-6 h-6" aria-hidden="true" />,
                title: 'Recepção e Fila',
                description: 'Acolhimento ágil e organização da fila de atendimento.',
              },
              {
                key: 'assistencia' as const,
                icon: <FileSpreadsheet className="w-6 h-6" aria-hidden="true" />,
                title: 'Prontuário e Laudos',
                description: 'Registro clínico e emissão de laudos conforme padrão SUS.',
              },
            ].map((modulo) => (
              <button
                type="button"
                key={modulo.key}
                onClick={() => toggleExplainModule(modulo.key)}
                className={`text-left p-6 rounded-2xl border cursor-pointer transition duration-300 flex flex-col justify-between space-y-4 ${
                  activeExplainModule === modulo.key
                    ? 'border-brand-accent-strong bg-brand-accent-light/60 shadow-sm'
                    : 'bg-brand-bg-card border-brand-border hover:border-brand-accent-border hover:shadow-sm'
                }`}
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 bg-brand-accent-light text-brand-text-accent rounded-xl flex items-center justify-center border border-brand-accent-border">
                    {modulo.icon}
                  </div>
                  <h3 className="text-lg font-bold text-brand-text-primary flex items-center justify-between">
                    {modulo.title}
                    {activeExplainModule === modulo.key ? (
                      <ChevronUp className="w-4 h-4 text-brand-text-accent" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-brand-text-secondary" aria-hidden="true" />
                    )}
                  </h3>
                  <p className="text-xs text-brand-text-secondary">{modulo.description}</p>
                </div>
                <div className="text-[9px] font-mono font-bold uppercase text-brand-text-accent">
                  Clique para detalhes
                </div>
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            {activeExplainModule && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div className="bg-brand-accent-light rounded-2xl border border-brand-accent-border p-6 md:p-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h4 className="text-lg font-bold text-brand-text-primary mb-3">
                        {activeExplainModule === 'seguranca' && 'Segurança e LGPD'}
                        {activeExplainModule === 'atendimento' && 'Recepção e Fila'}
                        {activeExplainModule === 'assistencia' && 'Prontuário e Laudos'}
                      </h4>
                      <ul className="space-y-2 text-sm text-brand-text-secondary">
                        {(activeExplainModule === 'seguranca'
                          ? [
                              'Logs de auditoria: registro de todas as ações',
                              'Controle de acesso: perfis hierárquicos',
                              'Proteção de dados: conformidade com LGPD',
                            ]
                          : activeExplainModule === 'atendimento'
                          ? [
                              'Busca inteligente: por CPF, nome ou CNS',
                              'Painel da fila: ordem e tempo de espera',
                              'Prevenção de duplicidade: validação de CPF',
                            ]
                          : [
                              'Formulários clínicos: Papanicolau e mastologia',
                              'Raça/cor: registro conforme padrão SUS',
                              'Indicadores: completude e consolidação',
                            ]
                        ).map((item) => (
                          <li key={item} className="flex gap-2 items-start">
                            <span className="w-1.5 h-1.5 bg-brand-accent-strong rounded-full mt-1.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="bg-brand-primary text-white rounded-xl p-5 border border-brand-primary-hover font-mono text-[11px] leading-relaxed space-y-2">
                      <span className="text-brand-accent font-extrabold text-[9px] uppercase tracking-wider">
                        Schema
                      </span>
                      <p>{'{'}</p>
                      <p>  "module": "{activeExplainModule}",</p>
                      <p>  "status": "ativo",</p>
                      <p>  "version": "1.0.0"</p>
                      <p>{'}'}</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 py-16 md:py-20 grid grid-cols-1 lg:grid-cols-5 gap-12 items-center">
        <div className="lg:col-span-3 space-y-6">
          <div className="inline-flex items-center gap-1.5 bg-brand-accent-light text-brand-text-accent rounded-full px-3 py-1 text-[10px] font-black uppercase border border-brand-accent-border">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-accent-strong" />
            Software Livre
          </div>

          <h2 className="text-2xl md:text-4xl font-extrabold text-brand-text-primary tracking-tight">
            Licenciamento <span className="text-brand-text-accent">GNU AGPLv3</span>
          </h2>

          <p className="text-sm text-brand-text-secondary leading-relaxed">
            O sistema é distribuído sob a licença GNU AGPLv3, garantindo transparência, auditoria e
            impedindo apropriação comercial privada.
          </p>

          <p className="text-sm text-brand-text-secondary leading-relaxed">
            Qualquer instituição pode usar e melhorar o sistema, desde que compartilhe as melhorias de
            volta com a comunidade.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-4">
            <div className="p-4 bg-brand-primary-light border border-brand-border rounded-2xl">
              <span className="text-[10px] font-black uppercase tracking-wider text-brand-primary">
                Backend
              </span>
              <span className="block text-lg font-black text-brand-text-primary mt-1">
                Python + Flask
              </span>
            </div>
            <div className="p-4 bg-brand-primary-light border border-brand-border rounded-2xl">
              <span className="text-[10px] font-black uppercase tracking-wider text-brand-text-accent">
                Frontend
              </span>
              <span className="block text-lg font-black text-brand-text-primary mt-1">
                React + Tailwind
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 bg-gradient-to-br from-brand-primary to-brand-primary-hover text-white rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
          <div className="border-b border-white/10 pb-4">
            <span className="text-brand-accent text-[9px] uppercase tracking-widest font-mono">
              Propriedades Técnicas
            </span>
            <h4 className="text-md font-bold text-white mt-1">Garantias de Engenharia</h4>
          </div>
          <div className="space-y-3 font-mono text-[11px] text-white/80">
            <div className="flex justify-between border-b border-white/5 pb-2">
              <span className="text-white/60">Pilha:</span>
              <span className="text-white font-semibold">Flask + React</span>
            </div>
            <div className="flex justify-between border-b border-white/5 pb-2">
              <span className="text-white/60">Banco:</span>
              <span className="text-white font-semibold">SQLite / PostgreSQL</span>
            </div>
            <div className="flex justify-between border-b border-white/5 pb-2">
              <span className="text-white/60">Arquitetura:</span>
              <span className="text-white font-semibold">API RESTful / SPA</span>
            </div>
            <div className="flex justify-between border-b border-white/5 pb-2">
              <span className="text-white/60">Privacidade:</span>
              <span className="text-emerald-300 font-extrabold">LGPD</span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/60">Licença:</span>
              <span className="text-brand-accent font-bold">GNU AGPLv3</span>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-brand-accent-light border-t border-brand-border py-16">
        <div className="max-w-5xl mx-auto px-4 text-center space-y-10">
          <div className="space-y-3">
            <span className="text-[10px] font-black uppercase text-brand-text-accent tracking-widest">
              Realização
            </span>
            <h2 className="text-2xl md:text-3xl font-extrabold text-brand-text-primary">Equipe</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
            {[
              {
                initials: 'TR',
                name: 'Profª Dra. Thaisa Rodrigues',
                role: 'Orientadora',
                description: 'Docente do IFSC, coordenação do projeto',
              },
              {
                initials: 'TC',
                name: 'Thais Sa Claudino',
                role: 'Bolsista',
                description: 'Desenvolvimento front-end e usabilidade',
              },
              {
                initials: 'TF',
                name: 'Tiago Juliano Ferreira',
                role: 'TI',
                description: 'Infraestrutura e API Flask',
              },
            ].map((member) => (
              <div
                key={member.initials}
                className="bg-brand-bg-card p-5 rounded-2xl border border-brand-accent-border shadow-sm space-y-3"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-brand-accent-light text-brand-primary rounded-full flex items-center justify-center font-bold font-mono border border-brand-accent-border">
                    {member.initials}
                  </div>
                  <div>
                    <h4 className="text-xs font-black text-brand-text-primary uppercase">
                      {member.name}
                    </h4>
                    <span className="text-[8px] text-brand-text-accent font-extrabold uppercase tracking-wider">
                      {member.role}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-brand-text-secondary leading-relaxed">
                  {member.description}
                </p>
              </div>
            ))}
          </div>

          <div className="pt-6 border-t border-brand-border flex flex-col sm:flex-row justify-center items-center gap-6 text-brand-text-secondary">
            <div className="flex items-center gap-2">
              <Logo className="h-8 opacity-70" showText={false} />
              <span className="text-xs font-black uppercase text-brand-primary">RFCC Tubarão</span>
            </div>
            <div className="h-4 w-px bg-brand-border hidden sm:block" />
            <div className="flex items-center gap-1.5 text-xs text-brand-primary font-bold">
              <span className="text-brand-text-accent">IFSC</span>
              <span>Câmpus Tubarão</span>
            </div>
          </div>

          {onBack && (
            <button
              onClick={onBack}
              className="py-3 px-8 bg-brand-primary hover:bg-brand-primary-hover text-white text-xs font-bold uppercase tracking-wider rounded-xl transition inline-flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              Voltar
            </button>
          )}
        </div>
      </section>

      <footer className="bg-slate-900 text-brand-text-secondary text-center py-6 border-t border-slate-800 text-[11px]">
        <p className="max-w-xl mx-auto px-4 leading-normal">
          © {new Date().getFullYear()} IFSC & RFCC Tubarão-SC. Código aberto sob GNU AGPLv3.
        </p>
      </footer>
    </div>
  );
};

export default Apresentacao;