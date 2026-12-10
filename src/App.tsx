import React, { useCallback, useEffect, useState } from 'react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AuthLoginModal } from './components/AuthLoginModal';
import type { AuthSuccessPayload } from './components/AuthLoginModal';
import { CheckoutModal } from './components/CheckoutModal';
import { LandingView } from './components/LandingView';
import { OnboardingModal } from './components/OnboardingModal';
import { ToastContainer } from './components/ToastContainer';
import { UserDashboardView } from './components/UserDashboardView';
import type {
  AdminSystemSettings,
  AdminTab,
  AppView,
  AuditCategory,
  BillingCycle,
  GenerationItem,
  ManagedUser,
  PlanPricingMap,
  PlanTier,
  RgdDatabaseState,
  ToastMessage,
  UserTab,
  WorkspaceUserProfile,
} from './types/rgd';
import {
  DEFAULT_PLAN_PRICES,
  DEFAULT_SYSTEM_SETTINGS,
  INITIAL_DB_STATE,
  PLAN_CATALOG,
  STORAGE_KEY,
  clearOnboardingProfile,
  createAuditLogEntry,
  deductCredits,
  generateSecretKeyString,
  getPlanCredits,
  getPlanPrice,
  loadSavedOnboardingProfile,
  saveOnboardingProfile,
} from './utils/rgdEngine';

function loadDatabaseState(): RgdDatabaseState {
  const savedProfile = loadSavedOnboardingProfile();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return savedProfile
        ? {
            ...INITIAL_DB_STATE,
            userProfile: {
              ...INITIAL_DB_STATE.userProfile,
              name: savedProfile.name,
              role: savedProfile.role,
            },
          }
        : INITIAL_DB_STATE;
    }
    const parsed = JSON.parse(raw) as Partial<RgdDatabaseState>;
    const mergedUserProfile = {
      ...INITIAL_DB_STATE.userProfile,
      ...(parsed.userProfile ?? {}),
    };
    if (savedProfile) {
      mergedUserProfile.name = savedProfile.name;
      mergedUserProfile.role = savedProfile.role;
    }
    return {
      ...INITIAL_DB_STATE,
      ...parsed,
      systemSettings: {
        ...DEFAULT_SYSTEM_SETTINGS,
        ...(parsed.systemSettings ?? {}),
      },
      planPrices: {
        ...DEFAULT_PLAN_PRICES,
        ...(parsed.planPrices ?? {}),
      },
      auditLogs: Array.isArray(parsed.auditLogs)
        ? parsed.auditLogs
        : INITIAL_DB_STATE.auditLogs,
      userProfile: mergedUserProfile,
      generations: Array.isArray(parsed.generations)
        ? parsed.generations
        : INITIAL_DB_STATE.generations,
      apiKeys: Array.isArray(parsed.apiKeys) ? parsed.apiKeys : INITIAL_DB_STATE.apiKeys,
      managedUsers: Array.isArray(parsed.managedUsers)
        ? parsed.managedUsers
        : INITIAL_DB_STATE.managedUsers,
      models: Array.isArray(parsed.models) ? parsed.models : INITIAL_DB_STATE.models,
    };
  } catch {
    return INITIAL_DB_STATE;
  }
}

function isBackendAdminRoute(): boolean {
  return window.location.pathname === '/admin' || window.location.hash === '#/admin';
}

export default function App() {
  const [dbState, setDbState] = useState<RgdDatabaseState>(() => loadDatabaseState());
  const [activeView, setActiveView] = useState<AppView>('landing');
  const [userTab, setUserTab] = useState<UserTab>('overview');
  const [adminTab, setAdminTab] = useState<AdminTab>('overview');
  const [onboardingSaved, setOnboardingSaved] = useState<boolean>(() =>
    Boolean(loadSavedOnboardingProfile())
  );

  // Auth session lives strictly in memory (never localStorage) and is verified by the Express backend.
  const [authSession, setAuthSession] = useState<AuthSuccessPayload | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(() => isBackendAdminRoute());
  const [authModalInitialMode, setAuthModalInitialMode] = useState<'signin' | 'signup'>('signin');

  const [checkoutPlan, setCheckoutPlan] = useState<PlanTier | null>(null);
  const [checkoutCycle, setCheckoutCycle] = useState<BillingCycle>('annual');

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(dbState));
    } catch {
      // Ignore storage quota errors in restricted frames
    }
  }, [dbState]);

  useEffect(() => {
    const handleRouteChange = () => {
      if (isBackendAdminRoute() && authSession?.role !== 'admin') {
        setActiveView('landing');
        setAuthModalOpen(true);
      }
    };
    window.addEventListener('popstate', handleRouteChange);
    window.addEventListener('hashchange', handleRouteChange);
    return () => {
      window.removeEventListener('popstate', handleRouteChange);
      window.removeEventListener('hashchange', handleRouteChange);
    };
  }, [authSession]);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Clicking "User Login" or "Start Free Trial" opens the Sign-In / Create Account modal unless already signed in.
  const handleOpenUserLogin = (mode: 'signin' | 'signup' = 'signin') => {
    if (authSession?.role === 'user') {
      setActiveView('user');
      setUserTab('overview');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (authSession?.role === 'admin') {
      setActiveView('admin');
      setAdminTab('overview');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setAuthModalInitialMode(mode);
    setAuthModalOpen(true);
  };

  const handleAuthenticated = async (session: AuthSuccessPayload) => {
    if (session.role === 'admin') {
      try {
        const verifyRes = await fetch('/api/admin/verify', {
          headers: { Authorization: `Bearer ${session.token}` },
        });
        if (!verifyRes.ok) {
          notify('error', 'Verification failed', 'Administrator session could not be verified.');
          return;
        }
        setAuthSession(session);
        setAuthModalOpen(false);
        setActiveView('admin');
        setAdminTab('overview');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        notify('success', 'Admin console unlocked', `Signed in as ${session.email}.`);
      } catch {
        notify('error', 'Verification error', 'Unable to verify administrator session.');
      }
      return;
    }

    const existingInDirectory = dbState.managedUsers.find(
      (u) => u.email.toLowerCase() === session.email.toLowerCase()
    );
    if (!session.isNewUser && existingInDirectory?.status === 'Suspended') {
      notify(
        'error',
        'Account suspended',
        'This workspace has been suspended by an administrator.'
      );
      return;
    }

    // Regular users sign strictly into the User Workspace (never Admin).
    if (isBackendAdminRoute()) {
      window.history.replaceState(null, '', '/');
    }
    setAuthSession(session);
    setAuthModalOpen(false);
    setDbState((prev) => {
      const trialCredits = prev.systemSettings.defaultSignupCredits || 5000;
      const existingRecord = prev.managedUsers.find(
        (u) => u.email.toLowerCase() === session.email.toLowerCase()
      );
      const nextManagedUsers: ManagedUser[] =
        session.isNewUser && !existingRecord
          ? [
              {
                id: `usr_${Date.now().toString(36)}`,
                name: session.name,
                email: session.email,
                region: 'Global Edge',
                plan: 'Starter' as PlanTier,
                status: 'Active' as const,
                credits: trialCredits,
                totalSpent: 0,
              },
              ...prev.managedUsers,
            ]
          : prev.managedUsers;

      const switchingEmail = prev.userProfile.email.toLowerCase() !== session.email.toLowerCase();
      const savedOnboarding = loadSavedOnboardingProfile();

      return {
        ...prev,
        managedUsers: nextManagedUsers,
        userProfile: {
          ...prev.userProfile,
          name: savedOnboarding?.name || session.name,
          role: savedOnboarding?.role || (switchingEmail ? '' : prev.userProfile.role),
          email: session.email,
          company:
            session.company ||
            (switchingEmail ? '' : prev.userProfile.company),
          ...(session.isNewUser
            ? {
                plan: 'Starter' as PlanTier,
                creditsRemaining: trialCredits,
                creditsTotal: trialCredits,
              }
            : switchingEmail && existingRecord
              ? {
                  plan: existingRecord.plan,
                  creditsRemaining: existingRecord.credits,
                  creditsTotal: Math.max(getPlanCredits(existingRecord.plan), existingRecord.credits),
                }
              : {}),
        },
      };
    });
    setActiveView('user');
    setUserTab('overview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify(
      'success',
      session.isNewUser ? `Account created · Welcome, ${session.name}` : `Signed in as ${session.email}`,
      session.isNewUser
        ? `${dbState.systemSettings.defaultSignupCredits.toLocaleString()} trial credits provisioned.`
        : 'Standard workspace active.'
    );
  };

  const handleUserLogoutToLanding = () => {
    setAuthSession(null);
    if (isBackendAdminRoute()) {
      window.history.replaceState(null, '', '/');
    }
    setActiveView('landing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify('info', 'Signed out', 'Returned to public site.');
  };

  const handleAdminLockAndLogout = () => {
    setAuthSession(null);
    if (isBackendAdminRoute()) {
      window.history.replaceState(null, '', '/');
    }
    setActiveView('landing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify('info', 'Admin session locked', 'Privileged credentials cleared from memory.');
  };

  // Pricing & Checkout
  const handleSelectPlan = (tier: PlanTier, cycle: BillingCycle) => {
    setCheckoutPlan(tier);
    setCheckoutCycle(cycle);
  };

  const handleConfirmUpgrade = (tier: PlanTier, cycle: BillingCycle) => {
    const addedCredits = getPlanCredits(tier);
    const prevPrice = getPlanPrice(
      dbState.userProfile.plan,
      dbState.userProfile.billingCycle,
      dbState.planPrices,
      dbState.systemSettings.annualDiscountPct
    );
    const nextPrice = getPlanPrice(
      tier,
      cycle,
      dbState.planPrices,
      dbState.systemSettings.annualDiscountPct
    );
    const mrrIncrement = Math.max(nextPrice - prevPrice, nextPrice);

    setDbState((prev) => ({
      ...prev,
      mrrDelta: prev.mrrDelta + mrrIncrement,
      managedUsers: prev.managedUsers.map((u) =>
        u.email.toLowerCase() === prev.userProfile.email.toLowerCase()
          ? {
              ...u,
              plan: tier,
              credits: u.credits + addedCredits,
              totalSpent: u.totalSpent + (cycle === 'annual' ? nextPrice * 12 : nextPrice),
            }
          : u
      ),
      userProfile: {
        ...prev.userProfile,
        plan: tier,
        billingCycle: cycle,
        creditsRemaining: prev.userProfile.creditsRemaining + addedCredits,
        creditsTotal: prev.userProfile.creditsTotal + addedCredits,
      },
    }));

    setCheckoutPlan(null);
    setActiveView('user');
    setUserTab('overview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify(
      'success',
      `Upgraded to ${PLAN_CATALOG[tier].name}`,
      `+${addedCredits.toLocaleString()} Neural Credits added to your workspace.`
    );
  };

  // User Workspace Actions
  const handleRunStudioGeneration = (record: GenerationItem) => {
    const cost = dbState.systemSettings.creditCostPerRun;
    setDbState((prev) => {
      const nextCredits = deductCredits(prev.userProfile.creditsRemaining, cost);
      return {
        ...prev,
        tokensProcessedBillions: Number(
          (prev.tokensProcessedBillions + record.tokensUsed / 1_000_000_000).toFixed(4)
        ),
        managedUsers: prev.managedUsers.map((u) =>
          u.email.toLowerCase() === prev.userProfile.email.toLowerCase()
            ? { ...u, credits: nextCredits }
            : u
        ),
        userProfile: {
          ...prev.userProfile,
          creditsRemaining: nextCredits,
        },
        generations: [{ ...record, creditsCost: cost }, ...prev.generations],
      };
    });
    notify(
      'success',
      'Generation saved to history',
      `-${cost} credits deducted · ${record.wordCount} words generated.`
    );
  };

  const handleDeleteGeneration = (id: string) => {
    setDbState((prev) => ({
      ...prev,
      generations: prev.generations.filter((g) => g.id !== id),
    }));
    notify('info', 'Generation removed', 'Output deleted from workspace history.');
  };

  const handleCreateApiKey = (name: string) => {
    const now = new Date().toISOString().slice(0, 10);
    const newKey = {
      id: `key_${Date.now()}`,
      name,
      key: generateSecretKeyString(),
      createdAt: now,
      lastUsed: 'Never',
    };
    setDbState((prev) => ({
      ...prev,
      apiKeys: [newKey, ...prev.apiKeys],
    }));
    notify('success', 'Secret API key created', `Key "${name}" is ready for server authentication.`);
  };

  const handleRevokeApiKey = (id: string) => {
    setDbState((prev) => ({
      ...prev,
      apiKeys: prev.apiKeys.filter((k) => k.id !== id),
    }));
    notify('info', 'API key revoked', 'Requests using that token will now return 401 Unauthorized.');
  };

  const handleTopUpDemoCredits = () => {
    setDbState((prev) => ({
      ...prev,
      managedUsers: prev.managedUsers.map((u) =>
        u.email.toLowerCase() === prev.userProfile.email.toLowerCase()
          ? { ...u, credits: u.credits + 1000 }
          : u
      ),
      userProfile: {
        ...prev.userProfile,
        creditsRemaining: prev.userProfile.creditsRemaining + 1000,
        creditsTotal: Math.max(
          prev.userProfile.creditsTotal,
          prev.userProfile.creditsRemaining + 1000
        ),
      },
    }));
    notify('success', '+1,000 Credits Added', 'Demo neural credits credited to your workspace.');
  };

  const handleCompleteOnboarding = (profile: { name: string; role: string }) => {
    saveOnboardingProfile(profile);
    setOnboardingSaved(true);
    setDbState((prev) => ({
      ...prev,
      managedUsers: prev.managedUsers.map((u) =>
        prev.userProfile.email && u.email.toLowerCase() === prev.userProfile.email.toLowerCase()
          ? { ...u, name: profile.name }
          : u
      ),
      userProfile: {
        ...prev.userProfile,
        name: profile.name,
        role: profile.role,
      },
    }));
    notify('success', `Welcome, ${profile.name}`, `Workspace configured for ${profile.role}.`);
  };

  const handleUpdateUserProfile = (patch: Partial<WorkspaceUserProfile>) => {
    const nextName = (patch.name ?? dbState.userProfile.name).trim();
    const nextRole = (patch.role ?? dbState.userProfile.role).trim();
    if (nextName && nextRole) {
      saveOnboardingProfile({ name: nextName, role: nextRole });
      setOnboardingSaved(true);
    }
    setDbState((prev) => ({
      ...prev,
      managedUsers: prev.managedUsers.map((u) =>
        prev.userProfile.email && u.email.toLowerCase() === prev.userProfile.email.toLowerCase() && nextName
          ? { ...u, name: nextName }
          : u
      ),
      userProfile: {
        ...prev.userProfile,
        ...patch,
      },
    }));
    notify('success', 'Workspace settings saved', 'Profile and brand voice preferences updated.');
  };

  // Protected Admin Actions (accessible exclusively when authSession.role === 'admin')
  const adminActor = authSession?.email ?? 'admin';

  const handleAddUserCredits = (userId: string, amount: number) => {
    if (authSession?.role !== 'admin') return;
    const target = dbState.managedUsers.find((u) => u.id === userId);
    const audit = createAuditLogEntry(
      adminActor,
      'Tenant',
      `Granted +${amount} credits to ${target?.name ?? 'client'}.`
    );
    setDbState((prev) => {
      const matchesCurrent =
        target && target.email.toLowerCase() === prev.userProfile.email.toLowerCase();
      return {
        ...prev,
        auditLogs: [audit, ...prev.auditLogs].slice(0, 40),
        managedUsers: prev.managedUsers.map((u) =>
          u.id === userId ? { ...u, credits: u.credits + amount } : u
        ),
        userProfile: matchesCurrent
          ? {
              ...prev.userProfile,
              creditsRemaining: prev.userProfile.creditsRemaining + amount,
              creditsTotal: Math.max(
                prev.userProfile.creditsTotal,
                prev.userProfile.creditsRemaining + amount
              ),
            }
          : prev.userProfile,
      };
    });
    notify(
      'success',
      `+${amount} credits granted`,
      `Updated balance for ${target?.name ?? 'client'}.`
    );
  };

  const handleChangeUserPlan = (userId: string, plan: PlanTier) => {
    if (authSession?.role !== 'admin') return;
    const target = dbState.managedUsers.find((u) => u.id === userId);
    const audit = createAuditLogEntry(
      adminActor,
      'Billing',
      `Changed ${target?.name ?? 'client'} subscription tier to ${plan}.`
    );
    setDbState((prev) => {
      const matchesCurrent =
        target && target.email.toLowerCase() === prev.userProfile.email.toLowerCase();
      return {
        ...prev,
        auditLogs: [audit, ...prev.auditLogs].slice(0, 40),
        managedUsers: prev.managedUsers.map((u) =>
          u.id === userId ? { ...u, plan } : u
        ),
        userProfile: matchesCurrent ? { ...prev.userProfile, plan } : prev.userProfile,
      };
    });
    notify(
      'success',
      'Client plan updated',
      `${target?.name ?? 'User'} moved to ${plan} tier.`
    );
  };

  const handleToggleUserStatus = (userId: string) => {
    if (authSession?.role !== 'admin') return;
    const target = dbState.managedUsers.find((u) => u.id === userId);
    const nextStatus = target?.status === 'Active' ? 'Suspended' : 'Active';
    const audit = createAuditLogEntry(
      adminActor,
      'Tenant',
      `Set ${target?.name ?? 'client'} account status to ${nextStatus}.`
    );
    setDbState((prev) => ({
      ...prev,
      auditLogs: [audit, ...prev.auditLogs].slice(0, 40),
      managedUsers: prev.managedUsers.map((u) =>
        u.id === userId ? { ...u, status: nextStatus } : u
      ),
    }));
    notify(
      'info',
      'Account status changed',
      `${target?.name ?? 'Client'} is now ${nextStatus}.`
    );
  };

  const handleDeleteUser = (userId: string) => {
    if (authSession?.role !== 'admin') return;
    const target = dbState.managedUsers.find((u) => u.id === userId);
    const audit = createAuditLogEntry(
      adminActor,
      'Tenant',
      `Deleted client account ${target?.email ?? userId}.`
    );
    setDbState((prev) => ({
      ...prev,
      auditLogs: [audit, ...prev.auditLogs].slice(0, 40),
      managedUsers: prev.managedUsers.filter((u) => u.id !== userId),
    }));
    notify(
      'info',
      'Client account deleted',
      `${target?.name ?? 'Tenant'} removed from directory.`
    );
  };

  const handleCreateUser = (payload: {
    name: string;
    email: string;
    region: string;
    plan: PlanTier;
  }) => {
    if (authSession?.role !== 'admin') return;
    const monthlyRate = getPlanPrice(
      payload.plan,
      'monthly',
      dbState.planPrices,
      dbState.systemSettings.annualDiscountPct
    );
    const newUser: ManagedUser = {
      id: `usr_${Date.now()}`,
      name: payload.name,
      email: payload.email,
      region: payload.region,
      plan: payload.plan,
      credits: getPlanCredits(payload.plan),
      status: 'Active',
      totalSpent: monthlyRate,
    };
    const audit = createAuditLogEntry(
      adminActor,
      'Tenant',
      `Provisioned new ${payload.plan} account for ${payload.email}.`
    );

    setDbState((prev) => ({
      ...prev,
      mrrDelta: prev.mrrDelta + monthlyRate,
      auditLogs: [audit, ...prev.auditLogs].slice(0, 40),
      managedUsers: [newUser, ...prev.managedUsers],
    }));
    notify('success', 'New client provisioned', `${payload.name} added on ${payload.plan} plan.`);
  };

  const handleToggleModel = (modelId: string) => {
    if (authSession?.role !== 'admin') return;
    const target = dbState.models.find((m) => m.id === modelId);
    const nextEnabled = target ? !target.enabled : true;
    const audit = createAuditLogEntry(
      adminActor,
      'Model',
      `${nextEnabled ? 'Enabled' : 'Disabled'} ${target?.name ?? modelId} global routing.`
    );
    setDbState((prev) => ({
      ...prev,
      auditLogs: [audit, ...prev.auditLogs].slice(0, 40),
      models: prev.models.map((m) =>
        m.id === modelId ? { ...m, enabled: !m.enabled } : m
      ),
    }));
    notify(
      'info',
      'Model routing updated',
      `${target?.name ?? 'Model'} ${nextEnabled ? 'enabled' : 'disabled'} globally.`
    );
  };

  const handleSaveBannerSettings = (
    announcementBanner: string,
    maintenanceMode: boolean,
    showLiveTelemetry: boolean
  ) => {
    if (authSession?.role !== 'admin') return;
    const audit = createAuditLogEntry(
      adminActor,
      'System',
      `Published public site banner & telemetry controls (Maintenance: ${maintenanceMode ? 'ON' : 'OFF'}).`
    );
    setDbState((prev) => ({
      ...prev,
      announcementBanner,
      maintenanceMode,
      auditLogs: [audit, ...prev.auditLogs].slice(0, 40),
      systemSettings: {
        ...prev.systemSettings,
        showLiveTelemetry,
      },
    }));
    notify(
      'success',
      'System controls published',
      'Public landing page header and telemetry settings updated.'
    );
  };

  const handleUpdateSystemSettings = (
    patch: Partial<AdminSystemSettings>,
    auditAction: string,
    category: AuditCategory = 'System'
  ) => {
    if (authSession?.role !== 'admin') return;
    const audit = createAuditLogEntry(adminActor, category, auditAction);
    setDbState((prev) => ({
      ...prev,
      auditLogs: [audit, ...prev.auditLogs].slice(0, 40),
      systemSettings: {
        ...prev.systemSettings,
        ...patch,
      },
    }));
    notify('success', 'System configuration updated', auditAction);
  };

  const handleUpdatePlanPrices = (prices: PlanPricingMap, annualDiscountPct: number) => {
    if (authSession?.role !== 'admin') return;
    const audit = createAuditLogEntry(
      adminActor,
      'Billing',
      `Updated plan matrix ($${prices.Starter}/$${prices.Pro}/$${prices.Enterprise} monthly · ${annualDiscountPct}% annual discount).`
    );
    setDbState((prev) => ({
      ...prev,
      planPrices: prices,
      auditLogs: [audit, ...prev.auditLogs].slice(0, 40),
      systemSettings: {
        ...prev.systemSettings,
        annualDiscountPct,
      },
    }));
    notify(
      'success',
      'Pricing matrix applied',
      'Public pricing cards and checkout flows updated immediately.'
    );
  };

  const handleClearAuditLogs = () => {
    if (authSession?.role !== 'admin') return;
    setDbState((prev) => ({
      ...prev,
      auditLogs: [],
    }));
    notify('info', 'Audit trail cleared', 'Administrator activity log has been emptied.');
  };

  const handleResetAllDemoData = () => {
    if (authSession?.role !== 'admin') return;
    clearOnboardingProfile();
    setOnboardingSaved(false);
    setDbState(INITIAL_DB_STATE);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DB_STATE));
    } catch {
      // Ignore storage errors
    }
    notify('success', 'Demo database restored', 'All records reset to factory defaults.');
  };

  const isAdminSession = authSession?.role === 'admin' && Boolean(authSession.token);
  const resolvedView: AppView = activeView === 'admin' && !isAdminSession ? 'landing' : activeView;

  return (
    <>
      {resolvedView === 'landing' && (
        <LandingView
          announcementBanner={dbState.announcementBanner}
          maintenanceMode={dbState.maintenanceMode}
          showLiveTelemetry={dbState.systemSettings.showLiveTelemetry}
          currentPlan={dbState.userProfile.plan}
          planPrices={dbState.planPrices}
          annualDiscountPct={dbState.systemSettings.annualDiscountPct}
          onOpenUserWorkspace={handleOpenUserLogin}
          onSelectPlan={handleSelectPlan}
          onNotify={notify}
        />
      )}

      {resolvedView === 'user' && (
        <UserDashboardView
          activeTab={userTab}
          onSelectTab={setUserTab}
          userProfile={dbState.userProfile}
          generations={dbState.generations}
          apiKeys={dbState.apiKeys}
          models={dbState.models}
          creditCostPerRun={dbState.systemSettings.creditCostPerRun}
          planPrices={dbState.planPrices}
          annualDiscountPct={dbState.systemSettings.annualDiscountPct}
          onBackToLanding={handleUserLogoutToLanding}
          onRunStudioGeneration={handleRunStudioGeneration}
          onDeleteGeneration={handleDeleteGeneration}
          onCreateApiKey={handleCreateApiKey}
          onRevokeApiKey={handleRevokeApiKey}
          onTopUpDemoCredits={handleTopUpDemoCredits}
          onSelectPlanUpgrade={handleSelectPlan}
          onUpdateUserProfile={handleUpdateUserProfile}
          onNotify={notify}
        />
      )}

      {resolvedView === 'admin' && isAdminSession && (
        <AdminDashboardView
          activeTab={adminTab}
          onSelectTab={setAdminTab}
          adminEmail={authSession.email}
          dbState={dbState}
          onLockAndLogout={handleAdminLockAndLogout}
          onViewPublicSite={() => setActiveView('landing')}
          onAddUserCredits={handleAddUserCredits}
          onChangeUserPlan={handleChangeUserPlan}
          onToggleUserStatus={handleToggleUserStatus}
          onDeleteUser={handleDeleteUser}
          onCreateUser={handleCreateUser}
          onToggleModel={handleToggleModel}
          onSaveBannerSettings={handleSaveBannerSettings}
          onUpdateSystemSettings={handleUpdateSystemSettings}
          onUpdatePlanPrices={handleUpdatePlanPrices}
          onClearAuditLogs={handleClearAuditLogs}
          onResetAllDemoData={handleResetAllDemoData}
          onNotify={notify}
        />
      )}

      <AuthLoginModal
        isOpen={authModalOpen}
        isAdminPortal={isBackendAdminRoute()}
        allowPublicSignups={dbState.systemSettings.allowPublicSignups}
        initialMode={authModalInitialMode}
        onClose={() => {
          setAuthModalOpen(false);
          if (isBackendAdminRoute()) {
            window.history.replaceState(null, '', '/');
          }
        }}
        onAuthenticated={handleAuthenticated}
      />

      <OnboardingModal
        isOpen={
          resolvedView === 'user' &&
          (!onboardingSaved ||
            !dbState.userProfile.name.trim() ||
            !dbState.userProfile.role.trim())
        }
        initialName={dbState.userProfile.name}
        initialRole={dbState.userProfile.role}
        onComplete={handleCompleteOnboarding}
      />

      <CheckoutModal
        planTier={checkoutPlan}
        billingCycle={checkoutCycle}
        defaultCardName={dbState.userProfile.name}
        planPrices={dbState.planPrices}
        annualDiscountPct={dbState.systemSettings.annualDiscountPct}
        onClose={() => setCheckoutPlan(null)}
        onConfirmUpgrade={handleConfirmUpgrade}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
