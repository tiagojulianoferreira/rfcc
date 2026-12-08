"""
Testes unitarios do servico de troca de e-mail.

Nao usam test_client. Exercitam o servico diretamente, com um
app_context e um banco em arquivo temporario. O envio de codigo por
e-mail e substituido por um mock que captura os codigos para uso nos
testes.

O banco temporario e criado via `monkeypatch.setenv('DATABASE_URL', ...)`
antes de chamar `create_app()`.
"""

from datetime import timedelta
from unittest.mock import patch

import pytest

from app import create_app
from app.extensions import db, utcnow
from app.auth.models import Perfil, Usuario
from app.account.models import EmailChangeRequest
from app.account.services.email_change import (
    request_email_change,
    confirm_email_change,
    EmailChangeError,
    MAX_ATTEMPTS,
)


@pytest.fixture
def app(monkeypatch, tmp_path):
    """App com banco em arquivo temporario e TESTING ativo."""
    db_file = tmp_path / "test_email_change.db"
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


@pytest.fixture
def usuario_conflitante(app):
    """Segundo usuario, para testar unicidade de e-mail."""
    perfil = Perfil.query.filter_by(nome='Atendente').first()
    user = Usuario(
        nome='Beatriz Lima',
        email='beatriz@liga.com',
        perfil=perfil,
        ativo=True,
        pode_login=True,
    )
    user.definir_senha('senha_beatriz_123')
    db.session.add(user)
    db.session.commit()
    return user


def _capture_send_code():
    """
    Substitui send_code por um mock que captura os codigos enviados.

    Retorna a lista capturada, na ordem das chamadas:
    - captured[0] = (destinatario_atual, codigo_atual)
    - captured[1] = (destinatario_novo, codigo_novo)
    """
    captured = []

    def fake_send(recipient, code, ttl_minutes=10):
        captured.append((recipient, code))
        return False

    return captured, fake_send


def _create_request(app, usuario):
    """Helper: cria solicitacao e devolve (request, codigo_atual, codigo_novo)."""
    captured, fake_send = _capture_send_code()
    with patch('app.account.services.email_change.send_code', side_effect=fake_send):
        request = request_email_change(
            usuario, 'novo@liga.com', 'senha_atual_123'
        )
    return request, captured[0][1], captured[1][1]


# =============================================================================
# request_email_change
# =============================================================================

def test_request_email_change_rejects_wrong_password(app, usuario):
    with pytest.raises(EmailChangeError, match='Senha atual incorreta'):
        request_email_change(usuario, 'novo@liga.com', 'senha_errada')


def test_request_email_change_rejects_invalid_format(app, usuario):
    with pytest.raises(EmailChangeError, match='E-mail invalido'):
        request_email_change(usuario, 'sem-arroba', 'senha_atual_123')


def test_request_email_change_rejects_same_email(app, usuario):
    with pytest.raises(EmailChangeError, match='diferente do atual'):
        request_email_change(usuario, 'ana@liga.com', 'senha_atual_123')


def test_request_email_change_rejects_email_in_use(app, usuario, usuario_conflitante):
    with pytest.raises(EmailChangeError, match='ja esta em uso'):
        request_email_change(
            usuario, 'beatriz@liga.com', 'senha_atual_123'
        )


def test_request_email_change_creates_request_with_two_hashes(app, usuario):
    captured, fake_send = _capture_send_code()
    with patch('app.account.services.email_change.send_code', side_effect=fake_send):
        request = request_email_change(
            usuario, 'novo@liga.com', 'senha_atual_123'
        )

    assert request.user_id == usuario.id
    assert request.new_email == 'novo@liga.com'
    assert request.change_id
    assert request.current_code_hash
    assert request.new_code_hash
    assert request.current_code_hash != request.new_code_hash
    assert request.confirmed_at is None
    assert request.attempts == 0


def test_request_email_change_sends_two_codes(app, usuario):
    captured, fake_send = _capture_send_code()
    with patch('app.account.services.email_change.send_code', side_effect=fake_send):
        request_email_change(usuario, 'novo@liga.com', 'senha_atual_123')

    assert len(captured) == 2
    assert captured[0][0] == 'ana@liga.com'
    assert captured[1][0] == 'novo@liga.com'
    assert len(captured[0][1]) == 6
    assert len(captured[1][1]) == 6
    assert captured[0][1].isdigit()
    assert captured[1][1].isdigit()


# =============================================================================
# confirm_email_change
# =============================================================================

def test_confirm_email_change_rejects_unknown_change_id(app, usuario):
    with pytest.raises(EmailChangeError, match='nao encontrada'):
        confirm_email_change(usuario, 'inexistente', '000000', '000000')


def test_confirm_email_change_rejects_wrong_current_code(app, usuario):
    request, _, new_code = _create_request(app, usuario)
    with pytest.raises(EmailChangeError, match='e-mail atual incorreto'):
        confirm_email_change(usuario, request.change_id, '000000', new_code)


def test_confirm_email_change_rejects_wrong_new_code(app, usuario):
    request, current_code, _ = _create_request(app, usuario)
    with pytest.raises(EmailChangeError, match='novo e-mail incorreto'):
        confirm_email_change(usuario, request.change_id, current_code, '000000')


def test_confirm_email_change_increments_attempts_on_failure(app, usuario):
    request, _, new_code = _create_request(app, usuario)
    with pytest.raises(EmailChangeError):
        confirm_email_change(usuario, request.change_id, '000000', new_code)

    db.session.refresh(request)
    assert request.attempts == 1


def test_confirm_email_change_locks_after_max_attempts(app, usuario):
    request, current_code, new_code = _create_request(app, usuario)

    for _ in range(MAX_ATTEMPTS):
        with pytest.raises(EmailChangeError):
            confirm_email_change(
                usuario, request.change_id, '000000', new_code
            )

    with pytest.raises(EmailChangeError, match='maximo de tentativas'):
        confirm_email_change(
            usuario, request.change_id, current_code, new_code
        )

    db.session.refresh(request)
    assert request.attempts >= MAX_ATTEMPTS


def test_confirm_email_change_rejects_expired(app, usuario):
    """Solicitacao expirada deve ser recusada mesmo com codigos corretos."""
    request, current_code, new_code = _create_request(app, usuario)

    # Forca expiracao e persiste no banco
    request.expires_at = utcnow() - timedelta(minutes=1)
    db.session.commit()

    with pytest.raises(EmailChangeError, match='expirada'):
        confirm_email_change(
            usuario, request.change_id, current_code, new_code
        )


def test_confirm_email_change_success_updates_email_and_revokes_tokens(app, usuario):
    request, current_code, new_code = _create_request(app, usuario)
    versao_antes = usuario.token_version

    confirm_email_change(usuario, request.change_id, current_code, new_code)

    db.session.refresh(usuario)
    db.session.refresh(request)
    assert usuario.email == 'novo@liga.com'
    assert request.confirmed_at is not None
    assert usuario.token_version == versao_antes + 1


def test_confirm_email_change_rejects_already_confirmed(app, usuario):
    request, current_code, new_code = _create_request(app, usuario)
    confirm_email_change(usuario, request.change_id, current_code, new_code)

    with pytest.raises(EmailChangeError, match='ja foi confirmada'):
        confirm_email_change(
            usuario, request.change_id, current_code, new_code
        )