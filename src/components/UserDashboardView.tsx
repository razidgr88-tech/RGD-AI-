import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  CreditCard,
  Download,
  Eye,
  FileText,
  History,
  Key,
  LayoutDashboard,
  LogOut,
  Menu,
  Play,
  Plus,
  Save,
  Search,
  Settings,
  Sliders,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type {
  AIModelConfig,
  ApiKeyItem,
  BillingCycle,
  GenerationItem,
  PlanPricingMap,
  PlanTier,
  StudioLength,
  StudioTone,
  StudioTool,
  UserTab,
  WorkspaceUserProfile,
} from '../types/rgd';
import {
  PERSONA_ROLES,
  PLAN_CATALOG,
  buildGenerationRecord,
  canRunGeneration,
  countWords,
  estimateTokens,
  getPlanPrice,
} from '../utils/rgdEngine';
import { RgdLogo } from './RgdLogo';
import { PeriwinkleBackdrop } from './PeriwinkleBackdrop';

interface UserDashboardViewProps {
  activeTab: UserTab;
  onSelectTab: (tab: UserTab) => void;
  userProfile: WorkspaceUserProfile;
  generations: GenerationItem[];
  apiKeys: ApiKeyItem[];
  models: AIModelConfig[];
  creditCostPerRun: number;
  planPrices: PlanPricingMap;
  annualDiscountPct: number;
  onBackToLanding: () => void;
  onRunStudioGeneration: (record: GenerationItem) => void;
  onDeleteGeneration: (id: string) => void;
  onCreateApiKey: (name: string) => void;
  onRevokeApiKey: (id: string) => void;
  onTopUpDemoCredits: () => void;
  onSelectPlanUpgrade: (tier: PlanTier, cycle: BillingCycle) => void;
  onUpdateUserProfile: (patch: Partial<WorkspaceUserProfile>) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

const STUDIO_TOOLS: StudioTool[] = [
  'Blog Post',
  'Landing Page Copy',
  'Code Architect',
  'Ad Script',
];

const STUDIO_TONES: StudioTone[] = ['Professional', 'Bold', 'Technical'];
const STUDIO_LENGTHS: StudioLength[] = ['Concise', 'Standard', 'Comprehensive'];

const NAV_ITEMS: { id: UserTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'studio', label: 'AI Studio', icon: Sparkles },
  { id: 'history', label: 'Generation History', icon: History },
  { id: 'apikeys', label: 'API Keys', icon: Key },
  { id: 'billing', label: 'Billing & Credits', icon: CreditCard },
  { id: 'settings', label: 'Workspace Settings', icon: Settings },
];

export function UserDashboardView({
  activeTab,
  onSelectTab,
  userProfile,
  generations,
  apiKeys,
  models,
  creditCostPerRun,
  planPrices,
  annualDiscountPct,
  onBackToLanding,
  onRunStudioGeneration,
  onDeleteGeneration,
  onCreateApiKey,
  onRevokeApiKey,
  onTopUpDemoCredits,
  onSelectPlanUpgrade,
  onUpdateUserProfile,
  onNotify,
}: UserDashboardViewProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const enabledModels = useMemo(() => models.filter((m) => m.enabled), [models]);

  // AI Studio controls
  const [selectedTool, setSelectedTool] = useState<StudioTool>('Landing Page Copy');
  const [selectedModel, setSelectedModel] = useState<string>(
    enabledModels[0]?.name ?? ''
  );
  const [selectedTone, setSelectedTone] = useState<StudioTone>('Professional');
  const [selectedLength, setSelectedLength] = useState<StudioLength>('Standard');
  const [temperature, setTemperature] = useState<number>(0.6);
  const [studioPrompt, setStudioPrompt] = useState<string>(
    'Launch announcement and conversion hero copy for an automated enterprise data warehouse optimizer.'
  );
  const [studioOutput, setStudioOutput] = useState<string>('');
  const [studioTokensUsed, setStudioTokensUsed] = useState<number | null>(null);
  const [studioStreaming, setStudioStreaming] = useState(false);
  const [savedCurrentOutput, setSavedCurrentOutput] = useState(false);
  const isMountedRef = useRef(true);

  // History search & view modal
  const [historyQuery, setHistoryQuery] = useState('');
  const [viewingGeneration, setViewingGeneration] = useState<GenerationItem | null>(null);

  // API keys form
  const [newKeyName, setNewKeyName] = useState('');

  // Billing toggle
  const [billingCycle, setBillingCycle] = useState<BillingCycle>(userProfile.billingCycle);

  // Workspace Settings form
  const [settingsName, setSettingsName] = useState(userProfile.name);
  const [settingsRole, setSettingsRole] = useState(userProfile.role);
  const [settingsCompany, setSettingsCompany] = useState(userProfile.company);
  const [settingsBrandVoice, setSettingsBrandVoice] = useState(userProfile.brandVoice);
  const [settingsWebhook, setSettingsWebhook] = useState(userProfile.webhookUrl);

  useEffect(() => {
    setSettingsName(userProfile.name);
    setSettingsRole(userProfile.role);
    setSettingsCompany(userProfile.company);
    setSettingsBrandVoice(userProfile.brandVoice);
    setSettingsWebhook(userProfile.webhookUrl);
    setBillingCycle(userProfile.billingCycle);
  }, [userProfile]);

  useEffect(() => {
    if (enabledModels.length > 0 && !enabledModels.some((m) => m.name === selectedModel)) {
      setSelectedModel(enabledModels[0].name);
    } else if (enabledModels.length === 0) {
      setSelectedModel('');
    }
  }, [enabledModels, selectedModel]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const creditPct = Math.min(
    100,
    Math.max(0, Math.round((userProfile.creditsRemaining / Math.max(1, userProfile.creditsTotal)) * 100))
  );

  const filteredGenerations = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return generations;
    return generations.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.tool.toLowerCase().includes(q) ||
        g.prompt.toLowerCase().includes(q) ||
        g.model.toLowerCase().includes(q)
    );
  }, [generations, historyQuery]);

  const handleQuickLaunchTool = (tool: StudioTool) => {
    setSelectedTool(tool);
    onSelectTab('studio');
  };

  const handleGenerateStudio = async () => {
    if (enabledModels.length === 0 || !selectedModel) {
      onNotify('error', 'No active models available', 'An administrator has temporarily paused inference models.');
      return;
    }
    if (!studioPrompt.trim()) {
      onNotify('error', 'Prompt cannot be empty', 'Describe what you want the studio to generate.');
      return;
    }
    if (!canRunGeneration(userProfile.creditsRemaining, creditCostPerRun)) {
      onNotify(
        'error',
        'Insufficient neural credits',
        `Each generation requires ${creditCostPerRun} credits. Top up in Billing & Credits.`
      );
      return;
    }

    setStudioOutput('');
    setStudioTokensUsed(null);
    setStudioStreaming(true);
    setSavedCurrentOutput(false);

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: selectedModel,
          tool: selectedTool,
          tone: selectedTone,
          length: selectedLength,
          temperature,
          prompt: studioPrompt,
          brandVoice: userProfile.brandVoice,
          userRole: userProfile.role,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        text?: string;
        tokensUsed?: number;
        error?: string;
      };

      if (!response.ok || !payload.text) {
        throw new Error(payload.error || `AI request failed (${response.status}).`);
      }

      if (!isMountedRef.current) return;

      const generatedText = payload.text;
      const reportedTokens =
        typeof payload.tokensUsed === 'number' && payload.tokensUsed > 0
          ? payload.tokensUsed
          : undefined;

      setStudioOutput(generatedText);
      setStudioTokensUsed(reportedTokens ?? null);

      const record = buildGenerationRecord({
        tool: selectedTool,
        model: selectedModel,
        tone: selectedTone,
        prompt: studioPrompt,
        output: generatedText,
        tokensUsed: reportedTokens,
      });
      onRunStudioGeneration(record);
      setSavedCurrentOutput(true);
    } catch (err) {
      if (!isMountedRef.current) return;
      const message =
        err instanceof Error ? err.message : 'Unable to reach AI generation service.';
      onNotify('error', 'Generation failed', message);
    } finally {
      if (isMountedRef.current) {
        setStudioStreaming(false);
      }
    }
  };

  const handleManualSaveSnapshot = () => {
    if (!studioOutput.trim()) return;
    if (savedCurrentOutput) {
      onNotify('info', 'Already saved', 'This generation is already stored in your Generation History.');
      return;
    }
    const record = buildGenerationRecord({
      tool: selectedTool,
      model: selectedModel || 'RGD-Ultra v4',
      tone: selectedTone,
      prompt: studioPrompt,
      output: studioOutput,
      tokensUsed: studioTokensUsed ?? undefined,
    });
    onRunStudioGeneration(record);
    setSavedCurrentOutput(true);
  };

  const handleCopyText = async (text: string, label = 'Output') => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      onNotify('success', `${label} copied`, 'Copied cleanly to clipboard.');
    } catch {
      onNotify('info', `${label} ready`, 'Select the text manually if clipboard permission is blocked.');
    }
  };

  const handleDownloadMarkdown = (content: string, filename = 'rgd-ai-output.md') => {
    if (!content) return;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('success', 'Markdown downloaded', `Saved as ${filename}`);
  };

  const handleCreateKeySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) {
      onNotify('error', 'Key name required', 'Enter a descriptive label for your API key.');
      return;
    }
    onCreateApiKey(newKeyName.trim());
    setNewKeyName('');
  };

  const handleSaveSettingsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsName.trim()) {
      onNotify('error', 'Display name required', 'Enter your workspace name.');
      return;
    }
    if (!settingsRole.trim()) {
      onNotify('error', 'Role required', 'Select your role or persona.');
      return;
    }
    onUpdateUserProfile({
      name: settingsName.trim(),
      role: settingsRole.trim(),
      company: settingsCompany.trim(),
      brandVoice: settingsBrandVoice.trim(),
      webhookUrl: settingsWebhook.trim(),
    });
  };

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between">
      <div>
        <div className="h-16 px-4 flex items-center justify-between border-b border-indigo-950/[0.08]">
          <RgdLogo compact={sidebarCollapsed} variant="light" />
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#0B1021] transition-colors cursor-pointer"
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        <nav aria-label="User workspace navigation" className="p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  setMobileDrawerOpen(false);
                }}
                title={sidebarCollapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-[#2557F4]/12 to-[#4F46E5]/10 text-[#1E40AF] border border-blue-500/30 shadow-2xs'
                    : 'text-slate-600 hover:bg-white/70 hover:text-[#0B1021] border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#2557F4]' : 'text-slate-400'}`} />
                {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-3 border-t border-indigo-950/[0.08] space-y-2">
        {!sidebarCollapsed && (
          <div className="rounded-xl border border-indigo-950/[0.08] bg-[#F4F7FF]/90 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Plan</span>
              <span className="font-semibold text-[#2557F4]">{userProfile.plan}</span>
            </div>
            <p className="mt-1 font-mono text-xs font-semibold text-[#0B1021] tabular-nums">
              {userProfile.creditsRemaining.toLocaleString()} credits left
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={onBackToLanding}
          className="w-full flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white/80 px-3 py-2.5 text-xs font-medium text-slate-700 hover:bg-white hover:text-[#0B1021] transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-4 h-4 shrink-0 text-slate-400" />
          {!sidebarCollapsed && <span>Log Out / Back to Home</span>}
        </button>
        {!sidebarCollapsed && (
          <div className="rounded-lg border border-indigo-950/[0.06] bg-[#F4F7FF]/70 px-2.5 py-1.5 text-center text-[11px] font-medium text-slate-500">
            Designed &amp; Engineered by Razi
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFF] text-[#0B1021] relative overflow-x-hidden flex">
      <PeriwinkleBackdrop />

      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`relative z-20 hidden lg:flex flex-col shrink-0 border-r border-indigo-950/[0.08] bg-white/75 backdrop-blur-xl transition-all duration-200 ${
          sidebarCollapsed ? 'w-[74px]' : 'w-64'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 w-68 max-w-[85vw] bg-white/95 backdrop-blur-xl border-r border-indigo-950/[0.08] h-full flex flex-col">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        {/* Top Workspace Header */}
        <header className="h-16 border-b border-indigo-950/[0.08] bg-white/75 backdrop-blur-xl px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open workspace navigation"
              className="lg:hidden rounded-lg border border-slate-200 bg-white/80 p-2 text-slate-700 hover:text-[#0B1021]"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline">Workspace</span>
              <span className="text-slate-400 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-[#0B1021] truncate">
                {NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Overview'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-2 rounded-xl border border-indigo-950/[0.08] bg-white/90 px-3 py-1.5 text-xs shadow-2xs">
              <Zap className="w-3.5 h-3.5 text-[#2557F4]" />
              <span className="font-mono tabular-nums font-semibold text-[#0B1021]">
                {userProfile.creditsRemaining.toLocaleString()}
              </span>
              <span className="text-slate-500">credits</span>
            </div>
            <button
              type="button"
              onClick={onBackToLanding}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-white hover:text-[#0B1021] transition-colors whitespace-nowrap cursor-pointer shadow-2xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Public Site
            </button>
          </div>
        </header>

        {/* Active Tab Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <>
              <section className="rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-[0_18px_45px_-18px_rgba(37,99,235,0.14)]">
                <div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <h2 className="font-display text-2xl font-bold text-[#0B1021] tracking-tight">
                      Welcome back,{' '}
                      <span className="font-editorial italic font-semibold text-[#2557F4]">
                        {userProfile.name || 'Builder'}
                      </span>
                    </h2>
                    <span className="rounded-lg border border-blue-200 bg-[#EEF3FF] px-2.5 py-0.5 text-xs font-semibold text-[#2557F4]">
                      {PLAN_CATALOG[userProfile.plan].name} Plan
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-600">
                    {[userProfile.role, userProfile.company].filter(Boolean).join(' · ') ||
                      'Personalize your role inside Workspace Settings'}
                  </p>
                </div>

                <div className="w-full md:w-80 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 font-medium">Neural Credits Balance</span>
                    <span className="font-mono tabular-nums text-[#0B1021] font-semibold">
                      {userProfile.creditsRemaining.toLocaleString()} / {userProfile.creditsTotal.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#EEF3FF] border border-indigo-950/[0.08] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#2557F4] to-[#4F46E5] transition-all duration-300"
                      style={{ width: `${creditPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="tabular-nums">{creditPct}% remaining</span>
                    <button
                      type="button"
                      onClick={() => onSelectTab('billing')}
                      className="text-[#2557F4] hover:text-blue-700 font-semibold cursor-pointer"
                    >
                      Manage Billing
                    </button>
                  </div>
                </div>
              </section>

              {/* 3 Quick-Start Cards */}
              <section>
                <h3 className="text-sm font-semibold text-[#0B1021] mb-3">Quick-Start Neural Workflows</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    {
                      tool: 'Blog Post' as StudioTool,
                      title: 'Technical Blog Architect',
                      desc: 'Generate structured thought-leadership briefs with SEO outlines.',
                      icon: FileText,
                    },
                    {
                      tool: 'Landing Page Copy' as StudioTool,
                      title: 'Conversion Landing Copy',
                      desc: 'Synthesize hero headlines, value pillars, and objection-handling copy.',
                      icon: Sparkles,
                    },
                    {
                      tool: 'Code Architect' as StudioTool,
                      title: 'TypeScript & API Builder',
                      desc: 'Scaffold production hooks, workers, and typed integration pipelines.',
                      icon: Code2,
                    },
                  ].map((card) => {
                    const Icon = card.icon;
                    return (
                      <button
                        key={card.tool}
                        type="button"
                        onClick={() => handleQuickLaunchTool(card.tool)}
                        className="text-left rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl p-5 hover:border-blue-400/50 hover:bg-white transition-all cursor-pointer group shadow-[0_12px_32px_-16px_rgba(37,99,235,0.12)]"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-200/70 bg-[#EEF3FF] text-[#2557F4]">
                            <Icon className="w-4 h-4" />
                          </div>
                          <span className="text-xs font-medium text-slate-500 group-hover:text-[#2557F4] transition-colors">
                            Open Studio →
                          </span>
                        </div>
                        <h4 className="mt-4 font-display text-base font-bold text-[#0B1021]">
                          {card.title}
                        </h4>
                        <p className="mt-1 text-xs text-slate-600 leading-relaxed">{card.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Recent Generations Table */}
              <section className="rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl overflow-hidden shadow-[0_18px_45px_-18px_rgba(37,99,235,0.14)]">
                <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between gap-4">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0B1021]">Recent Generations</h3>
                    <p className="text-xs text-slate-500">Latest 5 runs saved to your workspace history</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectTab('history')}
                    className="text-xs font-semibold text-[#2557F4] hover:text-blue-700 cursor-pointer whitespace-nowrap"
                  >
                    View All ({generations.length})
                  </button>
                </div>

                {generations.length === 0 ? (
                  <div className="p-10 text-center space-y-3">
                    <p className="text-sm text-slate-500">No generations yet.</p>
                    <button
                      type="button"
                      onClick={() => onSelectTab('studio')}
                      className="rounded-xl bg-gradient-to-r from-[#2557F4] to-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 cursor-pointer"
                    >
                      Launch AI Studio
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200/80 text-slate-500 bg-[#F4F7FF]/90">
                        <tr>
                          <th className="py-3 px-5 font-semibold">Title</th>
                          <th className="py-3 px-4 font-semibold">Tool</th>
                          <th className="py-3 px-4 font-semibold">Model</th>
                          <th className="py-3 px-4 font-semibold text-right">Words</th>
                          <th className="py-3 px-4 font-semibold">Created</th>
                          <th className="py-3 px-5 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70">
                        {generations.slice(0, 5).map((item) => (
                          <tr key={item.id} className="hover:bg-blue-50/40 transition-colors">
                            <td className="py-3 px-5 font-semibold text-[#0B1021] max-w-[240px] truncate">
                              {item.title}
                            </td>
                            <td className="py-3 px-4 text-slate-700 whitespace-nowrap">{item.tool}</td>
                            <td className="py-3 px-4 text-[#2557F4] font-medium whitespace-nowrap">{item.model}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                              {item.wordCount}
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                              {item.createdAt}
                            </td>
                            <td className="py-3 px-5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setViewingGeneration(item)}
                                aria-label={`Inspect "${item.title}"`}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0B1021] cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                View
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {/* TAB 2: AI STUDIO */}
          {activeTab === 'studio' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Controls */}
              <div className="lg:col-span-5 rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl p-5 space-y-4 shadow-[0_18px_45px_-18px_rgba(37,99,235,0.14)]">
                <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-[#2557F4]" />
                    <h2 className="font-display text-base font-bold text-[#0B1021]">Studio Parameters</h2>
                  </div>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {creditCostPerRun} credits / run
                  </span>
                </div>

                <div>
                  <label htmlFor="studio-model" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Active Neural Model
                  </label>
                  <select
                    id="studio-model"
                    value={selectedModel}
                    onChange={(e) => setSelectedModel(e.target.value)}
                    disabled={enabledModels.length === 0}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3 py-2 text-sm text-[#0B1021] focus:border-[#2557F4] focus:outline-none disabled:opacity-50"
                  >
                    {enabledModels.length === 0 ? (
                      <option value="">No models enabled by administrator</option>
                    ) : (
                      enabledModels.map((m) => (
                        <option key={m.id} value={m.name}>
                          {m.name} ({m.latencyMs}ms)
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="studio-tool" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Workflow Tool
                    </label>
                    <select
                      id="studio-tool"
                      value={selectedTool}
                      onChange={(e) => setSelectedTool(e.target.value as StudioTool)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3 py-2 text-sm text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
                    >
                      {STUDIO_TOOLS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="studio-tone" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Voice Tone
                    </label>
                    <select
                      id="studio-tone"
                      value={selectedTone}
                      onChange={(e) => setSelectedTone(e.target.value as StudioTone)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3 py-2 text-sm text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
                    >
                      {STUDIO_TONES.map((tone) => (
                        <option key={tone} value={tone}>
                          {tone}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1.5">Output Length</span>
                  <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-[#F4F7FF] p-1">
                    {STUDIO_LENGTHS.map((len) => (
                      <button
                        key={len}
                        type="button"
                        onClick={() => setSelectedLength(len)}
                        className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          selectedLength === len
                            ? 'bg-gradient-to-r from-[#2557F4] to-[#4F46E5] text-white shadow-xs'
                            : 'text-slate-600 hover:text-[#0B1021]'
                        }`}
                      >
                        {len}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <label htmlFor="studio-temp" className="font-semibold text-slate-700">
                      Creativity Temperature
                    </label>
                    <span className="font-mono tabular-nums font-semibold text-[#2557F4]">{temperature.toFixed(1)}</span>
                  </div>
                  <input
                    id="studio-temp"
                    type="range"
                    min="0.1"
                    max="1.0"
                    step="0.1"
                    value={temperature}
                    onChange={(e) => setTemperature(parseFloat(e.target.value))}
                    className="w-full accent-[#2557F4] cursor-pointer"
                  />
                </div>

                <div>
                  <label htmlFor="studio-prompt" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Prompt Brief
                  </label>
                  <textarea
                    id="studio-prompt"
                    rows={5}
                    value={studioPrompt}
                    onChange={(e) => setStudioPrompt(e.target.value)}
                    placeholder="Enter your objective, target audience, or technical requirements..."
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] p-3 text-sm text-[#0B1021] placeholder:text-slate-400 focus:border-[#2557F4] focus:outline-none resize-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleGenerateStudio}
                  disabled={studioStreaming || enabledModels.length === 0}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2557F4] to-[#4F46E5] px-4 py-2.5 text-sm font-semibold text-white hover:brightness-110 transition-all cursor-pointer shadow-md shadow-blue-600/20 disabled:opacity-50"
                >
                  <Play className="w-4 h-4" />
                  {studioStreaming ? 'Synthesizing...' : `Generate (-${creditCostPerRun} Credits)`}
                </button>
              </div>

              {/* Right Output Canvas */}
              <div className="lg:col-span-7 rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl p-5 flex flex-col min-h-[520px] shadow-[0_18px_45px_-18px_rgba(37,99,235,0.14)]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-3.5">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#0B1021]">Output Canvas</h2>
                    <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                      {countWords(studioOutput)} words ·{' '}
                      {studioTokensUsed ?? (studioOutput ? estimateTokens(studioOutput) : 0)} tokens
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyText(studioOutput, 'Studio output')}
                      disabled={!studioOutput}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0B1021] cursor-pointer disabled:opacity-40"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadMarkdown(studioOutput, `${selectedTool.toLowerCase().replace(/\s+/g, '-')}.md`)}
                      disabled={!studioOutput}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-[#0B1021] cursor-pointer disabled:opacity-40"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download .MD
                    </button>
                    <button
                      type="button"
                      onClick={handleManualSaveSnapshot}
                      disabled={!studioOutput || studioStreaming}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-[#EEF3FF] px-3 py-1.5 text-xs font-semibold text-[#2557F4] hover:bg-blue-100 cursor-pointer disabled:opacity-40"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {savedCurrentOutput ? 'Saved' : 'Save'}
                    </button>
                  </div>
                </div>

                <div className="flex-1 mt-4 rounded-xl border border-slate-800/40 bg-[#0B1021] p-4 overflow-auto">
                  {studioOutput ? (
                    <pre className="whitespace-pre-wrap break-words font-mono text-xs sm:text-[13px] leading-relaxed text-slate-100">
                      {studioOutput}
                    </pre>
                  ) : (
                    <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center px-4">
                      <Sparkles className="w-7 h-7 text-blue-400/80 mb-3" />
                      <p className="text-sm font-medium text-slate-200">Ready to synthesize</p>
                      <p className="mt-1 text-xs text-slate-400 max-w-sm">
                        Select a model, configure tone and creativity on the left, and click Generate to stream output and auto-save to history.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: GENERATION HISTORY */}
          {activeTab === 'history' && (
            <section className="rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl overflow-hidden shadow-[0_18px_45px_-18px_rgba(37,99,235,0.14)]">
              <div className="p-5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B1021]">Generation History</h2>
                  <p className="text-xs text-slate-500">
                    {generations.length} saved outputs persisted in your workspace
                  </p>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    aria-label="Search generation history"
                    value={historyQuery}
                    onChange={(e) => setHistoryQuery(e.target.value)}
                    placeholder="Search title, tool, or model..."
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-9 pr-3 py-2 text-xs text-[#0B1021] placeholder:text-slate-400 focus:border-[#2557F4] focus:outline-none"
                  />
                </div>
              </div>

              {filteredGenerations.length === 0 ? (
                <div className="p-12 text-center space-y-3">
                  <p className="text-sm text-slate-500">
                    {historyQuery ? `No generations match "${historyQuery}".` : 'Your generation history is empty.'}
                  </p>
                  {historyQuery ? (
                    <button
                      type="button"
                      onClick={() => setHistoryQuery('')}
                      className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Clear Search
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectTab('studio')}
                      className="rounded-xl bg-gradient-to-r from-[#2557F4] to-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 cursor-pointer"
                    >
                      Create First Generation
                    </button>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-slate-200/70">
                  {filteredGenerations.map((item) => (
                    <div
                      key={item.id}
                      className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-blue-50/35 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h3 className="font-display text-sm font-bold text-[#0B1021] truncate">
                            {item.title}
                          </h3>
                          <span className="text-xs text-slate-400">·</span>
                          <span className="text-xs font-medium text-[#2557F4]">{item.tool}</span>
                          <span className="text-xs text-slate-400">·</span>
                          <span className="text-xs text-slate-600">{item.model}</span>
                        </div>
                        <p className="text-xs text-slate-600 line-clamp-1">{item.prompt}</p>
                        <p className="text-[11px] font-mono tabular-nums text-slate-500">
                          {item.createdAt} · {item.wordCount} words · {item.tokensUsed} tokens
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setViewingGeneration(item)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View Full
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyText(item.output, item.title)}
                          aria-label={`Copy output for "${item.title}"`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteGeneration(item.id)}
                          aria-label={`Delete "${item.title}"`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 4: API KEYS */}
          {activeTab === 'apikeys' && (
            <div className="space-y-6">
              <section className="rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl p-5 shadow-[0_18px_45px_-18px_rgba(37,99,235,0.14)]">
                <h2 className="font-display text-lg font-bold text-[#0B1021]">Create New Secret Key</h2>
                <p className="text-xs text-slate-600 mt-1">
                  Use secret keys to authenticate server-side requests against the RGD Edge Gateway.
                </p>

                <form onSubmit={handleCreateKeySubmit} className="mt-4 flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    aria-label="New API key name"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    placeholder="e.g. Production Worker Cluster"
                    className="flex-1 rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#0B1021] placeholder:text-slate-400 focus:border-[#2557F4] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2557F4] to-[#4F46E5] px-5 py-2.5 text-xs font-semibold text-white hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shadow-md shadow-blue-600/20"
                  >
                    <Plus className="w-4 h-4" />
                    Create New Secret Key
                  </button>
                </form>
              </section>

              <section className="rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl overflow-hidden shadow-[0_18px_45px_-18px_rgba(37,99,235,0.14)]">
                <div className="px-5 py-4 border-b border-slate-200/80">
                  <h3 className="font-display text-base font-bold text-[#0B1021]">Active Secret Keys</h3>
                </div>

                {apiKeys.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    No active API keys. Create one above to authenticate requests.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200/70">
                    {apiKeys.map((k) => (
                      <div
                        key={k.id}
                        className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <p className="text-sm font-semibold text-[#0B1021]">{k.name}</p>
                          <p className="font-mono text-xs text-[#2557F4] font-medium truncate">{k.key}</p>
                          <p className="text-xs text-slate-500 font-mono tabular-nums">
                            Created {k.createdAt} · Last used {k.lastUsed}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleCopyText(k.key, `API key "${k.name}"`)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            Copy Key
                          </button>
                          <button
                            type="button"
                            onClick={() => onRevokeApiKey(k.id)}
                            aria-label={`Revoke API key "${k.name}"`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Revoke
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 5: BILLING & CREDITS */}
          {activeTab === 'billing' && (
            <div className="space-y-6">
              <section className="rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-[0_18px_45px_-18px_rgba(37,99,235,0.14)]">
                <div>
                  <p className="text-xs font-semibold text-[#2557F4]">Active Subscription</p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-[#0B1021]">
                    {PLAN_CATALOG[userProfile.plan].name} Plan
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 font-mono tabular-nums">
                    {userProfile.creditsRemaining.toLocaleString()} / {userProfile.creditsTotal.toLocaleString()} Neural Credits available
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onTopUpDemoCredits}
                  className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-[#EEF3FF] px-4 py-2.5 text-xs font-semibold text-[#2557F4] hover:bg-blue-100 transition-colors cursor-pointer whitespace-nowrap self-start md:self-auto"
                >
                  <Plus className="w-4 h-4" />
                  +1,000 Top-Up Credits (Demo)
                </button>
              </section>

              <div className="flex items-center justify-between gap-4">
                <h3 className="font-display text-base font-bold text-[#0B1021]">Available Plans</h3>
                <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white/90 p-1 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setBillingCycle('monthly')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      billingCycle === 'monthly' ? 'bg-[#0B1021] text-white' : 'text-slate-600'
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle('annual')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      billingCycle === 'annual'
                        ? 'bg-gradient-to-r from-[#2557F4] to-[#4F46E5] text-white'
                        : 'text-slate-600'
                    }`}
                  >
                    Annual (Save {annualDiscountPct}%)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {(['Starter', 'Pro', 'Enterprise'] as PlanTier[]).map((tier) => {
                  const plan = PLAN_CATALOG[tier];
                  const price = getPlanPrice(tier, billingCycle, planPrices, annualDiscountPct);
                  const isActive = userProfile.plan === tier;

                  return (
                    <div
                      key={tier}
                      className={`rounded-2xl p-5 flex flex-col justify-between bg-white/85 backdrop-blur-xl ${
                        isActive
                          ? 'border-2 border-[#2557F4] shadow-[0_20px_45px_-16px_rgba(37,99,235,0.22)]'
                          : 'border border-indigo-950/[0.09] shadow-[0_12px_32px_-16px_rgba(37,99,235,0.10)]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <h4 className="font-display text-lg font-bold text-[#0B1021]">{plan.name}</h4>
                          {isActive && (
                            <span className="text-xs font-semibold text-[#2557F4]">Current</span>
                          )}
                        </div>
                        <p className="mt-2 font-display text-3xl font-extrabold text-[#0B1021] tabular-nums">
                          ${price}
                          <span className="text-xs font-normal text-slate-500"> / mo</span>
                        </p>
                        <p className="mt-1 text-xs text-slate-500 tabular-nums">
                          {plan.creditsIncluded.toLocaleString()} credits · {plan.rateLimit}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectPlanUpgrade(tier, billingCycle)}
                        className="mt-6 w-full rounded-xl bg-gradient-to-r from-[#2557F4] to-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 transition-all cursor-pointer shadow-sm shadow-blue-600/20"
                      >
                        {isActive ? 'Renew / Add Credits' : `Upgrade to ${plan.name}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 6: WORKSPACE SETTINGS (User-only settings) */}
          {activeTab === 'settings' && (
            <section className="rounded-2xl border border-indigo-950/[0.09] bg-white/85 backdrop-blur-xl p-6 max-w-2xl shadow-[0_18px_45px_-18px_rgba(37,99,235,0.14)]">
              <h2 className="font-display text-lg font-bold text-[#0B1021]">Workspace Preferences</h2>
              <p className="text-xs text-slate-600 mt-1">
                Configure your profile details, default brand voice, and webhook endpoint.
              </p>

              <form onSubmit={handleSaveSettingsSubmit} className="mt-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="ws-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Full Name
                    </label>
                    <input
                      id="ws-name"
                      type="text"
                      value={settingsName}
                      onChange={(e) => setSettingsName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2 text-sm text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="ws-role" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Role / Persona
                    </label>
                    <select
                      id="ws-role"
                      value={settingsRole}
                      onChange={(e) => setSettingsRole(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2 text-sm text-[#0B1021] focus:border-[#2557F4] focus:outline-none cursor-pointer"
                    >
                      <option value="" disabled>
                        Select your role...
                      </option>
                      {PERSONA_ROLES.map((persona) => (
                        <option key={persona} value={persona}>
                          {persona}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="ws-company" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Organization (Optional)
                  </label>
                  <input
                    id="ws-company"
                    type="text"
                    value={settingsCompany}
                    onChange={(e) => setSettingsCompany(e.target.value)}
                    placeholder="Your company or team"
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2 text-sm text-[#0B1021] placeholder:text-slate-400 focus:border-[#2557F4] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="ws-voice" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Default Brand Voice Directive
                  </label>
                  <textarea
                    id="ws-voice"
                    rows={3}
                    value={settingsBrandVoice}
                    onChange={(e) => setSettingsBrandVoice(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] p-3 text-sm text-[#0B1021] focus:border-[#2557F4] focus:outline-none resize-none"
                  />
                </div>

                <div>
                  <label htmlFor="ws-webhook" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Event Webhook Endpoint
                  </label>
                  <input
                    id="ws-webhook"
                    type="url"
                    value={settingsWebhook}
                    onChange={(e) => setSettingsWebhook(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2 text-sm font-mono text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2557F4] to-[#4F46E5] px-5 py-2.5 text-xs font-semibold text-white hover:brightness-110 transition-all cursor-pointer shadow-md shadow-blue-600/20"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Workspace Settings
                </button>
              </form>
            </section>
          )}
        </main>
      </div>

      {/* View Full Generation Modal */}
      {viewingGeneration && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-gen-title"
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/40 backdrop-blur-md p-3 sm:p-4 overflow-y-auto"
        >
          <div className="my-auto w-full max-w-2xl rounded-2xl border border-indigo-950/[0.1] bg-white/95 backdrop-blur-xl p-5 sm:p-6 shadow-[0_28px_70px_-18px_rgba(37,99,235,0.28)] max-h-[85dvh] flex flex-col text-[#0B1021]">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 pb-4">
              <div className="min-w-0">
                <h2 id="view-gen-title" className="font-display text-lg font-bold text-[#0B1021] truncate">
                  {viewingGeneration.title}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                  {viewingGeneration.tool} · {viewingGeneration.model} · {viewingGeneration.createdAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingGeneration(null)}
                aria-label="Close output details"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0B1021] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 overflow-y-auto flex-1 pr-1">
              <div className="rounded-xl border border-indigo-950/[0.08] bg-[#F4F7FF] p-3.5">
                <p className="text-xs font-semibold text-slate-500 mb-1">Prompt</p>
                <p className="text-xs text-[#0B1021] leading-relaxed">{viewingGeneration.prompt}</p>
              </div>
              <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-slate-100 rounded-xl border border-slate-800/40 bg-[#0B1021] p-4">
                {viewingGeneration.output}
              </pre>
            </div>

            <div className="mt-4 pt-4 border-t border-slate-200/80 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => handleCopyText(viewingGeneration.output, viewingGeneration.title)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy Output
              </button>
              <button
                type="button"
                onClick={() => handleDownloadMarkdown(viewingGeneration.output, `${viewingGeneration.id}.md`)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2557F4] to-[#4F46E5] px-4 py-2 text-xs font-semibold text-white cursor-pointer shadow-sm shadow-blue-600/20"
              >
                <Download className="w-3.5 h-3.5" />
                Download .MD
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
