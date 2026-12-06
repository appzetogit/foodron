import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { buildTemplateBuffer } from '../src/modules/food/bulkMenu/template.service.js';
import { suggestNames } from '../src/modules/food/bulkMenu/nameSuggest.js';

test('suggestNames finds near matches', () => {
    const names = ['Burgers', 'Pizza', 'Desserts'];
    assert.deepEqual(suggestNames('Burger', names), ['Burgers']);
    assert.deepEqual(suggestNames('pizzza', names), ['Pizza']);
    assert.deepEqual(suggestNames('Biryani', names), []);
});

test('restaurant template has Categories sheet, dropdowns and Veg-only list for pure veg', async () => {
    const restaurant = { pureVeg: true, categories: [{ name: 'Pizza', foodTypeScope: 'Veg', subCategories: ['Thin', 'Thick'] }, { name: 'Soup', foodTypeScope: 'Veg', subCategories: [] }] };
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await buildTemplateBuffer('food', { restaurant }));
    assert.ok(wb.getWorksheet('Categories'));
    const foods = wb.getWorksheet('Foods');
    const col = (key) => foods.getRow(1).values.findIndex((v) => String(v).replace('*', '').trim() === key);
    assert.equal(foods.getCell(2, col('foodType')).dataValidation.formulae[0], '"Veg"');
    assert.match(foods.getCell(2, col('categoryName')).dataValidation.formulae[0], /^Categories!\$E\$2:\$E\$3$/);
    assert.match(foods.getCell(2, col('subCategoryName')).dataValidation.formulae[0], /^Categories!\$F\$2:\$F\$3$/);
});

test('generic template still builds', async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await buildTemplateBuffer('both', {}));
    assert.equal(wb.getWorksheet('Categories'), undefined);
});
