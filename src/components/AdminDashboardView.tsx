import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Cpu,
  DollarSign,
  Download,
  Gauge,
  Globe,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  X,
} from 'lucide-react';
import type {
  AIModelConfig,
  AdminSystemSettings,
  AdminTab,
  AuditCategory,
  ManagedUser,
  PlanPricingMap,
  PlanTier,
  RgdDatabaseState,
} from '../types/rgd';
import {
  MONTHLY_REVENUE_SERIES,
  computeAdminKpis,
  filterUsers,
} from '../utils/rgdEngine';
import { RgdLogo } from './RgdLogo';
import { PeriwinkleBackdrop } from './PeriwinkleBackdrop';

interface AdminDashboardViewProps {
  activeTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
  adminEmail: string;
  dbState: RgdDatabaseState;
  onLockAndLogout: () => void;
  onViewPublicSite: () => void;
  onAddUserCredits: (userId: string, amount: number) => void;
  onChangeUserPlan: (userId: string, plan: PlanTier) => void;
  onToggleUserStatus: (userId: string) => void;
  onDeleteUser: (userId: string) => void;
  onCreateUser: (payload: { name: string; email: string; region: string; plan: PlanTier }) => void;
  onToggleModel: (modelId: string) => void;
  onSaveBannerSettings: (
    announcementBanner: string,
    maintenanceMode: boolean,
    showLiveTelemetry: boolean
  ) => void;
  onUpdateSystemSettings: (
    patch: Partial<AdminSystemSettings>,
    auditAction: string,
    category?: AuditCategory
  ) => void;
  onUpdatePlanPrices: (prices: PlanPricingMap, annualDiscountPct: number) => void;
  onClearAuditLogs: () => void;
  onResetAllDemoData: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

const MODEL_SHARE = [
  { name: 'RGD-Ultra v4', pct: 54, requests: '2.61M / day', barClass: 'from-[#2557F4] to-[#4F46E5]' },
  { name: 'RGD-Coder Pro', pct: 31, requests: '1.49M / day', barClass: 'from-sky-500 to-blue-500' },
  { name: 'RGD-Vision', pct: 15, requests: '0.72M / day', barClass: 'from-indigo-500 to-violet-500' },
];

export function AdminDashboardView({
  activeTab,
  onSelectTab,
  adminEmail,
  dbState,
  onLockAndLogout,
  onViewPublicSite,
  onAddUserCredits,
  onChangeUserPlan,
  onToggleUserStatus,
  onDeleteUser,
  onCreateUser,
  onToggleModel,
  onSaveBannerSettings,
  onUpdateSystemSettings,
  onUpdatePlanPrices,
  onClearAuditLogs,
  onResetAllDemoData,
  onNotify,
}: AdminDashboardViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [planFilter, setPlanFilter] = useState<'All' | PlanTier>('All');
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  // Add User Modal state
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRegion, setNewRegion] = useState('');
  const [newPlan, setNewPlan] = useState<PlanTier>('Pro');

  // Delete confirmation modal state
  const [pendingDeleteUser, setPendingDeleteUser] = useState<ManagedUser | null>(null);

  // System controls form state
  const [bannerText, setBannerText] = useState(dbState.announcementBanner);
  const [maintenanceChecked, setMaintenanceChecked] = useState(dbState.maintenanceMode);
  const [telemetryChecked, setTelemetryChecked] = useState(dbState.systemSettings.showLiveTelemetry);

  // Quota economics draft state
  const [creditCostDraft, setCreditCostDraft] = useState(dbState.systemSettings.creditCostPerRun);
  const [signupCreditsDraft, setSignupCreditsDraft] = useState(dbState.systemSettings.defaultSignupCredits);
  const [rateLimitDraft, setRateLimitDraft] = useState(dbState.systemSettings.rateLimitRpm);
  const [contextTokensDraft, setContextTokensDraft] = useState(dbState.systemSettings.maxContextTokens);

  // Plan pricing draft state
  const [starterPriceDraft, setStarterPriceDraft] = useState(dbState.planPrices.Starter);
  const [proPriceDraft, setProPriceDraft] = useState(dbState.planPrices.Pro);
  const [enterprisePriceDraft, setEnterprisePriceDraft] = useState(dbState.planPrices.Enterprise);
  const [discountDraft, setDiscountDraft] = useState(dbState.systemSettings.annualDiscountPct);

  // Two-step factory reset safety guard
  const [confirmingReset, setConfirmingReset] = useState(false);

  useEffect(() => {
    setBannerText(dbState.announcementBanner);
    setMaintenanceChecked(dbState.maintenanceMode);
    setTelemetryChecked(dbState.systemSettings.showLiveTelemetry);
    setCreditCostDraft(dbState.systemSettings.creditCostPerRun);
    setSignupCreditsDraft(dbState.systemSettings.defaultSignupCredits);
    setRateLimitDraft(dbState.systemSettings.rateLimitRpm);
    setContextTokensDraft(dbState.systemSettings.maxContextTokens);
    setStarterPriceDraft(dbState.planPrices.Starter);
    setProPriceDraft(dbState.planPrices.Pro);
    setEnterprisePriceDraft(dbState.planPrices.Enterprise);
    setDiscountDraft(dbState.systemSettings.annualDiscountPct);
  }, [dbState.announcementBanner, dbState.maintenanceMode, dbState.systemSettings, dbState.planPrices]);

  const kpis = useMemo(() => computeAdminKpis(dbState), [dbState]);
  const visibleUsers = useMemo(
    () => filterUsers(dbState.managedUsers, searchQuery, planFilter),
    [dbState.managedUsers, searchQuery, planFilter]
  );

  const maxMonthlyRev = useMemo(
    () => Math.max(...MONTHLY_REVENUE_SERIES.map((m) => m.revenue)),
    []
  );

  const handleCreateUserSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = newEmail.trim();
    if (!newName.trim() || !cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      onNotify('error', 'Valid user details required', 'Provide a full name and valid email address.');
      return;
    }
    if (dbState.managedUsers.some((u) => u.email.toLowerCase() === cleanEmail.toLowerCase())) {
      onNotify('error', 'User already exists', `An account for ${cleanEmail} is already in the directory.`);
      return;
    }
    onCreateUser({
      name: newName.trim(),
      email: cleanEmail,
      region: newRegion.trim() || 'San Francisco, US',
      plan: newPlan,
    });
    setNewName('');
    setNewEmail('');
    setNewRegion('');
    setNewPlan('Pro');
    setAddUserOpen(false);
  };

  const handleSaveSystemSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bannerText.trim()) {
      onNotify('error', 'Banner text required', 'Announcement text cannot be empty.');
      return;
    }
    onSaveBannerSettings(bannerText.trim(), maintenanceChecked, telemetryChecked);
  };

  const handleSaveQuotasSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCost = Math.max(5, Math.min(500, Math.round(Number(creditCostDraft) || 50)));
    const cleanSignup = Math.max(500, Math.min(100000, Math.round(Number(signupCreditsDraft) || 5000)));
    const cleanRpm = Math.max(30, Math.min(10000, Math.round(Number(rateLimitDraft) || 600)));
    const cleanContext = Math.max(4000, Math.min(256000, Math.round(Number(contextTokensDraft) || 32000)));

    onUpdateSystemSettings(
      {
        creditCostPerRun: cleanCost,
        defaultSignupCredits: cleanSignup,
        rateLimitRpm: cleanRpm,
        maxContextTokens: cleanContext,
      },
      `Updated inference quotas (${cleanCost} credits/run, ${cleanRpm} req/min, ${cleanContext.toLocaleString()} max tokens).`,
      'System'
    );
  };

  const handleSavePricingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const s = Math.max(9, Math.min(999, Math.round(Number(starterPriceDraft) || 29)));
    const p = Math.max(19, Math.min(1999, Math.round(Number(proPriceDraft) || 89)));
    const ent = Math.max(49, Math.min(4999, Math.round(Number(enterprisePriceDraft) || 249)));
    const disc = Math.max(0, Math.min(60, Math.round(Number(discountDraft) || 25)));
    onUpdatePlanPrices({ Starter: s, Pro: p, Enterprise: ent }, disc);
  };

  const handleExportAuditJson = () => {
    const payload = JSON.stringify(dbState.auditLogs, null, 2);
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'rgd-admin-audit.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('success', 'Audit trail exported', 'Saved as rgd-admin-audit.json.');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFF] text-[#0B1021] relative overflow-x-hidden">
      <PeriwinkleBackdrop />

      {/* Restricted Admin Banner */}
      <div className="relative z-30 border-b border-amber-300/80 bg-amber-50/90 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-amber-900">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
            <span>SUPER ADMIN CONSOLE — RESTRICTED SYSTEM CONTROL</span>
          </div>
          <span className="text-xs text-amber-800 font-mono">
            Session: {adminEmail} · Root Privileges
          </span>
        </div>
      </div>

      {/* Admin Header */}
      <header className="sticky top-0 z-30 border-b border-indigo-950/[0.08] bg-white/75 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <RgdLogo variant="light" />
            <nav aria-label="Admin sections" className="hidden md:flex items-center gap-1.5">
              {(
                [
                  { id: 'overview', label: 'Overview & Analytics', icon: BarChart3 },
                  { id: 'users', label: 'User Management', icon: Users },
                  { id: 'controls', label: 'Master System Settings', icon: Settings },
                ] as { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[]
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSelectTab(tab.id)}
                    className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-[#2557F4]/12 to-[#4F46E5]/10 text-[#1E40AF] border border-blue-500/30 shadow-2xs'
                        : 'text-slate-600 hover:text-[#0B1021] hover:bg-white/75 border border-transparent'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#2557F4]' : 'text-slate-500'}`} />
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onViewPublicSite}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-white hover:text-[#0B1021] transition-colors whitespace-nowrap cursor-pointer shadow-2xs"
            >
              <Globe className="w-3.5 h-3.5" />
              Public Site
            </button>
            <button
              type="button"
              onClick={onLockAndLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              Lock & Log Out
            </button>
          </div>
        </div>

        {/* Mobile Tab Strip */}
        <div className="md:hidden border-t border-slate-200/80 px-4 py-2 flex items-center gap-1.5 overflow-x-auto bg-white/80">
          {(
            [
              { id: 'overview', label: 'Analytics' },
              { id: 'users', label: 'Users' },
              { id: 'controls', label: 'System Settings' },
            ] as { id: AdminTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-[#EEF3FF] text-[#2557F4] border border-blue-200'
                  : 'text-slate-600'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-8">
        {/* Top 4 Live KPI Cards */}
        <section aria-label="Platform key metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl p-5 shadow-[0_14px_38px_-16px_rgba(37,99,235,0.14)]">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Total Active Users</span>
              <Users className="w-4 h-4 text-[#2557F4]" />
            </div>
            <p className="mt-3 font-display text-3xl font-bold text-[#0B1021] tabular-nums">
              {kpis.totalUsers.toLocaleString()}
            </p>
            <p className="mt-1 text-xs font-medium text-emerald-700 tabular-nums">
              +12.4% vs last 30d · {kpis.activeUsersCount}/{dbState.managedUsers.length} tracked active
            </p>
          </div>

          <div className="rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl p-5 shadow-[0_14px_38px_-16px_rgba(37,99,235,0.14)]">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Monthly Recurring Revenue</span>
              <DollarSign className="w-4 h-4 text-indigo-600" />
            </div>
            <p className="mt-3 font-display text-3xl font-bold text-[#0B1021] tabular-nums">
              ${kpis.mrr.toLocaleString()}
            </p>
            <p className="mt-1 text-xs font-medium text-emerald-700 tabular-nums">+18.2% YoY expansion</p>
          </div>

          <div className="rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl p-5 shadow-[0_14px_38px_-16px_rgba(37,99,235,0.14)]">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Neural Tokens Processed</span>
              <Activity className="w-4 h-4 text-[#2557F4]" />
            </div>
            <p className="mt-3 font-display text-3xl font-bold text-[#0B1021] tabular-nums">
              {kpis.tokensBillions.toFixed(2)}B
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">Cluster load 23% · Optimal</p>
          </div>

          <div className="rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl p-5 shadow-[0_14px_38px_-16px_rgba(37,99,235,0.14)]">
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Active AI Models</span>
              <Cpu className="w-4 h-4 text-[#2557F4]" />
            </div>
            <p className="mt-3 font-display text-3xl font-bold text-[#0B1021] tabular-nums">
              {kpis.activeModelsCount} / {kpis.totalModelsCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">Global inference routing online</p>
          </div>
        </section>

        {/* TAB: OVERVIEW & ANALYTICS */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Monthly Revenue Growth Bar Chart */}
              <section className="lg:col-span-8 rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl p-6 shadow-[0_18px_45px_-18px_rgba(37,99,235,0.14)]">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0B1021]">
                      Monthly Revenue{' '}
                      <span className="font-editorial italic font-semibold text-[#2557F4]">
                        Growth (Jan–Dec)
                      </span>
                    </h2>
                    <p className="text-xs text-slate-500">
                      Hover over any month to inspect exact recurring revenue and growth velocity
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                    Dec: ${kpis.mrr.toLocaleString()}
                  </span>
                </div>

                <div className="h-60 flex items-end justify-between gap-2 sm:gap-3 pt-8 border-b border-slate-200 pb-2">
                  {MONTHLY_REVENUE_SERIES.map((pt) => {
                    const effectiveRev =
                      pt.month === 'Dec' ? pt.revenue + dbState.mrrDelta : pt.revenue;
                    const heightPct = Math.max(
                      18,
                      Math.round((effectiveRev / Math.max(maxMonthlyRev, kpis.mrr)) * 100)
                    );
                    const isHovered = hoveredMonth === pt.month;

                    return (
                      <div
                        key={pt.month}
                        className="relative flex-1 h-full flex flex-col items-center justify-end group"
                        onMouseEnter={() => setHoveredMonth(pt.month)}
                        onMouseLeave={() => setHoveredMonth(null)}
                      >
                        {isHovered && (
                          <div className="absolute -top-2 z-10 -translate-y-full whitespace-nowrap rounded-lg border border-slate-700 bg-[#0B1021] px-2.5 py-1.5 text-[11px] shadow-xl">
                            <p className="font-semibold text-white font-mono tabular-nums">
                              ${effectiveRev.toLocaleString()}
                            </p>
                            <p className="text-emerald-400 font-mono tabular-nums">
                              +{pt.growthPct}% MoM
                            </p>
                          </div>
                        )}
                        <button
                          type="button"
                          aria-label={`${pt.month} revenue $${effectiveRev.toLocaleString()}`}
                          onFocus={() => setHoveredMonth(pt.month)}
                          onBlur={() => setHoveredMonth(null)}
                          style={{ height: `${heightPct}%` }}
                          className={`w-full rounded-t-lg transition-all cursor-pointer ${
                            isHovered
                              ? 'bg-gradient-to-t from-[#2557F4] to-[#60A5FA]'
                              : 'bg-gradient-to-t from-[#2557F4]/75 to-[#7C9BFF]/80 hover:from-[#2557F4] hover:to-[#60A5FA]'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-slate-500">
                  {MONTHLY_REVENUE_SERIES.map((pt) => (
                    <span key={pt.month} className="flex-1 text-center">
                      {pt.month}
                    </span>
                  ))}
                </div>
              </section>

              {/* Daily API Requests by Model */}
              <section className="lg:col-span-4 rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl p-6 flex flex-col justify-between shadow-[0_18px_45px_-18px_rgba(37,99,235,0.14)]">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B1021]">
                    Model Traffic Distribution
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Daily API request allocation across neural engines
                  </p>

                  <div className="mt-6 space-y-5">
                    {MODEL_SHARE.map((item) => {
                      const modelRecord = dbState.models.find((m) => m.name === item.name);
                      const isOnline = modelRecord ? modelRecord.enabled : true;

                      return (
                        <div key={item.name} className="space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-[#0B1021]">
                              {item.name}
                              {!isOnline && (
                                <span className="ml-2 text-rose-600">(Disabled)</span>
                              )}
                            </span>
                            <span className="font-mono tabular-nums text-slate-500">
                              {item.pct}% · {item.requests}
                            </span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-[#EEF3FF] border border-indigo-950/[0.08] overflow-hidden">
                            <div
                              className={`h-full rounded-full bg-gradient-to-r ${item.barClass} ${
                                isOnline ? 'opacity-100' : 'opacity-30'
                              }`}
                              style={{ width: `${item.pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-200/80 flex items-center justify-between text-xs">
                  <span className="text-slate-500">Quick Action</span>
                  <button
                    type="button"
                    onClick={() => onSelectTab('users')}
                    className="font-semibold text-[#2557F4] hover:text-blue-700 cursor-pointer"
                  >
                    Manage All Users →
                  </button>
                </div>
              </section>
            </div>

            {/* Quick User Directory Preview inside Overview as well */}
            <UserManagementSection
              users={visibleUsers}
              totalUsersCount={dbState.managedUsers.length}
              searchQuery={searchQuery}
              planFilter={planFilter}
              onSearchChange={setSearchQuery}
              onPlanFilterChange={setPlanFilter}
              onOpenAddUser={() => setAddUserOpen(true)}
              onAddCredits={onAddUserCredits}
              onChangePlan={onChangeUserPlan}
              onToggleStatus={onToggleUserStatus}
              onRequestDelete={setPendingDeleteUser}
            />
          </div>
        )}

        {/* TAB: DEDICATED USER MANAGEMENT */}
        {activeTab === 'users' && (
          <UserManagementSection
            users={visibleUsers}
            totalUsersCount={dbState.managedUsers.length}
            searchQuery={searchQuery}
            planFilter={planFilter}
            onSearchChange={setSearchQuery}
            onPlanFilterChange={setPlanFilter}
            onOpenAddUser={() => setAddUserOpen(true)}
            onAddCredits={onAddUserCredits}
            onChangePlan={onChangeUserPlan}
            onToggleStatus={onToggleUserStatus}
            onRequestDelete={setPendingDeleteUser}
          />
        )}

        {/* TAB: MASTER SYSTEM SETTINGS */}
        {activeTab === 'controls' && (
          <div className="space-y-6">
            {/* Section Title Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-indigo-950/[0.08] pb-4">
              <div>
                <p className="text-xs font-semibold text-[#2557F4]">Control Plane Configuration</p>
                <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#0B1021]">
                  Master System{' '}
                  <span className="font-editorial italic font-semibold text-[#2557F4]">
                    Settings & Guardrails
                  </span>
                </h2>
              </div>
              <p className="text-xs text-slate-600 font-mono tabular-nums">
                Active policy sync · {dbState.auditLogs.length} audit records
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* 1. Global AI Model Routing */}
              <section className="lg:col-span-6 rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl p-6 space-y-4 shadow-[0_18px_45px_-18px_rgba(37,99,235,0.14)]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0B1021]">
                      Global AI Model Routing
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Disabling a model here immediately removes it from all User AI Studio dropdowns.
                    </p>
                  </div>
                  <Cpu className="w-5 h-5 text-[#2557F4] shrink-0" />
                </div>

                <div className="space-y-3 pt-1">
                  {dbState.models.map((model: AIModelConfig) => (
                    <div
                      key={model.id}
                      className="rounded-xl border border-indigo-950/[0.08] bg-[#F8FAFF]/90 p-4 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <p className="text-sm font-semibold text-[#0B1021]">{model.name}</p>
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {model.latencyMs}ms
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">{model.specialty}</p>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={model.enabled}
                        aria-label={`Toggle ${model.name}`}
                        onClick={() => onToggleModel(model.id)}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors ${
                          model.enabled
                            ? 'bg-emerald-500 border-emerald-600'
                            : 'bg-slate-200 border-slate-300'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                            model.enabled ? 'translate-x-5' : 'translate-x-0.5'
                          } mt-[1px]`}
                        />
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              {/* 2. Inference Quotas & Credit Economics */}
              <section className="lg:col-span-6 rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl p-6 shadow-[0_18px_45px_-18px_rgba(37,99,235,0.14)]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0B1021]">
                      Inference Quotas & Credit Economics
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Control token window caps, rate limits, and credit deductions across workspaces.
                    </p>
                  </div>
                  <Gauge className="w-5 h-5 text-[#2557F4] shrink-0" />
                </div>

                <form onSubmit={handleSaveQuotasSubmit} className="mt-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="admin-credit-cost" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Credits Per Studio Run
                      </label>
                      <input
                        id="admin-credit-cost"
                        type="number"
                        min={5}
                        max={500}
                        value={creditCostDraft}
                        onChange={(e) => setCreditCostDraft(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2 text-sm font-mono tabular-nums text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="admin-signup-credits" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Default Trial Credits
                      </label>
                      <input
                        id="admin-signup-credits"
                        type="number"
                        min={500}
                        max={100000}
                        step={500}
                        value={signupCreditsDraft}
                        onChange={(e) => setSignupCreditsDraft(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2 text-sm font-mono tabular-nums text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="admin-rpm-limit" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Global Rate Limit (req/min)
                      </label>
                      <input
                        id="admin-rpm-limit"
                        type="number"
                        min={30}
                        max={10000}
                        step={10}
                        value={rateLimitDraft}
                        onChange={(e) => setRateLimitDraft(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2 text-sm font-mono tabular-nums text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="admin-context-tokens" className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Max Context Window (tokens)
                      </label>
                      <input
                        id="admin-context-tokens"
                        type="number"
                        min={4000}
                        max={256000}
                        step={4000}
                        value={contextTokensDraft}
                        onChange={(e) => setContextTokensDraft(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2 text-sm font-mono tabular-nums text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="pt-1 flex items-center justify-between gap-3">
                    <span className="text-[11px] text-slate-500">
                      Applies immediately to AI Studio credit billing
                    </span>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2557F4] to-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shadow-sm shadow-blue-600/20"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Save Quota Settings
                    </button>
                  </div>
                </form>
              </section>

              {/* 3. Security, Privacy & Governance Guardrails */}
              <section className="lg:col-span-6 rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl p-6 space-y-4 shadow-[0_18px_45px_-18px_rgba(37,99,235,0.14)]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0B1021]">
                      Security & Governance Guardrails
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Enforce enterprise compliance, payload isolation, and authentication rules globally.
                    </p>
                  </div>
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                </div>

                <div className="space-y-3 pt-1">
                  {(
                    [
                      {
                        key: 'zeroPromptRetention' as const,
                        label: 'Zero Prompt Retention (SOC2 Isolation)',
                        desc: 'Strip prompt logs immediately after edge inference completes.',
                      },
                      {
                        key: 'piiRedaction' as const,
                        label: 'Automatic PII Tokenization',
                        desc: 'Mask email addresses, secrets, and payment IDs before dispatch.',
                      },
                      {
                        key: 'requireSignedWebhooks' as const,
                        label: 'HMAC-SHA256 Signed Webhooks',
                        desc: 'Require cryptographic signature headers on all outbound webhook deliveries.',
                      },
                      {
                        key: 'enforceSamlSso' as const,
                        label: 'Enforce Enterprise SAML SSO',
                        desc: 'Require SAML 2.0 identity federation for Enterprise tier logins.',
                      },
                      {
                        key: 'allowPublicSignups' as const,
                        label: 'Open Public Workspace Signups',
                        desc: 'Allow self-serve account provisioning from the public site.',
                      },
                    ]
                  ).map((policy) => {
                    const enabled = dbState.systemSettings[policy.key];
                    return (
                      <div
                        key={policy.key}
                        className="rounded-xl border border-indigo-950/[0.08] bg-[#F8FAFF]/90 p-3.5 flex items-center justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0B1021]">{policy.label}</p>
                          <p className="text-xs text-slate-600 mt-0.5">{policy.desc}</p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          aria-label={`Toggle ${policy.label}`}
                          onClick={() =>
                            onUpdateSystemSettings(
                              { [policy.key]: !enabled },
                              `${!enabled ? 'Enabled' : 'Disabled'} ${policy.label}.`,
                              'Security'
                            )
                          }
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors ${
                            enabled
                              ? 'bg-emerald-500 border-emerald-600'
                              : 'bg-slate-200 border-slate-300'
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                              enabled ? 'translate-x-5' : 'translate-x-0.5'
                            } mt-[1px]`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 4. Plan Pricing & Public Banner Controls */}
              <section className="lg:col-span-6 space-y-6">
                <div className="rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl p-6 shadow-[0_18px_45px_-18px_rgba(37,99,235,0.14)]">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#0B1021]">
                        Plan Tier Pricing Matrix
                      </h3>
                      <p className="text-xs text-slate-500 mt-1">
                        Adjust monthly subscription rates and annual discount reflected on the public site.
                      </p>
                    </div>
                    <Sliders className="w-5 h-5 text-[#2557F4] shrink-0" />
                  </div>

                  <form onSubmit={handleSavePricingSubmit} className="mt-5 space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label htmlFor="price-starter" className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Starter ($/mo)
                        </label>
                        <input
                          id="price-starter"
                          type="number"
                          min={9}
                          max={999}
                          value={starterPriceDraft}
                          onChange={(e) => setStarterPriceDraft(Number(e.target.value))}
                          className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3 py-2 text-sm font-mono tabular-nums text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="price-pro" className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Pro ($/mo)
                        </label>
                        <input
                          id="price-pro"
                          type="number"
                          min={19}
                          max={1999}
                          value={proPriceDraft}
                          onChange={(e) => setProPriceDraft(Number(e.target.value))}
                          className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3 py-2 text-sm font-mono tabular-nums text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="price-enterprise" className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Enterprise ($)
                        </label>
                        <input
                          id="price-enterprise"
                          type="number"
                          min={49}
                          max={4999}
                          value={enterprisePriceDraft}
                          onChange={(e) => setEnterprisePriceDraft(Number(e.target.value))}
                          className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3 py-2 text-sm font-mono tabular-nums text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="price-discount" className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Annual Off (%)
                        </label>
                        <input
                          id="price-discount"
                          type="number"
                          min={0}
                          max={60}
                          value={discountDraft}
                          onChange={(e) => setDiscountDraft(Number(e.target.value))}
                          className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3 py-2 text-sm font-mono tabular-nums text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        Annual preview: ${Math.round(starterPriceDraft * (1 - discountDraft / 100))}/mo · $
                        {Math.round(proPriceDraft * (1 - discountDraft / 100))}/mo · $
                        {Math.round(enterprisePriceDraft * (1 - discountDraft / 100))}/mo
                      </span>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2557F4] to-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shadow-sm shadow-blue-600/20"
                      >
                        <Save className="w-3.5 h-3.5" />
                        Apply Pricing Matrix
                      </button>
                    </div>
                  </form>
                </div>

                {/* Public Landing Controls */}
                <div className="rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl p-6 shadow-[0_18px_45px_-18px_rgba(37,99,235,0.14)]">
                  <h3 className="font-display text-lg font-bold text-[#0B1021]">
                    Public Landing Page Controls
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Updates propagate live to the announcement bar, telemetry widget, and maintenance banner.
                  </p>

                  <form onSubmit={handleSaveSystemSubmit} className="mt-4 space-y-3.5">
                    <div>
                      <label
                        htmlFor="admin-banner-input"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Top Announcement Bar Text
                      </label>
                      <input
                        id="admin-banner-input"
                        type="text"
                        value={bannerText}
                        onChange={(e) => setBannerText(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-xl border border-indigo-950/[0.08] bg-[#F8FAFF]/90 p-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#0B1021]">Maintenance Banner</p>
                          <p className="text-[11px] text-slate-500">Show cluster notice</p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={maintenanceChecked}
                          aria-label="Toggle Maintenance Mode Banner"
                          onClick={() => setMaintenanceChecked((v) => !v)}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors ${
                            maintenanceChecked
                              ? 'bg-amber-500 border-amber-600'
                              : 'bg-slate-200 border-slate-300'
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                              maintenanceChecked ? 'translate-x-5' : 'translate-x-0.5'
                            } mt-[1px]`}
                          />
                        </button>
                      </div>

                      <div className="rounded-xl border border-indigo-950/[0.08] bg-[#F8FAFF]/90 p-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#0B1021]">Live Telemetry Pulse</p>
                          <p className="text-[11px] text-slate-500">Animate hero metrics</p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={telemetryChecked}
                          aria-label="Toggle Live Telemetry Pulse"
                          onClick={() => setTelemetryChecked((v) => !v)}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors ${
                            telemetryChecked
                              ? 'bg-[#2557F4] border-blue-600'
                              : 'bg-slate-200 border-slate-300'
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                              telemetryChecked ? 'translate-x-5' : 'translate-x-0.5'
                            } mt-[1px]`}
                          />
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2557F4] to-[#4F46E5] px-5 py-2.5 text-xs font-semibold text-white hover:brightness-110 transition-all cursor-pointer shadow-sm shadow-blue-600/20"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Publish System Changes
                    </button>
                  </form>
                </div>
              </section>
            </div>

            {/* 5. Bottom Row: Admin Activity Audit Trail & Danger Zone */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <section className="lg:col-span-8 rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl overflow-hidden shadow-[0_18px_45px_-18px_rgba(37,99,235,0.14)]">
                <div className="p-5 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0B1021]">
                      Administrator Audit Trail
                    </h3>
                    <p className="text-xs text-slate-500">
                      Real-time immutable feed of configuration, security, and billing changes
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExportAuditJson}
                      disabled={dbState.auditLogs.length === 0}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-40"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export JSON
                    </button>
                    <button
                      type="button"
                      onClick={onClearAuditLogs}
                      disabled={dbState.auditLogs.length === 0}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-[#0B1021] cursor-pointer disabled:opacity-40"
                    >
                      Clear Log
                    </button>
                  </div>
                </div>

                {dbState.auditLogs.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    Audit log cleared. New admin configuration changes will appear here automatically.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200/70 max-h-64 overflow-y-auto">
                    {dbState.auditLogs.map((log) => (
                      <div key={log.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <span className="font-semibold text-[#2557F4] mr-2">[{log.category}]</span>
                          <span className="text-[#0B1021]">{log.action}</span>
                        </div>
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                          {log.timestamp} · {log.actor}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="lg:col-span-4 rounded-2xl border border-rose-200 bg-white/85 backdrop-blur-xl p-6 space-y-4 shadow-[0_18px_45px_-18px_rgba(37,99,235,0.14)]">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0B1021]">
                    Reset All Demo Data
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Restore seeded clients, credits, API keys, pricing overrides, security toggles, and banner defaults.
                  </p>
                </div>

                {!confirmingReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(true)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset All Demo Data
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmingReset(false)}
                      className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onResetAllDemoData();
                        setConfirmingReset(false);
                      }}
                      className="flex-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
                    >
                      Confirm Reset
                    </button>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </main>

      {/* Add New User Modal */}
      {addUserOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-user-title"
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/40 backdrop-blur-md p-3 sm:p-4 overflow-y-auto"
        >
          <div className="my-auto w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl border border-indigo-950/[0.1] bg-white/95 backdrop-blur-xl p-5 sm:p-6 shadow-[0_28px_70px_-18px_rgba(37,99,235,0.28)] text-[#0B1021]">
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-4">
              <h2 id="add-user-title" className="font-display text-lg font-bold text-[#0B1021]">
                Provision New Client Account
              </h2>
              <button
                type="button"
                onClick={() => setAddUserOpen(false)}
                aria-label="Close add user modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0B1021] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUserSubmit} className="mt-5 space-y-4">
              <div>
                <label htmlFor="new-user-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Full Name
                </label>
                <input
                  id="new-user-name"
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Nadia Al-Mansoor"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2 text-sm text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="new-user-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Work Email
                </label>
                <input
                  id="new-user-email"
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="nadia@horizon-ai.ae"
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2 text-sm text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="new-user-region" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Region
                  </label>
                  <input
                    id="new-user-region"
                    type="text"
                    value={newRegion}
                    onChange={(e) => setNewRegion(e.target.value)}
                    placeholder="Dubai, AE"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2 text-sm text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="new-user-plan" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Initial Plan
                  </label>
                  <select
                    id="new-user-plan"
                    value={newPlan}
                    onChange={(e) => setNewPlan(e.target.value as PlanTier)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3 py-2 text-sm text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
                  >
                    <option value="Starter">Starter</option>
                    <option value="Pro">Pro</option>
                    <option value="Enterprise">Enterprise</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setAddUserOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2557F4] to-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 cursor-pointer shadow-sm shadow-blue-600/20"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete User Confirmation Modal */}
      {pendingDeleteUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-user-title"
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/40 backdrop-blur-md p-3 sm:p-4 overflow-y-auto"
        >
          <div className="my-auto w-full max-w-sm max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl border border-rose-200 bg-white/95 backdrop-blur-xl p-5 sm:p-6 shadow-[0_28px_70px_-18px_rgba(37,99,235,0.28)] text-[#0B1021]">
            <h2 id="delete-user-title" className="font-display text-base font-bold text-[#0B1021]">
              Delete Client Account?
            </h2>
            <p className="mt-2 text-xs text-slate-600 leading-relaxed">
              Permanently remove <span className="text-[#0B1021] font-semibold">{pendingDeleteUser.name}</span> ({pendingDeleteUser.email}) from the tenant directory.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingDeleteUser(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteUser(pendingDeleteUser.id);
                  setPendingDeleteUser(null);
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface UserManagementSectionProps {
  users: ManagedUser[];
  totalUsersCount: number;
  searchQuery: string;
  planFilter: 'All' | PlanTier;
  onSearchChange: (val: string) => void;
  onPlanFilterChange: (val: 'All' | PlanTier) => void;
  onOpenAddUser: () => void;
  onAddCredits: (userId: string, amount: number) => void;
  onChangePlan: (userId: string, plan: PlanTier) => void;
  onToggleStatus: (userId: string) => void;
  onRequestDelete: (user: ManagedUser) => void;
}

function UserManagementSection({
  users,
  totalUsersCount,
  searchQuery,
  planFilter,
  onSearchChange,
  onPlanFilterChange,
  onOpenAddUser,
  onAddCredits,
  onChangePlan,
  onToggleStatus,
  onRequestDelete,
}: UserManagementSectionProps) {
  return (
    <section className="rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl overflow-hidden shadow-[0_18px_45px_-18px_rgba(37,99,235,0.14)]">
      <div className="p-5 border-b border-slate-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0B1021]">
            Client Directory & Credit Control
          </h2>
          <p className="text-xs text-slate-500 tabular-nums">
            Showing {users.length} of {totalUsersCount} managed enterprise tenants
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-64 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Search managed users"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name, email, or city..."
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-9 pr-3 py-2 text-xs text-[#0B1021] placeholder:text-slate-400 focus:border-[#2557F4] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter users by plan"
            value={planFilter}
            onChange={(e) => onPlanFilterChange(e.target.value as 'All' | PlanTier)}
            className="rounded-xl border border-slate-200 bg-[#F8FAFF] px-3 py-2 text-xs font-medium text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
          >
            <option value="All">All Plans</option>
            <option value="Starter">Starter</option>
            <option value="Pro">Pro</option>
            <option value="Enterprise">Enterprise</option>
          </select>

          <button
            type="button"
            onClick={onOpenAddUser}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2557F4] to-[#4F46E5] px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shadow-sm shadow-blue-600/20"
          >
            <Plus className="w-3.5 h-3.5" />
            Add New User
          </button>
        </div>
      </div>

      {users.length === 0 ? (
        <div className="p-12 text-center space-y-3">
          <p className="text-sm text-slate-500">No client accounts match your current filter.</p>
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              onPlanFilterChange('All');
            }}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200/80 bg-[#F4F7FF]/90 text-slate-500">
              <tr>
                <th className="py-3 px-5 font-semibold">Client</th>
                <th className="py-3 px-4 font-semibold">Plan</th>
                <th className="py-3 px-4 font-semibold text-right">Credits</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Total Spent</th>
                <th className="py-3 px-5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {users.map((user) => (
                <tr key={user.id} className="hover:bg-blue-50/40 transition-colors">
                  <td className="py-3.5 px-5">
                    <p className="font-semibold text-[#0B1021] whitespace-nowrap">{user.name}</p>
                    <p className="text-[11px] text-slate-500 whitespace-nowrap">
                      {user.email} · {user.region}
                    </p>
                  </td>
                  <td className="py-3.5 px-4">
                    <select
                      aria-label={`Change plan for ${user.name}`}
                      value={user.plan}
                      onChange={(e) => onChangePlan(user.id, e.target.value as PlanTier)}
                      className="rounded-lg border border-slate-200 bg-[#F8FAFF] px-2.5 py-1 text-xs font-medium text-[#0B1021] focus:border-[#2557F4] focus:outline-none cursor-pointer"
                    >
                      <option value="Starter">Starter</option>
                      <option value="Pro">Pro</option>
                      <option value="Enterprise">Enterprise</option>
                    </select>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[#2557F4] whitespace-nowrap">
                    {user.credits.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        user.status === 'Active'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {user.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-slate-700 whitespace-nowrap">
                    ${user.totalSpent.toLocaleString()}
                  </td>
                  <td className="py-3.5 px-5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onAddCredits(user.id, 500)}
                        className="rounded-lg border border-blue-200 bg-[#EEF3FF] px-2.5 py-1 text-[11px] font-semibold text-[#2557F4] hover:bg-blue-100 cursor-pointer"
                      >
                        +500 Credits
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleStatus(user.id)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                          user.status === 'Active'
                            ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        {user.status === 'Active' ? (
                          <>
                            <UserX className="w-3 h-3" />
                            Suspend
                          </>
                        ) : (
                          <>
                            <UserCheck className="w-3 h-3" />
                            Activate
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDelete(user)}
                        aria-label={`Delete user ${user.name}`}
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
