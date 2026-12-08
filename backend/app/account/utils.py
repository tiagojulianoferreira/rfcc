"""
Helpers internos do modulo de conta.

Nao expor estas funcoes fora do modulo. Elas assumem que o chamador ja
validou a sessao via @jwt_required().

Convencao adotada:
- identificadores internos (funcoes, variaveis) em ingles;
- docstrings e comentarios em pt-BR.

Direcao de dependencia: este modulo le `app.auth.models.Usuario`, mas
nao escreve nele. Alteracoes de estado sao responsabilidade dos servicos
em `app.account.services.*`, que fazem commit explicitamente.

O acesso ao Usuario usa `db.session.get`, que e a forma moderna
substituindo `Model.query.get(id)` a partir do SQLAlchemy 2.0.
"""

from flask import request
from flask_jwt_extended import get_jwt_identity

from app.auth.models import Usuario
from app.extensions import db


def get_current_user() -> Usuario | None:
    """
    Retorna o Usuario correspondente ao JWT atual.

    Retorna None se o usuario nao existir mais ou estiver sem permissao
    de autenticacao. O chamador deve tratar o None com 401.

    Observacao: a verificacao de `token_version` ja foi feita pelo
    callback `token_verification_loader` em `create_app`, que roda em
    toda requisicao autenticada. Manter aqui a checagem de
    `pode_autenticar()` e defesa em profundidade: se o loader for
    alterado no futuro, este helper continua correto.
    """
    identity = get_jwt_identity()
    if not identity:
        return None

    try:
        user_id = int(identity)
    except (TypeError, ValueError):
        # Identidade malformada no token. Nao deve ocorrer em tokens
        # emitidos por este backend, mas evita erro 500 caso ocorra.
        return None

    usuario = db.session.get(Usuario, user_id)
    if not usuario or not usuario.pode_autenticar():
        return None
    return usuario


def json_body() -> dict:
    """
    Retorna o corpo JSON como dicionario, ou vazio se invalido.

    Usa `silent=True` para nao levantar excecao quando o corpo nao e
    JSON valido. Se o cliente enviar uma lista, string ou numero, o
    retorno e um dicionario vazio, e o chamador trata a ausencia dos
    campos como erro de validacao.
    """
    data = request.get_json(silent=True)
    return data if isinstance(data, dict) else {}


def get_client_context() -> dict:
    """
    Coleta metadados da requisicao para auditoria.

    Retorna ip e user-agent truncado, evitando strings arbitrariamente
    longas enviadas pelo cliente. Em ambientes de teste, pode retornar
    None em source_ip; as colunas de destino sao nullable.

    O IP e extraido de `X-Forwarded-For` quando presente, pegando o
    primeiro valor da lista (o cliente original em uma cadeia de
    proxies). Caso contrario, usa `request.remote_addr`.

    O user-agent e truncado em 255 caracteres, que e o tamanho maximo
    das colunas `source_ip` e `user_agent` nas tabelas de auditoria.
    """
    forwarded = request.headers.get('X-Forwarded-For', '')
    ip = forwarded.split(',')[0].strip() if forwarded else request.remote_addr
    agent = (request.headers.get('User-Agent') or '')[:255]
    return {
        'source_ip': ip or None,
        'user_agent': agent or None,
    }