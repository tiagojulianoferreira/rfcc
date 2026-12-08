"""
Modelos do dominio de autoatendimento da conta.

Responsabilidades:
- registrar solicitacoes de troca de e-mail pendentes de confirmacao.

Nenhuma tabela existente e alterada. A tabela referencia `usuarios.id`
com ON DELETE CASCADE, pois uma solicitacao pendente nao faz sentido
apos a remocao do usuario.

A troca de e-mail exige confirmacao no endereco atual e no novo. Isso
impede que alguem com uma sessao comprometida troque o e-mail e assuma
a conta: o atacante precisaria controlar tambem a caixa postal atual
da vitima. Os codigos sao armazenados como hash SHA-256; o texto em
claro so existe no e-mail enviado e na memoria durante a requisicao.

O horario e obtido via `utcnow()` de `app.extensions`, que substitui
`datetime.utcnow()` (deprecado no Python 3.12) mantendo o retorno
naive em UTC, compativel com as colunas `db.DateTime` sem timezone.
"""

from app.extensions import db, utcnow


class EmailChangeRequest(db.Model):
    """
    Solicitacao de troca de e-mail em duas etapas.

    Ciclo de vida:
    1. Usuario autenticado informa novo e-mail e senha atual.
    2. Servico valida senha, unicidade e formato; cria esta solicitacao.
    3. Dois codigos sao gerados: um para o e-mail atual, outro para o novo.
    4. Cada codigo e enviado ao respectivo endereco.
    5. Usuario confirma informando change_id e os dois codigos.
    6. Servico valida, atualiza `usuarios.email` e revoga sessoes.

    Expira em 15 minutos (configurado no servico, nao aqui). Apos
    MAX_ATTEMPTS tentativas invalidas, a solicitacao fica bloqueada.
    """

    __tablename__ = 'account_email_change_requests'

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey('usuarios.id', ondelete='CASCADE'),
        nullable=False,
        index=True
    )
    change_id = db.Column(
        db.String(64),
        nullable=False
    )
    new_email = db.Column(db.String(150), nullable=False)
    current_code_hash = db.Column(db.String(255), nullable=False)
    new_code_hash = db.Column(db.String(255), nullable=False)
    created_at = db.Column(
        db.DateTime,
        nullable=False,
        default=utcnow,
        index=True
    )
    expires_at = db.Column(db.DateTime, nullable=False)
    confirmed_at = db.Column(db.DateTime, nullable=True)
    attempts = db.Column(
        db.Integer,
        nullable=False,
        default=0,
        server_default='0'
    )

    user = db.relationship('Usuario', backref='email_change_requests')

    __table_args__ = (
        db.UniqueConstraint(
            'change_id',
            name='uq_email_change_requests_change_id'
        ),
    )

    def is_expired(self) -> bool:
        """Indica se a solicitacao passou do prazo de validade."""
        return utcnow() >= self.expires_at

    def is_confirmed(self) -> bool:
        """Indica se a solicitacao ja foi confirmada."""
        return self.confirmed_at is not None

    def __repr__(self):
        return f'<EmailChangeRequest user_id={self.user_id}>'