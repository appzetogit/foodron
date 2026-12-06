// Pure tests for the single-Excel bulk menu import: variant grouping, image links, template.
// Run: node --test tests/bulkMenu.excel.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ExcelJS from 'exceljs';
import { groupVariantRows, readMenuWorkbook } from '../src/modules/food/bulkMenu/excelParser.js';
import { parseFoodRow } from '../src/modules/food/bulkMenu/rowParsers.js';
import { fetchRemoteImage, isValidImageUrl } from '../src/modules/food/bulkMenu/remoteImage.js';
import { buildTemplateBuffer } from '../src/modules/food/bulkMenu/template.service.js';

const row = (rowNumber, values) => ({ rowNumber, values });
const IMG = 'https://cdn.example.com/a.jpg';

describe('variant grouping', () => {
    it('merges rows with the same itemCode + variantName into one food', () => {
        const out = groupVariantRows([
            row(2, { itemCode: 'F1', name: 'Thali', price: null, variantName: 'Regular', variantPrice: 150, image: IMG }),
            row(3, { itemCode: 'F1', variantName: 'Large', variantPrice: '220', variantUnit: 'plate' }),
            row(4, { itemCode: 'F2', name: 'Burger', price: 99, image: IMG })
        ]);
        assert.equal(out.length, 2);
        assert.equal(out[0].rowNumber, 2);
        assert.deepEqual(out[0].values.variants, [
            { name: 'Regular', price: 150 },
            { name: 'Large', price: '220', unit: 'plate' }
        ]);
        assert.equal(out[1].values.variants, undefined, 'items without variantName stay plain');
    });

    it('a repeated code WITHOUT variantName is still left alone (duplicate-code error later)', () => {
        const out = groupVariantRows([row(2, { itemCode: 'F1', name: 'A', price: 1 }), row(3, { itemCode: 'F1', name: 'B', price: 2 })]);
        assert.equal(out.length, 2);
    });

    it('variant price falls back to the price cell', () => {
        const [first] = groupVariantRows([row(2, { itemCode: 'F1', name: 'A', price: 80, variantName: 'Half' })]);
        assert.equal(first.values.variants[0].price, 80);
        assert.equal(first.values.price, null, 'no "price ignored" warning for grouped items');
    });

    it('grouped values parse into a food body with variants and no errors', () => {
        const [first] = groupVariantRows([
            row(2, { itemCode: 'F1', name: 'Thali', categoryName: 'Thali', foodType: 'Veg', image: IMG, variantName: 'Regular', variantPrice: 150 }),
            row(3, { itemCode: 'F1', variantName: 'Large', variantPrice: 220 })
        ]);
        const parsed = parseFoodRow(first.values);
        assert.deepEqual(parsed.errors, []);
        assert.deepEqual(parsed.warnings, []);
        assert.equal(parsed.body.variants.length, 2);
        assert.deepEqual(parsed.imageFiles, [IMG]);
    });
});

describe('image links', () => {
    const base = { itemCode: 'F1', name: 'A', categoryName: 'C', foodType: 'Veg', price: 10 };
    it('accepts http(s) links, rejects file names and junk', () => {
        assert.equal(isValidImageUrl('https://a.com/x.png'), true);
        assert.equal(isValidImageUrl('F001.webp'), false);
        assert.equal(isValidImageUrl('ftp://a.com/x.png'), false);
        assert.equal(isValidImageUrl('https://user:pw@a.com/x.png'), false);
    });
    it('row without a link is IMAGE_REQUIRED, with a bare file name is INVALID_IMAGE_URL', () => {
        assert.ok(parseFoodRow(base).errors.some((e) => e.code === 'IMAGE_REQUIRED'));
        assert.ok(parseFoodRow({ ...base, image: 'F001.webp' }).errors.some((e) => e.code === 'INVALID_IMAGE_URL'));
    });
    it('extra links in the images column are split', () => {
        const parsed = parseFoodRow({ ...base, image: IMG, images: 'https://b.com/1.jpg, https://b.com/2.jpg' });
        assert.deepEqual(parsed.errors, []);
        assert.equal(parsed.imageFiles.length, 3);
    });
    it('downloads never reach private or loopback hosts', async () => {
        for (const url of ['http://127.0.0.1/x.jpg', 'http://169.254.169.254/latest/meta-data', 'http://10.0.0.5/x.png', 'http://[::1]/x.png']) {
            await assert.rejects(fetchRemoteImage(url), /private|unreachable/i, url);
        }
    });
});

describe('template + reader', () => {
    it('basic template has the variant columns and reads back', async () => {
        const buffer = Buffer.from(await buildTemplateBuffer('food'));
        const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bulk-xlsx-')), 'm.xlsx');
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(buffer);
        const headers = wb.getWorksheet('Foods').getRow(1).values.filter(Boolean);
        for (const h of ['variantName', 'variantPrice', 'image', 'price']) assert.ok(headers.includes(h), h);

        const sheet = wb.getWorksheet('Foods');
        sheet.addRow(headers.map((h) => ({ itemCode: 'F1', name: 'Thali', categoryName: 'Thali', foodType: 'Veg', image: IMG, variantName: 'Regular', variantPrice: 150 }[h] ?? null)));
        sheet.addRow(headers.map((h) => ({ itemCode: 'F1', variantName: 'Large', variantPrice: 220 }[h] ?? null)));
        sheet.addRow(headers.map((h) => ({ itemCode: 'F2', name: 'Burger', categoryName: 'Fast', foodType: 'Veg', image: IMG, price: 99 }[h] ?? null)));
        await wb.xlsx.writeFile(file);

        const { foods } = await readMenuWorkbook(file, 'food');
        assert.equal(foods.length, 2, 'two variant rows collapse into one food');
        assert.equal(foods[0].values.variants.length, 2);
        assert.equal(foods[1].values.price, 99);
    });
});
