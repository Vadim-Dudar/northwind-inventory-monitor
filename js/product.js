/**
 * Domain model representing a single inventory product from Northwind OData V4.
 * Exposed globally (no ES modules) so the app works over both HTTP and file://.
 */
class Product {
  /**
   * @param {Object} rawProduct - Raw product entity from Northwind OData API.
   * @param {string} [categoryName='—'] - Resolved category name.
   * @param {string} [supplierName='—'] - Resolved supplier company name.
   * @param {string} [supplierCountry=''] - Resolved supplier country.
   */
  constructor(rawProduct, categoryName = '—', supplierName = '—', supplierCountry = '') {
    const raw = rawProduct || {};

    this.id = raw.ProductID;
    this.name = raw.ProductName ?? '';
    this.categoryId = raw.CategoryID;
    this.categoryName = categoryName;
    this.supplierId = raw.SupplierID;
    this.supplierName = supplierName;
    this.supplierCountry = supplierCountry;

    this.unitPrice = Number(raw.UnitPrice) || 0;
    this.unitsInStock = Number(raw.UnitsInStock) || 0;
    this.unitsOnOrder = Number(raw.UnitsOnOrder) || 0;
    this.reorderLevel = Number(raw.ReorderLevel) || 0;
    this.discontinued = Boolean(raw.Discontinued);
  }

  /**
   * Returns true when an active product is at or below its reorder threshold.
   * Discontinued products are never flagged for reorder.
   * @returns {boolean}
   */
  needsReorder() {
    return !this.discontinued && this.unitsInStock <= this.reorderLevel;
  }

  /**
   * Total monetary value of units currently in stock.
   * @returns {number}
   */
  get stockValue() {
    return this.unitPrice * this.unitsInStock;
  }

  /**
   * Normalized status key for UI badges and row styling.
   * @returns {'reorder' | 'discontinued' | 'ok'}
   */
  get statusKey() {
    if (this.needsReorder()) {
      return 'reorder';
    }
    if (this.discontinued) {
      return 'discontinued';
    }
    return 'ok';
  }
}
