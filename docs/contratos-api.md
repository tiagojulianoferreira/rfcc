Vou estruturar a documentação de contratos. Ela cobre os endpoints que o frontend consome hoje, o formato atual de cada um e o formato alvo. Isso prepara o P1.1 e o P1.3 com uma base única de referência.

## Estrutura proposta

```
docs/
├── contratos-api.md           # Documento principal
├── contratos-api-erros.md     # Convenção de erros
└── contratos-api-paginacao.md # Convenção de paginação
```

Vou entregar o conteúdo de cada um. Você pode depois mover para o repositório como `docs/` na raiz, e o backend pode referenciar os mesmos arquivos.

---

## `docs/contratos-api.md`

```markdown
# Contratos de API — RFCC

Este documento descreve os contratos HTTP entre o frontend React e o backend Flask.
Serve como referência para o P1.1 (contratos compartilhados) e para o P1.3 (busca paginada).

Para cada endpoint, estão listados:

- Método e caminho
- Autenticação exigida
- Parâmetros de entrada
- Formato de resposta de sucesso
- Códigos de erro esperados
- Observações sobre divergências atuais

A coluna "Estado" indica se o contrato está alinhado entre frontend e backend:

- OK: frontend e backend concordam.
- Divergente: há diferença entre o que o frontend envia/espera e o que o backend entrega.
- Pendente: endpoint ainda não existe no backend.

---

## 1. Autenticação

### 1.1 POST /auth/login

- Autenticação: não
- Body:
  ```json
  { "email": "string", "senha": "string" }
  ```
- Resposta 200:
  ```json
  {
    "usuario": {
      "id": "string | number",
      "nome": "string",
      "email": "string",
      "perfil": "Coordenadora | Enfermeira | Atendente | Profissional",
      "ativo": true,
      "pode_login": true
    }
  }
  ```
- Cookie: `access_token_cookie` (HttpOnly) e `csrf_access_token`.
- Erros: 400 campos ausentes, 401 credenciais inválidas.
- Estado: OK.
- Observação: o frontend não recebe mais o token no body. A sessão é mantida por cookie.

### 1.2 GET /auth/me

- Autenticação: cookie
- Resposta 200: mesmo objeto `usuario` do login.
- Erros: 401 sessão inválida.
- Estado: OK.

### 1.3 POST /auth/logout

- Autenticação: cookie
- Resposta 200: `{ "mensagem": "string" }`
- Efeito: incrementa `token_version` do usuário, invalidando tokens.
- Estado: OK.

---

## 2. Usuários internos

### 2.1 GET /auth/usuarios

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Resposta 200: array de `BackendUser`
  ```json
  [
    {
      "id": "string | number",
      "nome": "string",
      "email": "string",
      "perfil": "Coordenadora | Enfermeira | Atendente | Profissional",
      "ativo": true,
      "pode_login": true,
      "profissional": {
        "id": 1,
        "categoria": {
          "id": 1,
          "codigo": "MED",
          "nome": "Médica",
          "exige_registro": true
        },
        "telefone": "string | null",
        "observacoes": "string | null",
        "registros": [
          {
            "id": 1,
            "conselho": "CRM",
            "numero": "12345",
            "uf": "SC",
            "situacao": "informado",
            "principal": true
          }
        ]
      }
    }
  ]
  ```
- Estado: OK.
- Observação: `profissional.categoria` é objeto, não string. Já refletido no tipo do frontend.

### 2.2 POST /auth/registrar

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Body:
  ```json
  {
    "nome": "string",
    "email": "string",
    "senha": "string",
    "perfil": "Coordenadora | Enfermeira | Atendente | Profissional",
    "ativo": true,
    "pode_login": true,
    "especialista_ids": [1, 2],
    "categoria_profissional": "MEDICO",
    "telefone_profissional": "string",
    "observacoes_profissionais": "string",
    "registro_conselho": "CRM",
    "registro_numero": "12345",
    "registro_uf": "SC"
  }
  ```
- Resposta 201: objeto do usuário criado.
- Erros: 400 campos inválidos, 409 e-mail duplicado.
- Estado: OK.

### 2.3 PUT /auth/usuarios/:id

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Body: campos de `UserUpdateData` mais `senha` opcional
- Resposta 200: `{ "mensagem": "string", "usuario": { ... } }`
- Erros: 400, 404, 409
- Estado: OK.

### 2.4 PATCH /auth/usuarios/:id/desativar

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Resposta 200: `{ "mensagem": "string", "usuario": { ... } }`
- Efeito: `ativo = false`, `pode_login = false`, `revogar_tokens()`.
- Estado: OK.

### 2.5 PATCH /auth/usuarios/:id/reativar

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Resposta 200: `{ "mensagem": "string", "usuario": { ... } }`
- Efeito: `ativo = true`, `pode_login = true`, `token_version = 1`.
- Estado: OK.

### 2.6 PATCH /auth/usuarios/:id/acesso

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Body: `{ "pode_login": true }`
- Resposta 200: `{ "mensagem": "string", "usuario": { ... } }`
- Erros: 400 (conta inativa, payload inválido, autopreservação), 404.
- Estado: OK.

### 2.7 GET /auth/usuarios/:id/historico

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Resposta 200: array de `UserHistory`.
- Estado: Pendente no backend. Atualmente retorna lista vazia com mensagem informativa.

---

## 3. Pacientes

### 3.1 GET /pacientes

- Autenticação: cookie, perfil Coordenadora, Enfermeira ou Atendente
- Resposta 200: array de `BackendPatient`
  ```json
  [
    {
      "id": 1,
      "nome": "string",
      "cpf": "string",
      "telefone": "string",
      "data_nascimento": "string | null",
      "cadastro_parcial": false,
      "status": "string",
      "data_cadastro": "string",
      "cns": "string",
      "rua": "string",
      "numero": "string",
      "bairro": "string",
      "cidade": "string",
      "estado": "string",
      "cep": "string",
      "sexo": "Feminino | Masculino | Outro",
      "raca_cor": "Branca | Preta | Parda | Amarela | Indígena | Não Declarada"
    }
  ]
  ```
- Estado: OK.
- Observação P1.3: este endpoint precisa ganhar paginação e filtros no backend.

### 3.2 GET /pacientes/:id

- Autenticação: cookie, perfil Coordenadora, Enfermeira ou Atendente
- Resposta 200: objeto `BackendPatient`.
- Erros: 404.
- Estado: OK.

### 3.3 POST /pacientes

- Autenticação: cookie, perfil Coordenadora, Enfermeira ou Atendente
- Body:
  ```json
  {
    "nome": "string",
    "cpf": "string",
    "telefone": "string",
    "data_nascimento": "string | null",
    "cadastro_parcial": false,
    "sexo": "Feminino | Masculino | Outro",
    "raca_cor": "Branca | Preta | Parda | Amarela | Indígena | Não Declarada",
    "cns": "string",
    "rua": "string",
    "numero": "string",
    "bairro": "string",
    "cidade": "string",
    "estado": "string",
    "cep": "string"
  }
  ```
- Resposta 201: objeto `BackendPatient`.
- Erros: 400 campos ausentes ou CPF duplicado.
- Estado: OK.

### 3.4 PUT /pacientes/:id

- Autenticação: cookie, perfil Coordenadora, Enfermeira ou Atendente
- Body: campos parciais de `BackendPatient`.
- Resposta 200: `{ "success": true, "msg": "string", "paciente": { ... } }`
- Erros: 404.
- Estado: Divergente. O backend responde com `success` e `paciente`. O frontend lê `resData.paciente || resData`, o que funciona, mas é ambíguo. Padronizar depois.

---

## 4. Prontuário e exames

### 4.1 GET /pacientes/:id/prontuario

- Autenticação: cookie, perfil Enfermeira, Coordenadora ou Atendente
- Resposta 200:
  ```json
  {
    "paciente": "string",
    "cpf": "string",
    "historico_clinico": [
      {
        "id": 1,
        "data_registro": "string",
        "data_atendimento": "string | null",
        "paciente_oncologico": false,
        "descricao_clinica": "string",
        "dados_dinamicos": {},
        "profissional_nome": "string",
        "procedimentos": [
          { "id": 1, "nome": "string", "categoria": "string" }
        ]
      }
    ]
  }
  ```
- Estado: OK.

### 4.2 POST /pacientes/:id/prontuario

- Autenticação: cookie, perfil Enfermeira ou Coordenadora
- Body:
  ```json
  {
    "descricao_clinica": "string",
    "procedimentos_ids": [1, 2],
    "dados_dinamicos": {},
    "agendamento_id": 15,
    "data_nascimento": "string",
    "telefone": "string",
    "template_id": 1,
    "data_atendimento": "AAAA-MM-DD",
    "paciente_oncologico": false
  }
  ```
- Resposta 201: `{ "success": true, "msg": "string", "prontuario_id": 1, ... }`
- Erros: 400 validação, 404 paciente ou agendamento.
- Estado: OK.

### 4.3 PUT /pacientes/:id/prontuario/:item_id

- Autenticação: cookie, perfil Enfermeira ou Coordenadora
- Body: campos parciais.
- Resposta 200: `{ "success": true, "msg": "string", "item": { ... } }`
- Estado: OK.

### 4.4 GET /pacientes/:id/preventivos

- Autenticação: cookie, perfil Enfermeira, Coordenadora ou Atendente
- Resposta 200: array de `BackendPreventivo`.
- Estado: OK.

### 4.5 POST /pacientes/:id/preventivos

- Autenticação: cookie, perfil Enfermeira ou Coordenadora
- Body:
  ```json
  {
    "epitelio_representado": "string",
    "microbiologia": "string",
    "resultado": "string",
    "conduta": "string"
  }
  ```
- Resposta 201: `{ "msg": "string" }`
- Estado: OK.

---

## 5. Procedimentos e templates

### 5.1 GET /pacientes/procedimentos

- Autenticação: cookie, perfil Coordenadora, Enfermeira ou Atendente
- Query: `incluir_inativos` (opcional, `true` ou `false`)
- Resposta 200: array de `BackendProcedimento`.
- Estado: OK.

### 5.2 POST /pacientes/procedimentos

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Body: `{ "nome": "string", "categoria": "string", "ordem_exibicao": 0 }`
- Resposta 201: objeto criado.
- Estado: OK.

### 5.3 PUT /pacientes/procedimentos/:id

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Body: campos parciais.
- Resposta 200: objeto atualizado.
- Estado: OK.

### 5.4 PUT /pacientes/procedimentos/reordenar

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Body: `{ "ordem": [{ "id": 1, "ordem_exibicao": 2 }] }`
- Resposta 200: `{ "success": true, "msg": "string" }`
- Estado: OK.

### 5.5 GET /pacientes/templates

- Autenticação: cookie, perfil Coordenadora, Enfermeira ou Atendente
- Resposta 200: array de `BackendTemplateProntuario`.
- Estado: OK.

---

## 6. Agendamentos e especialidades

### 6.1 GET /agendamentos

- Autenticação: cookie
- Query: `data` (opcional, `AAAA-MM-DD`), `apenas_pre_cadastro` (opcional)
- Resposta 200: array de `BackendAgendamento`.
- Estado: OK.

### 6.2 POST /agendamentos

- Autenticação: cookie
- Body:
  ```json
  {
    "paciente_id": 1,
    "especialidade_id": 1,
    "profissional_id": 2,
    "data": "AAAA-MM-DD",
    "horario": "HH:MM"
  }
  ```
- Resposta 201: objeto criado.
- Erros: 400 validação, 404 paciente ou especialidade.
- Estado: OK.

### 6.3 PATCH /agendamentos/:id/status

- Autenticação: cookie
- Body: `{ "status": "confirmado | em_atendimento | realizado | faltou | cancelado" }`
- Resposta 200.
- Estado: OK.
- Observação: os valores aceitos estão em português. O frontend converte com `mapFrontendStatusToBackend`.

### 6.4 GET /agendamentos/paciente/:id

- Autenticação: cookie
- Resposta 200: array de `PacienteAgendamentoResponse`.
- Estado: OK.

### 6.5 GET /agendamentos/especialidades

- Autenticação: cookie
- Query: `incluir_inativos` (opcional)
- Resposta 200: array de `BackendSpecialty`.
- Estado: OK.

### 6.6 POST /agendamentos/especialidades

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Body:
  ```json
  {
    "nome": "string",
    "area_atuacao": "string",
    "descricao_preparo": "string",
    "recorrente": true,
    "intervalo_meses": 12,
    "ordem_exibicao": 1,
    "especialista_ids": [1, 2]
  }
  ```
- Resposta 201: objeto criado.
- Estado: OK.

### 6.7 PUT /agendamentos/especialidades/:id

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Body: campos parciais.
- Resposta 200: objeto atualizado.
- Estado: OK.

### 6.8 PUT /agendamentos/especialidades/reordenar

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Body: `{ "ordem": [{ "id": 1, "ordem_exibicao": 2 }] }`
- Resposta 200.
- Estado: OK.

### 6.9 GET /agendamentos/profissionais

- Autenticação: cookie
- Query: `especialidade_id` (opcional), `ativo=true`
- Resposta 200: array de `BackendProfessional`.
- Estado: OK.

### 6.10 GET /agendamentos/disponibilidades

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Query: `especialidade_id`, `profissional_id`, `tipo`, `ativo` (todos opcionais)
- Resposta 200: array de `BackendAgendaRule`.
- Estado: OK.

### 6.11 POST /agendamentos/disponibilidades

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Body: `CreateAgendaRulePayload`.
- Resposta 201: objeto criado.
- Estado: OK.

### 6.12 PUT /agendamentos/disponibilidades/:id

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Body: campos parciais.
- Resposta 200.
- Estado: OK.

### 6.13 PATCH /agendamentos/disponibilidades/:id/status

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Body: `{ "ativo": true }`
- Resposta 200.
- Estado: OK.

### 6.14 GET /agendamentos/horarios-disponiveis

- Autenticação: cookie
- Query: `especialidade_id`, `inicio`, `fim`, `profissional_id` (opcional)
- Resposta 200: array de `BackendAvailableSlot`.
- Estado: OK.

---

## 7. Relatórios

### 7.1 GET /relatorios/atendimentos/sintese

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Query: `ano` (opcional), `oncologico` (opcional)
- Resposta 200: `BackendSinteseRelatorioResponse`.
- Estado: OK.

### 7.2 GET /relatorios/atendimentos/exportar/csv

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Query: `ano` (opcional)
- Resposta 200: arquivo CSV.
- Estado: OK.

### 7.3 GET /relatorios/atendimentos/exportar/pdf

- Autenticação: cookie, perfil Coordenadora ou Enfermeira
- Query: `ano` (opcional)
- Resposta 200: arquivo PDF.
- Estado: OK.

---

## 8. Pendências para o P1.1

1. **Padronizar o formato de erro.** Hoje há três formas: `{ "erro": "..." }`, `{ "msg": "..." }` e `{ "message": "..." }`. Adotar `{ "code": "string", "message": "string", "details": {} }`.
2. **Padronizar a chave de sucesso em mutações.** Hoje algumas rotas devolvem `success: true` e outras devolvem `mensagem` ou `msg`. Definir se o `success` fica no envelope ou se o status HTTP é suficiente.
3. **Remover campos duplicados.** `profissional_nome` e `professional_nome` em `BackendProntuarioItem`. Manter apenas `profissional_nome`.
4. **Remover `as any` no frontend.** A maior parte está em pontos de conversão de status e payload. Tipos mais estritos resolvem.
5. **Confirmar o retorno do histórico de usuário** (`/auth/usuarios/:id/historico`). Hoje é um stub.

---

## 9. Pendências para o P1.3

1. **Adicionar paginação em `GET /pacientes`.** Query: `pagina`, `limite`, `busca`. Resposta:
   ```json
   {
     "total": 123,
     "pagina": 1,
     "limite": 20,
     "pacientes": [ ... ]
   }
   ```
2. **Normalizar busca por CPF** no backend, aceitando somente dígitos.
3. **Limitar o tamanho do resultado** para evitar varredura completa.
4. **Adaptar o hook `usePatientSearch`** para consumir o endpoint paginado. Substituir o carregamento integral em memória.

---

## 10. Convenções gerais

- Datas: `AAAA-MM-DD` para campos de data. ISO 8601 com fuso quando envolver hora.
- CPF e telefone: armazenados no backend sem máscara. O frontend aplica `maskCpf` e `maskPhone` na exibição.
- Status de agendamento: frontend em inglês, backend em português. Conversão por `mapFrontendStatusToBackend` e `mapBackendStatusToFrontend`.
- Autenticação: cookies HttpOnly. O cliente envia `credentials: 'include'` e o cabeçalho `X-CSRF-TOKEN` em métodos mutáveis.
- Erros de rede: tratados pelo `ApiClientError` no frontend.

```

---

## `docs/contratos-api-erros.md`

```markdown
# Convenção de erros da API — RFCC

## Estado atual

Cada endpoint do backend responde erros em formatos diferentes. Exemplos encontrados:

- `{ "erro": "Nome e e-mail são obrigatórios." }`
- `{ "msg": "Já existe um paciente cadastrado com este CPF." }`
- `{ "message": "Credenciais inválidas ou erro no servidor." }`
- `{ "error": "..." }` em respostas do intermediário.

O frontend tenta ler todas as variantes em `getApiErrorMessage`, o que funciona, mas aumenta a superfície de manutenção e dificulta novos clientes.

## Formato alvo

Toda resposta de erro passa a ser:

```json
{
  "error": {
    "code": "string",
    "message": "string",
    "details": {},
    "request_id": "string"
  }
}
```

Campos:

- `code`: identificador estável, em `snake_case`, usado pela aplicação para reagir ao erro sem depender do texto.
- `message`: texto curto em português, exibível para a pessoa usuária.
- `details`: objeto opcional com dados estruturados (por exemplo, lista de campos inválidos).
- `request_id`: identificador da requisição. Deve coincidir com o cabeçalho `X-Request-ID` enviado pelo cliente ou gerado pelo servidor.

## Códigos sugeridos

| Code | Situação | Status HTTP |
|------|----------|-------------|
| `validation_error` | Campo obrigatório ausente ou malformado | 400 |
| `invalid_credentials` | Login com e-mail ou senha incorretos | 401 |
| `session_expired` | Token expirado ou revogado | 401 |
| `forbidden` | Perfil sem permissão | 403 |
| `not_found` | Recurso não encontrado | 404 |
| `duplicate` | Recurso com chave única já existente | 409 |
| `conflict` | Conflito de estado (por exemplo, agendamento já cancelado) | 409 |
| `rate_limited` | Muitas tentativas | 429 |
| `server_error` | Erro inesperado | 500 |

## Regras

1. Nunca expor stack trace ou mensagem técnica na interface. Detalhes técnicos ficam no log do servidor.
2. Nunca retornar HTML para chamadas de API. Sempre JSON.
3. O campo `message` deve ser seguro para exibição direta, sem CPF, sem token, sem payload clínico.
4. O cliente deve preferir `code` para decisões, e usar `message` apenas como fallback de exibição.

## Impacto no frontend

O `ApiClientError` já tem campos `code`, `status`, `requestId` e `details`. Após a migração do backend, o `getApiErrorMessage` deixa de tentar múltiplas chaves e lê apenas `error.message`.

## Migração

1. Backend: criar um helper `error_response(code, message, status, details=None)` e substituir todos os retornos.
2. Backend: adicionar middleware que captura exceções não tratadas e devolve `server_error` com `request_id`.
3. Backend: emitir cabeçalho `X-Request-ID` em todas as respostas.
4. Frontend: simplificar `getApiErrorMessage` para ler apenas `error.message`.
5. Testes de contrato para cada `code` esperado nos fluxos principais.

```

---

## `docs/contratos-api-paginacao.md`

```markdown
# Convenção de paginação da API — RFCC

## Motivação

O endpoint `GET /pacientes` retorna hoje todos os pacientes cadastrados. O hook `usePatientSearch` carrega essa lista inteira em memória e filtra no cliente. Isso não escala e amplia a exposição de dados pessoais no navegador.

## Formato alvo

Toda listagem paginada passa a aceitar:

- `pagina` (número, opcional, padrão 1)
- `limite` (número, opcional, padrão 20, máximo 100)
- `busca` (string, opcional)

A resposta tem a forma:

```json
{
  "total": 123,
  "pagina": 1,
  "limite": 20,
  "itens": [ ... ]
}
```

## Regras

1. `limite` nunca passa de 100. Valores acima são recusados com `validation_error`.
2. `pagina` começa em 1. Valores menores são recusados.
3. `busca` é aplicada em `nome` e `cpf`, com normalização para dígitos no caso do CPF.
4. O resultado é ordenado por `nome` de forma ascendente, salvo indicação em contrário.
5. A contagem total é calculada com o mesmo filtro da consulta.

## Endpoint a migrar

### GET /pacientes

Antes:

```
GET /pacientes
Resposta: [ ... ]
```

Depois:

```
GET /pacientes?pagina=1&limite=20&busca=maria
Resposta: { "total": 1, "pagina": 1, "limite": 20, "itens": [ ... ] }
```

## Impacto no frontend

O hook `usePatientSearch` passa a:

- Enviar `busca` para o backend em vez de filtrar no cliente.
- Exibir estados de carregamento, nenhum resultado e erro.
- Não manter mais a lista completa em memória.

O componente `PatientRegistration` continua listando pacientes, mas agora pede a primeira página e, se necessário, permite paginação ou rolagem incremental.

## Impacto no backend

1. Adicionar parâmetros à view de listagem de pacientes.
2. Aplicar `query.paginate()` do SQLAlchemy ou `limit` e `offset`.
3. Manter o retorno antigo por um período de transição? Não. A migração é coordenada. O frontend e o backend sobem juntos.

## Testes

- Contrato: verificar que a resposta tem `total`, `pagina`, `limite` e `itens`.
- Validação: `limite=200` retorna `validation_error`.
- Busca: `busca=123` encontra por CPF; `busca=maria` encontra por nome.
- Paginação: `pagina=2` retorna o segundo conjunto.

```
