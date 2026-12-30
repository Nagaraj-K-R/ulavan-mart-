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
import { getAdaptiveSafeInsets } from './src/utils/safeArea';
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
  const [activeScreen, setActiveScreen] = useState('landing'); // 'landing' | 'login' | 'register' | 'get-started' | 'buyer-explore' | 'seller-home' | 'buyer-onboarding' | 'seller-onboarding' | 'seller-dashboard' | 'home'
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [registeredParam, setRegisteredParam] = useState(false);
  const [prefilledEmail, setPrefilledEmail] = useState('');
  const [resumeRole, setResumeRole] = useState(null);
  const [unlockCategory, setUnlockCategory] = useState(null);
  const [onboardingStep, setOnboardingStep] = useState(1);

  // Ensures non-authenticated users land on 'landing' screen unless navigating to public screens
  const currentView =
    !user &&
    ![
      'landing',
      'login',
      'register',
      'get-started',
      'buyer-onboarding',
      'seller-onboarding',
    ].includes(activeScreen)
      ? 'landing'
      : activeScreen;

  const handleNavigateToRegister = () => {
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
    setOnboardingStep(1);
    setActiveScreen('get-started');
  };

  const handleNavigateToOnboarding = (role, step = 1, targetCategory = null) => {
    setUnlockCategory(typeof targetCategory === 'string' && targetCategory ? targetCategory : null);
    setOnboardingStep(Number(step) > 0 ? Number(step) : 1);
    setActiveScreen(role === 'seller' ? 'seller-onboarding' : 'buyer-onboarding');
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
    setActiveScreen(resumeRole ? `${resumeRole}-onboarding` : 'get-started');
    setResumeRole(null);
  };

  const handleSelectRoleFromGetStarted = (role, payload = null) => {
    const { redirectTo: prevRedirect, ...cleanPrevUser } = user && typeof user === 'object' ? user : {};
    const { redirectTo, ...cleanPayload } = payload && typeof payload === 'object' ? payload : {};
    const mergedUser = {
      ...cleanPrevUser,
      ...cleanPayload,
      role: role === 'seller' ? 'SELLER' : 'BUYER',
      activeRole: role,
    };
    setUser(mergedUser);

    const approval = resolveRoleApproval(mergedUser, role);

    if (redirectTo === 'get-started') {
      setActiveScreen('get-started');
      return;
    }
    if (redirectTo === 'buyer-explore') {
      setActiveScreen(mergedUser?.buyerPaid ? 'home' : 'buyer-explore');
      return;
    }
    if (redirectTo === 'seller-home') {
      setActiveScreen(
        approval.paid && approval.approved && !approval.isRejected && !approval.isSuspended
          ? 'seller-dashboard'
          : 'seller-home'
      );
      return;
    }
    if (redirectTo === 'buyer-onboarding' || redirectTo === 'seller-onboarding') {
      handleNavigateToOnboarding(
        redirectTo === 'seller-onboarding' ? 'seller' : 'buyer',
        cleanPayload.step || 1
      );
      return;
    }

    if (role === 'seller') {
      if (approval.paid && !approval.isRejected && !approval.isSuspended) {
        setActiveScreen('seller-dashboard');
      } else if (approval.blocked) {
        setActiveScreen('get-started');
      } else {
        setActiveScreen('seller-home');
      }
      return;
    }

    // Buyer
    if (mergedUser?.buyerPaid) {
      setActiveScreen('home');
    } else if (approval.isRejected || approval.isSuspended) {
      setActiveScreen('get-started');
    } else {
      setActiveScreen('buyer-explore');
    }
  };

  const handleLogout = () => {
    setUser(null);
    setToken(null);
    setRegisteredParam(false);
    setUnlockCategory(null);
    setOnboardingStep(1);
    setActiveScreen('landing');
  };

  return (
    <View style={styles.safeArea}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor={
          ['landing', 'get-started', 'seller-dashboard', 'seller-home', 'buyer-explore'].includes(
            currentView
          )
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
            onNavigateToOnboarding={(role, step = 1) => handleNavigateToOnboarding(role, step)}
            onUserUpdated={(updatedUser) =>
              setUser((prev) => ({ ...(prev || {}), ...updatedUser }))
            }
            onLogout={() => {
              clearSessionCache();
              handleLogout();
            }}
          />
        )}

        {['buyer-onboarding', 'seller-onboarding'].includes(currentView) && (
          <BuyerOnboarding
            key={`${currentView}-${unlockCategory || 'base'}-${onboardingStep}`}
            isSeller={currentView === 'seller-onboarding'}
            initialStep={onboardingStep}
            unlockCategory={unlockCategory}
            isUnlockMode={Boolean(unlockCategory)}
            user={user}
            token={token}
            onChangeRole={handleNavigateToGetStarted}
            onSwitchRole={() => {
              setUnlockCategory(null);
              setOnboardingStep(1);
              setActiveScreen(
                currentView === 'seller-onboarding' ? 'buyer-onboarding' : 'seller-onboarding'
              );
            }}
            onLogout={() => {
              clearSessionCache();
              handleLogout();
            }}
            onComplete={(payload) => {
              setUnlockCategory(null);
              setOnboardingStep(1);
              handleSelectRoleFromGetStarted(
                currentView === 'seller-onboarding' ? 'seller' : 'buyer',
                payload
              );
            }}
          />
        )}

        {['seller-dashboard', 'seller-home'].includes(currentView) && (
          <SellerPortal
            preOnboardOnly={currentView === 'seller-home'}
            user={user}
            token={token}
            onLogout={() => {
              clearSessionCache();
              handleLogout();
            }}
            onNavigateToGetStarted={handleNavigateToGetStarted}
            onOpenSellerOnboarding={(targetCategory = null, step = 1) => {
              handleNavigateToOnboarding('seller', step, targetCategory);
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

        {['home', 'buyer-explore'].includes(currentView) && (
          <HomeScreen
            preOnboardOnly={currentView === 'buyer-explore'}
            user={user}
            token={token}
            onLogout={() => {
              clearSessionCache();
              handleLogout();
            }}
            onNavigateToGetStarted={handleNavigateToGetStarted}
            onNavigateToOnboarding={(step = 1) => handleNavigateToOnboarding('buyer', step)}
            onUserUpdated={(updatedUser) =>
              setUser((prev) => ({ ...(prev || {}), ...updatedUser }))
            }
          />
        )}
      </View>
    </View>
  );
}

const ADAPTIVE_INSETS = getAdaptiveSafeInsets();

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    paddingTop: ADAPTIVE_INSETS.top,
    paddingBottom: ADAPTIVE_INSETS.bottom,
  },
  container: {
    flex: 1,
  },
});
