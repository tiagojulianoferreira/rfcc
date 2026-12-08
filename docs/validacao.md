# Roteiro de Validação do MFA — Foco no Usuário Final

## 1. Sobre este documento

Este roteiro descreve como validar manualmente o módulo de autenticação em duas etapas (MFA) do sistema RFCC, do ponto de vista de quem usa o sistema no dia a dia. Não pressupõe conhecimento técnico de programação, mas exige acesso a uma conta de teste e ao terminal do servidor onde o backend está rodando.

Cada passo tem:

- **Objetivo**: o que se quer verificar.
- **Ação**: o que fazer.
- **Resultado esperado**: o que deve acontecer.
- **Se falhar**: o que anotar para a equipe técnica.

Ao final, há uma seção de limpeza e uma de pendências futuras.

## 2. Pré-requisitos

Antes de começar, é preciso ter:

- Backend rodando em `http://localhost:5000`.
- Frontend rodando em `http://localhost:3000` ou `http://localhost:5173`.
- Uma conta de teste com MFA desabilitado.
- Um segundo dispositivo ou app autenticador (Google Authenticator, Authy, 1Password) para o teste de TOTP.
- Acesso ao terminal do backend para ler o código enviado por e-mail (em modo de desenvolvimento, o código aparece no log do servidor, não em uma caixa de e-mail real).
- Uma senha atual conhecida da conta de teste.

## 3. Roteiro

### 3.1 Login sem MFA

**Objetivo**: confirmar que a conta de teste ainda consegue entrar sem segundo fator.

**Ação**:

1. Abrir o sistema no navegador.
2. Informar o e-mail e a senha da conta de teste.
3. Clicar em "Entrar".

**Resultado esperado**:

- O sistema entra direto no painel principal.
- Nenhuma tela de verificação aparece.
- O nome do usuário aparece no canto superior direito.

**Se falhar**: anotar a mensagem de erro mostrada e o horário. Reportar à equipe técnica.

---

### 3.2 Habilitar MFA por e-mail

**Objetivo**: confirmar que o usuário consegue ativar o segundo fator por e-mail e guardar os códigos de recuperação.

**Ação**:

1. Clicar em "Minha Conta" na barra lateral.
2. Escolher a aba "Segurança".
3. Clicar em "Habilitar MFA".
4. Escolher "E-mail".
5. Aguardar a mensagem de que o código foi enviado.
6. No terminal do backend, localizar a linha que começa com `[MFA][DEV] Codigo para ...`. Anotar o código de 6 dígitos.
7. Voltar ao navegador e digitar o código no campo de verificação.
8. Clicar em "Confirmar".

**Resultado esperado**:

- Após o passo 4, o sistema mostra "Enviando código de verificação...".
- Após o passo 6, o código aparece no terminal.
- Após o passo 8, o sistema exibe uma lista de 10 códigos de recuperação.
- Cada código tem o formato `XXXX-XXXX-XXXX`.
- Há aviso explícito de que os códigos são exibidos uma única vez.

**Ação (continuação)**:

9. Clicar em "Copiar todos" e colar em um arquivo de texto local.
10. Clicar em "Baixar como .txt" e abrir o arquivo.
11. Marcar a caixa "Confirmo que guardei os códigos em local seguro".
12. Clicar em "Concluir".

**Resultado esperado**:

- O arquivo baixado contém os mesmos 10 códigos.
- Após o passo 12, o painel volta à tela de segurança, agora mostrando "Habilitado via e-mail".
- A linha "Códigos de recuperação restantes" mostra `10`.

**Se falhar**: anotar em qual passo parou e a mensagem exibida. Se o código não aparecer no terminal, confirmar que o backend está rodando em modo de desenvolvimento.

---

### 3.3 Login com MFA por e-mail

**Objetivo**: confirmar que a conta agora exige o segundo fator no login.

**Ação**:

1. Clicar no menu do perfil e escolher "Sair da conta".
2. Na tela de login, informar novamente o e-mail e a senha.
3. Clicar em "Entrar".

**Resultado esperado**:

- O sistema não entra direto. Em vez disso, exibe a tela de verificação em duas etapas.
- A tela indica que o código foi enviado para o e-mail.

**Ação (continuação)**:

4. No terminal do backend, localizar o novo código.
5. Digitar o código no navegador.
6. Clicar em "Verificar código".

**Resultado esperado**:

- O sistema entra no painel principal.
- Nenhuma outra tela de verificação aparece.

**Se falhar**: anotar a mensagem exibida. Se o sistema reclamar de código inválido, conferir se o código digitado é o mais recente (o anterior pode ter expirado).

---

### 3.4 Regenerar códigos de recuperação

**Objetivo**: confirmar que o usuário consegue gerar um novo conjunto de códigos e que os antigos deixam de funcionar.

**Ação**:

1. Ir em "Minha Conta" > aba "Segurança".
2. Clicar em "Regenerar códigos".
3. Informar a senha atual.
4. Clicar em "Gerar novos códigos".

**Resultado esperado**:

- O sistema exibe um novo conjunto de 10 códigos, diferentes dos anteriores.
- Após copiar, baixar, marcar a confirmação e clicar em "Concluir", o painel volta mostrando "Códigos de recuperação restantes: 10".

**Ação (validação dos antigos)**:

5. Sair da conta.
6. Na tela de login, informar e-mail e senha.
7. Na tela de verificação, clicar em "Usar código de recuperação".
8. Digitar um dos códigos antigos (guardados antes da regeneração).
9. Clicar em "Verificar código".

**Resultado esperado**:

- O sistema rejeita o código antigo com mensagem de código inválido.

**Ação (validação dos novos)**:

10. Digitar um dos códigos novos.
11. Clicar em "Verificar código".

**Resultado esperado**:

- O sistema entra no painel principal.

**Se falhar**: anotar qual código foi aceito ou rejeitado e em qual passo.

---

### 3.5 Habilitar MFA por aplicativo autenticador (TOTP)

**Objetivo**: confirmar que o usuário consegue usar um app autenticador como segundo fator.

Pré-requisito: uma conta de teste com MFA desabilitado (pode ser a mesma do teste anterior, após desabilitar o MFA na seção 3.6, ou uma segunda conta).

**Ação**:

1. Ir em "Minha Conta" > aba "Segurança".
2. Clicar em "Habilitar MFA".
3. Escolher "Aplicativo autenticador".
4. Aguardar o carregamento do QR Code.

**Resultado esperado**:

- O sistema exibe um QR Code em uma caixa branca.
- Abaixo do QR Code, há um segredo em texto (por exemplo, `JBSWY3DPEHPK3PXP`).
- Há um botão "Copiar" ao lado do segredo.

**Ação (continuação)**:

5. Clicar em "Copiar" e colar o segredo em um arquivo de texto, como backup.
6. Abrir o app autenticador no celular.
7. Escanear o QR Code (ou adicionar manualmente com o segredo copiado).
8. O app passa a mostrar códigos de 6 dígitos que mudam a cada 30 segundos.
9. Digitar o código atual no navegador.
10. Clicar em "Confirmar".

**Resultado esperado**:

- O sistema exibe 10 códigos de recuperação.
- Após guardar e concluir, o painel mostra "Habilitado via aplicativo autenticador".

**Se falhar**: anotar se o QR Code não carregou, se o código foi rejeitado, ou se o painel não atualizou.

---

### 3.6 Login com aplicativo autenticador

**Objetivo**: confirmar que o login com TOTP funciona.

**Ação**:

1. Sair da conta.
2. Fazer login com e-mail e senha.
3. Na tela de verificação, abrir o app autenticador.
4. Digitar o código atual.
5. Clicar em "Verificar código".

**Resultado esperado**:

- O sistema entra no painel principal.

**Se falhar**: verificar se o relógio do celular está sincronizado com a internet. O TOTP depende de horário correto.

---

### 3.7 Desabilitar MFA

**Objetivo**: confirmar que o usuário consegue desativar o segundo fator.

**Ação**:

1. Ir em "Minha Conta" > aba "Segurança".
2. Clicar em "Desabilitar MFA".
3. Informar a senha atual.
4. Informar um código válido (do app autenticador, do e-mail, ou um código de recuperação).
5. Clicar em "Desabilitar MFA".

**Resultado esperado**:

- O painel volta a exibir "Desabilitado" e o botão "Habilitar MFA".
- A linha de códigos de recuperação desaparece.

**Ação (validação)**:

6. Sair da conta.
7. Fazer login com e-mail e senha.
8. Confirmar que o sistema entra direto, sem pedir segundo fator.

**Se falhar**: anotar a mensagem exibida.

---

### 3.8 Alterar nome

**Objetivo**: confirmar que o usuário consegue editar o próprio nome.

**Ação**:

1. Ir em "Minha Conta" > aba "Perfil".
2. Alterar o nome no campo.
3. Clicar em "Salvar alterações".

**Resultado esperado**:

- Mensagem de sucesso.
- O nome no canto superior direito é atualizado.

**Se falhar**: anotar a mensagem.

---

### 3.9 Alterar senha

**Objetivo**: confirmar que o usuário consegue trocar a própria senha.

**Ação**:

1. Ir em "Minha Conta" > aba "Conta".
2. No formulário de senha, informar:
   - senha atual,
   - nova senha (mínimo 8 caracteres),
   - confirmação da nova senha.
3. Clicar em "Alterar senha".

**Resultado esperado**:

- Mensagem de sucesso.
- Os campos são limpos.

**Ação (validação)**:

4. Sair da conta.
5. Fazer login com a nova senha.

**Resultado esperado**:

- O login funciona com a nova senha.
- A senha antiga não funciona.

**Se falhar**: anotar em qual passo parou.

---

### 3.10 Alterar e-mail

**Objetivo**: confirmar que o usuário consegue trocar o e-mail da conta com dupla confirmação.

**Ação**:

1. Ir em "Minha Conta" > aba "Conta".
2. No formulário de e-mail, informar:
   - novo e-mail,
   - senha atual.
3. Clicar em "Solicitar troca".

**Resultado esperado**:

- O sistema informa que os códigos foram enviados.
- No terminal do backend, aparecem duas linhas:
  - `[MFA][DEV] Codigo para <e-mail_atual>: <codigo_atual>`
  - `[MFA][DEV] Codigo para <e-mail_novo>: <codigo_novo>`

**Ação (continuação)**:

4. Anotar os dois códigos.
5. No navegador, digitar o código do e-mail atual e o código do novo e-mail.
6. Clicar em "Confirmar troca".

**Resultado esperado**:

- Mensagem de sucesso.
- O e-mail no cabeçalho é atualizado.

**Ação (validação)**:

7. Sair da conta.
8. Fazer login com o novo e-mail e a senha atual.

**Resultado esperado**:

- O login funciona com o novo e-mail.
- O login com o e-mail antigo não funciona.

**Se falhar**: anotar em qual passo parou e as mensagens exibidas.

---

## 4. Limpeza após a validação

Após o roteiro, restaurar o estado da conta de teste:

1. Se o MFA ficou habilitado, desabilitar novamente (seção 3.7).
2. Se o e-mail foi trocado, avaliar se vale reverter para o original. Em ambiente de teste, não é necessário.
3. Se a senha foi trocada, garantir que a equipe saiba a senha atual para os próximos testes.
4. Apagar os arquivos `.txt` com códigos de recuperação gerados durante o teste.

## 5. O que reportar à equipe técnica

Para cada falha encontrada, anotar:

- **Passo do roteiro**: número e nome (por exemplo, "3.5 Habilitar TOTP").
- **Ação exata realizada**.
- **Resultado observado**: mensagem de erro, tela em branco, botão que não responde, etc.
- **Resultado esperado**: o que o roteiro dizia.
- **Horário aproximado**.
- **Captura de tela ou vídeo**, se possível.
- **Log do terminal do backend** no momento da falha, se estiver acessível.

## 6. Observações sobre limitações

- **Envio de e-mail em modo de desenvolvimento**: sem SMTP configurado, o código aparece no terminal do servidor, não em uma caixa de e-mail. Isso é esperado e deve ser comunicado a quem for testar.
- **Limite de tentativas**: se o teste repetir a mesma ação mais de 5 vezes em um minuto (por exemplo, pedir código várias vezes), o sistema pode bloquear temporariamente com a mensagem de "Muitas tentativas". Aguardar um minuto e tentar de novo.
- **Códigos de recuperação**: só aparecem uma vez. Se o testador fechar a tela sem guardar, será preciso regenerar em "Minha Conta" > "Segurança".
- **TOTP e relógio do celular**: se o celular estiver com horário adiantado ou atrasado, o código pode ser rejeitado. Manter o relógio sincronizado com a internet.
- **Vínculo com Google**: não faz parte desta fase. Não deve aparecer no painel de segurança.

## 7. O que este roteiro cobre

| Área | Coberta |
|---|---|
| Login sem MFA | Sim |
| Habilitar MFA por e-mail | Sim |
| Login com MFA por e-mail | Sim |
| Regenerar códigos de recuperação | Sim |
| Validação de códigos antigos e novos | Sim |
| Habilitar MFA por TOTP | Sim |
| Login com TOTP | Sim |
| Desabilitar MFA | Sim |
| Alterar nome | Sim |
| Alterar senha | Sim |
| Alterar e-mail | Sim |
| Vínculo Google | Fora do escopo desta fase |

## 8. Conclusão

Ao final deste roteiro, o sistema de MFA é considerado validado se todos os passos passarem sem falhas críticas. Falhas pequenas de usabilidade (texto pouco claro, layout quebrado em alguma resolução) podem ser anotadas e tratadas como melhorias incrementais, sem bloquear a entrega.

Se qualquer passo crítico falhar (login, habilitar MFA, desabilitar MFA, trocar senha), a equipe técnica deve ser acionada antes de considerar a fase concluída.