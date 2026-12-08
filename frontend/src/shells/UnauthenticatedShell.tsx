// src/shells/UnauthenticatedShell.tsx

import React, { useState } from 'react';
import { LoginSystem } from '../components/LoginSystem';
import { MfaVerificationScreen } from '../components/MfaVerificationScreen';
import { Apresentacao } from '../components/Apresentacao';
import { useSession } from '../context/AuthContext';
import { useAppNavigation } from '../context/NavigationContext';
import { normalizeRFCCUser, RFCCUser } from '../types';

export const UnauthenticatedShell: React.FC = () => {
  const { mfaChallenge, setAuthenticatedUser } = useSession();
  const { setCurrentTab } = useAppNavigation();
  const [showPublicAbout, setShowPublicAbout] = useState(false);

  const handleLoginSuccess = (user: RFCCUser) => {
    const normalized = normalizeRFCCUser(user);
    if (!normalized) return;

    setAuthenticatedUser(normalized);

    switch (normalized.role) {
      case 'coordinator':
      case 'nurse':
        setCurrentTab('dashboard');
        break;
      case 'receptionist':
      case 'patient':
      default:
        setCurrentTab('agendamentos');
        break;
    }
  };

  if (showPublicAbout) {
    return (
      <div className="p-4 md:p-8 bg-slate-50 min-h-screen font-sans">
        <Apresentacao onBack={() => setShowPublicAbout(false)} />
      </div>
    );
  }

  return (
    <div className="font-sans">
      {mfaChallenge ? (
        <MfaVerificationScreen onLoginSuccess={handleLoginSuccess} />
      ) : (
        <LoginSystem
          onLoginSuccess={handleLoginSuccess}
          onShowAbout={() => setShowPublicAbout(true)}
        />
      )}
    </div>
  );
};
