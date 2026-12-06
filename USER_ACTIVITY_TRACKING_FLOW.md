# User Activity Tracking Flow

For the Flutter team. Base URL: `/api/v1`. One app involved: **Customer (user) app**. Admin dashboard also displays this (web only, no Flutter work needed there).

## 1. What this is

Admin wants to see user login/session history, account-change activity, and (eventually) app usage/screen analytics, per user and in aggregate on the admin dashboard.

The backend side is fully built and already capturing:
- **Login** — every successful OTP login (`eventType: "login"`), with IP + user-agent, captured server-side automatically. **No Flutter work needed for this.**
- **Account changes** — profile update, address create/update/delete/set-default, account deletion. All captured server-side automatically from the existing endpoints you already call. **No Flutter work needed for this either.**
- **Screen views / app usage** — this is the one part that needs YOU to send events, because the backend has no visibility into what screens the app shows or what in-app actions happen. This is what the rest of this doc covers.

Everything is stored in one collection (`food_user_activity_logs`), each row shaped like:

```json
{
  "userId": "...",
  "eventType": "login | logout | profile_update | address_create | address_update | address_delete | address_set_default | account_delete | screen_view | app_event",
  "metadata": { "...": "event-specific, free-form" },
  "ip": "203.0.113.5",
  "userAgent": "...",
  "deviceId": "...",
  "appVersion": "...",
  "platform": "android | ios | ...",
  "createdAt": "..."
}
```

`screen_view` rows auto-expire after 90 days (TTL index) since they're high-volume and low long-term value. Everything else is kept forever (security/audit trail).

## 2. Sending events (what you need to build)

**Endpoint:** `POST /v1/food/user/activity-events`
**Auth:** same Bearer token you already send on every other `/v1/food/user/*` call — no new auth mechanism.

Single event:
```json
{ "eventType": "screen_view", "metadata": { "screen": "HomeScreen" }, "deviceId": "...", "appVersion": "1.4.2", "platform": "android" }
```

Batched (preferred — batch client-side and flush periodically, e.g. every 30s or on app background, rather than firing one request per screen):
```json
{ "events": [
  { "eventType": "screen_view", "metadata": { "screen": "HomeScreen" } },
  { "eventType": "screen_view", "metadata": { "screen": "CartScreen" } },
  { "eventType": "app_event", "metadata": { "action": "add_to_cart", "itemId": "..." } }
] }
```

Up to 50 events per request are accepted; send more as multiple requests if you have a larger backlog.

- `userId` is always taken from your auth token server-side — never send it, it's ignored if you do.
- `ip` / `userAgent` are always taken from the request itself — don't send them.
- `deviceId`, `appVersion`, `platform` are optional per-event fields. Safe to omit today; start sending them whenever convenient (e.g. once you have a stable device-id strategy) — nothing on the backend requires them yet.
- **`eventType` is lenient, not strict**: if you send a string that isn't one of `screen_view`/`app_event`/etc. (e.g. a new screen-tracking convention you invent later), the backend will NOT reject the request — it stores it as `app_event` with your original string preserved in `metadata.rawType`. So you can start sending whatever event names make sense for your screens without waiting for a backend review first, and nothing gets silently dropped. (We may tighten this later once we see what you're actually sending — not expected to be a breaking change for you.)

Response: `201` with `{ "success": true, "data": { "recorded": <n> } }`.

Rate limit: **90 requests/minute per logged-in user**. This is a request-count limit (not an event-count limit) — a batch of 50 events in one request only counts once. Should be generous enough for normal batching; if you hit `429`, back off and retry the batch later rather than dropping events.

## 3. What to send and when

Suggested (not mandatory — send what's useful for your screens):
- `screen_view` on every screen/route enter, with `metadata: { screen: "<screen name>" }`.
- `app_event` for notable in-app actions you want visibility into (add-to-cart, search, filter-used, etc.) — `metadata` shape is entirely up to you, it's stored as-is.

Batch client-side; flush on an interval and/or app background/foreground transitions, not on every single event.

## 4. Admin side (web only)

No Flutter work needed here — listed for context:
- Customers page → per-user detail dialog now shows **Login & Activity**: total logins, last login, distinct IP count, and a recent activity timeline (login/logout/profile/address/account-delete events).
- Admin dashboard now shows **Daily Active Users**, **Logins Today**, **Screen Views Today** stat cards, and a 7-day login-trend chart. The "Screen Views Today" card will read `0` until you start sending `screen_view` events — that's expected, not a bug.

## 5. Verifying

1. Log in to the app — confirm (via admin, Customers → that user → Login & Activity) that a login row appears with a real IP, not `null`/`127.0.0.1`.
2. Update your profile or an address in the app — confirm the matching `profile_update`/`address_*` row appears in the same timeline.
3. Once you wire up event sending: call `POST /v1/food/user/activity-events` with a `screen_view` event, then confirm it shows up in the same per-user timeline, and that "Screen Views Today" on the admin dashboard increments.
