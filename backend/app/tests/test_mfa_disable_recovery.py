"""
Testes de integracao das rotas de disable, recovery/regenerate e
google/link do modulo MFA.

Cobrem:
- POST /disable: desabilita MFA com senha e codigo valido;
- POST /recovery/regenerate: gera novo conjunto de codigos;
- POST /google/link: vincula conta Google;
- DELETE /google/link: remove vinculo.

Usam test_client, banco em arquivo temporario, CSRF ativo e mock de
send_code. O rate limit e desabilitado para nao interferir.
"""

import base64
import json
from datetime import datetime, timedelta
from unittest.mock import patch

import pytest
import pyotp

from app import create_app
from app.extensions import db, utcnow
from app.auth.models import Perfil, Usuario
from app.mfa.models import MfaChallenge, MfaRecoveryCode
from app.mfa.services.totp import generate_secret
from app.mfa.services.totp_cipher import encrypt_secret


@pytest.fixture
def app(monkeypatch, tmp_path):
    """App com banco em arquivo temporario e TESTING ativo."""
    db_file = tmp_path / "test_mfa_disable_recovery.db"
    monkeypatch.setenv('DATABASE_URL', f'sqlite:///{db_file}')
    app = create_app()
    app.config['TESTING'] = True
    app.config['SECRET_KEY'] = 'chave_de_teste_disable_1234567890'
    app.config['JWT_SECRET_KEY'] = 'jwt_de_teste_disable_12345678901'
    app.config['MFA_OTP_TTL_MINUTES'] = 10
    app.config['MFA_CHALLENGE_MAX_ATTEMPTS'] = 5
    app.config['RATELIMIT_ENABLED'] = False
    with app.app_context():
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
    """Usuario sem MFA."""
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
def usuario_com_mfa_totp(app):
    """
    Usuario com MFA habilitado por TOTP.

    Guarda o segredo em claro em um atributo privado `_totp_secret` do
    objeto em memoria, para que os testes possam gerar codigos validos.
    O segredo nao e persistido em claro; apenas cifrado em
    `totp_secret_encrypted`.
    """
    perfil = Perfil(nome='Enfermeira')
    db.session.add(perfil)
    db.session.flush()

    secret = generate_secret()
    usuario = Usuario(
        nome='Beatriz Lima',
        email='beatriz@liga.com',
        perfil=perfil,
        ativo=True,
        pode_login=True,
    )
    usuario.definir_senha('senha_beatriz_123')
    usuario.mfa_enabled = True
    usuario.mfa_preferred_method = 'totp'
    usuario.totp_secret_encrypted = encrypt_secret(secret)
    usuario.mfa_enabled_at = utcnow()
    db.session.add(usuario)
    db.session.flush()
    usuario._totp_secret = secret

    db.session.add(MfaRecoveryCode(
        user_id=usuario.id,
        code_hash='hash_recovery_1',
    ))
    db.session.commit()
    return usuario


def _csrf_token_from_response(response):
    """Extrai o cookie csrf_access_token de uma resposta."""
    for header in response.headers.getlist('Set-Cookie'):
        if 'csrf_access_token=' in header:
            return header.split('csrf_access_token=')[1].split(';')[0]
    return None


def _extract_csrf_from_token(token):
    """Decodifica o payload do JWT e devolve o claim 'csrf'."""
    payload_b64 = token.split('.')[1]
    padding = '=' * (-len(payload_b64) % 4)
    payload_bytes = base64.urlsafe_b64decode(payload_b64 + padding)
    return json.loads(payload_bytes).get('csrf')


def _set_session_cookie(client, user_id, perfil, token_version=1):
    """Seta cookie de sessao e CSRF coerentes, retorna o CSRF."""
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


# =============================================================================
# /disable
# =============================================================================

def test_disable_without_session_returns_401(client):
    response = client.post('/api/mfa/disable', json={
        'senha': 'x',
        'codigo': 'x',
    })
    assert response.status_code == 401


def test_disable_with_mfa_not_enabled_returns_409(client, usuario_sem_mfa):
    csrf = _set_session_cookie(client, usuario_sem_mfa.id, 'Atendente')
    response = client.post(
        '/api/mfa/disable',
        json={'senha': 'senha_ana_123', 'codigo': '123456'},
        headers={'X-CSRF-TOKEN': csrf},
    )
    assert response.status_code == 409


def test_disable_with_wrong_password_returns_400(client, usuario_com_mfa_totp):
    csrf = _set_session_cookie(client, usuario_com_mfa_totp.id, 'Enfermeira')
    codigo = pyotp.TOTP(usuario_com_mfa_totp._totp_secret).now()
    response = client.post(
        '/api/mfa/disable',
        json={'senha': 'senha_errada', 'codigo': codigo},
        headers={'X-CSRF-TOKEN': csrf},
    )
    assert response.status_code == 400
    assert 'senha' in response.get_json()['erro'].lower()


def test_disable_with_wrong_code_returns_400(client, usuario_com_mfa_totp):
    csrf = _set_session_cookie(client, usuario_com_mfa_totp.id, 'Enfermeira')
    response = client.post(
        '/api/mfa/disable',
        json={'senha': 'senha_beatriz_123', 'codigo': '000000'},
        headers={'X-CSRF-TOKEN': csrf},
    )
    assert response.status_code == 400
    assert 'codigo' in response.get_json()['erro'].lower()


def test_disable_with_valid_totp_disables_mfa(client, usuario_com_mfa_totp):
    csrf = _set_session_cookie(client, usuario_com_mfa_totp.id, 'Enfermeira')
    codigo = pyotp.TOTP(usuario_com_mfa_totp._totp_secret).now()
    versao_antes = usuario_com_mfa_totp.token_version

    response = client.post(
        '/api/mfa/disable',
        json={'senha': 'senha_beatriz_123', 'codigo': codigo},
        headers={'X-CSRF-TOKEN': csrf},
    )

    assert response.status_code == 200

    with client.application.app_context():
        usuario = db.session.get(Usuario, usuario_com_mfa_totp.id)
        assert usuario.mfa_enabled is False
        assert usuario.mfa_preferred_method is None
        assert usuario.totp_secret_encrypted is None
        assert usuario.mfa_enabled_at is None
        assert usuario.token_version == versao_antes + 1
        assert MfaChallenge.query.filter_by(user_id=usuario.id).count() == 0
        assert MfaRecoveryCode.query.filter_by(user_id=usuario.id).count() == 0


# =============================================================================
# /recovery/regenerate
# =============================================================================

def test_regenerate_without_session_returns_401(client):
    response = client.post('/api/mfa/recovery/regenerate', json={'senha': 'x'})
    assert response.status_code == 401


def test_regenerate_with_mfa_not_enabled_returns_409(client, usuario_sem_mfa):
    csrf = _set_session_cookie(client, usuario_sem_mfa.id, 'Atendente')
    response = client.post(
        '/api/mfa/recovery/regenerate',
        json={'senha': 'senha_ana_123'},
        headers={'X-CSRF-TOKEN': csrf},
    )
    assert response.status_code == 409


def test_regenerate_with_wrong_password_returns_400(client, usuario_com_mfa_totp):
    csrf = _set_session_cookie(client, usuario_com_mfa_totp.id, 'Enfermeira')
    response = client.post(
        '/api/mfa/recovery/regenerate',
        json={'senha': 'senha_errada'},
        headers={'X-CSRF-TOKEN': csrf},
    )
    assert response.status_code == 400


def test_regenerate_replaces_old_codes(client, usuario_com_mfa_totp):
    csrf = _set_session_cookie(client, usuario_com_mfa_totp.id, 'Enfermeira')
    response = client.post(
        '/api/mfa/recovery/regenerate',
        json={'senha': 'senha_beatriz_123'},
        headers={'X-CSRF-TOKEN': csrf},
    )

    assert response.status_code == 200
    data = response.get_json()
    assert len(data['codigos_recuperacao']) == 10

    with client.application.app_context():
        total = MfaRecoveryCode.query.filter_by(
            user_id=usuario_com_mfa_totp.id
        ).count()
        assert total == 10
        # Os hashes antigos foram removidos
        antigo = MfaRecoveryCode.query.filter_by(
            code_hash='hash_recovery_1'
        ).first()
        assert antigo is None


# =============================================================================
# /google/link POST
# =============================================================================

def test_google_link_without_session_returns_401(client):
    response = client.post('/api/mfa/google/link', json={'id_token': 'x'})
    assert response.status_code == 401


def test_google_link_with_empty_token_returns_400(client, usuario_sem_mfa):
    csrf = _set_session_cookie(client, usuario_sem_mfa.id, 'Atendente')
    response = client.post(
        '/api/mfa/google/link',
        json={'id_token': ''},
        headers={'X-CSRF-TOKEN': csrf},
    )
    assert response.status_code == 400


def test_google_link_with_invalid_token_returns_400(client, usuario_sem_mfa, monkeypatch):
    monkeypatch.setenv('GOOGLE_CLIENT_ID', 'client-id-fake')
    csrf = _set_session_cookie(client, usuario_sem_mfa.id, 'Atendente')
    response = client.post(
        '/api/mfa/google/link',
        json={'id_token': 'token_malformado'},
        headers={'X-CSRF-TOKEN': csrf},
    )
    assert response.status_code == 400
    assert 'invalido' in response.get_json()['erro'].lower()


def test_google_link_succeeds_with_valid_claims(client, usuario_sem_mfa, monkeypatch):
    """Mocka validate_id_token para simular um id_token valido."""
    from app.mfa.routes import validate_id_token as _val
    from app.mfa.services import google_oidc as google_oidc_module

    fake_claims = {
        'sub': 'google-sub-123',
        'email': 'ana@gmail.com',
        'email_verified': True,
    }

    csrf = _set_session_cookie(client, usuario_sem_mfa.id, 'Atendente')
    with patch(
        'app.mfa.routes.validate_id_token',
        return_value=fake_claims,
    ):
        response = client.post(
            '/api/mfa/google/link',
            json={'id_token': 'fake-id-token'},
            headers={'X-CSRF-TOKEN': csrf},
        )

    assert response.status_code == 200
    data = response.get_json()
    assert data['google_email'] == 'ana@gmail.com'

    with client.application.app_context():
        usuario = db.session.get(Usuario, usuario_sem_mfa.id)
        assert usuario.google_sub == 'google-sub-123'
        assert usuario.google_email == 'ana@gmail.com'


def test_google_link_rejects_sub_already_linked_to_other(
    client, usuario_sem_mfa, monkeypatch
):
    """Um sub ja vinculado a outro usuario nao pode ser reusado."""
    perfil = Perfil.query.filter_by(nome='Atendente').first()
    outro = Usuario(
        nome='Carla',
        email='carla@liga.com',
        perfil=perfil,
        ativo=True,
        pode_login=True,
        google_sub='google-sub-em-uso',
        google_email='carla@gmail.com',
    )
    outro.definir_senha('senha_carla_123')
    db.session.add(outro)
    db.session.commit()

    fake_claims = {
        'sub': 'google-sub-em-uso',
        'email': 'carla@gmail.com',
        'email_verified': True,
    }

    csrf = _set_session_cookie(client, usuario_sem_mfa.id, 'Atendente')
    with patch(
        'app.mfa.routes.validate_id_token',
        return_value=fake_claims,
    ):
        response = client.post(
            '/api/mfa/google/link',
            json={'id_token': 'fake-id-token'},
            headers={'X-CSRF-TOKEN': csrf},
        )

    assert response.status_code == 409


# =============================================================================
# /google/link DELETE
# =============================================================================

def test_google_unlink_without_session_returns_401(client):
    response = client.delete('/api/mfa/google/link', json={'senha': 'x'})
    assert response.status_code == 401


def test_google_unlink_without_link_returns_409(client, usuario_sem_mfa):
    csrf = _set_session_cookie(client, usuario_sem_mfa.id, 'Atendente')
    response = client.delete(
        '/api/mfa/google/link',
        json={'senha': 'senha_ana_123'},
        headers={'X-CSRF-TOKEN': csrf},
    )
    assert response.status_code == 409


def test_google_unlink_with_wrong_password_returns_400(client, usuario_sem_mfa):
    usuario_sem_mfa.google_sub = 'google-sub-123'
    usuario_sem_mfa.google_email = 'ana@gmail.com'
    db.session.commit()

    csrf = _set_session_cookie(client, usuario_sem_mfa.id, 'Atendente')
    response = client.delete(
        '/api/mfa/google/link',
        json={'senha': 'senha_errada'},
        headers={'X-CSRF-TOKEN': csrf},
    )
    assert response.status_code == 400


def test_google_unlink_removes_link(client, usuario_sem_mfa):
    usuario_sem_mfa.google_sub = 'google-sub-123'
    usuario_sem_mfa.google_email = 'ana@gmail.com'
    db.session.commit()

    csrf = _set_session_cookie(client, usuario_sem_mfa.id, 'Atendente')
    response = client.delete(
        '/api/mfa/google/link',
        json={'senha': 'senha_ana_123'},
        headers={'X-CSRF-TOKEN': csrf},
    )

    assert response.status_code == 200

    with client.application.app_context():
        usuario = db.session.get(Usuario, usuario_sem_mfa.id)
        assert usuario.google_sub is None
        assert usuario.google_email is None