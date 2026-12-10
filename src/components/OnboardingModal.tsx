import React, { useEffect, useState } from 'react';
import { ArrowRight, Briefcase, Sparkles, User } from 'lucide-react';
import { PERSONA_ROLES } from '../utils/rgdEngine';
import { RgdLogo } from './RgdLogo';

interface OnboardingModalProps {
  isOpen: boolean;
  initialName?: string;
  initialRole?: string;
  onComplete: (profile: { name: string; role: string }) => void;
}

export function OnboardingModal({
  isOpen,
  initialName = '',
  initialRole = '',
  onComplete,
}: OnboardingModalProps) {
  const [name, setName] = useState(initialName);
  const [role, setRole] = useState(initialRole);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(initialName);
      setRole(initialRole);
      setError('');
    }
  }, [isOpen, initialName, initialRole]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanRole = role.trim();

    if (cleanName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!cleanRole) {
      setError('Please choose your role or persona.');
      return;
    }

    onComplete({ name: cleanName, role: cleanRole });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-modal-title"
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/45 backdrop-blur-md p-3 sm:p-4 overflow-y-auto"
    >
      <div className="my-auto w-full max-w-md max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl border border-indigo-950/[0.1] bg-white/95 backdrop-blur-xl p-5 sm:p-7 shadow-[0_28px_70px_-18px_rgba(37,99,235,0.28)] text-[#0B1021]">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 pb-4">
          <div className="flex items-center gap-3">
            <RgdLogo compact variant="light" />
            <div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#2557F4]">
                <Sparkles className="w-3 h-3" />
                Personalize Workspace
              </span>
              <h2
                id="onboarding-modal-title"
                className="font-display text-lg font-bold text-[#0B1021] mt-0.5"
              >
                Complete Your Profile
              </h2>
            </div>
          </div>
        </div>

        <p className="mt-4 text-xs text-slate-600 leading-relaxed">
          Tell RGD AI who you are so we can tailor your workspace greeting and AI Studio outputs.
          You can update these details anytime in Workspace Settings.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="onboarding-name"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Full Name
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="onboarding-name"
                type="text"
                autoFocus
                autoComplete="name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Enter your full name"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-10 pr-3.5 py-2.5 text-sm text-[#0B1021] placeholder:text-slate-400 focus:border-[#2557F4] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="onboarding-role"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Role / Persona
            </label>
            <div className="relative">
              <Briefcase className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                id="onboarding-role"
                value={role}
                onChange={(e) => {
                  setRole(e.target.value);
                  if (error) setError('');
                }}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-10 pr-3.5 py-2.5 text-sm text-[#0B1021] focus:border-[#2557F4] focus:outline-none cursor-pointer"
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

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2557F4] to-[#4F46E5] px-4 py-2.5 text-sm font-semibold text-white hover:brightness-110 transition-all cursor-pointer shadow-md shadow-blue-600/20"
          >
            Continue to Workspace
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
