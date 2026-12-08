import os
import sys
import tempfile
from pathlib import Path

BACKEND = Path('/home/ubuntu/rfcc-app')
sys.path.insert(0, str(BACKEND))

from app import create_app  # noqa: E402


def main() -> None:
    database_path = Path(tempfile.gettempdir()) / 'rfcc-integration-cookie-test.sqlite'
    database_path.unlink(missing_ok=True)
    os.environ['DATABASE_URL'] = f'sqlite:///{database_path}'
    os.environ['JWT_COOKIE_SECURE'] = 'false'
    app = create_app()
    app.config.update(TESTING=True)
    client = app.test_client()
    origin = 'http://localhost:5173'

    from app.auth.models import Perfil, Usuario
    from app.extensions import db

    with app.app_context():
        db.create_all()
        perfil = Perfil(nome='Atendente')
        usuario = Usuario(
            nome='Usuária de Integração',
            email='integracao@rfcc.test',
            perfil=perfil,
            ativo=True,
            pode_login=True,
        )
        usuario.definir_senha('senha-de-integracao')
        db.session.add(usuario)
        db.session.commit()

    preflight = client.options(
        '/api/auth/login',
        headers={
            'Origin': origin,
            'Access-Control-Request-Method': 'POST',
            'Access-Control-Request-Headers': 'content-type, x-request-id, x-csrf-token',
        },
    )
    assert preflight.status_code in (200, 204), preflight.status_code
    assert preflight.headers.get('Access-Control-Allow-Origin') == origin
    allowed_headers = {
        item.strip().lower()
        for item in preflight.headers.get('Access-Control-Allow-Headers', '').split(',')
    }
    assert {'content-type', 'x-request-id', 'x-csrf-token'} <= allowed_headers, allowed_headers
    assert preflight.headers.get('Access-Control-Allow-Credentials') == 'true'

    login = client.post(
        '/api/auth/login',
        json={},
        headers={'Origin': origin, 'X-Request-ID': 'integration-test-001'},
    )
    assert login.status_code == 400, login.status_code
    assert login.headers.get('Access-Control-Allow-Origin') == origin
    assert login.is_json and 'erro' in login.get_json()

    authenticated = client.post(
        '/api/auth/login',
        json={'email': 'integracao@rfcc.test', 'senha': 'senha-de-integracao'},
        headers={'Origin': origin, 'X-Request-ID': 'integration-test-login'},
    )
    assert authenticated.status_code == 200, authenticated.status_code
    assert authenticated.get_json().get('usuario', {}).get('email') == 'integracao@rfcc.test'
    set_cookie = '\n'.join(authenticated.headers.getlist('Set-Cookie'))
    assert 'access_token_cookie=' in set_cookie, set_cookie
    assert 'HttpOnly' in set_cookie, set_cookie
    csrf_token = client.get_cookie('csrf_access_token')
    assert csrf_token, 'csrf_access_token não foi emitido'

    session_authenticated = client.get('/api/auth/me', headers={'Origin': origin})
    assert session_authenticated.status_code == 200, session_authenticated.status_code
    assert session_authenticated.get_json()['usuario']['email'] == 'integracao@rfcc.test'

    logout_authenticated = client.post(
        '/api/auth/logout',
        headers={'Origin': origin, 'X-CSRF-TOKEN': csrf_token.value},
    )
    assert logout_authenticated.status_code == 200, logout_authenticated.status_code

    session_after_logout = client.get('/api/auth/me', headers={'Origin': origin})
    assert session_after_logout.status_code == 401, session_after_logout.status_code

    session = client.get('/api/auth/me', headers={'Origin': origin})
    assert session.status_code == 401, session.status_code
    assert session.headers.get('Access-Control-Allow-Origin') == origin

    logout = client.post('/api/auth/logout', headers={'Origin': origin})
    assert logout.status_code == 401, logout.status_code
    assert logout.headers.get('Access-Control-Allow-Origin') == origin

    print('preflight-cors: PASS')
    print('login-contract-error: PASS')
    print('login-cookie-http-only: PASS')
    print('session-cookie-validation: PASS')
    print('logout-csrf-revocation: PASS')
    print('session-route-protection: PASS')
    print('logout-route-protection: PASS')
    print(f'preflight-status: {preflight.status_code}')
    print(f'login-status: {login.status_code}')
    print(f'me-without-token-status: {session.status_code}')
    print(f'logout-without-token-status: {logout.status_code}')


if __name__ == '__main__':
    main()
