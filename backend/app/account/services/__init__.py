"""
Servicos internos do modulo de conta.

Cada servico concentra a logica de uma operacao sensivel, mantendo as
rotas finas e faceis de auditar.

Regra geral: os servicos fazem commit e levantam excecoes de negocio
especificas. As rotas traduzem essas excecoes em respostas HTTP. Nada
de HTTP aqui dentro.

Servicos disponiveis:
- password: troca de senha
- profile: atualizacao do nome
- email_change: troca de e-mail em duas etapas
"""