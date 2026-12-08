"""
Projeto LIGA/RFCC — Modelos de autenticação e cadastro profissional.

Responsabilidades deste módulo:
- identidade, credenciais e perfil de acesso em Usuario;
- categorias profissionais;
- ficha profissional vinculada a Usuario;
- registros em conselhos profissionais;
- token_version para revogação de sessões JWT;
- campos de autenticação em duas etapas (MFA) e identidade federada
  via Google OpenID Connect.

Convenção de nomenclatura adotada neste módulo:
- identificadores de código (classes, funções, colunas, variáveis) em
  inglês, conforme padronização do projeto;
- docstrings, comentários e mensagens de erro em pt-BR, para manter a
  documentação acessível à equipe e aos voluntários.

A tabela associativa especialistas_especialidades permanece no módulo de
agendamento e continua referenciando usuarios.id. Os modelos auxiliares
de MFA (MfaChallenge, MfaRecoveryCode, MfaEvent) e a tabela
EmailChangeRequest vivem em `app/mfa/models.py`, preservando a coesão
deste módulo e a direção de dependência (mfa -> auth).

O horário é obtido via `utcnow()` de `app.extensions`, que substitui
`datetime.utcnow()` (deprecado no Python 3.12) mantendo o retorno
naive em UTC, compatível com as colunas `db.DateTime` sem timezone.
"""

from werkzeug.security import check_password_hash, generate_password_hash

from app.extensions import db, utcnow


class Perfil(db.Model):
    """
    Perfil de autorização de rotas do sistema.

    O perfil determina quais rotas o usuário pode acessar via
    `requer_perfil_db`. É uma decisão administrativa e não deve ser
    autoeditável pelo próprio usuário.
    """

    __tablename__ = 'perfis'

    id = db.Column(db.Integer, primary_key=True)
    nome = db.Column(db.String(50), unique=True, nullable=False)

    usuarios = db.relationship(
        'Usuario',
        back_populates='perfil',
        lazy=True
    )

    def __repr__(self):
        return f'<Perfil {self.nome}>'


class CategoriaProfissional(db.Model):
    """
    Categoria de atuação, independente do perfil de acesso.

    Exemplos: Médica, Nutricionista, Psicóloga, Fisioterapeuta. Uma
    usuária pode ter perfil de acesso `Profissional` e categoria
    `Fisioterapeuta`, por exemplo.
    """

    __tablename__ = 'categorias_profissionais'

    id = db.Column(db.Integer, primary_key=True)
    codigo = db.Column(db.String(40), unique=True, nullable=False)
    nome = db.Column(db.String(100), unique=True, nullable=False)
    conselho_padrao = db.Column(db.String(30), nullable=True)
    exige_registro = db.Column(
        db.Boolean,
        nullable=False,
        default=True,
        server_default=db.true()
    )
    ativo = db.Column(
        db.Boolean,
        nullable=False,
        default=True,
        server_default=db.true()
    )

    profissionais = db.relationship(
        'Profissional',
        back_populates='categoria',
        lazy=True
    )

    def __repr__(self):
        return f'<CategoriaProfissional {self.codigo}>'


class Usuario(db.Model):
    """
    Usuário do sistema ou profissional cadastrada sem login.

    A separação entre `ativo` e `pode_login` é intencional:

    - `ativo` indica vigência do cadastro para uso na agenda;
    - `pode_login` indica exclusivamente a permissão para autenticar.

    Uma profissional pode estar ativa para a agenda e sem permissão de
    login. A liberação ou revogação de login é decisão administrativa
    da Coordenadora e não altera o perfil profissional da pessoa.
    """

    __tablename__ = 'usuarios'

    id = db.Column(db.Integer, primary_key=True)
    nome = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(100), unique=True, nullable=False)
    senha_hash = db.Column(db.String(200), nullable=False)

    perfil_id = db.Column(
        db.Integer,
        db.ForeignKey('perfis.id'),
        nullable=False
    )
    perfil = db.relationship(
        'Perfil',
        back_populates='usuarios'
    )

    # Vigência do cadastro. Uma profissional inativa não deve ser usada
    # para novos horários, mas seu histórico deve ser preservado.
    ativo = db.Column(
        db.Boolean,
        nullable=False,
        default=True,
        server_default=db.true()
    )

    # Permissão independente para autenticar no sistema. Uma profissional
    # pode estar ativa para a agenda e permanecer com pode_login=False.
    pode_login = db.Column(
        db.Boolean,
        nullable=False,
        default=True,
        server_default=db.true()
    )

    # Versão do token para revogação de sessões. Incrementada sempre que
    # se deseja invalidar tokens já emitidos (troca de senha, desativação
    # de login, troca de e-mail). O callback `token_verification_loader`
    # em `create_app` compara este valor com o do payload JWT.
    token_version = db.Column(
        db.Integer,
        nullable=False,
        default=1,
        server_default='1'
    )

    # ------------------------------------------------------------------
    # Autenticação em duas etapas e identidade federada
    # ------------------------------------------------------------------

    # Segundo fator habilitado? Independente de `pode_login`.
    mfa_enabled = db.Column(
        db.Boolean,
        nullable=False,
        default=False,
        server_default=db.false()
    )

    # Método primário de MFA: 'email' ou 'totp'.
    # Definido no momento da habilitação e usado para decidir qual
    # desafio emitir no login.
    mfa_preferred_method = db.Column(db.String(20), nullable=True)

    # Segredo TOTP cifrado de forma reversível com a SECRET_KEY da
    # aplicação (Fernet / AES-128-CBC com HMAC SHA-256). Não é um hash:
    # a validação de códigos TOTP exige o segredo em claro no servidor,
    # pois o app autenticador do usuário não compartilha estado conosco.
    # A cifragem protege o segredo contra vazamento do banco sem a chave.
    totp_secret_encrypted = db.Column(db.String(255), nullable=True)

    # Auditoria: momento em que o MFA foi habilitado.
    mfa_enabled_at = db.Column(db.DateTime, nullable=True)

    # Vínculo com Google (claim `sub` do id_token). Nullable: contas
    # sem Google. `unique=True` impede que o mesmo sub seja vinculado
    # a dois usuários.
    google_sub = db.Column(db.String(255), nullable=True, unique=True)
    google_email = db.Column(db.String(150), nullable=True)

    # ------------------------------------------------------------------
    # Vínculos com outros domínios
    # ------------------------------------------------------------------

        # FK com use_alter=True para resolver o ciclo entre `pacientes` e
    # `usuarios`: `usuarios.paciente_id` aponta para `pacientes.id`, e
    # `pacientes.usuario_id` aponta para `usuarios.id`. Sem a marcação,
    # o SQLAlchemy não consegue ordenar as tabelas em operações de DDL
    # (como `db.drop_all()` em testes) e emite um SAWarning.
    #
    # O nome explícito (`fk_usuarios_paciente_id`) torna a constraint
    # identificável em inspeções do banco e em migrações futuras. Sem
    # uma migração que recrie a FK, o SQLite mantém o nome interno, mas
    # a marcação `use_alter` já resolve a ordenação no metadata.
    paciente_id = db.Column(
        db.Integer,
        db.ForeignKey(
            'pacientes.id',
            use_alter=True,
            name='fk_usuarios_paciente_id',
        ),
        nullable=True
    )
    paciente = db.relationship(
        'Paciente',
        backref=db.backref('usuario_login', uselist=False),
        foreign_keys=[paciente_id]
    )

    profissional = db.relationship(
        'Profissional',
        back_populates='usuario',
        uselist=False,
        cascade='all, delete-orphan'
    )

    # ------------------------------------------------------------------
    # Métodos de autenticação
    # ------------------------------------------------------------------

    def pode_autenticar(self):
        """Retorna se o usuário pode iniciar uma sessão."""
        return bool(self.ativo and self.pode_login)

    def definir_senha(self, senha_texto_puro):
        """Gera o hash da senha em texto puro e armazena em `senha_hash`."""
        self.senha_hash = generate_password_hash(senha_texto_puro)

    def verificar_senha(self, senha_texto_puro):
        """Confere a senha em texto puro contra o hash armazenado."""
        if not senha_texto_puro or not self.senha_hash:
            return False
        return check_password_hash(self.senha_hash, senha_texto_puro)

    def revogar_tokens(self):
        """
        Incrementa `token_version` para invalidar todas as sessões
        existentes. O próximo login emitirá um token com a nova versão.
        """
        self.token_version = (self.token_version or 0) + 1

    def can_use_mfa(self) -> bool:
        """
        Indica se a conta pode habilitar ou usar segundo fator.

        Depende de a conta estar ativa e com permissão de login. Uma
        conta apenas ativa para a agenda, sem login, não usa MFA.
        """
        return bool(self.ativo and self.pode_login)

    def clear_mfa(self):
        """
        Limpa os campos de MFA do usuário.

        Não remove registros das tabelas `MfaChallenge`,
        `MfaRecoveryCode` ou `MfaEvent`. Essa limpeza é responsabilidade
        do serviço `app.mfa.services.cleanup.clear_user_mfa`, que também
        remove as linhas das tabelas auxiliares. A divisão existe para
        que `Usuario` não precise conhecer tabelas de outro módulo.
        """
        self.mfa_enabled = False
        self.mfa_preferred_method = None
        self.totp_secret_encrypted = None
        self.mfa_enabled_at = None

    def __repr__(self):
        estado = 'ativo' if self.ativo else 'inativo'
        acesso = 'com-login' if self.pode_login else 'sem-login'
        mfa = 'mfa-on' if self.mfa_enabled else 'mfa-off'
        return f'<Usuario {self.email} ({estado}, {acesso}, {mfa})>'


class Profissional(db.Model):
    """Dados profissionais complementares de um Usuario."""

    __tablename__ = 'profissionais'

    id = db.Column(db.Integer, primary_key=True)
    usuario_id = db.Column(
        db.Integer,
        db.ForeignKey('usuarios.id', ondelete='CASCADE'),
        nullable=False,
        unique=True
    )
    categoria_id = db.Column(
        db.Integer,
        db.ForeignKey('categorias_profissionais.id', ondelete='RESTRICT'),
        nullable=False
    )
    telefone_profissional = db.Column(db.String(30), nullable=True)
    observacoes = db.Column(db.Text, nullable=True)
    criado_em = db.Column(
        db.DateTime,
        nullable=False,
        default=utcnow
    )
    atualizado_em = db.Column(
        db.DateTime,
        nullable=False,
        default=utcnow,
        onupdate=utcnow
    )

    usuario = db.relationship(
        'Usuario',
        back_populates='profissional'
    )
    categoria = db.relationship(
        'CategoriaProfissional',
        back_populates='profissionais'
    )
    registros = db.relationship(
        'RegistroProfissional',
        back_populates='profissional',
        cascade='all, delete-orphan',
        order_by=(
            'RegistroProfissional.principal.desc(), '
            'RegistroProfissional.id.asc()'
        )
    )

    def __repr__(self):
        return f'<Profissional usuario_id={self.usuario_id}>'


class RegistroProfissional(db.Model):
    """Registro de conselho profissional, como CRM, CRN, CRP ou CREFITO."""

    __tablename__ = 'registros_profissionais'

    id = db.Column(db.Integer, primary_key=True)
    profissional_id = db.Column(
        db.Integer,
        db.ForeignKey('profissionais.id', ondelete='CASCADE'),
        nullable=False
    )
    conselho = db.Column(db.String(30), nullable=False)
    numero = db.Column(db.String(40), nullable=False)
    uf = db.Column(db.String(2), nullable=False)
    situacao = db.Column(
        db.String(20),
        nullable=False,
        default='informado',
        server_default='informado'
    )
    principal = db.Column(
        db.Boolean,
        nullable=False,
        default=True,
        server_default=db.true()
    )
    observacoes = db.Column(db.Text, nullable=True)
    criado_em = db.Column(
        db.DateTime,
        nullable=False,
        default=utcnow
    )
    atualizado_em = db.Column(
        db.DateTime,
        nullable=False,
        default=utcnow,
        onupdate=utcnow
    )

    profissional = db.relationship(
        'Profissional',
        back_populates='registros'
    )

    __table_args__ = (
        db.UniqueConstraint(
            'conselho',
            'numero',
            'uf',
            name='uq_registro_conselho_numero_uf'
        ),
        db.CheckConstraint(
            "situacao IN ('informado', 'pendente', 'confirmado', 'inativo')",
            name='ck_registro_situacao'
        ),
        db.CheckConstraint(
            'length(uf) = 2',
            name='ck_registro_uf_dois_caracteres'
        ),
    )

    def __repr__(self):
        return (
            f'<RegistroProfissional {self.conselho}/{self.numero}-{self.uf}>'
        )