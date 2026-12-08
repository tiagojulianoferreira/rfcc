"""
Testes de integracao da rota POST /api/mfa/recovery/use.

Cobre o uso de codigo de recuperacao para concluir um desafio pendente
quando o usuario nao tem acesso ao metodo de MFA ativo. A rota nao usa
@jwt_required(), porque o desafio ainda e o ponto de entrada.

Os prints marcados como [TEST-DEBUG] sao temporarios e devem ser
removidos quando a suite estiver estavel.

Nota sobre o teste de desafio expirado:
O desafio e criado ja expirado, em um contexto proprio, sem passar por
`update()` em cima de uma instancia carregada antes. Isso evita o
problema de cache do `scoped_session` do Flask-SQLAlchemy, que
mantinha a instancia antiga na sessao mesmo apos `.update()` e
`commit()`.
"""

from datetime import datetime, timedelta

import pytest

from app import create_app
from app.extensions import db, utcnow
from app.auth.models import Perfil, Usuario
from app.mfa.models import MfaChallenge, MfaRecoveryCode
from app.mfa.services import recovery as recovery_service


@pytest.fixture
def app(monkeypatch, tmp_path):
    """App com banco em arquivo temporario e TESTING ativo."""
    db_file = tmp_path / "test_mfa_recovery_use.db"
    monkeypatch.setenv('DATABASE_URL', f'sqlite:///{db_file}')
    app = create_app()
    app.config['TESTING'] = True
    app.config['SECRET_KEY'] = 'chave_de_teste_recovery_1234567890'
    app.config['JWT_SECRET_KEY'] = 'jwt_de_teste_recovery_12345678901'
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


def _criar_usuario_com_mfa(app, email='beatriz@liga.com'):
    """
    Cria um usuario com MFA habilitado e um codigo de recuperacao.

    Retorna (usuario, codigo_recuperacao_em_claro). Encerra a sessao
    ao final, para que a proxima leitura venha do banco.
    """
    perfil = Perfil.query.filter_by(nome='Enfermeira').first()
    if not perfil:
        perfil = Perfil(nome='Enfermeira')
        db.session.add(perfil)
        db.session.flush()

    usuario = Usuario(
        nome='Beatriz Lima',
        email=email,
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

    codigo_claro = recovery_service.generate_code()
    db.session.add(MfaRecoveryCode(
        user_id=usuario.id,
        code_hash=recovery_service.hash_code(codigo_claro),
    ))
    db.session.commit()

    usuario_id = usuario.id
    db.session.remove()
    return usuario_id, codigo_claro


def _criar_desafio(app, usuario_id, challenge_id, expirado=False):
    """Cria um desafio pendente ou ja expirado. Encerra a sessao."""
    expira_em = (
        utcnow() - timedelta(minutes=1)
        if expirado
        else utcnow() + timedelta(minutes=10)
    )
    desafio = MfaChallenge(
        user_id=usuario_id,
        challenge_id=challenge_id,
        method='email',
        expires_at=expira_em,
    )
    db.session.add(desafio)
    db.session.commit()
    db.session.remove()


@pytest.fixture
def usuario_com_mfa_e_desafio(app):
    """
    Usuario com MFA habilitado, um codigo de recuperacao valido e um
    desafio pendente.

    Retorna (usuario_id, codigo_recuperacao_em_claro, challenge_id).
    """
    with app.app_context():
        usuario_id, codigo_claro = _criar_usuario_com_mfa(app)
        _criar_desafio(app, usuario_id, 'desafio-teste-1', expirado=False)
    return usuario_id, codigo_claro, 'desafio-teste-1'


# =============================================================================
# /recovery/use
# =============================================================================

def test_recovery_use_without_challenge_id_returns_400(client):
    response = client.post('/api/mfa/recovery/use', json={
        'codigo': 'A1B2-C3D4-E5F6',
    })
    assert response.status_code == 400


def test_recovery_use_with_unknown_challenge_returns_401(client):
    response = client.post('/api/mfa/recovery/use', json={
        'challenge_id': 'inexistente',
        'codigo': 'A1B2-C3D4-E5F6',
    })
    assert response.status_code == 401


def test_recovery_use_with_invalid_code_returns_400(
    client, usuario_com_mfa_e_desafio
):
    usuario_id, _, challenge_id = usuario_com_mfa_e_desafio
    response = client.post('/api/mfa/recovery/use', json={
        'challenge_id': challenge_id,
        'codigo': 'XXXX-XXXX-XXXX',
    })
    assert response.status_code == 400
    assert 'invalido' in response.get_json()['erro'].lower()


def test_recovery_use_with_valid_code_returns_session(
    client, app, usuario_com_mfa_e_desafio
):
    usuario_id, codigo_claro, challenge_id = usuario_com_mfa_e_desafio

    response = client.post('/api/mfa/recovery/use', json={
        'challenge_id': challenge_id,
        'codigo': codigo_claro,
    })

    assert response.status_code == 200
    data = response.get_json()
    assert data['usuario']['email'] == 'beatriz@liga.com'
    cookies = response.headers.getlist('Set-Cookie')
    assert any('access_token_cookie' in c for c in cookies)

    with app.app_context():
        codigo_obj = MfaRecoveryCode.query.filter_by(
            user_id=usuario_id
        ).first()
        assert codigo_obj.used_at is not None

        desafio_obj = MfaChallenge.query.filter_by(
            challenge_id=challenge_id
        ).first()
        assert desafio_obj.consumed_at is not None


def test_recovery_use_with_already_used_code_returns_400(
    client, app, usuario_com_mfa_e_desafio
):
    usuario_id, codigo_claro, challenge_id = usuario_com_mfa_e_desafio

    first = client.post('/api/mfa/recovery/use', json={
        'challenge_id': challenge_id,
        'codigo': codigo_claro,
    })
    assert first.status_code == 200

    with app.app_context():
        _criar_desafio(app, usuario_id, 'desafio-teste-2', expirado=False)

    second = client.post('/api/mfa/recovery/use', json={
        'challenge_id': 'desafio-teste-2',
        'codigo': codigo_claro,
    })
    assert second.status_code == 400
    assert 'invalido' in second.get_json()['erro'].lower()


def test_recovery_use_with_expired_challenge_returns_400(
    client, app, usuario_com_mfa_e_desafio
):
    """
    Cria um desafio ja expirado desde o inicio, em um contexto proprio.

    Isso evita o problema de cache do `scoped_session`: se o desafio
    fosse criado no futuro e depois alterado via `.update()`, a
    instancia carregada anteriormente ficaria presa na sessao com o
    `expires_at` antigo, e a rota veria o desafio como valido.
    """
    usuario_id, codigo_claro, _ = usuario_com_mfa_e_desafio

    with app.app_context():
        _criar_desafio(app, usuario_id, 'desafio-expirado', expirado=True)

        # Confirma o estado no banco apos a criacao
        desafio = MfaChallenge.query.filter_by(
            challenge_id='desafio-expirado'
        ).first()
        print(f"[TEST-DEBUG] expires_at: {desafio.expires_at}")
        print(f"[TEST-DEBUG] utcnow: {utcnow()}")
        print(f"[TEST-DEBUG] is_expired: {desafio.is_expired()}")

    response = client.post('/api/mfa/recovery/use', json={
        'challenge_id': 'desafio-expirado',
        'codigo': codigo_claro,
    })
    print(f"[TEST-DEBUG] response status: {response.status_code}")
    print(f"[TEST-DEBUG] response body: {response.get_json()}")

    assert response.status_code == 400
    assert 'expirado' in response.get_json()['erro'].lower()


def test_recovery_use_locks_after_max_attempts(
    client, usuario_com_mfa_e_desafio
):
    usuario_id, codigo_claro, challenge_id = usuario_com_mfa_e_desafio

    for _ in range(5):
        client.post('/api/mfa/recovery/use', json={
            'challenge_id': challenge_id,
            'codigo': 'XXXX-XXXX-XXXX',
        })

    response = client.post('/api/mfa/recovery/use', json={
        'challenge_id': challenge_id,
        'codigo': codigo_claro,
    })
    assert response.status_code == 400
    body = response.get_json()
    assert 'tentativas' in body['erro'].lower() or 'invalido' in body['erro'].lower()