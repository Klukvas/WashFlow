import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n';
import { PricingSection } from '../PricingSection';
import {
  PLAN_CATALOG,
  PLAN_LIMITS,
  PlanTier,
  TRIAL_DURATION_DAYS,
} from '../../../../../../src/modules/subscriptions/plan.constants';

vi.mock('@/shared/stores/auth-modal.store', () => ({
  useAuthModalStore: (
    selector: (state: { open: (mode: string) => void }) => unknown,
  ) => selector({ open: vi.fn() }),
}));

const PLAN_KEYS = ['starter', 'business', 'enterprise'] as const;

const catalogByTier = Object.fromEntries(
  PLAN_CATALOG.map((plan) => [plan.tier, plan]),
) as Record<
  (typeof PLAN_CATALOG)[number]['tier'],
  (typeof PLAN_CATALOG)[number]
>;

const tierByKey: Record<(typeof PLAN_KEYS)[number], PlanTier> = {
  starter: PlanTier.STARTER,
  business: PlanTier.BUSINESS,
  enterprise: PlanTier.ENTERPRISE,
};

type Lang = 'en' | 'uk';

function parseLimitLine(line: string, lang: Lang): number | null {
  if (lang === 'en') {
    if (/^Unlimited /i.test(line)) return null;
    const match = line.match(/^(\d+)/);
    return match ? Number(match[1]) : NaN;
  }
  if (/^Необмежено /i.test(line)) return null;
  const match = line.match(/^(\d+)/);
  return match ? Number(match[1]) : NaN;
}

function limitsFromFeatures(features: string[], lang: Lang) {
  expect(features.length).toBeGreaterThanOrEqual(4);
  return {
    users: parseLimitLine(features[0], lang),
    branches: parseLimitLine(features[1], lang),
    workPosts: parseLimitLine(features[2], lang),
    services: parseLimitLine(features[3], lang),
  };
}

function trialLimitsFromNote(note: string, lang: Lang) {
  if (lang === 'en') {
    const match = note.match(
      /Trial limits: (\d+) users, (\d+) branches, (\d+) work posts, (\d+) services/,
    );
    expect(match).not.toBeNull();
    return {
      users: Number(match![1]),
      branches: Number(match![2]),
      workPosts: Number(match![3]),
      services: Number(match![4]),
    };
  }
  const match = note.match(
    /Ліміти тріалу: (\d+) користувачів, (\d+) філіали, (\d+) постів, (\d+) послуг/,
  );
  expect(match).not.toBeNull();
  return {
    users: Number(match![1]),
    branches: Number(match![2]),
    workPosts: Number(match![3]),
    services: Number(match![4]),
  };
}

function renderPricing(lang: Lang) {
  i18n.changeLanguage(lang);
  return render(
    <I18nextProvider i18n={i18n}>
      <PricingSection />
    </I18nextProvider>,
  );
}

describe('PricingSection ↔ PLAN_CATALOG', () => {
  beforeAll(() => {
    for (const plan of PLAN_CATALOG) {
      expect(plan.yearlyPrice).toBe(plan.monthlyPrice * 10);
    }
  });

  describe.each<Lang>(['en', 'uk'])('%s', (lang) => {
    it('matches plan cards to the catalogue and trial limits', () => {
      renderPricing(lang);

      const sharedTailByPlan: string[][] = [];

      for (const key of PLAN_KEYS) {
        const tier = tierByKey[key];
        const catalog = catalogByTier[tier];

        const name = i18n.t(`pricing.plans.${key}.name`, { ns: 'landing' });
        const price = i18n.t(`pricing.plans.${key}.price`, { ns: 'landing' });
        const features = i18n.t(`pricing.plans.${key}.features`, {
          ns: 'landing',
          returnObjects: true,
        }) as string[];
        const naFeatures = i18n.t(`pricing.plans.${key}.naFeatures`, {
          ns: 'landing',
          returnObjects: true,
        }) as string[];

        expect(screen.getByText(name)).toBeInTheDocument();
        expect(price).toBe(`$${catalog.monthlyPrice}`);
        expect(screen.getAllByText(price).length).toBeGreaterThan(0);

        const parsed = limitsFromFeatures(features, lang);
        expect(parsed.users).toBe(catalog.limits.users);
        expect(parsed.branches).toBe(catalog.limits.branches);
        expect(parsed.workPosts).toBe(catalog.limits.workPosts);
        expect(parsed.services).toBe(catalog.limits.services);

        expect(naFeatures).toEqual([]);
        for (const feature of features) {
          expect(screen.getAllByText(feature).length).toBeGreaterThan(0);
        }

        sharedTailByPlan.push(features.slice(4));
      }

      expect(sharedTailByPlan[1]).toEqual(sharedTailByPlan[0]);
      expect(sharedTailByPlan[2]).toEqual(sharedTailByPlan[0]);

      const subtitle = i18n.t('pricing.subtitle', { ns: 'landing' });
      expect(subtitle).toContain(String(TRIAL_DURATION_DAYS));

      const note = i18n.t('pricing.note', { ns: 'landing' });
      const trialFromNote = trialLimitsFromNote(note, lang);
      const trial = PLAN_LIMITS[PlanTier.TRIAL];
      expect(trialFromNote.users).toBe(trial.users);
      expect(trialFromNote.branches).toBe(trial.branches);
      expect(trialFromNote.workPosts).toBe(trial.workPosts);
      expect(trialFromNote.services).toBe(trial.services);
    });
  });
});
