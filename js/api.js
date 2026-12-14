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
 * Fetches all pages of an OData V4 collection by following `@odata.nextLink`.
 *
 * @param {string} relativeUrl - Endpoint path and query relative to ODATA_BASE_URL.
 * @param {AbortSignal} [externalSignal] - Optional shared abort signal across collections.
 * @returns {Promise<Array<Object>>} All collected entity records across pages.
 */
async function fetchAllPages(relativeUrl, externalSignal) {
  const results = [];
  let nextUrl = new URL(relativeUrl, ODATA_BASE_URL).toString();

  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timeoutId = externalSignal
    ? null
    : setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    while (nextUrl) {
      let response;
      try {
        response = await fetch(nextUrl, {
          headers: {
            Accept: 'application/json',
          },
          signal: controller.signal,
        });
      } catch (error) {
        if ((error && error.name === 'AbortError') || controller.signal.aborted) {
          throw createApiError(
            'errorTimeout',
            `OData request timed out after ${REQUEST_TIMEOUT_MS}ms for ${nextUrl}`
          );
        }
        throw createApiError(
          'errorNetwork',
          `Network error while requesting ${nextUrl}: ${error && error.message ? error.message : String(error)}`
        );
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
        if ((error && error.name === 'AbortError') || controller.signal.aborted) {
          throw createApiError(
            'errorTimeout',
            `OData response body timed out after ${REQUEST_TIMEOUT_MS}ms for ${nextUrl}`
          );
        }
        throw createApiError(
          'errorInvalidData',
          `Invalid JSON in OData response for ${nextUrl}`
        );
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
  } finally {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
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
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let rawProducts;
  let rawCategories;
  let rawSuppliers;

  try {
    [rawProducts, rawCategories, rawSuppliers] = await Promise.all([
      fetchAllPages(
        'Products?$select=ProductID,ProductName,SupplierID,CategoryID,UnitPrice,UnitsInStock,UnitsOnOrder,ReorderLevel,Discontinued',
        controller.signal
      ),
      fetchAllPages('Categories?$select=CategoryID,CategoryName', controller.signal),
      fetchAllPages('Suppliers?$select=SupplierID,CompanyName,Country', controller.signal),
    ]);
  } catch (error) {
    controller.abort();
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }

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
