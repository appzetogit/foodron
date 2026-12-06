/**
 * One-time migration: download every old Cloudinary-hosted image/video still
 * referenced in the DB and re-host it on local disk storage (same path
 * localStorageService already writes new uploads to), then rewrite the DB
 * field to the new local URL.
 *
 * Scope: food module + common (settings/users/admins) collections only —
 * quick-commerce and porter modules live in a separate codebase and are
 * explicitly OUT of scope for this script.
 *
 * Idempotent: a field already rewritten to a local `/uploads/...` URL (no
 * longer containing "cloudinary") is skipped on re-run. Safe to re-run after
 * a partial failure.
 *
 * Usage: node scripts/migrate-cloudinary-to-local.js [--dry-run]
 */
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import { uploadImageBufferDetailed, uploadBufferDetailed } from '../src/services/localStorage.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const DRY_RUN = process.argv.includes('--dry-run');

const mongoUrl =
  process.env.MONGODB_URI ||
  process.env.MONGODB_URL ||
  process.env.MONGO_URI ||
  process.env.DATABASE_URL;

if (!mongoUrl) {
  console.error('Missing MONGODB_URI / MONGODB_URL / MONGO_URI / DATABASE_URL');
  process.exit(1);
}

const isCloudinaryUrl = (v) => typeof v === 'string' && /cloudinary/i.test(v);
const isVideoUrl = (v) => typeof v === 'string' && /\/video\/upload\//i.test(v);

/** Dotted-path read (e.g. "draft.image") — mirrors Mongo's own dotted $set semantics. */
const getPath = (obj, dottedPath) =>
  dottedPath.split('.').reduce((acc, key) => (acc && typeof acc === 'object' ? acc[key] : undefined), obj);

async function fetchBuffer(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`fetch failed ${res.status} for ${url}`);
  const arrayBuffer = await res.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

/** Download one Cloudinary URL, re-upload locally, return the new local URL (or null on failure). */
async function migrateOneUrl(url, folder) {
  if (!isCloudinaryUrl(url)) return null;
  try {
    const buffer = await fetchBuffer(url);
    if (isVideoUrl(url)) {
      const uploaded = await uploadBufferDetailed(buffer, { folder, resourceType: 'video', mimeType: 'video/mp4' });
      return uploaded.secure_url;
    }
    const uploaded = await uploadImageBufferDetailed(buffer, folder);
    return uploaded.secure_url;
  } catch (err) {
    console.error(`  FAILED to migrate ${url}: ${err.message}`);
    return null;
  }
}

/**
 * Field spec per collection: how to find and rewrite URLs.
 * kind: 'string' | 'stringArray' | 'nestedUrlObject' | 'subdocArray' | 'itemsArrayField' | 'mixedDriverVehicles'
 */
const COLLECTION_SPECS = [
  {
    name: 'food_items',
    folder: 'food/items',
    fields: [
      { path: 'image', kind: 'string' },
      { path: 'images', kind: 'stringArray' },
    ],
  },
  {
    name: 'food_addons',
    folder: 'food/addons',
    // Real documents nest image/images under draft{} and published{} (approval workflow),
    // not at the top level — confirmed via live data inspection, not just the model file.
    fields: [
      { path: 'draft.image', kind: 'string' },
      { path: 'draft.images', kind: 'stringArray' },
      { path: 'published.image', kind: 'string' },
      { path: 'published.images', kind: 'stringArray' },
    ],
  },
  {
    name: 'food_categories',
    folder: 'food/categories',
    fields: [{ path: 'image', kind: 'string' }],
  },
  {
    name: 'food_advertisements',
    folder: 'food/advertisements',
    fields: [
      { path: 'imageUrl', kind: 'string' },
      { path: 'videoUrl', kind: 'string' },
    ],
  },
  {
    name: 'food_hero_banners',
    folder: 'food/hero-banners',
    fields: [{ path: 'imageUrl', kind: 'string' }],
  },
  {
    name: 'food_deposit_payment_settings',
    folder: 'food/payment-settings',
    fields: [{ path: 'qrCodeUrl', kind: 'string' }],
  },
  {
    name: 'food_delivery_partners',
    folder: 'food/delivery-partners',
    fields: [
      { path: 'profilePhoto', kind: 'string' },
      { path: 'aadharPhoto', kind: 'string' },
      { path: 'panPhoto', kind: 'string' },
      { path: 'drivingLicensePhoto', kind: 'string' },
      { path: 'vehicleImage', kind: 'string' },
      { path: 'upiQrCode', kind: 'string' },
      {
        path: 'driverVehicles',
        kind: 'subdocArray',
        subFields: ['vehiclePhoto', 'rcPhoto', 'insurancePhoto', 'fitnessPhoto', 'pollutionPhoto', 'permitPhoto'],
      },
    ],
  },
  {
    name: 'food_delivery_partner_submissions',
    folder: 'food/delivery-partner-submissions',
    // Confirmed via live data inspection — all fields live under snapshot{}, not top-level.
    fields: [
      { path: 'snapshot.profilePhoto', kind: 'string' },
      { path: 'snapshot.aadharPhoto', kind: 'string' },
      { path: 'snapshot.panPhoto', kind: 'string' },
      { path: 'snapshot.drivingLicensePhoto', kind: 'string' },
      { path: 'snapshot.vehicleImage', kind: 'string' },
      { path: 'snapshot.upiQrCode', kind: 'string' },
      // driverVehicles is Mixed here — handled defensively, not via strict subFields.
      { path: 'snapshot.driverVehicles', kind: 'mixedDriverVehicles' },
    ],
  },
  {
    name: 'food_delivery_withdrawals',
    folder: 'food/delivery-withdrawals',
    // Confirmed via live data inspection — actual field is upiQrCode, not paymentProof.
    fields: [{ path: 'upiQrCode', kind: 'string' }],
  },
  {
    name: 'food_explore_icons',
    folder: 'food/explore-icons',
    fields: [{ path: 'iconUrl', kind: 'string' }],
  },
  {
    name: 'shared_media',
    folder: 'shared-media',
    fields: [{ path: 'url', kind: 'string' }],
  },
  {
    name: 'food_restaurants',
    folder: 'food/restaurants',
    fields: [
      { path: 'profileImage', kind: 'string' },
      { path: 'coverImages', kind: 'stringArray' },
      { path: 'menuImages', kind: 'stringArray' },
      { path: 'upiQrImage', kind: 'string' },
      { path: 'panImage', kind: 'string' },
      { path: 'gstImage', kind: 'string' },
      { path: 'fssaiImage', kind: 'string' },
    ],
  },
  {
    name: 'food_orders',
    folder: 'food/orders',
    fields: [
      { path: 'billImageUrl', kind: 'string' },
      { path: 'items', kind: 'itemsArrayField', subField: 'image' },
    ],
  },
  {
    name: 'common_global_settings',
    folder: 'common/settings',
    fields: [
      'adminLogo', 'adminFavicon', 'userLogo', 'userFavicon', 'deliveryLogo', 'deliveryFavicon',
      'restaurantLogo', 'restaurantFavicon', 'sellerLogo', 'sellerFavicon',
      'loginBanner', 'sellerLoginBanner', 'restaurantLoginBanner',
    ].map((path) => ({ path, kind: 'nestedUrlObject' })),
  },
  {
    name: 'common_admins',
    folder: 'common/admins',
    fields: [{ path: 'profileImage', kind: 'string' }],
  },
  {
    name: 'common_users',
    folder: 'common/users',
    fields: [{ path: 'profileImage', kind: 'string' }],
  },
];

const stats = { scanned: 0, migrated: 0, failed: 0, skipped: 0 };

async function migrateStringField(doc, collection, fieldPath, folder) {
  const value = getPath(doc, fieldPath);
  if (!isCloudinaryUrl(value)) return null;
  stats.scanned += 1;
  if (DRY_RUN) {
    console.log(`  [dry-run] would migrate ${collection}.${fieldPath} (_id=${doc._id})`);
    return null;
  }
  const newUrl = await migrateOneUrl(value, folder);
  if (!newUrl) {
    stats.failed += 1;
    return null;
  }
  stats.migrated += 1;
  return { [fieldPath]: newUrl };
}

async function migrateStringArrayField(doc, collection, fieldPath, folder) {
  const arr = getPath(doc, fieldPath);
  if (!Array.isArray(arr) || arr.length === 0) return null;
  let changed = false;
  const newArr = [];
  for (const value of arr) {
    stats.scanned += 1;
    if (!isCloudinaryUrl(value)) {
      newArr.push(value);
      continue;
    }
    if (DRY_RUN) {
      console.log(`  [dry-run] would migrate ${collection}.${fieldPath}[] item (_id=${doc._id})`);
      newArr.push(value);
      continue;
    }
    const newUrl = await migrateOneUrl(value, folder);
    if (newUrl) {
      newArr.push(newUrl);
      changed = true;
      stats.migrated += 1;
    } else {
      newArr.push(value);
      stats.failed += 1;
    }
  }
  return changed ? { [fieldPath]: newArr } : null;
}

async function migrateNestedUrlObjectField(doc, collection, fieldPath, folder) {
  const obj = getPath(doc, fieldPath);
  if (!obj || typeof obj !== 'object' || !isCloudinaryUrl(obj.url)) return null;
  stats.scanned += 1;
  if (DRY_RUN) {
    console.log(`  [dry-run] would migrate ${collection}.${fieldPath}.url (_id=${doc._id})`);
    return null;
  }
  const newUrl = await migrateOneUrl(obj.url, folder);
  if (!newUrl) {
    stats.failed += 1;
    return null;
  }
  stats.migrated += 1;
  // publicId no longer meaningful once re-hosted locally — clear it rather than
  // leave a stale Cloudinary public_id that nothing can use to delete anything.
  return { [`${fieldPath}.url`]: newUrl, [`${fieldPath}.publicId`]: '' };
}

async function migrateSubdocArrayField(doc, collection, fieldPath, folder, subFields) {
  const arr = doc[fieldPath];
  if (!Array.isArray(arr) || arr.length === 0) return null;
  let changed = false;
  const newArr = arr.map((sub) => ({ ...(sub?.toObject ? sub.toObject() : sub) }));
  for (let i = 0; i < newArr.length; i++) {
    for (const sf of subFields) {
      const value = newArr[i]?.[sf];
      if (!isCloudinaryUrl(value)) continue;
      stats.scanned += 1;
      if (DRY_RUN) {
        console.log(`  [dry-run] would migrate ${collection}.${fieldPath}[${i}].${sf} (_id=${doc._id})`);
        continue;
      }
      const newUrl = await migrateOneUrl(value, folder);
      if (newUrl) {
        newArr[i][sf] = newUrl;
        changed = true;
        stats.migrated += 1;
      } else {
        stats.failed += 1;
      }
    }
  }
  return changed ? { [fieldPath]: newArr } : null;
}

/** driverVehicles on the submission model is Mixed — walk it defensively without assuming shape. */
async function migrateMixedDriverVehicles(doc, collection, fieldPath, folder) {
  const value = getPath(doc, fieldPath);
  if (!Array.isArray(value) || value.length === 0) return null;
  const KNOWN_SUBFIELDS = ['vehiclePhoto', 'rcPhoto', 'insurancePhoto', 'fitnessPhoto', 'pollutionPhoto', 'permitPhoto'];
  let changed = false;
  const newArr = JSON.parse(JSON.stringify(value));
  for (let i = 0; i < newArr.length; i++) {
    if (!newArr[i] || typeof newArr[i] !== 'object') continue;
    for (const sf of KNOWN_SUBFIELDS) {
      const v = newArr[i][sf];
      if (!isCloudinaryUrl(v)) continue;
      stats.scanned += 1;
      if (DRY_RUN) {
        console.log(`  [dry-run] would migrate ${collection}.${fieldPath}[${i}].${sf} (_id=${doc._id})`);
        continue;
      }
      const newUrl = await migrateOneUrl(v, folder);
      if (newUrl) {
        newArr[i][sf] = newUrl;
        changed = true;
        stats.migrated += 1;
      } else {
        stats.failed += 1;
      }
    }
  }
  return changed ? { [fieldPath]: newArr } : null;
}

async function migrateItemsArrayField(doc, collection, fieldPath, folder, subField) {
  const arr = doc[fieldPath];
  if (!Array.isArray(arr) || arr.length === 0) return null;
  let changed = false;
  const newArr = arr.map((item) => ({ ...(item?.toObject ? item.toObject() : item) }));
  for (let i = 0; i < newArr.length; i++) {
    const value = newArr[i]?.[subField];
    if (!isCloudinaryUrl(value)) continue;
    stats.scanned += 1;
    if (DRY_RUN) {
      console.log(`  [dry-run] would migrate ${collection}.${fieldPath}[${i}].${subField} (_id=${doc._id})`);
      continue;
    }
    const newUrl = await migrateOneUrl(value, folder);
    if (newUrl) {
      newArr[i][subField] = newUrl;
      changed = true;
      stats.migrated += 1;
    } else {
      stats.failed += 1;
    }
  }
  return changed ? { [fieldPath]: newArr } : null;
}

async function migrateCollection(db, spec) {
  const { name, folder, fields } = spec;
  const exists = await db.listCollections({ name }).hasNext();
  if (!exists) {
    console.log(`\n=== ${name}: collection not found, skipping ===`);
    return;
  }
  console.log(`\n=== ${name} ===`);

  const cursor = db.collection(name).find({});
  for await (const doc of cursor) {
    const update = {};
    let anyChange = false;

    for (const field of fields) {
      let patch = null;
      if (field.kind === 'string') {
        patch = await migrateStringField(doc, name, field.path, folder);
      } else if (field.kind === 'stringArray') {
        patch = await migrateStringArrayField(doc, name, field.path, folder);
      } else if (field.kind === 'nestedUrlObject') {
        patch = await migrateNestedUrlObjectField(doc, name, field.path, folder);
      } else if (field.kind === 'subdocArray') {
        patch = await migrateSubdocArrayField(doc, name, field.path, folder, field.subFields);
      } else if (field.kind === 'mixedDriverVehicles') {
        patch = await migrateMixedDriverVehicles(doc, name, field.path, folder);
      } else if (field.kind === 'itemsArrayField') {
        patch = await migrateItemsArrayField(doc, name, field.path, folder, field.subField);
      }
      if (patch) {
        Object.assign(update, patch);
        anyChange = true;
      }
    }

    if (anyChange && !DRY_RUN) {
      await db.collection(name).updateOne({ _id: doc._id }, { $set: update });
    }
  }
}

async function main() {
  await mongoose.connect(mongoUrl);
  const db = mongoose.connection.db;

  console.log(DRY_RUN ? 'DRY RUN — no writes will be made.\n' : 'LIVE RUN — DB will be updated.\n');

  for (const spec of COLLECTION_SPECS) {
    await migrateCollection(db, spec);
  }

  console.log('\n=== Summary ===');
  console.log(JSON.stringify(stats, null, 2));

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  try {
    await mongoose.disconnect();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
