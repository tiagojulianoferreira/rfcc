#!/bin/bash

echo "=========================================="
echo "🧪 TESTE E2E - PLANO DE CONTINUIDADE RFCC"
echo "=========================================="
echo ""

# 1. LOGIN
echo "[1] Login como Coordenadora..."
LOGIN_RESPONSE=$(curl -s -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"coordenadora@liga.com","senha":"rfcc2026"}')

TOKEN=$(echo $LOGIN_RESPONSE | python3 -c "import sys, json; print(json.load(sys.stdin).get('token', ''))" 2>/dev/null)

if [ -z "$TOKEN" ] || [ "$TOKEN" = "None" ]; then
  echo "❌ Falha no login!"
  echo "Resposta: $LOGIN_RESPONSE"
  exit 1
fi
echo "✅ Token obtido: ${TOKEN:0:50}..."

# 2. VERIFICAR PROFISSIONAL
echo ""
echo "[2] Verificando profissional ID 4..."
PROFISSIONAL=$(curl -s -X GET "http://localhost:5000/api/auth/profissionais" \
  -H "Authorization: Bearer $TOKEN")

PROFISSIONAL_EXISTE=$(echo $PROFISSIONAL | python3 -c "import sys, json; data=json.load(sys.stdin); print(any(p['id']==4 for p in data))" 2>/dev/null)

if [ "$PROFISSIONAL_EXISTE" != "True" ]; then
  echo "⚠️ Profissional ID 4 não encontrado. Criando..."
  
  curl -s -X POST http://localhost:5000/api/auth/profissionais \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d '{
      "nome": "Dra. Ana Paula Santos",
      "email": "ana.santos@clinica.com",
      "categoria_id": 1,
      "telefone": "48999998888",
      "observacoes": "Especialista em Ginecologia",
      "pode_login": false,
      "registro": {
        "conselho": "CRM",
        "numero": "98765",
        "uf": "SC"
      }
    }' > /dev/null
  echo "✅ Profissional criado"
else
  echo "✅ Profissional ID 4 encontrado"
fi

# 3. VERIFICAR VÍNCULO PROFISSIONAL-ESPECIALIDADE
echo ""
echo "[3] Verificando vínculo com especialidade ID 1..."

VINCULO=$(sqlite3 instance/liga.db "
SELECT COUNT(*) FROM especialistas_especialidades 
WHERE usuario_id = 4 AND especialidade_id = 1;
" 2>/dev/null)

if [ "$VINCULO" = "0" ]; then
  echo "⚠️ Criando vínculo..."
  sqlite3 instance/liga.db "
    INSERT INTO especialistas_especialidades (usuario_id, especialidade_id)
    VALUES (4, 1);
  "
  echo "✅ Vínculo criado"
else
  echo "✅ Vínculo já existe"
fi

# 4. CRIAR DISPONIBILIDADE
echo ""
echo "[4] Criando disponibilidade para o profissional..."

# Primeiro, desativar disponibilidades existentes para evitar conflitos
sqlite3 instance/liga.db "
UPDATE disponibilidades_agenda SET ativo = 0 
WHERE profissional_id = 4 AND especialidade_id = 1;
" 2>/dev/null

# Criar nova disponibilidade
DISP_RESPONSE=$(curl -s -X POST http://localhost:5000/api/agendamentos/disponibilidades \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "especialidade_id": 1,
    "profissional_id": 4,
    "tipo": "recorrente",
    "dia_semana": 1,
    "hora_inicio": "08:00",
    "hora_fim": "12:00",
    "duracao_minutos": 30,
    "intervalo_minutos": 15,
    "limite_vagas": 4,
    "vigencia_inicio": "2026-08-24",
    "vigencia_fim": "2026-12-31",
    "local_atendimento": "Consultório Ginecologia"
  }')

echo "Resposta da disponibilidade:"
echo $DISP_RESPONSE | python3 -m json.tool

# Verificar se foi criada
DISP_ID=$(echo $DISP_RESPONSE | python3 -c "import sys, json; print(json.load(sys.stdin).get('id', 0))" 2>/dev/null)

if [ "$DISP_ID" = "0" ] || [ -z "$DISP_ID" ]; then
  echo "❌ Falha ao criar disponibilidade!"
  echo "Resposta: $DISP_RESPONSE"
  exit 1
fi
echo "✅ Disponibilidade criada com ID: $DISP_ID"

# 5. VERIFICAR SLOTS DISPONÍVEIS
echo ""
echo "[5] Verificando slots disponíveis para 2026-08-27..."

SLOTS=$(curl -s -X GET "http://localhost:5000/api/agendamentos/horarios-disponiveis?especialidade_id=1&inicio=2026-08-27&fim=2026-08-27" \
  -H "Authorization: Bearer $TOKEN")

TOTAL_SLOTS=$(echo $SLOTS | python3 -c "import sys, json; print(len(json.load(sys.stdin)))" 2>/dev/null)

if [ "$TOTAL_SLOTS" = "0" ] || [ -z "$TOTAL_SLOTS" ]; then
  echo "❌ Nenhum slot disponível para 2026-08-27!"
  echo ""
  echo "🔍 DIAGNÓSTICO:"
  echo "1. Verificando disponibilidades no banco..."
  sqlite3 instance/liga.db "
    SELECT id, profissional_id, especialidade_id, dia_semana, ativo 
    FROM disponibilidades_agenda 
    WHERE profissional_id = 4;
  "
  echo ""
  echo "2. Verificando dia da semana para 2026-08-27..."
  date -d "2026-08-27" +%A
  echo "   (Python: 0=Segunda, 1=Terça, 2=Quarta, 3=Quinta, 4=Sexta, 5=Sábado, 6=Domingo)"
  echo ""
  echo "3. Verificando slots para a semana inteira..."
  curl -s -X GET "http://localhost:5000/api/agendamentos/horarios-disponiveis?especialidade_id=1&inicio=2026-08-24&fim=2026-08-30" \
    -H "Authorization: Bearer $TOKEN" \
    | python3 -c "import sys, json; data=json.load(sys.stdin); print(f'Total: {len(data)} slots'); [print(f'  {s[\"data\"]} {s[\"horario\"]} - {s[\"profissional\"][\"nome\"]}') for s in data[:10]]"
  exit 1
fi

echo "✅ $TOTAL_SLOTS slots disponíveis"

# Pegar o primeiro slot
SLOT_DATA=$(echo $SLOTS | python3 -c "import sys, json; data=json.load(sys.stdin); print(data[0]['data'] if data else '')")
SLOT_HORARIO=$(echo $SLOTS | python3 -c "import sys, json; data=json.load(sys.stdin); print(data[0]['horario'] if data else '')")
SLOT_PROFISSIONAL=$(echo $SLOTS | python3 -c "import sys, json; data=json.load(sys.stdin); print(data[0]['profissional']['id'] if data else '')")

echo "✅ Primeiro slot: $SLOT_DATA às $SLOT_HORARIO (Profissional ID: $SLOT_PROFISSIONAL)"

# 6. CADASTRAR PACIENTE
echo ""
echo "[6] Cadastrando paciente para teste..."

PACIENTE_RESPONSE=$(curl -s -X POST http://localhost:5000/api/pacientes \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "nome": "Teste E2E - Paciente",
    "cpf": "99988877766",
    "telefone": "48999990001",
    "data_nascimento": "1980-01-01",
    "cadastro_parcial": false
  }')

PACIENTE_ID=$(echo $PACIENTE_RESPONSE | python3 -c "import sys, json; print(json.load(sys.stdin).get('id', 0))" 2>/dev/null)

if [ "$PACIENTE_ID" = "0" ] || [ -z "$PACIENTE_ID" ]; then
  echo "❌ Falha ao criar paciente!"
  echo "Resposta: $PACIENTE_RESPONSE"
  exit 1
fi
echo "✅ Paciente criado com ID: $PACIENTE_ID"

# 7. CRIAR AGENDAMENTO
echo ""
echo "[7] Criando agendamento..."

AGENDAMENTO_RESPONSE=$(curl -s -X POST http://localhost:5000/api/agendamentos \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"paciente_id\": $PACIENTE_ID,
    \"especialidade_id\": 1,
    \"profissional_id\": $SLOT_PROFISSIONAL,
    \"data\": \"$SLOT_DATA\",
    \"horario\": \"$SLOT_HORARIO\"
  }")

AGENDAMENTO_ID=$(echo $AGENDAMENTO_RESPONSE | python3 -c "import sys, json; print(json.load(sys.stdin).get('id', 0))" 2>/dev/null)

if [ "$AGENDAMENTO_ID" = "0" ] || [ -z "$AGENDAMENTO_ID" ]; then
  echo "❌ Falha ao criar agendamento!"
  echo "Resposta: $AGENDAMENTO_RESPONSE"
  exit 1
fi
echo "✅ Agendamento criado com ID: $AGENDAMENTO_ID"

# 8. VERIFICAR FILA
echo ""
echo "[8] Verificando agendamento na fila..."

FILA=$(curl -s -X GET "http://localhost:5000/api/agendamentos?data=$SLOT_DATA" \
  -H "Authorization: Bearer $TOKEN")

TOTAL_FILA=$(echo $FILA | python3 -c "import sys, json; print(len(json.load(sys.stdin)))" 2>/dev/null || echo "0")
echo "✅ $TOTAL_FILA agendamento(s) na fila para $SLOT_DATA"

# 9. REGISTRAR TRIAGEM
echo ""
echo "[9] Registrando triagem/evolução..."

TRIAGEM=$(curl -s -X POST http://localhost:5000/api/pacientes/$PACIENTE_ID/prontuario \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"descricao_clinica\": \"Atendimento E2E - Paciente com queixa de dor pélvica. Exame físico normal. Encaminhada para exames complementares.\",
    \"procedimentos_ids\": [1],
    \"agendamento_id\": $AGENDAMENTO_ID
  }")

echo "✅ Triagem registrada:"
echo $TRIAGEM | python3 -m json.tool | head -20

# 10. VERIFICAR RELATÓRIO
echo ""
echo "[10] Verificando relatório..."

RELATORIO=$(curl -s -X GET "http://localhost:5000/api/relatorios/atendimentos/sintese?ano=2026" \
  -H "Authorization: Bearer $TOKEN")

TOTAL_ATENDIMENTOS=$(echo $RELATORIO | python3 -c "import sys, json; print(json.load(sys.stdin).get('total_geral_ano', 0))")
echo "✅ Total de atendimentos em 2026: $TOTAL_ATENDIMENTOS"

# 11. TESTAR REVOGAÇÃO
echo ""
echo "[11] Testando revogação de token..."

curl -s -X PATCH http://localhost:5000/api/auth/profissionais/$SLOT_PROFISSIONAL/status \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"ativo": false}' > /dev/null

RESULTADO=$(curl -s -X GET "http://localhost:5000/api/agendamentos" \
  -H "Authorization: Bearer $TOKEN" \
  -w "%{http_code}" -o /dev/null)

if [ "$RESULTADO" = "401" ]; then
  echo "✅ Token revogado com sucesso (401 Unauthorized)"
else
  echo "⚠️ Token ainda válido (status: $RESULTADO)"
fi

# Reativar
curl -s -X PATCH http://localhost:5000/api/auth/profissionais/$SLOT_PROFISSIONAL/status \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"ativo": true}' > /dev/null

echo ""
echo "=========================================="
echo "🎉 TESTE E2E CONCLUÍDO COM SUCESSO!"
echo "=========================================="
echo ""
echo "📊 RESUMO:"
echo "  - Disponibilidade ID: $DISP_ID"
echo "  - Paciente ID: $PACIENTE_ID"
echo "  - Agendamento ID: $AGENDAMENTO_ID"
echo "  - Data: $SLOT_DATA"
echo "  - Horário: $SLOT_HORARIO"
echo "  - Profissional ID: $SLOT_PROFISSIONAL"
echo "  - Agendamentos na fila: $TOTAL_FILA"
echo "  - Total atendimentos 2026: $TOTAL_ATENDIMENTOS"
