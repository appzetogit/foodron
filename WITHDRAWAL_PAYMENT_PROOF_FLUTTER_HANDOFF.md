# Withdrawal payment-proof image — Flutter handoff

When admin approves a restaurant's or a driver's withdrawal/settlement request, admin
now uploads a payment-proof image (e.g. a bank transfer / UPI payment screenshot) as
part of approving it. That image is stored on the withdrawal request itself and must now
be shown in both the restaurant app's and the driver app's withdrawal history screens.

---

## What changed

- Admin approve-withdrawal flow (web) now requires a proof image before the request can
  be marked "approved". No backend endpoint signatures changed — just one new field:
  `paymentProof` (a plain image URL string, same CDN/host as every other uploaded image
  in the app — profile photos, menu images, etc.).
- This field is already present in the API responses below. No new endpoint was added.

---

## Restaurant app — withdrawal history

`GET /food/restaurant/withdrawals` (existing endpoint, same auth/params as before) — each
withdrawal object in the response now includes:

```json
{
  "_id": "...",
  "amount": 232.5,
  "status": "approved",
  "paymentProof": "https://.../food/withdrawals/proof/xxxx.jpg",
  "...": "...other existing fields unchanged"
}
```

- `paymentProof` is `""` (empty string) for any withdrawal that hasn't been approved
  yet, or for older withdrawals approved before this feature existed. Treat empty/missing
  as "no proof to show" — do not show a broken image placeholder.
- When present, show it in the withdrawal history/detail screen — a tappable thumbnail
  that opens the full image (in-app image viewer or just open the URL), same pattern you
  likely already use for the restaurant's own UPI QR code image if you display one.

---

## Driver app — withdrawal/payout history

Whatever endpoint your Flutter app currently calls for withdrawal history (web uses
`GET /food/delivery/wallet?type=withdrawal`) — each withdrawal transaction now also
includes:

```json
{
  "id": "...",
  "amount": 500,
  "status": "Completed",
  "date": "...",
  "processedAt": "...",
  "rejectionReason": "",
  "paymentProof": "https://.../food/withdrawals/proof/xxxx.jpg"
}
```

Same rule: empty string = nothing to show; non-empty = render a tappable thumbnail /
link to the proof image, next to the existing amount/date/status row for that
withdrawal.

---

## Nothing else changes

- No new auth requirements, no new endpoints, no change to how you submit a withdrawal
  request — this is purely an additional read-only field on the existing withdrawal
  history response, populated by admin at approval time.
- If your app currently ignores unknown JSON fields (most do), you only need to add the
  UI to actually display `paymentProof` when it's non-empty.
