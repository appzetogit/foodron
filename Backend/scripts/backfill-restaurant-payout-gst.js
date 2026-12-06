/**
 * One-time backfill: show restaurant payout GST on existing FoodTransaction
 * docs created before this feature existed.
 *
 * SAFE BY DESIGN: only sets amounts.restaurantGstOnPayout / restaurantGstRate
 * (informational display fields). NEVER touches amounts.restaurantShare —
 * that field already drove real withdrawal/settlement balances for these
 * orders, so changing it now would retroactively mismatch money already
 * paid out. GST shown here is a retroactive breakdown of the EXISTING
 * restaurantShare, not a new deduction: gstOnPayout = round(restaurantShare * rate / 100).
 *
 * Idempotent: only touches docs where restaurantGstOnPayout is missing/0 and
 * restaurantShare > 0. Uses the CURRENT payoutGstRate (no historical rate to
 * recover).
 *
 * Usage: node scripts/backfill-restaurant-payout-gst.js
 */
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const mongoUrl =
  process.env.MONGODB_URI ||
  process.env.MONGODB_URL ||
  process.env.MONGO_URI ||
  process.env.DATABASE_URL;

if (!mongoUrl) {
  console.error('Missing MONGODB_URI / MONGODB_URL / MONGO_URI / DATABASE_URL');
  process.exit(1);
}

async function main() {
  await mongoose.connect(mongoUrl);
  const db = mongoose.connection.db;

  const feeSettings = await db
    .collection('food_fee_settings')
    .findOne({ isActive: { $ne: false } }, { sort: { createdAt: -1 } });
  const payoutGstRate = Number(feeSettings?.payoutGstRate || 0) || 0;

  if (!(payoutGstRate > 0)) {
    console.log('[backfill-restaurant-payout-gst] payoutGstRate is 0 / not configured — nothing to backfill.');
    await mongoose.disconnect();
    return;
  }

  const cursor = db.collection('food_transactions').find({
    'amounts.restaurantShare': { $gt: 0 },
    $or: [
      { 'amounts.restaurantGstOnPayout': { $exists: false } },
      { 'amounts.restaurantGstOnPayout': 0 },
    ],
  });

  let scanned = 0;
  let updated = 0;
  const BATCH_SIZE = 500;
  let ops = [];

  const flush = async () => {
    if (ops.length === 0) return;
    const res = await db.collection('food_transactions').bulkWrite(ops, { ordered: false });
    updated += res.modifiedCount || 0;
    ops = [];
  };

  for await (const tx of cursor) {
    scanned += 1;
    const restaurantShare = Number(tx.amounts?.restaurantShare || 0) || 0;
    if (!(restaurantShare > 0)) continue;

    // Display-only retroactive breakdown — restaurantShare itself is NOT changed.
    const gstOnPayout = Math.round(restaurantShare * (payoutGstRate / 100) * 100) / 100;
    if (!(gstOnPayout > 0)) continue;

    ops.push({
      updateOne: {
        filter: { _id: tx._id },
        update: {
          $set: {
            'amounts.restaurantGstOnPayout': gstOnPayout,
            'amounts.restaurantGstRate': payoutGstRate,
          },
        },
      },
    });

    if (ops.length >= BATCH_SIZE) {
      await flush();
    }
  }
  await flush();

  console.log(
    `[backfill-restaurant-payout-gst] rate=${payoutGstRate}% scanned=${scanned} updated=${updated} (restaurantShare untouched — display-only backfill)`,
  );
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
