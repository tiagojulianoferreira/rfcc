"""
Atualizacao de dados cadastrais do proprio usuario.

Campos autoeditaveis nesta fase: apenas `nome`. Qualquer outro campo
enviado pelo cliente e rejeitado com erro explicito, para deixar claro
que nao e permitido e evitar falsa sensacao de sucesso.

Campos como `perfil`, `ativo` e `pode_login` sao decisao administrativa
da Coordenadora e nao podem ser alterados por aqui, mesmo que o cliente
insista em envia-los.
"""

from app.extensions import db


# Conjunto de campos que o usuario pode alterar por conta propria.
# Mantido como frozenset para reforcar que nao deve ser modificado em
# tempo de execucao.
EDITABLE_FIELDS = frozenset({'nome'})


class ProfileUpdateError(Exception):
    """Erro de negocio na atualizacao de perfil."""


def update_profile(usuario, payload: dict) -> None:
    """
    Atualiza os campos autoeditaveis do usuario.

    Levanta ProfileUpdateError se o payload tentar editar campos nao
    permitidos, ou se o nome for invalido.

    Nao aceita payload vazio como sucesso silencioso: se nenhum campo
    editavel foi enviado, levanta erro para o cliente saber que a
    requisicao nao teve efeito.
    """
    if not isinstance(payload, dict):
        raise ProfileUpdateError('Payload invalido.')

    invalid = set(payload.keys()) - EDITABLE_FIELDS
    if invalid:
        raise ProfileUpdateError(
            f'Campos nao editaveis: {", ".join(sorted(invalid))}.'
        )

    if not payload:
        raise ProfileUpdateError('Nenhum campo editavel foi enviado.')

    if 'nome' in payload:
        nome = (payload['nome'] or '').strip()
        if not nome:
            raise ProfileUpdateError('Nome nao pode ser vazio.')
        if len(nome) > 100:
            raise ProfileUpdateError('Nome excede o tamanho maximo de 100 caracteres.')
        usuario.nome = nome

    db.session.commit()