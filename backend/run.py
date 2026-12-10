"""
Projeto LIGA (RFCC) - Extensão e Ensino
Ponto de Entrada (Entry Point) da API.
"""

from dotenv import load_dotenv

load_dotenv()

# CORREÇÃO: Importa diretamente do pacote interno 'app'
from app import create_app

app = create_app()

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)