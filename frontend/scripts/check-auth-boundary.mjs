// scripts/check-auth-boundary.mjs
//
// Valida que a sessão não é persistida em Web Storage e que a política de
// autenticação está centralizada no httpClient.ts.

import { readFile } from 'node:fs/promises';

const api = await readFile(new URL('../src/services/api.ts', import.meta.url), 'utf8');
const httpClient = await readFile(new URL('../src/services/httpClient.ts', import.meta.url), 'utf8');
const context = await readFile(new URL('../src/context/AuthContext.tsx', import.meta.url), 'utf8');
const source = `${api}\n${httpClient}\n${context}`;

const forbidden = [
  'sessionStorage.setItem',
  'sessionStorage.getItem',
  'localStorage.setItem',
  'localStorage.getItem',
  "localStorage.setItem('@LigaAuth:token'",
  "localStorage.setItem('@LigaAuth:user'",
  'Authorization: Bearer',
  'access_token?:',
  'token?: string; user?: RFCCUser',
];

const violations = forbidden.filter((pattern) => source.includes(pattern));
if (violations.length > 0) {
  console.error('Legacy authentication references found:');
  for (const violation of violations) console.error(`- ${violation}`);
  process.exit(1);
}

const required = [
  { file: '../src/services/httpClient.ts', pattern: "credentials: 'include'" },
  { file: '../src/services/httpClient.ts', pattern: 'X-CSRF-TOKEN' },
  { file: '../src/services/api.ts', pattern: '/auth/me' },
  { file: '../src/services/api.ts', pattern: '/auth/logout' },
  { file: '../src/context/AuthContext.tsx', pattern: 'clearBrowserSession' },
];

for (const item of required) {
  const content = await readFile(new URL(item.file, import.meta.url), 'utf8');
  if (!content.includes(item.pattern)) {
    console.error(`Missing cookie-auth requirement in ${item.file}: ${item.pattern}`);
    process.exit(1);
  }
}

console.log('auth-boundary: PASS');
