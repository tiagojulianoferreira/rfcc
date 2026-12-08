"""
Nota técnica: Este arquivo transforma a pasta 'auth' em um pacote Python e 
declara o seu Blueprint. O Blueprint funciona como um roteador isolado, agrupando 
as rotas de um mesmo domínio antes de injetá-las no aplicativo principal.

A ideia é que cada módulo do sistema (ex: auth, pacientes, exames) tenha seu próprio Blueprint, 
permitindo que o aplicativo principal registre cada um deles de forma modular e desacoplada.
Cada desenvolvedor pode trabalhar em um módulo específico sem interferir diretamente no núcleo do aplicativo. 

Curiosidade: O nome blueprint vem da engenharia, arquitetura e design, onde significa "cópia de projeto" ou "planta baixa". 
Tradicionalmente, eram aqueles desenhos técnicos de linhas brancas sobre fundo azul usados para orientar a construção de prédios ou máquinas
"""

from flask import Blueprint

# Cria o Blueprint para o módulo de autenticação.
auth_bp = Blueprint('auth', __name__)

# A importação do arquivo de rotas é feita no final do arquivo para garantir
# que a instância 'auth_bp' já exista quando o 'routes.py' tentar importá-la.
# Isso previne erros de importação circular em tempo de execução.
from app.auth import routes