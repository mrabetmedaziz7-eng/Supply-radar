(function () {
  'use strict';

  /**
   * Replace these placeholders with your published Google Sheets CSV URLs
   * (File -> Share -> Publish to web -> select sheet tab -> CSV).
   */
  const CSV_URLS = {
    IR_PUBLIC:
      'https://docs.google.com/spreadsheets/d/e/2PACX-1vS1HFup2VJj8AynPIHFctWE2Ft3OJCgCawFbvvwasryjkcCiY1PMbsdTkmF8juCF5vqZxeKlfSeXKK3/pub?gid=157558908&single=true&output=csv',
    SUPPLY:
      'https://docs.google.com/spreadsheets/d/e/2PACX-1vS1HFup2VJj8AynPIHFctWE2Ft3OJCgCawFbvvwasryjkcCiY1PMbsdTkmF8juCF5vqZxeKlfSeXKK3/pub?gid=1757609689&single=true&output=csv',
  };

  const FRESHNESS_DAYS = 14;

  const state = {
    items: [],
    filters: {
      product: 'ALL',
      country: 'ALL',
      status: 'ALL',
      search: '',
    },
  };

  const els = {
    loadingState: document.getElementById('loadingState'),
    errorState: document.getElementById('errorState'),
    errorMessage: document.getElementById('errorMessage'),
    retryBtn: document.getElementById('retryBtn'),
    refreshBtn: document.getElementById('refreshBtn'),
    mainContent: document.getElementById('mainContent'),
    totalOpenSlots: document.getElementById('totalOpenSlots'),
    matchingCount: document.getElementById('matchingCount'),
    searchInput: document.getElementById('searchInput'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    productFilter: document.getElementById('productFilter'),
    countryFilter: document.getElementById('countryFilter'),
    statusFilter: document.getElementById('statusFilter'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),
    emptyState: document.getElementById('emptyState'),
    emptyResetBtn: document.getElementById('emptyResetBtn'),
    cardsGrid: document.getElementById('cardsGrid'),
  };

  function init() {
    bindEvents();
    loadData();
  }

  function bindEvents() {
    els.retryBtn.addEventListener('click', loadData);
    els.refreshBtn.addEventListener('click', loadData);

    els.searchInput.addEventListener('input', function (e) {
      state.filters.search = e.target.value;
      els.clearSearchBtn.hidden = !state.filters.search;
      renderResults();
    });

    els.clearSearchBtn.addEventListener('click', function () {
      state.filters.search = '';
      els.searchInput.value = '';
      els.clearSearchBtn.hidden = true;
      renderResults();
      els.searchInput.focus();
    });

    els.productFilter.addEventListener('change', function (e) {
      state.filters.product = e.target.value;
      renderResults();
    });

    els.countryFilter.addEventListener('change', function (e) {
      state.filters.country = e.target.value;
      renderResults();
    });

    els.statusFilter.addEventListener('change', function (e) {
      state.filters.status = e.target.value;
      renderResults();
    });

    els.resetFiltersBtn.addEventListener('click', resetFilters);
    els.emptyResetBtn.addEventListener('click', resetFilters);
  }

  async function loadData() {
    showSection('loading');

    try {
      const [irRows, supplyRows] = await Promise.all([
        fetchCsv(CSV_URLS.IR_PUBLIC, 'IR_Public'),
        fetchCsv(CSV_URLS.SUPPLY, 'Supply'),
      ]);

      const irMap = buildIrMap(irRows);
      const items = joinSupplyWithIr(supplyRows, irMap);

      state.items = items;

      populateSelect(els.productFilter, 'All Products', uniqueSorted(items.map((i) => i.product)));
      populateSelect(els.countryFilter, 'All Countries', uniqueSorted(items.map((i) => i.country)));
      populateSelect(els.statusFilter, 'All Statuses', uniqueSorted(items.map((i) => i.status)));

      // Preserve current filter selections if still valid
      els.productFilter.value = hasOption(els.productFilter, state.filters.product)
        ? state.filters.product
        : 'ALL';
      els.countryFilter.value = hasOption(els.countryFilter, state.filters.country)
        ? state.filters.country
        : 'ALL';
      els.statusFilter.value = hasOption(els.statusFilter, state.filters.status)
        ? state.filters.status
        : 'ALL';

      state.filters.product = els.productFilter.value;
      state.filters.country = els.countryFilter.value;
      state.filters.status = els.statusFilter.value;

      showSection('main');
      renderResults();
    } catch (err) {
      els.errorMessage.textContent = err && err.message ? err.message : 'Failed to load CSV data.';
      showSection('error');
    }
  }

  async function fetchCsv(url, label) {
    if (!url || url.indexOf('PASTE_') === 0 || url === '[link]') {
      throw new Error(label + ' CSV link is not configured yet. Update CSV_URLS in app.js.');
    }

    let response;
    try {
      response = await fetch(url, { cache: 'no-store' });
    } catch (networkErr) {
      throw new Error('Network error while fetching ' + label + ' CSV. Check your connection or CORS/publish settings.');
    }

    if (!response.ok) {
      throw new Error('Failed to fetch ' + label + ' CSV (HTTP ' + response.status + ').');
    }

    const text = await response.text();
    const rows = parseCsv(text);
    if (rows.length === 0) {
      throw new Error(label + ' CSV is empty or could not be parsed.');
    }

    return rows;
  }

  /**
   * Parses CSV text into a 2D array of strings.
   * Properly handles commas, escaped quotes (""), and newlines inside quoted fields.
   */
  function parseCsv(text) {
    const cleanText = String(text || '').replace(/^\uFEFF/, '');
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < cleanText.length; i++) {
      const ch = cleanText[i];

      if (inQuotes) {
        if (ch === '"') {
          if (cleanText[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r') {
        if (cleanText[i + 1] === '\n') {
          i++;
        }
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else if (ch === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }

    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    return rows.filter(function (r) {
      return r.some(function (cell) {
        return cell.trim() !== '';
      });
    });
  }

  function buildHeaderMap(headerRow) {
    const map = {};
    for (let i = 0; i < headerRow.length; i++) {
      const key = String(headerRow[i] || '').trim().toLowerCase();
      if (key && map[key] === undefined) {
        map[key] = i;
      }
    }
    return map;
  }

  /**
   * Builds a lookup map from IR_Public keyed by normalized IR name.
   * Intentionally ignores any Contact column.
   */
  function buildIrMap(rows) {
    if (rows.length < 2) {
      return {};
    }

    const headers = buildHeaderMap(rows[0]);
    const colIr = headers['ir name'];
    const colCountry = headers['country'];
    const colEntity = headers['entity'];
    const colOwner = headers['owner'];

    if (colIr === undefined) {
      throw new Error('IR_Public CSV is missing the required "IR name" header.');
    }

    const map = {};
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const irName = cleanString(row[colIr]);
      if (!irName) {
        continue;
      }

      map[irName.toLowerCase()] = {
        irName: irName,
        country: colCountry !== undefined ? cleanString(row[colCountry]) : '',
        entity: colEntity !== undefined ? cleanString(row[colEntity]) : '',
        owner: colOwner !== undefined ? cleanString(row[colOwner]) : '',
      };
    }

    return map;
  }

  function joinSupplyWithIr(rows, irMap) {
    if (rows.length < 2) {
      return [];
    }

    const headers = buildHeaderMap(rows[0]);
    const colIr = headers['ir name'];
    const colProduct = headers['product'];
    const colProject = headers['project or role'];
    const colSlots = headers['slots'];
    const colStartDate = headers['start date'];
    const colStatus = headers['status'];
    const colNotes = headers['notes'];
    const colLastUpdate = headers['last update'];

    if (colIr === undefined) {
      throw new Error('Supply CSV is missing the required "IR name" header.');
    }

    const now = new Date();
    const items = [];

    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const irName = cleanString(row[colIr]);
      const project = colProject !== undefined ? cleanString(row[colProject]) : '';

      if (!irName && !project) {
        continue;
      }

      const irInfo = irMap[irName.toLowerCase()] || {};
      const rawLastUpdate = colLastUpdate !== undefined ? cleanString(row[colLastUpdate]) : '';
      const parsedLastUpdate = parseDate(rawLastUpdate);
      const isFresh = computeFreshness(parsedLastUpdate, now);

      const slotsNum = Number(colSlots !== undefined ? row[colSlots] : 0);
      const slots = Number.isFinite(slotsNum) && slotsNum >= 0 ? slotsNum : 0;

      items.push({
        irName: irInfo.irName || irName || 'Unknown IR',
        country: irInfo.country || 'Unknown',
        entity: irInfo.entity || '',
        owner: irInfo.owner || 'Unassigned',
        product: colProduct !== undefined ? cleanString(row[colProduct]) : '',
        project: project || 'Untitled role',
        slots: slots,
        startDate: colStartDate !== undefined ? cleanString(row[colStartDate]) : '',
        status: colStatus !== undefined ? cleanString(row[colStatus]) : '',
        notes: colNotes !== undefined ? cleanString(row[colNotes]) : '',
        lastUpdate: parsedLastUpdate ? formatDateIso(parsedLastUpdate) : rawLastUpdate,
        isFresh: isFresh,
      });
    }

    return items;
  }

  function parseDate(value) {
    const str = cleanString(value);
    if (!str) {
      return null;
    }
    const parsed = new Date(str);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  function computeFreshness(date, referenceDate) {
    if (!date) {
      return false;
    }
    const diffMs = referenceDate.getTime() - date.getTime();
    const maxAgeMs = FRESHNESS_DAYS * 24 * 60 * 60 * 1000;
    return diffMs <= maxAgeMs && diffMs >= -24 * 60 * 60 * 1000;
  }

  function formatDateIso(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return year + '-' + month + '-' + day;
  }

  function showSection(sectionName) {
    els.loadingState.hidden = sectionName !== 'loading';
    els.errorState.hidden = sectionName !== 'error';
    els.mainContent.hidden = sectionName !== 'main';
  }

  function populateSelect(selectEl, defaultLabel, options) {
    selectEl.innerHTML = '';
    const defaultOpt = document.createElement('option');
    defaultOpt.value = 'ALL';
    defaultOpt.textContent = defaultLabel;
    selectEl.appendChild(defaultOpt);

    options.forEach(function (val) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = val;
      selectEl.appendChild(opt);
    });
  }

  function hasOption(selectEl, value) {
    return Array.from(selectEl.options).some(function (opt) {
      return opt.value === value;
    });
  }

  function resetFilters() {
    state.filters.product = 'ALL';
    state.filters.country = 'ALL';
    state.filters.status = 'ALL';
    state.filters.search = '';

    els.productFilter.value = 'ALL';
    els.countryFilter.value = 'ALL';
    els.statusFilter.value = 'ALL';
    els.searchInput.value = '';
    els.clearSearchBtn.hidden = true;

    renderResults();
  }

  function getFilteredItems() {
    const query = state.filters.search.trim().toLowerCase();

    return state.items.filter(function (item) {
      if (state.filters.product !== 'ALL' && item.product !== state.filters.product) {
        return false;
      }
      if (state.filters.country !== 'ALL' && item.country !== state.filters.country) {
        return false;
      }
      if (state.filters.status !== 'ALL' && item.status !== state.filters.status) {
        return false;
      }
      if (query && item.project.toLowerCase().indexOf(query) === -1) {
        return false;
      }
      return true;
    });
  }

  function renderResults() {
    const filtered = getFilteredItems();

    const hasActiveFilter =
      state.filters.product !== 'ALL' ||
      state.filters.country !== 'ALL' ||
      state.filters.status !== 'ALL' ||
      state.filters.search.trim() !== '';
    els.resetFiltersBtn.hidden = !hasActiveFilter;

    const openSlots = filtered.reduce(function (sum, item) {
      const isOpen = String(item.status || '').trim().toLowerCase() === 'open';
      return isOpen ? sum + (Number(item.slots) || 0) : sum;
    }, 0);

    els.totalOpenSlots.textContent = String(openSlots);
    els.matchingCount.textContent = String(filtered.length);

    if (filtered.length === 0) {
      els.cardsGrid.innerHTML = '';
      els.emptyState.hidden = false;
      return;
    }

    els.emptyState.hidden = true;
    els.cardsGrid.innerHTML = filtered.map(renderCardHtml).join('');
  }

  function renderCardHtml(item) {
    const isOpen = String(item.status || '').trim().toLowerCase() === 'open';
    const statusClass = isOpen ? 'badge-open' : 'badge-closed';
    const freshClass = item.isFresh ? 'fresh-green' : 'fresh-red';
    const freshLabel = item.isFresh ? 'Fresh (≤14d)' : 'Stale / Missing';

    const notesHtml = item.notes
      ? '<p class="card-notes">' + escapeHtml(item.notes) + '</p>'
      : '';

    return (
      '<article class="opp-card">' +
        '<div class="card-top">' +
          '<div class="badges">' +
            (item.product ? '<span class="badge badge-product">' + escapeHtml(item.product) + '</span>' : '') +
            (item.status ? '<span class="badge ' + statusClass + '">' + escapeHtml(item.status) + '</span>' : '') +
          '</div>' +
          '<span class="fresh-pill" title="' + escapeHtml(freshLabel) + '">' +
            '<span class="fresh-dot ' + freshClass + '" aria-hidden="true"></span>' +
            escapeHtml(item.lastUpdate || 'No date') +
          '</span>' +
        '</div>' +

        '<div>' +
          '<h2 class="project-title">' + escapeHtml(item.project) + '</h2>' +
          '<p class="ir-line"><strong>' + escapeHtml(item.irName) + '</strong> · ' + escapeHtml(item.country) + '</p>' +
        '</div>' +

        '<div class="card-meta">' +
          '<div class="meta-item">' +
            '<span class="meta-label">Slots</span>' +
            '<span class="meta-value slots-value">' + escapeHtml(String(item.slots)) + '</span>' +
          '</div>' +
          '<div class="meta-item">' +
            '<span class="meta-label">Start Date</span>' +
            '<span class="meta-value">' + escapeHtml(item.startDate || 'TBD') + '</span>' +
          '</div>' +
          '<div class="meta-item">' +
            '<span class="meta-label">Owner</span>' +
            '<span class="meta-value">' + escapeHtml(item.owner || 'Unassigned') + '</span>' +
          '</div>' +
          '<div class="meta-item">' +
            '<span class="meta-label">Last Update</span>' +
            '<span class="meta-value">' + escapeHtml(item.lastUpdate || 'Missing') + '</span>' +
          '</div>' +
        '</div>' +

        notesHtml +
      '</article>'
    );
  }

  function cleanString(value) {
    if (value === null || value === undefined) {
      return '';
    }
    return String(value).trim();
  }

  function uniqueSorted(arr) {
    const seen = {};
    const result = [];
    for (let i = 0; i < arr.length; i++) {
      const val = cleanString(arr[i]);
      if (val && !seen[val]) {
        seen[val] = true;
        result.push(val);
      }
    }
    return result.sort(function (a, b) {
      return a.localeCompare(b);
    });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
