"""
seed_admin.py
Provisionamento definitivo da Administradora Principal (perfil: Coordenadora).
Uso:
  python seed_admin.py
  (Ou definindo ADMIN_NOME, ADMIN_EMAIL e ADMIN_SENHA no arquivo .env)
"""

import getpass
import os
import re
import sys

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

from app import create_app
from app.extensions import db
from app.auth.models import Perfil, Usuario

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
MIN_PASSWORD_LENGTH = 8


def obter_credenciais() -> tuple[str, str, str]:
    nome = os.getenv("ADMIN_NOME", "").strip()
    email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    senha = os.getenv("ADMIN_SENHA", "")

    if not nome:
        nome = input("Nome completo da Coordenadora: ").strip()

    if not email:
        email = input("E-mail institucional de login: ").strip().lower()

    if not senha:
        senha = getpass.getpass("Senha (mínimo 8 caracteres): ")
        confirmacao = getpass.getpass("Confirme a senha: ")
        if senha != confirmacao:
            print("[ERRO] As senhas não coincidem.", file=sys.stderr)
            sys.exit(1)

    if not nome:
        print("[ERRO] O nome é obrigatório.", file=sys.stderr)
        sys.exit(1)

    if not EMAIL_REGEX.match(email):
        print(f"[ERRO] E-mail inválido: '{email}'.", file=sys.stderr)
        sys.exit(1)

    if len(senha) < MIN_PASSWORD_LENGTH:
        print(
            f"[ERRO] A senha deve ter pelo menos {MIN_PASSWORD_LENGTH} caracteres.",
            file=sys.stderr,
        )
        sys.exit(1)

    return nome, email, senha


def seed_admin() -> None:
    app = create_app()

    with app.app_context():
        perfil_coord = Perfil.query.filter_by(nome="Coordenadora").first()
        if not perfil_coord:
            print(
                "[ERRO] Perfil 'Coordenadora' não encontrado. "
                "Execute 'flask --app run seed-db' antes deste script.",
                file=sys.stderr,
            )
            sys.exit(1)

        admin_existente = Usuario.query.filter_by(
            perfil_id=perfil_coord.id,
            ativo=True,
            pode_login=True,
        ).first()
        if admin_existente:
            print(
                f"[INFO] Já existe uma Coordenadora ativa cadastrada ({admin_existente.email}). "
                "Nenhuma alteração foi feita."
            )
            sys.exit(0)

        nome, email, senha = obter_credenciais()

        if Usuario.query.filter_by(email=email).first():
            print(f"[ERRO] O e-mail '{email}' já está em uso por outro usuário.", file=sys.stderr)
            sys.exit(1)

        try:
            nova_admin = Usuario(
                nome=nome,
                email=email,
                perfil=perfil_coord,
                ativo=True,
                pode_login=True,
                token_version=1,
            )
            nova_admin.definir_senha(senha)

            db.session.add(nova_admin)
            db.session.commit()

            print("[OK] Administradora principal provisionada com sucesso.")
            print(f"     Nome:   {nome}")
            print(f"     E-mail: {email}")
            print("     Perfil: Coordenadora")
        except Exception as exc:
            db.session.rollback()
            print(f"[ERRO] Falha ao gravar no banco de dados: {exc}", file=sys.stderr)
            sys.exit(1)


if __name__ == "__main__":
    seed_admin()
