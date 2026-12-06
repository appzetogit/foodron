# Delivery Partner Speed Ranking (Admin)

For the Flutter team. This is an **admin-only** list feature. The rider app needs no change; Flutter only matters if an admin app screen shows the rider list.

## How speed is measured
- Per order: `deliveryState.deliveredAt − deliveryState.pickedUpAt` (pickup → delivered, the customer leg only, so slow restaurant prep is not counted against the rider).
- Only `delivered` food orders in the last `speedDays` days (default 30, `0` = all time).
- Legs ≤ 0 or > 180 min are ignored as bad data.
- A rider is **qualified** only with **≥ 10** such orders (`speedMeta.minOrders`). Unqualified riders have no average and no rank.
- `rank` = position among qualified riders by lowest average (1 = fastest, across all approved riders, not per page).
- `badge`: `top` (rank 1–3), `fast` (average at or below the median of qualified riders), otherwise `null`.
- Results are cached on the server for 60 s.

## API
`GET /api/v1/food/admin/delivery/partners` (existing endpoint, permission `food::deliveryman_management::deliveryman::list` view)

New optional query params:

| Param | Values | Meaning |
|---|---|---|
| `sortBy` | `fastest` \| `slowest` | Qualified riders first by average; the rest after, by order count. Omit for newest first (old behaviour) |
| `qualifiedOnly` | `true` | Only riders with ≥ 10 counted orders |
| `speedDays` | number, default `30` | Rolling window, `0` = all time |

Existing params still work: `page`, `limit`, `search`, `zoneId`, `serviceAreaId`.

Each item in `data.deliveryPartners[]` gets:

```json
"speed": { "orders": 12, "avgMinutes": 18.4, "qualified": true, "rank": 2, "badge": "top" }
```
`avgMinutes`, `rank`, `badge` are `null` when `qualified` is false.

The response also has:
```json
"speedMeta": { "minOrders": 10, "days": 30, "qualifiedCount": 7 }
```

## UI suggestion
- Qualified: "18.4 min avg" + badge ("#2 Fastest" gold for `top`, "Fast" green for `fast`) + "12 orders".
- Not qualified: grey "Needs N more orders" with `orders/minOrders`.
- Sort dropdown (Newest / Fastest / Slowest) and a "10+ orders only" checkbox.
