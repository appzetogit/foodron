# Bulk Menu Upload (Excel + image links)

For the Flutter team. Base URL: `/api/v1`. Used by the **Restaurant app** (own menu) and the **Admin app** (any restaurant).

One `.xlsx` file is uploaded. There is no ZIP and no images folder: every image is a full link inside the sheet, and the server downloads it.

## 1. Flow

```
1. Download template (optional)     GET  template
2. Upload + validate (dry run)      POST validate       -> jobId + per-row result, nothing saved
3. Show preview, user presses Import POST imports/:jobId/start
4. Poll until finished               GET  imports/:jobId  every 2 s
5. Show result (imported / skipped / failed rows)
```

Validation never saves anything. A `jobId` can be started once; to retry, upload again.

## 2. Endpoints

All need the normal Bearer token of the app.

| Step | Restaurant app | Admin app |
|---|---|---|
| Template | `GET /food/restaurant/bulk-menu/template?entity=food&full=0` | `GET /food/admin/bulk-menu/template?entity=food&full=0` |
| Validate | `POST /food/restaurant/bulk-menu/validate?entity=food` | `POST /food/admin/restaurants/{restaurantId}/bulk-menu/validate?entity=food` |
| Start | `POST /food/restaurant/bulk-menu/imports/{jobId}/start` | `POST /food/admin/bulk-menu/imports/{jobId}/start` |
| Status | `GET /food/restaurant/bulk-menu/imports/{jobId}` | `GET /food/admin/bulk-menu/imports/{jobId}` |

- `entity` = `food` (Foods sheet), `addon` (Addons sheet) or `both`.
- `full=1` adds the advanced columns to the template.
- The restaurant is the logged-in restaurant (restaurant app) or the `restaurantId` in the path (admin app). A `restaurantId` column inside the file is never used.
- Admin needs permission `food::food_management::foods::list` (foods) and/or `...::addons` (add-ons), action `create` for template/validate/start and `view` for status.

### Template
Returns the `.xlsx` file (`Content-Type: ...spreadsheetml.sheet`). Save it to the device and let the user open/edit it.

The template is **restaurant-specific**: restaurant app = the logged-in restaurant; admin app = add `&restaurantId={id}` (select the restaurant first). It contains a **Categories** sheet (the categories/subcategories that restaurant can use, and which food type each allows) and dropdowns on `categoryName`, `subCategoryName` and `foodType`. For a **pure-veg** restaurant the foodType dropdown allows only `Veg` and Non-Veg categories are not listed. Without a restaurant the template is generic (no dropdowns).

### Validate
`multipart/form-data`, one field named **`file`**. The file name must end with `.xlsx` (else `400`). Max **10 MB**, max **5000 rows** per sheet. Use a long timeout (the web app uses 5 minutes).

Success `200`:

```json
{ "success": true, "message": "File validated", "data": {
  "jobId": "665f...", "jobCode": "IMP-LX3K9A", "entity": "food", "restaurantId": "...",
  "summary": {
    "food":  { "total": 12, "valid": 10, "invalid": 2, "duplicates": 1 },
    "addon": { "total": 0,  "valid": 0,  "invalid": 0 },
    "images": { "referenced": 9 },
    "fileName": "menu.xlsx"
  },
  "rows": [
    { "entityType": "food", "rowNumber": 2, "code": "F001", "name": "Plain Burger",
      "status": "pending", "errorCode": "", "errorMessage": "", "warnings": [], "duplicate": "" },
    { "entityType": "food", "rowNumber": 5, "code": "F003", "name": "Wrong Cat",
      "status": "invalid", "errorCode": "CATEGORY_NOT_FOUND", "errorMessage": "Category not found",
      "warnings": [], "duplicate": "" }
  ] } }
```

Row `status` after validation: `pending` (valid, will be imported) or `invalid` (will be skipped, show `errorMessage`). `duplicate` is `existing` (same name + category already in this restaurant) or `in_file` (repeated in the file) or empty.
`rowNumber` is the Excel row of the first line of that item. For an item with variants it is the first variant row.

Note: image links are only checked for format here, not downloaded. A dead link is discovered during import and fails only its own row.

### Start
Body: `{ "duplicateMode": "skip" | "createAnyway" }` (default `skip`: foods that already exist are skipped, `createAnyway` creates them again).
Success `202`: `{ "jobId", "jobCode", "status": "queued", "executor": "queue" | "inline" }`.
`409` = already started, `410` = the validated file expired (upload again), `400` = no valid rows.

### Status (poll every 2 s until `completed` or `failed`)

```json
{ "data": {
  "jobId": "...", "jobCode": "IMP-LX3K9A", "entity": "food",
  "status": "processing",
  "progress": { "food": { "total": 10, "done": 4 }, "addon": { "total": 0, "done": 0 } },
  "counters": { "imported": 3, "skipped": 0, "failed": 1 },
  "validation": { ... same as summary ... },
  "error": "", "startedAt": "...", "finishedAt": null,
  "rows": [ ... only when status is completed/failed, or when ?includeRows=1 ... ] } }
```

Job `status`: `validated` -> `queued` -> `processing` -> `completed` | `failed`.
Row `status` in the final list: `success`, `skipped`, `failed`, `invalid` (+ `entityId` for `success`).
Progress bar = `(progress.food.done + progress.addon.done) / (progress.food.total + progress.addon.total)`.

Error body for all of these: `{ "success": false, "message": "...", "code": "MISSING_COLUMNS" }`.

## 3. Excel format (give the user the downloaded template, do not build your own)

Sheet names: **`Foods`** and **`Addons`** (a README sheet in the template explains everything). Unknown column names make the whole file fail, so always use the template headers.

### Foods columns (R = required)
| Column | | Notes |
|---|---|---|
| `itemCode` | R | Your own unique code per item inside the file; only used in reports |
| `name` | R | max 200 chars |
| `description` | | |
| `categoryName` | R* | Exact name, case-insensitive. *or `categoryId` (advanced) |
| `subCategoryName` | | Required only when the category has subcategories |
| `price` | R* | > 0. *Not needed when the item has variants |
| `foodType` | R | `Veg` or `Non-Veg` |
| `image` | R | Full image link `https://...` (jpg/png/webp, max 5 MB) |
| `variantName`, `variantPrice` | | Variants, see below |

Advanced (`full=1`): `categoryId`, `subCategoryId`, `otherPrice`, `images` (extra links, comma separated), `isAvailable`, `preparationTime`, `itemSlotTimingId`, `variantOtherPrice`, `variantUnit`, `variants` (JSON alternative), `discountType`, `discountAmount`, `discount`, `isRecommended`, `tags`, `nutrition`, `allergies`, `availabilityTimeStart`, `availabilityTimeEnd`, `originalPrice`.

### Variants
- Normal item: leave `variantName` and `variantPrice` empty and fill `price`.
- Item with variants: one row per variant, **same `itemCode`**. First row = all item details + its variant; next rows only `itemCode`, `variantName`, `variantPrice`.

```
itemCode | name       | categoryName | foodType | image          | variantName | variantPrice
F002     | Veg Thali  | Thali        | Veg      | https://.../t  | Regular     | 150
F002     |            |              |          |                | Large       | 220
```
The item's base price becomes the cheapest variant. A repeated `itemCode` without `variantName` is a duplicate-code error.

### Addons columns
`addonCode` (R), `name` (R, unique per restaurant), `description`, `price` (R, >= 0), `foodType` (R), `image` (link; required when an admin imports add-ons), advanced: `images`, `isAvailable`.

## 4. What happens to imported items
- **Restaurant app:** foods and add-ons are saved as **pending** and appear to customers only after admin approval. The admin gets one summary notification.
- **Admin app:** foods are **approved immediately**, add-ons approved and published. The restaurant gets one summary notification.
- Rules are the same as adding one item by hand: category must exist, be active and approved, and be global or owned by that restaurant; Veg category = Veg food only; pure-veg restaurants accept only Veg. Categories are never created automatically.

## 5. Error codes shown per row (`errorCode`)
`MISSING_CODE`, `DUPLICATE_CODE`, `MISSING_NAME`, `INVALID_PRICE`, `INVALID_NUMBER`, `INVALID_FOOD_TYPE`, `INVALID_BOOLEAN`, `INVALID_DISCOUNT_TYPE`, `INVALID_VARIANTS`, `CATEGORY_REQUIRED`, `CATEGORY_NOT_FOUND`, `CATEGORY_AMBIGUOUS`, `CATEGORY_INACTIVE`, `CATEGORY_PENDING`, `CATEGORY_REJECTED`, `SUBCATEGORY_REQUIRED`, `SUBCATEGORY_NOT_FOUND`, `FOOD_TYPE_CATEGORY_MISMATCH`, `PURE_VEG_VIOLATION`, `INVALID_SLOT_TIMING`, `IMAGE_REQUIRED`, `INVALID_IMAGE_URL`, `TOO_MANY_IMAGES`, `RESTAURANT_MISMATCH`, `ADDON_DUPLICATE`, `DUPLICATE_FOOD`, `VALIDATION_FAILED`, `IMAGE_PROCESSING_FAILED` (link could not be downloaded), `IMPORT_FAILED`.
Show `errorMessage` to the user; it already explains the fix. A wrong category name returns e.g. `Category "Burger" was not found for this restaurant. Did you mean "Burgers"?`; nothing is created automatically.

File-level errors (whole upload rejected, HTTP 4xx with `code`): `INVALID_ENTITY`, `NO_FILE`, `INVALID_FILE` (not .xlsx), `INVALID_WORKBOOK`, `MISSING_SHEET`, `MISSING_COLUMNS`, `UNSUPPORTED_COLUMNS`, `TOO_MANY_ROWS`, `EMPTY_SHEET`, `RESTAURANT_NOT_FOUND`. HTTP `413` = file over 10 MB.

## 6. Image links
- Must be a public `http(s)` link that opens without login and returns a jpg, png or webp image (max 5 MB). The server downloads it once per import and stores its own copy, so later link changes do not matter.
- Links to private/local addresses are refused. A link that cannot be downloaded fails only that row (`IMAGE_PROCESSING_FAILED`); the other rows still import. Fix the link and upload again with `duplicateMode = skip` so already imported items are not created twice.

## 7. Suggested app behaviour
1. Let the user pick the entity (food / add-ons / both), download the template, and pick the edited `.xlsx` from device storage.
2. Read the picked file into memory/copy it before uploading. If the user edits the file after picking it, re-pick it (the web app had this problem).
3. Upload with a long timeout. Show the preview: counts from `summary`, list `rows` with red for `invalid`, amber for `duplicate`. Offer "Skip duplicates" (default) vs "Create anyway".
4. Start only if `summary.food.valid + summary.addon.valid > 0`.
5. Poll status every 2 s, show the progress bar from `progress`, then show `counters` and the failed rows (`rows` where `status` is `failed` or `invalid`) with `errorMessage`. Optionally let the user export those rows.
6. Admin app: first select the restaurant, then use its `restaurantId` in the validate URL. Changing the restaurant discards the current job.

## 8. Backend notes
- Imports run in a background worker (`fudron-worker-bulk-menu-import`); after a deploy that worker must be restarted too.
- Validated files are kept for up to 24 hours; after that `start` returns `410`.
- Max 5000 rows per sheet, 10 MB per file.
