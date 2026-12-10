import type { StudioLength, StudioTone, StudioTool } from '../types/rgd';

export interface StudioGenerateInput {
  tool: StudioTool;
  model: string;
  tone: StudioTone;
  length: StudioLength;
  temperature: number;
  prompt: string;
  brandVoice?: string;
  userRole?: string;
}

export interface GeminiPromptPayload {
  systemInstruction: string;
  userPrompt: string;
  temperature: number;
}

const LENGTH_GUIDANCE: Record<StudioLength, string> = {
  Concise: 'Keep the response concise and high-impact (roughly 120–220 words).',
  Standard: 'Provide a balanced, thorough response with clear sections (roughly 280–450 words).',
  Comprehensive: 'Deliver an in-depth, comprehensive response with rich sections, actionable details, and examples (roughly 550–850 words).',
};

const TONE_GUIDANCE: Record<StudioTone, string> = {
  Professional: 'Adopt a clear, polished, executive-ready professional tone.',
  Bold: 'Adopt a sharp, confident, high-conviction tone that commands attention.',
  Technical: 'Adopt a precise, engineering-first technical tone with concrete architecture details.',
};

const TOOL_GUIDANCE: Record<StudioTool, string> = {
  'Blog Post': 'Structure this as an engaging, SEO-friendly Markdown blog post with a compelling H1 title, structured H2/H3 sections, key takeaways, and a closing call-to-action.',
  'Landing Page Copy': 'Structure this as conversion-focused SaaS landing page copy in Markdown with a headline, subheadline, primary CTAs, value pillars, and objection handling.',
  'Code Architect': 'Provide production-grade code and architectural explanation in clean Markdown using fenced TypeScript/SQL/config code blocks, edge-case notes, and clear setup steps.',
  'Ad Script': 'Write a crisp, high-converting ad script in Markdown with hook variations, problem/solution beats, visual cues, and a closing CTA.',
};

export function buildStudioGeminiRequest(input: StudioGenerateInput): GeminiPromptPayload {
  const cleanPrompt = input.prompt.trim();
  const clampedTemp = Number.isFinite(input.temperature)
    ? Math.min(1, Math.max(0.1, Number(input.temperature.toFixed(2))))
    : 0.6;

  const tool = input.tool || 'Landing Page Copy';
  const tone = input.tone || 'Professional';
  const length = input.length || 'Standard';

  const systemParts = [
    `You are RGD AI (${input.model || 'RGD-Ultra v4'}), an enterprise neural workflow assistant.`,
    `Format all responses in clean, well-structured Markdown.`,
    TOOL_GUIDANCE[tool] ?? TOOL_GUIDANCE['Landing Page Copy'],
    TONE_GUIDANCE[tone] ?? TONE_GUIDANCE.Professional,
    LENGTH_GUIDANCE[length] ?? LENGTH_GUIDANCE.Standard,
  ];

  if (input.userRole?.trim()) {
    systemParts.push(`Tailor framing and examples for a user whose role is: ${input.userRole.trim()}.`);
  }
  if (input.brandVoice?.trim()) {
    systemParts.push(`Follow this workspace Brand Voice directive: "${input.brandVoice.trim()}".`);
  }

  const userPrompt = [
    `Workflow Tool: ${tool}`,
    `Voice Tone: ${tone}`,
    `Target Length: ${length}`,
    ``,
    `User Prompt Brief:`,
    cleanPrompt,
  ].join('\n');

  return {
    systemInstruction: systemParts.join(' '),
    userPrompt,
    temperature: clampedTemp,
  };
}
