"""
Projeto LIGA (RFCC) - Extensao e Ensino

Modelo de dados para o gerenciamento de Especialidades e Agendamentos
de Consultas.

Nota sobre indices:
Os indices `ix_agendamentos_*` e `ix_disponibilidades_*` foram criados
originalmente pela migracao 4c702911eb8b via `op.create_index`, sem
contrapartida no `models.py`. Isso fazia o autogenerate propor a remocao
deles a cada nova migracao. Os indices foram declarados abaixo em
`__table_args__` para que o `models.py` reflita o schema real do banco e
o autogenerate nao os trate mais como "extras".

O horario e obtido via `utcnow()` de `app.extensions`, que substitui
`datetime.utcnow()` (deprecado no Python 3.12) mantendo o retorno
naive em UTC, compativel com as colunas `db.DateTime` sem timezone.
"""

from app.extensions import db, utcnow


# Tabela associativa N:N entre Usuarios (Especialistas) e Especialidades.
especialistas_especialidades = db.Table(
    'especialistas_especialidades',
    db.Column(
        'usuario_id',
        db.Integer,
        db.ForeignKey('usuarios.id', ondelete='CASCADE'),
        primary_key=True
    ),
    db.Column(
        'especialidade_id',
        db.Integer,
        db.ForeignKey('especialidades.id', ondelete='CASCADE'),
        primary_key=True
    )
)


class Especialidade(db.Model):
    """
    Especialidade medica ou area de atendimento.

    Uma especialidade pode ser recorrente (ex.: exames preventivos com
    intervalo em meses) ou pontual. O campo `ordem_exibicao` controla a
    ordem em listagens no frontend.
    """

    __tablename__ = 'especialidades'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    nome = db.Column(db.String(100), nullable=False, unique=True)
    area_atuacao = db.Column(db.String(50), nullable=False)
    descricao_preparo = db.Column(db.Text, nullable=True)
    recorrente = db.Column(db.Boolean, default=False, nullable=False)
    intervalo_meses = db.Column(db.Integer, nullable=True)
    ativo = db.Column(db.Boolean, default=True, nullable=False)
    ordem_exibicao = db.Column(db.Integer, default=0, nullable=False)
    data_criacao = db.Column(db.DateTime, default=utcnow)

    # Relacionamento N:N com Usuario, via tabela associativa.
    especialistas = db.relationship(
        'Usuario',
        secondary=especialistas_especialidades,
        backref=db.backref('especialidades_vinculadas', lazy='dynamic')
    )

    def __repr__(self):
        return f'<Especialidade {self.nome}>'


class Agendamento(db.Model):
    """
    Consulta ou exame agendado para uma paciente.

    Cada agendamento referencia uma paciente, uma especialidade e uma
    profissional. O campo `profissional_id` e nullable para preservar
    agendamentos legados antes do backfill definitivo. O campo
    `criado_por` rastreia qual usuario inseriu o registro.
    """

    __tablename__ = 'agendamentos'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    paciente_id = db.Column(
        db.Integer,
        db.ForeignKey('pacientes.id', ondelete='CASCADE'),
        nullable=False
    )
    especialidade_id = db.Column(
        db.Integer,
        db.ForeignKey('especialidades.id', ondelete='CASCADE'),
        nullable=False
    )
    # Profissional escolhida para o atendimento. Nullable temporariamente
    # para preservar agendamentos legados antes do backfill definitivo.
    profissional_id = db.Column(
        db.Integer,
        db.ForeignKey('usuarios.id', ondelete='RESTRICT'),
        nullable=True
    )

    data = db.Column(db.Date, nullable=False)
    horario = db.Column(db.String(5), nullable=False)  # Formato "HH:MM"
    status = db.Column(
        db.String(20),
        nullable=False,
        default='confirmado'
    )  # confirmado, cancelado, realizado
    data_criacao = db.Column(db.DateTime, default=utcnow)

    # Rastreia qual usuario (Voluntaria/Coordenadora) inseriu o registro.
    criado_por = db.Column(
        db.Integer,
        db.ForeignKey('usuarios.id'),
        nullable=False
    )

    # Relacionamentos para buscas e relatorios eficientes.
    paciente = db.relationship(
        'Paciente',
        backref=db.backref('agendamentos', lazy=True)
    )
    especialidade = db.relationship(
        'Especialidade',
        backref=db.backref('agendamentos', lazy=True)
    )
    criador = db.relationship('Usuario', foreign_keys=[criado_por])
    profissional = db.relationship('Usuario', foreign_keys=[profissional_id])

    __table_args__ = (
        db.Index('ix_agendamentos_data', 'data'),
        db.Index('ix_agendamentos_profissional_id', 'profissional_id'),
        db.Index('ix_agendamentos_status', 'status'),
    )

    def __repr__(self):
        return (
            f'<Agendamento Paciente_ID {self.paciente_id} '
            f'em {self.data} as {self.horario}>'
        )


class DisponibilidadeAgenda(db.Model):
    """
    Regra administrativa que gera horarios possiveis de atendimento.

    `dia_semana` usa a convencao do Python: 0 = segunda-feira e 6 =
    domingo. Uma regra recorrente informa `dia_semana`; uma excecao ou
    bloqueio informa `data_especifica`. Bloqueios podem ter
    `especialidade_id` nulo para bloquear toda a agenda da profissional.
    """

    __tablename__ = 'disponibilidades_agenda'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    especialidade_id = db.Column(
        db.Integer,
        db.ForeignKey('especialidades.id', ondelete='CASCADE'),
        nullable=True
    )
    profissional_id = db.Column(
        db.Integer,
        db.ForeignKey('usuarios.id', ondelete='RESTRICT'),
        nullable=False
    )
    tipo = db.Column(db.String(20), nullable=False, default='recorrente')
    dia_semana = db.Column(db.Integer, nullable=True)
    data_especifica = db.Column(db.Date, nullable=True)
    hora_inicio = db.Column(db.String(5), nullable=False)
    hora_fim = db.Column(db.String(5), nullable=False)
    duracao_minutos = db.Column(db.Integer, nullable=False, default=30)
    intervalo_minutos = db.Column(db.Integer, nullable=False, default=0)
    limite_vagas = db.Column(db.Integer, nullable=False, default=1)
    vigencia_inicio = db.Column(db.Date, nullable=True)
    vigencia_fim = db.Column(db.Date, nullable=True)
    local_atendimento = db.Column(db.String(120), nullable=True)
    observacoes = db.Column(db.Text, nullable=True)
    ativo = db.Column(db.Boolean, nullable=False, default=True)
    criado_por_id = db.Column(
        db.Integer,
        db.ForeignKey('usuarios.id'),
        nullable=False
    )
    atualizado_por_id = db.Column(
        db.Integer,
        db.ForeignKey('usuarios.id'),
        nullable=True
    )
    criado_em = db.Column(
        db.DateTime,
        default=utcnow,
        nullable=False
    )
    atualizado_em = db.Column(
        db.DateTime,
        default=utcnow,
        onupdate=utcnow,
        nullable=False
    )

    especialidade = db.relationship(
        'Especialidade',
        foreign_keys=[especialidade_id]
    )
    profissional = db.relationship('Usuario', foreign_keys=[profissional_id])
    criado_por = db.relationship('Usuario', foreign_keys=[criado_por_id])
    atualizado_por = db.relationship(
        'Usuario',
        foreign_keys=[atualizado_por_id]
    )

    __table_args__ = (
        db.CheckConstraint(
            "tipo IN ('recorrente', 'data_especifica', 'bloqueio')",
            name='ck_disponibilidade_tipo'
        ),
        db.CheckConstraint(
            'dia_semana IS NULL OR (dia_semana >= 0 AND dia_semana <= 6)',
            name='ck_disponibilidade_dia_semana'
        ),
        db.CheckConstraint(
            'duracao_minutos > 0',
            name='ck_disponibilidade_duracao_positiva'
        ),
        db.CheckConstraint(
            'intervalo_minutos >= 0',
            name='ck_disponibilidade_intervalo_nao_negativo'
        ),
        db.CheckConstraint(
            'limite_vagas > 0',
            name='ck_disponibilidade_limite_positivo'
        ),
        db.Index('ix_disponibilidades_profissional_id', 'profissional_id'),
        db.Index('ix_disponibilidades_especialidade_id', 'especialidade_id'),
        db.Index('ix_disponibilidades_ativo', 'ativo'),
    )

    def __repr__(self):
        return (
            f'<DisponibilidadeAgenda {self.id} '
            f'profissional={self.profissional_id} '
            f'tipo={self.tipo} ativo={self.ativo}>'
        )