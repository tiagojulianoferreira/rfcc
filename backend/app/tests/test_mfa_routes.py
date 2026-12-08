"""
Testes de integracao das rotas do modulo MFA.

Cobrem /status, /enable e /confirm nesta fase. Usam test_client, banco
em arquivo temporario, e mock de send_code para capturar os codigos
enviados por e-mail. O rate limit e desabilitado para nao interferir.

O CSRF esta ativo no fixture, como em producao. Toda requisicao
autenticada com metodo nao idempotente (POST, PATCH, PUT, DELETE)
precisa enviar o header X-CSRF-TOKEN com o valor do cookie
csrf_access_token. Os helpers abaixo centralizam essa extracao.

As rotas /disable, /recovery e /google entram em uma fase posterior e
terao um arquivo de testes proprio, ou serao adicionadas aqui.
"""

import base64
import json
from unittest.mock import patch

import pytest
import pyotp

from app import create_app
from app.extensions import db, utcnow
from app.auth.models import Perfil, Usuario
from app.mfa.models import MfaRecoveryCode


@pytest.fixture
def app(monkeypatch, tmp_path):
    """App com banco em arquivo temporario e TESTING ativo."""
    db_file = tmp_path / "test_mfa_routes.db"
    monkeypatch.setenv('DATABASE_URL', f'sqlite:///{db_file}')
    app = create_app()
    app.config['TESTING'] = True
    app.config['SECRET_KEY'] = 'chave_de_teste_mfa_routes_1234567890'
    app.config['JWT_SECRET_KEY'] = 'jwt_de_teste_mfa_routes_1234567890'
    app.config['MFA_OTP_TTL_MINUTES'] = 10
    app.config['MFA_CHALLENGE_MAX_ATTEMPTS'] = 5
    app.config['RATELIMIT_ENABLED'] = False
    with app.app_context():
        # Limpa residuo de sessao de outro teste. Sem isso, o
        # db.session pode permanecer ligado a um engine antigo, fazendo
        # consultas retornarem None mesmo com o dado no banco atual.
        db.session.remove()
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
    """Usuario sem MFA, com sessao pronta para uso."""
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
def usuario_com_mfa(app):
    """Usuario com MFA habilitado por e-mail, dois codigos de recuperacao."""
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
    db.session.flush()

    db.session.add(MfaRecoveryCode(user_id=usuario.id, code_hash='hash_a'))
    db.session.add(MfaRecoveryCode(user_id=usuario.id, code_hash='hash_b'))
    db.session.commit()
    return usuario


def _login(client, email, senha):
    """Faz login e retorna a resposta para inspecao."""
    return client.post('/api/auth/login', json={
        'email': email,
        'senha': senha,
    })


def _csrf_token_from_response(response):
    """
    Extrai o valor do cookie csrf_access_token de uma resposta.

    O Flask-JWT-Extended, com JWT_COOKIE_CSRF_PROTECT=True, exige que
    toda requisicao autenticada com metodo nao idempotente envie o
    header X-CSRF-TOKEN com o valor deste cookie. Sem isso, a resposta
    e 401 com msg 'Missing CSRF token'.
    """
    for header in response.headers.getlist('Set-Cookie'):
        if 'csrf_access_token=' in header:
            return header.split('csrf_access_token=')[1].split(';')[0]
    return None


def _extract_csrf_from_token(token):
    """
    Decodifica o payload do JWT e devolve o claim 'csrf'.

    O Flask-JWT-Extended gera um claim 'csrf' dentro do JWT quando
    JWT_COOKIE_CSRF_PROTECT=True. O cookie csrf_access_token precisa
    ter exatamente o mesmo valor. Este helper extrai esse valor do
    token, para que o teste possa configurar os dois de forma coerente.
    """
    payload_b64 = token.split('.')[1]
    padding = '=' * (-len(payload_b64) % 4)
    payload_bytes = base64.urlsafe_b64decode(payload_b64 + padding)
    payload = json.loads(payload_bytes)
    return payload.get('csrf')


def _set_session_cookie(client, user_id, perfil, token_version=1):
    """
    Seta cookie de sessao e cookie de CSRF no client e retorna o valor
    do CSRF para ser enviado no header X-CSRF-TOKEN.

    O valor do cookie csrf_access_token e extraido do proprio JWT
    gerado, porque o Flask-JWT-Extended exige que os dois batam.
    """
    from flask_jwt_extended import create_access_token

    with client.application.app_context():
        token = create_access_token(
            identity=str(user_id),
            additional_claims={
                'perfil': perfil,
                'token_version': token_version,
            },
        )
        csrf = _extract_csrf_from_token(token)

    client.set_cookie('access_token_cookie', token, domain='localhost')
    client.set_cookie('csrf_access_token', csrf, domain='localhost')
    return csrf


def _capture_send_code():
    """Substitui send_code por mock que captura os codigos enviados."""
    captured = []

    def fake_send(recipient, code, ttl_minutes=10):
        captured.append((recipient, code, ttl_minutes))
        return False

    return captured, fake_send


# =============================================================================
# /status
# =============================================================================

def test_status_without_session_returns_401(client):
    response = client.get('/api/mfa/status')
    assert response.status_code == 401


def test_status_returns_disabled_by_default(client, usuario_sem_mfa):
    with client:
        login = _login(client, 'ana@liga.com', 'senha_ana_123')
        assert login.status_code == 200
        status = client.get('/api/mfa/status')

    assert status.status_code == 200
    data = status.get_json()
    assert data['mfa_habilitado'] is False
    assert data['metodo_preferido'] is None
    assert data['google_vinculado'] is False
    assert data['codigos_recuperacao_restantes'] == 0


def test_status_returns_enabled_after_mfa(client, usuario_com_mfa):
    _set_session_cookie(client, usuario_com_mfa.id, 'Enfermeira')
    status = client.get('/api/mfa/status')

    assert status.status_code == 200
    data = status.get_json()
    assert data['mfa_habilitado'] is True
    assert data['metodo_preferido'] == 'email'
    assert data['codigos_recuperacao_restantes'] == 2


# =============================================================================
# /enable
# =============================================================================

def test_enable_without_session_returns_401(client):
    response = client.post('/api/mfa/enable', json={'method': 'email'})
    assert response.status_code == 401


def test_enable_rejects_invalid_method(client, usuario_sem_mfa):
    with client:
        login = _login(client, 'ana@liga.com', 'senha_ana_123')
        csrf = _csrf_token_from_response(login)
        response = client.post(
            '/api/mfa/enable',
            json={'method': 'sms'},
            headers={'X-CSRF-TOKEN': csrf},
        )

    assert response.status_code == 400
    assert 'invalido' in response.get_json()['erro'].lower()


def test_enable_email_sends_code_and_returns_challenge_id(client, usuario_sem_mfa):
    captured, fake_send = _capture_send_code()
    with client:
        login = _login(client, 'ana@liga.com', 'senha_ana_123')
        csrf = _csrf_token_from_response(login)
        with patch(
            'app.mfa.services.challenge.send_code',
            side_effect=fake_send,
        ):
            response = client.post(
                '/api/mfa/enable',
                json={'method': 'email'},
                headers={'X-CSRF-TOKEN': csrf},
            )

    assert response.status_code == 200
    data = response.get_json()
    assert data['method'] == 'email'
    assert data['challenge_id']
    assert len(captured) == 1
    assert captured[0][0] == 'ana@liga.com'


def test_enable_totp_returns_secret_url_and_qr(client, usuario_sem_mfa):
    with client:
        login = _login(client, 'ana@liga.com', 'senha_ana_123')
        csrf = _csrf_token_from_response(login)
        response = client.post(
            '/api/mfa/enable',
            json={'method': 'totp'},
            headers={'X-CSRF-TOKEN': csrf},
        )

    assert response.status_code == 200
    data = response.get_json()
    assert data['method'] == 'totp'
    assert data['secret_base32']
    assert data['otpauth_url'].startswith('otpauth://totp/')
    assert data['qr_code_base64']
    with client.application.app_context():
        usuario = Usuario.query.filter_by(email='ana@liga.com').first()
        assert usuario.totp_secret_encrypted is not None
        assert usuario.totp_secret_encrypted != data['secret_base32']


def test_enable_rejects_when_mfa_already_enabled(client, usuario_com_mfa):
    csrf = _set_session_cookie(client, usuario_com_mfa.id, 'Enfermeira')
    response = client.post(
        '/api/mfa/enable',
        json={'method': 'email'},
        headers={'X-CSRF-TOKEN': csrf},
    )
    assert response.status_code == 409


# =============================================================================
# /confirm
# =============================================================================

def test_confirm_without_session_returns_401(client):
    response = client.post('/api/mfa/confirm', json={'codigo': '123456'})
    assert response.status_code == 401


def test_confirm_without_enable_returns_400(client, usuario_sem_mfa):
    with client:
        login = _login(client, 'ana@liga.com', 'senha_ana_123')
        csrf = _csrf_token_from_response(login)
        response = client.post(
            '/api/mfa/confirm',
            json={'codigo': '123456'},
            headers={'X-CSRF-TOKEN': csrf},
        )

    assert response.status_code == 400
    assert 'nenhuma' in response.get_json()['erro'].lower()


def test_confirm_email_with_correct_code_activates_mfa(client, usuario_sem_mfa):
    captured, fake_send = _capture_send_code()
    with client:
        login = _login(client, 'ana@liga.com', 'senha_ana_123')
        csrf = _csrf_token_from_response(login)
        with patch(
            'app.mfa.services.challenge.send_code',
            side_effect=fake_send,
        ):
            client.post(
                '/api/mfa/enable',
                json={'method': 'email'},
                headers={'X-CSRF-TOKEN': csrf},
            )
        codigo = captured[0][1]
        response = client.post(
            '/api/mfa/confirm',
            json={'codigo': codigo},
            headers={'X-CSRF-TOKEN': csrf},
        )

    assert response.status_code == 200
    data = response.get_json()
    assert data['metodo'] == 'email'
    assert len(data['codigos_recuperacao']) == 10

    with client.application.app_context():
        usuario = Usuario.query.filter_by(email='ana@liga.com').first()
        assert usuario.mfa_enabled is True
        assert usuario.mfa_preferred_method == 'email'
        assert usuario.mfa_enabled_at is not None
        total = MfaRecoveryCode.query.filter_by(user_id=usuario.id).count()
        assert total == 10


def test_confirm_email_with_wrong_code_returns_400(client, usuario_sem_mfa):
    with client:
        login = _login(client, 'ana@liga.com', 'senha_ana_123')
        csrf = _csrf_token_from_response(login)
        with patch(
            'app.mfa.services.challenge.send_code',
            return_value=False,
        ):
            client.post(
                '/api/mfa/enable',
                json={'method': 'email'},
                headers={'X-CSRF-TOKEN': csrf},
            )
        response = client.post(
            '/api/mfa/confirm',
            json={'codigo': '000000'},
            headers={'X-CSRF-TOKEN': csrf},
        )

    assert response.status_code == 400


def test_confirm_totp_with_correct_code_activates_mfa(client, usuario_sem_mfa):
    with client:
        login = _login(client, 'ana@liga.com', 'senha_ana_123')
        csrf = _csrf_token_from_response(login)
        enable = client.post(
            '/api/mfa/enable',
            json={'method': 'totp'},
            headers={'X-CSRF-TOKEN': csrf},
        )
        secret = enable.get_json()['secret_base32']
        codigo = pyotp.TOTP(secret).now()
        response = client.post(
            '/api/mfa/confirm',
            json={'codigo': codigo},
            headers={'X-CSRF-TOKEN': csrf},
        )

    assert response.status_code == 200
    data = response.get_json()
    assert data['metodo'] == 'totp'
    assert len(data['codigos_recuperacao']) == 10

    with client.application.app_context():
        usuario = Usuario.query.filter_by(email='ana@liga.com').first()
        assert usuario.mfa_enabled is True
        assert usuario.mfa_preferred_method == 'totp'


def test_confirm_totp_with_wrong_code_returns_400(client, usuario_sem_mfa):
    with client:
        login = _login(client, 'ana@liga.com', 'senha_ana_123')
        csrf = _csrf_token_from_response(login)
        client.post(
            '/api/mfa/enable',
            json={'method': 'totp'},
            headers={'X-CSRF-TOKEN': csrf},
        )
        response = client.post(
            '/api/mfa/confirm',
            json={'codigo': '000000'},
            headers={'X-CSRF-TOKEN': csrf},
        )

    assert response.status_code == 400


def test_confirm_after_already_enabled_returns_409(client, usuario_com_mfa):
    csrf = _set_session_cookie(client, usuario_com_mfa.id, 'Enfermeira')
    response = client.post(
        '/api/mfa/confirm',
        json={'codigo': '123456'},
        headers={'X-CSRF-TOKEN': csrf},
    )
    assert response.status_code == 409