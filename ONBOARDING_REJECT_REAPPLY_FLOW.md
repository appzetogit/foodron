# Onboarding Flow: Driver + Restaurant (Reject → Re-apply, Cuisines, Location Pin, Admin Add Restaurant)

For the Flutter team. Base URL: `/api/v1`. Paths below are relative to it.

Common rule: after admin rejects an application, the user **logs in with the same phone + OTP**. The OTP-verify response tells the app the application is rejected and carries the reason. The user can then re-apply on the **same record** (no duplicate account is created). Approved/pending applications cannot be re-submitted.

---

## 1. Delivery partner (driver)

### 1.1 Admin reject (backend, for reference)
`status: pending → rejected`, `rejectionReason` saved, latest submission marked `rejected`, all refresh tokens deleted, push + inbox notification sent. Only `pending` applications can be rejected.

### 1.2 Login → detect rejection
`POST /food/auth/delivery/verify-otp` (body: `phone`, `otp`, optional `fcmToken`, `platform`)

Rejected response (no tokens are issued):
```json
{
  "pendingApproval": true,
  "isRejected": true,
  "rejectionReason": "Aadhaar photo blurry",
  "rejectedAt": "2026-12-05T10:00:00Z",
  "partnerId": "<id>",
  "phone": "9999999999",
  "latestSubmissionId": "<id>",
  "rejectedSubmission": {
    "submissionId": "...", "submissionNumber": 1, "rejectionReason": "...",
    "snapshot": {
      "name": "", "phone": "", "email": "", "countryCode": "+91",
      "address": "", "city": "", "state": "",
      "zoneId": "<id or ''>", "serviceAreaId": "<id or ''>",
      "panNumber": "", "aadharNumber": "", "drivingLicenseNumber": "",
      "profilePhoto": "url", "aadharPhoto": "url", "panPhoto": "url", "drivingLicensePhoto": "url",
      "driverVehicles": [ { "vehicleNumber": "", "vehiclePhoto": "url", "rcPhoto": "url", "...": "..." } ]
    }
  }
}
```
Other login outcomes: `needsRegistration: true` (new user), `pendingApproval: true, isRejected: false` (under review), or `accessToken` + `refreshToken` (approved).

### 1.3 Show Rejected screen with two choices
| Choice | What the app does |
|---|---|
| **Edit existing** | Prefill the signup form from `rejectedSubmission.snapshot` (including `zoneId`, `serviceAreaId`, vehicles). Existing document URLs are reused; user only re-uploads what they want to change. Submit with `submissionType=edit_existing`. |
| **Start new** | Empty form, all documents required. Submit with `submissionType=new_onboarding`. |

### 1.4 Step 1 (details) – mandatory, no skipping
The user must not reach the documents step unless these are filled: name, address, city, state, **zone**, at least one vehicle, PAN, Aadhaar (+ driving licence unless every vehicle is a bicycle / electric bike). Show an error under each missing field; do not navigate forward until all pass.

Zone list: `GET /food/zones/public` → `data.zones[]` (`_id`, `zoneName`).
Service areas of a zone: `GET /food/zones/{zoneId}/service-areas/public` → `data.serviceAreas[]`. Service area is optional; it must belong to the chosen zone.
If a saved `zoneId` is no longer in the public list (zone was deleted), clear it and make the user pick again.

Duplicate check before moving on: `POST /food/delivery/validate-documents-public`
body: `drivingLicenseNumber`, `panNumber`, `aadharNumber`, `phone` (10 digits), and `partnerId` when re-applying (so the user's own old documents are not flagged as duplicates). `409` → `{ message, errors: { fieldName: "msg" } }`: show errors per field.

### 1.5 Step 2 – submit
`POST /food/delivery/register` — `multipart/form-data`, **no JWT**.

Fields: `name, phone, countryCode, email, address, city, state, zoneId (required), serviceAreaId, vehicles (JSON string), drivingLicenseNumber, panNumber, aadharNumber, submissionType, ref, fcmToken, platform`.
Files: `profilePhoto, aadharPhoto, panPhoto, drivingLicensePhoto` + per-vehicle docs. For `edit_existing` the four photos may be omitted (old URLs are reused); for `new_onboarding` / first signup they are required.

Backend behaviour on re-apply: finds the rejected partner by phone, atomically moves `rejected → pending` (a second concurrent submit gets a "already being resubmitted" error), creates a **new** immutable submission (history is kept), notifies admins ("Delivery Partner Reapplied"). If anything fails afterwards the partner is rolled back to `rejected`.

Success: `201`. Show the "verification pending" screen. Next login returns `pendingApproval: true, isRejected: false` until admin decides again.

Errors (`400`): `Zone is required`, `Missing required document photos...`, `Approved delivery partners cannot re-submit onboarding`, `...already exists and is pending approval`.

---

## 2. Restaurant

### 2.1 Admin reject
`status: pending → rejected`; `rejectionReason`, `rejectedAt`, `rejectedBy` saved; refresh tokens deleted; push, inbox and email sent. (An already-approved restaurant's pending profile/opening-days change being rejected does **not** change its status — it just discards the change.)

### 2.2 Login → detect rejection
`POST /food/auth/restaurant/verify-otp`

```json
{
  "isRejected": true,
  "rejectionReason": "FSSAI image not clear",
  "phone": "9999999999",
  "needsRegistration": false,
  "registrationToken": "<short-lived JWT proving phone ownership>"
}
```
Store `registrationToken`; it is the only credential for the re-apply APIs below. Send it as `Authorization: Bearer <registrationToken>`.

### 2.3 Rejected screen with two choices
| Choice | What the app does |
|---|---|
| **Edit & Re-apply** | `GET /food/restaurant/onboarding/draft` returns the previous application (`restaurant.status == "rejected"`, with zone, service area, location, images, documents, bank details). Prefill all steps. Do not require the onboarding fee again (already paid). |
| **Start Fresh** | Empty form. Fee is not charged again either. |

### 2.4 Steps 1–3 (per-step save)
`POST /food/restaurant/onboarding/step/{1|2|3}` (multipart, registration token). `ownerPhone` in the body must equal the verified phone, else `403`.
For a rejected restaurant these calls only **validate and return the profile — nothing is saved** (previously they failed with "Please use the re-apply flow"; fixed). Keep the data in the app and send everything in the final call.

### 2.5 Final submit
`POST /food/restaurant/register` (multipart, registration token).
For a rejected restaurant: payload is applied on the same record, `status → pending`, `approvalStatus → pending`, `rejectionReason/rejectedAt/rejectedBy` cleared, `isActive=false`. Images not re-sent keep their previous URLs. Success → show "verification pending".

### 2.6 Cuisines (restaurant onboarding Step 2 and admin add-restaurant)
Allowed values (same list on both sides, **max 3**, at least 1 required):
`North Indian`, `South Indian`, `Chinese`, `Italian`, `Bakery`, `Cafe`.

- **Pizza and Burgers were removed.** The backend converts any legacy `Pizza`/`Pizzas`/`Burger`/`Burgers` value to `Italian` and de-duplicates, on every write (onboarding step 2, `/register`, restaurant profile update, admin create/update) and on every read of the restaurant profile (`cuisines` in the response).
- Send `cuisines` in the multipart body as a comma-separated string (`"Italian,Cafe"`) for onboarding/register; as a JSON array for profile-update and admin JSON APIs.
- Show the selected cuisines on the restaurant side (chips in Step 2, the "How customers will see you" card preview, outlet info) and in admin lists/details.
- Existing DB records that still hold Pizza/Burger are converted when read. To clean stored data once, run in mongosh:
  `db.food_restaurants.updateMany({cuisines:{$in:["Pizza","Pizzas","Burger","Burgers"]}},[{$set:{cuisines:{$setUnion:[{$map:{input:"$cuisines",as:"c",in:{$cond:[{$in:["$$c",["Pizza","Pizzas","Burger","Burgers"]]},"Italian","$$c"]}}},[]]}}}])`
  (check the collection name in your DB first.)

### 2.7 Location pin on map (restaurant owner AND admin use the same flow)
1. Pick **zone** first (`GET /food/zones/public` → each zone has `coordinates` polygon). Changing the zone clears the pinned location.
2. Optional **service area** (`GET /food/zones/{zoneId}/service-areas/public`). Changing it also clears the pinned location. The pin only has to be inside the **zone**; service area is just a tag.
3. Search an address (Google Places) or tap the map or drag the marker. The pin must be **inside the zone polygon**; outside → show "Selected location is outside the selected service zone" and clear lat/lng.
4. On a valid pin, reverse-geocode and fill `formattedAddress, addressLine1, area, city, state, pincode, latitude, longitude`. `latitude`/`longitude` are mandatory; the form must not continue without them. Area and city are mandatory too.
5. Send `zoneId`, `serviceAreaId`, `latitude`, `longitude`, `formattedAddress`, `addressLine1/2`, `area`, `city`, `state`, `pincode`, `landmark`.

---

## 3. Admin: add restaurant
Admin creates a restaurant with the same 3-step form as the owner. As of this change **step 1 uses the same zone → service area → map pin component as owner onboarding** (previously admin only had a text search with no map/marker).

Validation before "Continue" on step 1: name, pure-veg choice, owner name/email/phone (10 digits), primary contact (10 digits), zone, **map pin (lat/lng)**, area, city; pin must lie inside the selected zone. Step 2: menu image(s), profile image, **1–3 cuisines**, delivery time, opening/closing time (closing after opening), open days. Step 3: PAN, FSSAI, bank details (+ GST if registered).


---

## 4. Status summary (both roles)

| Status | Login result | App screen |
|---|---|---|
| none | `needsRegistration: true` | Signup |
| onboarding (restaurant draft) | `needsRegistration: true, resumeStep` | Resume form |
| pending | pending-approval response | Under review |
| rejected | `isRejected: true` + reason | Rejected screen → re-apply |
| approved | tokens | Home |

## 5. Known limits
- Driver re-apply (`/food/delivery/register`) is a public endpoint keyed by phone (no JWT); restaurant uses the OTP-bound registration token. Consider the same for drivers later.
- Restaurant has no submission history (single record); driver keeps one submission per attempt.
