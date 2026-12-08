"""
Testes unitarios dos servicos puros do modulo MFA.

Cobrem totp_cipher, recovery, totp, cleanup e google_oidc nesta fase.

Os testes de totp_cipher, recovery e totp nao usam banco de dados. O
totp_cipher depende de app_context apenas para ler a SECRET_KEY.

Os testes de cleanup usam banco em memoria, porque exercitam o ORM
diretamente (MfaChallenge, MfaRecoveryCode).

Os testes de google_oidc cobrem apenas os caminhos que nao exigem rede:
falta de configuracao, token malformado e token vazio. Validacao real
contra o Google depende de GOOGLE_CLIENT_ID configurado e de um
id_token emitido por um cliente Google; fica como teste manual.
"""

import base64
import time
from datetime import datetime, timedelta

import pytest
import pyotp

from app import create_app
from app.extensions import db, utcnow
from app.auth.models import Perfil, Usuario
from app.mfa.models import MfaChallenge, MfaRecoveryCode
from app.mfa.services import totp_cipher
from app.mfa.services import recovery
from app.mfa.services import totp as totp_service
from app.mfa.services.cleanup import clear_user_mfa
from app.mfa.services.google_oidc import validate_id_token, GoogleOidcError


# =============================================================================
# FIXTURES
# =============================================================================

@pytest.fixture
def app():
    """App minimo, sem banco, apenas para o app_context."""
    app = create_app()
    app.config['TESTING'] = True
    app.config['SECRET_KEY'] = 'chave_de_teste_para_totp_cipher_1234567890'
    return app


@pytest.fixture
def app_com_banco(monkeypatch, tmp_path):
    """App com banco em arquivo temporario, para testes que usam ORM."""
    db_file = tmp_path / "test_mfa_services.db"
    monkeypatch.setenv('DATABASE_URL', f'sqlite:///{db_file}')
    app = create_app()
    app.config['TESTING'] = True
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def usuario_com_mfa(app_com_banco):
    """Usuario com MFA habilitado, pronto para testes de cleanup."""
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
    usuario.mfa_preferred_method = 'totp'
    usuario.totp_secret_encrypted = 'token_cifrado_qualquer'
    usuario.mfa_enabled_at = utcnow()
    db.session.add(usuario)
    db.session.flush()

    db.session.add(MfaChallenge(
        user_id=usuario.id,
        challenge_id='challenge-1',
        method='email',
        expires_at=utcnow() + timedelta(minutes=10),
    ))
    db.session.add(MfaRecoveryCode(
        user_id=usuario.id,
        code_hash='hash_1',
    ))
    db.session.commit()
    return usuario


# =============================================================================
# totp_cipher
# =============================================================================

def test_totp_cipher_roundtrip(app):
    with app.app_context():
        secret = 'JBSWY3DPEHPK3PXP'
        encrypted = totp_cipher.encrypt_secret(secret)
        assert encrypted != secret
        assert len(encrypted) > len(secret)
        decrypted = totp_cipher.decrypt_secret(encrypted)
        assert decrypted == secret


def test_totp_cipher_produces_different_tokens_for_same_secret(app):
    with app.app_context():
        secret = 'JBSWY3DPEHPK3PXP'
        t1 = totp_cipher.encrypt_secret(secret)
        t2 = totp_cipher.encrypt_secret(secret)
        assert t1 != t2
        assert totp_cipher.decrypt_secret(t1) == secret
        assert totp_cipher.decrypt_secret(t2) == secret


def test_totp_cipher_rejects_empty_secret(app):
    with app.app_context():
        with pytest.raises(totp_cipher.TotpCipherError):
            totp_cipher.encrypt_secret('')


def test_totp_cipher_rejects_empty_token(app):
    with app.app_context():
        with pytest.raises(totp_cipher.TotpCipherError):
            totp_cipher.decrypt_secret('')


def test_totp_cipher_rejects_invalid_token(app):
    with app.app_context():
        with pytest.raises(totp_cipher.TotpCipherError):
            totp_cipher.decrypt_secret('token_invalido_sem_formato_fernet')


def test_totp_cipher_fails_with_different_secret_key(app):
    with app.app_context():
        encrypted = totp_cipher.encrypt_secret('JBSWY3DPEHPK3PXP')

    # Troca a SECRET_KEY e tenta decifrar com a nova chave
    app.config['SECRET_KEY'] = 'outra_chave_completamente_diferente_123456'
    with app.app_context():
        with pytest.raises(totp_cipher.TotpCipherError):
            totp_cipher.decrypt_secret(encrypted)


def test_totp_cipher_rejects_missing_secret_key():
    app = create_app()
    app.config['TESTING'] = True
    app.config['SECRET_KEY'] = None
    with app.app_context():
        with pytest.raises(totp_cipher.TotpCipherError):
            totp_cipher.encrypt_secret('JBSWY3DPEHPK3PXP')


# =============================================================================
# recovery
# =============================================================================

def test_recovery_generate_code_format():
    code = recovery.generate_code()
    parts = code.split('-')
    assert len(parts) == 3
    for part in parts:
        assert len(part) == 4
        assert part.isupper()
        assert part.isalnum()
    assert len(code) == 14  # 12 caracteres + 2 hifens


def test_recovery_generate_code_is_random():
    codes = {recovery.generate_code() for _ in range(50)}
    # Com 36^12 possibilidades, 50 codigos nao devem colidir
    assert len(codes) == 50


def test_recovery_hash_code_is_stable():
    code = 'A1B2-C3D4-E5F6'
    h1 = recovery.hash_code(code)
    h2 = recovery.hash_code(code)
    assert h1 == h2
    assert len(h1) == 64  # SHA-256 em hex


def test_recovery_hash_code_is_case_insensitive():
    assert recovery.hash_code('a1b2-c3d4-e5f6') == recovery.hash_code('A1B2-C3D4-E5F6')


def test_recovery_hash_code_ignores_hyphens():
    assert recovery.hash_code('A1B2C3D4E5F6') == recovery.hash_code('A1B2-C3D4-E5F6')


def test_recovery_generate_set_returns_expected_quantity():
    codes = recovery.generate_set(10)
    assert len(codes) == 10
    for code, hashed in codes:
        assert code
        assert hashed
        assert hashed == recovery.hash_code(code)


def test_recovery_generate_set_with_zero_returns_empty():
    assert recovery.generate_set(0) == []


def test_recovery_verify_code_accepts_correct_code():
    code = 'A1B2-C3D4-E5F6'
    hashed = recovery.hash_code(code)
    assert recovery.verify_code(code, hashed) is True


def test_recovery_verify_code_accepts_normalized_variants():
    code = 'A1B2-C3D4-E5F6'
    hashed = recovery.hash_code(code)
    assert recovery.verify_code('a1b2-c3d4-e5f6', hashed) is True
    assert recovery.verify_code('A1B2C3D4E5F6', hashed) is True
    assert recovery.verify_code('a1b2 c3d4 e5f6', hashed) is True


def test_recovery_verify_code_rejects_wrong_code():
    hashed = recovery.hash_code('A1B2-C3D4-E5F6')
    assert recovery.verify_code('Z9Y8-X7W6-V5U4', hashed) is False


def test_recovery_verify_code_rejects_empty_inputs():
    assert recovery.verify_code('', 'hash') is False
    assert recovery.verify_code('code', '') is False
    assert recovery.verify_code('', '') is False


# =============================================================================
# totp
# =============================================================================

def test_totp_generate_secret_is_base32_and_random():
    s1 = totp_service.generate_secret()
    s2 = totp_service.generate_secret()
    assert s1 and s2
    assert s1 != s2
    assert len(s1) >= 16
    assert all(c in 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567' for c in s1)


def test_totp_verify_code_accepts_current_code():
    secret = totp_service.generate_secret()
    code = pyotp.TOTP(secret).now()
    assert totp_service.verify_code(secret, code) is True


def test_totp_verify_code_rejects_wrong_code():
    secret = totp_service.generate_secret()
    assert totp_service.verify_code(secret, '000000') is False


def test_totp_verify_code_rejects_empty_inputs():
    secret = totp_service.generate_secret()
    assert totp_service.verify_code('', '123456') is False
    assert totp_service.verify_code(secret, '') is False
    assert totp_service.verify_code('', '') is False


def test_totp_verify_code_rejects_malformed_secret():
    assert totp_service.verify_code('nao-e-base32!', '123456') is False


def test_totp_verify_code_accepts_previous_window():
    """Com window=1, o codigo da janela anterior tambem e aceito."""
    secret = totp_service.generate_secret()
    totp = pyotp.TOTP(secret)
    past_time = time.time() - 30
    previous_code = totp.at(past_time)
    assert totp_service.verify_code(secret, previous_code, window=1) is True


def test_totp_build_otpauth_url_contains_expected_fields():
    secret = totp_service.generate_secret()
    url = totp_service.build_otpauth_url(secret, 'ana@liga.com')
    assert url.startswith('otpauth://totp/')
    assert 'ana%40liga.com' in url or 'ana@liga.com' in url
    assert f'secret={secret}' in url
    assert 'issuer=RFCC-LIGA' in url or 'issuer=RFCC%2DLIGA' in url


def test_totp_build_otpauth_url_respects_custom_issuer():
    secret = totp_service.generate_secret()
    url = totp_service.build_otpauth_url(secret, 'ana@liga.com', issuer='Outro')
    assert 'issuer=Outro' in url


def test_totp_build_qr_base64_returns_valid_png():
    secret = totp_service.generate_secret()
    encoded = totp_service.build_qr_base64(secret, 'ana@liga.com')
    assert encoded
    raw = base64.b64decode(encoded)
    # Assinatura PNG: 89 50 4E 47 0D 0A 1A 0A
    assert raw[:8] == b'\x89PNG\r\n\x1a\n'


# =============================================================================
# cleanup
# =============================================================================

def test_cleanup_removes_challenges_and_recovery_codes(app_com_banco, usuario_com_mfa):
    clear_user_mfa(usuario_com_mfa)
    db.session.commit()

    assert MfaChallenge.query.filter_by(user_id=usuario_com_mfa.id).count() == 0
    assert MfaRecoveryCode.query.filter_by(user_id=usuario_com_mfa.id).count() == 0


def test_cleanup_clears_user_mfa_fields(app_com_banco, usuario_com_mfa):
    clear_user_mfa(usuario_com_mfa)
    db.session.commit()

    db.session.refresh(usuario_com_mfa)
    assert usuario_com_mfa.mfa_enabled is False
    assert usuario_com_mfa.mfa_preferred_method is None
    assert usuario_com_mfa.totp_secret_encrypted is None
    assert usuario_com_mfa.mfa_enabled_at is None


def test_cleanup_does_not_affect_other_users(app_com_banco, usuario_com_mfa):
    """Garante que a limpeza nao toca em dados de outro usuario."""
    perfil = Perfil.query.filter_by(nome='Atendente').first()
    outro = Usuario(
        nome='Beatriz Lima',
        email='beatriz@liga.com',
        perfil=perfil,
        ativo=True,
        pode_login=True,
    )
    outro.definir_senha('senha_beatriz_123')
    outro.mfa_enabled = True
    outro.mfa_preferred_method = 'email'
    db.session.add(outro)
    db.session.flush()
    db.session.add(MfaChallenge(
        user_id=outro.id,
        challenge_id='challenge-2',
        method='email',
        expires_at=utcnow() + timedelta(minutes=10),
    ))
    db.session.commit()

    clear_user_mfa(usuario_com_mfa)
    db.session.commit()

    assert MfaChallenge.query.filter_by(user_id=outro.id).count() == 1
    assert outro.mfa_enabled is True


# =============================================================================
# google_oidc
# =============================================================================

def test_google_oidc_rejects_missing_client_id(monkeypatch):
    monkeypatch.delenv('GOOGLE_CLIENT_ID', raising=False)
    with pytest.raises(GoogleOidcError, match='GOOGLE_CLIENT_ID'):
        validate_id_token('token_qualquer')


def test_google_oidc_rejects_empty_token(monkeypatch):
    monkeypatch.setenv('GOOGLE_CLIENT_ID', 'client-id-fake')
    with pytest.raises(GoogleOidcError):
        validate_id_token('')


def test_google_oidc_rejects_invalid_token(monkeypatch):
    monkeypatch.setenv('GOOGLE_CLIENT_ID', 'client-id-fake')
    with pytest.raises(GoogleOidcError, match='invalido'):
        validate_id_token('token_malformado')