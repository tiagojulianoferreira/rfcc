# Documento Orientador: Transição de Processos de Negócio para Engenharia de Software

Este documento estabelece o fluxo metodológico para traduzir o mapeamento de processos (proveniente da engenharia de processos e gestão) em especificações técnicas prontas para o desenvolvimento de software.

O objetivo é garantir que a riqueza do mapeamento de negócio não se perca e seja convertida com precisão em artefatos convencionais de análise e projeto de sistemas.

---

## 1. Do Processo ao Código: A Matriz de Tradução

Antes de iniciar os diagramas técnicos, a equipe de análise deve mapear os elementos do processo atual para os seus respectivos correspondentes no universo de software:

| Elemento da Gestão (BPMN / Processo) | Correspondente na Engenharia de Software |
| --- | --- |
| **Atores / Raias (Swimlanes)** | Usuários, Perfis de Acesso (`@requer_perfil_db`), Sistema ou APIs Externas.

 |
| **Tarefas / Atividades** | Casos de Uso, Endpoints da API (Rotas `POST`, `GET`, etc.).

 |
| **Decisões (Gateways / Losangos)** | Regras de Negócio, Validações (Ex: verificar duplicidade de CPF ou consistência de datas).

 |
| **Documentos / Formulários Físicos** | Modelos de Dados (Entidades do Banco), DTOs (Data Transfer Objects), Payloads JSON.

 |

---

## 2. Passo a Passo do Processo de Análise

### Passo 2.1: Identificação de Atores e Fronteiras do Sistema

O analista deve isolar o que será automatizado pelo software e quem interagirá com ele.

* **Ação:** Ler as raias do mapeamento de processos. Cada raia que executa uma ação no sistema vira um Ator.
* **Instrumento de Projeto:** **Diagrama de Casos de Uso (UML)**.
* *Objetivo:* Mostrar o escopo do sistema de forma macro. Os atores disparam os casos de uso (ex: "Cadastrar Paciente", "Alocar Horário no Caderno").


### Passo 2.2: Detalhamento do Fluxo e Interações Dinâmicas

Processos lineares ou com muitas decisões paralelas precisam ter sua lógica de execução detalhada no nível técnico.

* **Ação:** Mapear a sequência exata de chamadas que ocorrem quando uma ação é disparada na interface até chegar ao banco de dados.
* **Instrumentos de Projeto:**
* **Diagrama de Atividades (UML):** Excelente para substituir fluxogramas complexos de negócio, focando em validações de sistema, caminhos de erro e exceções (ex: formato de data inválido, token expirado).


* **Diagrama de Sequência (UML):** Crucial para o desenvolvedor. Mostra a interação cronológica entre os componentes (Componente Front-end $\rightarrow$ Controlador/Rotas API $\rightarrow$ Decorador de Autenticação $\rightarrow$ Modelo/Banco de Dados).





### Passo 2.3: Modelagem Estrutural e Persistência

Os dados que tramitam nos formulários de processo e planilhas de controle precisam ser estruturados e normalizados.

* **Ação:** Identificar todos os substantivos e documentos do processo (ex: Ficha de Inscrição, Caderno de Agenda, Especialidade, Prontuário).


* **Instrumentos de Projeto:**
* **Diagrama de Classes / Modelo Entidade-Relacionamento (DER):** Definição das tabelas, chaves primárias, chaves estrangeiras e a cardinalidade dos relacionamentos (ex: Usuário 1:N Paciente; Especialista N:N Especialidade).


* *Diretriz Técnica:* Traduzir os tipos de dados para tipos equivalentes no banco (ex: `db.String`, `db.Integer`, `db.Date`, `db.Boolean`).





### Passo 2.4: Engenharia de Requisitos Funcionais e Não-Funcionais

Documentação descritiva e formal que servirá de contrato para a equipe de testes (QA) e desenvolvimento.

* **Requisitos Funcionais (RF):** O que o sistema deve fazer. Devem ser escritos sob a ótica de funcionalidades testáveis.
* *Exemplo:* RF-001: O sistema deve permitir o cadastro de especialidades informando nome, área de atuação e regras opcionais de recorrência.


* **Requisitos Não-Funcionais (RNF):** Restrições técnicas, desempenho, segurança e usabilidade.
* *Exemplo:* RNF-001: Todas as rotas de modificação de dados devem validar o perfil do usuário diretamente no banco antes de concluir a operação (Segurança).





---

## 3. Estruturação dos Artefatos de Entrega (Do Rascunho à Issue)

Para que a transição ocorra sem ruídos, cada funcionalidade mapeada deve gerar um pacote fechado contendo:

```
[Mapeamento de Processo] 
         │
         ▼
[Especificação de Requisitos] ──► (Casos de Uso, Regras de Negócio, Payloads JSON)
         │
         ▼
[Modelagem UML / Dados] ───────► (Diagrama de Sequência, MER/DER)
         │
         ▼
[Issue de Desenvolvimento] ────► (Critérios de Aceite e Tarefas Técnicas)

```

1. **Dicionário de Dados / Contratos de API:** Definição clara do formato de entrada e saída (Payloads JSON), contendo os campos obrigatórios, tipos e exemplos reais para acelerar a criação de mocks pelo front-end.


2. **Regras de Negócio Isoladas (RN):** Destacar validações cruciais que impedem o prosseguimento do fluxo.
* *Exemplo:* RN-01: Não permitir o cadastro de duas entidades com o mesmo identificador único (ex: CPF duplicado).


3. **Critérios de Aceite (Gherkin ou Checklists):** Expressar o comportamento esperado do sistema para que o desenvolvedor saiba exatamente quando a tarefa está concluída (ex: "Dado que sou uma Coordenadora, quando tento acessar a rota X, o sistema deve permitir o acesso").