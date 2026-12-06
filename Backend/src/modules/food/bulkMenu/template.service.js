import ExcelJS from 'exceljs';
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

const addDataSheet = (workbook, name, columns, sampleRows = []) => {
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
        if (LISTS[column.key]) {
            for (let row = 2; row <= 1001; row += 1) {
                sheet.getCell(row, i + 1).dataValidation = {
                    type: 'list',
                    allowBlank: true,
                    formulae: [LISTS[column.key]]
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

const addReadme = (workbook, entity, isAdmin, foodColumns, addonColumns, full) => {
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

/** Build the downloadable template workbook (columns come from constants.js = parser truth). */
export async function buildTemplateBuffer(entity, { isAdmin = false, sample = null, full = false } = {}) {
    const workbook = new ExcelJS.Workbook();
    const foodColumns = full ? FOOD_COLUMNS : basicColumns(FOOD_COLUMNS);
    const addonColumns = full ? ADDON_COLUMNS : basicColumns(ADDON_COLUMNS);
    if (entity !== BULK_ENTITY.ADDON) addDataSheet(workbook, SHEET_FOODS, foodColumns, sample?.foods || []);
    if (entity !== BULK_ENTITY.FOOD) addDataSheet(workbook, SHEET_ADDONS, addonColumns, sample?.addons || []);
    addReadme(workbook, entity, isAdmin, foodColumns, addonColumns, full);
    return workbook.xlsx.writeBuffer();
}
