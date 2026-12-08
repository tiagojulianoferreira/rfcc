"""
Modulo de autenticacao em duas etapas (MFA).

Responsabilidades deste modulo:
- habilitar e desabilitar segundo fator por usuario;
- emitir e validar desafios de login;
- gerenciar codigos de recuperacao;
- vincular e desvincular conta Google (OpenID Connect);
- registrar trilha de auditoria de eventos MFA.

Dependencias:
- app.auth.models.Usuario
- app.extensions (db)

Direcao de dependencia: `mfa` -> `auth`. Nunca o contrario.
"""

from flask import Blueprint

# Blueprint do modulo de MFA.
mfa_bp = Blueprint('mfa', __name__)

# Importacao no final para evitar ciclo de importacao. O `routes.py`
# precisa que `mfa_bp` ja exista para registrar as rotas.
from app.mfa import routes