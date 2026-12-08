"""
Validacao de id_token do Google OpenID Connect.

Usa `google-auth` (Apache 2.0), sem dependencia de servico pago.

Variavel de ambiente:
- GOOGLE_CLIENT_ID: client ID do projeto no Google Cloud Console.

O `id_token` e emitido pelo Google Identity Services no frontend e
enviado ao backend. O backend valida assinatura, emissor, audiencia e
`email_verified` antes de confiar nas claims.
"""

import os

from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token


class GoogleOidcError(Exception):
    """Erro de validacao do id_token do Google."""


def validate_id_token(token: str) -> dict:
    """
    Valida assinatura, emissor e audiencia do id_token.

    Retorna as claims em caso de sucesso. Levanta GoogleOidcError em
    caso de token ausente, invalido, audiencia errada, ou e-mail nao
    verificado pelo Google.

    Nao faz distincao entre os motivos de falha na mensagem de erro
    publica; a excecao carrega detalhe suficiente para log.
    """
    client_id = os.environ.get('GOOGLE_CLIENT_ID')
    if not client_id:
        raise GoogleOidcError('GOOGLE_CLIENT_ID nao configurado.')

    if not token:
        raise GoogleOidcError('id_token ausente.')

    try:
        claims = google_id_token.verify_oauth2_token(
            token,
            google_requests.Request(),
            client_id,
        )
    except Exception as exc:
        raise GoogleOidcError(f'id_token invalido: {exc}') from exc

    if not claims.get('email_verified', False):
        raise GoogleOidcError('E-mail Google nao verificado.')

    if not claims.get('sub'):
        raise GoogleOidcError('id_token sem claim sub.')

    return claims