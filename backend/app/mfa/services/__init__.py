"""
Servicos internos do modulo MFA.

Cada servico concentra a logica de uma operacao sensivel, mantendo as
rotas finas e faceis de auditar.

Servicos disponiveis:
- email_otp: envio de codigo por e-mail;
- totp_cipher: cifra e decifra do segredo TOTP;
- totp: geracao e validacao de TOTP e QR Code;
- recovery: geracao de codigos de recuperacao;
- cleanup: limpeza de dados MFA de um usuario;
- google_oidc: validacao de id_token do Google;
- challenge: emissao e validacao de desafios.
"""