// src/App.tsx

import { useEffect } from 'react';

import { AuthProvider, useSession } from './context/AuthContext';
import { NavigationProvider } from './context/NavigationContext';
import { PatientsProvider } from './context/PatientsContext';
import { PatientDossierProvider } from './context/PatientDossierContext';
import { SpecialtiesProvider } from './context/SpecialtiesContext';

import { AuthenticatedShell } from './shells/AuthenticatedShell';
import { UnauthenticatedShell } from './shells/UnauthenticatedShell';
import { PageLoader } from './components/ui/PageLoader';
import { GlobalLiveRegion } from './components/ui/LiveRegion';

import { clearLegacyBrowserData } from './services/storagePolicy';

function AppRouter() {
  const { currentUser, isRestoring, logout } = useSession();

  useEffect(() => {
    clearLegacyBrowserData();
  }, []);

  if (isRestoring) {
    return <PageLoader message="Verificando sessão..." />;
  }

  if (!currentUser) {
    return <UnauthenticatedShell />;
  }

  return <AuthenticatedShell currentUser={currentUser} onLogout={logout} />;
}

export default function App() {
  return (
    <AuthProvider>
      <NavigationProvider>
        <PatientsProvider>
          <SpecialtiesProvider>
            <PatientDossierProvider>
              <GlobalLiveRegion>
                <AppRouter />
              </GlobalLiveRegion>
            </PatientDossierProvider>
          </SpecialtiesProvider>
        </PatientsProvider>
      </NavigationProvider>
    </AuthProvider>
  );
}