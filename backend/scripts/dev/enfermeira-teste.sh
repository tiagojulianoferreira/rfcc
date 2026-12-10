#!/bin/bash

echo "=========================================="
echo "🧪 TESTE PERMISSÕES DA ENFERMEIRA"
echo "=========================================="

# 1. Login como Enfermeira
echo ""
echo "[1] Login como Enfermeira..."
TOKEN_ENFERMEIRA=$(curl -s -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"enfermeira@liga.com","senha":"liga5000"}' \
  | python3 -c "import sys, json; print(json.load(sys.stdin)['token'])")

if [ -z "$TOKEN_ENFERMEIRA" ] || [ "$TOKEN_ENFERMEIRA" = "None" ]; then
  echo "❌ Falha no login!"
  exit 1
fi
echo "✅ Token obtido: ${TOKEN_ENFERMEIRA:0:50}..."

# 2. Listar usuários
echo ""
echo "[2] Listar usuários (DEVE FUNCIONAR)..."
RESULTADO=$(curl -s -X GET "http://localhost:5000/api/auth/usuarios" \
  -H "Authorization: Bearer $TOKEN_ENFERMEIRA")

if echo "$RESULTADO" | grep -q "Acesso negado"; then
  echo "❌ Acesso negado! Servidor não reiniciado."
  echo "   Reinicie o Flask: Ctrl+C e depois flask run --debug"
  exit 1
else
  TOTAL=$(echo "$RESULTADO" | python3 -c "import sys, json; print(len(json.load(sys.stdin)))" 2>/dev/null)
  echo "✅ $TOTAL usuários encontrados"
fi

# 3. Criar novo usuário
echo ""
echo "[3] Criar novo usuário (DEVE FUNCIONAR)..."
NOVO_USUARIO=$(curl -s -X POST http://localhost:5000/api/auth/registrar \
  -H "Authorization: Bearer $TOKEN_ENFERMEIRA" \
  -H "Content-Type: application/json" \
  -d '{
    "nome": "Teste Enfermeira",
    "email": "teste.enfermeira@rfcc.org",
    "senha": "senha123",
    "perfil": "Atendente",
    "ativo": true,
    "pode_login": true
  }')

if echo "$NOVO_USUARIO" | grep -q "Acesso negado"; then
  echo "❌ Acesso negado!"
else
  ID=$(echo "$NOVO_USUARIO" | python3 -c "import sys, json; print(json.load(sys.stdin).get('id', 0))")
  echo "✅ Usuário criado com ID: $ID"
fi

# 4. Listar categorias profissionais
echo ""
echo "[4] Listar categorias profissionais (DEVE FUNCIONAR)..."
CATEGORIAS=$(curl -s -X GET "http://localhost:5000/api/auth/categorias-profissionais" \
  -H "Authorization: Bearer $TOKEN_ENFERMEIRA")

if echo "$CATEGORIAS" | grep -q "Acesso negado"; then
  echo "❌ Acesso negado!"
else
  TOTAL=$(echo "$CATEGORIAS" | python3 -c "import sys, json; print(len(json.load(sys.stdin)))" 2>/dev/null)
  echo "✅ $TOTAL categorias encontradas"
fi

# 5. Listar profissionais
echo ""
echo "[5] Listar profissionais (DEVE FUNCIONAR)..."
PROFISSIONAIS=$(curl -s -X GET "http://localhost:5000/api/auth/profissionais" \
  -H "Authorization: Bearer $TOKEN_ENFERMEIRA")

if echo "$PROFISSIONAIS" | grep -q "Acesso negado"; then
  echo "❌ Acesso negado!"
else
  TOTAL=$(echo "$PROFISSIONAIS" | python3 -c "import sys, json; print(len(json.load(sys.stdin)))" 2>/dev/null)
  echo "✅ $TOTAL profissionais encontrados"
fi

# 6. Tentar acessar rota restrita (especialidades - POST)
echo ""
echo "[6] Tentar criar especialidade (DEVE FALHAR - apenas coordenadora)..."
RESULTADO=$(curl -s -X POST http://localhost:5000/api/agendamentos/especialidades \
  -H "Authorization: Bearer $TOKEN_ENFERMEIRA" \
  -H "Content-Type: application/json" \
  -d '{"nome":"Teste Enfermeira","area_atuacao":"Teste"}')

if echo "$RESULTADO" | grep -q "Acesso negado"; then
  echo "✅ Acesso negado (403) - Correto!"
else
  echo "⚠️ Enfermeira conseguiu criar especialidade (DEVE FALHAR!)"
fi

echo ""
echo "=========================================="
echo "✅ TESTE CONCLUÍDO!"
echo "=========================================="
