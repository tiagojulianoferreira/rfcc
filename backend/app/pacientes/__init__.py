from flask import Blueprint

pacientes_bp = Blueprint('pacientes', __name__)

# Garante que o SQLAlchemy carregue o modelo para o escopo do banco
from app.pacientes import models
from app.pacientes import routes