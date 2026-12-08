"""
Troca de senha do proprio usuario.

Regras:
- exige a senha atual;
- exige nova senha com tamanho minimo;
- exige que a nova senha seja diferente da atual;
- revoga todas as sessoes anteriores via incremento de token_version.

A reemissao do cookie apos a troca e responsabilidade da rota, nao
deste servico. Aqui apenas alteramos o hash e revogamos os tokens.
"""

from app.extensions import db


MIN_PASSWORD_LENGTH = 8


class InvalidCurrentPassword(Exception):
    """Senha atual incorreta."""


class InvalidNewPassword(Exception):
    """Nova senha nao atende aos requisitos minimos."""


def change_password(usuario, current_password: str, new_password: str) -> None:
    """
    Altera a senha do usuario e revoga sessoes anteriores.

    Levanta InvalidCurrentPassword se a senha atual nao conferir.
    Levanta InvalidNewPassword se a nova senha for invalida.

    Faz commit ao final. Em caso de excecao, nao faz commit; o chamador
    nao precisa se preocupar com rollback, pois nenhuma alteracao foi
    persistida antes da validacao.
    """
    if not usuario.verificar_senha(current_password):
        raise InvalidCurrentPassword()

    if not new_password or len(new_password) < MIN_PASSWORD_LENGTH:
        raise InvalidNewPassword(
            f'A nova senha deve ter pelo menos {MIN_PASSWORD_LENGTH} caracteres.'
        )

    if new_password == current_password:
        raise InvalidNewPassword('A nova senha deve ser diferente da atual.')

    usuario.definir_senha(new_password)
    usuario.revogar_tokens()
    db.session.commit()