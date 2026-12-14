/**
 * Main UI controller for Inventory Monitor.
 * Relies on globals from product.js, api.js (loadInventory), and i18n.js.
 */
(function () {
  'use strict';

  const STATUS_ORDER = ['reorder', 'unknown', 'ok', 'discontinued'];
  const STATUS_PRIORITY = {
    reorder: 0,
    unknown: 1,
    ok: 2,
    discontinued: 3,
  };

  function createDefaultStatusSet() {
    return new Set(STATUS_ORDER);
  }

  const state = {
    lang: getInitialLanguage(),
    products: [],
    categories: [],
    search: '',
    category: '',
    sort: 'default',
    activeStatuses: createDefaultStatusSet(),
    isLoading: true,
    errorKey: '',
  };

  // DOM references
  const dom = {
    langButtons: document.querySelectorAll('.lang-btn'),
    summaryVisible: document.getElementById('summary-visible-count'),
    summaryReorder: document.getElementById('summary-reorder-count'),
    summaryStockValue: document.getElementById('summary-stock-value'),
    searchInput: document.getElementById('search-input'),
    categorySelect: document.getElementById('category-select'),
    sortSelect: document.getElementById('sort-select'),
    statusDropdown: document.getElementById('status-dropdown'),
    statusDropdownBtn: document.getElementById('status-dropdown-btn'),
    statusDropdownText: document.getElementById('status-dropdown-text'),
    statusDropdownMenu: document.getElementById('status-dropdown-menu'),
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

  const SORT_COMPARATORS = {
    'price-asc': (a, b) => (a.unitPrice ?? 0) - (b.unitPrice ?? 0),
    'price-desc': (a, b) => (b.unitPrice ?? 0) - (a.unitPrice ?? 0),
    'stock-asc': (a, b) => (a.unitsInStock ?? 0) - (b.unitsInStock ?? 0),
    'stock-desc': (a, b) => (b.unitsInStock ?? 0) - (a.unitsInStock ?? 0),
    status: (a, b) => (STATUS_PRIORITY[a.statusKey] ?? 99) - (STATUS_PRIORITY[b.statusKey] ?? 99),
  };

  /**
   * Returns filtered and sorted products based on current state.
   * @returns {Product[]}
   */
  function getVisibleProducts() {
    const query = state.search.trim().toLowerCase();

    const filtered = state.products.filter((product) => {
      const matchesName = !query || product.name.toLowerCase().includes(query);
      const matchesCategory = !state.category || product.categoryName === state.category;
      const matchesStatus = state.activeStatuses.has(product.statusKey);
      return matchesName && matchesCategory && matchesStatus;
    });

    const comparator = SORT_COMPARATORS[state.sort];
    return comparator ? filtered.slice().sort(comparator) : filtered;
  }

  /**
   * Updates the 3 KPI summary cards for the currently visible products,
   * or displays placeholder dashes when data is loading or unavailable.
   * @param {Product[] | null} visibleProducts
   */
  function renderSummary(visibleProducts) {
    if (!visibleProducts) {
      dom.summaryVisible.textContent = '—';
      dom.summaryReorder.textContent = '—';
      dom.summaryStockValue.textContent = '—';
      return;
    }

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
    dom.summaryStockValue.textContent = currencyFormatter.format(totalStockValue);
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
   * @param {'reorder' | 'discontinued' | 'unknown' | 'ok'} statusKey
   * @returns {{ i18nKey: string, badgeClass: string }}
   */
  function getStatusMeta(statusKey) {
    switch (statusKey) {
      case 'reorder':
        return { i18nKey: 'statusReorder', badgeClass: 'status-badge--reorder' };
      case 'discontinued':
        return { i18nKey: 'statusDiscontinued', badgeClass: 'status-badge--discontinued' };
      case 'unknown':
        return { i18nKey: 'statusUnknown', badgeClass: 'status-badge--unknown' };
      default:
        return { i18nKey: 'statusOk', badgeClass: 'status-badge--ok' };
    }
  }

  /**
   * Returns status keys that should appear in the status filter dropdown.
   * The 'unknown' status is included only when present in loaded products.
   * @returns {string[]}
   */
  function getAvailableStatusKeys() {
    const hasUnknown = state.products.some((product) => product.statusKey === 'unknown');
    return STATUS_ORDER.filter((key) => key !== 'unknown' || hasUnknown);
  }

  /**
   * Opens or closes the status multi-select dropdown menu.
   * @param {boolean} isOpen
   */
  function setStatusDropdownOpen(isOpen) {
    dom.statusDropdownMenu.hidden = !isOpen;
    dom.statusDropdownBtn.setAttribute('aria-expanded', String(isOpen));
  }

  /**
   * Updates the summary text inside the status dropdown trigger button.
   */
  function updateStatusDropdownText() {
    const availableKeys = getAvailableStatusKeys();
    const selectedKeys = availableKeys.filter((key) => state.activeStatuses.has(key));

    if (selectedKeys.length === availableKeys.length) {
      dom.statusDropdownText.textContent = t(state.lang, 'statusAll');
    } else if (selectedKeys.length === 0) {
      dom.statusDropdownText.textContent = t(state.lang, 'statusNone');
    } else if (selectedKeys.length === 1) {
      dom.statusDropdownText.textContent = t(state.lang, getStatusMeta(selectedKeys[0]).i18nKey);
    } else {
      dom.statusDropdownText.textContent = t(state.lang, 'statusSelectedCount')
        .replace('{count}', String(selectedKeys.length))
        .replace('{total}', String(availableKeys.length));
    }
  }

  /**
   * Renders checkbox options inside the status filter dropdown menu.
   */
  function renderStatusFilters() {
    const keysToShow = getAvailableStatusKeys();
    const fragment = document.createDocumentFragment();

    for (const key of keysToShow) {
      const meta = getStatusMeta(key);
      const label = document.createElement('label');
      label.className = 'status-dropdown-option';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'status-dropdown-checkbox';
      checkbox.value = key;
      checkbox.checked = state.activeStatuses.has(key);

      const badge = document.createElement('span');
      badge.className = `status-badge ${meta.badgeClass}`;
      badge.textContent = t(state.lang, meta.i18nKey);

      label.appendChild(checkbox);
      label.appendChild(badge);
      fragment.appendChild(label);
    }

    dom.statusDropdownMenu.replaceChildren(fragment);
    updateStatusDropdownText();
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
      const priceText = product.unitPrice === null ? '—' : currencyFormatter.format(product.unitPrice);
      tr.appendChild(createCell('colPrice', priceText, 'num-col'));

      // In Stock cell
      const stockText = product.unitsInStock === null ? '—' : numberFormatter.format(product.unitsInStock);
      tr.appendChild(createCell('colInStock', stockText, 'num-col'));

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
    dom.errorState.hidden = state.isLoading || !state.errorKey;

    if (state.errorKey) {
      dom.errorDetail.textContent = t(state.lang, state.errorKey);
    }

    if (state.isLoading || state.errorKey) {
      dom.emptyState.hidden = true;
      dom.tableSection.hidden = true;
      renderSummary(null);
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
    renderStatusFilters();
    render();
  }

  /**
   * Loads inventory data from Northwind OData API via loadInventory().
   */
  async function fetchInventory() {
    state.isLoading = true;
    state.errorKey = '';
    render();

    try {
      const { products, categories } = await loadInventory();
      state.products = products;
      state.categories = categories;
      renderCategoryOptions();
      renderStatusFilters();
    } catch (error) {
      console.error('Failed to load inventory:', error);
      state.errorKey = error && error.errorKey ? error.errorKey : 'errorFallback';
    } finally {
      state.isLoading = false;
      render();
    }
  }

  /**
   * Resets search, category, status, and sort filters to defaults.
   */
  function resetFilters() {
    state.search = '';
    state.category = '';
    state.sort = 'default';
    state.activeStatuses = createDefaultStatusSet();

    dom.searchInput.value = '';
    dom.categorySelect.value = '';
    dom.sortSelect.value = 'default';

    setStatusDropdownOpen(false);
    renderStatusFilters();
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
      state.search = event.target.value;
      render();
    });

    dom.categorySelect.addEventListener('change', (event) => {
      state.category = event.target.value;
      render();
    });

    dom.sortSelect.addEventListener('change', (event) => {
      state.sort = event.target.value;
      render();
    });

    dom.statusDropdownBtn.addEventListener('click', () => {
      const isOpen = dom.statusDropdownBtn.getAttribute('aria-expanded') === 'true';
      setStatusDropdownOpen(!isOpen);
    });

    dom.statusDropdownMenu.addEventListener('change', (event) => {
      const checkbox = event.target.closest('.status-dropdown-checkbox');
      if (!checkbox) {
        return;
      }
      const statusKey = checkbox.value;
      if (checkbox.checked) {
        state.activeStatuses.add(statusKey);
      } else {
        state.activeStatuses.delete(statusKey);
      }

      updateStatusDropdownText();
      render();
    });

    document.addEventListener('click', (event) => {
      if (!dom.statusDropdown.contains(event.target)) {
        setStatusDropdownOpen(false);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !dom.statusDropdownMenu.hidden) {
        setStatusDropdownOpen(false);
        dom.statusDropdownBtn.focus();
      }
    });

    dom.resetBtn.addEventListener('click', resetFilters);
    dom.retryBtn.addEventListener('click', fetchInventory);

    setLanguage(state.lang);
    fetchInventory();
  }

  init();
})();
