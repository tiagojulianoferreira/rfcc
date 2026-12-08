// scripts/check-storage-boundary.mjs
//
// Verifica que dados operacionais e clínicos não são persistidos no navegador.
// Também exige que os isolamentos de sessão estejam presentes nos arquivos
// que gerenciam estado em memória.
//
// Referências:
// - src/services/storagePolicy.ts define as chaves proibidas
// - src/hooks/useAppointments.ts mantém sessionEpoch e clearState
// - src/context/PatientsContext.tsx mantém clearPatients
// - src/context/PatientDossierContext.tsx mantém closeDossier

import { readFile } from 'node:fs/promises';

const files = [
  '../src/App.tsx',
  '../src/context/PatientsContext.tsx',
  '../src/context/SpecialtiesContext.tsx',
  '../src/hooks/useAppointments.ts',
  '../src/services/api.ts',
];

const contents = await Promise.all(
  files.map((file) => readFile(new URL(file, import.meta.url), 'utf8')),
);
const source = contents.join('\n');

const forbidden = [
  'getLocalStorageData',
  'saveLocalStorageData',
  "localStorage.setItem('rfcc_appointments'",
  "localStorage.setItem('rfcc_registrations'",
  "localStorage.setItem('rfcc_actions'",
  "localStorage.setItem('rfcc_donations'",
  "localStorage.setItem('rfcc_completed_count'",
  "sessionStorage.setItem('rfcc_",
];

const violations = forbidden.filter((pattern) => source.includes(pattern));
if (violations.length > 0) {
  console.error('Business data persistence references found:');
  for (const violation of violations) console.error(`- ${violation}`);
  process.exit(1);
}

const required = [
  { file: '../src/services/storagePolicy.ts', pattern: 'FORBIDDEN_STORAGE_KEYS' },
  { file: '../src/services/storagePolicy.ts', pattern: 'clearLegacyBrowserData' },
  { file: '../src/hooks/useAppointments.ts', pattern: 'sessionEpoch' },
  { file: '../src/hooks/useAppointments.ts', pattern: 'clearState' },
  { file: '../src/context/PatientsContext.tsx', pattern: 'clearPatients' },
  { file: '../src/context/PatientDossierContext.tsx', pattern: 'closeDossier' },
];

for (const item of required) {
  const content = await readFile(new URL(item.file, import.meta.url), 'utf8');
  if (!content.includes(item.pattern)) {
    console.error(`Missing session-isolation requirement in ${item.file}: ${item.pattern}`);
    process.exit(1);
  }
}

const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8');
if (!app.includes('clearLegacyBrowserData')) {
  console.error('Missing legacy browser data cleanup on application startup.');
  process.exit(1);
}

console.log('storage-boundary: PASS');