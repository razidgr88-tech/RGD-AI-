import type {
  AdminSystemSettings,
  AuditCategory,
  AuditLogEntry,
  BillingCycle,
  GenerationItem,
  ManagedUser,
  MonthlyRevenuePoint,
  PlanDefinition,
  PlanPricingMap,
  PlanTier,
  RgdDatabaseState,
  SandboxMode,
  StudioLength,
  StudioTone,
  StudioTool,
} from '../types/rgd';

export const STORAGE_KEY = 'rgd_ai_db_v2';
export const PROFILE_STORAGE_KEY = 'rgd_user_profile_v1';
export const GENERATION_CREDIT_COST = 50;
export const BASE_ACTIVE_USERS = 14812;
export const BASE_MRR = 142850;

export const PERSONA_ROLES = [
  'Founder / CEO',
  'Software Engineer',
  'Product Manager',
  'Content Creator / Marketer',
  'Recruiter / Hiring Manager',
  'Student / Researcher',
  'Other',
] as const;

export interface SavedOnboardingProfile {
  name: string;
  role: string;
}

export function loadSavedOnboardingProfile(): SavedOnboardingProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedOnboardingProfile>;
    if (
      parsed &&
      typeof parsed.name === 'string' &&
      parsed.name.trim().length > 0 &&
      typeof parsed.role === 'string' &&
      parsed.role.trim().length > 0
    ) {
      return { name: parsed.name.trim(), role: parsed.role.trim() };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveOnboardingProfile(profile: SavedOnboardingProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      PROFILE_STORAGE_KEY,
      JSON.stringify({ name: profile.name.trim(), role: profile.role.trim() })
    );
  } catch {
    // Ignore storage quota restrictions
  }
}

export function clearOnboardingProfile(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PROFILE_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export const PLAN_CATALOG: Record<PlanTier, PlanDefinition> = {
  Starter: {
    tier: 'Starter',
    name: 'Starter',
    audience: 'For solo builders & early-stage teams',
    monthlyPrice: 29,
    creditsIncluded: 5000,
    rateLimit: '120 req/min',
    supportTier: 'Standard email',
    features: [
      '5,000 Neural Credits / month',
      '120 requests per minute edge routing',
      'Access to RGD-Ultra v4 & Coder Pro',
      'Export outputs to Markdown & Text',
    ],
  },
  Pro: {
    tier: 'Pro',
    name: 'Pro Growth',
    audience: 'For scaling product & revenue teams',
    monthlyPrice: 89,
    creditsIncluded: 25000,
    rateLimit: '600 req/min',
    supportTier: 'Priority Slack & SLA',
    popular: true,
    features: [
      '25,000 Neural Credits / month',
      '600 requests per minute dedicated lanes',
      'All models including RGD-Vision',
      'Custom Brand Voice & Real-time Webhooks',
    ],
  },
  Enterprise: {
    tier: 'Enterprise',
    name: 'Enterprise',
    audience: 'For global multi-team organizations',
    monthlyPrice: 249,
    creditsIncluded: 100000,
    rateLimit: 'Unlimited bursts',
    supportTier: '24/7 Solutions Architect',
    features: [
      '100,000 Neural Credits / month',
      'Zero-data-retention SOC2 Type II isolation',
      'Dedicated multi-region inference clusters',
      '99.99% Uptime SLA & SAML SSO',
    ],
  },
};

export const MONTHLY_REVENUE_SERIES: MonthlyRevenuePoint[] = [
  { month: 'Jan', revenue: 68400, growthPct: 8.2 },
  { month: 'Feb', revenue: 74900, growthPct: 9.5 },
  { month: 'Mar', revenue: 81200, growthPct: 8.4 },
  { month: 'Apr', revenue: 89600, growthPct: 10.3 },
  { month: 'May', revenue: 95400, growthPct: 6.5 },
  { month: 'Jun', revenue: 103800, growthPct: 8.8 },
  { month: 'Jul', revenue: 110200, growthPct: 6.2 },
  { month: 'Aug', revenue: 118500, growthPct: 7.5 },
  { month: 'Sep', revenue: 124900, growthPct: 5.4 },
  { month: 'Oct', revenue: 131400, growthPct: 5.2 },
  { month: 'Nov', revenue: 137100, growthPct: 4.3 },
  { month: 'Dec', revenue: 142850, growthPct: 4.2 },
];

export const SANDBOX_PRESETS: Record<SandboxMode, string> = {
  'SaaS Copywriter':
    'Write high-converting hero copy and 3 capability pillars for a FinTech treasury automation platform targeting CFOs.',
  'React Component':
    'Create a reusable TypeScript React webhook delivery status card with retry action and tabular latency display.',
  'Cold Outreach Email':
    'Draft a personalized 3-step outbound email to a VP of Engineering struggling with slow CI/CD release pipelines.',
  'SQL Query':
    'Write a PostgreSQL query returning monthly net revenue retention and active seat growth across enterprise workspaces.',
};

export const DEFAULT_SYSTEM_SETTINGS: AdminSystemSettings = {
  creditCostPerRun: 50,
  defaultSignupCredits: 5000,
  rateLimitRpm: 600,
  maxContextTokens: 32000,
  annualDiscountPct: 25,
  zeroPromptRetention: true,
  piiRedaction: true,
  requireSignedWebhooks: true,
  enforceSamlSso: false,
  allowPublicSignups: true,
  showLiveTelemetry: true,
};

export const DEFAULT_PLAN_PRICES: PlanPricingMap = {
  Starter: 29,
  Pro: 89,
  Enterprise: 249,
};

export const INITIAL_DB_STATE: RgdDatabaseState = {
  announcementBanner: 'RGD Engine v4.2 is now live — 40% faster neural inference across edge nodes',
  maintenanceMode: false,
  systemSettings: { ...DEFAULT_SYSTEM_SETTINGS },
  planPrices: { ...DEFAULT_PLAN_PRICES },
  auditLogs: [
    {
      id: 'aud_seed_1',
      timestamp: '2026-12-09 02:14',
      actor: 'bilaldgr88@gmail.com',
      category: 'Security',
      action: 'Verified Zero Prompt Retention (SOC2 Type II) across 38 edge nodes.',
    },
    {
      id: 'aud_seed_2',
      timestamp: '2026-12-08 21:40',
      actor: 'bilaldgr88@gmail.com',
      category: 'Model',
      action: 'Enabled RGD-Ultra v4 multi-region failover routing (14ms SLA).',
    },
    {
      id: 'aud_seed_3',
      timestamp: '2026-12-08 16:05',
      actor: 'bilaldgr88@gmail.com',
      category: 'Billing',
      action: 'Published annual billing discount schedule (25% off).',
    },
  ],
  userProfile: {
    name: '',
    email: '',
    company: '',
    role: '',
    plan: 'Starter',
    billingCycle: 'monthly',
    creditsRemaining: 5000,
    creditsTotal: 5000,
    brandVoice: 'Crisp, technical, executive-grade prose without fluff.',
    webhookUrl: '',
  },
  generations: [
    {
      id: 'gen_seed_1',
      title: 'Q4 Enterprise API Launch Brief',
      tool: 'Landing Page Copy',
      model: 'RGD-Ultra v4',
      tone: 'Bold',
      prompt: 'Product launch positioning copy for zero-latency federated API gateway.',
      output:
        '### Ship Federated APIs Without Operational Drag\n\nEliminate regional cold starts and fragmented auth layers. RGD Gateway consolidates routing, rate-limiting, and observability into a single 14ms edge plane.\n\n- **Deterministic Failover**: Automatic multi-cloud rerouting in under 80ms.\n- **Unified Audit Trail**: Cryptographically signed request logs ready for SOC2 review.\n- **Predictable Spend**: Token-level budget guardrails per workspace.',
      wordCount: 54,
      tokensUsed: 182,
      creditsCost: 50,
      createdAt: '2026-12-08 18:42',
    },
    {
      id: 'gen_seed_2',
      title: 'Idempotent Webhook Dispatcher Hook',
      tool: 'Code Architect',
      model: 'RGD-Coder Pro',
      tone: 'Technical',
      prompt: 'TypeScript exponential backoff dispatcher with HMAC SHA-256 signature header.',
      output:
        '```ts\nimport crypto from "node:crypto";\n\nexport async function dispatchSignedWebhook(url: string, payload: unknown, secret: string) {\n  const body = JSON.stringify(payload);\n  const signature = crypto.createHmac("sha256", secret).update(body).digest("hex");\n\n  return fetch(url, {\n    method: "POST",\n    headers: { "Content-Type": "application/json", "X-RGD-Signature": signature },\n    body,\n  });\n}\n```',
      wordCount: 41,
      tokensUsed: 146,
      creditsCost: 50,
      createdAt: '2026-12-08 14:15',
    },
    {
      id: 'gen_seed_3',
      title: 'FinOps Executive Sequence — Step 1',
      tool: 'Ad Script',
      model: 'RGD-Ultra v4',
      tone: 'Professional',
      prompt: '30-second video ad script highlighting automated cloud waste remediation.',
      output:
        '**HOOK (0:00–0:05):** Your engineering team shipped 14 microservices this quarter—and your cloud bill silently jumped 38%.\n\n**BODY (0:05–0:22):** RGD FinOps scans idle compute clusters continuously, right-sizing GPU and Kubernetes workloads before billing cycles close.\n\n**CTA (0:22–0:30):** Connect your AWS or GCP billing export in 90 seconds and reclaim wasted margin today.',
      wordCount: 52,
      tokensUsed: 174,
      creditsCost: 50,
      createdAt: '2026-12-07 20:09',
    },
    {
      id: 'gen_seed_4',
      title: 'Zero-Trust AI Governance Playbook',
      tool: 'Blog Post',
      model: 'RGD-Ultra v4',
      tone: 'Professional',
      prompt: 'Executive guide on enforcing PII redaction across multi-model pipelines.',
      output:
        '### Enforcing Deterministic PII Redaction at Inference Time\n\nEnterprise adoption stalls when sensitive customer payloads cross unverified model boundaries. A resilient governance layer inspects outbound prompts at the ingress proxy, tokenizes sensitive entities, and restores context strictly inside your VPC.',
      wordCount: 38,
      tokensUsed: 129,
      creditsCost: 50,
      createdAt: '2026-12-06 11:30',
    },
  ],
  apiKeys: [
    {
      id: 'key_seed_1',
      name: 'Production Edge Gateway',
      key: 'rgd_live_9f8a21c4e7b04d82a31c90',
      createdAt: '2026-11-18',
      lastUsed: '2 mins ago',
    },
    {
      id: 'key_seed_2',
      name: 'Staging CI Pipeline',
      key: 'rgd_live_3c7e19b04a6f28d5e104ab',
      createdAt: '2026-12-01',
      lastUsed: '3 hours ago',
    },
  ],
  managedUsers: [
    {
      id: 'usr_1',
      name: 'Elena Rostova',
      email: 'elena@nordiccompute.se',
      region: 'Stockholm, SE',
      plan: 'Enterprise',
      credits: 88400,
      status: 'Active',
      totalSpent: 2988,
    },
    {
      id: 'usr_2',
      name: 'Kenji Takahashi',
      email: 'k.takahashi@kuroda.jp',
      region: 'Tokyo, JP',
      plan: 'Pro',
      credits: 19200,
      status: 'Active',
      totalSpent: 1068,
    },
    {
      id: 'usr_3',
      name: 'Amara Okafor',
      email: 'amara@paystackops.ng',
      region: 'Lagos, NG',
      plan: 'Enterprise',
      credits: 94150,
      status: 'Active',
      totalSpent: 4980,
    },
    {
      id: 'usr_4',
      name: 'Lucas Lindqvist',
      email: 'lucas@fjordstudio.no',
      region: 'Oslo, NO',
      plan: 'Starter',
      credits: 2150,
      status: 'Active',
      totalSpent: 174,
    },
    {
      id: 'usr_5',
      name: 'Sofia Mendoza',
      email: 'sofia@andesfintech.cl',
      region: 'Santiago, CL',
      plan: 'Pro',
      credits: 14600,
      status: 'Active',
      totalSpent: 801,
    },
    {
      id: 'usr_6',
      name: 'Marcus Vance',
      email: 'mvance@kestrelcloud.uk',
      region: 'London, UK',
      plan: 'Pro',
      credits: 650,
      status: 'Suspended',
      totalSpent: 534,
    },
    {
      id: 'usr_7',
      name: 'Priya Nair',
      email: 'priya@veridianhealth.sg',
      region: 'Singapore, SG',
      plan: 'Enterprise',
      credits: 72500,
      status: 'Active',
      totalSpent: 7470,
    },
    {
      id: 'usr_8',
      name: 'Henrik Weber',
      email: 'h.weber@rheinwerk.de',
      region: 'Munich, DE',
      plan: 'Starter',
      credits: 4300,
      status: 'Active',
      totalSpent: 232,
    },
  ],
  models: [
    {
      id: 'rgd-ultra-v4',
      name: 'RGD-Ultra v4',
      specialty: 'Flagship reasoning, GTM copy & long-form synthesis',
      latencyMs: 14,
      enabled: true,
    },
    {
      id: 'rgd-coder-pro',
      name: 'RGD-Coder Pro',
      specialty: 'TypeScript, React, SQL & systems architecture',
      latencyMs: 11,
      enabled: true,
    },
    {
      id: 'rgd-vision',
      name: 'RGD-Vision',
      specialty: 'Multimodal UI parsing & document extraction',
      latencyMs: 19,
      enabled: true,
    },
  ],
  mrrDelta: 0,
  tokensProcessedBillions: 4.82,
};

export function getPlanPrice(
  tier: PlanTier,
  cycle: BillingCycle,
  planPrices?: PlanPricingMap,
  annualDiscountPct = 25
): number {
  const monthly = planPrices?.[tier] ?? PLAN_CATALOG[tier].monthlyPrice;
  if (cycle === 'annual') {
    const safeDiscount = Math.min(80, Math.max(0, annualDiscountPct));
    return Math.round(monthly * (1 - safeDiscount / 100));
  }
  return monthly;
}

export function createAuditLogEntry(
  actor: string,
  category: AuditCategory,
  action: string
): AuditLogEntry {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  return {
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp,
    actor,
    category,
    action,
  };
}

export function getPlanCredits(tier: PlanTier): number {
  return PLAN_CATALOG[tier].creditsIncluded;
}

export function canRunGeneration(creditsRemaining: number, cost = GENERATION_CREDIT_COST): boolean {
  return creditsRemaining >= cost;
}

export function deductCredits(creditsRemaining: number, cost = GENERATION_CREDIT_COST): number {
  if (creditsRemaining < cost) {
    throw new Error('Insufficient neural credits');
  }
  return creditsRemaining - cost;
}

export function filterUsers(
  users: ManagedUser[],
  query: string,
  planFilter: 'All' | PlanTier
): ManagedUser[] {
  const q = query.trim().toLowerCase();
  return users.filter((u) => {
    const matchesPlan = planFilter === 'All' || u.plan === planFilter;
    const matchesQuery =
      q.length === 0 ||
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.region.toLowerCase().includes(q);
    return matchesPlan && matchesQuery;
  });
}

export function computeAdminKpis(state: RgdDatabaseState) {
  const totalUsers = BASE_ACTIVE_USERS + state.managedUsers.length;
  const mrr = BASE_MRR + state.mrrDelta;
  const activeModelsCount = state.models.filter((m) => m.enabled).length;
  const activeUsersCount = state.managedUsers.filter((u) => u.status === 'Active').length;
  return {
    totalUsers,
    mrr,
    tokensBillions: state.tokensProcessedBillions,
    activeModelsCount,
    totalModelsCount: state.models.length,
    activeUsersCount,
  };
}

export function generateSecretKeyString(): string {
  const chars = 'abcdef0123456789';
  let suffix = '';
  for (let i = 0; i < 22; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `rgd_live_${suffix}`;
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function estimateTokens(text: string): number {
  const words = countWords(text);
  return Math.max(12, Math.round(words * 1.45));
}

export function buildSandboxOutput(mode: SandboxMode, rawPrompt: string): string {
  const topic = rawPrompt.trim() || SANDBOX_PRESETS[mode];
  const shortSubject = topic.length > 72 ? `${topic.slice(0, 72).trim()}...` : topic;

  switch (mode) {
    case 'SaaS Copywriter':
      return [
        `### Hero Headline`,
        `**Autonomous Execution for ${shortSubject.replace(/\.$/, '')}**`,
        ``,
        `Replace fragmented manual approvals with deterministic neural pipelines built for high-velocity teams.`,
        ``,
        `#### Core Value Pillars`,
        `1. **Sub-15ms Policy Routing** — Evaluate compliance rules and route tasks automatically before human bottlenecks form.`,
        `2. **Audit-Ready Precision** — Every workflow step logs immutable timestamps, confidence scores, and owner attribution.`,
        `3. **Instant Integration Mesh** — Sync live events into Slack, NetSuite, Snowflake, and internal webhooks with zero glue code.`,
      ].join('\n');

    case 'React Component':
      return [
        `import React, { useState } from 'react';`,
        ``,
        `interface WebhookStatusCardProps {`,
        `  endpoint: string;`,
        `  latencyMs: number;`,
        `  onRetry: () => Promise<void>;`,
        `}`,
        ``,
        `// Generated for: ${shortSubject}`,
        `export function WebhookStatusCard({ endpoint, latencyMs, onRetry }: WebhookStatusCardProps) {`,
        `  const [retrying, setRetrying] = useState(false);`,
        ``,
        `  const handleRetry = async () => {`,
        `    setRetrying(true);`,
        `    try { await onRetry(); } finally { setRetrying(false); }`,
        `  };`,
        ``,
        `  return (`,
        `    <div className="rounded-xl border border-white/10 bg-[#0E0E13] p-5 text-zinc-100">`,
        `      <div className="flex items-center justify-between gap-4">`,
        `        <span className="font-mono text-xs text-cyan-400">{endpoint}</span>`,
        `        <span className="font-mono text-xs tabular-nums text-zinc-400">{latencyMs}ms</span>`,
        `      </div>`,
        `      <button`,
        `        type="button"`,
        `        onClick={handleRetry}`,
        `        disabled={retrying}`,
        `        className="mt-4 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-violet-500"`,
        `      >`,
        `        {retrying ? 'Dispatching...' : 'Retry Delivery'}`,
        `      </button>`,
        `    </div>`,
        `  );`,
        `}`,
      ].join('\n');

    case 'Cold Outreach Email':
      return [
        `**Subject:** Cutting release bottlenecks for ${shortSubject.slice(0, 42)}`,
        ``,
        `Hi Jordan,`,
        ``,
        `Noticed your engineering org shipped three major platform updates last quarter while keeping headcount lean.`,
        ``,
        `Teams scaling at that pace usually lose 6–9 hours per engineer weekly waiting on flaky test suites and manual release sign-offs. RGD AI compresses pipeline triage and automated verification into a single 14ms edge check.`,
        ``,
        `Worth a 12-minute walkthrough on Thursday to benchmark against your current CI setup?`,
        ``,
        `Best,`,
        `Workspace Team · RGD AI`,
      ].join('\n');

    case 'SQL Query':
      return [
        `-- Query generated for: ${shortSubject}`,
        `WITH monthly_mrr AS (`,
        `  SELECT`,
        `    workspace_id,`,
        `    DATE_TRUNC('month', billed_at) AS billing_month,`,
        `    SUM(amount_usd) AS mrr_usd,`,
        `    COUNT(DISTINCT active_seat_id) AS active_seats`,
        `  FROM enterprise_billing_ledger`,
        `  WHERE status = 'paid'`,
        `  GROUP BY 1, 2`,
        `)`,
        `SELECT`,
        `  curr.billing_month,`,
        `  ROUND(SUM(curr.mrr_usd) / NULLIF(SUM(prev.mrr_usd), 0) * 100, 2) AS net_revenue_retention_pct,`,
        `  SUM(curr.active_seats - COALESCE(prev.active_seats, 0)) AS net_new_seats`,
        `FROM monthly_mrr curr`,
        `LEFT JOIN monthly_mrr prev`,
        `  ON curr.workspace_id = prev.workspace_id`,
        `  AND curr.billing_month = prev.billing_month + INTERVAL '1 month'`,
        `GROUP BY 1`,
        `ORDER BY 1 DESC;`,
      ].join('\n');
  }
}

export function buildStudioOutput(params: {
  tool: StudioTool;
  model: string;
  tone: StudioTone;
  length: StudioLength;
  temperature: number;
  prompt: string;
}): string {
  const { tool, model, tone, length, temperature, prompt } = params;
  const cleanPrompt = prompt.trim() || 'Enterprise neural workflow automation launch';

  const toneDirective =
    tone === 'Bold'
      ? 'High-conviction executive positioning with sharp contrast.'
      : tone === 'Technical'
        ? 'Systems-level precision with architectural specificity.'
        : 'Clear, authoritative enterprise clarity.';

  if (tool === 'Code Architect') {
    return [
      `// Generated via ${model} · Tone: ${tone} · Temp: ${temperature.toFixed(1)}`,
      `// Blueprint: ${cleanPrompt}`,
      ``,
      `export interface NeuralTaskPayload {`,
      `  workspaceId: string;`,
      `  directive: string;`,
      `  maxLatencyMs: number;`,
      `}`,
      ``,
      `export async function executeWorkflowPipeline(payload: NeuralTaskPayload) {`,
      `  const startedAt = performance.now();`,
      `  const response = await fetch('https://edge.rgd.ai/v4/execute', {`,
      `    method: 'POST',`,
      `    headers: { 'Content-Type': 'application/json' },`,
      `    body: JSON.stringify({ ...payload, model: '${model}' }),`,
      `  });`,
      ``,
      `  if (!response.ok) {`,
      `    throw new Error(\`Pipeline failure: \${response.status}\`);`,
      `  }`,
      ``,
      `  return {`,
      `    result: await response.json(),`,
      `    durationMs: Math.round(performance.now() - startedAt),`,
      `  };`,
      `}`,
    ].join('\n');
  }

  const baseSections = [
    `# ${tool}: ${cleanPrompt.slice(0, 64)}`,
    ``,
    `> Synthesized by **${model}** · Voice: ${tone} (${toneDirective})`,
    ``,
    `## Strategic Core`,
    `Modern teams lose momentum bridging disconnected point solutions. Built around **${cleanPrompt}**, this workflow unifies intent parsing, policy enforcement, and structured execution inside a single deterministic pass.`,
    ``,
    `## Key Execution Pillars`,
    `- **Zero-Friction Orchestration:** Route high-priority briefs directly into production queues without manual formatting.`,
    `- **Consistent Governance:** Enforce brand voice guardrails and token budgets automatically across every department.`,
    `- **Measurable Output:** Track cycle-time compression, cost per run, and adoption telemetry in real time.`,
  ];

  if (length === 'Concise') {
    return baseSections.slice(0, 7).join('\n');
  }

  if (length === 'Comprehensive') {
    baseSections.push(
      ``,
      `## Rollout Checklist`,
      `1. **Week 1 — Connect Identity & Webhooks:** Provision workspace secrets and map existing event triggers.`,
      `2. **Week 2 — Calibrate Brand Guardrails:** Validate sample outputs across ${tone.toLowerCase()} presets.`,
      `3. **Week 3 — Production Cutover:** Enable multi-region failover and monitor SLA latency targets.`
    );
  }

  return baseSections.join('\n');
}

export function buildGenerationRecord(params: {
  tool: StudioTool;
  model: string;
  tone: StudioTone;
  prompt: string;
  output: string;
  tokensUsed?: number;
}): GenerationItem {
  const cleanPrompt = params.prompt.trim();
  const titleWords = cleanPrompt.split(/\s+/).slice(0, 6).join(' ');
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const createdAt = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

  return {
    id: `gen_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: titleWords.length > 0 ? titleWords : `${params.tool} Output`,
    tool: params.tool,
    model: params.model,
    tone: params.tone,
    prompt: cleanPrompt,
    output: params.output,
    wordCount: countWords(params.output),
    tokensUsed:
      typeof params.tokensUsed === 'number' && params.tokensUsed > 0
        ? params.tokensUsed
        : estimateTokens(params.output),
    creditsCost: GENERATION_CREDIT_COST,
    createdAt,
  };
}
