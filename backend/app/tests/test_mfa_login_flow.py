"""
Testes de integracao do fluxo de login com MFA.

Exercitam as rotas `POST /api/auth/login` e
`POST /api/mfa/challenges/<id>/verify` via test_client, com banco em
arquivo temporario. O envio de e-mail e substituido por mock que
captura os codigos.

Cobrem:
- login sem MFA: comportamento identico ao anterior, cookie emitido;
- login com MFA: retorna mfa_required e challenge_id, sem cookie;
- verificacao com codigo correto: emite cookie;
- verificacao com codigo errado: 400;
- verificacao com desafio expirado: 400;
- verificacao com desafio inexistente: 401;
- verificacao com desafio ja consumido: 401.
"""

from datetime import datetime, timedelta
from unittest.mock import patch

import pytest

from app import create_app
from app.extensions import db, utcnow
from app.auth.models import Perfil, Usuario
from app.mfa.models import MfaChallenge


@pytest.fixture
def app(monkeypatch, tmp_path):
    """App com banco em arquivo temporario e TESTING ativo."""
    db_file = tmp_path / "test_mfa_login_flow.db"
    monkeypatch.setenv('DATABASE_URL', f'sqlite:///{db_file}')
    app = create_app()
    app.config['TESTING'] = True
    app.config['SECRET_KEY'] = 'chave_de_teste_login_mfa_1234567890'
    app.config['JWT_SECRET_KEY'] = 'jwt_de_teste_login_mfa_1234567890'
    app.config['MFA_OTP_TTL_MINUTES'] = 10
    app.config['MFA_CHALLENGE_MAX_ATTEMPTS'] = 5
    app.config['RATELIMIT_ENABLED'] = False
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    """Cliente HTTP para os testes."""
    return app.test_client()


@pytest.fixture
def usuario_sem_mfa(app):
    """Usuario sem MFA habilitado."""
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
    usuario.definir_senha('senha_ana_123')
    db.session.add(usuario)
    db.session.commit()
    return usuario


@pytest.fixture
def usuario_com_mfa_email(app):
    """Usuario com MFA por e-mail habilitado."""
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
    usuario.definir_senha('senha_beatriz_123')
    usuario.mfa_enabled = True
    usuario.mfa_preferred_method = 'email'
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
# Login sem MFA
# =============================================================================

def test_login_without_mfa_returns_session(client, usuario_sem_mfa):
    response = client.post('/api/auth/login', json={
        'email': 'ana@liga.com',
        'senha': 'senha_ana_123',
    })

    assert response.status_code == 200
    data = response.get_json()
    assert 'usuario' in data
    assert data['usuario']['email'] == 'ana@liga.com'
    assert 'mfa_required' not in data
    # Cookie emitido
    cookies = response.headers.getlist('Set-Cookie')
    assert any('access_token_cookie' in c for c in cookies)


def test_login_without_mfa_wrong_password_returns_401(client, usuario_sem_mfa):
    response = client.post('/api/auth/login', json={
        'email': 'ana@liga.com',
        'senha': 'senha_errada',
    })
    assert response.status_code == 401


# =============================================================================
# Login com MFA
# =============================================================================

def test_login_with_mfa_returns_challenge(client, usuario_com_mfa_email):
    captured, fake_send = _capture_send_code()
    with patch(
        'app.mfa.services.challenge.send_code',
        side_effect=fake_send,
    ):
        response = client.post('/api/auth/login', json={
            'email': 'beatriz@liga.com',
            'senha': 'senha_beatriz_123',
        })

    assert response.status_code == 200
    data = response.get_json()
    assert data['mfa_required'] is True
    assert data['method'] == 'email'
    assert data['challenge_id']
    assert 'usuario' not in data
    # Sem cookie de acesso
    cookies = response.headers.getlist('Set-Cookie')
    assert not any('access_token_cookie' in c for c in cookies)
    # Codigo foi enviado
    assert len(captured) == 1
    assert captured[0][0] == 'beatriz@liga.com'


def test_login_with_mfa_wrong_password_returns_401(client, usuario_com_mfa_email):
    response = client.post('/api/auth/login', json={
        'email': 'beatriz@liga.com',
        'senha': 'senha_errada',
    })
    assert response.status_code == 401


# =============================================================================
# Verificacao do desafio
# =============================================================================

def test_login_with_mfa_then_verify_returns_session(client, usuario_com_mfa_email):
    captured, fake_send = _capture_send_code()
    with patch(
        'app.mfa.services.challenge.send_code',
        side_effect=fake_send,
    ):
        login_response = client.post('/api/auth/login', json={
            'email': 'beatriz@liga.com',
            'senha': 'senha_beatriz_123',
        })

    challenge_id = login_response.get_json()['challenge_id']
    codigo = captured[0][1]

    verify_response = client.post(
        f'/api/mfa/challenges/{challenge_id}/verify',
        json={'codigo': codigo},
    )

    assert verify_response.status_code == 200
    data = verify_response.get_json()
    assert 'usuario' in data
    assert data['usuario']['email'] == 'beatriz@liga.com'
    cookies = verify_response.headers.getlist('Set-Cookie')
    assert any('access_token_cookie' in c for c in cookies)


def test_login_with_mfa_wrong_code_returns_400(client, usuario_com_mfa_email):
    with patch('app.mfa.services.challenge.send_code', return_value=False):
        login_response = client.post('/api/auth/login', json={
            'email': 'beatriz@liga.com',
            'senha': 'senha_beatriz_123',
        })

    challenge_id = login_response.get_json()['challenge_id']

    verify_response = client.post(
        f'/api/mfa/challenges/{challenge_id}/verify',
        json={'codigo': '000000'},
    )

    assert verify_response.status_code == 400
    data = verify_response.get_json()
    assert 'erro' in data
    # Sem cookie
    cookies = verify_response.headers.getlist('Set-Cookie')
    assert not any('access_token_cookie' in c for c in cookies)


def test_verify_with_unknown_challenge_returns_401(client):
    response = client.post(
        '/api/mfa/challenges/inexistente/verify',
        json={'codigo': '123456'},
    )
    assert response.status_code == 401


def test_verify_with_expired_challenge_returns_400(client, usuario_com_mfa_email):
    with patch('app.mfa.services.challenge.send_code', return_value=False):
        login_response = client.post('/api/auth/login', json={
            'email': 'beatriz@liga.com',
            'senha': 'senha_beatriz_123',
        })

    challenge_id = login_response.get_json()['challenge_id']

    # Forca a expiracao do desafio no banco
    with client.application.app_context():
        challenge = MfaChallenge.query.filter_by(
            challenge_id=challenge_id
        ).first()
        challenge.expires_at = utcnow() - timedelta(minutes=1)
        db.session.commit()

    response = client.post(
        f'/api/mfa/challenges/{challenge_id}/verify',
        json={'codigo': '123456'},
    )
    assert response.status_code == 400
    assert 'expirado' in response.get_json()['erro'].lower()


def test_verify_with_already_consumed_challenge_returns_401(client, usuario_com_mfa_email):
    captured, fake_send = _capture_send_code()
    with patch(
        'app.mfa.services.challenge.send_code',
        side_effect=fake_send,
    ):
        login_response = client.post('/api/auth/login', json={
            'email': 'beatriz@liga.com',
            'senha': 'senha_beatriz_123',
        })

    challenge_id = login_response.get_json()['challenge_id']
    codigo = captured[0][1]

    # Primeira verificacao: consome o desafio
    first = client.post(
        f'/api/mfa/challenges/{challenge_id}/verify',
        json={'codigo': codigo},
    )
    assert first.status_code == 200

    # Segunda verificacao com o mesmo desafio: 401
    second = client.post(
        f'/api/mfa/challenges/{challenge_id}/verify',
        json={'codigo': codigo},
    )
    assert second.status_code == 401
    assert 'utilizado' in second.get_json()['erro'].lower()


def test_verify_without_code_returns_400(client, usuario_com_mfa_email):
    with patch('app.mfa.services.challenge.send_code', return_value=False):
        login_response = client.post('/api/auth/login', json={
            'email': 'beatriz@liga.com',
            'senha': 'senha_beatriz_123',
        })

    challenge_id = login_response.get_json()['challenge_id']

    response = client.post(
        f'/api/mfa/challenges/{challenge_id}/verify',
        json={},
    )
    assert response.status_code == 400
    assert 'obrigatorio' in response.get_json()['erro'].lower()