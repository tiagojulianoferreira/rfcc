Abaixo está o roteiro completo para instalar e rodar a aplicação manualmente no Windows 11, sem depender de GitHub Actions ou runner.

---

## 1. Instalar os pré-requisitos

Abra o **PowerShell** e instale Python 3.12, Node.js, Git e Caddy:

```powershell
winget install -e --id Python.Python.3.12
winget install -e --id OpenJS.NodeJS.LTS
winget install -e --id Git.Git
winget install -e --id CaddyServer.Caddy

```

Feche e abra o PowerShell novamente para carregar os comandos no `PATH`.

---

## 2. Baixar o projeto

Clone o repositório na pasta `C:\rfcc`:

```powershell
git clone <URL_DO_SEU_REPOSITORIO> C:\rfcc

```

---

## 3. Configurar o Backend e o Banco de Dados

Entre na pasta do backend, crie o ambiente virtual e instale as dependências:

```powershell
cd C:\rfcc\backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt

```

Gere duas chaves aleatórias de segurança:

```powershell
python -c "import secrets; print('SECRET_KEY=' + secrets.token_hex(32)); print('JWT_SECRET_KEY=' + secrets.token_hex(32))"

```

Crie o arquivo `C:\rfcc\backend\.env` com o conteúdo abaixo (substituindo pelas chaves geradas):

```ini
SECRET_KEY=<cole_a_primeira_chave>
JWT_SECRET_KEY=<cole_a_segunda_chave>
DATABASE_URL=sqlite:///C:/rfcc/backend/instance/liga.db
JWT_COOKIE_SECURE=false
JWT_COOKIE_SAMESITE=Lax

```

Crie a estrutura do banco, popule os catálogos oficiais e cadastre a Coordenadora principal:

```powershell
flask --app run db upgrade
flask --app run seed-db
python seed_especialidades.py
python seed_procedimentos.py
python seed_templates.py
python seed_admin.py

```

(O `seed_admin.py` solicitará o nome, e-mail e senha da Coordenadora diretamente no terminal.)

---

## 4. Gerar o Build do Frontend

Em outro comando no PowerShell, entre na pasta do frontend, instale os pacotes e gere os arquivos estáticos apontando a API para `/api`:

```powershell
cd C:\rfcc\frontend
npm install
$env:VITE_API_URL="/api"
npm run build

```

---

## 5. Configurar o Proxy Reverso (Caddy)

Crie o arquivo `C:\rfcc\Caddyfile` com o seguinte conteúdo:

```caddyfile
:80 {
    handle /api/* {
        reverse_proxy 127.0.0.1:5000
    }

    handle {
        root * C:\rfcc\frontend\dist
        try_files {path} /index.html
        file_server
    }
}

```

---

## 6. Iniciar a Aplicação

Para rodar manualmente, abra **dois terminais do PowerShell**:

**Terminal 1 — Backend (Waitress):**

```powershell
cd C:\rfcc\backend
.\venv\Scripts\waitress-serve.exe --host=127.0.0.1 --port=5000 --threads=4 run:app

```

**Terminal 2 — Frontend e Proxy (Caddy):**

```powershell
cd C:\rfcc
caddy run --config C:\rfcc\Caddyfile

```

Acesse `http://localhost` no navegador deste PC.

### Liberar acesso para outros PCs da rede local (opcional)

Se outras máquinas da RFCC forem acessar este computador pelo IP da rede (`[http://192.168.](http://192.168.)x.x`), abra um PowerShell **como Administrador** e execute uma única vez:

```powershell
New-NetFirewallRule -DisplayName "RFCC Web (HTTP LAN)" -Direction Inbound -Protocol TCP -LocalPort 80 -Profile Private -Action Allow

```

---

## 7. Como atualizar no futuro

Sempre que houver uma nova versão no GitHub, pare os dois terminais (`Ctrl + C`) e execute:

```powershell
cd C:\rfcc
git pull

# Atualizar backend e banco
cd C:\rfcc\backend
.\venv\Scripts\pip.exe install -r requirements.txt
.\venv\Scripts\flask.exe --app run db upgrade

# Atualizar frontend
cd C:\rfcc\frontend
npm install
$env:VITE_API_URL="/api"
npm run build

```

Depois, basta iniciar novamente os dois terminais da etapa 6.