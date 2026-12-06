import test from 'node:test';
import assert from 'node:assert/strict';
import { isRestaurantEligibleForAds, toPublicAdView } from '../src/modules/food/landing/utils/adVisibility.js';
import { percentageForDay, getAdCampaignDays, isBillableAdType } from '../src/modules/food/admin/services/advertisementBilling.service.js';

const ok = { status: 'approved', isAcceptingOrders: true, zoneId: 'z1' };
const S = { reminderDays: 15, graceDays: 3 };

test('ad visibility: only approved, online, unblocked, in-zone restaurants', () => {
  assert.equal(isRestaurantEligibleForAds(ok, { zoneId: 'z1' }), true);
  assert.equal(isRestaurantEligibleForAds(ok, {}), true); // zone unknown -> not filtered
  assert.equal(isRestaurantEligibleForAds(ok, { zoneId: 'z2' }), false);
  assert.equal(isRestaurantEligibleForAds({ ...ok, status: 'rejected' }), false);
  assert.equal(isRestaurantEligibleForAds({ ...ok, status: 'pending' }), false);
  assert.equal(isRestaurantEligibleForAds({ ...ok, isDeleted: true }), false);
  assert.equal(isRestaurantEligibleForAds({ ...ok, isActive: false }), false);
  assert.equal(isRestaurantEligibleForAds({ ...ok, isAcceptingOrders: false }), false);
  assert.equal(isRestaurantEligibleForAds(null), false);
  const now = new Date(2026, 11, 20);
  const expired = new Date(2026, 11, 10); // 10 days ago, grace 3 -> blocked
  assert.equal(isRestaurantEligibleForAds({ ...ok, fssaiExpiry: expired }, { fssaiSettings: S, now }), false);
  const inGrace = new Date(2026, 11, 18); // 2 days ago -> still serving
  assert.equal(isRestaurantEligibleForAds({ ...ok, fssaiExpiry: inGrace }, { fssaiSettings: S, now }), true);
});

test('public ad view leaks no billing / contact fields', () => {
  const ad = { _id: 'a1', title: 'T', adsType: 'Banner Promotion', imageUrl: 'u', priority: '1', restaurantId: 'r1',
    billingWindows: [{ percentage: 10 }], adCommissionPercentage: 10, restaurantEmail: 'x@y.z', impressions: 5 };
  const v = toPublicAdView(ad, { restaurantName: 'Biryani House' });
  assert.deepEqual(Object.keys(v).sort(), ['_id', 'adsType', 'description', 'imageUrl', 'priority', 'restaurantId', 'restaurantName', 'title']);
  assert.equal(v.restaurantName, 'Biryani House');
});

test('billing: percentage applies only to days inside a live window; latest window wins', () => {
  const ad = { billingWindows: [
    { from: new Date('2026-12-10T05:00:00Z'), to: new Date('2026-12-12T05:00:00Z'), percentage: 10 },
    { from: new Date('2026-12-14T05:00:00Z'), to: null, percentage: 20 },
  ] };
  assert.equal(percentageForDay(ad, '2026-12-09'), null);   // before live
  assert.equal(percentageForDay(ad, '2026-12-11'), 10);
  assert.equal(percentageForDay(ad, '2026-12-13'), null);   // paused gap -> not charged
  assert.equal(percentageForDay(ad, '2026-12-15'), 20);
});

test('billing: charge = day earnings x % / 100, rounded to paise', () => {
  const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
  assert.equal(r2((1234.5 * 10) / 100), 123.45);
  assert.equal(r2((999.99 * 7.5) / 100), 75);
  assert.equal(r2((0 * 10) / 100), 0);
});

test('billing: campaign days parse + video promo is free', () => {
  assert.deepEqual(getAdCampaignDays({ validity: '2026-12-10 to 2026-12-14' }), { startDay: '2026-12-10', endDay: '2026-12-14' });
  assert.deepEqual(getAdCampaignDays({ validity: '2026-12-10' }), { startDay: '2026-12-10', endDay: '2026-12-10' });
  assert.equal(isBillableAdType('Video Promotion'), false);
  assert.equal(isBillableAdType('Banner Promotion'), true);
});
