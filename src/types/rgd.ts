export type AppView = 'landing' | 'user' | 'admin';

export type UserTab = 'overview' | 'studio' | 'history' | 'apikeys' | 'billing' | 'settings';

export type AdminTab = 'overview' | 'users' | 'controls';

export type PlanTier = 'Starter' | 'Pro' | 'Enterprise';

export type BillingCycle = 'monthly' | 'annual';

export type SandboxMode =
  | 'SaaS Copywriter'
  | 'React Component'
  | 'Cold Outreach Email'
  | 'SQL Query';

export type StudioTool =
  | 'Blog Post'
  | 'Landing Page Copy'
  | 'Code Architect'
  | 'Ad Script';

export type StudioTone = 'Professional' | 'Bold' | 'Technical';

export type StudioLength = 'Concise' | 'Standard' | 'Comprehensive';

export interface PlanDefinition {
  tier: PlanTier;
  name: string;
  audience: string;
  monthlyPrice: number;
  creditsIncluded: number;
  rateLimit: string;
  supportTier: string;
  popular?: boolean;
  features: string[];
}

export interface AIModelConfig {
  id: string;
  name: string;
  specialty: string;
  latencyMs: number;
  enabled: boolean;
}

export interface GenerationItem {
  id: string;
  title: string;
  tool: StudioTool;
  model: string;
  tone: StudioTone;
  prompt: string;
  output: string;
  wordCount: number;
  tokensUsed: number;
  creditsCost: number;
  createdAt: string;
}

export interface ApiKeyItem {
  id: string;
  name: string;
  key: string;
  createdAt: string;
  lastUsed: string;
}

export type UserAccountStatus = 'Active' | 'Suspended';

export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  region: string;
  plan: PlanTier;
  credits: number;
  status: UserAccountStatus;
  totalSpent: number;
}

export interface WorkspaceUserProfile {
  name: string;
  email: string;
  company: string;
  role: string;
  plan: PlanTier;
  billingCycle: BillingCycle;
  creditsRemaining: number;
  creditsTotal: number;
  brandVoice: string;
  webhookUrl: string;
}

export interface MonthlyRevenuePoint {
  month: string;
  revenue: number;
  growthPct: number;
}

export type AuditCategory = 'Model' | 'Security' | 'Billing' | 'Tenant' | 'System';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  category: AuditCategory;
  action: string;
}

export interface AdminSystemSettings {
  creditCostPerRun: number;
  defaultSignupCredits: number;
  rateLimitRpm: number;
  maxContextTokens: number;
  annualDiscountPct: number;
  zeroPromptRetention: boolean;
  piiRedaction: boolean;
  requireSignedWebhooks: boolean;
  enforceSamlSso: boolean;
  allowPublicSignups: boolean;
  showLiveTelemetry: boolean;
}

export type PlanPricingMap = Record<PlanTier, number>;

export interface RgdDatabaseState {
  announcementBanner: string;
  maintenanceMode: boolean;
  systemSettings: AdminSystemSettings;
  planPrices: PlanPricingMap;
  auditLogs: AuditLogEntry[];
  userProfile: WorkspaceUserProfile;
  generations: GenerationItem[];
  apiKeys: ApiKeyItem[];
  managedUsers: ManagedUser[];
  models: AIModelConfig[];
  mrrDelta: number;
  tokensProcessedBillions: number;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
