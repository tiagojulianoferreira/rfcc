from flask import Blueprint

agendamentos_bp = Blueprint('agendamentos', __name__)

from app.agendamento import models
from app.agendamento import routes