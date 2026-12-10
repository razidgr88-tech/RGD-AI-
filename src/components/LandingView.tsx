import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Check,
  Code2,
  Copy,
  Cpu,
  Globe,
  Menu,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Users,
  Webhook,
  X,
  Zap,
} from 'lucide-react';
import type { BillingCycle, PlanPricingMap, PlanTier, SandboxMode } from '../types/rgd';
import {
  PLAN_CATALOG,
  SANDBOX_PRESETS,
  buildSandboxOutput,
  countWords,
  estimateTokens,
  getPlanPrice,
} from '../utils/rgdEngine';
import { RgdLogo } from './RgdLogo';

interface LandingViewProps {
  announcementBanner: string;
  maintenanceMode: boolean;
  showLiveTelemetry: boolean;
  currentPlan: PlanTier;
  planPrices: PlanPricingMap;
  annualDiscountPct: number;
  onOpenUserWorkspace: (mode?: 'signin' | 'signup') => void;
  onSelectPlan: (tier: PlanTier, cycle: BillingCycle) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

const SANDBOX_MODES: SandboxMode[] = [
  'SaaS Copywriter',
  'React Component',
  'Cold Outreach Email',
  'SQL Query',
];

const BENTO_CAPABILITIES = [
  {
    index: '01',
    title: 'Multi-Model Routing',
    metric: '14ms median failover',
    description:
      'Automatically dispatch prompts across RGD-Ultra v4, RGD-Coder Pro, and RGD-Vision based on task complexity and latency budgets.',
    icon: Cpu,
    span: 'md:col-span-7',
  },
  {
    index: '02',
    title: 'SOC2 Type II Security',
    metric: 'Zero data retention',
    description:
      'Enterprise payloads stay isolated with cryptographic PII tokenization, private VPC endpoints, and immutable audit trails.',
    icon: ShieldCheck,
    span: 'md:col-span-5',
  },
  {
    index: '03',
    title: 'Real-Time Webhooks',
    metric: 'HMAC-SHA256 signed',
    description:
      'Stream completion events, billing thresholds, and workflow triggers directly into Slack, Linear, or custom internal APIs.',
    icon: Webhook,
    span: 'md:col-span-4',
  },
  {
    index: '04',
    title: 'Custom Brand Voice',
    metric: 'Style-locked prompts',
    description:
      'Enforce deterministic tone, terminology, and formatting rules across every marketing asset and automated customer reply.',
    icon: Sparkles,
    span: 'md:col-span-4',
  },
  {
    index: '05',
    title: 'Team Workspaces',
    metric: 'Role-scoped quotas',
    description:
      'Organize departments with shared prompt libraries, granular API key permissions, and real-time credit governance.',
    icon: Users,
    span: 'md:col-span-4',
  },
  {
    index: '06',
    title: 'Global Edge Caching',
    metric: '99.99% Uptime SLA',
    description:
      'Semantic similarity caching across 38 edge PoPs eliminates redundant token spend and cuts recurring inference latency by 64%.',
    icon: Globe,
    span: 'md:col-span-12',
  },
];

export function LandingView({
  announcementBanner,
  maintenanceMode,
  showLiveTelemetry,
  currentPlan,
  planPrices,
  annualDiscountPct,
  onOpenUserWorkspace,
  onSelectPlan,
  onNotify,
}: LandingViewProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('annual');

  // Sandbox state
  const [sandboxMode, setSandboxMode] = useState<SandboxMode>('SaaS Copywriter');
  const [sandboxPrompt, setSandboxPrompt] = useState<string>(SANDBOX_PRESETS['SaaS Copywriter']);
  const [sandboxOutput, setSandboxOutput] = useState<string>(() =>
    buildSandboxOutput('SaaS Copywriter', SANDBOX_PRESETS['SaaS Copywriter'])
  );
  const [isStreaming, setIsStreaming] = useState(false);
  const streamTimerRef = useRef<number | null>(null);

  // Simulated telemetry ticker in Hero widget
  const [liveRps, setLiveRps] = useState(4280);
  const [liveLatency, setLiveLatency] = useState(12);

  useEffect(() => {
    if (!showLiveTelemetry) return;
    const id = window.setInterval(() => {
      setLiveRps((prev) => {
        const delta = Math.floor(Math.random() * 61) - 28;
        return Math.max(3980, Math.min(4690, prev + delta));
      });
      setLiveLatency(11 + Math.floor(Math.random() * 4));
    }, 2600);
    return () => window.clearInterval(id);
  }, [showLiveTelemetry]);

  useEffect(() => {
    return () => {
      if (streamTimerRef.current !== null) {
        window.clearInterval(streamTimerRef.current);
      }
    };
  }, []);

  const scrollToSection = (sectionId: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleModeSwitch = (mode: SandboxMode) => {
    if (streamTimerRef.current !== null) {
      window.clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    setIsStreaming(false);
    setSandboxMode(mode);
    const preset = SANDBOX_PRESETS[mode];
    setSandboxPrompt(preset);
    setSandboxOutput(buildSandboxOutput(mode, preset));
  };

  const handleRunSandbox = () => {
    if (!sandboxPrompt.trim()) {
      onNotify('error', 'Prompt required', 'Enter a prompt or select a preset to run the engine.');
      return;
    }
    if (streamTimerRef.current !== null) {
      window.clearInterval(streamTimerRef.current);
    }

    const fullText = buildSandboxOutput(sandboxMode, sandboxPrompt);
    setSandboxOutput('');
    setIsStreaming(true);

    let cursor = 0;
    const step = Math.max(6, Math.ceil(fullText.length / 42));

    streamTimerRef.current = window.setInterval(() => {
      cursor = Math.min(fullText.length, cursor + step);
      setSandboxOutput(fullText.slice(0, cursor));
      if (cursor >= fullText.length) {
        if (streamTimerRef.current !== null) {
          window.clearInterval(streamTimerRef.current);
          streamTimerRef.current = null;
        }
        setIsStreaming(false);
        onNotify(
          'success',
          'Sandbox inference complete',
          `Generated ${countWords(fullText)} words via ${sandboxMode}.`
        );
      }
    }, 22);
  };

  const handleCopySandbox = async () => {
    if (!sandboxOutput.trim()) return;
    try {
      await navigator.clipboard.writeText(sandboxOutput);
      onNotify('success', 'Copied to clipboard', 'Sandbox output is ready to paste.');
    } catch {
      onNotify('info', 'Output ready', 'Select and copy the output from the preview pane.');
    }
  };

  const handleClearSandbox = () => {
    if (streamTimerRef.current !== null) {
      window.clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    setIsStreaming(false);
    setSandboxPrompt('');
    setSandboxOutput('');
  };

  const wordCount = countWords(sandboxOutput);
  const tokenCount = sandboxOutput ? estimateTokens(sandboxOutput) : 0;

  return (
    <div className="min-h-screen bg-[#F8FAFF] text-[#0B1021] relative overflow-x-hidden">
      {/* Reference-Matched Luminous Periwinkle Sky & Sculptural 3D Cylinder Backdrop (Background Only) */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {/* Soft luminous sky wash matching the reference aura */}
        <div
          className="absolute inset-x-0 top-0 h-[820px]"
          style={{
            background:
              'radial-gradient(125% 75% at 50% 4%, #FFFFFF 0%, #F4F7FF 24%, #DCE7FF 48%, #9EB8FF 70%, #83A1FF 81%, #F5F8FF 95%, #F8FAFF 100%)',
          }}
        />
        {/* Gentle ambient cobalt bloom across lower hero horizon */}
        <div
          className="absolute inset-x-0 top-[260px] h-[460px] opacity-85"
          style={{
            background:
              'radial-gradient(70% 55% at 50% 52%, rgba(92, 124, 250, 0.36) 0%, rgba(141, 170, 255, 0.18) 52%, transparent 100%)',
          }}
        />
        {/* Subtle halftone matrix texture inside upper-right horizon */}
        <div
          className="hidden md:block absolute right-10 top-24 w-[480px] h-[340px] bg-dot-matrix opacity-45"
          style={{
            maskImage: 'radial-gradient(ellipse at center, black 25%, transparent 72%)',
            WebkitMaskImage: 'radial-gradient(ellipse at center, black 25%, transparent 72%)',
          }}
        />

        {/* Left 3D Glossy Periwinkle Cylinder */}
        <svg
          viewBox="0 0 540 660"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="absolute -left-48 sm:-left-32 md:-left-20 -top-16 w-[300px] sm:w-[400px] lg:w-[480px] h-auto opacity-90 select-none"
          style={{
            maskImage: 'linear-gradient(to bottom, black 38%, rgba(0,0,0,0.45) 68%, transparent 92%)',
            WebkitMaskImage: 'linear-gradient(to bottom, black 38%, rgba(0,0,0,0.45) 68%, transparent 92%)',
          }}
        >
          <defs>
            <linearGradient id="leftCylBody" x1="212" y1="600" x2="212" y2="210" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#9AB7FF" stopOpacity="0" />
              <stop offset="40%" stopColor="#6D8EFF" stopOpacity="0.82" />
              <stop offset="78%" stopColor="#5D7CF6" stopOpacity="0.96" />
              <stop offset="100%" stopColor="#A9C6FF" />
            </linearGradient>
            <linearGradient id="leftCylCap" x1="80" y1="60" x2="360" y2="380" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#DCEBFF" />
              <stop offset="52%" stopColor="#94B8FF" />
              <stop offset="100%" stopColor="#698BF9" />
            </linearGradient>
            <linearGradient id="leftCylRim" x1="90" y1="30" x2="380" y2="390" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
              <stop offset="55%" stopColor="#3B5BE8" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#E0EBFF" stopOpacity="0.82" />
            </linearGradient>
          </defs>
          <g transform="rotate(-32 190 250)">
            {/* Cylindrical shaft fading seamlessly toward lower-left horizon */}
            <path
              d="M36 220 L36 520 A176 90 0 0 0 388 520 L388 220 Z"
              fill="url(#leftCylBody)"
            />
            {/* Soft highlight sheen down left flank */}
            <path
              d="M74 250 L146 250 L146 530 L74 530 Z"
              fill="#FFFFFF"
              opacity="0.15"
            />
            {/* Top elliptical bevel */}
            <ellipse cx="212" cy="220" rx="176" ry="126" fill="url(#leftCylCap)" />
            <ellipse
              cx="212"
              cy="220"
              rx="175"
              ry="125"
              stroke="url(#leftCylRim)"
              strokeWidth="2.5"
            />
          </g>
        </svg>

        {/* Right 3D Glossy Periwinkle Cylinder */}
        <svg
          viewBox="0 0 460 560"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="absolute -right-36 sm:-right-20 md:-right-10 top-[210px] sm:top-[200px] w-[240px] sm:w-[320px] lg:w-[400px] h-auto opacity-90 select-none"
          style={{
            maskImage: 'linear-gradient(to bottom, black 42%, rgba(0,0,0,0.45) 72%, transparent 94%)',
            WebkitMaskImage: 'linear-gradient(to bottom, black 42%, rgba(0,0,0,0.45) 72%, transparent 94%)',
          }}
        >
          <defs>
            <linearGradient id="rightCylBody" x1="240" y1="150" x2="240" y2="520" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#5D7FF8" />
              <stop offset="50%" stopColor="#779BFF" stopOpacity="0.9" />
              <stop offset="85%" stopColor="#B8CFFF" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#F5F8FF" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="rightCylCap" x1="80" y1="60" x2="320" y2="250" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#DCEAFF" />
              <stop offset="48%" stopColor="#99BFFF" />
              <stop offset="100%" stopColor="#6588F8" />
            </linearGradient>
            <linearGradient id="rightCylRim" x1="90" y1="80" x2="310" y2="240" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.72" />
              <stop offset="65%" stopColor="#3552DC" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#BFD7FF" stopOpacity="0.72" />
            </linearGradient>
          </defs>
          <g transform="rotate(26 240 240)">
            <path d="M84 150 L84 460 A156 80 0 0 0 396 460 L396 150 Z" fill="url(#rightCylBody)" />
            <ellipse cx="240" cy="150" rx="156" ry="96" fill="url(#rightCylCap)" />
            <ellipse
              cx="240"
              cy="150"
              rx="155"
              ry="95"
              stroke="url(#rightCylRim)"
              strokeWidth="2.2"
            />
          </g>
        </svg>
      </div>

      {/* Dynamic Announcement Top Bar */}
      <div className="relative z-30 border-b border-indigo-950/[0.08] bg-white/75 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-2 flex items-center justify-center text-center">
          <p className="text-xs text-slate-700 font-medium truncate">
            <span className="text-[#2557F4] font-semibold">Update</span>
            <span aria-hidden="true" className="mx-2 text-slate-400">·</span>
            <span>{announcementBanner}</span>
          </p>
        </div>
      </div>

      {/* Conditional Maintenance Notice (controlled from Admin Panel) */}
      {maintenanceMode && (
        <div className="relative z-30 border-b border-amber-400/50 bg-amber-50/90 backdrop-blur-md">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-2 flex items-center justify-center gap-2 text-xs text-amber-900 font-medium">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Scheduled cluster maintenance active — non-critical batch queues may experience slight queuing.</span>
          </div>
        </div>
      )}

      {/* Sticky Glass Navbar */}
      <header className="sticky top-0 z-30 border-b border-indigo-950/[0.07] bg-white/70 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2557F4] rounded-lg"
            aria-label="RGD AI Home"
          >
            <RgdLogo variant="light" />
          </button>

          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => scrollToSection('capabilities')}
              className="hover:text-[#0B1021] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Capabilities
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('sandbox')}
              className="hover:text-[#0B1021] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Live Sandbox
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('pricing')}
              className="hover:text-[#0B1021] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Pricing
            </button>
          </nav>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenUserWorkspace('signin')}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2557F4] to-[#4F46E5] px-4 py-2 text-xs font-semibold text-white hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-md shadow-blue-600/20"
            >
              User Login
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden rounded-lg border border-slate-900/15 bg-white/80 p-2 text-slate-700 hover:text-[#0B1021] hover:bg-white transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white/95 backdrop-blur-xl px-4 py-4 space-y-3">
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() => scrollToSection('capabilities')}
                className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-[#0B1021]"
              >
                Capabilities
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('sandbox')}
                className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-[#0B1021]"
              >
                Live Sandbox
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('pricing')}
                className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-[#0B1021]"
              >
                Pricing
              </button>
            </div>
            <div className="pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenUserWorkspace('signin');
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2557F4] to-[#4F46E5] px-3 py-2.5 text-xs font-semibold text-white"
              >
                User Login
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="relative z-10">
        {/* Hero Section */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-16 pb-20 lg:pt-24 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7 space-y-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/90 bg-white/85 backdrop-blur-md px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm">
                <Zap className="w-3.5 h-3.5 text-[#2557F4]" />
                <span>RGD Engine v4.2 · Enterprise Neural Workflows</span>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[58px] font-bold tracking-[-0.03em] leading-[1.06] text-balance text-[#0B1021]">
                <span>Enterprise AI Workflows at </span>
                <span className="font-editorial italic font-semibold tracking-[-0.015em] bg-gradient-to-r from-[#1F4EF2] via-[#3A64F7] to-[#5B4DF6] bg-clip-text text-transparent pr-1.5">
                  Neural Speed.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-[#1E293B] max-w-2xl leading-relaxed font-normal">
                Replace fragmented copy tools, manual code scaffolding, and brittle scripts with a unified inference plane. Built for product, engineering, and revenue teams shipping at scale.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenUserWorkspace('signup')}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2557F4] to-[#4F46E5] px-6 py-3 text-sm font-semibold text-white hover:brightness-110 transition-all shadow-lg shadow-blue-600/25 cursor-pointer whitespace-nowrap"
                >
                  Start Free Trial
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('sandbox')}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-900/12 bg-white/85 backdrop-blur-md px-6 py-3 text-sm font-semibold text-[#0B1021] hover:bg-white transition-colors shadow-sm cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 text-[#2557F4]" />
                  Explore Live Sandbox
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-[#1E293B] pt-2">
                <span>SOC2 Type II Certified</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span>Zero Prompt Retention</span>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="tabular-nums">38 Global Edge Nodes</span>
              </div>
            </div>

            {/* Live Telemetry Mockup Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-white/90 bg-white/85 backdrop-blur-xl p-6 shadow-[0_24px_60px_-15px_rgba(37,99,235,0.20)]">
                <div className="flex items-center justify-between border-b border-slate-200/80 pb-4">
                  <div className="flex items-center gap-2.5">
                    <Activity className="w-4 h-4 text-[#2557F4]" />
                    <span className="font-display text-sm font-semibold text-[#0B1021]">
                      Inference Edge Telemetry
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 font-semibold">
                    {showLiveTelemetry && (
                      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    )}
                    {showLiveTelemetry ? 'Live Cluster' : 'Static Snapshot'}
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-indigo-950/[0.07] bg-[#F4F7FF] p-3.5">
                    <p className="text-xs text-slate-500 font-medium">Latency</p>
                    <p className="mt-1 font-mono text-xl font-semibold text-[#2557F4] tabular-nums">
                      {liveLatency}ms
                    </p>
                  </div>
                  <div className="rounded-xl border border-indigo-950/[0.07] bg-[#F4F7FF] p-3.5">
                    <p className="text-xs text-slate-500 font-medium">Throughput</p>
                    <p className="mt-1 font-mono text-xl font-semibold text-[#0B1021] tabular-nums">
                      {liveRps.toLocaleString()}
                      <span className="text-xs text-slate-500 font-normal">/s</span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-indigo-950/[0.07] bg-[#F4F7FF] p-3.5">
                    <p className="text-xs text-slate-500 font-medium">Uptime</p>
                    <p className="mt-1 font-mono text-xl font-semibold text-emerald-700 tabular-nums">
                      99.99%
                    </p>
                  </div>
                </div>

                {/* Live Model Routing Feed */}
                <div className="mt-5 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-500">Active Pipeline Routing</p>
                  {[
                    { route: 'RGD-Ultra v4 · GTM Copy', ms: '14ms', load: '82%' },
                    { route: 'RGD-Coder Pro · TypeScript AST', ms: '11ms', load: '64%' },
                    { route: 'RGD-Vision · Invoice Schema', ms: '18ms', load: '47%' },
                  ].map((item) => (
                    <div
                      key={item.route}
                      className="flex items-center justify-between gap-3 rounded-xl border border-indigo-950/[0.06] bg-white px-3.5 py-2.5 text-xs shadow-2xs"
                    >
                      <span className="text-slate-800 font-medium truncate">{item.route}</span>
                      <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                        <span className="text-slate-500">{item.load}</span>
                        <span className="text-[#2557F4] font-semibold">{item.ms}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Live AI Sandbox */}
        <section id="sandbox" className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#2557F4]">Interactive Live Sandbox</p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[#0B1021] text-balance">
                Test the RGD Neural Engine{' '}
                <span className="font-editorial italic font-semibold text-[#2557F4]">
                  directly in your browser.
                </span>
              </h2>
            </div>
            <p className="text-sm text-slate-600 max-w-md leading-relaxed">
              Switch task engines, customize the prompt below, and stream structured production output with zero sign-up required.
            </p>
          </div>

          <div className="rounded-2xl border border-indigo-950/[0.09] bg-white/90 backdrop-blur-xl overflow-hidden shadow-[0_20px_50px_-18px_rgba(37,99,235,0.16)]">
            {/* Mode Tabs Header */}
            <div className="border-b border-slate-200/80 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 bg-[#F4F7FF]/90">
              <div role="tablist" aria-label="Sandbox tool modes" className="flex flex-wrap items-center gap-1.5">
                {SANDBOX_MODES.map((mode) => {
                  const active = sandboxMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => handleModeSwitch(mode)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-gradient-to-r from-[#2557F4] to-[#4F46E5] text-white shadow-sm'
                          : 'text-slate-600 hover:text-[#0B1021] hover:bg-white'
                      }`}
                    >
                      {mode}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3 text-xs text-slate-500 font-mono tabular-nums">
                <span>{wordCount} words</span>
                <span aria-hidden="true">·</span>
                <span>{tokenCount} tokens</span>
              </div>
            </div>

            {/* Sandbox Split Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Input Column */}
              <div className="lg:col-span-5 p-5 sm:p-6 border-b lg:border-b-0 lg:border-r border-slate-200/80 flex flex-col justify-between gap-4 bg-white">
                <div>
                  <label htmlFor="sandbox-prompt-input" className="block text-xs font-semibold text-slate-700 mb-2">
                    Prompt Directive ({sandboxMode})
                  </label>
                  <textarea
                    id="sandbox-prompt-input"
                    rows={7}
                    value={sandboxPrompt}
                    onChange={(e) => setSandboxPrompt(e.target.value)}
                    placeholder="Describe what you want RGD AI to generate..."
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] p-3.5 text-sm text-[#0B1021] placeholder:text-slate-400 focus:border-[#2557F4] focus:outline-none resize-none leading-relaxed"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={handleClearSandbox}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-[#0B1021] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={handleRunSandbox}
                    disabled={isStreaming}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2557F4] to-[#4F46E5] px-5 py-2 text-xs font-semibold text-white hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shadow-sm shadow-blue-600/20 disabled:opacity-60"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {isStreaming ? 'Streaming Output...' : 'Run RGD Engine'}
                  </button>
                </div>
              </div>

              {/* Output Column (Crisp Midnight Terminal for high-contrast code/markdown legibility) */}
              <div className="lg:col-span-7 p-5 sm:p-6 bg-[#0B1021] flex flex-col justify-between min-h-[290px]">
                <div className="flex items-center justify-between gap-4 mb-3">
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-300">
                    <Code2 className="w-3.5 h-3.5 text-blue-400" />
                    <span>{isStreaming ? 'Streaming neural output...' : 'Synthesized Output'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleCopySandbox}
                    disabled={!sandboxOutput}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.12] hover:text-white transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copy Output
                  </button>
                </div>

                <pre className="flex-1 whitespace-pre-wrap break-words font-mono text-xs sm:text-[13px] leading-relaxed text-slate-100 bg-[#070B18] border border-white/10 rounded-xl p-4 overflow-x-auto max-h-[310px]">
                  {sandboxOutput || 'Cleared. Enter a prompt on the left and click "Run RGD Engine" to stream output.'}
                </pre>
              </div>
            </div>
          </div>
        </section>

        {/* Bento-Grid Capabilities */}
        <section id="capabilities" className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold tracking-wide text-[#2557F4]">Platform Architecture</p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[#0B1021] text-balance">
              Engineered for production{' '}
              <span className="font-editorial italic font-semibold text-[#2557F4]">
                reliability, security, and speed.
              </span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {BENTO_CAPABILITIES.map((card) => {
              const Icon = card.icon;
              return (
                <article
                  key={card.index}
                  className={`${card.span} rounded-2xl border border-indigo-950/[0.08] bg-white p-6 hover:border-blue-400/50 transition-all shadow-[0_10px_30px_-14px_rgba(37,99,235,0.10)] flex flex-col justify-between gap-5`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-200/70 bg-[#EEF3FF] text-[#2557F4]">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {card.index} · {card.metric}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold tracking-tight text-[#0B1021]">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">{card.description}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Interactive Pricing Section */}
        <section id="pricing" className="mx-auto max-w-7xl px-4 sm:px-6 py-16 pb-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#2557F4]">Transparent Licensing</p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[#0B1021] text-balance">
                Scale neural capacity with{' '}
                <span className="font-editorial italic font-semibold text-[#2557F4]">
                  predictable pricing.
                </span>
              </h2>
            </div>

            {/* Billing Cycle Segmented Toggle */}
            <div
              role="group"
              aria-label="Billing cycle"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 self-start shadow-xs"
            >
              <button
                type="button"
                onClick={() => setBillingCycle('monthly')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  billingCycle === 'monthly'
                    ? 'bg-[#0B1021] text-white'
                    : 'text-slate-600 hover:text-[#0B1021]'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('annual')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  billingCycle === 'annual'
                    ? 'bg-gradient-to-r from-[#2557F4] to-[#4F46E5] text-white shadow-xs'
                    : 'text-slate-600 hover:text-[#0B1021]'
                }`}
              >
                Annual (Save {annualDiscountPct}%)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {(['Starter', 'Pro', 'Enterprise'] as PlanTier[]).map((tier) => {
              const plan = PLAN_CATALOG[tier];
              const price = getPlanPrice(tier, billingCycle, planPrices, annualDiscountPct);
              const isCurrent = currentPlan === tier;

              return (
                <div
                  key={tier}
                  className={`rounded-2xl p-6 flex flex-col justify-between transition-all bg-white ${
                    plan.popular
                      ? 'border-2 border-[#2557F4] shadow-[0_24px_50px_-16px_rgba(37,99,235,0.22)]'
                      : 'border border-indigo-950/[0.08] shadow-[0_10px_30px_-14px_rgba(15,23,42,0.08)]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display text-xl font-bold text-[#0B1021]">{plan.name}</h3>
                      {plan.popular && (
                        <span className="text-xs font-semibold text-[#2557F4]">Most Popular</span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-slate-500">{plan.audience}</p>

                    <div className="mt-6 flex items-baseline gap-1.5">
                      <span className="font-display text-4xl font-extrabold text-[#0B1021] tabular-nums">
                        ${price}
                      </span>
                      <span className="text-xs text-slate-500">/ month</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 tabular-nums">
                      {billingCycle === 'annual'
                        ? `$${(price * 12).toLocaleString()}/yr billed annually · ${annualDiscountPct}% off`
                        : 'Billed monthly · cancel anytime'}
                    </p>

                    <ul className="mt-6 space-y-3 border-t border-slate-100 pt-6">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5 text-sm text-slate-700">
                          <Check className="w-4 h-4 text-[#2557F4] shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectPlan(tier, billingCycle)}
                    className={`mt-8 w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      plan.popular
                        ? 'bg-gradient-to-r from-[#2557F4] to-[#4F46E5] text-white hover:brightness-110 shadow-md shadow-blue-600/20'
                        : 'border border-slate-200 bg-[#F8FAFF] text-[#0B1021] hover:bg-slate-100'
                    }`}
                  >
                    {isCurrent ? `Select ${plan.name} (Active)` : `Select ${plan.name}`}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-indigo-950/[0.08] bg-white/85 backdrop-blur-md relative z-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 sm:gap-4">
            <RgdLogo variant="light" />
            <span>© 2026 RGD AI Inc. All rights reserved.</span>
            <span className="inline-flex items-center rounded-md border border-indigo-950/[0.08] bg-[#F4F7FF] px-2.5 py-1 text-[11px] font-medium text-slate-600">
              Designed &amp; Engineered by Razi
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5 font-medium">
            <button
              type="button"
              onClick={() => scrollToSection('capabilities')}
              className="hover:text-[#0B1021] transition-colors cursor-pointer"
            >
              Capabilities
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('sandbox')}
              className="hover:text-[#0B1021] transition-colors cursor-pointer"
            >
              Live Sandbox
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('pricing')}
              className="hover:text-[#0B1021] transition-colors cursor-pointer"
            >
              Pricing
            </button>
            <button
              type="button"
              onClick={() => onOpenUserWorkspace('signin')}
              className="hover:text-[#0B1021] transition-colors cursor-pointer"
            >
              User Login
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
