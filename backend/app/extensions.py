"""
Nota tecnica: Declarar as instancias das extensoes aqui, de forma limpa e sem
vincular ao objeto 'app', quebra o ciclo de dependencias circulares. Os modulos
do sistema (como 'auth' e 'pacientes') importam o 'db' diretamente deste arquivo,
enquanto o aplicativo principal vincula o banco de dados real na inicializacao.
"""

from datetime import datetime, timezone

from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
from flask_jwt_extended import JWTManager
from flask_cors import CORS
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

# ORM: Abstrai o SQL para sintaxe Python usando classes (Modelos)
db = SQLAlchemy()

# Controle de Versao de Banco: Monitora e executa scripts de alteracao de tabelas
migrate = Migrate()

# Seguranca (JWT): Emite tokens de acesso criptografados e sem estado (stateless)
jwt = JWTManager()

# Mecanismo de CORS: Libera o acesso seguro da API para requisicoes vindas do React
cors = CORS()

# Rate limiting em memoria. Suficiente para processo unico; em multiplos
# workers cada processo mantem seu proprio contador (ver tradeoffs).
limiter = Limiter(key_func=get_remote_address)


def utcnow():
    """
    Retorna o horario atual em UTC, sem tzinfo (naive).

    Substitui `datetime.utcnow()`, que esta deprecado no Python 3.12.
    O retorno e naive porque as colunas do banco sao `db.DateTime`
    sem `timezone=True`. Isso mantem compatibilidade com o schema
    atual e evita comparacoes entre naive e aware.

    Quando o projeto migrar para colunas timezone-aware, esta funcao
    passa a retornar `datetime.now(timezone.utc)` sem o replace.
    """
    return datetime.now(timezone.utc).replace(tzinfo=None)