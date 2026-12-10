import React, { useEffect, useState } from 'react';
import { Check, CreditCard, Lock, X } from 'lucide-react';
import type { BillingCycle, PlanPricingMap, PlanTier } from '../types/rgd';
import { PLAN_CATALOG, getPlanPrice } from '../utils/rgdEngine';

interface CheckoutModalProps {
  planTier: PlanTier | null;
  billingCycle: BillingCycle;
  defaultCardName?: string;
  planPrices?: PlanPricingMap;
  annualDiscountPct?: number;
  onClose: () => void;
  onConfirmUpgrade: (tier: PlanTier, cycle: BillingCycle) => void;
}

export function CheckoutModal({
  planTier,
  billingCycle,
  defaultCardName = '',
  planPrices,
  annualDiscountPct = 25,
  onClose,
  onConfirmUpgrade,
}: CheckoutModalProps) {
  const [cardName, setCardName] = useState(defaultCardName);
  const [cardNumber, setCardNumber] = useState('4242 •••• •••• 4242');
  const [expiry, setExpiry] = useState('09/29');
  const [cvc, setCvc] = useState('842');
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (planTier) {
      setCardName(defaultCardName || '');
    }
  }, [planTier, defaultCardName]);

  if (!planTier) return null;

  const plan = PLAN_CATALOG[planTier];
  const unitPrice = getPlanPrice(planTier, billingCycle, planPrices, annualDiscountPct);
  const dueToday = billingCycle === 'annual' ? unitPrice * 12 : unitPrice;

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardName.trim() || !cardNumber.trim() || !expiry.trim() || !cvc.trim()) {
      return;
    }
    setProcessing(true);
    window.setTimeout(() => {
      setProcessing(false);
      onConfirmUpgrade(planTier, billingCycle);
    }, 350);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-slate-900/40 backdrop-blur-md p-3 sm:p-4 overflow-y-auto"
    >
      <div className="my-auto w-full max-w-lg max-h-[calc(100dvh-1.5rem)] overflow-y-auto rounded-2xl border border-indigo-950/[0.1] bg-white/95 backdrop-blur-xl p-5 sm:p-6 shadow-[0_28px_70px_-18px_rgba(37,99,235,0.28)] text-[#0B1021]">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200/80 pb-4">
          <div>
            <h2 id="checkout-modal-title" className="font-display text-lg font-bold text-[#0B1021]">
              Upgrade to {plan.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {billingCycle === 'annual' ? `Annual billing (${annualDiscountPct}% discount applied)` : 'Monthly billing'} · Instant provisioning
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0B1021] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-indigo-950/[0.08] bg-[#F4F7FF] p-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#0B1021]">
              {plan.name} Plan ({billingCycle === 'annual' ? 'Annual' : 'Monthly'})
            </p>
            <p className="text-xs text-[#2557F4] font-medium mt-0.5 tabular-nums">
              +{plan.creditsIncluded.toLocaleString()} Neural Credits added immediately
            </p>
          </div>
          <div className="text-right">
            <p className="font-display text-xl font-bold text-[#0B1021] tabular-nums">
              ${dueToday.toLocaleString()}
            </p>
            <p className="text-xs text-slate-500 tabular-nums">
              ${unitPrice}/mo{billingCycle === 'annual' ? ' billed yearly' : ''}
            </p>
          </div>
        </div>

        <form onSubmit={handleConfirm} className="mt-5 space-y-4">
          <div>
            <label htmlFor="checkout-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Cardholder Name
            </label>
            <input
              id="checkout-name"
              type="text"
              required
              value={cardName}
              onChange={(e) => setCardName(e.target.value)}
              placeholder="Cardholder full name"
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2 text-sm text-[#0B1021] placeholder:text-slate-400 focus:border-[#2557F4] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="checkout-card" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Card Number (Demo Sandbox)
            </label>
            <div className="relative">
              <CreditCard className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="checkout-card"
                type="text"
                required
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] pl-10 pr-3.5 py-2 text-sm font-mono tabular-nums text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="checkout-exp" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Expiration
              </label>
              <input
                id="checkout-exp"
                type="text"
                required
                value={expiry}
                onChange={(e) => setExpiry(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2 text-sm font-mono tabular-nums text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="checkout-cvc" className="block text-xs font-semibold text-slate-700 mb-1.5">
                CVC
              </label>
              <input
                id="checkout-cvc"
                type="text"
                required
                value={cvc}
                onChange={(e) => setCvc(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2 text-sm font-mono tabular-nums text-[#0B1021] focus:border-[#2557F4] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              256-bit TLS encrypted demo checkout
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={processing}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2557F4] to-[#4F46E5] px-5 py-2 text-xs font-semibold text-white hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shadow-md shadow-blue-600/20 disabled:opacity-60"
              >
                <Check className="w-3.5 h-3.5" />
                {processing ? 'Processing...' : 'Confirm & Upgrade'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
