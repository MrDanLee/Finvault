import { describe, it, expect } from 'vitest';
import { mapPaymentStatus } from './payment.service.js';
import { mapSubscriptionStatus, planForPriceId } from './subscription.service.js';
import { planFeatures, planHasFeature } from './features.service.js';
import { TEST_ENV } from '../../test/env.js';

describe('mapPaymentStatus', () => {
  it('traduce los estados de Stripe', () => {
    expect(mapPaymentStatus('succeeded')).toBe('SUCCEEDED');
    expect(mapPaymentStatus('processing')).toBe('PROCESSING');
    expect(mapPaymentStatus('requires_action')).toBe('REQUIRES_ACTION');
    expect(mapPaymentStatus('requires_payment_method')).toBe('PENDING');
    expect(mapPaymentStatus('canceled')).toBe('CANCELED');
    expect(mapPaymentStatus('algo_raro')).toBe('PENDING');
  });
});

describe('mapSubscriptionStatus', () => {
  it('traduce los estados de suscripción', () => {
    expect(mapSubscriptionStatus('active')).toBe('ACTIVE');
    expect(mapSubscriptionStatus('past_due')).toBe('PAST_DUE');
    expect(mapSubscriptionStatus('canceled')).toBe('CANCELED');
    expect(mapSubscriptionStatus('incomplete')).toBe('INCOMPLETE');
  });
});

describe('planForPriceId', () => {
  it('deduce el plan a partir del priceId', () => {
    expect(planForPriceId(TEST_ENV, TEST_ENV.STRIPE_PRICE_PRO!)).toBe('PRO');
    expect(planForPriceId(TEST_ENV, TEST_ENV.STRIPE_PRICE_ENTERPRISE!)).toBe('ENTERPRISE');
    expect(planForPriceId(TEST_ENV, 'price_desconocido')).toBe('FREE');
    expect(planForPriceId(TEST_ENV, null)).toBe('FREE');
  });
});

describe('planFeatures', () => {
  it('FREE no tiene analítica avanzada ni multiusuario', () => {
    const f = planFeatures('FREE');
    expect(f.advancedAnalytics).toBe(false);
    expect(f.multiUser).toBe(false);
    expect(planHasFeature('FREE', 'advancedAnalytics')).toBe(false);
  });
  it('PRO desbloquea analítica avanzada', () => {
    expect(planHasFeature('PRO', 'advancedAnalytics')).toBe(true);
    expect(planHasFeature('PRO', 'multiUser')).toBe(false);
  });
  it('ENTERPRISE lo desbloquea todo', () => {
    const f = planFeatures('ENTERPRISE');
    expect(f.multiUser).toBe(true);
    expect(f.prioritySupport).toBe(true);
  });
});
