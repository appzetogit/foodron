import ExcelJS from 'exceljs';
import { listRestaurantCategories } from '../restaurant/services/restaurantCategory.service.js';
import { getRestaurantContext } from '../restaurant/services/restaurantFood.service.js';
import {
    ADDON_COLUMNS,
    BULK_ENTITY,
    FOOD_COLUMNS,
    LIMITS,
    basicColumns,
    SHEET_ADDONS,
    SHEET_FOODS,
    SHEET_README
} from './constants.js';

const REQUIRED_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFE0E0' } };
const OPTIONAL_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFEFEF' } };

const LISTS = {
    foodType: '"Veg,Non-Veg"',
    discountType: '"Percent,Amount"',
    isAvailable: '"TRUE,FALSE"',
    isRecommended: '"TRUE,FALSE"'
};

/**
 * What this restaurant may use: pure-veg flag + the categories (and subcategories) the import accepts
 * for it. Same listing the restaurant's own category screen uses (approved, active, zone, and no
 * Non-Veg categories for a pure-veg restaurant). Returns null for a generic template.
 */
export async function loadTemplateContext(restaurantId) {
    if (!restaurantId) return null;
    try {
        const context = await getRestaurantContext(restaurantId);
        const { categories } = await listRestaurantCategories(String(restaurantId), { compact: 'true', limit: 1000 });
        return {
            pureVeg: context.pureVegRestaurant === true,
            categories: (categories || [])
                .filter((c) => c?.name)
                .map((c) => ({
                    name: c.name,
                    foodTypeScope: c.foodTypeScope === 'Non-Veg' ? 'Non-Veg' : 'Veg',
                    subCategories: (c.subCategories || []).map((sub) => sub?.name).filter(Boolean)
                }))
        };
    } catch {
        return null;
    }
}

const addDataSheet = (workbook, name, columns, sampleRows = [], lists = LISTS) => {
    const sheet = workbook.addWorksheet(name);
    sheet.columns = columns.map((column) => ({
        header: column.key,
        key: column.key,
        width: Math.max(14, column.key.length + 4)
    }));
    // Example rows first: dropdown validations below touch rows 2..1001 and would push later rows down.
    for (const row of sampleRows) sheet.addRow(columns.map((column) => row[column.key] ?? null));
    const header = sheet.getRow(1);
    header.font = { bold: true };
    columns.forEach((column, i) => {
        const cell = header.getCell(i + 1);
        cell.fill = column.required || column.oneOf ? REQUIRED_FILL : OPTIONAL_FILL;
        if (lists[column.key]) {
            for (let row = 2; row <= 1001; row += 1) {
                sheet.getCell(row, i + 1).dataValidation = {
                    type: 'list',
                    allowBlank: true,
                    formulae: [lists[column.key]],
                    showErrorMessage: true,
                    errorStyle: 'stop',
                    errorTitle: 'Not allowed',
                    error: 'Pick a value from the dropdown list (see the Categories sheet).'
                };
            }
        }
    });
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    return sheet;
};

const requirementLabel = (column) => {
    if (column.required) return 'Required';
    if (column.oneOf === 'category') return 'Required (categoryName or categoryId)';
    if (column.oneOf === 'price') return 'Required (price, unless the item has variants)';
    return 'Optional';
};

const addColumnTable = (sheet, title, columns) => {
    sheet.addRow([]);
    sheet.addRow([title]).font = { bold: true, size: 12 };
    const head = sheet.addRow(['Column', 'Requirement', 'Notes']);
    head.font = { bold: true };
    columns.forEach((column) => sheet.addRow([column.key, requirementLabel(column), column.note]));
};

const addReadme = (workbook, entity, isAdmin, foodColumns, addonColumns, full, restaurant = null) => {
    const sheet = workbook.addWorksheet(SHEET_README);
    sheet.getColumn(1).width = 26;
    sheet.getColumn(2).width = 40;
    sheet.getColumn(3).width = 110;

    sheet.addRow(['Fudron bulk menu import']).font = { bold: true, size: 14 };
    sheet.addRow([]);
    sheet.addRow(['1. One Excel file']).font = { bold: true };
    sheet.addRow(['Upload only this .xlsx file. No ZIP and no images folder are needed.']);
    sheet.addRow([`Max ${LIMITS.maxRowsPerSheet} rows per sheet.`]);
    sheet.addRow([]);
    sheet.addRow(['2. Images']).font = { bold: true };
    sheet.addRow([`The image column must contain a full link (https://...) to a jpg, png or webp picture, max ${Math.round(LIMITS.maxImageBytes / 1024 / 1024)}MB. The server downloads it and keeps its own copy.`]);
    sheet.addRow(['The link must open in a browser without login. A link that cannot be downloaded fails only that row (it is reported in the result).']);
    sheet.addRow(['Extra images: images = link1,link2']);
    sheet.addRow([]);
    sheet.addRow(['3. Approval']).font = { bold: true };
    sheet.addRow([
        isAdmin
            ? 'Admin imports are approved immediately (food: approved; add-ons: approved and published).'
            : 'Restaurant imports are submitted for admin approval (food: pending; add-ons: pending).'
    ]);
    sheet.addRow([]);
    sheet.addRow(['4. Rules']).font = { bold: true };
    sheet.addRow(['Rows are validated with the same rules as adding one item at a time. Invalid rows are reported with a reason; valid rows can still be imported.']);
    sheet.addRow(['Codes (itemCode / addonCode) must be unique inside the file. They exist only to identify rows in the report and are not saved.']);
    sheet.addRow(['A restaurantId column is optional and never used to choose the restaurant; if present it must match the restaurant you are importing into.']);

    if (entity !== BULK_ENTITY.ADDON) {
        sheet.addRow([]);
        sheet.addRow(['Food rules']).font = { bold: true };
        if (restaurant) {
            sheet.addRow(['This template is made for ONE restaurant. Use only the category and subcategory names listed in the Categories sheet; the categoryName / subCategoryName cells have a dropdown.']);
            sheet.addRow([restaurant.pureVeg
                ? 'This restaurant is PURE VEG: only Veg items can be added (foodType dropdown allows only Veg, Non-Veg categories are not listed).'
                : 'A Veg category accepts only Veg food and a Non-Veg category only Non-Veg food (see "Food type allowed" in the Categories sheet).']);
        }
        sheet.addRow(['Categories must already exist, be active, approved, and be either global or owned by this restaurant. Pending, rejected or inactive categories are rejected.']);
        sheet.addRow(['A category name matching several categories is reported as ambiguous: use categoryId instead.']);
        sheet.addRow(['Veg categories accept only Veg food; Non-Veg categories only Non-Veg. Pure-veg restaurants can only import Veg food.']);
        sheet.addRow(['Variants (sizes/options): optional. For a normal item leave variantName and variantPrice empty.']);
        sheet.addRow(['For an item with variants write one row per variant with the SAME itemCode. The first row has all item details (name, category, image...); the other rows only need itemCode + variantName + variantPrice.']);
        sheet.addRow(['Food names are not unique. Rows matching an existing food (same restaurant, category and name) are flagged as duplicates; you choose to Skip them or Create anyway.']);
        addColumnTable(sheet, 'Foods sheet columns', foodColumns);
    }
    if (entity !== BULK_ENTITY.FOOD) {
        sheet.addRow([]);
        sheet.addRow(['Add-on rules']).font = { bold: true };
        sheet.addRow(['Add-ons are a restaurant-level catalogue. They are NOT attached to specific food items.']);
        sheet.addRow(['Add-on names must be unique per restaurant (case-insensitive); duplicates are rejected.']);
        addColumnTable(sheet, 'Addons sheet columns', addonColumns);
    }
    if (!full) {
        sheet.addRow([]);
        sheet.addRow(['Need several images, discounts, tags or availability times? Download the template with advanced columns.']);
    }
    sheet.addRow([]);
    sheet.addRow(['Example - Foods row']).font = { bold: true };
    sheet.addRow(['itemCode=F001, name=Cheese Burger, categoryName=Burger, price=149, foodType=Veg, image=https://example.com/burger.jpg']);
    sheet.addRow(['Example - Foods with variants (two rows, same itemCode)']).font = { bold: true };
    sheet.addRow(['Row 1: itemCode=F002, name=Veg Thali, categoryName=Thali, foodType=Veg, image=https://example.com/thali.jpg, variantName=Regular, variantPrice=150']);
    sheet.addRow(['Row 2: itemCode=F002, variantName=Large, variantPrice=220']);
    sheet.addRow(['Example - Addons row']).font = { bold: true };
    sheet.addRow(['addonCode=A001, name=Extra Cheese, description=Cheese, price=30, foodType=Veg, image=https://example.com/cheese.jpg']);
};

const SHEET_CATEGORIES = 'Categories';

/** Reference sheet: what this restaurant can use, plus the (unique) lists the dropdowns read from. */
const addCategoriesSheet = (workbook, restaurant) => {
    const sheet = workbook.addWorksheet(SHEET_CATEGORIES);
    sheet.columns = [
        { header: 'categoryName', width: 30 },
        { header: 'subCategoryName', width: 30 },
        { header: 'Food type allowed', width: 20 },
        { header: '', width: 4 },
        { header: 'Category list (dropdown)', width: 30 },
        { header: 'Subcategory list (dropdown)', width: 30 }
    ];
    sheet.getRow(1).font = { bold: true };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];

    const categoryList = [...new Set(restaurant.categories.map((c) => c.name))];
    const subCategoryList = [...new Set(restaurant.categories.flatMap((c) => c.subCategories))];
    for (const category of restaurant.categories) {
        const type = category.foodTypeScope === 'Non-Veg' ? 'Non-Veg only' : 'Veg only';
        if (!category.subCategories.length) sheet.addRow([category.name, '', type]);
        for (const sub of category.subCategories) sheet.addRow([category.name, sub, type]);
    }
    categoryList.forEach((name, i) => { sheet.getCell(i + 2, 5).value = name; });
    subCategoryList.forEach((name, i) => { sheet.getCell(i + 2, 6).value = name; });
    if (!categoryList.length) {
        sheet.addRow(['No category is available for this restaurant yet. Create a category first, then download the template again.']);
    }
};

/**
 * Build the downloadable template workbook (columns come from constants.js = parser truth).
 * `restaurant` (from loadTemplateContext) makes it restaurant-specific: Categories sheet, category /
 * subcategory dropdowns, and a foodType dropdown limited to Veg for a pure-veg restaurant.
 */
export async function buildTemplateBuffer(entity, { isAdmin = false, sample = null, full = false, restaurant = null } = {}) {
    const workbook = new ExcelJS.Workbook();
    const foodColumns = full ? FOOD_COLUMNS : basicColumns(FOOD_COLUMNS);
    const addonColumns = full ? ADDON_COLUMNS : basicColumns(ADDON_COLUMNS);

    const lists = { ...LISTS };
    if (restaurant?.pureVeg) lists.foodType = '"Veg"';
    // Dropdown ranges only need row counts, so they are known before the sheet is written.
    const showCategories = restaurant && entity !== BULK_ENTITY.ADDON;
    if (showCategories) {
        const names = new Set(restaurant.categories.map((c) => c.name)).size;
        const subs = new Set(restaurant.categories.flatMap((c) => c.subCategories)).size;
        if (names) lists.categoryName = `${SHEET_CATEGORIES}!$E$2:$E$${names + 1}`;
        if (subs) lists.subCategoryName = `${SHEET_CATEGORIES}!$F$2:$F$${subs + 1}`;
    }

    if (entity !== BULK_ENTITY.ADDON) addDataSheet(workbook, SHEET_FOODS, foodColumns, sample?.foods || [], lists);
    if (entity !== BULK_ENTITY.FOOD) addDataSheet(workbook, SHEET_ADDONS, addonColumns, sample?.addons || [], lists);
    if (showCategories) addCategoriesSheet(workbook, restaurant);
    addReadme(workbook, entity, isAdmin, foodColumns, addonColumns, full, restaurant);
    return workbook.xlsx.writeBuffer();
}
