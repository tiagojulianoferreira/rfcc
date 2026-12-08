"""
Modulo de autoatendimento da conta.

Responsabilidades deste modulo:
- permitir que o usuario autenticado gerencie os proprios dados;
- trocar senha e e-mail com verificacao;
- consultar o proprio perfil.

Este modulo NAO administra outras contas. Operacoes administrativas
permanecem no modulo `auth`, sob o blueprint `auth_bp`.

Dependencias:
- app.auth.models.Usuario
- app.mfa.services.* (reuso de envio de e-mail e validacao Google)

Direcao de dependencia: `account` -> `auth`, `mfa`. Nunca o contrario.
"""

from flask import Blueprint

# Blueprint do modulo de conta.
account_bp = Blueprint('account', __name__)

# Importacao dos modelos antes das rotas.
#
# O migrations/env.py depende de que os modelos estejam registrados em
# db.metadata no momento em que o Flask-Migrate roda. Como o env.py
# importa os modelos por dependencia indireta (via routes), garantir
# que `models` seja importado antes de `routes` faz com que o
# autogenerate veja a tabela `account_email_change_requests`.
from app.account import models  # noqa: F401

# A importacao do arquivo de rotas e feita no final do arquivo para
# garantir que a instancia 'account_bp' ja exista quando 'routes.py'
# tentar importa-la.
from app.account import routes