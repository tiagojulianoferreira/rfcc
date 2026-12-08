"""
Geracao e verificacao de codigos de recuperacao de uso unico.

Formato dos codigos: XXXX-XXXX-XXXX (12 caracteres alfanumericos em
maiusculas, agrupados em tres blocos de quatro). O agrupamento facilita
a digitacao pelo usuario.

Armazenamento: apenas o hash SHA-256 do codigo, sem os hifens, em
maiusculas. O texto em claro so existe na resposta da geracao, exibido
uma unica vez ao usuario.

Verificacao: o servico exposto aqui compara o hash do codigo informado
com um hash armazenado, em tempo constante (hmac.compare_digest). A
marcacao de uso (`used_at`) fica a cargo do chamador, que tem acesso ao
modelo MfaRecoveryCode e faz commit.
"""

import hashlib
import hmac
import secrets

ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
DEFAULT_QUANTITY = 10
BLOCK_SIZE = 4
BLOCKS = 3


def generate_code() -> str:
    """
    Gera um codigo no formato XXXX-XXXX-XXXX.

    Usa `secrets.choice`, que e criptograficamente seguro. Nao usar
    `random.choice`, que e previsivel.
    """
    parts = [
        ''.join(secrets.choice(ALPHABET) for _ in range(BLOCK_SIZE))
        for _ in range(BLOCKS)
    ]
    return '-'.join(parts)


def hash_code(code: str) -> str:
    """
    Hash SHA-256 do codigo, normalizado.

    Normalizacao: remove hifens e forca maiusculas. Assim, o usuario
    pode digitar `a1b2-c3d4-e5f6` ou `A1B2C3D4E5F6` e o hash sera o
    mesmo. Isso evita rejeicao por causa de formatacao.
    """
    normalized = code.replace('-', '').replace(' ', '').upper()
    return hashlib.sha256(normalized.encode('ascii')).hexdigest()


def generate_set(quantity: int = DEFAULT_QUANTITY):
    """
    Gera um conjunto de codigos de recuperacao.

    Retorna lista de tuplas `(codigo_em_claro, hash)`. O chamador deve
    exibir os codigos em claro ao usuario uma unica vez e persistir
    apenas os hashes no banco.

    Nao garante unicidade global dos codigos gerados, mas o espaco de
    possibilidades (36^12) e grande o suficiente para que colisoes
    sejam improvaveis. A `UniqueConstraint` no banco cobre o caso
    extremo.
    """
    if quantity <= 0:
        return []
    return [(code := generate_code(), hash_code(code)) for _ in range(quantity)]


def verify_code(code: str, code_hash: str) -> bool:
    """
    Compara o codigo informado com o hash armazenado, em tempo constante.

    Retorna True se bater, False caso contrario. Nao levanta excecao
    para codigo invalido; o chamador decide o que fazer (contar
    tentativa, marcar como usado, etc.).
    """
    if not code or not code_hash:
        return False
    return hmac.compare_digest(hash_code(code), code_hash)