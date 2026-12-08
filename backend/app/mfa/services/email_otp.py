"""
Envio de codigo OTP por e-mail usando smtplib (stdlib).

Variaveis de ambiente reconhecidas:
- MFA_SMTP_HOST      host do servidor SMTP
- MFA_SMTP_PORT      porta (padrao 587)
- MFA_SMTP_USER      usuario de autenticacao
- MFA_SMTP_PASS      senha de autenticacao
- MFA_SMTP_FROM      remetente (padrao: MFA_SMTP_USER)
- MFA_SMTP_TLS       usar STARTTLS (padrao true)

Sem MFA_SMTP_HOST configurado, o servico entra em modo 'log only': o
codigo e impresso no log do servidor e a funcao retorna False. Isso
permite desenvolvimento local sem depender de servidor SMTP e sem
expor codigos reais em ambientes de teste.

Este modulo nao tem dependencia de Flask, o que o torna testavel de
forma isolada e reutilizavel por qualquer parte da aplicacao.
"""

import os
import smtplib
from email.message import EmailMessage


def is_configured() -> bool:
    """
    Indica se o envio real por SMTP esta configurado.

    Retorna True apenas quando MFA_SMTP_HOST esta presente no ambiente.
    """
    return bool(os.environ.get('MFA_SMTP_HOST'))


def send_code(recipient: str, code: str, ttl_minutes: int = 10) -> bool:
    """
    Envia o codigo OTP por e-mail.

    Retorna True se enviado por SMTP, False se apenas registrado no log
    (modo de desenvolvimento). Levanta excecao em caso de falha real de
    envio (host inacessivel, autenticacao recusada, etc.), para que o
    chamador possa decidir como tratar.

    Parametros:
    - recipient: endereco de destino
    - code: codigo em texto puro
    - ttl_minutes: validade informada no corpo da mensagem
    """
    if not is_configured():
        print(f"[MFA][DEV] Codigo para {recipient}: {code}")
        return False

    message = EmailMessage()
    message['Subject'] = 'Seu codigo de verificacao RFCC'
    message['From'] = os.environ.get('MFA_SMTP_FROM', os.environ['MFA_SMTP_USER'])
    message['To'] = recipient
    message.set_content(
        f"Seu codigo de verificacao e: {code}\n"
        f"Ele expira em {ttl_minutes} minutos.\n"
        f"Se voce nao solicitou, ignore esta mensagem."
    )

    host = os.environ['MFA_SMTP_HOST']
    port = int(os.environ.get('MFA_SMTP_PORT', '587'))
    use_tls = os.environ.get('MFA_SMTP_TLS', 'true').lower() == 'true'

    with smtplib.SMTP(host, port) as smtp:
        if use_tls:
            smtp.starttls()
        smtp.login(os.environ['MFA_SMTP_USER'], os.environ['MFA_SMTP_PASS'])
        smtp.send_message(message)
    return True