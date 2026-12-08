import os
import sys
import tempfile
import unittest
from pathlib import Path

DATABASE_PATH = Path(tempfile.gettempdir()) / 'rfcc-ci-auth.sqlite'
DATABASE_PATH.unlink(missing_ok=True)
os.environ['DATABASE_URL'] = f'sqlite:///{DATABASE_PATH}'
os.environ['JWT_COOKIE_SECURE'] = 'false'

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import create_app  # noqa: E402
from app.auth.models import Perfil, Usuario  # noqa: E402
from app.extensions import db  # noqa: E402


class AuthenticationIntegrationTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.app.config.update(TESTING=True)
        with cls.app.app_context():
            db.create_all()
            perfil = Perfil(nome='Atendente')
            usuario = Usuario(
                nome='Usuária CI',
                email='ci@rfcc.test',
                perfil=perfil,
                ativo=True,
                pode_login=True,
            )
            usuario.definir_senha('senha-ci-segura')
            db.session.add(usuario)
            db.session.commit()

    def setUp(self):
        self.client = self.app.test_client()
        self.origin = 'http://localhost:5173'

    def test_login_emits_http_only_cookie_without_token_body(self):
        response = self.client.post(
            '/api/auth/login',
            json={'email': 'ci@rfcc.test', 'senha': 'senha-ci-segura'},
            headers={'Origin': self.origin, 'X-Request-ID': 'ci-login'},
        )
        self.assertEqual(response.status_code, 200)
        self.assertNotIn('token', response.get_json())
        cookies = '\n'.join(response.headers.getlist('Set-Cookie'))
        self.assertIn('access_token_cookie=', cookies)
        self.assertIn('HttpOnly', cookies)
        self.assertIn('csrf_access_token=', cookies)

    def test_me_requires_session_and_accepts_cookie_session(self):
        unauthenticated = self.client.get('/api/auth/me')
        self.assertEqual(unauthenticated.status_code, 401)

        login = self.client.post(
            '/api/auth/login',
            json={'email': 'ci@rfcc.test', 'senha': 'senha-ci-segura'},
        )
        self.assertEqual(login.status_code, 200)
        authenticated = self.client.get('/api/auth/me')
        self.assertEqual(authenticated.status_code, 200)
        self.assertEqual(authenticated.get_json()['usuario']['email'], 'ci@rfcc.test')

    def test_logout_requires_csrf_and_revokes_session(self):
        self.client.post(
            '/api/auth/login',
            json={'email': 'ci@rfcc.test', 'senha': 'senha-ci-segura'},
        )
        csrf = self.client.get_cookie('csrf_access_token')
        self.assertIsNotNone(csrf)

        missing_csrf = self.client.post('/api/auth/logout')
        self.assertNotEqual(missing_csrf.status_code, 200)

        logout = self.client.post(
            '/api/auth/logout',
            headers={'X-CSRF-TOKEN': csrf.value},
        )
        self.assertEqual(logout.status_code, 200)
        self.assertEqual(self.client.get('/api/auth/me').status_code, 401)

    def test_cors_preflight_allows_csrf_request_header(self):
        response = self.client.options(
            '/api/auth/login',
            headers={
                'Origin': self.origin,
                'Access-Control-Request-Method': 'POST',
                'Access-Control-Request-Headers': 'content-type, x-request-id, x-csrf-token',
            },
        )
        self.assertIn(response.status_code, (200, 204))
        allowed = response.headers.get('Access-Control-Allow-Headers', '').lower()
        self.assertIn('x-csrf-token', allowed)


if __name__ == '__main__':
    unittest.main()
