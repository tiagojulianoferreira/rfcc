"""
Testes unitarios dos servicos de conta.

Estes testes nao usam test_client. Exercitam os servicos diretamente,
com um app_context e um banco em arquivo temporario, para nao tocar o
banco real da aplicacao.

O banco temporario e criado via `monkeypatch.setenv('DATABASE_URL', ...)`
antes de chamar `create_app()`, porque o `db.init_app(app)` captura a
URI no momento da inicializacao. Alterar a config depois nao muda o
engine ja criado.
"""

import pytest

from app import create_app
from app.extensions import db
from app.auth.models import Perfil, Usuario
from app.account.services.password import (
    change_password,
    InvalidCurrentPassword,
    InvalidNewPassword,
)
from app.account.services.profile import (
    update_profile,
    ProfileUpdateError,
)


@pytest.fixture
def app(monkeypatch, tmp_path):
    """App com banco em arquivo temporario e TESTING ativo."""
    db_file = tmp_path / "test_account_services.db"
    monkeypatch.setenv('DATABASE_URL', f'sqlite:///{db_file}')
    app = create_app()
    app.config['TESTING'] = True
    with app.app_context():
        db.session.remove()
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def usuario(app):
    """Usuario de teste com senha conhecida."""
    perfil = Perfil(nome='Atendente')
    db.session.add(perfil)
    db.session.flush()
    user = Usuario(
        nome='Ana Souza',
        email='ana@liga.com',
        perfil=perfil,
        ativo=True,
        pode_login=True,
    )
    user.definir_senha('senha_atual_123')
    db.session.add(user)
    db.session.commit()
    return user


# =============================================================================
# change_password
# =============================================================================

def test_change_password_rejects_wrong_current(app, usuario):
    with pytest.raises(InvalidCurrentPassword):
        change_password(usuario, 'senha_errada', 'nova_senha_456')


def test_change_password_rejects_short_new(app, usuario):
    with pytest.raises(InvalidNewPassword):
        change_password(usuario, 'senha_atual_123', 'curta')


def test_change_password_rejects_same_as_current(app, usuario):
    with pytest.raises(InvalidNewPassword):
        change_password(usuario, 'senha_atual_123', 'senha_atual_123')


def test_change_password_success_updates_hash_and_version(app, usuario):
    versao_antes = usuario.token_version
    change_password(usuario, 'senha_atual_123', 'nova_senha_456')
    assert usuario.verificar_senha('nova_senha_456')
    assert usuario.token_version == versao_antes + 1


# =============================================================================
# update_profile
# =============================================================================

def test_update_profile_updates_name(app, usuario):
    update_profile(usuario, {'nome': 'Ana Souza Silva'})
    assert usuario.nome == 'Ana Souza Silva'


def test_update_profile_rejects_forbidden_field(app, usuario):
    with pytest.raises(ProfileUpdateError):
        update_profile(usuario, {'perfil': 'Coordenadora'})


def test_update_profile_rejects_empty_payload(app, usuario):
    with pytest.raises(ProfileUpdateError):
        update_profile(usuario, {})


def test_update_profile_rejects_empty_name(app, usuario):
    with pytest.raises(ProfileUpdateError):
        update_profile(usuario, {'nome': '   '})


def test_update_profile_rejects_long_name(app, usuario):
    with pytest.raises(ProfileUpdateError):
        update_profile(usuario, {'nome': 'x' * 101})