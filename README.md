## 🚀 Guia Rápido de Instalação e Configuração

### 1. Configuração do Back-end (Flask)

1. **Acesse a pasta do back-end:**
```bash
cd liga/backend

```


2. **Crie e ative o ambiente virtual (venv):**
```bash
python3 -m venv venv
source venv/bin/activate  # No Windows: venv\Scripts\activate

```


3. **Instale as dependências:**
```bash
pip install -r requirements.txt

```


4. **Defina a variável do aplicativo e execute o servidor:**
* **Linux/macOS:**
```bash
export FLASK_APP=run.py
flask run --port=5000

```


* **Windows (PowerShell):**
```powershell
$env:FLASK_APP="run.py"
flask run --port=5000

```





---

### 2. Configuração do Front-end (React / Vite)

1. **Acesse a pasta do front-end:**
```bash
cd liga/frontend

```


2. **Instale as dependências:**
```bash
npm install

```


3. **Configure o arquivo `.env`:**
Crie um arquivo chamado **`.env`** na raiz da pasta do seu front-end (`liga/frontend`) e adicione a seguinte linha:
```env
VITE_API_URL=http://localhost:5000/api

```


> ⚠️ **Importante:** O prefixo `/api` no final é obrigatório para que as requisições apontem corretamente para os endpoints do Flask.
> 
> 


4. **Inicie o servidor de desenvolvimento:**
```bash
npm run dev

```



---

### 🧪 Teste de Verificação de Comunicação

Para garantir que tudo está conectado:

1. Com os dois terminais rodando (back-end na porta `5000` e front-end na porta do Vite), abra o navegador.
2. Acesse a tela de login e tente entrar com as suas credenciais.
3. Se o login for efetuado com sucesso, a ponte entre o front-end e a rota `/api/auth/login` do back-end foi estabelecida com êxito!