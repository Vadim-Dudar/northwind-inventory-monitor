/**
 * Internationalization dictionary and helper for Inventory Monitor.
 * Default language is English ('en'). Supports 'en' and 'ua'.
 */
const I18N_STORAGE_KEY = 'inventory_monitor_lang';

const TRANSLATIONS = {
  en: {
    pageTitle: 'Inventory Monitor',
    coverBadge: 'INVENTORY SYSTEM',
    appTitle: 'Inventory Monitor',
    appSubtitle: 'Northwind Stock & Reorder Overview',
    sectionOverview: 'Stock Overview',
    sectionControls: 'Filters & Sorting',
    sectionInventory: 'Product Catalog',
    langSwitcherLabel: 'Language switcher',
    summaryAriaLabel: 'Inventory summary',
    controlsAriaLabel: 'Filters and sorting',
    summaryVisible: 'Visible Products',
    summaryReorder: 'Needs Reorder',
    summaryStockValue: 'Total Stock Value',
    searchLabel: 'Search product',
    searchPlaceholder: 'Search by product name...',
    categoryLabel: 'Category',
    categoryAll: 'All categories',
    sortLabel: 'Sort by',
    sortDefault: 'Default',
    sortPriceAsc: 'Price: Low to High',
    sortPriceDesc: 'Price: High to Low',
    sortStockAsc: 'Stock: Low to High',
    sortStockDesc: 'Stock: High to Low',
    resetFilters: 'Reset filters',
    loadingMessage: 'Loading inventory data...',
    errorTitle: 'Failed to load inventory',
    errorTimeout: 'Request timed out. Please check your connection and try again.',
    errorNetwork: 'Network error while loading data. Please check your internet connection.',
    errorHttp: 'The server returned an unexpected error. Please try again later.',
    errorInvalidData: 'Received invalid data from the server.',
    errorFallback: 'An unexpected error occurred while fetching data.',
    retryButton: 'Retry',
    emptyMessage: 'No products match the current filters.',
    colName: 'Name',
    colCategory: 'Category',
    colSupplier: 'Supplier',
    colPrice: 'Price',
    colInStock: 'In Stock',
    colStatus: 'Status',
    statusReorder: 'Needs reorder',
    statusDiscontinued: 'Discontinued',
    statusOk: 'In stock',
  },
  ua: {
    pageTitle: 'Монітор складських залишків',
    coverBadge: 'СИСТЕМА ОБЛІКУ',
    appTitle: 'Монітор складських залишків',
    appSubtitle: 'Огляд запасів та дозамовлень Northwind',
    sectionOverview: 'Огляд залишків',
    sectionControls: 'Фільтри та сортування',
    sectionInventory: 'Каталог товарів',
    langSwitcherLabel: 'Перемикач мови',
    summaryAriaLabel: 'Зведення по складу',
    controlsAriaLabel: 'Фільтри та сортування',
    summaryVisible: 'Видимі товари',
    summaryReorder: 'Потребують дозамовлення',
    summaryStockValue: 'Вартість залишків',
    searchLabel: 'Пошук товару',
    searchPlaceholder: 'Пошук за назвою товару...',
    categoryLabel: 'Категорія',
    categoryAll: 'Усі категорії',
    sortLabel: 'Сортування',
    sortDefault: 'За замовчуванням',
    sortPriceAsc: 'Ціна: від нижчої до вищої',
    sortPriceDesc: 'Ціна: від вищої до нижчої',
    sortStockAsc: 'Залишок: за зростанням',
    sortStockDesc: 'Залишок: за спаданням',
    resetFilters: 'Скинути фільтри',
    loadingMessage: 'Завантаження даних складу...',
    errorTitle: 'Не вдалося завантажити дані',
    errorTimeout: 'Час очікування запиту вичерпано. Перевірте з’єднання та спробуйте ще раз.',
    errorNetwork: 'Помилка мережі під час завантаження даних. Перевірте підключення до інтернету.',
    errorHttp: 'Сервер повернув неочікувану помилку. Спробуйте пізніше.',
    errorInvalidData: 'Отримано некоректні дані від сервера.',
    errorFallback: 'Сталася неочікувана помилка під час отримання даних.',
    retryButton: 'Повторити',
    emptyMessage: 'Немає товарів, що відповідають поточним фільтрам.',
    colName: 'Назва',
    colCategory: 'Категорія',
    colSupplier: 'Постачальник',
    colPrice: 'Ціна',
    colInStock: 'На складі',
    colStatus: 'Статус',
    statusReorder: 'Потребує дозамовлення',
    statusDiscontinued: 'Знято з продажу',
    statusOk: 'У нормі',
  },
};

/**
 * Returns the initial language ('en' by default unless 'ua' is saved).
 * @returns {'en' | 'ua'}
 */
function getInitialLanguage() {
  try {
    const saved = localStorage.getItem(I18N_STORAGE_KEY);
    if (saved === 'en' || saved === 'ua') {
      return saved;
    }
  } catch (_) {
    // Ignore storage access errors (e.g., restricted file:// contexts)
  }
  return 'en';
}

/**
 * Persists the selected language in localStorage.
 * @param {'en' | 'ua'} lang
 */
function saveLanguage(lang) {
  try {
    localStorage.setItem(I18N_STORAGE_KEY, lang);
  } catch (_) {
    // Ignore storage access errors
  }
}

/**
 * Looks up a translation key for the given language.
 * @param {'en' | 'ua'} lang
 * @param {string} key
 * @returns {string}
 */
function t(lang, key) {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
  return dict[key] !== undefined ? dict[key] : TRANSLATIONS.en[key] || key;
}

/**
 * Applies static translations to DOM elements with data-i18n* attributes
 * and updates <html lang> and document.title.
 * @param {'en' | 'ua'} lang
 */
function applyStaticTranslations(lang) {
  document.documentElement.lang = lang === 'ua' ? 'uk' : 'en';
  document.title = t(lang, 'pageTitle');

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    el.textContent = t(lang, key);
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    const key = el.getAttribute('data-i18n-placeholder');
    el.setAttribute('placeholder', t(lang, key));
  });

  document.querySelectorAll('[data-i18n-aria-label]').forEach((el) => {
    const key = el.getAttribute('data-i18n-aria-label');
    el.setAttribute('aria-label', t(lang, key));
  });
}
