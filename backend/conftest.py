# backend/conftest.py
"""
Configuracao raiz do pytest.

A presenca deste arquivo faz o pytest adicionar a pasta `backend/` ao
sys.path, permitindo que os testes importem `app.*` diretamente. Sem
ele, o pytest adiciona apenas a pasta do arquivo de teste, o que faz
`import app` falhar.
"""