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

`gstOnPayout` is **never silently folded into a smaller `restaurantShare` with no visibility** — it is always exposed as its own field so the app can show it as a line item, not just a smaller total.

Quick-commerce (`quick`) orders are unaffected — payout GST only applies to the food-earning path (`restaurantShare`), not the seller-share path (`sellerShare`) used by quick orders.

## 2. Where to read it

| Field | Where | Meaning |
|---|---|---|
| `restaurantGstOnPayout` | New-order socket payload `pricing.restaurantGstOnPayout` (and top-level) | GST amount for this order, computed live when the order lands — show in the **first incoming-order popup** |
| `payoutGstRate` | Same payload, `pricing.payoutGstRate` (and top-level) | Rate used, for the `(X%)` label next to the amount |
| `earningBreakdown.gstOnPayout` / `.gstRate` | `GET` order detail (restaurant order view/history) | Same figure, sourced from the settled `FoodTransaction`, for the "how your earning is calculated" breakdown |
| `earningBreakdown.isRetroactiveGstDisplay` | Same response | `true` only for orders placed **before** this feature existed — see §4. When `true`, do **not** subtract `gstOnPayout` from the restaurant's earning total shown elsewhere in the screen; it is informational only |
| `earningBreakdown.netEarning` | Same response | Final restaurant earning for the order — already net of GST when `isRetroactiveGstDisplay` is `false`/absent |

If `restaurantGstOnPayout` / `gstOnPayout` is `0` or absent, don't show the GST row at all (most orders, before the admin configures a rate, will be like this).

## 3. UI placement (reference — web already does this, mirror in Flutter)

- **Incoming order popup** (first thing restaurant sees): small line under the total — "GST on payout (deducted from your earning) ₹X.XX" — informational, doesn't change the bill total shown to the restaurant for prep purposes.
- **Order card / order list earning breakdown**: a red/amber "GST on Payout (X%)" row, between Commission and the final "Your Earning" row, same place discounts/delivery-fee deductions already show.
- **Order detail "how your earning is calculated"**: same row, placed after Quick order share and before any refund/rounding adjustment line. If `isRetroactiveGstDisplay` is true, show a small note: *"This order was placed before GST-on-payout started — shown here for your records only, your earning above was not reduced."*

## 4. Pre-feature (old) orders

Orders created before this feature existed got a **safe, display-only backfill**: `restaurantGstOnPayout` / `restaurantGstRate` were added to old `FoodTransaction` docs for transparency, but their `restaurantShare` (the actual payout/withdrawal-balance number) was **not** reduced — because that balance may already have been withdrawn/settled, and retroactively shrinking it would create a mismatch with money already paid out.

`earningBreakdown.isRetroactiveGstDisplay = true` flags exactly this case. Flutter must check this flag before treating `gstOnPayout` as "money that was actually deducted" — for these orders it's a retroactive estimate for the restaurant's own GST filing records, not a real adjustment to what they were paid.

## 5. Admin side (web only)

Admin Fee Settings has a new field "Restaurant Payout GST Rate (%)" next to the existing customer-facing GST Rate. Transaction Report, Restaurant Report, and the admin order-detail billing breakdown all show the new GST-on-payout figures alongside existing commission/earning numbers — no Flutter equivalent needed unless an admin mobile app is ever built.
