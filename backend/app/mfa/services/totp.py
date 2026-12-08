"""
Geracao e validacao de TOTP (RFC 6238) e QR Code para apps autenticadores.

Este servico nao persiste nada. Ele apenas gera segredos, valida codigos
e produz a URI otpauth:// e o QR Code. A persistencia do segredo cifrado
e responsabilidade do fluxo que o chama, usando `totp_cipher` para cifrar
antes de gravar em `usuarios.totp_secret_encrypted`.

Dependencias externas:
- pyotp: geracao e validacao de TOTP.
- qrcode: geracao do QR Code em PNG.
- Pillow (via qrcode[pil]): backend de imagem.

O segredo em claro passa por aqui apenas em memoria. Quem chama deve
cifra-lo antes de persistir.
"""

import base64
import io

import pyotp
import qrcode


DEFAULT_ISSUER = 'RFCC-LIGA'
DEFAULT_WINDOW = 1
"""Tolerancia em janelas de 30s. Window=1 aceita o codigo atual mais
os adjacentes (anterior e proximo), cobrindo variacao de relogio do
dispositivo do usuario e latencia de rede."""


def generate_secret() -> str:
    """
    Gera um segredo base32 aleatorio, adequado para TOTP.

    O tamanho padrao do pyotp e 32 caracteres base32, o que da 160 bits
    de entropia. E o mesmo tamanho usado por apps autenticadores comuns.
    """
    return pyotp.random_base32()


def verify_code(secret: str, code: str, window: int = DEFAULT_WINDOW) -> bool:
    """
    Valida um codigo TOTP contra o segredo informado.

    Retorna False se o segredo ou o codigo estiverem vazios. Nao levanta
    excecao para codigo invalido; o chamador decide como tratar (contar
    tentativa, expirar desafio, etc.).

    O parametro `window` define quantas janelas de 30 segundos para tras
    e para frente sao aceitas. Window=1 cobre o codigo atual, o anterior
    e o proximo.
    """
    if not secret or not code:
        return False

    try:
        totp = pyotp.TOTP(secret)
        return totp.verify(code, valid_window=window)
    except Exception:
        # Qualquer erro do pyotp (segredo malformado, code nao numerico,
        # etc.) e tratado como codigo invalido. Nao propagamos excecao
        # para manter o contrato simples de `verify_code` -> bool.
        return False


def build_otpauth_url(
    secret: str,
    email: str,
    issuer: str = DEFAULT_ISSUER,
) -> str:
    """
    Monta a URI otpauth:// para configuracao do app autenticador.

    A URI e o padrao do Google Authenticator e de apps compativeis. Ela
    inclui o segredo, o e-mail do usuario (como label) e o emissor
    (issuer), que aparece no app do usuario.
    """
    return pyotp.TOTP(secret).provisioning_uri(
        name=email,
        issuer_name=issuer,
    )


def build_qr_base64(
    secret: str,
    email: str,
    issuer: str = DEFAULT_ISSUER,
) -> str:
    """
    Gera o QR Code da URI otpauth:// e retorna como PNG em base64.

    O retorno nao inclui o prefixo `data:image/png;base64,`. O frontend
    deve adicionar esse prefixo ao montar a tag `<img src=...>`, ou
    decodificar o base64 diretamente.
    """
    uri = build_otpauth_url(secret, email, issuer)
    image = qrcode.make(uri)
    buffer = io.BytesIO()
    image.save(buffer, format='PNG')
    return base64.b64encode(buffer.getvalue()).decode('ascii')