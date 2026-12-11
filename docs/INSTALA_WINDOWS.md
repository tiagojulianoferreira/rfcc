# Guia de Instalação e Operação Local — RFCC Tubarão (Windows 11)

Este roteiro cobre a instalação completa, configuração de serviços em segundo plano (NSSM), HTTPS na rede local (Caddy) e rotina de backup automático com validação de integridade.

---

## 1. Instalar os pré-requisitos

Abra o **PowerShell como Administrador** e instale Python 3.12, Node.js, Git, Caddy e NSSM:

```powershell
winget install -e --id Python.Python.3.12
winget install -e --id OpenJS.NodeJS.LTS
winget install -e --id Git.Git
winget install -e --id CaddyServer.Caddy
winget install -e --id NSSM.NSSM
```

Feche e abra o PowerShell novamente para carregar os comandos no `PATH`.

---

## 2. Baixar o projeto

Clone o repositório na pasta `C:\rfcc`:

```powershell
git clone https://github.com/tiagojulianoferreira/rfcc.git C:\rfcc
```

---

## 3. Configurar o Backend e o Banco de Dados

### 3.1. Criar o ambiente virtual e instalar dependências

O Windows bloqueia scripts locais (`.ps1`) por padrão; libere a execução para o usuário atual antes de ativar o `venv`:

```powershell
cd C:\rfcc\backend
python -m venv venv

# Libera a execução do Activate.ps1 para o usuário atual (confirme com S ou A)
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser

.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 3.2. Gerar chaves de segurança e criar o `.env`

Gere duas chaves aleatórias:

```powershell
python -c "import secrets; print('SECRET_KEY=' + secrets.token_hex(32)); print('JWT_SECRET_KEY=' + secrets.token_hex(32))"
```

Crie o arquivo `C:\rfcc\backend\.env` pelo PowerShell (evita que o Bloco de Notas salve como `.env.txt`), substituindo pelas chaves geradas:

```powershell
@'
SECRET_KEY=<cole_a_primeira_chave>
JWT_SECRET_KEY=<cole_a_segunda_chave>
DATABASE_URL=sqlite:///C:/rfcc/backend/instance/liga.db
JWT_COOKIE_SECURE=false
JWT_COOKIE_SAMESITE=Lax
'@ | Set-Content -Path C:\rfcc\backend\.env -Encoding UTF8
```

*(Nota: ao ativar o HTTPS na etapa 7, altere `JWT_COOKIE_SECURE=true`.)*

### 3.3. Inicializar o banco de dados (instalação limpa) e popular catálogos

Para garantir que todas as tabelas e colunas dos modelos atuais sejam criadas corretamente em uma instalação nova:

```powershell
# 1. Remove resquício de banco incompleto, se houver
Remove-Item -Force .\instance\liga.db -ErrorAction SilentlyContinue

# 2. Cria todas as tabelas a partir dos modelos atuais
python -c "from dotenv import load_dotenv; load_dotenv(); from app import create_app; from app.extensions import db; app = create_app(); ctx = app.app_context(); ctx.push(); db.create_all(); print('Tabelas criadas em:', app.config['SQLALCHEMY_DATABASE_URI'])"

# 3. Marca o Flask-Migrate como atualizado para futuras migrações
flask --app run db stamp head

# 4. Executa os seeds na ordem oficial
flask --app run seed-db
python seed_especialidades.py
python seed_procedimentos.py
python seed_templates.py
python seed_admin.py
```

*(O `seed_admin.py` solicitará o nome, e-mail e senha da Coordenadora diretamente no terminal.)*

---

## 4. Gerar o Build do Frontend

Entre na pasta do frontend, instale os pacotes e gere os arquivos estáticos apontando a API para `/api`:

```powershell
cd C:\rfcc\frontend
npm install
$env:VITE_API_URL="/api"
npm run build
```

---

## 5. Configurar o Proxy Reverso (Caddy) e Testar Manualmente

Crie o arquivo `C:\rfcc\Caddyfile` inicialmente em HTTP para validar o funcionamento básico:

```powershell
@'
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
'@ | Set-Content -Path C:\rfcc\Caddyfile -Encoding UTF8
```

Para testar antes de registrar os serviços, abra **dois terminais do PowerShell**:

**Terminal 1 — Backend (Waitress):**
*(Usamos `python.exe -m waitress` em vez de `waitress-serve.exe` para evitar bloqueio do Controle Inteligente de Aplicativos do Windows 11.)*

```powershell
cd C:\rfcc\backend
.\venv\Scripts\python.exe -m waitress --host=127.0.0.1 --port=5000 --threads=4 run:app
```

**Terminal 2 — Proxy (Caddy):**

```powershell
cd C:\rfcc
caddy run --config C:\rfcc\Caddyfile
```

Acesse `http://localhost` no navegador e valide o login da Coordenadora. Após confirmar, pressione **`Ctrl + C`** nos dois terminais para liberar as portas antes da etapa seguinte.

---

## 6. Registrar como Serviços do Windows (NSSM)

Abra o **PowerShell como Administrador** para que o sistema inicie automaticamente com o Windows em segundo plano:

```powershell
# Cria a pasta de logs
New-Item -ItemType Directory -Force -Path C:\rfcc\logs | Out-Null

# 1. Serviço do Backend (Waitress via python.exe)
nssm install RFCC-Backend "C:\rfcc\backend\venv\Scripts\python.exe" "-m waitress --host=127.0.0.1 --port=5000 --threads=4 run:app"
nssm set RFCC-Backend DisplayName "RFCC - Backend API (Waitress)"
nssm set RFCC-Backend AppDirectory "C:\rfcc\backend"
nssm set RFCC-Backend AppStdout "C:\rfcc\logs\backend.log"
nssm set RFCC-Backend AppStderr "C:\rfcc\logs\backend-err.log"
nssm set RFCC-Backend AppRotateFiles 1
nssm set RFCC-Backend AppRotateBytes 5242880
nssm set RFCC-Backend Start SERVICE_AUTO_START

# 2. Serviço do Proxy (Caddy)
$caddyPath = (Get-Command caddy).Source
nssm install RFCC-Proxy "$caddyPath" "run --config C:\rfcc\Caddyfile"
nssm set RFCC-Proxy DisplayName "RFCC - Proxy Reverso (Caddy)"
nssm set RFCC-Proxy AppDirectory "C:\rfcc"
nssm set RFCC-Proxy AppStdout "C:\rfcc\logs\caddy.log"
nssm set RFCC-Proxy AppStderr "C:\rfcc\logs\caddy-err.log"
nssm set RFCC-Proxy AppRotateFiles 1
nssm set RFCC-Proxy AppRotateBytes 5242880
nssm set RFCC-Proxy Start SERVICE_AUTO_START

# Iniciar e validar
Start-Service RFCC-Backend, RFCC-Proxy
Get-Service RFCC-*
```


```
cd C:\rfcc\backend
.\venv\Scripts\python.exe -m pip install --upgrade pip
.\venv\Scripts\python.exe -m pip install -r requirements.txt waitress
.\venv\Scripts\python.exe -m waitress --host=127.0.0.1 --port=5000 --threads=4 run:app

```

# Para tentar parar/remover caso precise recriar

```
Stop-Service RFCC-Backend, RFCC-Proxy -Force -ErrorAction SilentlyContinue
nssm remove RFCC-Backend confirm
nssm remove RFCC-Proxy confirm
```

Ambos devem aparecer com status **`Running`**.

---

## 7. Habilitar HTTPS na Rede Local (Caddy `tls internal`)

### 7.1. Atualizar o `Caddyfile` e o `.env`

Garanta que o servidor possui **IP fixo** na rede local (ex: `192.168.X.X`). Atualize o `C:\rfcc\Caddyfile` substituindo `192.168.X.X` pelo IP real do servidor:

```powershell
@'
localhost, 192.168.X.X {
    tls internal

    handle /api/* {
        reverse_proxy 127.0.0.1:5000
    }

    handle {
        root * C:\rfcc\frontend\dist
        try_files {path} /index.html
        file_server
    }
}
'@ | Set-Content -Path C:\rfcc\Caddyfile -Encoding UTF8
```

No arquivo `C:\rfcc\backend\.env`, altere a linha do cookie para:

```ini
JWT_COOKIE_SECURE=true
```

### 7.2. Liberar Firewall (portas 80 e 443) e reiniciar os serviços

No **PowerShell como Administrador**:

```powershell
New-NetFirewallRule -DisplayName "RFCC Web (HTTP LAN)"  -Direction Inbound -Protocol TCP -LocalPort 80  -Profile Private -Action Allow
New-NetFirewallRule -DisplayName "RFCC Web (HTTPS LAN)" -Direction Inbound -Protocol TCP -LocalPort 443 -Profile Private -Action Allow

Restart-Service RFCC-Backend, RFCC-Proxy
```

### 7.3. Instalar o Certificado Raiz do Caddy (eliminar aviso de segurança)

No servidor (**PowerShell como Administrador**), instale o certificado localmente e gere uma cópia em `C:\rfcc\rfcc-root.crt` para distribuir às estações da clínica:

```powershell
$cert = "C:\Windows\System32\config\systemprofile\AppData\Roaming\Caddy\pki\authorities\local\root.crt"

# Instala neste servidor
Import-Certificate -FilePath $cert -CertStoreLocation Cert:\LocalMachine\Root

# Copia para levar aos outros PCs (pen drive ou rede)
Copy-Item $cert -Destination "C:\rfcc\rfcc-root.crt" -Force
```

**Em cada computador cliente da RFCC** (PowerShell como Administrador, apontando para o pen drive ou rede):

```powershell
Import-Certificate -FilePath "E:\rfcc-root.crt" -CertStoreLocation Cert:\LocalMachine\Root
```

*(Para o **Mozilla Firefox**, acesse `about:config`, pesquise `security.enterprise_roots.enabled`, mude para `true` e reinicie o navegador.)*

---

## 8. Backup Automático e Teste de Validação

### 8.1. Criar o script `C:\rfcc\backup_rfcc.ps1`

O script usa a API nativa `.backup()` do SQLite (cópia consistente a quente, sem corromper o banco em uso), inclui `.env` e `Caddyfile`, compacta em `.zip` e mantém os últimos **30 dias**:

```powershell
New-Item -ItemType Directory -Force -Path C:\rfcc\backups | Out-Null

@'
$ErrorActionPreference = "Stop"

$timestamp    = Get-Date -Format "yyyy-MM-dd_HH-mm"
$backupRoot   = "C:\rfcc\backups"
$tempDir      = Join-Path $backupRoot "tmp_$timestamp"
$zipPath      = Join-Path $backupRoot "rfcc_backup_$timestamp.zip"
$pythonExe    = "C:\rfcc\backend\venv\Scripts\python.exe"
$dbOrigem     = "C:\rfcc\backend\instance\liga.db"
$dbDestino    = Join-Path $tempDir "liga.db"
$retencaoDias = 30

New-Item -ItemType Directory -Force -Path $tempDir | Out-Null

# 1. Backup consistente (a quente) do SQLite
$pyCode = @"
import sqlite3, sys
src = sqlite3.connect(sys.argv[1])
dst = sqlite3.connect(sys.argv[2])
with dst:
    src.backup(dst)
dst.close()
src.close()
"@
& $pythonExe -c $pyCode $dbOrigem $dbDestino

# 2. Copiar arquivos críticos de configuração
Copy-Item "C:\rfcc\backend\.env" -Destination $tempDir -Force
Copy-Item "C:\rfcc\Caddyfile"    -Destination $tempDir -Force

# 3. Compactar e limpar pasta temporária
Compress-Archive -Path "$tempDir\*" -DestinationPath $zipPath -CompressionLevel Optimal
Remove-Item -Path $tempDir -Recurse -Force

# 4. Remover backups mais antigos que 30 dias
Get-ChildItem -Path $backupRoot -Filter "rfcc_backup_*.zip" |
    Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$retencaoDias) } |
    Remove-Item -Force
'@ | Set-Content -Path C:\rfcc\backup_rfcc.ps1 -Encoding UTF8
```

### 8.2. Agendar execução diária automática (23:00)

```powershell
$action    = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -File C:\rfcc\backup_rfcc.ps1"
$trigger   = New-ScheduledTaskTrigger -Daily -At 23:00
$principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
$settings  = New-ScheduledTaskSettingsSet -StartWhenAvailable

Register-ScheduledTask -TaskName "RFCC-Backup-Diario" -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force
```

> **Recomendação:** Sincronize a pasta `C:\rfcc\backups` com OneDrive, Google Drive ou HD externo para proteção contra falha física do disco.

### 8.3. Teste de Validação do Backup

Execute o bloco abaixo para gerar um backup agora, extrair o `.zip` mais recente em uma pasta de teste, verificar a presença dos 3 arquivos críticos e rodar o `PRAGMA integrity_check` no `liga.db` restaurado:

```powershell
# 1. Executa o backup manualmente
powershell -ExecutionPolicy Bypass -File C:\rfcc\backup_rfcc.ps1

# 2. Localiza o .zip mais recente e extrai em pasta temporária de validação
$ultimoZip = Get-ChildItem "C:\rfcc\backups\rfcc_backup_*.zip" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
$testeDir  = "C:\rfcc\backups\validacao_teste"
Remove-Item -Path $testeDir -Recurse -Force -ErrorAction SilentlyContinue
Expand-Archive -Path $ultimoZip.FullName -DestinationPath $testeDir -Force

# 3. Verifica se os 3 arquivos críticos estão presentes
Write-Host "`nArquivos no backup ($($ultimoZip.Name)):" -ForegroundColor Cyan
Get-ChildItem $testeDir -Force | Select-Object Name, Length

# 4. Valida a integridade do SQLite restaurado e lista a contagem de registros
$pyCheck = @"
import sqlite3, sys
conn = sqlite3.connect(sys.argv[1])
cur = conn.cursor()
integridade = cur.execute('PRAGMA integrity_check;').fetchone()[0]
tabelas = cur.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';").fetchall()
print('Integridade SQLite:', integridade)
print('Total de tabelas:', len(tabelas))
for (t,) in sorted(tabelas):
    qtd = cur.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0]
    print(f'  - {t}: {qtd} registros')
conn.close()
"@
& "C:\rfcc\backend\venv\Scripts\python.exe" -c $pyCheck "$testeDir\liga.db"

# 5. Limpa a pasta temporária de teste
Remove-Item -Path $testeDir -Recurse -Force
```

**Resultado esperado:** `Integridade SQLite: ok`, presença de `.env`, `Caddyfile` e `liga.db`, e listagem das tabelas com os registros populados.

---

## 9. Como atualizar no futuro

Sempre que houver uma nova versão no GitHub, abra o **PowerShell como Administrador** e execute:

```powershell
# 1. Fazer backup antes de atualizar
powershell -ExecutionPolicy Bypass -File C:\rfcc\backup_rfcc.ps1

# 2. Parar os serviços
Stop-Service RFCC-Backend, RFCC-Proxy

# 3. Baixar as atualizações
cd C:\rfcc
git pull

# 4. Atualizar backend e banco (usando python.exe -m para evitar bloqueio do Windows)
cd C:\rfcc\backend
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe -m flask --app run db upgrade

# 5. Atualizar frontend
cd C:\rfcc\frontend
npm install
$env:VITE_API_URL="/api"
npm run build

# 6. Subir os serviços novamente
Start-Service RFCC-Backend, RFCC-Proxy
Get-Service RFCC-*
```