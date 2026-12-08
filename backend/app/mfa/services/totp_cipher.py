"""
Cifragem simetrica do segredo TOTP.

O segredo TOTP precisa ser recuperado em claro no servidor para validar
codigos enviados pelo app autenticador do usuario. Portanto, nao pode
ser armazenado apenas como hash: hash nao permite recomputar o TOTP.

A solucao e cifrar com a SECRET_KEY da aplicacao, usando Fernet
(AES-128-CBC com HMAC-SHA256). O segredo em claro nao toca o banco; o
texto cifrado fica em `usuarios.totp_secret_encrypted`.

Tradeoff explicito: se a SECRET_KEY vazar, o segredo tambem vaza. Nao
e defesa em profundidade como o hash seria. A alternativa — guardar o
segredo em claro — e pior. E o preco de viabilizar TOTP sem um
key-management service externo.

Em rotacao futura da SECRET_KEY, sera necessario recifrar todos os
segredos TOTP com a nova chave. Fica registrado como divida tecnica.
"""

import base64
import hashlib

from cryptography.fernet import Fernet, InvalidToken
from flask import current_app


class TotpCipherError(Exception):
    """Erro ao cifrar ou decifrar o segredo TOTP."""


def _fernet() -> Fernet:
    """
    Deriva uma chave Fernet a partir da SECRET_KEY da aplicacao.

    Fernet exige uma chave de 32 bytes em base64 URL-safe. Derivamos
    com SHA-256 da SECRET_KEY e codificamos em base64 URL-safe. Isso
    garante que qualquer SECRET_KEY (de qualquer tamanho) produza uma
    chave valida de forma deterministica.
    """
    secret = current_app.config.get('SECRET_KEY')
    if not secret:
        raise TotpCipherError('SECRET_KEY nao configurada.')

    digest = hashlib.sha256(secret.encode('utf-8')).digest()
    key = base64.urlsafe_b64encode(digest)
    return Fernet(key)


def encrypt_secret(secret: str) -> str:
    """
    Cifra o segredo TOTP e retorna como string base64.

    Levanta TotpCipherError se o segredo estiver vazio ou se a chave
    nao puder ser derivada.
    """
    if not secret:
        raise TotpCipherError('Segredo TOTP vazio.')

    try:
        return _fernet().encrypt(secret.encode('utf-8')).decode('ascii')
    except Exception as exc:
        raise TotpCipherError(f'Falha ao cifrar segredo: {exc}') from exc


def decrypt_secret(token: str) -> str:
    """
    Decifra o segredo TOTP.

    Levanta TotpCipherError se o token estiver corrompido, se a chave
    estiver errada, ou se o segredo estiver vazio.
    """
    if not token:
        raise TotpCipherError('Token cifrado vazio.')

    try:
        return _fernet().decrypt(token.encode('ascii')).decode('utf-8')
    except InvalidToken as exc:
        raise TotpCipherError('Falha ao decifrar segredo: token invalido.') from exc
    except Exception as exc:
        raise TotpCipherError(f'Falha ao decifrar segredo: {exc}') from exc