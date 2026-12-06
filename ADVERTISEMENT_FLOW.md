# Advertisement (Ad Banner) Flow: Create → Approve → Show → Click → Billing

For the Flutter team. Base URL: `/api/v1`. Two apps are involved: **Restaurant app** (create/manage ads, see charges) and **User app** (see + tap ads).

## 1. Ad lifecycle

| Step | Who | API / result |
|---|---|---|
| Create | Restaurant (approved only) | `POST /food/restaurant/advertisements` multipart: `title`, `adsType`, `validity` (`YYYY-MM-DD` or `YYYY-MM-DD to YYYY-MM-DD`, IST, start not in the past), optional `description`, file `image`. Status = `Pending` |
| Edit | Restaurant | `PUT /food/restaurant/advertisements/:id` → ad returns to `Pending` (`requestType: update`) |
| Approve / Reject | Admin | `PATCH /food/admin/advertisements/:id/status` `{status: "Approved"\|"Rejected"}`. Approval starts billing. Cannot approve a paused ad or one whose validity already ended |
| Pause / Resume | Restaurant | `PATCH /food/restaurant/advertisements/:id/pause` (toggles Approved ↔ Paused). Billing stops while paused |
| Delete | Restaurant / Admin | soft delete; billing stops |
| Priority | Admin | `PATCH /food/admin/advertisements/:id/priority` `{priority: "1"\|"2"\|"3"}` (1 = shown first) |

Ad types allowed: `Image Promotion`, `Banner Promotion`, `Restaurant Promotion`. `Video Promotion` is discontinued.
Admin can also create an ad for a restaurant (`POST /food/admin/advertisements`, auto-approved by default).

Restaurant list/detail rows carry: `status` (Pending / Approved / Rejected / Paused / Expired), `paymentStatus`, `adCommissionPercentage`, `chargedTotal`, `chargedOutstanding`, `chargedDays`, and **`impressions`, `clicks`**.

## 2. User app: which ads are shown

`GET /food/advertisements/public?zoneId=<user's zone id>` (no auth). Send the user's current `zoneId` (same value used for hero banners). If omitted, zone is not filtered.

An ad is returned only if **all** are true:
- ad is `Approved`, not deleted, not Video type, and today is within its start/end date;
- its restaurant is `approved`, not deleted/inactive, **online** (`isAcceptingOrders`), **not FSSAI-blocked** (see FSSAI_EXPIRY_FLOW.md);
- the restaurant belongs to the user's `zoneId` (when sent).

Sorted by priority (1 first), then newest. Response (only these fields, nothing about billing):

```json
{ "data": { "advertisements": [
  { "_id": "...", "title": "...", "description": "", "adsType": "Banner Promotion",
    "imageUrl": "https://...", "priority": "1", "restaurantId": "<mongo id>", "restaurantName": "..." }
] } }
```

Server cache is **60 seconds** and is cleared immediately when an ad is created/edited/approved/paused/deleted/re-prioritised. Restaurant going offline or FSSAI-blocked reflects within ~60 s.

## 3. User app: tap → restaurant

Whole ad card is tappable. On tap:
1. Fire the click event (below).
2. Open the restaurant details screen for `restaurantId` (the restaurant details API accepts the Mongo id as well as the slug).

## 4. Impressions and clicks

`POST /food/advertisements/:id/track` (no auth) body `{ "event": "impression" | "click" }` → `200`. Fire-and-forget; ignore failures.
- **impression**: when at least 50 % of the card becomes visible; send **once per ad per app session** (the web app dedupes with session storage; do the same in memory/preferences).
- **click**: every tap.
Only live (`Approved`, not deleted) ads are counted. Counters are lifetime totals on the ad: `impressions`, `clicks`; CTR = clicks ÷ impressions. Shown to admin (Ads list) and restaurant (ad list + ad details).

## 5. Payment: how the restaurant pays (no upfront payment)

Ads are **post-paid revenue share**. There is no payment screen when creating an ad.

- Admin sets a percentage per restaurant (`adCommissionPercentage`, 0–100, Admin → Advertisement billing).
- For **every IST calendar day the ad is live** (Approved, not paused/deleted, inside its validity dates) the charge is:
  `charge = that day's delivered-order restaurant earnings × percentage ÷ 100` (rounded to paise).
  A multi-day ad is charged once per day, each on its own day's earnings. No earnings that day ⇒ ₹0.
- The percentage is snapshotted when the ad goes live (changing it later does not alter running windows; a re-approved ad gets the new rate).
- A day is charged only **after it ends** (IST). Today's amount is only a live estimate (`todayAccrual`). A job runs every 30 min and also whenever finance/ad lists are opened.
- Each (ad, day) row is unique, so a day can never be charged twice. Refunds/cancellations/late deliveries within the last 7 days create an **adjustment row** (negative = credit back to restaurant).
- Admin side: when a day's charge is booked, the same database transaction credits the admin wallet (category `commission`). Adjustments debit/credit the admin wallet by the delta.
- Restaurant side: unpaid charges (`isSettled=false`) are **deducted from the withdrawable balance**: `netBalance = unsettled order earnings + referral balance − outstanding ad charges`. The next approved withdrawal consumes the outstanding charges from the same pool (so the restaurant is not charged twice). If earnings were already withdrawn, balance can go negative and later orders offset it.

### Restaurant app screens / APIs
- `GET /food/restaurant/advertisements` – list with per-ad charge summary and impressions/clicks.
- `GET /food/restaurant/advertisements/billing?from=&to=&adId=` → `{ percentage, totals{totalCharged, outstanding, paidOut, chargedDays}, allTimeTotals, todayAccrual, todayAds[], charges[] }` (per-day rows with `day, dayEarnings, ordersCount, percentage, amount, isSettled, isAdjustment, note`).
- Hub Finance earnings object has `adDeductions` (show "Advertisement charges − ₹x" or "Ad charge refunds + ₹x") and `netBalance`.

### Admin APIs
`GET /food/admin/advertisement-billing`, `GET/PATCH /food/admin/advertisement-billing/restaurants[/:restaurantId]` (set percentage).

## 6. Things to know
- Ad charge depends only on the restaurant's delivered earnings, so an ad that is hidden (restaurant offline/blocked) earns no orders and therefore costs ₹0 for that time.
- Impressions are per-session counts (not unique users); counters are lifetime, not per day.
- Zone is decided from the `zoneId` the app sends; always send it.
