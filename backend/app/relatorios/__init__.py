from flask import Blueprint

relatorios_bp = Blueprint('relatorios', __name__)

from app.relatorios import routes