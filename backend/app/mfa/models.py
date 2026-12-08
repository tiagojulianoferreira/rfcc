"""
Modelos do domínio MFA.

Responsabilidades:
- registrar desafios de login pendentes (segundo fator);
- armazenar códigos de recuperação (apenas hash);
- manter trilha de auditoria de eventos MFA.

Nenhuma tabela existente é alterada.
"""

from app.extensions import db, utcnow


class MfaChallenge(db.Model):
    """
    Desafio de segundo fator emitido após a senha correta.

    O cliente recebe um `challenge_id` opaco e precisa enviar o código
    recebido por e-mail (ou app autenticador) para concluir o login.
    """

    __tablename__ = 'mfa_challenges'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey('usuarios.id', ondelete='CASCADE'),
        nullable=False,
        index=True
    )
    challenge_id = db.Column(
        db.String(64),
        unique=True,
        nullable=False,
        index=True
    )
    method = db.Column(db.String(20), nullable=False)
    code_hash = db.Column(db.String(255), nullable=True)
    created_at = db.Column(
        db.DateTime,
        nullable=False,
        default=utcnow,
        index=True
    )
    expires_at = db.Column(db.DateTime, nullable=False)
    consumed_at = db.Column(db.DateTime, nullable=True)
    attempts = db.Column(
        db.Integer,
        nullable=False,
        default=0,
        server_default='0'
    )
    source_ip = db.Column(db.String(45), nullable=True)
    user_agent = db.Column(db.String(255), nullable=True)

    user = db.relationship('Usuario', backref='mfa_challenges')

    __table_args__ = (
        db.CheckConstraint(
            "method IN ('email', 'totp')",
            name='ck_mfa_challenge_method'
        ),
    )

    def is_expired(self) -> bool:
        return utcnow() >= self.expires_at

    def is_consumed(self) -> bool:
        return self.consumed_at is not None

    def __repr__(self):
        return f'<MfaChallenge user_id={self.user_id} method={self.method}>'


class MfaRecoveryCode(db.Model):
    """
    Códigos de recuperação de uso único.

    Armazenados apenas como hash SHA-256. O usuário recebe os códigos em
    claro uma única vez, no momento da geração.
    """

    __tablename__ = 'mfa_recovery_codes'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey('usuarios.id', ondelete='CASCADE'),
        nullable=False,
        index=True
    )
    code_hash = db.Column(db.String(64), unique=True, nullable=False)
    created_at = db.Column(
        db.DateTime,
        nullable=False,
        default=utcnow
    )
    used_at = db.Column(db.DateTime, nullable=True)

    user = db.relationship('Usuario', backref='mfa_recovery_codes')

    def is_used(self) -> bool:
        return self.used_at is not None

    def __repr__(self):
        return f'<MfaRecoveryCode user_id={self.user_id}>'


class MfaEvent(db.Model):
    """
    Trilha de auditoria de eventos MFA.

    Permite investigar tentativas suspeitas e alimentar relatórios.
    """

    __tablename__ = 'mfa_events'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey('usuarios.id', ondelete='SET NULL'),
        nullable=True,
        index=True
    )
    event_type = db.Column(db.String(40), nullable=False)
    details = db.Column(db.Text, nullable=True)
    source_ip = db.Column(db.String(45), nullable=True)
    created_at = db.Column(
        db.DateTime,
        nullable=False,
        default=utcnow,
        index=True
    )

    def __repr__(self):
        return f'<MfaEvent type={self.event_type} user_id={self.user_id}>'