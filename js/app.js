/**
 * Main UI controller for Inventory Monitor.
 * Relies on globals from product.js, api.js (loadInventory), and i18n.js.
 */
(function () {
  'use strict';

  const state = {
    lang: getInitialLanguage(),
    products: [],
    categories: [],
    search: '',
    category: '',
    sort: 'default',
    isLoading: true,
    errorMessage: '',
  };

  const SEARCH_DEBOUNCE_MS = 250;
  let searchDebounceId = null;

  // DOM references
  const dom = {
    langButtons: document.querySelectorAll('.lang-btn'),
    summaryVisible: document.getElementById('summary-visible-count'),
    summaryReorder: document.getElementById('summary-reorder-count'),
    summaryStockValue: document.getElementById('summary-stock-value'),
    searchInput: document.getElementById('search-input'),
    categorySelect: document.getElementById('category-select'),
    sortSelect: document.getElementById('sort-select'),
    resetBtn: document.getElementById('reset-btn'),
    loadingState: document.getElementById('loading-state'),
    errorState: document.getElementById('error-state'),
    errorDetail: document.getElementById('error-detail'),
    retryBtn: document.getElementById('retry-btn'),
    emptyState: document.getElementById('empty-state'),
    tableSection: document.getElementById('table-section'),
    tbody: document.getElementById('inventory-tbody'),
  };

  const currencyFormatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const numberFormatter = new Intl.NumberFormat('en-US');

  /**
   * Formats a monetary amount to $X,XXX.XX.
   * @param {number} value
   * @returns {string}
   */
  function formatCurrency(value) {
    return currencyFormatter.format(Number(value) || 0);
  }

  /**
   * Returns filtered and sorted products based on current state.
   * @returns {Product[]}
   */
  function getVisibleProducts() {
    const query = state.search.trim().toLowerCase();

    const filtered = state.products.filter((product) => {
      const matchesName = !query || product.name.toLowerCase().includes(query);
      const matchesCategory = !state.category || product.categoryName === state.category;
      return matchesName && matchesCategory;
    });

    if (state.sort === 'default') {
      return filtered;
    }

    const sorted = filtered.slice();
    sorted.sort((a, b) => {
      switch (state.sort) {
        case 'price-asc':
          return a.unitPrice - b.unitPrice;
        case 'price-desc':
          return b.unitPrice - a.unitPrice;
        case 'stock-asc':
          return a.unitsInStock - b.unitsInStock;
        case 'stock-desc':
          return b.unitsInStock - a.unitsInStock;
        default:
          return 0;
      }
    });

    return sorted;
  }

  /**
   * Updates the 3 KPI summary cards for the currently visible products.
   * @param {Product[]} visibleProducts
   */
  function renderSummary(visibleProducts) {
    const visibleCount = visibleProducts.length;
    let reorderCount = 0;
    let totalStockValue = 0;

    for (const product of visibleProducts) {
      if (product.needsReorder()) {
        reorderCount += 1;
      }
      totalStockValue += product.stockValue;
    }

    dom.summaryVisible.textContent = numberFormatter.format(visibleCount);
    dom.summaryReorder.textContent = numberFormatter.format(reorderCount);
    dom.summaryStockValue.textContent = formatCurrency(totalStockValue);
  }

  /**
   * Populates the category filter <select> while preserving the current selection.
   */
  function renderCategoryOptions() {
    const currentSelection = state.category;
    dom.categorySelect.replaceChildren();

    const allOption = document.createElement('option');
    allOption.value = '';
    allOption.textContent = t(state.lang, 'categoryAll');
    dom.categorySelect.appendChild(allOption);

    for (const categoryName of state.categories) {
      const option = document.createElement('option');
      option.value = categoryName;
      option.textContent = categoryName;
      dom.categorySelect.appendChild(option);
    }

    dom.categorySelect.value = currentSelection;
  }

  /**
   * Creates a table cell with data-label for mobile card view and safe textContent.
   * @param {string} labelKey
   * @param {string} text
   * @param {string} [className]
   * @returns {HTMLTableCellElement}
   */
  function createCell(labelKey, text, className) {
    const td = document.createElement('td');
    td.setAttribute('data-label', t(state.lang, labelKey));
    if (className) {
      td.className = className;
    }
    td.textContent = text;
    return td;
  }

  /**
   * Maps Product.statusKey to i18n key and badge CSS modifier.
   * @param {'reorder' | 'discontinued' | 'ok'} statusKey
   * @returns {{ i18nKey: string, badgeClass: string }}
   */
  function getStatusMeta(statusKey) {
    switch (statusKey) {
      case 'reorder':
        return { i18nKey: 'statusReorder', badgeClass: 'status-badge--reorder' };
      case 'discontinued':
        return { i18nKey: 'statusDiscontinued', badgeClass: 'status-badge--discontinued' };
      default:
        return { i18nKey: 'statusOk', badgeClass: 'status-badge--ok' };
    }
  }

  /**
   * Renders the inventory table rows safely via DOM APIs (textContent only).
   * @param {Product[]} visibleProducts
   */
  function renderTable(visibleProducts) {
    const fragment = document.createDocumentFragment();

    for (const product of visibleProducts) {
      const tr = document.createElement('tr');
      if (product.needsReorder()) {
        tr.classList.add('row-reorder');
      } else if (product.discontinued) {
        tr.classList.add('row-discontinued');
      }

      // Name cell
      const nameTd = createCell('colName', product.name, 'product-name');
      tr.appendChild(nameTd);

      // Category cell
      tr.appendChild(createCell('colCategory', product.categoryName));

      // Supplier cell (with optional country)
      const supplierTd = document.createElement('td');
      supplierTd.setAttribute('data-label', t(state.lang, 'colSupplier'));
      const supplierWrap = document.createElement('span');
      supplierWrap.textContent = product.supplierName;
      supplierTd.appendChild(supplierWrap);
      if (product.supplierCountry) {
        const countrySpan = document.createElement('span');
        countrySpan.className = 'supplier-country';
        countrySpan.textContent = ` (${product.supplierCountry})`;
        supplierTd.appendChild(countrySpan);
      }
      tr.appendChild(supplierTd);

      // Price cell
      tr.appendChild(createCell('colPrice', formatCurrency(product.unitPrice), 'num-col'));

      // In Stock cell
      tr.appendChild(createCell('colInStock', numberFormatter.format(product.unitsInStock), 'num-col'));

      // Status cell
      const statusTd = document.createElement('td');
      statusTd.setAttribute('data-label', t(state.lang, 'colStatus'));
      const statusMeta = getStatusMeta(product.statusKey);
      const badge = document.createElement('span');
      badge.className = `status-badge ${statusMeta.badgeClass}`;
      badge.textContent = t(state.lang, statusMeta.i18nKey);
      statusTd.appendChild(badge);
      tr.appendChild(statusTd);

      fragment.appendChild(tr);
    }

    dom.tbody.replaceChildren(fragment);
  }

  /**
   * Synchronizes visibility of loading, error, empty, and table sections,
   * and updates summary cards and table rows.
   */
  function render() {
    dom.loadingState.hidden = !state.isLoading;
    dom.errorState.hidden = state.isLoading || !state.errorMessage;

    if (state.errorMessage) {
      dom.errorDetail.textContent = state.errorMessage;
    }

    if (state.isLoading || state.errorMessage) {
      dom.emptyState.hidden = true;
      dom.tableSection.hidden = true;
      renderSummary([]);
      return;
    }

    const visibleProducts = getVisibleProducts();
    renderSummary(visibleProducts);

    if (visibleProducts.length === 0) {
      dom.emptyState.hidden = false;
      dom.tableSection.hidden = true;
      dom.tbody.replaceChildren();
    } else {
      dom.emptyState.hidden = true;
      dom.tableSection.hidden = false;
      renderTable(visibleProducts);
    }
  }

  /**
   * Switches the active language and re-renders all translated UI elements.
   * @param {'en' | 'ua'} lang
   */
  function setLanguage(lang) {
    state.lang = lang === 'ua' ? 'ua' : 'en';
    saveLanguage(state.lang);

    dom.langButtons.forEach((btn) => {
      const isActive = btn.getAttribute('data-lang') === state.lang;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });

    applyStaticTranslations(state.lang);
    renderCategoryOptions();
    render();
  }

  /**
   * Loads inventory data from Northwind OData API via loadInventory().
   */
  async function fetchInventory() {
    state.isLoading = true;
    state.errorMessage = '';
    render();

    try {
      const { products, categories } = await loadInventory();
      state.products = products;
      state.categories = categories;
      renderCategoryOptions();
    } catch (error) {
      state.errorMessage = error && error.message
        ? error.message
        : t(state.lang, 'errorFallback');
    } finally {
      state.isLoading = false;
      render();
    }
  }

  /**
   * Resets search, category, and sort filters to defaults.
   */
  function resetFilters() {
    state.search = '';
    if (searchDebounceId !== null) {
      clearTimeout(searchDebounceId);
      searchDebounceId = null;
    }
    state.category = '';
    state.sort = 'default';

    dom.searchInput.value = '';
    dom.categorySelect.value = '';
    dom.sortSelect.value = 'default';

    render();
  }

  /**
   * Binds DOM event listeners and initializes the application.
   */
  function init() {
    dom.langButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const lang = btn.getAttribute('data-lang');
        if (lang && lang !== state.lang) {
          setLanguage(lang);
        }
      });
    });

    dom.searchInput.addEventListener('input', (event) => {
      const value = event.target.value;
      if (searchDebounceId !== null) {
        clearTimeout(searchDebounceId);
      }
      searchDebounceId = setTimeout(() => {
        searchDebounceId = null;
        state.search = value;
        render();
      }, SEARCH_DEBOUNCE_MS);
    });

    dom.categorySelect.addEventListener('change', (event) => {
      state.category = event.target.value;
      render();
    });

    dom.sortSelect.addEventListener('change', (event) => {
      state.sort = event.target.value;
      render();
    });

    dom.resetBtn.addEventListener('click', resetFilters);
    dom.retryBtn.addEventListener('click', fetchInventory);

    setLanguage(state.lang);
    fetchInventory();
  }

  init();
})();
