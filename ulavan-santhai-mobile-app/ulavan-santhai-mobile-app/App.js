import React, { useState } from 'react';
import { View, StatusBar, StyleSheet, Platform, LogBox } from 'react-native';
import {
  LandingScreen,
  LoginScreen,
  RegisterScreen,
  HomeScreen,
  GetStartedScreen,
  SellerPortal,
} from './src/screens';
import Colors from './src/theme/colors';
import BuyerOnboarding from './src/screens/BuyerOnboarding';
import { clearSessionCache } from './src/services/authService';
import { resolveRoleApproval } from './src/services/approvalStatus';

LogBox.ignoreLogs([
  'SafeAreaView has been deprecated',
  'ImageBackground is deprecated',
]);

/**
 * Ulavan Santhai - Mobile Application Root
 * Cross-platform React Native / Expo implementation
 */
export default function App() {
  // Mobile app opens to landing page as default
  const [activeScreen, setActiveScreen] = useState('landing'); // 'landing' | 'login' | 'register' | 'get-started' | 'home'
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [registeredParam, setRegisteredParam] = useState(false);
  const [prefilledEmail, setPrefilledEmail] = useState('');
  const [resumeRole, setResumeRole] = useState(null);
  const [unlockCategory, setUnlockCategory] = useState(null);

  // Ensures non-authenticated users land on 'landing' screen unless navigating to public screens
  const currentView = !user && !['landing', 'login', 'register', 'get-started', 'buyer-onboarding', 'seller-onboarding'].includes(activeScreen)
    ? 'landing'
    : activeScreen;

  const handleNavigateToRegister = (role) => {
    setRegisteredParam(false);
    setActiveScreen('register');
  };

  const handleNavigateToLogin = () => {
    setActiveScreen('login');
  };

  const handleNavigateToLanding = () => {
    setResumeRole(null);
    setActiveScreen('landing');
  };

  const handleNavigateToGetStarted = () => {
    setUnlockCategory(null);
    setActiveScreen('get-started');
  };

  const handleRegisterSuccess = (email) => {
    setPrefilledEmail(email);
    setRegisteredParam(true);
    setActiveScreen('login');
  };

  const handleLoginSuccess = (userData, authToken) => {
    setUser(userData);
    setToken(authToken);
    setRegisteredParam(false);
    setActiveScreen(resumeRole ? resumeRole + '-onboarding' : 'get-started');
    setResumeRole(null);
  };

  const handleSelectRoleFromGetStarted = (role, payload = null) => {
    const mergedUser = {
      ...(user || {}),
      ...(payload && typeof payload === 'object' ? payload : {}),
      role: role === 'seller' ? 'SELLER' : 'BUYER',
      activeRole: role,
    };
    setUser(mergedUser);
    if (payload?.redirectTo === 'get-started' || resolveRoleApproval(mergedUser, role).blocked) {
      setActiveScreen('get-started');
      return;
    }
    setActiveScreen(role === 'seller' ? 'seller-dashboard' : 'home');
  };

  const handleLogout = () => {
    setUser(null);
    setToken(null);
    setRegisteredParam(false);
    setUnlockCategory(null);
    setActiveScreen('landing');
  };

  return (
    <View style={styles.safeArea}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor={
          currentView === 'landing' || currentView === 'get-started' || currentView === 'seller-dashboard'
            ? '#FFFFFF'
            : Colors.background
        }
      />
      <View style={styles.container}>
        {currentView === 'landing' && (
          <LandingScreen
            onNavigateToLogin={handleNavigateToLogin}
            onNavigateToRegister={handleNavigateToRegister}
            onNavigateToGetStarted={handleNavigateToGetStarted}
          />
        )}

        {currentView === 'get-started' && (
          <GetStartedScreen
            user={user}
            token={token}
            onNavigateToLanding={handleNavigateToLanding}
            onNavigateToLogin={handleNavigateToLogin}
            onNavigateToRegister={handleNavigateToRegister}
            onSelectRole={(role, liveData) => handleSelectRoleFromGetStarted(role, liveData)}
            onNavigateToOnboarding={(role) => {
              setActiveScreen(role === 'seller' ? 'seller-onboarding' : 'buyer-onboarding');
            }}
            onUserUpdated={(updatedUser) =>
              setUser((prev) => ({ ...(prev || {}), ...updatedUser }))
            }
            onLogout={handleLogout}
          />
        )}

        {['buyer-onboarding', 'seller-onboarding'].includes(currentView) && (
          <BuyerOnboarding
            key={`${currentView}-${unlockCategory || 'base'}`}
            isSeller={currentView === 'seller-onboarding'}
            unlockCategory={unlockCategory}
            isUnlockMode={Boolean(unlockCategory)}
            user={user}
            token={token}
            onChangeRole={handleNavigateToGetStarted}
            onSwitchRole={() => {
              setUnlockCategory(null);
              setActiveScreen(currentView === 'seller-onboarding' ? 'buyer-onboarding' : 'seller-onboarding');
            }}
            onLogout={() => { clearSessionCache(); handleLogout(); }}
            onComplete={(payload) => {
              setUnlockCategory(null);
              handleSelectRoleFromGetStarted(
                currentView === 'seller-onboarding' ? 'seller' : 'buyer',
                payload
              );
            }}
          />
        )}

        {currentView === 'seller-dashboard' && (
          <SellerPortal
            user={user}
            token={token}
            onLogout={handleLogout}
            onNavigateToGetStarted={handleNavigateToGetStarted}
            onOpenSellerOnboarding={(targetCategory = null) => {
              setUnlockCategory(typeof targetCategory === 'string' ? targetCategory : null);
              setActiveScreen('seller-onboarding');
            }}
            onUserUpdated={(updatedUser) =>
              setUser((prev) => ({ ...(prev || {}), ...updatedUser }))
            }
          />
        )}

        {currentView === 'login' && (
          <LoginScreen
            onNavigateToRegister={handleNavigateToRegister}
            onNavigateToLanding={handleNavigateToLanding}
            onLoginSuccess={handleLoginSuccess}
            registeredParam={registeredParam}
            prefilledEmail={prefilledEmail}
          />
        )}

        {currentView === 'register' && (
          <RegisterScreen
            onNavigateToLogin={handleNavigateToLogin}
            onNavigateToLanding={handleNavigateToLanding}
            onRegisterSuccess={handleRegisterSuccess}
          />
        )}

        {currentView === 'home' && (
          <HomeScreen
            user={user}
            token={token}
            onLogout={handleLogout}
            onNavigateToGetStarted={handleNavigateToGetStarted}
            onUserUpdated={(updatedUser) =>
              setUser((prev) => ({ ...(prev || {}), ...updatedUser }))
            }
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0,
  },
  container: {
    flex: 1,
  },
});
