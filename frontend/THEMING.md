# 🎨 Manual de Temas Visuais & Colaboração (Theming Architecture Guide)

Este projeto foi reestruturado para suportar **múltiplos temas visuais dinâmicos** de forma elegante, performática e extremamente extensível. Toda a arquitetura foi desenhada utilizando as funcionalidades modernas do **Tailwind CSS v4** combinadas ao gerenciamento de estado nativo do **React (Context API)**, facilitando a colaboração futura de novos desenvolvedores.

---

## 🏛️ Estrutura da Arquitetura de Temas

A arquitetura de temas baseia-se em três pilares fundamentais:

1. **`src/context/ThemeContext.tsx`**: O cérebro do sistema. Centraliza as configurações de cada tema pré-definido, gerencia as preferências armazenadas localmente no navegador (`localStorage`) e injeta Propriedades Customizadas de CSS (`CSS Custom Variables`) no elemento `:root`.
2. **`src/index.css`**: Define as pontes entre o Tailwind CSS v4 e as variáveis de CSS injetadas.
3. **`src/components/Header.tsx`**: Contém o seletor visual interativo para que o usuário (seja voluntária ou paciente) possa alternar de tema instantaneamente em qualquer dispositivo.

---

## 🚀 Como Funciona a Pontagem de Cores (Tailwind CSS v4)

Em vez de codificar cores estáticas (como `bg-[#1D2E60]` ou `text-pink-600`) diretamente nos componentes, o sistema utiliza **Tokens Semânticos de Marca**. 

No arquivo `src/index.css`, registramos as variáveis do tema com o prefixo `brand-`:

```css
@theme {
  --color-brand-primary: var(--brand-primary);
  --color-brand-primary-hover: var(--brand-primary-hover);
  --color-brand-primary-light: var(--brand-primary-light);
  --color-brand-accent: var(--brand-accent);
  --color-brand-accent-hover: var(--brand-accent-hover);
  --color-brand-accent-light: var(--brand-accent-light);
  --color-brand-accent-border: var(--brand-accent-border);
  --color-brand-bg-page: var(--brand-bg-page);
  --color-brand-bg-card: var(--brand-bg-card);
  --color-brand-text-accent: var(--brand-text-accent);
  --color-brand-text-primary: var(--brand-text-primary);
  --color-brand-text-secondary: var(--brand-text-secondary);
  --color-brand-border: var(--brand-border);
}
```

Agora, qualquer desenvolvedor pode usar classes utilitárias amigáveis que mudarão de tom automaticamente quando o tema for alternado:

* **Fundo de Página**: Use `bg-brand-bg-page` em vez de `bg-[#FDF8F9]`
* **Botão Principal**: Use `bg-brand-primary hover:bg-brand-primary-hover` em vez de `bg-[#1D2E60] hover:bg-[#15224a]`
* **Destaques e Tags**: Use `bg-brand-accent text-white` ou `text-brand-text-accent`
* **Textos Principais/Títulos**: Use `text-brand-text-primary` para alternar entre preto/branco adaptável.
* **Textos Secundários**: Use `text-brand-text-secondary` para tons cinzas ou contrastantes adaptáveis.
* **Bordas**: Use `border-brand-border` para divisórias finas.

---

## 🛠️ Como Adicionar um Novo Tema (Guia de Colaboração)

Para adicionar um novo tema facilmente e sem quebrar nenhuma interface existente, siga estes passos simples:

### 1. Declare o Tema em `src/context/ThemeContext.tsx`
Abra o arquivo `src/context/ThemeContext.tsx` e adicione uma nova entrada na lista `THEME_PRESETS`. Exemplo:

```typescript
{
  id: 'outubro-rosa',
  name: 'Outubro Rosa Vibrante',
  profile: 'light', // pode ser 'light', 'dark' ou 'high-contrast'
  description: 'Tema comemorativo especial para campanhas de preventivo com tons intensificados.',
  emoji: '🎗️',
  variables: {
    '--brand-primary': '#4A0E17',         // Cor principal (ex: marrom/vinho escuro)
    '--brand-primary-hover': '#2D050B',   // Hover da cor principal
    '--brand-primary-light': 'rgba(74, 14, 23, 0.05)',
    '--brand-accent': '#EC4899',          // Cor de destaque (rosa vibrante)
    '--brand-accent-hover': '#DB2777',
    '--brand-accent-light': '#FDF2F8',    // Fundo leve das caixas/notificações
    '--brand-accent-border': '#FBCFE8',   // Borda das caixas de destaque
    '--brand-bg-page': '#FFF1F2',         // Cor de fundo do sistema inteiro
    '--brand-bg-card': '#ffffff',         // Fundo dos cartões/cards brancos
    '--brand-text-accent': '#BE185D',     // Tom escuro do rosa para leitura legível
    '--brand-text-primary': '#370617',    // Texto principal de alto contraste
    '--brand-text-secondary': '#641220',  // Subtítulos
    '--brand-border': '#ffccd5',          // Bordas suaves
  }
}
```

---

## 🧭 Boas Práticas de Engenharia Visual

1. **Acessibilidade**: Sempre teste novos esquemas de cores no tema **Alto Contraste**. Nossas voluntárias ou profissionais de saúde podem possuir limitações visuais temporárias ou permanentes. Certifique-se de que o contraste atenda aos critérios da WCAG AA/AAA.
2. **Modularidade**: Evite reinjetar estilos inline ou criar arquivos `.css` adicionais. O Tailwind utilitário é o padrão obrigatório do projeto.
3. **Consistência de Logos**: Componentes críticos como o `Logo` utilizam as variáveis dinâmicas ou respondem às classes de bordas para se harmonizarem com a estética da clínica ou do tema ativo.
