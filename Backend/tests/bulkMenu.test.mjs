/**
 * Integration tests for the single-Excel bulk menu import (images are links inside the sheet).
 *
 * Run against a THROWAWAY MongoDB only, with internet access (it downloads one real public image):
 *   BULK_TEST_MONGODB_URI=mongodb://127.0.0.1:27017/cravioo_bulk_test node --test tests/bulkMenu.test.mjs
 * The suite refuses Atlas (mongodb.net) URIs, disables Redis/BullMQ (jobs run inline) and writes
 * uploaded images to a temp directory, never to Backend/uploads.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

const TEST_URI = process.env.BULK_TEST_MONGODB_URI || '';
if (!TEST_URI || /mongodb\.net/i.test(TEST_URI)) {
    throw new Error('Set BULK_TEST_MONGODB_URI to a local/throwaway MongoDB (Atlas URIs are refused).');
}

const UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'cravioo-bulk-uploads-'));
process.env.UPLOAD_PATH = UPLOAD_DIR;
process.env.REDIS_ENABLED = 'false';
process.env.BULLMQ_ENABLED = 'false';
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'bulk-test-secret';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'bulk-test-secret';

const { default: mongoose } = await import('mongoose');
const { default: express } = await import('express');
const { default: ExcelJS } = await import('exceljs');

const { FoodItem } = await import('../src/modules/food/admin/models/food.model.js');
const { FoodCategory } = await import('../src/modules/food/admin/models/category.model.js');
const { FoodAddon } = await import('../src/modules/food/restaurant/models/foodAddon.model.js');
const { FoodRestaurant } = await import('../src/modules/food/restaurant/models/restaurant.model.js');
const { FoodAdmin } = await import('../src/core/admin/admin.model.js');
const { ItemSlotTiming } = await import('../src/modules/food/restaurant/models/itemSlotTiming.model.js');
const { BulkMenuImportJob } = await import('../src/modules/food/bulkMenu/models/bulkMenuImportJob.model.js');
const { approveFoodItem } = await import('../src/modules/food/admin/services/foodApproval.service.js');
const { getPublicApprovedRestaurantMenu } = await import('../src/modules/food/restaurant/services/restaurantMenu.service.js');
const { getPublicApprovedRestaurantAddons } = await import('../src/modules/food/restaurant/services/publicAddons.service.js');
const { signAccessToken } = await import('../src/core/auth/token.util.js');
const { authMiddleware } = await import('../src/core/auth/auth.middleware.js');
const { requireRoles } = await import('../src/core/roles/role.middleware.js');
const restaurantRoutes = (await import('../src/modules/food/restaurant/routes/restaurant.routes.js')).default;
const adminRoutes = (await import('../src/modules/food/admin/routes/admin.routes.js')).default;

// ------------------------------------------------------------------ fixtures & helpers
const oid = () => new mongoose.Types.ObjectId();
let R1; // mixed restaurant
let RV; // pure-veg restaurant
let R2; // another restaurant (private category owner)
let CAT = {};
let SLOT;
let server;
let base;
let adminToken;
let r1Token;
let r2Token;
let rvToken;

const GOOD_IMG = 'https://www.google.com/images/branding/googlelogo/1x/googlelogo_color_272x92dp.png';
const DEAD_IMG = 'https://example.com/'; // returns text/html, so the download is refused

const FOOD_HEADERS = ['itemCode', 'name', 'description', 'categoryName', 'categoryId', 'price', 'foodType', 'image', 'images', 'variantName', 'variantPrice', 'variants'];
const ADDON_HEADERS = ['addonCode', 'name', 'description', 'price', 'foodType', 'image', 'images', 'isAvailable'];

const buildWorkbook = async ({ foods, addons, foodHeaders = FOOD_HEADERS, addonHeaders = ADDON_HEADERS }) => {
    const wb = new ExcelJS.Workbook();
    if (foods) {
        const ws = wb.addWorksheet('Foods');
        ws.addRow(foodHeaders);
        for (const row of foods) ws.addRow(foodHeaders.map((h) => row[h] ?? null));
    }
    if (addons) {
        const ws = wb.addWorksheet('Addons');
        ws.addRow(addonHeaders);
        for (const row of addons) ws.addRow(addonHeaders.map((h) => row[h] ?? null));
    }
    return Buffer.from(await wb.xlsx.writeBuffer());
};

const food = (code, over = {}) => ({ itemCode: code, name: `Item ${code}`, categoryName: 'Burger', price: 100, foodType: 'Veg', image: GOOD_IMG, ...over });

const call = async (method, url, { token, body, form } = {}) => {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    let payload;
    if (form) payload = form;
    else if (body) {
        headers['Content-Type'] = 'application/json';
        payload = JSON.stringify(body);
    }
    const res = await fetch(`${base}${url}`, { method, headers, body: payload });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* binary */ }
    return { status: res.status, json, text };
};

const uploadXlsx = (url, token, buffer, name = 'menu.xlsx') => {
    const form = new FormData();
    form.append('file', new Blob([buffer], { type: 'application/octet-stream' }), name);
    return call('POST', url, { token, form });
};
const restaurantValidate = (token, file, entity = 'food', name) => uploadXlsx(`/api/v1/food/restaurant/bulk-menu/validate?entity=${entity}`, token, file, name);
const adminValidate = (restaurantId, file, entity = 'food', token = adminToken) =>
    uploadXlsx(`/api/v1/food/admin/restaurants/${restaurantId}/bulk-menu/validate?entity=${entity}`, token, file);

const waitForJob = async (jobId, timeoutMs = 120000) => {
    const start = Date.now();
    for (;;) {
        const job = await BulkMenuImportJob.findById(jobId).lean();
        if (job && ['completed', 'failed'].includes(job.status)) return job;
        if (Date.now() - start > timeoutMs) throw new Error(`job ${jobId} timed out in status ${job?.status}`);
        await new Promise((r) => setTimeout(r, 100));
    }
};

const runImport = async (validateRes, startUrl, token, duplicateMode = 'skip') => {
    assert.equal(validateRes.status, 200, validateRes.text);
    const start = await call('POST', `${startUrl}/${validateRes.json.data.jobId}/start`, { token, body: { duplicateMode } });
    assert.equal(start.status, 202, start.text);
    return waitForJob(validateRes.json.data.jobId);
};
const runRestaurantImport = async (token, file, entity = 'food') =>
    runImport(await restaurantValidate(token, file, entity), '/api/v1/food/restaurant/bulk-menu/imports', token);
const runAdminImport = async (restaurantId, file, entity = 'food') =>
    runImport(await adminValidate(restaurantId, file, entity), '/api/v1/food/admin/bulk-menu/imports', adminToken);

const rowByCode = (rows, code) => rows.find((r) => r.code === code);

// ------------------------------------------------------------------ suite
before(async () => {
    await mongoose.connect(TEST_URI, { serverSelectionTimeoutMS: 15000, autoIndex: false });
    await mongoose.connection.dropDatabase();

    const mk = (name, extra = {}) => FoodRestaurant.create({ restaurantName: name, ownerName: 'Owner', pureVegRestaurant: false, status: 'approved', isActive: true, isListed: true, ...extra });
    [R1, RV, R2] = await Promise.all([mk('Mixed Kitchen'), mk('Pure Veg Kitchen', { pureVegRestaurant: true }), mk('Other Kitchen')]);

    const cat = (name, extra = {}) => FoodCategory.create({ name, image: '/x.webp', foodTypeScope: 'Veg', approvalStatus: 'approved', isApproved: true, isActive: true, ...extra });
    CAT.burger = await cat('Burger');
    CAT.chicken = await cat('Chicken', { foodTypeScope: 'Non-Veg' });
    CAT.own = await cat('Desserts', { restaurantId: R1._id, createdByRestaurantId: R1._id });
    CAT.r2private = await cat('Secret R2', { restaurantId: R2._id, createdByRestaurantId: R2._id });
    CAT.pending = await cat('PendingCat', { restaurantId: R1._id, createdByRestaurantId: R1._id, approvalStatus: 'pending', isApproved: false });
    CAT.rejected = await cat('RejectedCat', { restaurantId: R1._id, createdByRestaurantId: R1._id, approvalStatus: 'rejected', isApproved: false });
    CAT.inactive = await cat('InactiveCat', { isActive: false });
    CAT.twin1 = await cat('Twin');
    CAT.twin2 = await cat('Twin');
    SLOT = await ItemSlotTiming.create({ restaurantId: R1._id, name: 'Lunch', startTime: '12:00', endTime: '15:00' });

    const app = express();
    app.use(express.json());
    app.use('/api/v1/food/restaurant', restaurantRoutes);
    app.use('/api/v1/food/admin', authMiddleware, requireRoles('ADMIN', 'EMPLOYEE'), adminRoutes);
    app.use((err, _req, res, _next) => res.status(err.statusCode || 500).json({ success: false, message: err.message }));
    server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
    base = `http://127.0.0.1:${server.address().port}`;

    const admin = await FoodAdmin.create({ email: 'bulk-test-admin@example.com', password: 'Passw0rd!x', name: 'Bulk Tester', role: 'ADMIN', isActive: true });
    adminToken = signAccessToken({ userId: String(admin._id), role: 'ADMIN' });
    r1Token = signAccessToken({ userId: String(R1._id), role: 'RESTAURANT' });
    r2Token = signAccessToken({ userId: String(R2._id), role: 'RESTAURANT' });
    rvToken = signAccessToken({ userId: String(RV._id), role: 'RESTAURANT' });
});

after(async () => {
    await new Promise((resolve) => server?.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    fs.rmSync(UPLOAD_DIR, { recursive: true, force: true });
    setTimeout(() => process.exit(0), 200).unref();
});

describe('upload rules', () => {
    it('rejects unauthenticated / wrong-role callers and non-xlsx files', async () => {
        const file = await buildWorkbook({ foods: [food('F1')] });
        assert.equal((await uploadXlsx('/api/v1/food/restaurant/bulk-menu/validate?entity=food', null, file)).status, 401);
        assert.equal((await restaurantValidate(adminToken, file)).status, 403);
        assert.equal((await restaurantValidate(r1Token, Buffer.from('PK zip'), 'food', 'menu.zip')).status, 400, 'ZIP is no longer accepted');
        assert.equal((await restaurantValidate(r1Token, file, 'bogus')).status, 400);
    });

    it('template downloads as one xlsx with the variant columns (no zip option)', async () => {
        const res = await fetch(`${base}/api/v1/food/restaurant/bulk-menu/template?entity=food&format=zip`, { headers: { Authorization: `Bearer ${r1Token}` } });
        assert.equal(res.status, 200);
        assert.match(res.headers.get('content-type'), /spreadsheetml/);
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(Buffer.from(await res.arrayBuffer()));
        const headers = wb.getWorksheet('Foods').getRow(1).values;
        assert.ok(headers.includes('variantName') && headers.includes('variantPrice'));
    });
});

describe('restaurant food import (Excel + image links)', () => {
    const rows = [
        food('F001', { name: 'Plain Burger', price: 120 }),
        food('F002', { name: 'Veg Thali', price: null, variantName: 'Regular', variantPrice: 150 }),
        { itemCode: 'F002', variantName: 'Large', variantPrice: 220 },
        food('F003', { name: 'Wrong Cat', categoryName: 'Burgr' }),
        food('F004', { name: 'Bare file name', image: 'F004.webp' }),
        food('F005', { name: 'Dead Link', image: DEAD_IMG }),
        food('F006', { name: 'Variant w/o price', variantName: 'Half', variantPrice: null, price: null }),
        food('F001', { name: 'Same code again' })
    ];
    let validation;
    let job;

    it('validates: variants grouped, bad category / link / duplicate code reported per row', async () => {
        const v = await restaurantValidate(r1Token, await buildWorkbook({ foods: rows }));
        assert.equal(v.status, 200, v.text);
        validation = v.json.data;
        const r = validation.rows;
        assert.equal(r.length, 7, 'two variant rows collapse into one food');
        const f001 = r.filter((x) => x.code === 'F001');
        assert.deepEqual(f001.map((x) => x.status), ['pending', 'invalid']);
        assert.equal(f001[1].errorCode, 'DUPLICATE_CODE', 'a repeated code without variantName is still a duplicate');
        assert.equal(rowByCode(r, 'F002').status, 'pending');
        assert.equal(rowByCode(r, 'F003').errorCode, 'CATEGORY_NOT_FOUND');
        assert.equal(rowByCode(r, 'F004').errorCode, 'INVALID_IMAGE_URL');
        assert.equal(rowByCode(r, 'F005').status, 'pending', 'a dead link is only discovered when the image is downloaded');
        assert.equal(rowByCode(r, 'F006').errorCode, 'INVALID_VARIANTS');
        assert.equal(validation.summary.images.referenced, 2);
    });

    it('imports valid rows; a dead image link fails only its own row; variants saved', async () => {
        const rowsOk = [rows[0], rows[1], rows[2], rows[5]].map((x) => ({ ...x }));
        job = await runRestaurantImport(r1Token, await buildWorkbook({ foods: rowsOk }));
        assert.equal(job.status, 'completed');
        assert.equal(job.counters.imported, 2);
        assert.equal(job.counters.failed, 1);
        const dead = job.rowResults.find((x) => x.code === 'F005');
        assert.equal(dead.errorCode, 'IMAGE_PROCESSING_FAILED');

        const thali = await FoodItem.findOne({ restaurantId: R1._id, name: 'Veg Thali' }).lean();
        assert.equal(thali.variants.length, 2);
        assert.deepEqual(thali.variants.map((x) => [x.name, x.price]), [['Regular', 150], ['Large', 220]]);
        assert.equal(thali.price, 150, 'base price = cheapest variant');
        assert.match(thali.image, /^\/uploads\/appzeto\/restaurant\/menu-items\/.+\.webp$/, 'image was downloaded and stored by us');
        assert.equal(thali.approvalStatus, 'pending');

        const plain = await FoodItem.findOne({ restaurantId: R1._id, name: 'Plain Burger' }).lean();
        assert.equal(plain.variants.length, 0);
        assert.equal(plain.price, 120);
        assert.equal(await FoodItem.countDocuments({ restaurantId: R1._id, name: 'Dead Link' }), 0, 'no half-created item');
    });

    it('re-uploading the same file skips existing foods (duplicate protection)', async () => {
        const again = await runRestaurantImport(r1Token, await buildWorkbook({ foods: [rows[0], rows[1], rows[2]].map((x) => ({ ...x })) }));
        assert.equal(again.counters.imported, 0);
        assert.equal(again.counters.skipped, 2);
    });
});

describe('admin food import', () => {
    it('imports approved immediately into the selected restaurant; pure-veg enforced', async () => {
        const rows = [food('A1', { name: 'Admin Burger' }), food('A2', { name: 'Chicken NV', categoryName: 'Chicken', foodType: 'Non-Veg' })];
        const v = await adminValidate(RV._id, await buildWorkbook({ foods: rows }));
        assert.equal(rowByCode(v.json.data.rows, 'A2').errorCode, 'PURE_VEG_VIOLATION');
        const job = await runImport(v, '/api/v1/food/admin/bulk-menu/imports', adminToken);
        assert.equal(job.counters.imported, 1);
        const item = await FoodItem.findOne({ restaurantId: RV._id, name: 'Admin Burger' }).lean();
        assert.equal(item.approvalStatus, 'approved');
        assert.match(item.image, /^\/uploads\/.+\.webp$/);
    });
});

describe('addon import (image links)', () => {
    it('restaurant add-ons import as pending drafts with a downloaded image', async () => {
        const addons = [
            { addonCode: 'AD1', name: 'Extra Cheese', price: 30, foodType: 'Veg', image: GOOD_IMG },
            { addonCode: 'AD2', name: 'Extra Sauce', price: 10, foodType: 'Veg' }
        ];
        const job = await runRestaurantImport(r1Token, await buildWorkbook({ addons }), 'addon');
        assert.equal(job.counters.imported, 2);
        const cheese = await FoodAddon.findOne({ restaurantId: R1._id, 'draft.name': 'Extra Cheese' }).lean();
        assert.equal(cheese.approvalStatus, 'pending');
        assert.match(cheese.draft.image, /^\/uploads\/appzeto\/restaurant\/addons\/.+\.webp$/);
    });
});
