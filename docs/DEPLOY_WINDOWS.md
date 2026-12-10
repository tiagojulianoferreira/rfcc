Aqui está o roteiro prático para preparar o host **Windows 11** do zero. Abra o **PowerShell como Administrador** e execute as etapas na ordem abaixo.

---

## 1. Instalar Pré-requisitos (via `winget`)

Instale Python 3.12, Node.js 20 LTS, Git, Caddy e NSSM:

```powershell
winget install -e --id Python.Python.3.12
winget install -e --id OpenJS.NodeJS.LTS
winget install -e --id Git.Git
winget install -e --id CaddyServer.Caddy
winget install -e --id NSSM.NSSM

```

Após concluir, **feche e abra novamente o PowerShell (como Administrador)** para atualizar o `PATH`, e valide:

```powershell
python --version
node --version
git --version
caddy version
nssm version

```

---

## 2. Criar a Estrutura de Pastas

```powershell
$pastas = @(
    "C:\rfcc\app\backend",
    "C:\rfcc\app\frontend\dist",
    "C:\rfcc\data\backups",
    "C:\rfcc\config",
    "C:\rfcc\logs",
    "C:\rfcc\runner"
)
$pastas | ForEach-Object { New-Item -ItemType Directory -Force -Path $_ | Out-Null }

```

---

## 3. Criar os Arquivos de Configuração (`C:\rfcc\config\`)

### 3.1. Gerar chaves e criar o `.env`

Rode este comando para gerar duas chaves seguras de 64 caracteres hexadecimais:

```powershell
python -c "import secrets; print('SECRET_KEY=' + secrets.token_hex(32)); print('JWT_SECRET_KEY=' + secrets.token_hex(32))"

```

Crie `C:\rfcc\config\.env` (substituindo pelas chaves geradas acima):

```ini
SECRET_KEY=<cole_a_primeira_chave_aqui>
JWT_SECRET_KEY=<cole_a_segunda_chave_aqui>
DATABASE_URL=sqlite:///C:/rfcc/data/liga.db
JWT_COOKIE_SECURE=false
JWT_COOKIE_SAMESITE=Lax

```

### 3.2. Criar o `Caddyfile`

Salve em `C:\rfcc\config\Caddyfile`:

```caddyfile
:80 {
    handle /api/* {
        reverse_proxy 127.0.0.1:5000
    }

    handle {
        root * C:\rfcc\app\frontend\dist
        try_files {path} /index.html
        file_server
    }
}

```

---

## 4. Liberar a Porta 80 no Firewall (Apenas Rede Privada)

```powershell
New-NetFirewallRule -DisplayName "RFCC Web (HTTP LAN)" `
    -Direction Inbound `
    -Protocol TCP `
    -LocalPort 80 `
    -Profile Private `
    -Action Allow

```

*(A porta `5000` do Waitress não deve ser liberada — ela responde apenas em `127.0.0.1`.)*

---

## 5. Configurar o GitHub Actions Self-Hosted Runner

1. No repositório do GitHub, acesse **Settings → Actions → Runners → New self-hosted runner**.
2. Selecione **Windows** e **x64**.
3. No PowerShell, entre em `C:\rfcc\runner` e execute os comandos de download e extração exibidos pelo GitHub.
4. Ao rodar `.\config.cmd`:
* **Labels adicionais:** informe `rfcc-local` (exatamente como está no `deploy-windows.yml`).
* **Run runner as service?** responda **`Y`** (para iniciar automaticamente com o Windows).
* **User account:** pressione `Enter` para usar `NT AUTHORITY\NETWORK SERVICE` (ou informe uma conta local dedicada com permissão em `C:\rfcc\` e para reiniciar serviços).



---

## 6. Registrar os Serviços no Windows (NSSM)

Primeiro, descubra o caminho exato do `caddy.exe` instalado pelo `winget`:

```powershell
(Get-Command caddy).Source

```

Em seguida, registre o serviço do **Caddy** (substitua `<CAMINHO_DO_CADDY>` pela saída acima) e o do **Backend**:

```powershell
# Proxy Reverso (Caddy)
nssm install RFCC-Proxy "<CAMINHO_DO_CADDY>" "run --config C:\rfcc\config\Caddyfile"
nssm set RFCC-Proxy AppDirectory "C:\rfcc\config"
nssm set RFCC-Proxy AppStdout "C:\rfcc\logs\caddy.log"
nssm set RFCC-Proxy AppStderr "C:\rfcc\logs\caddy-err.log"
nssm set RFCC-Proxy Start SERVICE_AUTO_START

# Backend Flask (Waitress)
nssm install RFCC-Backend "C:\rfcc\app\backend\venv\Scripts\waitress-serve.exe" "--host=127.0.0.1 --port=5000 --threads=4 run:app"
nssm set RFCC-Backend AppDirectory "C:\rfcc\app\backend"
nssm set RFCC-Backend AppStdout "C:\rfcc\logs\backend.log"
nssm set RFCC-Backend AppStderr "C:\rfcc\logs\backend-err.log"
nssm set RFCC-Backend Start SERVICE_AUTO_START

```

*(O serviço `RFCC-Backend` só será iniciado após o primeiro deploy criar o `venv`.)*

---

## 7. Primeiro Deploy e Provisionamento da Coordenadora

1. No GitHub, vá em **Settings → Environments**, crie `producao-local` e adicione você mesmo em **Required reviewers**.
2. Vá em **Actions → Deploy Local (Windows) → Run workflow**, aprove a execução e aguarde concluir.
3. No PowerShell do Windows 11, inicie o proxy e crie a conta da Coordenadora principal:

```powershell
Start-Service RFCC-Proxy
cd C:\rfcc\app\backend
.\venv\Scripts\python.exe seed_admin.py

```

4. Teste o acesso abrindo `http://localhost` no próprio PC e `http://<IP_DO_PC>` em outra máquina da rede local.

Você já está com o acesso ao PC Windows 11 para começar pela etapa 1, ou prefere validar algum detalhe do runner/permissões antes?