# Restaurant FSSAI Expiry Flow (Reminder → Grace → Forced Offline)

For the Flutter team. Base URL: `/api/v1`. Admin sets two numbers; the backend does the rest.

## 1. Admin settings (one record, editable in Admin → Restaurants → FSSAI Settings)

| Setting | Default | Range | Meaning |
|---|---|---|---|
| `reminderDays` | 15 | 1–365 | Daily notification to restaurant + admin starting this many days **before** the expiry date |
| `graceDays` | 7 | 0–90 | After the expiry date, restaurant still gets orders for this many days (each order carries a warning). After that it is forced offline |

API (admin only): `GET /food/admin/fssai-settings`, `PATCH /food/admin/fssai-settings` body `{ "reminderDays": 15, "graceDays": 7 }`.

## 2. Stages (calendar days, server local time)

Let `daysLeft = expiryDate − today`. The expiry day itself is still valid.

| Stage (`fssai.status`) | When | What happens |
|---|---|---|
| `valid` | `daysLeft > reminderDays` | Nothing |
| `expiring_soon` | `0 ≤ daysLeft ≤ reminderDays` | One push + inbox notification **per day** to the restaurant; admin gets push + entry in the admin notification bell |
| `grace` | expired, `daysExpired ≤ graceDays` | Daily "FSSAI expired, service stops in N days" notification. **Every new order** carries `fssaiWarning`. Orders keep coming |
| `blocked` | `daysExpired > graceDays` | Restaurant is forced offline (`isAcceptingOrders=false`). Customers cannot order. Owner **cannot** go online (API returns 400). One push/inbox to owner + admin |
| `unknown` | no expiry date saved | Never blocked |

Example (`graceDays = 3`, expiry 10 Dec): 11, 12, 13 Dec = grace (graceDaysRemaining 2, 1, 0); 14 Dec = blocked.

## 3. Restaurant profile → `fssai` object

`GET /food/restaurant/current` (the existing profile call) now returns, inside `restaurant`:

```json
"fssai": {
  "status": "grace",                 // valid | expiring_soon | grace | blocked | unknown
  "isBlocked": false,
  "isExpired": true,
  "expiryDate": "2026-12-10T00:00:00.000Z",
  "daysLeft": -1,                    // negative once expired
  "daysExpired": 1,
  "graceDaysRemaining": 2,           // days of service left (0 = last day)
  "message": "Your FSSAI license expired on 10 Dec 2026. Your order service will stop in 2 days. Please renew your FSSAI now."
}
```

App behaviour:
- `expiring_soon`, `grace`: show a banner with `message` on every screen (tap → FSSAI screen).
- `blocked`: red banner; show the Online/Offline switch as **offline and disabled**; tap → FSSAI update screen.
- Refresh this on app open and after the FSSAI update call.

## 4. New order warning (grace stage only)

Socket event `new_order` payload gets an extra field (absent when not in grace):

```json
"fssaiWarning": { "message": "...", "daysExpired": 1, "graceDaysRemaining": 2, "expiryDate": "..." }
```

The push notification for the order (`data.type = "new_order"`) has the warning appended to `body` and `data.fssaiWarning` (string). Show it on the incoming-order screen/dialog for **every** order.

## 5. Going online while blocked

`PATCH` availability call (existing `updateAcceptingOrders` API) with `isAcceptingOrders: true`:

```json
400 { "message": "FSSAI license expired. Update your FSSAI details and wait for admin approval to go online." }
```

Show the message; keep the switch off. Going **offline** is always allowed.

## 6. Renewal and admin approval

1. Owner updates FSSAI via the existing FSSAI update API (number, expiry **in the future**, image).
2. For an approved restaurant the change is **staged** (pending admin review). The live expiry stays old, so the restaurant remains blocked, and the profile has `pendingProfileChanges.hasPendingUpdate = true` — show "Waiting for admin approval".
3. Admin approves in Restaurants → New Joining Request. The backend applies the new expiry and, if the restaurant was blocked, **immediately** sets it back online (`isAcceptingOrders=true`) and sends push + inbox: "FSSAI Approved - You are Online". The owner can switch off again if they want.
4. If admin rejects the change, nothing changes: still blocked.

If admin edits the expiry date directly from the restaurant edit screen, the block is released the same way.

## 7. Notifications reference

| Type (`data.type`) | Audience | When |
|---|---|---|
| `fssai_expiring_soon` | restaurant | daily, inside reminder window |
| `fssai_grace` | restaurant | daily, after expiry while in grace |
| `fssai_blocked` | restaurant | once, when forced offline |
| `fssai_approved` | restaurant | when block is released after approval |
| `restaurant_fssai_expiring_soon` / `restaurant_fssai_grace` / `restaurant_fssai_blocked` / `restaurant_fssai_released` | admin | same moments |

All carry `link: /restaurant/fssai` for the restaurant. Admin list endpoint: `GET /food/admin/notifications/fssai-expired` → `data.items[]` with `stage`, `daysLeft`, `daysExpired`, `graceDaysRemaining`.

## 8. Backend behaviour notes

- A job runs at server start and every hour. Reminders are de-duplicated per restaurant per day/stage. The offline switch can therefore lag up to 1 hour after the grace window ends, but **order placement and the online toggle are checked live**, so a blocked restaurant cannot receive or accept new orders even before the job runs.
- Changing `reminderDays`/`graceDays` in admin re-applies the policy immediately.
- Orders already placed before the block are not cancelled.
