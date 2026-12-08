## 🏛️ Visão Geral da Arquitetura

A aplicação foi desenvolvida em **React com TypeScript**, utilizando uma arquitetura modular baseada em serviços para integração com um backend em **Python/Flask**.

### Componentes Chave

1. **`apiService` (`api.ts`)**: Camada central de comunicação com a API RESTful. Gerencia autenticação via JWT, pré-cadastros rápidos, controle de agendamentos e sincronização do prontuário.


2. **`DailyQueueSystem` (`DailyQueueSystem.tsx`)**: Fila diária operacional. Permite registrar chamadas, controlar presença (`confirmado`, `em_atendimento`, `faltou`) e executar a **Triagem/Evolução Clínica** para gravar diretamente no prontuário.


3. **`AppointmentSystem` (`AppointmentSystem.tsx`)**: Sistema de agendamento em grade semanal. Suporta cadastro automático de pacientes não cadastradas (pré-cadastro parcial) e aplica políticas LGPD omitindo campos sensíveis para perfis de Atendente.


4. **`PatientRegistration` (`PatientRegistration.tsx`)**: Módulo de gestão unificada de assistidas. Suporta tanto o fluxo rápido/parcial quanto o fluxo completo com validação rígida (Cartão SUS/CNS, Endereço completo) para consolidar prontuários pós-triagem.



---

## 🔄 Fluxo de Dados e Integração dos Módulos

```
                               ┌───────────────────────────┐
                               │   Atendimento / Recepção  │
                               └─────────────┬─────────────┘
                                             │
                                             ▼
                               ┌───────────────────────────┐
                               │     AppointmentSystem     │
                               │  (Marcação / Pré-cadastro)│
                               └─────────────┬─────────────┘
                                             │
                                             ▼
                               ┌───────────────────────────┐
                               │      apiService (POST)    │
                               │   /agendamentos/ /pacientes│
                               └─────────────┬─────────────┘
                                             │
                       ┌─────────────────────┴─────────────────────┐
                       ▼                                           ▼
         ┌───────────────────────────┐               ┌───────────────────────────┐
         │     DailyQueueSystem      │               │    PatientRegistration    │
         │  (Fila Diária & Triagem)  │               │   (Dossiê / Complemento)  │
         └─────────────┬─────────────┘               └───────────────────────────┘
                       │
                       ▼
         ┌───────────────────────────┐
         │  Prontuário / Evolução    │
         └───────────────────────────┘

```

### 1. Marcação de Agendamento & Pré-cadastro Automático

* Ao tentar agendar uma paciente que não possui `paciente_id`, a função `createAgendamento` no `apiService` executa automaticamente o pré-cadastro via `createPatient` com a flag `cadastro_parcial: true`.


* O número do ID é limpo e higienizado antes de vincular à consulta.



### 2. Triagem e Evolução Clínica na Fila Diária

* No `DailyQueueSystem`, quando a paciente muda para `em_atendimento` ou `realizado`, o operador pode abrir a modal de **Triagem Clínica**.


* Ao salvar, a evolução é gravada em `/pacientes/{id}/prontuario` por meio de `saveProntuarioAndCompleteRegistration` e o status do agendamento é alterado para `realizado`.



### 3. Complementação de Cadastro & LGPD

* Em `PatientRegistration`, a atendente ou enfermeira consegue visualizar no topo a lista de **Triagem Agenda** (pré-cadastros pendentes de complementação).


* A consolidação exige o preenchimento de endereço e CNS para transformar o registro parcial em um prontuário completo e regularizado no sistema.


* **Segurança / LGPD:** Perfis do tipo `Atendente` possuem travas de interface que ocultam/bloqueiam a edição de notas clínicas e histórico de queixas da paciente.



---

## 🛠️ Pontos Fortes do Código

* **Resiliência de Rotas:** O `apiService` implementa rotas fallback com `/` no final para mitigar divergências de rotas do Flask.


* **Tratamento de Dados Sanitizados:** Limpeza contínua de caracteres não numéricos em campos estratégicos (`CPF`, `Telefone`, `IDs com prefixos estáticos`).


* **Experiência do Usuário (UX):** Feedback visual com estados de carregamento, modais com animações e componentes interativos baseados no Lucide React.