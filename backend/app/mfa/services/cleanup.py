"""
Limpeza de dados MFA de um usuario.

Usado quando a conta e desativada, tem login revogado, ou o MFA e
desabilitado pelo proprio usuario. Remove:

- desafios pendentes em `mfa_challenges`;
- codigos de recuperacao em `mfa_recovery_codes`;
- os campos de MFA do usuario (`mfa_enabled`, `mfa_preferred_method`,
  `totp_secret_encrypted`, `mfa_enabled_at`), via `usuario.clear_mfa`.

Nao faz commit. O chamador decide quando persistir. Isso permite
combinar a limpeza com outras alteracoes na mesma transacao, como
desativar a conta e revogar tokens.
"""

from app.mfa.models import MfaChallenge, MfaRecoveryCode


def clear_user_mfa(usuario) -> None:
    """
    Remove desafios pendentes, codigos de recuperacao e limpa os campos
    de MFA do usuario. Nao faz commit; o chamador decide quando
    persistir as alteracoes.
    """
    MfaChallenge.query.filter_by(user_id=usuario.id).delete()
    MfaRecoveryCode.query.filter_by(user_id=usuario.id).delete()
    usuario.clear_mfa()