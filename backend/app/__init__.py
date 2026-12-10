"""
Projeto LIGA (RFCC) - Extensão e Ensino
Application Factory com documentação Swagger (Flasgger) altamente didática.
"""

import os
import click

from flask import Flask
from flasgger import Swagger

from app.extensions import db, migrate, jwt, cors, limiter
from app.auth import auth_bp
from app.pacientes import pacientes_bp
from app.agendamento import agendamentos_bp
from app.relatorios import relatorios_bp
from app.account import account_bp
from app.mfa import mfa_bp


# ============================================================================
# JWT Token Versioning - Callback de Verificação
# ============================================================================
#
# Registrado uma única vez, no nível do módulo, e não dentro de
# create_app(). O JWTManager é um singleton de processo: cada chamada de
# create_app() acumularia mais um callback na lista interna, e o último
# registrado passaria a ser usado. Em produção isso não aparece porque
# create_app() roda uma vez. Em testes, que criam o app por fixture, o
# acúmulo fazia o loader ativo pertencer a outro app, resultando em 401
# espúrios em tokens válidos.
#
# A função lê o usuário via db.session, que só existe quando há
# app_context ativo. Durante uma requisição HTTP ou em testes com
# fixture, isso sempre é verdade.

@jwt.token_verification_loader
def verify_token_version(jwt_header, jwt_payload):
    """
    Verifica se a versão do token bate com a versão do usuário no banco.

    Retorna True se o token pode ser aceito, False caso contrário. O
    Flask-JWT-Extended traduz False em 401.

    Um token é rejeitado quando:

    - o sub do payload está ausente ou não é inteiro;
    - o usuário não existe mais;
    - a conta está inativa (ativo=False);
    - o login foi revogado (pode_login=False);
    - o token_version do payload não bate com o do banco.

    O flag JWT_SKIP_TOKEN_VERSION_CHECK, quando True em app.config, faz
    a função retornar True sem checar. Útil para testes específicos que
    precisam contornar a checagem de versão.
    """
    from flask import current_app
    from app.auth.models import Usuario

    if current_app.config.get('JWT_SKIP_TOKEN_VERSION_CHECK'):
        return True

    try:
        usuario_id = jwt_payload.get('sub')
        if not usuario_id:
            return False

        try:
            user_id = int(usuario_id)
        except (TypeError, ValueError):
            return False

        usuario = db.session.get(Usuario, user_id)
        if not usuario:
            return False

        if not usuario.ativo or not usuario.pode_login:
            return False

        token_version = jwt_payload.get('token_version', 0)
        db_version = usuario.token_version or 1
        return token_version == db_version
    except Exception:
        # Em caso de erro inesperado, rejeita o token por segurança.
        # Não propaga exceção nem loga detalhe técnico ao cliente.
        return False


def register_commands(app):
    from app.auth.models import Perfil

    @app.cli.command("seed-db")
    def seed_db():
        """Popula o banco de dados com os perfis e categorias padrão."""
        perfis_padrao = ["Coordenadora", "Enfermeira", "Atendente", "Profissional"]

        for nome in perfis_padrao:
            perfil_existente = Perfil.query.filter_by(nome=nome).first()
            if not perfil_existente:
                novo_perfil = Perfil(nome=nome)
                db.session.add(novo_perfil)
                print(f"Perfil '{nome}' criado.")
            else:
                print(f"Perfil '{nome}' ja existe.")

        from app.auth.models import CategoriaProfissional
        categorias_padrao = [
            {'codigo': 'MED', 'nome': 'Médica', 'conselho_padrao': 'CRM', 'exige_registro': True},
            {'codigo': 'NUT', 'nome': 'Nutricionista', 'conselho_padrao': 'CRN', 'exige_registro': True},
            {'codigo': 'PSI', 'nome': 'Psicóloga', 'conselho_padrao': 'CRP', 'exige_registro': True},
            {'codigo': 'FIS', 'nome': 'Fisioterapeuta', 'conselho_padrao': 'CREFITO', 'exige_registro': True},
            {'codigo': 'ENF', 'nome': 'Enfermeira', 'conselho_padrao': 'COREN', 'exige_registro': True},
            {'codigo': 'AUX', 'nome': 'Auxiliar de Saúde', 'conselho_padrao': None, 'exige_registro': False},
            {'codigo': 'ACS', 'nome': 'Agente Comunitária de Saúde', 'conselho_padrao': None, 'exige_registro': False},
        ]

        for cat in categorias_padrao:
            existente = CategoriaProfissional.query.filter_by(codigo=cat['codigo']).first()
            if not existente:
                nova_cat = CategoriaProfissional(
                    codigo=cat['codigo'],
                    nome=cat['nome'],
                    conselho_padrao=cat['conselho_padrao'],
                    exige_registro=cat['exige_registro'],
                    ativo=True
                )
                db.session.add(nova_cat)
                print(f"Categoria '{cat['nome']}' criada.")
            else:
                print(f"Categoria '{cat['nome']}' ja existe.")

        try:
            db.session.commit()
            click.echo("\nBanco de dados populado com sucesso.")
            click.echo("Perfis: Coordenadora, Enfermeira, Atendente, Profissional")
            click.echo("Categorias: Medica, Nutricionista, Psicologa, Fisioterapeuta, Enfermeira, Auxiliar de Saude, Agente Comunitaria de Saude")
        except Exception as e:
            db.session.rollback()
            click.echo(f"Erro ao popular o banco: {e}")


def create_app():
    app = Flask(__name__)

    # Configurações do ecossistema e chaves de segurança
    app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'diretoria_liga_secreta_ifsc_rfcc_2026_key')
    app.config['SQLALCHEMY_DATABASE_URI'] = os.environ.get('DATABASE_URL', 'sqlite:///liga.db')
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
    app.config['JWT_SECRET_KEY'] = os.environ.get('JWT_SECRET_KEY', 'token_liga_seguro_hash_assinatura_32bytes')
    app.config['JWT_TOKEN_LOCATION'] = ['cookies']
    app.config['JWT_COOKIE_SECURE'] = os.environ.get('JWT_COOKIE_SECURE', 'false').lower() == 'true'
    app.config['JWT_COOKIE_SAMESITE'] = os.environ.get('JWT_COOKIE_SAMESITE', 'Lax')
    app.config['JWT_COOKIE_CSRF_PROTECT'] = True
    app.config['JWT_CSRF_METHODS'] = ['POST', 'PUT', 'PATCH', 'DELETE']
    app.config['JWT_ACCESS_COOKIE_PATH'] = '/'

    # Rate limiting. Sem RATELIMIT_DEFAULT, apenas rotas com
    # @limiter.limit(...) explicito sao limitadas. O backend em memoria
    # e suficiente para processo unico; multiplos workers exigem backend
    # compartilhado (Redis) para o limite ser efetivo.
    app.config['RATELIMIT_STORAGE_URI'] = 'memory://'
    app.config['RATELIMIT_HEADERS_ENABLED'] = True
    app.config['RATELIMIT_DEFAULT'] = None

    # Por padrão, a checagem de token_version está ativa. Testes que
    # querem contorná-la podem setar JWT_SKIP_TOKEN_VERSION_CHECK=True.
    app.config['JWT_SKIP_TOKEN_VERSION_CHECK'] = False

    # Inicialização das extensões modulares
    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    limiter.init_app(app)

    # Configuração explícita para aceitar requisições cruzadas e Preflight OPTIONS.
    # X-Request-ID é enviado pelo cliente HTTP para correlacionar logs de frontend
    # e backend; ele precisa constar nos cabeçalhos permitidos do preflight.
    cors.init_app(app, resources={
        r"/*": {
            "origins": [
                "http://localhost:3000",
                "http://localhost:3002",
                "http://127.0.0.1:3000",
                "http://localhost:5173",
                "http://127.0.0.1:5173",
            ],
            "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
            "allow_headers": ["Content-Type", "Authorization", "X-Request-ID", "X-CSRF-TOKEN"],
            "supports_credentials": True
        }
    })

    # ========================================================================
    # CONFIGURAÇÃO DO SWAGGER
    # ========================================================================

    swagger_template = {
        "swagger": "2.0",
        "info": {
            "title": "Projeto LIGA (RFCC) - API Escolar",
            "description": (
                "Esta é a documentação interativa do backend do projeto LIGA. "
                "Aqui os estudantes podem entender o comportamento das rotas, "
                "testar as requisições enviadas ao banco de dados SQLite e simular "
                "o comportamento que o frontend React terá.\n\n"
                "**Instruções Didáticas:**\n"
                "1. Use a rota `/registrar` para cadastrar uma Voluntária ou Administradora.\n"
                "2. Utilize a rota `/login` com as mesmas credenciais para gerar seu token.\n"
                "3. Copie o token gerado, clique no botão AUTHORIZE no topo da página e cole o token.\n"
                "4. Insira o prefixo 'Bearer ' antes do token (Exemplo: Bearer eyJhbGci...).\n"
                "5. Utilize as rotas protegidas do módulo de Pacientes.\n\n"
                "**Gestão de Profissionais:**\n"
                "6. Use `/api/auth/categorias-profissionais` para listar categorias.\n"
                "7. Use `/api/auth/profissionais` POST para cadastrar profissionais.\n"
                "8. Use `/api/auth/profissionais/<id>/registros` para adicionar CRM/CRN.\n"
                "9. O sistema agora suporta revogação de tokens via token_version.\n\n"
                "**Gestão de Conta:**\n"
                "10. Use GET /api/account/profile para consultar seus dados.\n"
                "11. Use PATCH /api/account/profile para alterar apenas o nome.\n"
                "12. Use POST /api/account/password para trocar a senha.\n"
                "13. Use POST /api/account/email/change-request e /email/confirm "
                "para trocar o e-mail com dupla confirmação.\n\n"
                "**Autenticação em duas etapas (MFA):**\n"
                "14. Use GET /api/mfa/status para consultar o estado do MFA.\n"
                "15. Use POST /api/mfa/enable para iniciar a habilitação (e-mail ou TOTP).\n"
                "16. Use POST /api/mfa/confirm com o código recebido para ativar o MFA.\n"
                "17. Use POST /api/mfa/challenges/<id>/verify para concluir o login "
                "quando a conta tiver MFA habilitado.\n"
            ),
            "version": "2.0.0",
            "contact": {
                "name": "Equipe de Extensão e Ensino - IFSC",
            }
        },
        "securityDefinitions": {
            "Bearer": {
                "type": "apiKey",
                "name": "Authorization",
                "in": "header",
                "description": "Insira o token JWT neste formato: Bearer <seu_token_aqui>"
            }
        }
    }

    swagger_config = {
        "headers": [],
        "specs": [
            {
                "endpoint": 'apispec_1',
                "route": '/apispec_1.json',
                "rule_filter": lambda rule: True,
                "model_filter": lambda model: True,
            }
        ],
        "static_url_path": "/flasgger_static",
        "swagger_ui": True,
        "specs_route": "/"
    }

    Swagger(app, template=swagger_template, config=swagger_config)

    # Tratamento de preflight CORS
    @app.before_request
    def handle_options_preflight():
        from flask import request, make_response
        if request.method == "OPTIONS":
            response = make_response()
            origin = request.headers.get("Origin")
            allowed_origins = {
                "http://localhost:3000",
                "http://127.0.0.1:3000",
                "http://localhost:5173",
                "http://127.0.0.1:5173",
            }
            if origin in allowed_origins:
                response.headers.add("Access-Control-Allow-Origin", origin)
            response.headers.add("Access-Control-Allow-Headers", "Content-Type,Authorization,X-Request-ID,X-CSRF-TOKEN")
            response.headers.add("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS,PATCH")
            response.headers.add("Access-Control-Allow-Credentials", "true")
            return response

    # Registro de módulos (Blueprints)
    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(pacientes_bp, url_prefix='/api/pacientes')
    app.register_blueprint(agendamentos_bp, url_prefix='/api/agendamentos')
    app.register_blueprint(relatorios_bp, url_prefix='/api/relatorios')
    app.register_blueprint(account_bp, url_prefix='/api/account')
    app.register_blueprint(mfa_bp, url_prefix='/api/mfa')

    # Registra comandos CLI
    register_commands(app)

    return app