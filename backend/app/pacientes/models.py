"""
Projeto LIGA (RFCC) - Extensão e Ensino
Módulo de Gerenciamento de Pacientes, Prontuários, Procedimentos e Exames Preventivos.

Este módulo implementa uma arquitetura desacoplada e modular para a gestão de
pacientes e seu histórico de saúde. As tabelas foram projetadas para garantir:
1. Conformidade com a LGPD (separação estrita entre dados cadastrais e dados de saúde).
2. Flexibilidade no fluxo de recepção (suporte a pré-cadastro parcial).
3. Dinamismo no registro de procedimentos/exames sem necessidade de hardcode no código.
4. Rastreabilidade profissional completa de todas as inserções clínicas e administrativas.

ATUALIZADO (2026-08-31): Novos campos para conformidade com SUS e prestação de contas:
- Paciente: sexo (Feminino, Masculino, Outro) e raca_cor (padrão IBGE)
- ProntuarioItem: data_atendimento (data física do atendimento) e paciente_oncologico (flag booleana)
"""

from app.extensions import db, utcnow


# -----------------------------------------------------------------------------
# TABELA INTERMEDIÁRIA (N:N): Prontuário x Procedimentos Realizados
# -----------------------------------------------------------------------------
prontuario_procedimentos = db.Table(
    'prontuario_procedimentos',
    db.Column('prontuario_id', db.Integer, db.ForeignKey('prontuario_itens.id', ondelete='CASCADE'), primary_key=True),
    db.Column('procedimento_id', db.Integer, db.ForeignKey('procedimentos.id', ondelete='CASCADE'), primary_key=True)
)


class Procedimento(db.Model):
    """
    Cadastra dinamicamente qualquer procedimento ou exame clínico oferecido pela RFCC.
    Suporta ordenação personalizada e desativação lógica (soft delete) para preservar dados históricos.
    """
    __tablename__ = 'procedimentos'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    nome = db.Column(db.String(100), nullable=False, unique=True)
    categoria = db.Column(db.String(50), nullable=False)  # 'Preventivo', 'Ambulatorial', 'Consulta'
    ativo = db.Column(db.Boolean, default=True, nullable=False)
    ordem_exibicao = db.Column(db.Integer, default=0, nullable=False)  # Define prioridade de exibição

    def __repr__(self):
        return f'<Procedimento {self.nome} ({self.categoria}) - Ordem {self.ordem_exibicao}>'


class Paciente(db.Model):
    """
    Representa o registro administrativo de um paciente atendido na RFCC.
    
    ATUALIZADO: Novos campos obrigatórios para conformidade com SUS:
    - sexo: Sexo biológico do paciente (Feminino, Masculino, Outro)
           Obrigatório para prestação de contas e relatórios epidemiológicos.
    - raca_cor: Autodeclaração de raça/cor conforme padrão IBGE
                (Branca, Preta, Parda, Amarela, Indígena, Não Declarada)
                Obrigatório para relatórios do SUS.
    """
    __tablename__ = 'pacientes'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    nome = db.Column(db.String(100), nullable=False)
    cpf = db.Column(db.String(11), unique=True, nullable=False)
    telefone = db.Column(db.String(20), nullable=True)
    data_nascimento = db.Column(db.Date, nullable=True)
    cadastro_parcial = db.Column(db.Boolean, default=False, nullable=False)
    status = db.Column(db.String(20), nullable=False, default='Ativo')
    data_cadastro = db.Column(db.DateTime, default=utcnow)

    usuario_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=False)

    # =========================================================================
    # NOVOS CAMPOS - DEMANDA SUS/PRESTAÇÃO DE CONTAS
    # =========================================================================
    sexo = db.Column(
        db.String(10), 
        nullable=True, 
        default='Feminino'
    )
    """Sexo biológico do paciente. Valores: 'Feminino', 'Masculino', 'Outro'."""
    
    raca_cor = db.Column(
        db.String(20), 
        nullable=True, 
        default='Não Declarada'
    )
    """Autodeclaração de raça/cor. Valores: 'Branca', 'Preta', 'Parda', 'Amarela', 'Indígena', 'Não Declarada'."""

    criador = db.relationship(
        'Usuario',
        foreign_keys=[usuario_id],
        backref=db.backref('pacientes_cadastrados', lazy=True)
    )

    def __repr__(self):
        return f'<Paciente {self.nome} - CPF {self.cpf}>'


class ProntuarioItem(db.Model):
    """
    Representa uma evolução clínica ou registro histórico de atendimento do paciente.
    
    ATUALIZADO: Novos campos para rastreabilidade de atendimentos e relatórios SUS:
    - data_atendimento: Data em que o atendimento foi realizado fisicamente.
                        Diferente da data_registro (momento do lançamento no sistema).
                        Obrigatório para relatórios de prestação de contas.
    - paciente_oncologico: Flag booleana para identificar atendimentos relacionados
                          a tratamento oncológico. Utilizado para filtros e relatórios.
    """
    __tablename__ = 'prontuario_itens'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    paciente_id = db.Column(db.Integer, db.ForeignKey('pacientes.id', ondelete='CASCADE'), nullable=False)
    data_registro = db.Column(db.DateTime, default=utcnow)
    """Data e hora do registro no sistema (preenchido automaticamente)."""
    
    descricao_clinica = db.Column(db.Text, nullable=True)
    dados_dinamicos = db.Column(db.JSON, nullable=True)
    """Dados estruturados do formulário dinâmico (template)."""
    
    profissional_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=False)

    # =========================================================================
    # NOVOS CAMPOS - DEMANDA SUS/PRESTAÇÃO DE CONTAS
    # =========================================================================
    data_atendimento = db.Column(
        db.Date, 
        nullable=True
    )
    """
    Data física do atendimento (quando o paciente foi realmente atendido).
    Diferente da data_registro (momento do lançamento no sistema).
    Obrigatório para relatórios de prestação de contas.
    """
    
    paciente_oncologico = db.Column(
        db.Boolean, 
        default=False, 
        nullable=False
    )
    """
    Indica se o atendimento está relacionado a tratamento oncológico.
    Utilizado para filtros em relatórios e prestação de contas ao SUS.
    """

    paciente = db.relationship(
        'Paciente', 
        backref=db.backref('historico_clinico', lazy=True, cascade="all, delete-orphan"),
        foreign_keys=[paciente_id]
    )

    profissional = db.relationship(
        'Usuario',
        foreign_keys=[profissional_id]
    )

    procedimentos = db.relationship(
        'Procedimento',
        secondary=prontuario_procedimentos,
        lazy='subquery',
        backref=db.backref('atendimentos', lazy=True)
    )

    def __repr__(self):
        return f'<ProntuarioItem ID {self.id} do Paciente_ID {self.paciente_id}>'


class ExamePreventivo(db.Model):
    """
    Entidade especializada para o armazenamento estruturado de exames preventivos (Papanicolau).
    """
    __tablename__ = 'exames_preventivos'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    paciente_id = db.Column(db.Integer, db.ForeignKey('pacientes.id', ondelete='CASCADE'), nullable=False)
    data_registro = db.Column(db.DateTime, default=utcnow)
    
    epitelio_representado = db.Column(db.String(100), nullable=True)
    microbiologia = db.Column(db.String(250), nullable=True)
    resultado = db.Column(db.Text, nullable=True)
    conduta = db.Column(db.Text, nullable=True)
    
    profissional_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=False)

    paciente = db.relationship(
        'Paciente', 
        backref=db.backref('preventivos', lazy=True, cascade="all, delete-orphan")
    )
    profissional = db.relationship('Usuario', foreign_keys=[profissional_id])

    def __repr__(self):
        return f'<ExamePreventivo Paciente {self.paciente_id} - {self.data_registro.strftime("%Y-%m-%d")}>'


class TemplateProntuario(db.Model):
    """
    Modelos de Prontuário Parametrizados (Ex: Papanicolau, Mastologia, Triagem).
    """
    __tablename__ = 'templates_prontuario'

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    titulo = db.Column(db.String(100), nullable=False, unique=True)
    categoria = db.Column(db.String(50), nullable=False)
    descricao = db.Column(db.String(255), nullable=True)
    ativo = db.Column(db.Boolean, default=True, nullable=False)
    
    campos_schema = db.Column(db.JSON, nullable=False)
    data_criacao = db.Column(db.DateTime, default=utcnow)

    def __repr__(self):
        return f'<TemplateProntuario {self.titulo}>'