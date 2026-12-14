/**
 * Data access layer for Northwind OData V4 service.
 * Exposed globally (no ES modules) so the app works over both HTTP and file://.
 */

const ODATA_BASE_URL = 'https://services.odata.org/V4/Northwind/Northwind.svc/';
const REQUEST_TIMEOUT_MS = 10000;

/**
 * Creates an Error carrying a localization key for UI display.
 *
 * @param {string} errorKey
 * @param {string} technicalMessage
 * @returns {Error}
 */
function createApiError(errorKey, technicalMessage) {
  const error = new Error(technicalMessage);
  error.errorKey = errorKey;
  return error;
}

/**
 * Classifies a fetch or body-read failure into a localized API error.
 *
 * @param {unknown} error
 * @param {AbortSignal | undefined} signal
 * @param {string} url
 * @param {'errorNetwork' | 'errorInvalidData'} fallbackKey
 * @returns {Error}
 */
function classifyApiError(error, signal, url, fallbackKey) {
  const isTimeout =
    (error && (error.name === 'TimeoutError' || error.name === 'AbortError')) ||
    Boolean(signal && signal.aborted);

  if (isTimeout) {
    return createApiError('errorTimeout', `OData request timed out after ${REQUEST_TIMEOUT_MS}ms for ${url}`);
  }

  const detail = error && error.message ? error.message : String(error);
  const prefix = fallbackKey === 'errorInvalidData' ? 'Invalid JSON in OData response' : 'Network error while requesting';
  return createApiError(fallbackKey, `${prefix} ${url}: ${detail}`);
}

/**
 * Fetches all pages of an OData V4 collection by following `@odata.nextLink`.
 *
 * @param {string} relativeUrl - Endpoint path and query relative to ODATA_BASE_URL.
 * @param {AbortSignal} [signal] - Optional shared abort/timeout signal.
 * @returns {Promise<Array<Object>>} All collected entity records across pages.
 */
async function fetchAllPages(relativeUrl, signal) {
  const results = [];
  let nextUrl = new URL(relativeUrl, ODATA_BASE_URL).toString();

  while (nextUrl) {
    let response;
    try {
      response = await fetch(nextUrl, {
        headers: { Accept: 'application/json' },
        signal,
      });
    } catch (error) {
      throw classifyApiError(error, signal, nextUrl, 'errorNetwork');
    }

    if (!response.ok) {
      throw createApiError(
        'errorHttp',
        `OData request failed (${response.status} ${response.statusText || 'Error'}) for ${nextUrl}`
      );
    }

    let data;
    try {
      data = await response.json();
    } catch (error) {
      throw classifyApiError(error, signal, nextUrl, 'errorInvalidData');
    }

    if (!data || !Array.isArray(data.value)) {
      throw createApiError(
        'errorInvalidData',
        `Unexpected OData response format (missing value array) for ${nextUrl}`
      );
    }

    results.push(...data.value);

    const nextLink = data['@odata.nextLink'];
    nextUrl = nextLink ? new URL(nextLink, ODATA_BASE_URL).toString() : null;
  }

  return results;
}

/**
 * Loads Products, Categories, and Suppliers in parallel using $select
 * (explicit field projection, avoiding redundant category/supplier strings per row,
 * and handling pagination cleanly per entity set), joins them via Map,
 * and returns Product instances along with sorted unique category names.
 *
 * @returns {Promise<{ products: Product[], categories: string[] }>}
 */
async function loadInventory() {
  const signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);

  const [rawProducts, rawCategories, rawSuppliers] = await Promise.all([
    fetchAllPages(
      'Products?$select=ProductID,ProductName,SupplierID,CategoryID,UnitPrice,UnitsInStock,ReorderLevel,Discontinued',
      signal
    ),
    fetchAllPages('Categories?$select=CategoryID,CategoryName', signal),
    fetchAllPages('Suppliers?$select=SupplierID,CompanyName,Country', signal),
  ]);

  const categoryMap = new Map(
    rawCategories.map((category) => [category.CategoryID, category.CategoryName])
  );

  const supplierMap = new Map(
    rawSuppliers.map((supplier) => [supplier.SupplierID, supplier])
  );

  const products = rawProducts.map((raw) => {
    const categoryName = categoryMap.get(raw.CategoryID);
    const supplier = supplierMap.get(raw.SupplierID);

    return new Product(
      raw,
      categoryName,
      supplier ? supplier.CompanyName : undefined,
      supplier ? supplier.Country : undefined
    );
  });

  const categories = Array.from(
    new Set(
      products
        .map((product) => product.categoryName)
        .filter((name) => name && name !== '—')
    )
  ).sort((a, b) => a.localeCompare(b));

  return { products, categories };
}
