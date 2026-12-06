# Restaurant Payout GST Flow

For the Flutter team. Base URL: `/api/v1`. One app involved: **Restaurant app** (sees GST deducted from its own earning). Admin dashboard also displays this (web only, no Flutter work needed there).

## 1. What this is

Admin can configure a **payout GST rate** (`payoutGstRate`, % — Admin → Fee Settings, admin-only, not in any public API). This is deducted from the restaurant's earning **after commission**, on **every food/mixed order** — separate from the customer-facing `gstRate` (which stays on the customer's bill and is admin's revenue, not a restaurant deduction).

Formula, applied once per order at order-creation time:

```
restaurantNet = subtotal + packagingFee
               − restaurantDeliveryFee (if restaurant-funded)
               − commission
               − restaurantDiscountShare (menu + coupon, restaurant's share)
gstOnPayout   = round(restaurantNet × payoutGstRate / 100)
restaurantShare = restaurantNet − gstOnPayout        // what the restaurant actually gets paid
```

Example (matches the numbers you'll see on screen): subtotal ₹200, packaging ₹20 → restaurantNet before GST = ₹220.
Commission 15% of ₹200 = ₹30 → restaurantNet = ₹190. GST 10% of **₹190** (not of ₹200 — it's applied
*after* commission, by design) = ₹19. Final restaurant earning = ₹190 − ₹19 = **₹171**.

`gstOnPayout` is **never silently folded into a smaller `restaurantShare` with no visibility** — it is always exposed as its own field so the app can show it as a line item, not just a smaller total.

Quick-commerce (`quick`) orders are unaffected — payout GST only applies to the food-earning path (`restaurantShare`), not the seller-share path (`sellerShare`) used by quick orders.

### 1.1 Fixed: field now exists from order-creation, not just settlement (2026-12-06)

Previously, `restaurantGstOnPayout` / `payoutGstRate` were computed **only** inside
`foodTransaction.service.js`'s `createInitialTransaction`, which runs when the order's
settlement ledger entry is created — a separate, later step from the order itself. Every
screen that read `order.pricing.restaurantGstOnPayout` directly (incoming-order popup,
admin order-detail modal, printed invoices) saw it as missing/0 and either hid the GST
row entirely or showed an overstated "net payable" that didn't match the actual (correct)
settled payout.

`calculateOrder` (`Backend/src/modules/food/orders/services/order.service.js`) now computes
the same formula at order-creation time and stores it on `order.pricing.restaurantGstOnPayout`
/ `order.pricing.payoutGstRate`, so the order and its later settlement transaction always
agree — no screen depends on the transaction existing yet to show the correct figure.

This does **not** change the math (§1's formula is unchanged) — it only makes the
already-correct number visible everywhere, from the moment the order is placed.

## 2. Where to read it

| Field | Where | Meaning |
|---|---|---|
| `restaurantGstOnPayout` | `order.pricing.restaurantGstOnPayout` — present from the moment the order is created (new-order socket payload, admin order-detail API, printed invoice, everywhere `order.pricing` is read) | GST amount for this order, computed at order-creation time — show in the **first incoming-order popup** and the admin order-detail modal |
| `payoutGstRate` | `order.pricing.payoutGstRate` | Rate used, for the `(X%)` label next to the amount |
| `earningBreakdown.gstOnPayout` / `.gstRate` | `GET` order detail (restaurant order view/history) | Same figure, sourced from the settled `FoodTransaction`, for the "how your earning is calculated" breakdown — matches `order.pricing.restaurantGstOnPayout` for any order created after 2026-12-06 (see §1.1) |
| `earningBreakdown.isRetroactiveGstDisplay` | Same response | `true` only for orders placed **before** this feature existed at all (§4) — distinct from orders placed between the feature's original launch and the §1.1 fix, which DO have a real `gstOnPayout` deduction, just weren't showing it on every screen. When `true`, do **not** subtract `gstOnPayout` from the restaurant's earning total shown elsewhere in the screen; it is informational only |
| `earningBreakdown.netEarning` | Same response | Final restaurant earning for the order — already net of GST when `isRetroactiveGstDisplay` is `false`/absent |

If `restaurantGstOnPayout` / `gstOnPayout` is `0` or absent, don't show the GST row at all (most orders, before the admin configures a rate, will be like this). This is also expected — not a bug — for any order **created before the §1.1 fix was deployed**: its `order.pricing` genuinely never had the field computed, only its settlement transaction did (and only if it was created after the original feature launch).

## 3. UI placement (reference — web already does this, mirror in Flutter)

- **Incoming order popup** (first thing restaurant sees): small line under the total — "GST on payout (deducted from your earning) ₹X.XX" — informational, doesn't change the bill total shown to the restaurant for prep purposes.
- **Order card / order list earning breakdown**: a red/amber "GST on Payout (X%)" row, between Commission and the final "Your Earning" row, same place discounts/delivery-fee deductions already show.
- **Order detail "how your earning is calculated"**: same row, placed after Quick order share and before any refund/rounding adjustment line. If `isRetroactiveGstDisplay` is true, show a small note: *"This order was placed before GST-on-payout started — shown here for your records only, your earning above was not reduced."*

## 4. Pre-feature (old) orders

Orders created before this feature existed got a **safe, display-only backfill**: `restaurantGstOnPayout` / `restaurantGstRate` were added to old `FoodTransaction` docs for transparency, but their `restaurantShare` (the actual payout/withdrawal-balance number) was **not** reduced — because that balance may already have been withdrawn/settled, and retroactively shrinking it would create a mismatch with money already paid out.

`earningBreakdown.isRetroactiveGstDisplay = true` flags exactly this case. Flutter must check this flag before treating `gstOnPayout` as "money that was actually deducted" — for these orders it's a retroactive estimate for the restaurant's own GST filing records, not a real adjustment to what they were paid.

## 5. Admin side (web only)

Admin Fee Settings has a new field "Restaurant Payout GST Rate (%)" next to the existing customer-facing GST Rate. The following now show the GST-on-payout figures alongside existing commission/earning numbers (no Flutter equivalent needed unless an admin mobile app is ever built):

- Transaction Report (summary card + per-row column)
- Restaurant Report ("Total GST on Payout" column)
- Admin order-detail billing breakdown (`ViewOrderDialog`) — "GST on Payout" row + corrected "Net Payable to Restaurant"
- Admin dashboard — new "Restaurant Payout GST" stat card (period total, separate from the pre-existing customer-facing "GST" card which is tax collected on the customer's bill, not this)
- Admin POS restaurant analytics ("Financial Breakdown" panel)
- Restaurant Hub Finance — Payouts tab ("Cycle GST on payout" card) and Invoices tab (summary grid + per-order line)
- Printed invoices (admin copy)

## 6. Verifying the fix

To confirm `restaurantGstOnPayout` is populating correctly end-to-end, place **one fresh order** after the §1.1 deploy date (any order created before that date will correctly show no GST, per §2) and check:

1. Restaurant's incoming-order popup shows a "GST on Payout" line immediately (no page refresh / later re-fetch needed).
2. Admin → Orders → that order's view dialog shows the same "GST on Payout" row and a "Net Payable to Restaurant" that matches `gross − commission − GST` (not `gross − commission` alone).
3. Once delivered/settled, the restaurant's Order Details "how your earning is calculated" breakdown shows the identical GST amount — it should never differ from what the popup/admin-view showed at order-creation time.
