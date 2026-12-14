/**
 * Domain model representing a single inventory product from Northwind OData V4.
 * Exposed globally (no ES modules) so the app works over both HTTP and file://.
 */
/**
 * Converts a raw numeric field to a finite number, preserving null/undefined as null.
 * @param {*} value
 * @returns {number | null}
 */
function toNullableNumber(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

class Product {
  /**
   * @param {Object} rawProduct - Raw product entity from Northwind OData API.
   * @param {string} [categoryName='—'] - Resolved category name.
   * @param {string} [supplierName='—'] - Resolved supplier company name.
   * @param {string} [supplierCountry=''] - Resolved supplier country.
   */
  constructor(rawProduct = {}, categoryName = '—', supplierName = '—', supplierCountry = '') {
    this.id = rawProduct.ProductID;
    this.name = rawProduct.ProductName ?? '';
    this.categoryName = categoryName;
    this.supplierName = supplierName;
    this.supplierCountry = supplierCountry;

    this.unitPrice = toNullableNumber(rawProduct.UnitPrice);
    this.unitsInStock = toNullableNumber(rawProduct.UnitsInStock);
    this.reorderLevel = toNullableNumber(rawProduct.ReorderLevel);
    this.discontinued = Boolean(rawProduct.Discontinued);
  }

  /**
   * Returns true when an active product is at or below its reorder threshold.
   * Discontinued products or products with unknown stock/reorder level return false.
   * @returns {boolean}
   */
  needsReorder() {
    if (this.discontinued || this.unitsInStock === null || this.reorderLevel === null) {
      return false;
    }
    return this.unitsInStock <= this.reorderLevel;
  }

  /**
   * Total monetary value of units currently in stock.
   * @returns {number}
   */
  get stockValue() {
    if (this.unitPrice === null || this.unitsInStock === null) {
      return 0;
    }
    return this.unitPrice * this.unitsInStock;
  }

  /**
   * Normalized status key for UI badges, filtering, and row styling.
   * @returns {'reorder' | 'discontinued' | 'unknown' | 'ok'}
   */
  get statusKey() {
    if (this.needsReorder()) {
      return 'reorder';
    }
    if (this.discontinued) {
      return 'discontinued';
    }
    if (this.unitsInStock === null) {
      return 'unknown';
    }
    return 'ok';
  }
}
