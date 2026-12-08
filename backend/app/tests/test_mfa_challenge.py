"""
Testes unitarios do servico de desafio MFA.

Usam banco em memoria. O envio de e-mail e substituido por um mock que
captura os codigos. O TOTP e testado com segredo cifrado no banco.
"""

from datetime import datetime, timedelta
from unittest.mock import patch

import pytest
import pyotp

from app import create_app
from app.extensions import db, utcnow
from app.auth.models import Perfil, Usuario
from app.mfa.models import MfaChallenge, MfaEvent
from app.mfa.services.challenge import (
    create_challenge,
    verify_challenge,
    MfaError,
)
from app.mfa.services.totp import generate_secret
from app.mfa.services.totp_cipher import encrypt_secret


@pytest.fixture
def app(monkeypatch, tmp_path):
    """App com banco em arquivo temporario e TESTING ativo."""
    db_file = tmp_path / "test_mfa_challenge.db"
    monkeypatch.setenv('DATABASE_URL', f'sqlite:///{db_file}')
    app = create_app()
    app.config['TESTING'] = True
    app.config['SECRET_KEY'] = 'chave_de_teste_para_challenge_1234567890'
    app.config['MFA_OTP_TTL_MINUTES'] = 10
    app.config['MFA_CHALLENGE_MAX_ATTEMPTS'] = 5
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def usuario_email(app):
    """Usuario com MFA habilitado por e-mail."""
    perfil = Perfil(nome='Atendente')
    db.session.add(perfil)
    db.session.flush()

    usuario = Usuario(
        nome='Ana Souza',
        email='ana@liga.com',
        perfil=perfil,
        ativo=True,
        pode_login=True,
    )
    usuario.definir_senha('senha_123')
    usuario.mfa_enabled = True
    usuario.mfa_preferred_method = 'email'
    usuario.mfa_enabled_at = utcnow()
    db.session.add(usuario)
    db.session.commit()
    return usuario


@pytest.fixture
def usuario_totp(app):
    """Usuario com MFA habilitado por TOTP e segredo cifrado."""
    perfil = Perfil(nome='Enfermeira')
    db.session.add(perfil)
    db.session.flush()

    usuario = Usuario(
        nome='Beatriz Lima',
        email='beatriz@liga.com',
        perfil=perfil,
        ativo=True,
        pode_login=True,
    )
    usuario.definir_senha('senha_456')
    usuario.mfa_enabled = True
    usuario.mfa_preferred_method = 'totp'
    usuario.totp_secret_encrypted = encrypt_secret('JBSWY3DPEHPK3PXP')
    usuario.mfa_enabled_at = utcnow()
    db.session.add(usuario)
    db.session.commit()
    return usuario


def _capture_send_code():
    """Substitui send_code por mock que captura os codigos enviados."""
    captured = []

    def fake_send(recipient, code, ttl_minutes=10):
        captured.append((recipient, code, ttl_minutes))
        return False

    return captured, fake_send


# =============================================================================
# create_challenge
# =============================================================================

def test_create_challenge_email_generates_code_and_sends(app, usuario_email):
    captured, fake_send = _capture_send_code()
    with patch('app.mfa.services.challenge.send_code', side_effect=fake_send):
        challenge = create_challenge(usuario_email)

    assert challenge.user_id == usuario_email.id
    assert challenge.method == 'email'
    assert challenge.challenge_id
    assert challenge.code_hash
    assert challenge.consumed_at is None
    assert challenge.attempts == 0
    assert challenge.expires_at > utcnow()

    assert len(captured) == 1
    recipient, code, ttl = captured[0]
    assert recipient == 'ana@liga.com'
    assert len(code) == 6
    assert code.isdigit()
    assert ttl == 10


def test_create_challenge_totp_does_not_send(app, usuario_totp):
    captured, fake_send = _capture_send_code()
    with patch('app.mfa.services.challenge.send_code', side_effect=fake_send):
        challenge = create_challenge(usuario_totp)

    assert challenge.method == 'totp'
    assert challenge.code_hash is None
    assert captured == []


def test_create_challenge_records_event(app, usuario_email):
    with patch('app.mfa.services.challenge.send_code', return_value=False):
        challenge = create_challenge(usuario_email)

    eventos = MfaEvent.query.filter_by(
        user_id=usuario_email.id,
        event_type='challenge_created',
    ).all()
    assert len(eventos) == 1
    assert eventos[0].details == 'email'


def test_create_challenge_rejects_invalid_method(app, usuario_email):
    usuario_email.mfa_preferred_method = 'sms'
    db.session.commit()

    with pytest.raises(MfaError, match='Metodo de MFA invalido'):
        create_challenge(usuario_email)


# =============================================================================
# verify_challenge - email
# =============================================================================

def test_verify_challenge_rejects_unknown_id(app):
    with pytest.raises(MfaError, match='nao encontrado'):
        verify_challenge('inexistente', '123456')


def test_verify_challenge_rejects_empty_id(app):
    with pytest.raises(MfaError, match='invalido'):
        verify_challenge('', '123456')


def test_verify_challenge_email_success(app, usuario_email):
    captured, fake_send = _capture_send_code()
    with patch('app.mfa.services.challenge.send_code', side_effect=fake_send):
        challenge = create_challenge(usuario_email)

    codigo = captured[0][1]
    consumed = verify_challenge(challenge.challenge_id, codigo)

    assert consumed.consumed_at is not None
    assert consumed.attempts == 1

    eventos = MfaEvent.query.filter_by(
        user_id=usuario_email.id,
        event_type='challenge_consumed',
    ).all()
    assert len(eventos) == 1


def test_verify_challenge_email_rejects_wrong_code(app, usuario_email):
    with patch('app.mfa.services.challenge.send_code', return_value=False):
        challenge = create_challenge(usuario_email)

    with pytest.raises(MfaError, match='Codigo invalido'):
        verify_challenge(challenge.challenge_id, '000000')

    db.session.refresh(challenge)
    assert challenge.attempts == 1
    assert challenge.consumed_at is None


def test_verify_challenge_rejects_already_consumed(app, usuario_email):
    captured, fake_send = _capture_send_code()
    with patch('app.mfa.services.challenge.send_code', side_effect=fake_send):
        challenge = create_challenge(usuario_email)

    codigo = captured[0][1]
    verify_challenge(challenge.challenge_id, codigo)

    with pytest.raises(MfaError, match='ja foi utilizado'):
        verify_challenge(challenge.challenge_id, codigo)


def test_verify_challenge_rejects_expired(app, usuario_email):
    with patch('app.mfa.services.challenge.send_code', return_value=False):
        challenge = create_challenge(usuario_email)

    challenge.expires_at = utcnow() - timedelta(minutes=1)
    db.session.commit()

    with pytest.raises(MfaError, match='expirado'):
        verify_challenge(challenge.challenge_id, '123456')


def test_verify_challenge_locks_after_max_attempts(app, usuario_email):
    with patch('app.mfa.services.challenge.send_code', return_value=False):
        challenge = create_challenge(usuario_email)

    for _ in range(5):
        with pytest.raises(MfaError):
            verify_challenge(challenge.challenge_id, '000000')

    with pytest.raises(MfaError, match='maximo de tentativas'):
        verify_challenge(challenge.challenge_id, '000000')


# =============================================================================
# verify_challenge - totp
# =============================================================================

def test_verify_challenge_totp_success(app, usuario_totp):
    challenge = create_challenge(usuario_totp)
    codigo = pyotp.TOTP('JBSWY3DPEHPK3PXP').now()

    consumed = verify_challenge(challenge.challenge_id, codigo)
    assert consumed.consumed_at is not None


def test_verify_challenge_totp_rejects_wrong_code(app, usuario_totp):
    challenge = create_challenge(usuario_totp)
    with pytest.raises(MfaError, match='Codigo invalido'):
        verify_challenge(challenge.challenge_id, '000000')


def test_verify_challenge_totp_rejects_missing_secret(app, usuario_totp):
    usuario_totp.totp_secret_encrypted = None
    db.session.commit()

    challenge = create_challenge(usuario_totp)
    with pytest.raises(MfaError, match='Codigo invalido'):
        verify_challenge(challenge.challenge_id, '123456')