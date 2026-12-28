(function () {
  const STORAGE_KEY = 'konoike_debit_manager_v5';
  const LEGACY_KEYS = ['konoike_debit_manager_v4', 'konoike_debit_manager_v3', 'konoike_debit_manager_v2', 'konoike_debit_manager_v1'];

  const Defaults = window.KonoikeApp.Defaults;
  const NishiHistory = window.KonoikeApp.NishiHistory;
  const ViKhongHistory = window.KonoikeApp.ViKhongHistory;
  const ViKhongUI = window.KonoikeApp.ViKhongUI;
  const Calc = window.KonoikeApp.Calc;
  const Importer = window.KonoikeApp.Import;
  const Exporter = window.KonoikeApp.Export;

  const ui = {
    mainTab: 'following',
    followingSub: 'out', // 'out' | 'in' | 'periods'
    followingScope: 'period',
    followingStatus: 'all',
    followingSearch: '',

    kctcSub: 'reconcile',
    vkVendorSub: 'overview',
    reconcileFilter: 'all',
    kctcSearch: '',

    nishiSub: 'total',
    nishiSearch: '',

    tariffEditMode: false
  };

  let store = loadStore();

  // ==================== MULTI-CUSTOMER & MULTI-PERIOD STORE ====================
  function normalizeCustomer(cust) {
    const isVk = cust.profileType === 'vikhong';
    cust.meta = Object.assign({}, Defaults.DEFAULT_META, cust.meta || {});
    if (!cust.meta.cycleStartMonth && cust.meta.billingPeriod) {
      const parts = String(cust.meta.billingPeriod).split('-').map(Number);
      const d = new Date(parts[0] || 2026, (parts[1] || 12) - 2, 1);
      cust.meta.cycleStartMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    }
    if (isVk && ViKhongHistory) {
      if (!Array.isArray(cust.tariffItems) || cust.tariffItems.length === 0) {
        cust.tariffItems = JSON.parse(JSON.stringify(ViKhongHistory.VIKHONG_TARIFF_ITEMS));
      }
      ViKhongHistory.syncViKhongRatesFromTariff(cust);
    } else {
      if (!Array.isArray(cust.tariffItems) || cust.tariffItems.length === 0) {
        cust.tariffItems = JSON.parse(JSON.stringify(Defaults.DEFAULT_TARIFF_ITEMS));
        if (cust.rates) Defaults.syncTariffFromRates(cust);
      }
      Defaults.syncRatesFromTariff(cust);
    }
    cust.following = cust.following || { incoming: [], outgoing: [], palletBalanceByPeriod: {} };
    cust.following.incoming = cust.following.incoming || [];
    cust.following.outgoing = cust.following.outgoing || [];
    cust.following.palletBalanceByPeriod = cust.following.palletBalanceByPeriod || {};
    cust.periods = cust.periods || {};

    const pKey = getActivePeriodKey(cust);
    ensurePeriodBucket(cust, pKey);
    return cust;
  }

  function loadStore() {
    try {
      const rawV5 = localStorage.getItem(STORAGE_KEY);
      if (rawV5) {
        const parsed = JSON.parse(rawV5);
        if (parsed && Array.isArray(parsed.customers) && parsed.customers.length > 0) {
          parsed.customers = parsed.customers.map(normalizeCustomer);
          if (!parsed.customers.some(c => c.id === parsed.activeCustomerId)) {
            parsed.activeCustomerId = parsed.customers[0].id;
          }
          parsed.activeView = parsed.activeView || 'home';
          return parsed;
        }
      }
      // Auto-upgrade from v4 -> v5: preserve all existing customers (including Nishi edits),
      // and automatically add cust_vikhong (with 4 imported periods T09–T12/2026) if missing!
      const rawV4 = localStorage.getItem('konoike_debit_manager_v4');
      if (rawV4) {
        const parsed = JSON.parse(rawV4);
        if (parsed && Array.isArray(parsed.customers) && parsed.customers.length > 0) {
          if (ViKhongHistory && !parsed.customers.some(c => c.id === 'cust_vikhong')) {
            parsed.customers.push(ViKhongHistory.buildViKhongCustomer());
          }
          parsed.customers = parsed.customers.map(normalizeCustomer);
          if (!parsed.customers.some(c => c.id === parsed.activeCustomerId)) {
            parsed.activeCustomerId = parsed.customers[0].id;
          }
          parsed.activeView = parsed.activeView || 'home';
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed)); } catch (_) {}
          return parsed;
        }
      }
      // Auto-upgrade from v3 -> v5
      const rawV3 = localStorage.getItem('konoike_debit_manager_v3');
      if (rawV3) {
        const parsed = JSON.parse(rawV3);
        if (parsed && Array.isArray(parsed.customers) && parsed.customers.length > 0) {
          const fullNishi = NishiHistory ? NishiHistory.buildFullNishiCustomer(Defaults) : null;
          if (fullNishi) {
            const idx = parsed.customers.findIndex(c => c.id === 'cust_nishi');
            if (idx >= 0) {
              const existing = parsed.customers[idx];
              fullNishi.tariffItems = existing.tariffItems && existing.tariffItems.length ? existing.tariffItems : fullNishi.tariffItems;
              fullNishi.periods = Object.assign({}, existing.periods || {}, fullNishi.periods);
              Defaults.syncRatesFromTariff(fullNishi);
              parsed.customers[idx] = fullNishi;
            } else {
              parsed.customers.unshift(fullNishi);
            }
          }
          if (ViKhongHistory && !parsed.customers.some(c => c.id === 'cust_vikhong')) {
            parsed.customers.push(ViKhongHistory.buildViKhongCustomer());
          }
          parsed.customers = parsed.customers.map(normalizeCustomer);
          if (!parsed.customers.some(c => c.id === parsed.activeCustomerId)) {
            parsed.activeCustomerId = parsed.customers[0].id;
          }
          parsed.activeView = parsed.activeView || 'home';
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed)); } catch (_) {}
          return parsed;
        }
      }
      for (const oldKey of ['konoike_debit_manager_v2', 'konoike_debit_manager_v1']) {
        const rawOld = localStorage.getItem(oldKey);
        if (rawOld) {
          const initStore = Defaults.createInitialStore();
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(initStore)); } catch (_) {}
          return initStore;
        }
      }
    } catch (e) {
      console.warn('Could not load store:', e);
    }
    const init = Defaults.createInitialStore();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(init)); } catch (_) {}
    return init;
  }

  function saveStore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (e) {
      console.warn('Could not save store:', e);
    }
  }

  function getActiveCustomer() {
    return store.customers.find(c => c.id === store.activeCustomerId) || store.customers[0];
  }

  function getActivePeriodKey(cust) {
    return cust.meta.periodMode === 'custom' ? 'custom' : (cust.meta.cycleStartMonth || '2026-11');
  }

  function ensurePeriodBucket(cust, pKey) {
    if (!cust.periods[pKey]) {
      const baseStart = pKey === 'custom' ? (cust.meta.cycleStartMonth || '2026-11') : pKey;
      cust.periods[pKey] = Defaults.createEmptyPeriodBucket(baseStart, cust.meta.exRate);
    }
    const b = cust.periods[pKey];
    if (!b.nasa) b.nasa = { local: [], incoming: [], outgoing: [] };
    if (!b.nasa.local) b.nasa.local = [];
    if (!b.nasa.incoming) b.nasa.incoming = [];
    if (!b.nasa.outgoing) b.nasa.outgoing = [];
    return b;
  }

  // Returns flat working state for the active customer + active period
  function getState() {
    const cust = getActiveCustomer();
    const pKey = getActivePeriodKey(cust);
    const bucket = ensurePeriodBucket(cust, pKey);
    const range = Calc.getPeriodRange(cust.meta);

    // Keep meta's period-specific header fields aligned with the active period bucket
    cust.meta.billingPeriod = range.billingKey;
    cust.meta.nishiDebitNo = bucket.nishiDebitNo;
    cust.meta.nishiDebitDate = bucket.nishiDebitDate;
    cust.meta.kctcDebitNo = bucket.kctcDebitNo;
    cust.meta.kctcDebitDate = bucket.kctcDebitDate;
    cust.meta.nasaDebitNo = bucket.nasaDebitNo || '';
    cust.meta.nasaDebitDate = bucket.nasaDebitDate || '';
    cust.meta.exRate = bucket.exRate || cust.meta.exRate || 26080;
    cust.meta.nasaExRate = bucket.nasaExRate || bucket.exRate || cust.meta.exRate || 26080;

    return {
      customer: cust,
      periodKey: pKey,
      bucket,
      meta: cust.meta,
      rates: cust.rates,
      tariffItems: cust.tariffItems,
      following: cust.following,
      kctc: bucket.kctc,
      nasa: bucket.nasa,
      nishi: bucket.nishi
    };
  }

  // Helper to update meta fields and mirror period-specific fields into the active bucket
  function setMetaField(key, value) {
    const s = getState();
    s.meta[key] = value;
    if (key === 'nishiDebitNo' || key === 'nishiDebitDate' || key === 'kctcDebitNo' || key === 'kctcDebitDate' ||
        key === 'nasaDebitNo' || key === 'nasaDebitDate' || key === 'exRate' || key === 'nasaExRate') {
      s.bucket[key] = value;
    }
  }

  function switchPeriod(cycleStartOrCustom) {
    const cust = getActiveCustomer();
    if (cycleStartOrCustom === 'custom') {
      cust.meta.periodMode = 'custom';
      const curRange = Calc.getPeriodRange(cust.meta);
      if (!cust.meta.customFrom) cust.meta.customFrom = curRange.fromISO;
      if (!cust.meta.customTo) cust.meta.customTo = curRange.toISO;
    } else {
      cust.meta.periodMode = 'cycle';
      cust.meta.cycleStartMonth = cycleStartOrCustom;
    }
    const pKey = getActivePeriodKey(cust);
    ensurePeriodBucket(cust, pKey);
    saveStore();
    render();
  }

  function esc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatCdsVertical(raw) {
    return String(raw || '')
      .replace(/\r\n/g, '\n')
      .replace(/[;,]+/g, '\n')
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean)
      .join('\n');
  }

  function toast(msg, type) {
    const root = document.getElementById('toastRoot');
    const el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');
    el.innerHTML = `<div style="flex:1">${esc(msg)}</div>`;
    root.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(() => el.remove(), 260);
    }, 3800);
  }

  function openModal(title, bodyHtml, footerHtml, wide) {
    const root = document.getElementById('modalRoot');
    root.className = 'modal-backdrop';
    root.innerHTML = `
      <div class="modal-box ${wide ? 'wide' : ''}">
        <div class="modal-header">
          <strong style="font-size:15px">${esc(title)}</strong>
          <button class="btn btn-dark-ghost btn-xs" id="modalCloseBtn">✕</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        <div class="modal-footer">${footerHtml || '<button class="btn btn-outline btn-sm" id="modalOkClose">Đóng</button>'}</div>
      </div>
    `;
    const close = () => {
      root.className = 'hidden';
      root.innerHTML = '';
    };
    const closeBtn = document.getElementById('modalCloseBtn');
    if (closeBtn) closeBtn.onclick = close;
    const okClose = document.getElementById('modalOkClose');
    if (okClose) okClose.onclick = close;
    root.onclick = (e) => { if (e.target === root) close(); };
    return close;
  }

  // ==================== HEADER, CUSTOMER SWITCHER & PERIOD BAR ====================
  function syncHeaderAndBars() {
    const isHome = store.activeView === 'home';
    const cust = getActiveCustomer();
    const s = getState();
    const range = Calc.getPeriodRange(s.meta);

    document.getElementById('customerSwitchPill').classList.toggle('hidden', isHome);
    document.getElementById('periodControlPill').classList.toggle('hidden', isHome);
    document.getElementById('exRateControlPill').classList.toggle('hidden', isHome);
    document.getElementById('navTabsBar').classList.toggle('hidden', isHome);
    document.getElementById('periodStripBar').classList.toggle('hidden', isHome);
    document.getElementById('btnGoHome').classList.toggle('hidden', isHome);

    if (isHome) {
      document.getElementById('topbarCustomerSub').textContent =
        `Trang chủ quản lý khách hàng • Hiện có ${store.customers.length} khách hàng`;
      return;
    }

    // Customer Switcher dropdown
    const custSel = document.getElementById('globalCustomerSelect');
    custSel.innerHTML = store.customers.map(c =>
      `<option value="${c.id}" ${c.id === cust.id ? 'selected' : ''}>${esc(c.code)} — ${esc(c.meta.customerName)}</option>`
    ).join('') + `<option value="__add_new__">+ Thêm khách hàng mới...</option>`;

    // Period dropdown (2024..2028) with ● indicator on periods that have data!
    const summaries = Calc.getCustomerPeriodSummaries(cust);
    const dataPeriodsMap = new Map();
    summaries.forEach(p => { if (p.hasAnyData) dataPeriodsMap.set(p.cycleStart, p); });

    const opts = Calc.buildPeriodOptions(2024, 2028);
    const perSel = document.getElementById('globalPeriodSelect');
    perSel.innerHTML = opts.map(o => {
      const info = dataPeriodsMap.get(o.value);
      const mark = info ? `● ${o.label} [${info.folOutDoneCount} xuất]` : o.label;
      return `<option value="${o.value}">${esc(mark)}</option>`;
    }).join('') + `<option value="custom">✏️ Tùy chỉnh ngày (Từ ngày → Đến ngày)</option>`;

    perSel.value = s.meta.periodMode === 'custom' ? 'custom' : (s.meta.cycleStartMonth || '2026-11');

    const customWrap = document.getElementById('customRangeWrap');
    if (s.meta.periodMode === 'custom') {
      customWrap.classList.remove('hidden');
      document.getElementById('globalCustomFrom').value = s.meta.customFrom || range.fromISO;
      document.getElementById('globalCustomTo').value = s.meta.customTo || range.toISO;
    } else {
      customWrap.classList.add('hidden');
    }

    document.getElementById('globalExRate').value = s.meta.exRate;
    document.getElementById('topbarCustomerSub').textContent =
      `[${cust.code}] ${s.meta.customerName} • HĐ ${s.meta.contractNo || '—'} • Chu kỳ ${range.fromVN} → ${range.toVN}`;

    // Dynamic tab label & badges
    const isVk = cust.profileType === 'vikhong';
    const shortName = cust.id === 'cust_nishi' ? 'Nishi' : (isVk ? 'Vi Khổng' : cust.code);
    const tabVendorsEl = document.getElementById('tabLabelVendors');
    if (tabVendorsEl) tabVendorsEl.textContent = isVk ? '2. NCC: KCTC + NASA (VND)' : '2. Debit KCTC (VND) & Đối chiếu';
    document.getElementById('tabLabelCustomerDebit').textContent = isVk
      ? '3. Debit Note Vi Khổng (VND)'
      : `3. Debit Note ${shortName} (USD)`;
    document.getElementById('btnQuickExportNishi').textContent = isVk
      ? 'Xuất Excel Debit Vi Khổng (VND)'
      : `Xuất Excel Debit ${shortName}`;
    const btnSample = document.getElementById('btnLoadSample');
    const showSample = cust.id === 'cust_nishi' || cust.id === 'cust_vikhong';
    btnSample.classList.toggle('hidden', !showSample);
    if (cust.id === 'cust_vikhong') {
      btnSample.textContent = 'Nạp đủ 4 kỳ (09–12/2026)';
      btnSample.title = 'Nạp lại đầy đủ 4 kỳ Vi Khổng (T09–T12/2026) từ toàn bộ file KCTC, NASA & Vi Khổng';
    } else if (cust.id === 'cust_nishi') {
      btnSample.textContent = 'Nạp đủ 5 kỳ (08–12/2026)';
      btnSample.title = 'Nạp lại đầy đủ 5 kỳ (08–12/2026) từ toàn bộ file Debit KCTC & Nishi';
    }

    const folPeriodCount = s.following.outgoing.filter(r => Calc.isDateInPeriod(r.dateOut, s.meta)).length;
    document.getElementById('badgeFollowing').textContent = folPeriodCount;
    document.getElementById('badgeKctc').textContent = isVk
      ? (s.kctc.outgoing.length + ((s.nasa && s.nasa.outgoing) ? s.nasa.outgoing.length : 0))
      : s.kctc.outgoing.length;
    document.getElementById('badgeNishi').textContent = s.nishi.outgoing.length;

    const badgeDiff = document.getElementById('badgeDiff');
    if (isVk) {
      badgeDiff.classList.add('hidden');
    } else {
      const recon = Calc.reconcileFollowingAndKctc(s);
      const diffCount = recon.stats.error + recon.stats.warn;
      if (diffCount > 0) {
        badgeDiff.textContent = `${diffCount} lệch`;
        badgeDiff.classList.remove('hidden');
      } else {
        badgeDiff.classList.add('hidden');
      }
    }

    document.querySelectorAll('#mainTabs .main-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === ui.mainTab);
    });

    // Render Quick Period History Strip
    const strip = document.getElementById('periodStripBar');
    const activeCycle = s.meta.periodMode === 'custom' ? 'custom' : s.meta.cycleStartMonth;
    const chipsHtml = summaries.map(p => {
      const isAct = p.cycleStart === activeCycle;
      let metaTag = '';
      if (isVk && p.clientVnd > 0) metaTag = ` • ${(p.clientVnd / 1e6).toFixed(1)}tr ₫`;
      else if (!isVk && p.nishiUsd > 0) metaTag = ` • $${Calc.fmtUSD(p.nishiUsd, 0)}`;
      else if (p.folOutDoneCount > 0) metaTag = ` • ${p.folOutDoneCount} xuất`;
      else if (p.folInCount > 0) metaTag = ` • ${p.folInCount} nhập`;
      return `
        <button class="period-chip ${isAct ? 'active' : ''}" data-quick-period="${p.cycleStart}" title="Chu kỳ ${p.range.fromVN} → ${p.range.toVN}">
          ${p.hasAnyData ? '<span class="period-dot"></span>' : ''}
          <span>T${p.range.period}${metaTag}</span>
        </button>
      `;
    }).join('');

    strip.innerHTML = `
      <span class="period-strip-label">Các kỳ có dữ liệu:</span>
      ${chipsHtml}
      <button class="period-chip" id="btnOpenPeriodsOverview" style="border-style:dashed;color:var(--navy-700)">
        📊 Bảng tổng hợp &amp; so sánh các kỳ
      </button>
    `;

    strip.querySelectorAll('[data-quick-period]').forEach(btn => {
      btn.onclick = () => switchPeriod(btn.dataset.quickPeriod);
    });
    const btnOv = document.getElementById('btnOpenPeriodsOverview');
    if (btnOv) btnOv.onclick = () => {
      ui.mainTab = 'following';
      ui.followingSub = 'periods';
      render();
    };
  }

  // ==================== HOME VIEW (MULTI-CUSTOMER HUB) ====================
  function openCustomerModal(editCust) {
    const isEdit = !!editCust;
    const colors = ['#1f4e78', '#0284c7', '#059669', '#7c3aed', '#b45309', '#be123c', '#0f766e'];
    const curColor = (editCust && editCust.color) || '#0284c7';

    const body = `
      <div class="form-grid">
        <div class="form-field" style="grid-column:1/-1">
          <label>Tên khách hàng (ATTN) *</label>
          <input type="text" id="custNameInp" value="${esc(editCust ? editCust.meta.customerName : '')}" placeholder="VD: Fujikura Vietnam, Nidec Corp, Toshiba..." />
        </div>
        <div class="form-field">
          <label>Mã viết tắt (hiển thị ngắn gọn) *</label>
          <input type="text" id="custCodeInp" value="${esc(editCust ? editCust.code : '')}" placeholder="VD: FUJI, NIDEC..." />
        </div>
        <div class="form-field">
          <label>Số hợp đồng</label>
          <input type="text" id="custContractInp" value="${esc(editCust ? editCust.meta.contractNo : '')}" placeholder="VD: 95/2026/KCTC NQ" />
        </div>
        <div class="form-field">
          <label>Email khách hàng</label>
          <input type="email" id="custEmailInp" value="${esc(editCust ? editCust.meta.customerEmail : '')}" placeholder="contact@company.com" />
        </div>
        <div class="form-field">
          <label>Màu thẻ nhận diện</label>
          <select id="custColorInp">
            ${colors.map(cl => `<option value="${cl}" ${cl === curColor ? 'selected' : ''}>${cl}</option>`).join('')}
          </select>
        </div>
        <div class="form-field" style="grid-column:1/-1">
          <label>Địa chỉ dòng 1</label>
          <input type="text" id="custAddr1Inp" value="${esc(editCust ? editCust.meta.customerAddress1 : '')}" placeholder="Số nhà, đường, quận..." />
        </div>
        <div class="form-field" style="grid-column:1/-1">
          <label>Địa chỉ dòng 2</label>
          <input type="text" id="custAddr2Inp" value="${esc(editCust ? editCust.meta.customerAddress2 : '')}" placeholder="Thành phố, quốc gia..." />
        </div>
        <div class="form-field" style="grid-column:1/-1">
          <label>Ghi chú ngắn (hiển thị trên Trang chủ)</label>
          <input type="text" id="custNoteInp" value="${esc(editCust ? editCust.note : '')}" placeholder="VD: Kho ngoại quan KCTC Nhơn Trạch..." />
        </div>
        ${!isEdit ? `
          <div class="form-field" style="grid-column:1/-1">
            <label>Khởi tạo Bảng giá từ khách hàng có sẵn</label>
            <select id="custCopyTariffSel">
              ${store.customers.map(c => `<option value="${c.id}">Sao chép bảng giá của [${esc(c.code)}] ${esc(c.meta.customerName)}</option>`).join('')}
              <option value="__default__">Dùng bảng giá chuẩn mặc định</option>
            </select>
          </div>
        ` : ''}
      </div>
    `;

    const footer = `
      <button class="btn btn-outline btn-sm" id="cmCancel">Hủy</button>
      <button class="btn btn-primary btn-sm" id="cmSave">${isEdit ? 'Lưu thay đổi' : '+ Tạo khách hàng & Mở làm việc'}</button>
    `;

    const close = openModal(isEdit ? `Chỉnh sửa khách hàng: ${editCust.code}` : 'Thêm khách hàng mới', body, footer);
    document.getElementById('cmCancel').onclick = close;
    document.getElementById('cmSave').onclick = () => {
      const name = document.getElementById('custNameInp').value.trim();
      const code = document.getElementById('custCodeInp').value.trim().toUpperCase().replace(/\s+/g, '');
      if (!name) { toast('Vui lòng nhập Tên khách hàng.', 'warn'); return; }

      if (isEdit) {
        editCust.meta.customerName = name;
        editCust.code = code || editCust.code;
        editCust.meta.contractNo = document.getElementById('custContractInp').value.trim();
        editCust.meta.customerEmail = document.getElementById('custEmailInp').value.trim();
        editCust.meta.customerAddress1 = document.getElementById('custAddr1Inp').value.trim();
        editCust.meta.customerAddress2 = document.getElementById('custAddr2Inp').value.trim();
        editCust.color = document.getElementById('custColorInp').value;
        editCust.note = document.getElementById('custNoteInp').value.trim();
        saveStore();
        close();
        render();
        toast(`Đã cập nhật thông tin khách hàng ${editCust.code}.`, 'success');
      } else {
        const copyId = document.getElementById('custCopyTariffSel').value;
        const srcCust = store.customers.find(c => c.id === copyId);
        const newCust = Defaults.createNewBlankCustomer({
          customerName: name,
          code: code || name.slice(0, 6),
          contractNo: document.getElementById('custContractInp').value.trim(),
          customerEmail: document.getElementById('custEmailInp').value.trim(),
          customerAddress1: document.getElementById('custAddr1Inp').value.trim(),
          customerAddress2: document.getElementById('custAddr2Inp').value.trim(),
          color: document.getElementById('custColorInp').value,
          note: document.getElementById('custNoteInp').value.trim(),
          copyTariffFrom: srcCust ? srcCust.tariffItems : null
        });
        store.customers.push(newCust);
        store.activeCustomerId = newCust.id;
        store.activeView = 'customer';
        ui.mainTab = 'following';
        ui.followingSub = 'out';
        saveStore();
        close();
        render();
        toast(`Đã tạo khách hàng mới [${newCust.code}] ${name}!`, 'success');
      }
    };
  }

  function renderHomeView() {
    let totalRevUsd = 0;
    let totalRevVnd = 0;
    let totalPeriodsWithData = 0;

    const cardViews = store.customers.map(cust => {
      const summaries = Calc.getCustomerPeriodSummaries(cust).filter(p => p.hasAnyData);
      totalPeriodsWithData += summaries.length;
      const latest = summaries[summaries.length - 1] || null;
      const isVk = cust.profileType === 'vikhong';
      if (latest) {
        if (isVk) totalRevVnd += latest.clientVnd || 0;
        else totalRevUsd += latest.nishiUsd || 0;
      }
      return { cust, isVk, summaries, latest };
    });

    return `
      <div class="home-hero">
        <div>
          <h1>Trang chủ — Quản lý Hồ sơ Khách hàng (KONOIKE VINA)</h1>
          <p>Mỗi khách hàng có hồ sơ Following, Debit Nhà cung cấp (KCTC / NASA), Debit Note, Bảng giá và lịch sử các kỳ (26 → 25) hoàn toàn tách biệt.</p>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn btn-success" id="btnHomeAddCustomer">+ Thêm khách hàng mới</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-label">Tổng số khách hàng</span>
          <span class="kpi-value">${store.customers.length} khách</span>
          <span class="kpi-sub">Nishi (USD • 1 NCC) &amp; Vi Khổng (VND • 2 NCC)</span>
        </div>
        <div class="kpi-card sky">
          <span class="kpi-label">Tổng số kỳ đã lưu dữ liệu</span>
          <span class="kpi-value">${totalPeriodsWithData} kỳ</span>
          <span class="kpi-sub">Theo chu kỳ 26 tháng trước → 25 tháng này</span>
        </div>
        <div class="kpi-card green">
          <span class="kpi-label">Doanh thu kỳ gần nhất (Khách USD)</span>
          <span class="kpi-value">\$${Calc.fmtUSD(totalRevUsd)}</span>
          <span class="kpi-sub">Gồm VAT 8% (VD: Nishi Tokyo)</span>
        </div>
        <div class="kpi-card amber">
          <span class="kpi-label">Doanh thu kỳ gần nhất (Khách VND)</span>
          <span class="kpi-value">${Calc.fmtVND(totalRevVnd)} ₫</span>
          <span class="kpi-sub">Gồm VAT 8% (VD: Vi Khổng — KCTC + NASA)</span>
        </div>
      </div>

      <div class="customer-grid">
        ${cardViews.map(({ cust, isVk, summaries, latest }) => `
          <div class="customer-card">
            <div class="customer-card-top" style="border-top-color:${esc(cust.color || '#1f4e78')}">
              <div style="flex:1;min-width:0">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px">
                  <span class="customer-code-badge" style="background:${esc(cust.color || '#1f4e78')}">${esc(cust.code)}</span>
                  ${isVk ? `<span class="badge badge-ok">2 NCC: KCTC + NASA</span><span class="badge badge-info">Thu VND</span>` : `<span class="badge badge-muted">Thu USD</span>`}
                  <span class="muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(cust.meta.contractNo || 'Chưa ghi HĐ')}</span>
                </div>
                <div style="font-size:15.5px;font-weight:800;color:var(--navy-950);line-height:1.25">${esc(cust.meta.customerName)}</div>
                ${cust.note ? `<div class="muted" style="margin-top:3px">${esc(cust.note)}</div>` : ''}
              </div>
            </div>

            <div class="customer-card-body">
              <div class="customer-stats-row">
                <div class="customer-stat-cell">
                  <span>Following</span>
                  <strong>${cust.following.incoming.length}N / ${cust.following.outgoing.length}X</strong>
                </div>
                <div class="customer-stat-cell">
                  <span>Debit kỳ gần nhất</span>
                  <strong style="color:${isVk ? '#059669' : 'var(--navy-700)'}">
                    ${latest ? (isVk ? (latest.clientVnd > 0 ? Calc.fmtVND(latest.clientVnd) + ' ₫' : '—') : (latest.nishiUsd > 0 ? '$' + Calc.fmtUSD(latest.nishiUsd) : '—')) : '—'}
                  </strong>
                </div>
                <div class="customer-stat-cell">
                  <span>Số kỳ có data</span>
                  <strong>${summaries.length} kỳ</strong>
                </div>
              </div>

              <div>
                <div class="muted" style="margin-bottom:5px;font-weight:600">Chuyển nhanh vào kỳ:</div>
                <div style="display:flex;flex-wrap:wrap;gap:5px">
                  ${summaries.length === 0
                    ? `<span class="muted">Chưa có dữ liệu kỳ nào</span>`
                    : summaries.slice(-6).map(p => `
                      <button class="period-chip" data-open-cust="${cust.id}" data-open-period="${p.cycleStart}" title="Mở ${esc(cust.code)} kỳ ${p.range.fromVN} → ${p.range.toVN}">
                        <span class="period-dot"></span>T${p.range.period}
                      </button>
                    `).join('')
                  }
                </div>
              </div>
            </div>

            <div class="customer-card-footer">
              <div style="display:flex;gap:5px">
                <button class="btn btn-outline btn-xs" data-edit-cust="${cust.id}">Sửa</button>
                <button class="btn btn-outline btn-xs" data-clone-cust="${cust.id}">Nhân bản</button>
                ${store.customers.length > 1 ? `<button class="btn btn-ghost btn-xs" style="color:var(--rose-600)" data-del-cust="${cust.id}">Xóa</button>` : ''}
              </div>
              <button class="btn btn-primary btn-sm" data-open-cust="${cust.id}">Mở làm việc →</button>
            </div>
          </div>
        `).join('')}

        <div class="customer-card-add" id="cardHomeAddCustomer">
          <div class="customer-card-add-icon">+</div>
          <div style="font-size:15px;font-weight:700">Thêm khách hàng mới</div>
          <div class="muted">Tạo không gian Following, Debit NCC &amp; Debit Note riêng (có thể sao chép bảng giá có sẵn)</div>
        </div>
      </div>
    `;
  }

  // ==================== FEATURE: FOLLOWING -> DEBIT CUSTOMER (WITH FAST CBM ENTRY!) ====================
  function openFollowingToNishiModal() {
    const state = getState();
    const range = Calc.getPeriodRange(state.meta);
    const kctcMap = new Map();
    state.kctc.outgoing.forEach(k => {
      const key = Calc.normInv(k.invoice);
      if (key) kctcMap.set(key, k);
    });

    const existingNishiMap = new Map();
    state.nishi.outgoing.forEach(n => {
      const key = Calc.normInv(n.invoice);
      if (key) existingNishiMap.set(key, n);
    });

    const doneInPeriod = state.following.outgoing.filter(r =>
      Calc.isDateInPeriod(r.dateOut, state.meta) && String(r.status || 'Done').toLowerCase() === 'done'
    );

    if (doneInPeriod.length === 0) {
      toast(`Không tìm thấy lô Xuất (Done) nào trong chu kỳ ${range.fromVN} → ${range.toVN}.`, 'warn');
      return;
    }

    const drafts = doneInPeriod.map((f, idx) => {
      const key = Calc.normInv(f.invoice);
      const exNishi = existingNishiMap.get(key);
      const noteLow = String(f.note || '').toLowerCase();
      const cbmInit = Calc.num(f.cbm) > 0 ? Calc.num(f.cbm) : (exNishi && Calc.num(exNishi.cbm) > 0 ? Calc.num(exNishi.cbm) : 0);
      const plInit = Calc.num(f.palletFull) > 0 ? Calc.num(f.palletFull) : (exNishi ? Calc.num(exNishi.pallet) : 0);
      return {
        folId: f.id, stt: idx + 1, dateOut: f.dateOut, invoice: f.invoice, cds: 1,
        pallet: plInit, palletKctc: Calc.num(f.palletKctc), sku: Calc.num(f.sku) || 1,
        gw: Calc.num(f.gw), cbm: cbmInit,
        hasStevedoring: noteLow.includes('bốc xếp') || noteLow.includes('bốc xêp'),
        labelQty: (noteLow.includes('dán tem') || noteLow.includes('tem phụ')) ? Math.max(1, Calc.num(f.packages)) : 0,
        packages: Calc.num(f.packages), note: f.note || ''
      };
    });

    function renderDraftBody() {
      const missingCbmCount = drafts.filter(d => Calc.num(d.cbm) <= 0).length;
      const body = `
        <div class="alert-banner info" style="margin-bottom:10px">
          <div>
            <strong>Chu kỳ ${range.fromVN} → ${range.toVN}:</strong> Đã lấy <strong>${drafts.length} lô Done</strong> từ Following.
            Còn <strong style="color:${missingCbmCount > 0 ? '#b45309' : '#059669'}">${missingCbmCount} lô chưa có CBM</strong>.
            <span class="muted">Gõ CBM rồi nhấn <strong>Enter</strong> để nhảy nhanh sang dòng tiếp theo!</span>
          </div>
          <div style="display:flex;gap:6px;flex-shrink:0">
            <button class="btn btn-outline btn-xs" id="btnAutoFillCbmFromKctc">Tự điền CBM &amp; PL từ KCTC (${state.kctc.outgoing.length})</button>
            <button class="btn btn-outline btn-xs" id="btnZeroDraftCbm">Xóa CBM về 0</button>
          </div>
        </div>
        <div class="table-wrap" style="max-height:52vh">
          <table class="data-table">
            <thead>
              <tr>
                <th class="th-center">#</th><th>Ngày xuất</th><th>Invoice / D-O</th>
                <th class="th-num">SKU</th><th class="th-num">GW (kg)</th><th class="th-num">Pallet</th>
                <th class="th-num">PL KCTC</th><th class="th-num" style="background:#b45309">CBM (nhập thêm) ★</th>
                <th class="th-center">Bốc xếp</th><th class="th-num">Tem</th><th>Ghi chú Following</th>
              </tr>
            </thead>
            <tbody>
              ${drafts.map((d, i) => `
                <tr>
                  <td class="td-center muted">${i + 1}</td>
                  <td style="white-space:nowrap">${Calc.isoToVN(d.dateOut)}</td>
                  <td class="fw-bold">${esc(d.invoice)}</td>
                  <td><input type="number" class="cell-input num w-xs" data-draft-idx="${i}" data-df="sku" value="${d.sku}" /></td>
                  <td class="td-num">${Calc.fmtNum(d.gw)}</td>
                  <td><input type="number" class="cell-input num w-xs" data-draft-idx="${i}" data-df="pallet" value="${d.pallet || ''}" /></td>
                  <td><input type="number" class="cell-input num w-xs" data-draft-idx="${i}" data-df="palletKctc" value="${d.palletKctc || ''}" /></td>
                  <td><input type="number" step="0.001" class="cell-input num w-sm ${Calc.num(d.cbm) <= 0 ? 'cbm-missing' : ''}" data-draft-cbm="${i}" data-draft-idx="${i}" data-df="cbm" value="${d.cbm || ''}" placeholder="0.000" /></td>
                  <td class="td-center"><input type="checkbox" class="cell-check" data-draft-idx="${i}" data-df="hasStevedoring" ${d.hasStevedoring ? 'checked' : ''} /></td>
                  <td><input type="number" class="cell-input num w-xs" data-draft-idx="${i}" data-df="labelQty" value="${d.labelQty || ''}" /></td>
                  <td><span class="note-chip" title="${esc(d.note)}">${esc(d.note || '—')}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        <div class="mt-2 flex justify-between items-center" style="flex-wrap:wrap;gap:8px">
          <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;cursor:pointer">
            <input type="checkbox" id="chkSaveCbmBackFol" checked /> Lưu số CBM vừa nhập ngược lại vào Following
          </label>
          <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;cursor:pointer">
            <input type="checkbox" id="chkAlsoSyncInFol" checked /> Đồng bộ luôn các lô Nhập trong kỳ (nếu có)
          </label>
        </div>
      `;
      const footer = `
        <button class="btn btn-outline btn-sm" id="btnDraftCancel">Hủy</button>
        <button class="btn btn-success btn-sm" id="btnDraftConfirm">✓ Tạo Debit Note ngay (${drafts.length} lô)</button>
      `;
      const close = openModal(`Chuyển trực tiếp Following → Debit Note ${state.customer.code} (Nhập CBM)`, body, footer, true);

      document.querySelectorAll('[data-draft-idx]').forEach(inp => {
        const i = parseInt(inp.dataset.draftIdx, 10);
        const f = inp.dataset.df;
        inp.oninput = () => {
          drafts[i][f] = inp.type === 'checkbox' ? inp.checked : Calc.num(inp.value);
          if (f === 'cbm') inp.classList.toggle('cbm-missing', Calc.num(drafts[i].cbm) <= 0);
        };
        if (f === 'cbm') {
          inp.onkeydown = (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              const next = document.querySelector(`[data-draft-cbm="${i + 1}"]`);
              if (next) { next.focus(); next.select(); }
            }
          };
        }
      });

      document.getElementById('btnAutoFillCbmFromKctc').onclick = () => {
        let matched = 0;
        drafts.forEach(d => {
          const k = kctcMap.get(Calc.normInv(d.invoice));
          if (k) {
            if (Calc.num(k.cbm) > 0) { d.cbm = Calc.num(k.cbm); matched++; }
            if (Calc.num(k.pallet) > 0 && d.pallet === 0) d.pallet = Calc.num(k.pallet);
          }
        });
        renderDraftBody();
        toast(`Đã tự điền CBM từ KCTC cho ${matched} lô.`, 'success');
      };

      document.getElementById('btnZeroDraftCbm').onclick = () => { drafts.forEach(d => { d.cbm = 0; }); renderDraftBody(); };
      document.getElementById('btnDraftCancel').onclick = close;
      document.getElementById('btnDraftConfirm').onclick = () => {
        const saveBack = document.getElementById('chkSaveCbmBackFol').checked;
        const syncIn = document.getElementById('chkAlsoSyncInFol').checked;

        state.nishi.outgoing = drafts.map((d, idx) => ({
          id: Defaults.uid('no'), stt: idx + 1, dateOut: d.dateOut, invoice: d.invoice, cds: d.cds,
          remark: '', pallet: d.pallet, drum: 0, palletUnpack: 0, sku: d.sku, gw: d.gw, cbm: d.cbm,
          liquidationCds: 0, hasStevedoring: d.hasStevedoring, serviceChargeUsd: 0,
          labelQty: d.labelQty, palletKctc: d.palletKctc, palletizeQty: d.pallet, customFees: {}
        }));

        if (saveBack) {
          drafts.forEach(d => {
            const fol = state.following.outgoing.find(x => x.id === d.folId);
            if (fol && Calc.num(d.cbm) > 0) fol.cbm = Calc.num(d.cbm);
          });
        }

        if (syncIn) {
          const folInPeriod = state.following.incoming.filter(fi => Calc.isDateInPeriod(fi.dateIn, state.meta));
          state.nishi.incoming = folInPeriod.map(fi => ({
            id: Defaults.uid('ni'), dateIn: fi.dateIn, invoice: fi.invoice, blNo: fi.blNo,
            contractNo: fi.contractNo || state.meta.contractNo, cds: 1, pallet: Calc.num(fi.palletIn),
            cont20: Calc.num(fi.cont20), cont40: Calc.num(fi.cont40), kgs: Calc.num(fi.kgs), cbm: Calc.num(fi.cbm),
            palletizeQty: 0, hasChecking: true, hasStevedoring: false, hasLiftOff: false, hasHandling: false,
            serviceChargeUsd: 0, hasTransport: (Calc.num(fi.cont20) + Calc.num(fi.cont40)) > 0,
            transportOverrideUsd: 0, localChargeUsd: 0, demUsd: 0, liftOnTermUsd: 0, liftOffTermUsd: 0, customFees: {}
          }));
        }

        saveStore();
        close();
        ui.mainTab = 'nishi';
        ui.nishiSub = 'out';
        render();
        toast(`Đã chuyển ${state.nishi.outgoing.length} lô sang Debit Note kỳ ${range.period}!`, 'success');
      };

      const firstEmpty = document.querySelector('.cbm-missing');
      if (firstEmpty) firstEmpty.focus();
    }

    renderDraftBody();
  }

  function openQuickCbmModal() {
    const state = getState();
    if (state.nishi.outgoing.length === 0) { toast('Chưa có dòng Outgoing nào.', 'warn'); return; }
    const body = `
      <p class="mb-2 muted">Gõ số CBM (theo KCTC) cho từng D/O rồi nhấn <strong>Enter</strong> để nhảy nhanh xuống dòng tiếp theo.</p>
      <div class="table-wrap" style="max-height:56vh">
        <table class="data-table">
          <thead>
            <tr>
              <th class="th-center">#</th><th>Ngày</th><th>D/O NO.</th>
              <th class="th-num">GW (kg)</th><th class="th-num">Pallet</th>
              <th class="th-num" style="background:#b45309">CBM ★</th><th class="th-num th-fee">Lift on ($)</th>
            </tr>
          </thead>
          <tbody>
            ${state.nishi.outgoing.map((r, i) => {
              const c = Calc.calcNishiOutgoingRow(r, state.rates, state);
              return `
                <tr>
                  <td class="td-center muted">${i + 1}</td>
                  <td>${Calc.isoToVN(r.dateOut)}</td>
                  <td class="fw-bold">${esc(r.invoice)}</td>
                  <td class="td-num">${Calc.fmtNum(r.gw)}</td>
                  <td class="td-num">${r.pallet || 0}</td>
                  <td><input type="number" step="0.001" class="cell-input num w-sm ${Calc.num(r.cbm) <= 0 ? 'cbm-missing' : ''}" data-qcbm="${i}" value="${r.cbm || ''}" placeholder="0.000" /></td>
                  <td class="td-num fw-bold" id="qcbmLift_${i}">\$${Calc.fmtUSD(c.liftOn)}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
    const close = openModal('Nhập nhanh CBM cho bảng Outgoing', body, '<button class="btn btn-primary btn-sm" id="qcbmDone">Hoàn tất</button>', true);
    document.querySelectorAll('[data-qcbm]').forEach(inp => {
      const i = parseInt(inp.dataset.qcbm, 10);
      inp.oninput = () => {
        state.nishi.outgoing[i].cbm = Calc.num(inp.value);
        inp.classList.toggle('cbm-missing', Calc.num(inp.value) <= 0);
        const c = Calc.calcNishiOutgoingRow(state.nishi.outgoing[i], state.rates, state);
        const el = document.getElementById(`qcbmLift_${i}`);
        if (el) el.textContent = '$' + Calc.fmtUSD(c.liftOn);
        saveStore();
      };
      inp.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const next = document.querySelector(`[data-qcbm="${i + 1}"]`);
          if (next) { next.focus(); next.select(); }
        }
      };
    });
    document.getElementById('qcbmDone').onclick = () => { close(); render(); toast('Đã cập nhật CBM.', 'success'); };
    const first = document.querySelector('[data-qcbm].cbm-missing') || document.querySelector('[data-qcbm="0"]');
    if (first) { first.focus(); first.select(); }
  }

  function showGenerateNishiModal() {
    const state = getState();
    const range = Calc.getPeriodRange(state.meta);
    const body = `
      <p class="mb-3">Chọn nguồn dữ liệu để tự động tạo <strong>Debit Note ${esc(state.meta.customerName)}</strong> cho chu kỳ <strong>${range.fromVN} → ${range.toVN}</strong>:</p>
      <div class="form-grid" style="grid-template-columns: 1fr;">
        <div class="form-field">
          <label>1. Nguồn dữ liệu chính</label>
          <select id="genSourceMode">
            <option value="kctc_prefer">Ưu tiên Debit KCTC (đã có sẵn CBM, Pallet gộp, Label, Stevedoring)</option>
            <option value="kctc_fol_sku">Lấy CBM/Pallet/Label từ KCTC, nhưng lấy SKU &amp; GW theo Following</option>
            <option value="following_direct">Đẩy trực tiếp từ Following + mở bảng nhập nhanh CBM</option>
          </select>
        </div>
        <div class="form-field">
          <label>2. Xử lý phí Label &amp; Stevedoring (khi lấy từ KCTC)</label>
          <select id="genExtraFeeMode">
            <option value="from_kctc">Tự động bật theo các lô KCTC đã charge</option>
            <option value="from_note">Bật theo KCTC + gợi ý thêm từ Ghi chú Following ("bốc xếp", "dán tem")</option>
          </select>
        </div>
        <div class="form-field">
          <label>3. Đồng bộ phần Incoming &amp; Storage</label>
          <label style="display:flex;align-items:center;gap:8px;font-weight:500;cursor:pointer;">
            <input type="checkbox" id="genSyncIncoming" checked />
            Kéo thêm các lô Nhập trong kỳ từ KCTC / Following (nếu có) và tồn đầu kỳ Storage
          </label>
        </div>
      </div>
    `;
    const footer = `
      <button class="btn btn-outline btn-sm" id="genCancelBtn">Hủy</button>
      <button class="btn btn-primary btn-sm" id="genConfirmBtn">Tiếp tục</button>
    `;
    const close = openModal(`Tự động tạo Debit Note ${state.customer.code} (USD)`, body, footer);
    document.getElementById('genCancelBtn').onclick = close;
    document.getElementById('genConfirmBtn').onclick = () => {
      const srcMode = document.getElementById('genSourceMode').value;
      if (srcMode === 'following_direct') { close(); openFollowingToNishiModal(); return; }

      const extraMode = document.getElementById('genExtraFeeMode').value;
      const syncIn = document.getElementById('genSyncIncoming').checked;

      const folMap = new Map();
      state.following.outgoing.forEach(r => { const k = Calc.normInv(r.invoice); if (k) folMap.set(k, r); });

      state.nishi.outgoing = state.kctc.outgoing.map((k, i) => {
        const f = folMap.get(Calc.normInv(k.invoice));
        const noteLow = f ? String(f.note || '').toLowerCase() : '';
        const useFolSkuGw = srcMode === 'kctc_fol_sku' && f;
        const hasStev = k.hasStevedoring || (extraMode === 'from_note' && noteLow.includes('bốc xếp'));
        let lblQty = Calc.num(k.labelQty);
        if (extraMode === 'from_note' && lblQty === 0 && !String(k.mergedNote || '').startsWith('↳') && (noteLow.includes('dán tem') || noteLow.includes('tem phụ'))) {
          lblQty = Math.max(1, Calc.num(f.packages));
        }
        return {
          id: Defaults.uid('no'), stt: i + 1, dateOut: useFolSkuGw ? f.dateOut : k.dateOut,
          invoice: k.invoice, cds: Calc.num(k.cds) || 1, remark: '', pallet: Calc.num(k.pallet),
          drum: 0, palletUnpack: 0, sku: useFolSkuGw ? Calc.num(f.sku) : Calc.num(k.sku),
          gw: useFolSkuGw ? Calc.num(f.gw) : Calc.num(k.gw), cbm: Calc.num(k.cbm),
          liquidationCds: Calc.num(k.liquidationCds), hasStevedoring: hasStev,
          serviceChargeUsd: Calc.num(k.serviceChargeUsd), labelQty: lblQty,
          palletKctc: Calc.num(k.palletKctc) || (f ? Calc.num(f.palletKctc) : 0),
          palletizeQty: Calc.num(k.pallet), customFees: {}
        };
      });

      if (syncIn) {
        if (state.kctc.incoming.length > 0) {
          state.nishi.incoming = state.kctc.incoming.map(ki => ({
            id: Defaults.uid('ni'), dateIn: ki.dateIn, invoice: ki.invoice, blNo: ki.blNo,
            contractNo: ki.contractNo || state.meta.contractNo, cds: (Calc.num(ki.cds45) + Calc.num(ki.cds20)) || 1,
            pallet: Calc.num(ki.pallet), cont20: Calc.num(ki.cont20), cont40: Calc.num(ki.cont40),
            kgs: Calc.num(ki.kgs), cbm: Calc.num(ki.cbm), palletizeQty: 0, hasChecking: true,
            hasStevedoring: !!ki.hasStevedoring, hasLiftOff: false, hasHandling: !!ki.hasHandling,
            serviceChargeUsd: 0, hasTransport: (Calc.num(ki.cont20) + Calc.num(ki.cont40)) > 0,
            transportOverrideUsd: 0, localChargeUsd: 0, demUsd: 0, liftOnTermUsd: 0, liftOffTermUsd: 0, customFees: {}
          }));
        } else {
          const folInPeriod = state.following.incoming.filter(fi => Calc.isDateInPeriod(fi.dateIn, state.meta));
          state.nishi.incoming = folInPeriod.map(fi => ({
            id: Defaults.uid('ni'), dateIn: fi.dateIn, invoice: fi.invoice, blNo: fi.blNo,
            contractNo: fi.contractNo || state.meta.contractNo, cds: 1, pallet: Calc.num(fi.palletIn),
            cont20: Calc.num(fi.cont20), cont40: Calc.num(fi.cont40), kgs: Calc.num(fi.kgs), cbm: Calc.num(fi.cbm),
            palletizeQty: 0, hasChecking: true, hasStevedoring: false, hasLiftOff: false, hasHandling: false,
            serviceChargeUsd: 0, hasTransport: (Calc.num(fi.cont20) + Calc.num(fi.cont40)) > 0,
            transportOverrideUsd: 0, localChargeUsd: 0, demUsd: 0, liftOnTermUsd: 0, liftOffTermUsd: 0, customFees: {}
          }));
        }
        if (Calc.num(state.kctc.storage.openingBalance) > 0) {
          state.nishi.storage.openingBalance = Calc.num(state.kctc.storage.openingBalance);
        }
      }

      saveStore();
      close();
      ui.mainTab = 'nishi';
      ui.nishiSub = 'out';
      render();
      toast(`Đã tạo Debit Note gồm ${state.nishi.outgoing.length} lô Xuất & ${state.nishi.incoming.length} lô Nhập.`, 'success');
    };
  }

  // ==================== TARIFF MODALS ====================
  function openAddTariffModal() {
    const state = getState();
    const body = `
      <div class="form-grid">
        <div class="form-field">
          <label>Nhóm chi phí</label>
          <select id="newTariffGroup">
            <option value="outgoing">1. Outgoing (Phí xuất kho)</option>
            <option value="incoming">2. Incoming (Phí nhập kho)</option>
            <option value="storage">3. Storage (Phí lưu kho / cố định tháng)</option>
          </select>
        </div>
        <div class="form-field">
          <label>Cách tính (áp dụng cho Outgoing / Incoming)</label>
          <select id="newTariffMode">
            <option value="manual">Nhập số lượng tay theo từng lô (SL × Đơn giá)</option>
            <option value="per_shipment">Cố định mỗi lô / D-O (1 × Đơn giá)</option>
            <option value="per_cds">Theo số tờ khai (CDS × Đơn giá)</option>
            <option value="per_sku">Theo số dòng hàng (SKU × Đơn giá)</option>
            <option value="per_pallet">Theo số Pallet (Pallet × Đơn giá)</option>
            <option value="per_ton">Theo trọng lượng (GW/1000 × Đơn giá)</option>
            <option value="per_cbm">Theo thể tích (CBM × Đơn giá)</option>
          </select>
        </div>
        <div class="form-field" style="grid-column:1/-1">
          <label>Tên chi phí *</label>
          <input type="text" id="newTariffName" placeholder="VD: Fumigation fee, Phí chụp ảnh kiểm hàng..." />
        </div>
        <div class="form-field"><label>Đơn vị tính (ĐVT)</label><input type="text" id="newTariffUnit" value="USD / Lô" /></div>
        <div class="form-field"><label>Giá KCTC (USD)</label><input type="number" step="0.1" id="newTariffKctc" placeholder="0" /></div>
        <div class="form-field"><label>Giá KONOIKE thu khách (USD)</label><input type="number" step="0.1" id="newTariffKn" value="0" /></div>
        <div class="form-field" style="grid-column:1/-1"><label>Ghi chú / Quy tắc</label><input type="text" id="newTariffNote" /></div>
      </div>
    `;
    const close = openModal('Thêm hạng mục chi phí mới', body, '<button class="btn btn-outline btn-sm" id="ntCancel">Hủy</button><button class="btn btn-primary btn-sm" id="ntSave">+ Thêm vào bảng giá</button>');
    document.getElementById('ntCancel').onclick = close;
    document.getElementById('ntSave').onclick = () => {
      const name = document.getElementById('newTariffName').value.trim();
      if (!name) { toast('Vui lòng nhập Tên chi phí.', 'warn'); return; }
      const group = document.getElementById('newTariffGroup').value;
      const calcMode = group === 'storage' ? 'monthly_flat' : document.getElementById('newTariffMode').value;
      const unit = document.getElementById('newTariffUnit').value.trim() || 'USD';
      const kctcRaw = document.getElementById('newTariffKctc').value;
      state.tariffItems.push({
        id: Defaults.uid('tc'), group, name, unit, kctcKey: null, knKey: null,
        kctcPrice: kctcRaw === '' ? null : Calc.num(kctcRaw),
        konoikePrice: Calc.num(document.getElementById('newTariffKn').value),
        note: document.getElementById('newTariffNote').value.trim(),
        isCore: false, enabled: true, calcMode
      });
      const order = { outgoing: 1, incoming: 2, storage: 3 };
      state.tariffItems.sort((a, b) => (order[a.group] || 9) - (order[b.group] || 9));
      Defaults.syncRatesFromTariff(state.customer);
      saveStore(); close(); render();
      toast(`Đã thêm chi phí "${name}".`, 'success');
    };
  }

  function openTariffImportPreview(res) {
    const state = getState();
    const groupName = { outgoing: 'Outgoing (Xuất)', incoming: 'Incoming (Nhập)', storage: 'Storage (Lưu kho)' };
    const body = `
      <div class="alert-banner info"><span>${esc(res.summary)}</span></div>
      <div class="table-wrap" style="max-height:50vh">
        <table class="data-table">
          <thead><tr><th>Trạng thái</th><th>Nhóm (tự xếp)</th><th>Tên chi phí</th><th>ĐVT</th><th class="th-num">KCTC ($)</th><th class="th-num">KONOIKE ($)</th></tr></thead>
          <tbody>
            ${res.preview.map(p => `
              <tr>
                <td><span class="badge ${p.action === 'Cập nhật' ? 'badge-info' : 'badge-ok'}">${esc(p.action)}</span></td>
                <td>${esc(groupName[p.group] || p.group)}</td>
                <td class="fw-bold">${esc(p.name)}</td>
                <td class="muted">${esc(p.unit)}</td>
                <td class="td-num">${p.kctcPrice !== null && p.kctcPrice !== undefined ? Calc.fmtUSD(p.kctcPrice) : '—'}</td>
                <td class="td-num fw-bold">${p.konoikePrice !== null && p.konoikePrice !== undefined ? Calc.fmtUSD(p.konoikePrice) : '—'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
    const close = openModal('Xem trước file Bảng giá đã tự động sắp xếp', body, '<button class="btn btn-outline btn-sm" id="tiCancel">Hủy</button><button class="btn btn-success btn-sm" id="tiApply">✓ Áp dụng bảng giá</button>', true);
    document.getElementById('tiCancel').onclick = close;
    document.getElementById('tiApply').onclick = () => {
      state.customer.tariffItems = res.items;
      Defaults.syncRatesFromTariff(state.customer);
      saveStore(); close(); ui.mainTab = 'tariff'; render();
      toast(res.summary, 'success');
    };
  }

  // ==================== RENDER TAB 1: FOLLOWING (+ VERTICAL CDS + PERIODS OVERVIEW) ====================
  function renderFollowingTab() {
    const state = getState();
    const range = Calc.getPeriodRange(state.meta);
    const inPeriodIn = state.following.incoming.filter(r => Calc.isDateInPeriod(r.dateIn, state.meta));
    const inPeriodOut = state.following.outgoing.filter(r => Calc.isDateInPeriod(r.dateOut, state.meta));
    const outDone = inPeriodOut.filter(r => String(r.status || 'Done').toLowerCase() === 'done');
    const outPending = inPeriodOut.filter(r => String(r.status || '').toLowerCase() === 'pending');

    const kgIn = inPeriodIn.reduce((s, r) => s + Calc.num(r.kgs), 0);
    const kgOutDone = outDone.reduce((s, r) => s + Calc.num(r.gw), 0);
    const plKctc = inPeriodOut.reduce((s, r) => s + Calc.num(r.palletKctc), 0);
    const periodSummaries = Calc.getCustomerPeriodSummaries(state.customer);

    let html = `
      <div class="import-strip" data-dropzone="following">
        <div class="import-strip-info">
          <div class="import-strip-icon">📋</div>
          <div>
            <strong>File Following — ${esc(state.meta.customerName)} (Chu kỳ ${range.fromVN} → ${range.toVN})</strong>
            <div class="muted">Import file Following (.xlsx) chứa nhiều tháng — chọn bất kỳ kỳ nào ở trên là tự lọc đúng kỳ đó, hoặc bấm <strong>Chuyển sang Debit</strong> ngay!</div>
          </div>
        </div>
        <div class="import-strip-actions">
          <button class="btn btn-primary btn-sm" id="btnImportFollowing">Import file Following</button>
          ${state.customer.profileType === 'vikhong'
            ? `<button class="btn btn-success btn-sm" id="btnFollowingToNishi">→ Xem 2 NCC (KCTC + NASA)</button>`
            : `<button class="btn btn-success btn-sm" id="btnFollowingToNishi">⚡ Chuyển sang Debit (nhập CBM)</button>`
          }
          <button class="btn btn-outline btn-sm" id="btnExportFollowing">Xuất Excel Following</button>
          ${ui.followingSub !== 'periods' ? `<button class="btn btn-accent btn-sm" id="btnAddFollowingRow">+ Thêm dòng ${ui.followingSub === 'out' ? 'Xuất' : 'Nhập'}</button>` : ''}
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-label">Lô nhập (${range.fromVN}–${range.toVN})</span>
          <span class="kpi-value">${inPeriodIn.length} lô</span>
          <span class="kpi-sub">${Calc.fmtNum(kgIn)} kg • Tổng kho: ${state.following.incoming.length} lô</span>
        </div>
        <div class="kpi-card green">
          <span class="kpi-label">Lô xuất Done kỳ này</span>
          <span class="kpi-value">${outDone.length} lô</span>
          <span class="kpi-sub">${Calc.fmtNum(kgOutDone)} kg đã xuất</span>
        </div>
        <div class="kpi-card amber">
          <span class="kpi-label">Lô chờ xuất (Pending)</span>
          <span class="kpi-value">${outPending.length} lô</span>
          <span class="kpi-sub">Trong kỳ ${range.period}</span>
        </div>
        <div class="kpi-card sky">
          <span class="kpi-label">Pallet KCTC trong kỳ</span>
          <span class="kpi-value">${plKctc} PL</span>
          <span class="kpi-sub">Tồn chốt kỳ: ${state.following.palletBalanceByPeriod[range.billingKey] ?? '—'} PL</span>
        </div>
      </div>

      <div class="card">
        <div class="sub-tabs">
          <div class="sub-tab-group">
            <button class="sub-tab ${ui.followingSub === 'out' ? 'active' : ''}" data-fol-sub="out">Sheet XUẤT (${state.following.outgoing.length})</button>
            <button class="sub-tab ${ui.followingSub === 'in' ? 'active' : ''}" data-fol-sub="in">Sheet NHẬP (${state.following.incoming.length})</button>
            <button class="sub-tab ${ui.followingSub === 'periods' ? 'active' : ''}" data-fol-sub="periods">📊 Tổng quan các kỳ (${periodSummaries.filter(p => p.hasAnyData).length})</button>
          </div>
          ${ui.followingSub !== 'periods' ? `
            <div class="toolbar-right">
              <select class="filter-select" id="folScopeFilter">
                <option value="period" ${ui.followingScope === 'period' ? 'selected' : ''}>Chỉ kỳ ${range.fromVN} → ${range.toVN}</option>
                <option value="all" ${ui.followingScope === 'all' ? 'selected' : ''}>Xem toàn bộ các kỳ</option>
              </select>
              ${ui.followingSub === 'out' ? `
                <select class="filter-select" id="folStatusFilter">
                  <option value="all" ${ui.followingStatus === 'all' ? 'selected' : ''}>Tất cả trạng thái</option>
                  <option value="Done" ${ui.followingStatus === 'Done' ? 'selected' : ''}>Chỉ Done</option>
                  <option value="Pending" ${ui.followingStatus === 'Pending' ? 'selected' : ''}>Chỉ Pending</option>
                </select>
              ` : ''}
              <input type="text" class="search-input" id="folSearchInput" placeholder="Tìm Invoice, điểm giao, biển số, tờ khai..." value="${esc(ui.followingSearch)}" />
            </div>
          ` : `
            <div class="toolbar-right">
              <select class="filter-select" id="addPeriodSelect">
                ${Calc.buildPeriodOptions(2024, 2028).map(o => `<option value="${o.value}" ${o.value === state.meta.cycleStartMonth ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
              </select>
              <button class="btn btn-primary btn-sm" id="btnJumpAddPeriod">+ Mở / Thêm dữ liệu kỳ này</button>
            </div>
          `}
        </div>
    `;

    if (ui.followingSub === 'out') {
      const q = ui.followingSearch.trim().toLowerCase();
      const filtered = state.following.outgoing.filter(r => {
        if (ui.followingScope === 'period' && !Calc.isDateInPeriod(r.dateOut, state.meta)) return false;
        if (ui.followingStatus !== 'all' && String(r.status || 'Done').toLowerCase() !== ui.followingStatus.toLowerCase()) return false;
        if (q && !`${r.invoice} ${r.deliveryPoint} ${r.truckNo} ${r.note} ${r.dateOut}`.toLowerCase().includes(q)) return false;
        return true;
      });
      const sumSku = filtered.reduce((s, r) => s + Calc.num(r.sku), 0);
      const sumGw = filtered.reduce((s, r) => s + Calc.num(r.gw), 0);
      const sumCbm = filtered.reduce((s, r) => s + Calc.num(r.cbm), 0);
      const sumPlFull = filtered.reduce((s, r) => s + Calc.num(r.palletFull), 0);
      const sumPlKctc = filtered.reduce((s, r) => s + Calc.num(r.palletKctc), 0);
      const sumPkg = filtered.reduce((s, r) => s + Calc.num(r.packages), 0);

      html += `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th class="th-center">#</th><th>Ngày xuất</th><th>Số Invoice / D-O</th>
                <th class="th-num">PL nguyên</th><th class="th-num">PL KCTC</th><th class="th-num">SKU</th>
                <th class="th-num">GW (kg)</th><th class="th-num">CBM</th><th class="th-num">Số kiện</th>
                <th>ĐVT</th><th>Biển số xe</th><th>Điểm giao</th><th>Trạng thái</th><th>Ghi chú</th><th class="th-center">Xóa</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length === 0 ? `<tr><td colspan="15" class="text-center muted" style="padding:28px">Chưa có dòng xuất nào trong chu kỳ ${range.fromVN} → ${range.toVN}.</td></tr>` : filtered.map((r, idx) => `
                <tr class="${String(r.status).toLowerCase() === 'pending' ? 'row-pending' : ''}">
                  <td class="td-center muted">${idx + 1}</td>
                  <td><input type="date" class="cell-input w-md" data-fol-out="${r.id}" data-field="dateOut" value="${esc(r.dateOut)}" /></td>
                  <td><input type="text" class="cell-input w-md fw-bold" data-fol-out="${r.id}" data-field="invoice" value="${esc(r.invoice)}" /></td>
                  <td><input type="number" class="cell-input num w-xs" data-fol-out="${r.id}" data-field="palletFull" value="${r.palletFull || ''}" /></td>
                  <td><input type="number" class="cell-input num w-xs" data-fol-out="${r.id}" data-field="palletKctc" value="${r.palletKctc || ''}" /></td>
                  <td><input type="number" class="cell-input num w-xs" data-fol-out="${r.id}" data-field="sku" value="${r.sku}" /></td>
                  <td><input type="number" step="0.01" class="cell-input num w-sm" data-fol-out="${r.id}" data-field="gw" value="${r.gw}" /></td>
                  <td><input type="number" step="0.001" class="cell-input num w-sm" data-fol-out="${r.id}" data-field="cbm" value="${r.cbm || ''}" placeholder="0.000" /></td>
                  <td><input type="number" class="cell-input num w-xs" data-fol-out="${r.id}" data-field="packages" value="${r.packages || ''}" /></td>
                  <td><input type="text" class="cell-input w-xs" data-fol-out="${r.id}" data-field="unit" value="${esc(r.unit)}" /></td>
                  <td><input type="text" class="cell-input w-md" data-fol-out="${r.id}" data-field="truckNo" value="${esc(r.truckNo)}" /></td>
                  <td><input type="text" class="cell-input w-lg" data-fol-out="${r.id}" data-field="deliveryPoint" value="${esc(r.deliveryPoint)}" /></td>
                  <td>
                    <select class="cell-input w-sm" data-fol-out="${r.id}" data-field="status">
                      <option value="Done" ${r.status !== 'Pending' ? 'selected' : ''}>Done</option>
                      <option value="Pending" ${r.status === 'Pending' ? 'selected' : ''}>Pending</option>
                    </select>
                  </td>
                  <td><input type="text" class="cell-input w-xl" data-fol-out="${r.id}" data-field="note" value="${esc(r.note)}" /></td>
                  <td class="td-center"><button class="btn btn-ghost btn-xs" data-del-fol-out="${r.id}">✕</button></td>
                </tr>
              `).join('')}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="3">TỔNG CỘNG (${filtered.length} dòng)</td>
                <td class="td-num">${sumPlFull}</td><td class="td-num">${sumPlKctc}</td><td class="td-num">${sumSku}</td>
                <td class="td-num">${Calc.fmtNum(sumGw)}</td><td class="td-num">${Calc.fmtNum(sumCbm, 3)}</td><td class="td-num">${sumPkg}</td>
                <td colspan="6"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      `;
    } else if (ui.followingSub === 'in') {
      const q = ui.followingSearch.trim().toLowerCase();
      const filtered = state.following.incoming.filter(r => {
        if (ui.followingScope === 'period' && !Calc.isDateInPeriod(r.dateIn, state.meta)) return false;
        if (q && !`${r.lotCode} ${r.invoice} ${r.blNo} ${r.cdsNo} ${r.remark} ${r.note}`.toLowerCase().includes(q)) return false;
        return true;
      });
      const sumPl = filtered.reduce((s, r) => s + Calc.num(r.palletIn), 0);
      const sumKg = filtered.reduce((s, r) => s + Calc.num(r.kgs), 0);
      const sumCbm = filtered.reduce((s, r) => s + Calc.num(r.cbm), 0);

      html += `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th class="th-center">#</th><th>Mã lô</th><th>Ngày nhập</th><th>Số Invoice</th>
                <th>Số B/L</th><th>Hợp đồng</th><th>Số tờ khai nhập (CDS — hàng dọc)</th>
                <th class="th-num">Cont 20'</th><th class="th-num">Cont 40'</th>
                <th class="th-num">Pallet nhập</th><th class="th-num">KGS</th><th class="th-num">CBM</th>
                <th>Tuyến / Xe nhập</th><th>Ghi chú</th><th class="th-center">Xóa</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length === 0 ? `<tr><td colspan="15" class="text-center muted" style="padding:28px">Không có lô nhập trong chu kỳ ${range.fromVN} → ${range.toVN} (chọn <strong>Xem toàn bộ các kỳ</strong> để xem tất cả lô nhập).</td></tr>` : filtered.map((r, idx) => {
                const cdsVert = formatCdsVertical(r.cdsNo);
                const cdsLines = cdsVert ? cdsVert.split('\n').filter(Boolean) : [];
                const rowsCount = Math.min(12, Math.max(2, cdsLines.length));
                return `
                  <tr>
                    <td class="td-center muted" style="vertical-align:top;padding-top:10px">${idx + 1}</td>
                    <td style="vertical-align:top"><input type="text" class="cell-input w-sm" data-fol-in="${r.id}" data-field="lotCode" value="${esc(r.lotCode)}" /></td>
                    <td style="vertical-align:top"><input type="date" class="cell-input w-md" data-fol-in="${r.id}" data-field="dateIn" value="${esc(r.dateIn)}" /></td>
                    <td style="vertical-align:top"><input type="text" class="cell-input w-md fw-bold" data-fol-in="${r.id}" data-field="invoice" value="${esc(r.invoice)}" /></td>
                    <td style="vertical-align:top"><input type="text" class="cell-input w-md" data-fol-in="${r.id}" data-field="blNo" value="${esc(r.blNo)}" /></td>
                    <td style="vertical-align:top"><input type="text" class="cell-input w-md" data-fol-in="${r.id}" data-field="contractNo" value="${esc(r.contractNo)}" /></td>
                    <td style="vertical-align:top">
                      <div class="cds-cell-wrap">
                        <textarea class="cds-textarea" rows="${rowsCount}" data-fol-in="${r.id}" data-field="cdsNo" placeholder="Mỗi số tờ khai 1 dòng...">${esc(cdsVert)}</textarea>
                        <div class="cds-meta-row">
                          <span class="badge ${cdsLines.length > 1 ? 'badge-info' : 'badge-muted'}">${cdsLines.length} tờ khai</span>
                          <span class="muted">Enter để xuống dòng</span>
                        </div>
                      </div>
                    </td>
                    <td style="vertical-align:top"><input type="number" class="cell-input num w-xs" data-fol-in="${r.id}" data-field="cont20" value="${r.cont20 || ''}" /></td>
                    <td style="vertical-align:top"><input type="number" class="cell-input num w-xs" data-fol-in="${r.id}" data-field="cont40" value="${r.cont40 || ''}" /></td>
                    <td style="vertical-align:top"><input type="number" class="cell-input num w-xs" data-fol-in="${r.id}" data-field="palletIn" value="${r.palletIn}" /></td>
                    <td style="vertical-align:top"><input type="number" step="0.01" class="cell-input num w-sm" data-fol-in="${r.id}" data-field="kgs" value="${r.kgs}" /></td>
                    <td style="vertical-align:top"><input type="number" step="0.001" class="cell-input num w-sm" data-fol-in="${r.id}" data-field="cbm" value="${r.cbm}" /></td>
                    <td style="vertical-align:top"><textarea class="cds-textarea" style="font-family:inherit;white-space:pre-wrap;min-width:190px" rows="2" data-fol-in="${r.id}" data-field="remark">${esc(r.remark)}</textarea></td>
                    <td style="vertical-align:top"><input type="text" class="cell-input w-lg" data-fol-in="${r.id}" data-field="note" value="${esc(r.note)}" /></td>
                    <td class="td-center" style="vertical-align:top"><button class="btn btn-ghost btn-xs" data-del-fol-in="${r.id}">✕</button></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="9">TỔNG CỘNG (${filtered.length} lô nhập)</td>
                <td class="td-num">${sumPl}</td><td class="td-num">${Calc.fmtNum(sumKg)}</td><td class="td-num">${Calc.fmtNum(sumCbm, 3)}</td>
                <td colspan="3"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      `;
    } else {
      // Multi-Period Overview & Comparison Table!
      const rows = periodSummaries;
      const isVk = state.customer.profileType === 'vikhong';
      html += `
        <div class="card-body">
          <div class="alert-banner info">
            <span>Mỗi kỳ chốt (<strong>26 tháng trước → 25 tháng này</strong>) được lưu trữ độc lập. Bạn có thể chọn bất kỳ kỳ nào để nhập/import thêm mà không ảnh hưởng các kỳ khác!</span>
          </div>
          <div class="table-wrap no-max-h">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Kỳ</th>
                  <th>Chu kỳ (26 → 25)</th>
                  <th class="th-num">Lô nhập</th>
                  <th class="th-num">Lô xuất</th>
                  <th class="th-num th-kctc">KCTC (VND)</th>
                  ${isVk ? `<th class="th-num" style="background:#0369a1">NASA (VND)</th>` : `<th class="th-num">Pending</th>`}
                  <th class="th-num">${isVk ? 'Debit Vi Khổng (VND)' : `Debit ${esc(state.customer.code)} (USD)`}</th>
                  <th class="th-num th-fee">${isVk ? 'Lãi trước VAT (VND)' : 'Lãi trước VAT (USD)'}</th>
                  <th class="th-center">Mở kỳ</th>
                </tr>
              </thead>
              <tbody>
                ${rows.map(p => {
                  const isAct = state.meta.periodMode === 'cycle' && state.meta.cycleStartMonth === p.cycleStart;
                  return `
                    <tr style="${isAct ? 'background:#eff6ff' : ''}">
                      <td class="fw-bold">
                        ${isAct ? '<span class="badge badge-info">Đang xem</span> ' : ''}
                        T${p.range.period}
                      </td>
                      <td style="white-space:nowrap">${p.range.fromVN} → ${p.range.toVN}</td>
                      <td class="td-num">${p.folInCount || '—'}</td>
                      <td class="td-num fw-bold">${p.folOutDoneCount || '—'}</td>
                      <td class="td-num">${p.kctcVnd > 0 ? Calc.fmtVND(p.kctcVnd) + ' ₫' : '<span class="muted">Chưa có</span>'}</td>
                      ${isVk
                        ? `<td class="td-num">${p.nasaVnd > 0 ? Calc.fmtVND(p.nasaVnd) + ' ₫' : '<span class="muted">Chưa có</span>'}</td>`
                        : `<td class="td-num">${p.folOutPendingCount ? `<span class="badge badge-warn">${p.folOutPendingCount}</span>` : '—'}</td>`
                      }
                      <td class="td-num fw-bold" style="color:${isVk ? '#065f46' : 'var(--navy-700)'}">
                        ${isVk
                          ? (p.clientVnd > 0 ? Calc.fmtVND(p.clientVnd) + ' ₫' : '<span class="muted">Chưa lập</span>')
                          : (p.nishiUsd > 0 ? '$' + Calc.fmtUSD(p.nishiUsd) : '<span class="muted">Chưa lập</span>')
                        }
                      </td>
                      <td class="td-num">
                        ${isVk
                          ? (p.profitPreVatVnd !== null
                            ? `<span class="${p.profitPreVatVnd >= 0 ? 'profit-positive' : 'profit-negative'}">${p.profitPreVatVnd >= 0 ? '+' : ''}${Calc.fmtVND(p.profitPreVatVnd)} ₫</span>`
                            : '<span class="muted">—</span>')
                          : (p.profitPreVatUsd !== null
                            ? `<span class="${p.profitPreVatUsd >= 0 ? 'profit-positive' : 'profit-negative'}">${p.profitPreVatUsd >= 0 ? '+' : ''}\$${Calc.fmtUSD(p.profitPreVatUsd)}</span>`
                            : '<span class="muted">—</span>')
                        }
                      </td>
                      <td class="td-center">
                        <button class="btn ${isAct ? 'btn-outline' : 'btn-primary'} btn-xs" data-jump-period="${p.cycleStart}">
                          ${isAct ? 'Đang mở' : 'Xem kỳ này →'}
                        </button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    html += `</div>`;
    return html;
  }

  // ==================== RENDER TAB 2: DEBIT KCTC & RECONCILIATION ====================
  function renderKctcTab() {
    const state = getState();
    const sum = Calc.calcKctcSummary(state);
    const recon = Calc.reconcileFollowingAndKctc(state);
    const ex = Calc.num(state.meta.exRate) || 26080;
    const rK = state.rates.kctc;
    const range = Calc.getPeriodRange(state.meta);

    let html = `
      <div class="import-strip" data-dropzone="kctc">
        <div class="import-strip-info">
          <div class="import-strip-icon" style="background:#fef3c7;color:#b45309;">🏭</div>
          <div>
            <strong>Debit KCTC (VND) — Kỳ ${range.period} (${range.fromVN} → ${range.toVN})</strong>
            <div class="muted">Dữ liệu KCTC lưu riêng cho từng kỳ. Import file Debit KCTC (.xlsx) để tự gỡ ô gộp &amp; đối chiếu 2 chiều với Following.</div>
          </div>
        </div>
        <div class="import-strip-actions">
          <button class="btn btn-warning btn-sm" id="btnImportKctc">Import file Debit KCTC</button>
          <button class="btn btn-outline btn-sm" id="btnExportKctc">Xuất Excel KCTC</button>
          <button class="btn btn-success btn-sm" id="btnSyncToNishi">→ Tạo Debit ${esc(state.customer.code)} từ KCTC</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card amber">
          <span class="kpi-label">Outgoing KCTC (Kỳ ${range.period})</span>
          <span class="kpi-value">${Calc.fmtVND(sum.outgoingTotal)} ₫</span>
          <span class="kpi-sub">≈ \$${Calc.fmtUSD(sum.usd.outgoing)} • ${state.kctc.outgoing.length} D/O • ${sum.outSums.pallet} PL</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Storage KCTC (+${rK.storageMgmtPct}% Mgmt)</span>
          <span class="kpi-value">${Calc.fmtVND(sum.storageTotal)} ₫</span>
          <span class="kpi-sub">≈ \$${Calc.fmtUSD(sum.usd.storage)} (${rK.storageAreaM2}m² × \$${rK.storageRateM2})</span>
        </div>
        <div class="kpi-card violet">
          <span class="kpi-label">Tổng KCTC (Gồm VAT ${state.meta.vatRate}%)</span>
          <span class="kpi-value">${Calc.fmtVND(sum.grandTotal)} ₫</span>
          <span class="kpi-sub">Trước thuế: ${Calc.fmtVND(sum.preVat)} ₫ (≈ \$${Calc.fmtUSD(sum.usd.preVat)})</span>
        </div>
        <div class="kpi-card ${recon.stats.error + recon.stats.warn > 0 ? 'rose' : 'green'}">
          <span class="kpi-label">Đối chiếu Following ↔ KCTC</span>
          <span class="kpi-value">${recon.stats.ok}/${recon.stats.total} khớp</span>
          <span class="kpi-sub">${recon.stats.error} thiếu/thừa • ${recon.stats.warn} lệch SKU/GW/Ngày • ${recon.stats.info} lưu ý note</span>
        </div>
      </div>

      <div class="card">
        <div class="sub-tabs">
          <div class="sub-tab-group">
            <button class="sub-tab ${ui.kctcSub === 'reconcile' ? 'active' : ''}" data-kctc-sub="reconcile">
              Đối chiếu Following ↔ KCTC
              ${recon.stats.error + recon.stats.warn > 0 ? `<span class="badge badge-err">${recon.stats.error + recon.stats.warn}</span>` : `<span class="badge badge-ok">Khớp</span>`}
            </button>
            <button class="sub-tab ${ui.kctcSub === 'out' ? 'active' : ''}" data-kctc-sub="out">Outgoing KCTC (${state.kctc.outgoing.length})</button>
            <button class="sub-tab ${ui.kctcSub === 'in' ? 'active' : ''}" data-kctc-sub="in">Incoming KCTC (${state.kctc.incoming.length})</button>
            <button class="sub-tab ${ui.kctcSub === 'storage' ? 'active' : ''}" data-kctc-sub="storage">Storage &amp; Tổng hợp KCTC</button>
          </div>
          <div class="toolbar-right">
            ${ui.kctcSub === 'reconcile' ? `
              <select class="filter-select" id="reconcileFilter">
                <option value="all" ${ui.reconcileFilter === 'all' ? 'selected' : ''}>Tất cả (${recon.stats.total})</option>
                <option value="issues" ${ui.reconcileFilter === 'issues' ? 'selected' : ''}>Chỉ dòng có lệch / lưu ý (${recon.stats.error + recon.stats.warn + recon.stats.info})</option>
                <option value="ok" ${ui.reconcileFilter === 'ok' ? 'selected' : ''}>Chỉ dòng khớp hoàn toàn (${recon.stats.ok})</option>
              </select>
            ` : ''}
            ${ui.kctcSub === 'out' ? `<button class="btn btn-accent btn-sm" id="btnAddKctcOut">+ Thêm D/O KCTC</button>` : ''}
            ${ui.kctcSub === 'in' ? `<button class="btn btn-accent btn-sm" id="btnAddKctcIn">+ Thêm lô Nhập KCTC</button>` : ''}
            ${ui.kctcSub !== 'storage' ? `<input type="text" class="search-input" id="kctcSearchInput" placeholder="Tìm số Invoice / D-O..." value="${esc(ui.kctcSearch)}" />` : ''}
          </div>
        </div>
    `;

    const q = ui.kctcSearch.trim().toLowerCase();

    if (ui.kctcSub === 'reconcile') {
      const items = recon.items.filter(it => {
        if (ui.reconcileFilter === 'issues' && it.status === 'ok') return false;
        if (ui.reconcileFilter === 'ok' && it.status !== 'ok') return false;
        if (q && !it.invoice.toLowerCase().includes(q) && !(it.following && String(it.following.note || '').toLowerCase().includes(q))) return false;
        return true;
      });

      html += `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th class="th-center">#</th><th>Invoice / D-O</th><th>Trạng thái đối chiếu</th>
                <th>Ngày (Fol / KCTC)</th><th class="th-num">SKU (Fol / KCTC)</th><th class="th-num">GW kg (Fol / KCTC)</th>
                <th class="th-num">PL / CBM (KCTC)</th><th>Phí phát sinh KCTC</th><th>Ghi chú Following</th>
              </tr>
            </thead>
            <tbody>
              ${items.length === 0 ? `<tr><td colspan="9" class="text-center muted" style="padding:28px">Chưa có dòng đối chiếu nào cho kỳ ${range.period}.</td></tr>` : items.map((it, idx) => {
                const f = it.following, k = it.kctc;
                const rowClass = it.status === 'error' ? 'row-error' : it.status === 'warn' ? 'row-warn' : '';
                const badges = it.issues.length === 0
                  ? `<span class="badge badge-ok">✓ Khớp</span>`
                  : it.issues.map(iss => `<span class="badge ${iss.type === 'error' ? 'badge-err' : iss.type === 'warn' ? 'badge-warn' : 'badge-info'}" style="margin:1px 2px">${esc(iss.text)}</span>`).join('');
                const kExtras = [];
                if (k) {
                  if (k.hasStevedoring) kExtras.push('<span class="badge badge-violet">Bốc xếp</span>');
                  if (Calc.num(k.labelQty) > 0) kExtras.push(`<span class="badge badge-info">${k.labelQty} tem</span>`);
                  if (Calc.num(k.palletKctc) > 0) kExtras.push(`<span class="badge badge-warn">${k.palletKctc} PL KCTC</span>`);
                  if (k.mergedNote) kExtras.push(`<span class="muted">${esc(k.mergedNote)}</span>`);
                }
                return `
                  <tr class="${rowClass}">
                    <td class="td-center muted">${idx + 1}</td>
                    <td class="fw-bold">${esc(it.invoice)}</td>
                    <td>${badges}</td>
                    <td style="white-space:nowrap"><span class="muted">F:</span> ${f ? Calc.isoToVN(f.dateOut) : '—'}<br/><span class="muted">K:</span> ${k ? Calc.isoToVN(k.dateOut) : '—'}</td>
                    <td class="td-num"><span class="muted">F:</span> ${f ? f.sku : '—'}<br/><span class="muted">K:</span> <strong>${k ? k.sku : '—'}</strong></td>
                    <td class="td-num"><span class="muted">F:</span> ${f ? Calc.fmtNum(f.gw) : '—'}<br/><span class="muted">K:</span> <strong>${k ? Calc.fmtNum(k.gw) : '—'}</strong></td>
                    <td class="td-num">${k ? `${k.pallet || 0} PL / ${Calc.fmtNum(k.cbm, 3)}` : '—'}</td>
                    <td>${kExtras.join(' ') || '<span class="muted">—</span>'}</td>
                    <td><span class="note-chip" title="${esc(f ? f.note : '')}">${esc(f ? f.note : '—')}</span></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (ui.kctcSub === 'out') {
      const filtered = state.kctc.outgoing.filter(r => !q || String(r.invoice).toLowerCase().includes(q));
      html += `
        <div class="toolbar">
          <div class="toolbar-left">
            <span class="fw-bold">${esc(Calc.getTariffName(state, 'outPeWrapRoll', 'PE Wrapping'))} cả tháng:</span>
            <input type="number" step="0.5" class="tariff-input" style="width:76px" id="kctcPeRolls" value="${state.kctc.peWrappingRolls}" />
            <span class="muted">cuộn × \$${rK.outPeWrapRoll} × ${Calc.fmtVND(ex)} = <strong style="color:var(--navy-900)">${Calc.fmtVND(sum.peWrappingVnd)} ₫</strong></span>
          </div>
          <div class="toolbar-right muted">
            Giá KCTC: Customs \$${rK.outCustoms} • LiftOn \$${rK.outLiftOnPallet}/PL • Sort \$${rK.outSortingSku}/SKU • Stev \$${rK.outStevedoring}/T • Label \$${rK.outLabelRate} • PL \$${rK.outPalletCharge}
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th class="th-center th-kctc">#</th><th class="th-kctc">DATE-OUT</th><th class="th-kctc">D/O NO.</th>
                <th class="th-num th-kctc">CDS</th><th class="th-num th-kctc">PALLET</th><th class="th-num th-kctc">SKU</th>
                <th class="th-num th-kctc">GW (kg)</th><th class="th-num th-kctc">CBM</th><th class="th-center th-kctc">Bốc xếp</th>
                <th class="th-num th-kctc">Tem</th><th class="th-num th-kctc">PL KCTC</th><th class="th-num th-kctc">Liq.</th>
                <th class="th-center th-kctc">Gộp PL</th><th class="th-num th-fee">${esc(Calc.getTariffName(state, 'outCustoms', 'Customs'))}</th>
                <th class="th-num th-fee">Lift on</th><th class="th-num th-fee">Sorting</th><th class="th-num th-fee">Stev.</th>
                <th class="th-num th-fee">Label</th><th class="th-num th-fee">PL KCTC</th><th class="th-num th-fee">TỔNG (VND)</th>
                <th class="th-kctc">Ghi chú gộp</th><th class="th-center th-kctc">Xóa</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length === 0 ? `<tr><td colspan="22" class="text-center muted" style="padding:28px">Kỳ ${range.period} chưa có dữ liệu KCTC Outgoing. Import file KCTC hoặc bấm <strong>+ Thêm D/O KCTC</strong>.</td></tr>` : filtered.map((r, idx) => {
                const c = Calc.calcKctcOutgoingRow(r, state.rates, ex);
                return `
                  <tr data-kctc-row="${r.id}">
                    <td class="td-center muted">${idx + 1}</td>
                    <td><input type="date" class="cell-input w-md" data-kctc-out="${r.id}" data-field="dateOut" value="${esc(r.dateOut)}" /></td>
                    <td><input type="text" class="cell-input w-md fw-bold" data-kctc-out="${r.id}" data-field="invoice" value="${esc(r.invoice)}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-kctc-out="${r.id}" data-field="cds" value="${r.cds}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-kctc-out="${r.id}" data-field="pallet" value="${r.pallet || ''}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-kctc-out="${r.id}" data-field="sku" value="${r.sku}" /></td>
                    <td><input type="number" step="0.01" class="cell-input num w-sm" data-kctc-out="${r.id}" data-field="gw" value="${r.gw}" /></td>
                    <td><input type="number" step="0.001" class="cell-input num w-sm" data-kctc-out="${r.id}" data-field="cbm" value="${r.cbm}" /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-kctc-out="${r.id}" data-field="hasStevedoring" ${r.hasStevedoring ? 'checked' : ''} /></td>
                    <td><input type="number" class="cell-input num w-xs" data-kctc-out="${r.id}" data-field="labelQty" value="${r.labelQty || ''}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-kctc-out="${r.id}" data-field="palletKctc" value="${r.palletKctc || ''}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-kctc-out="${r.id}" data-field="liquidationCds" value="${r.liquidationCds || ''}" /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-kctc-out="${r.id}" data-field="skipLiftOn" ${r.skipLiftOn ? 'checked' : ''} /></td>
                    <td class="td-num cell-calc" data-kc-cell="customsOut">${Calc.fmtVND(c.customsOut)}</td>
                    <td class="td-num cell-calc" data-kc-cell="liftOn">${Calc.fmtVND(c.liftOn)}</td>
                    <td class="td-num cell-calc" data-kc-cell="sorting">${Calc.fmtVND(c.sorting)}</td>
                    <td class="td-num cell-calc" data-kc-cell="stevedoring">${c.stevedoring ? Calc.fmtVND(c.stevedoring) : '—'}</td>
                    <td class="td-num cell-calc" data-kc-cell="labelFee">${c.labelFee ? Calc.fmtVND(c.labelFee) : '—'}</td>
                    <td class="td-num cell-calc" data-kc-cell="palletCharge">${c.palletCharge ? Calc.fmtVND(c.palletCharge) : '—'}</td>
                    <td class="td-num cell-total" data-kc-cell="total">${Calc.fmtVND(c.total)}</td>
                    <td><input type="text" class="cell-input w-lg" data-kctc-out="${r.id}" data-field="mergedNote" value="${esc(r.mergedNote)}" /></td>
                    <td class="td-center"><button class="btn btn-ghost btn-xs" data-del-kctc-out="${r.id}">✕</button></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="3">TỔNG OUTGOING (+ PE ${Calc.fmtVND(sum.peWrappingVnd)} ₫)</td>
                <td class="td-num">${sum.outSums.cds}</td><td class="td-num">${sum.outSums.pallet}</td><td class="td-num">${sum.outSums.sku}</td>
                <td class="td-num">${Calc.fmtNum(sum.outSums.gw)}</td><td class="td-num">${Calc.fmtNum(sum.outSums.cbm, 3)}</td>
                <td colspan="5"></td>
                <td class="td-num">${Calc.fmtVND(sum.outSums.customsOut)}</td><td class="td-num">${Calc.fmtVND(sum.outSums.liftOn)}</td>
                <td class="td-num">${Calc.fmtVND(sum.outSums.sorting)}</td><td class="td-num">${Calc.fmtVND(sum.outSums.stevedoring)}</td>
                <td class="td-num">${Calc.fmtVND(sum.outSums.labelFee)}</td><td class="td-num">${Calc.fmtVND(sum.outSums.palletCharge)}</td>
                <td class="td-num">${Calc.fmtVND(sum.outgoingTotal)}</td><td colspan="2"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      `;
    } else if (ui.kctcSub === 'in') {
      html += `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th class="th-center th-kctc">#</th><th class="th-kctc">DATE-IN</th><th class="th-kctc">INVOICE</th><th class="th-kctc">B/L NO.</th>
                <th class="th-num th-kctc">CDS 45$</th><th class="th-num th-kctc">CDS 20$</th><th class="th-num th-kctc">Cont 20'</th><th class="th-num th-kctc">Cont 40'</th>
                <th class="th-num th-kctc">Pallet</th><th class="th-num th-kctc">KGS</th><th class="th-num th-kctc">CBM</th>
                <th class="th-center th-kctc">Handling</th><th class="th-center th-kctc">Bốc xếp</th>
                <th class="th-num th-kctc">Transport (₫)</th><th class="th-num th-kctc">Local/Khác (₫)</th>
                <th class="th-num th-fee">TỔNG (VND)</th><th class="th-center th-kctc">Xóa</th>
              </tr>
            </thead>
            <tbody>
              ${state.kctc.incoming.length === 0 ? `<tr><td colspan="17" class="text-center muted" style="padding:28px">Kỳ ${range.period} chưa có lô nhập KCTC.</td></tr>` : state.kctc.incoming.map((r, idx) => {
                const c = Calc.calcKctcIncomingRow(r, state.rates, ex);
                return `
                  <tr>
                    <td class="td-center muted">${idx + 1}</td>
                    <td><input type="date" class="cell-input w-md" data-kctc-in="${r.id}" data-field="dateIn" value="${esc(r.dateIn)}" /></td>
                    <td><input type="text" class="cell-input w-md fw-bold" data-kctc-in="${r.id}" data-field="invoice" value="${esc(r.invoice)}" /></td>
                    <td><input type="text" class="cell-input w-md" data-kctc-in="${r.id}" data-field="blNo" value="${esc(r.blNo)}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-kctc-in="${r.id}" data-field="cds45" value="${r.cds45 || ''}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-kctc-in="${r.id}" data-field="cds20" value="${r.cds20 || ''}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-kctc-in="${r.id}" data-field="cont20" value="${r.cont20 || ''}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-kctc-in="${r.id}" data-field="cont40" value="${r.cont40 || ''}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-kctc-in="${r.id}" data-field="pallet" value="${r.pallet || ''}" /></td>
                    <td><input type="number" step="0.01" class="cell-input num w-sm" data-kctc-in="${r.id}" data-field="kgs" value="${r.kgs || ''}" /></td>
                    <td><input type="number" step="0.001" class="cell-input num w-sm" data-kctc-in="${r.id}" data-field="cbm" value="${r.cbm || ''}" /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-kctc-in="${r.id}" data-field="hasHandling" ${r.hasHandling ? 'checked' : ''} /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-kctc-in="${r.id}" data-field="hasStevedoring" ${r.hasStevedoring ? 'checked' : ''} /></td>
                    <td><input type="number" class="cell-input num w-md" data-kctc-in="${r.id}" data-field="transportVnd" value="${r.transportVnd || ''}" /></td>
                    <td><input type="number" class="cell-input num w-md" data-kctc-in="${r.id}" data-field="localChargeVnd" value="${r.localChargeVnd || ''}" /></td>
                    <td class="td-num cell-total">${Calc.fmtVND(c.total)}</td>
                    <td class="td-center"><button class="btn btn-ghost btn-xs" data-del-kctc-in="${r.id}">✕</button></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
            <tfoot><tr><td colspan="15">TỔNG INCOMING KCTC</td><td class="td-num">${Calc.fmtVND(sum.incomingTotal)} ₫</td><td></td></tr></tfoot>
          </table>
        </div>
      `;
    } else {
      html += `
        <div class="card-body">
          <div class="two-col-equal">
            <div>
              <h3 class="mb-2" style="color:var(--navy-900)">Tổng hợp Debit Note KCTC — Kỳ ${range.period}</h3>
              <div class="form-grid mb-3">
                <div class="form-field"><label>Số Debit Note KCTC</label><input type="text" data-meta="kctcDebitNo" value="${esc(state.meta.kctcDebitNo)}" /></div>
                <div class="form-field"><label>Ngày Debit KCTC</label><input type="date" data-meta="kctcDebitDate" value="${esc(state.meta.kctcDebitDate)}" /></div>
              </div>
              <table class="data-table">
                <thead><tr><th class="th-kctc">No.</th><th class="th-kctc">Subject</th><th class="th-num th-kctc">Amount (VND)</th><th class="th-num th-kctc">Quy đổi (USD)</th></tr></thead>
                <tbody>
                  <tr><td>1</td><td><strong>INCOMING TO BWH</strong></td><td class="td-num">${Calc.fmtVND(sum.incomingTotal)}</td><td class="td-num">\$${Calc.fmtUSD(sum.usd.incoming)}</td></tr>
                  <tr><td>2</td><td><strong>OUTGOING FROM BWH</strong></td><td class="td-num">${Calc.fmtVND(sum.outgoingTotal)}</td><td class="td-num">\$${Calc.fmtUSD(sum.usd.outgoing)}</td></tr>
                  <tr><td>3</td><td><strong>STORAGE CHARGE</strong></td><td class="td-num">${Calc.fmtVND(sum.storageTotal)}</td><td class="td-num">\$${Calc.fmtUSD(sum.usd.storage)}</td></tr>
                  <tr style="background:#f8fafc"><td></td><td><strong>Total (Chưa VAT)</strong></td><td class="td-num fw-bold">${Calc.fmtVND(sum.preVat)}</td><td class="td-num fw-bold">\$${Calc.fmtUSD(sum.usd.preVat)}</td></tr>
                  <tr><td></td><td>VAT ${state.meta.vatRate}%</td><td class="td-num">${Calc.fmtVND(sum.vat)}</td><td class="td-num">\$${Calc.fmtUSD(sum.usd.vat)}</td></tr>
                  <tr style="background:#fef3c7"><td></td><td><strong>Grand Total (KCTC)</strong></td><td class="td-num fw-bold" style="font-size:14px">${Calc.fmtVND(sum.grandTotal)} ₫</td><td class="td-num fw-bold">\$${Calc.fmtUSD(sum.usd.grandTotal)}</td></tr>
                </tbody>
              </table>
            </div>
            <div>
              <h3 class="mb-2" style="color:var(--navy-900)">Chi tiết Lưu kho KCTC (Storage)</h3>
              <div class="form-grid mb-3">
                <div class="form-field" style="grid-column:1/-1">
                  <label>Cách tính phí lưu kho (Kỳ ${range.period})</label>
                  <select id="kctcStorageMode">
                    <option value="fixed_m2" ${(state.kctc.storage.mode || 'fixed_m2') === 'fixed_m2' ? 'selected' : ''}>Thuê cố định theo diện tích (m² / tháng)</option>
                    <option value="per_pallet_day" ${state.kctc.storage.mode === 'per_pallet_day' ? 'selected' : ''}>Tính theo Pallet / Ngày (áp dụng kỳ T08–T09/2026)</option>
                  </select>
                </div>
                ${state.kctc.storage.mode === 'per_pallet_day' ? `
                  <div class="form-field"><label>Đơn giá KCTC (USD / Pallet / Ngày)</label><input type="number" step="0.05" id="kctcPalletDayRate" value="${state.kctc.storage.palletDayRate !== undefined ? state.kctc.storage.palletDayRate : 0.8}" /></div>
                  <div class="form-field"><label>Tiền lưu kho cơ sở (USD — để trống sẽ tự cộng ngày)</label><input type="number" step="0.01" id="kctcStorageOverrideUsd" value="${state.kctc.storage.overrideUsd !== undefined && state.kctc.storage.overrideUsd !== null ? state.kctc.storage.overrideUsd : ''}" placeholder="Tự tính theo tồn ngày" /></div>
                ` : `
                  <div class="form-field"><label>Diện tích thuê (m²/tháng)</label><input type="number" data-rate-kctc="storageAreaM2" value="${rK.storageAreaM2}" /></div>
                  <div class="form-field"><label>Đơn giá KCTC (USD/m²/tháng)</label><input type="number" step="0.5" data-rate-kctc="storageRateM2" value="${rK.storageRateM2}" /></div>
                `}
                <div class="form-field"><label>WH Management Fee (%)</label><input type="number" step="1" data-rate-kctc="storageMgmtPct" value="${rK.storageMgmtPct}" /></div>
                <div class="form-field"><label>Phí điện / Electric (USD)</label><input type="number" step="0.01" id="kctcElectricUsd" value="${state.kctc.storage.electricUsd}" /></div>
                <div class="form-field"><label>Tồn Pallet đầu kỳ (Balance)</label><input type="number" id="kctcOpeningBal" value="${state.kctc.storage.openingBalance}" /></div>
              </div>
              <table class="data-table">
                <tbody>
                  <tr><td>${state.kctc.storage.mode === 'per_pallet_day' ? `Lưu kho theo Pallet/Ngày (\$${state.kctc.storage.palletDayRate || 0.8}/PL/ngày)` : `Normal / DG WH (${rK.storageAreaM2} m² × \$${rK.storageRateM2})`}</td><td class="td-num fw-bold">\$${Calc.fmtUSD(sum.storageUsdBase)}</td><td class="td-num">${Calc.fmtVND(sum.storageVnd)} ₫</td></tr>
                  <tr><td>Electric</td><td class="td-num">\$${Calc.fmtUSD(state.kctc.storage.electricUsd)}</td><td class="td-num">${Calc.fmtVND(sum.electricVnd)} ₫</td></tr>
                  <tr><td>WH Management Fee (${rK.storageMgmtPct}%)</td><td class="td-num">\$${Calc.fmtUSD(sum.mgmtFeeVnd / ex)}</td><td class="td-num">${Calc.fmtVND(sum.mgmtFeeVnd)} ₫</td></tr>
                  <tr style="background:#fef3c7"><td><strong>Subtotal Storage KCTC</strong></td><td class="td-num fw-bold">\$${Calc.fmtUSD(sum.usd.storage)}</td><td class="td-num fw-bold">${Calc.fmtVND(sum.storageTotal)} ₫</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }

    html += `</div>`;
    return html;
  }

  // ==================== RENDER TAB 3: CUSTOMER DEBIT NOTE (USD) ====================
  function renderNishiTab() {
    const state = getState();
    const nSum = Calc.calcNishiSummary(state);
    const kSum = Calc.calcKctcSummary(state);
    const rN = state.rates.konoike;
    const ex = Calc.num(state.meta.exRate) || 26080;
    const range = Calc.getPeriodRange(state.meta);
    const profitPreVatUsd = Calc.round(nSum.preVat - kSum.usd.preVat, 2);
    const profitMarginPct = nSum.preVat > 0 ? Calc.round((profitPreVatUsd / nSum.preVat) * 100, 1) : 0;
    const missingCbmCount = state.nishi.outgoing.filter(r => Calc.num(r.cbm) <= 0).length;
    const customOutFees = Calc.getCustomTariffItems(state, 'outgoing');
    const tName = (k, fb) => Calc.getTariffName(state, k, fb);

    let html = `
      <div class="import-strip" data-dropzone="nishi">
        <div class="import-strip-info">
          <div class="import-strip-icon" style="background:#d1fae5;color:#059669;">💼</div>
          <div>
            <strong>Debit Note ${esc(state.meta.companyName)} → ${esc(state.meta.customerName)} (Kỳ ${range.period})</strong>
            <div class="muted">Đẩy thẳng từ Following (chỉ nhập thêm CBM), đồng bộ từ KCTC, nhập tay, hoặc Import file Debit có sẵn.</div>
          </div>
        </div>
        <div class="import-strip-actions">
          <button class="btn btn-primary btn-sm" id="btnNishiFromFollowing">⚡ Đẩy từ Following (nhập CBM)</button>
          <button class="btn btn-accent btn-sm" id="btnGenNishi">Đồng bộ từ KCTC</button>
          <button class="btn btn-outline btn-sm" id="btnImportNishi">Import file Debit</button>
          <button class="btn btn-success btn-sm" id="btnExportNishi">⬇ Xuất Excel chuẩn Konoike</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-label">Incoming + Outgoing (USD)</span>
          <span class="kpi-value">\$${Calc.fmtUSD(nSum.incomingTotal + nSum.outgoingTotal)}</span>
          <span class="kpi-sub">In: \$${Calc.fmtUSD(nSum.incomingTotal)} • Out: \$${Calc.fmtUSD(nSum.outgoingTotal)} (${state.nishi.outgoing.length} D/O)</span>
        </div>
        <div class="kpi-card sky">
          <span class="kpi-label">Storage (+${rN.storageMgmtPct}% Mgmt)</span>
          <span class="kpi-value">\$${Calc.fmtUSD(nSum.storageTotal)}</span>
          <span class="kpi-sub">Base: \$${Calc.fmtUSD(nSum.storageBase)} + Mgmt: \$${Calc.fmtUSD(nSum.mgmtFee)}</span>
        </div>
        <div class="kpi-card green">
          <span class="kpi-label">Grand Total (Gồm VAT ${state.meta.vatRate}%)</span>
          <span class="kpi-value">\$${Calc.fmtUSD(nSum.grandTotal)}</span>
          <span class="kpi-sub">Chưa VAT: \$${Calc.fmtUSD(nSum.preVat)} • ≈ ${Calc.fmtVND(nSum.vnd.grandTotal)} ₫</span>
        </div>
        <div class="kpi-card ${profitPreVatUsd >= 0 ? 'green' : 'rose'}">
          <span class="kpi-label">Lợi nhuận gộp (Konoike − KCTC)</span>
          <span class="kpi-value" style="color:${profitPreVatUsd >= 0 ? 'var(--emerald-600)' : 'var(--rose-600)'}">${profitPreVatUsd >= 0 ? '+' : ''}\$${Calc.fmtUSD(profitPreVatUsd)}</span>
          <span class="kpi-sub">Margin: <strong>${profitMarginPct}%</strong> • ≈ ${Calc.fmtVND(profitPreVatUsd * ex)} ₫</span>
        </div>
      </div>

      <div class="card">
        <div class="sub-tabs">
          <div class="sub-tab-group">
            <button class="sub-tab ${ui.nishiSub === 'total' ? 'active' : ''}" data-nishi-sub="total">1. TOTAL &amp; Lợi nhuận</button>
            <button class="sub-tab ${ui.nishiSub === 'out' ? 'active' : ''}" data-nishi-sub="out">
              2. Outgoing (${state.nishi.outgoing.length})
              ${missingCbmCount > 0 ? `<span class="badge badge-warn">${missingCbmCount} thiếu CBM</span>` : ''}
            </button>
            <button class="sub-tab ${ui.nishiSub === 'in' ? 'active' : ''}" data-nishi-sub="in">3. Incoming (${state.nishi.incoming.length})</button>
            <button class="sub-tab ${ui.nishiSub === 'storage' ? 'active' : ''}" data-nishi-sub="storage">4. Storage &amp; Tồn theo ngày</button>
          </div>
          <div class="toolbar-right">
            ${ui.nishiSub === 'out' ? `
              <button class="btn btn-warning btn-sm" id="btnQuickCbm">📝 Nhập nhanh CBM ${missingCbmCount > 0 ? `(${missingCbmCount} trống)` : ''}</button>
              <input type="text" class="search-input" id="nishiSearchInput" placeholder="Tìm D/O..." value="${esc(ui.nishiSearch)}" />
              <button class="btn btn-primary btn-sm" id="btnAddNishiOut">+ Thêm D/O</button>
            ` : ''}
            ${ui.nishiSub === 'in' ? `<button class="btn btn-primary btn-sm" id="btnAddNishiIn">+ Thêm lô nhập</button>` : ''}
          </div>
        </div>
    `;

    if (ui.nishiSub === 'total') {
      const diffIn = Calc.round(nSum.incomingTotal - kSum.usd.incoming, 2);
      const diffOut = Calc.round(nSum.outgoingTotal - kSum.usd.outgoing, 2);
      const diffSt = Calc.round(nSum.storageTotal - kSum.usd.storage, 2);

      html += `
        <div class="card-body">
          <div class="two-col">
            <div class="dn-sheet-preview">
              <div class="dn-header-grid">
                <div>
                  <div class="dn-company-banner">
                    <span class="dn-company-badge">${esc(state.meta.companyName)}</span>
                    <span class="muted">FOR ACCOUNT OF</span>
                  </div>
                  <div style="font-size:13px">
                    <div><strong>ATTN: ${esc(state.meta.customerName)}</strong></div>
                    <div class="muted">${esc(state.meta.customerAddress1)}</div>
                    <div class="muted">${esc(state.meta.customerAddress2)}</div>
                    <div class="muted">${esc(state.meta.customerTelFax)}</div>
                    <div class="muted">EMAIL: ${esc(state.meta.customerEmail)}</div>
                  </div>
                </div>
                <div class="dn-meta-box">
                  <div style="font-weight:800;color:var(--navy-800);margin-bottom:8px;font-size:13px;">${esc(state.meta.contractTitle)}</div>
                  <div class="dn-meta-row"><label>DEBIT NOTE NO.:</label><input type="text" class="search-input" style="min-width:130px;width:140px;font-weight:700;background:#fefce8" data-meta="nishiDebitNo" value="${esc(state.meta.nishiDebitNo)}" /></div>
                  <div class="dn-meta-row"><label>DATE:</label><input type="date" class="search-input" style="min-width:130px;width:140px" data-meta="nishiDebitDate" value="${esc(state.meta.nishiDebitDate)}" /></div>
                  <div class="dn-meta-row"><label>VAT (%):</label><input type="number" class="search-input" style="min-width:80px;width:80px;text-align:right" data-meta="vatRate" value="${state.meta.vatRate}" /></div>
                </div>
              </div>

              <table class="data-table">
                <thead><tr><th class="th-center" style="width:55px">No.</th><th>Subject</th><th class="th-num">Service charge (USD)</th><th class="th-num">Quy đổi tham khảo (VND)</th></tr></thead>
                <tbody>
                  <tr><td class="td-center">1</td><td><strong>INCOMING TO BWH</strong></td><td class="td-num fw-bold">${Calc.fmtUSD(nSum.incomingTotal)}</td><td class="td-num muted">${Calc.fmtVND(nSum.incomingTotal * ex)} ₫</td></tr>
                  <tr><td class="td-center">2</td><td><strong>OUTGOING FROM BWH</strong></td><td class="td-num fw-bold">${Calc.fmtUSD(nSum.outgoingTotal)}</td><td class="td-num muted">${Calc.fmtVND(nSum.outgoingTotal * ex)} ₫</td></tr>
                  <tr><td class="td-center">3</td><td><strong>STORAGE CHARGE</strong></td><td class="td-num fw-bold">${Calc.fmtUSD(nSum.storageTotal)}</td><td class="td-num muted">${Calc.fmtVND(nSum.storageTotal * ex)} ₫</td></tr>
                  <tr style="background:#f8fafc"><td colspan="2" class="fw-bold">Total:</td><td class="td-num fw-bold">\$${Calc.fmtUSD(nSum.preVat)}</td><td class="td-num fw-bold">${Calc.fmtVND(nSum.vnd.preVat)} ₫</td></tr>
                  <tr><td colspan="2">VAT ${state.meta.vatRate}%</td><td class="td-num">\$${Calc.fmtUSD(nSum.vat)}</td><td class="td-num muted">${Calc.fmtVND(nSum.vat * ex)} ₫</td></tr>
                  <tr style="background:#dbeafe"><td colspan="2" class="fw-bold" style="font-size:14px;color:var(--navy-900)">Grand Total (USD)</td><td class="td-num fw-bold" style="font-size:15px;color:var(--navy-900)">\$${Calc.fmtUSD(nSum.grandTotal)}</td><td class="td-num fw-bold" style="color:var(--navy-800)">${Calc.fmtVND(nSum.vnd.grandTotal)} ₫</td></tr>
                </tbody>
              </table>
              <div class="flex justify-between items-center mt-3">
                <span class="muted">Form xuất Excel giữ nguyên 5 sheet có công thức tự tính.</span>
                <strong style="color:var(--navy-800)">${esc(state.meta.companyName)}</strong>
              </div>
            </div>

            <div>
              <div class="card" style="margin-bottom:14px">
                <div class="card-header">
                  <div>
                    <div class="card-title">So sánh Doanh thu (Konoike) vs Chi phí (KCTC)</div>
                    <div class="card-subtitle">Quy đổi KCTC theo tỷ giá ${Calc.fmtVND(ex)} VND/USD</div>
                  </div>
                </div>
                <div class="table-wrap no-max-h">
                  <table class="data-table">
                    <thead><tr><th>Hạng mục</th><th class="th-num">Konoike thu</th><th class="th-num">KCTC charge</th><th class="th-num">Chênh lệch (USD)</th></tr></thead>
                    <tbody>
                      <tr><td>1. Incoming</td><td class="td-num">\$${Calc.fmtUSD(nSum.incomingTotal)}</td><td class="td-num">\$${Calc.fmtUSD(kSum.usd.incoming)}</td><td class="td-num ${diffIn >= 0 ? 'profit-positive' : 'profit-negative'}">${diffIn >= 0 ? '+' : ''}\$${Calc.fmtUSD(diffIn)}</td></tr>
                      <tr><td>2. Outgoing</td><td class="td-num">\$${Calc.fmtUSD(nSum.outgoingTotal)}</td><td class="td-num">\$${Calc.fmtUSD(kSum.usd.outgoing)}</td><td class="td-num ${diffOut >= 0 ? 'profit-positive' : 'profit-negative'}">${diffOut >= 0 ? '+' : ''}\$${Calc.fmtUSD(diffOut)}</td></tr>
                      <tr><td>3. Storage</td><td class="td-num">\$${Calc.fmtUSD(nSum.storageTotal)}</td><td class="td-num">\$${Calc.fmtUSD(kSum.usd.storage)}</td><td class="td-num ${diffSt >= 0 ? 'profit-positive' : 'profit-negative'}">${diffSt >= 0 ? '+' : ''}\$${Calc.fmtUSD(diffSt)}</td></tr>
                      <tr style="background:#ecfdf5"><td><strong>Tổng trước VAT</strong></td><td class="td-num fw-bold">\$${Calc.fmtUSD(nSum.preVat)}</td><td class="td-num fw-bold">\$${Calc.fmtUSD(kSum.usd.preVat)}</td><td class="td-num ${profitPreVatUsd >= 0 ? 'profit-positive' : 'profit-negative'}" style="font-size:14px">${profitPreVatUsd >= 0 ? '+' : ''}\$${Calc.fmtUSD(profitPreVatUsd)} (${profitMarginPct}%)</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div class="card" style="margin-bottom:0">
                <div class="card-header"><div class="card-title">Chi tiết từng khoản phí Outgoing (USD)</div></div>
                <div class="table-wrap no-max-h">
                  <table class="data-table">
                    <tbody>
                      <tr><td>${esc(tName('outCustoms', 'Customs out'))} (\$${rN.outCustoms}/CDS × ${nSum.outSums.cds})</td><td class="td-num fw-bold">\$${Calc.fmtUSD(nSum.outSums.customsOut)}</td></tr>
                      <tr><td>${esc(tName('outLiftOnRT', 'Lift on'))} (Min \$${rN.outLiftOnMin})</td><td class="td-num fw-bold">\$${Calc.fmtUSD(nSum.outSums.liftOn)}</td></tr>
                      <tr><td>${esc(tName('outSortingSku', 'Sorting & Picking'))} (\$${rN.outSortingSku}/SKU × ${nSum.outSums.sku})</td><td class="td-num fw-bold">\$${Calc.fmtUSD(nSum.outSums.sorting)}</td></tr>
                      <tr><td>${esc(tName('outPalletize', 'Palletaize'))} (\$${rN.outPalletize}/PL × ${nSum.outSums.pallet})</td><td class="td-num fw-bold">\$${Calc.fmtUSD(nSum.outSums.palletize)}</td></tr>
                      <tr><td>${esc(tName('outPalletCharge', 'Pallet charge'))} (\$${rN.outPalletCharge}/PL)</td><td class="td-num fw-bold">\$${Calc.fmtUSD(nSum.outSums.palletCharge)}</td></tr>
                      <tr><td>${esc(tName('outLabelRate', 'Label fee'))} (\$${rN.outLabelRate}/tem, Min \$${rN.outLabelMin})</td><td class="td-num fw-bold">\$${Calc.fmtUSD(nSum.outSums.labelFee)}</td></tr>
                      <tr><td>${esc(tName('outStevedoring', 'Stevedoring'))} (\$${rN.outStevedoring}/Ton)</td><td class="td-num fw-bold">\$${Calc.fmtUSD(nSum.outSums.stevedoring)}</td></tr>
                      <tr><td>${esc(tName('outLiquidation', 'Liquidation'))} &amp; OT fee</td><td class="td-num fw-bold">\$${Calc.fmtUSD(nSum.outSums.liquidation + nSum.outSums.serviceCharge)}</td></tr>
                      ${nSum.outSums.customExtra > 0 ? `<tr><td>Phí tùy chỉnh khác (${customOutFees.length} mục)</td><td class="td-num fw-bold">\$${Calc.fmtUSD(nSum.outSums.customExtra)}</td></tr>` : ''}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    } else if (ui.nishiSub === 'out') {
      const q = ui.nishiSearch.trim().toLowerCase();
      const filtered = state.nishi.outgoing.filter(r => !q || String(r.invoice).toLowerCase().includes(q));

      html += `
        <div class="toolbar" style="background:#f0f9ff">
          <div class="toolbar-left" style="gap:12px;font-size:12px">
            <strong style="color:var(--navy-800)">Đơn giá nhanh (USD):</strong>
            <label>${esc(tName('outCustoms', 'Customs'))} <input type="number" step="0.5" class="tariff-input" style="width:58px" data-rate-kn="outCustoms" value="${rN.outCustoms}" /></label>
            <label>LiftOn Min <input type="number" step="1" class="tariff-input" style="width:58px" data-rate-kn="outLiftOnMin" value="${rN.outLiftOnMin}" /></label>
            <label>Sort/SKU <input type="number" step="0.5" class="tariff-input" style="width:54px" data-rate-kn="outSortingSku" value="${rN.outSortingSku}" /></label>
            <label>PL KCTC <input type="number" step="1" class="tariff-input" style="width:54px" data-rate-kn="outPalletCharge" value="${rN.outPalletCharge}" /></label>
            <label>Palletize <input type="number" step="1" class="tariff-input" style="width:54px" data-rate-kn="outPalletize" value="${rN.outPalletize}" /></label>
            <label>Label Min <input type="number" step="1" class="tariff-input" style="width:54px" data-rate-kn="outLabelMin" value="${rN.outLabelMin}" /></label>
            <label>Stev/T <input type="number" step="0.1" class="tariff-input" style="width:54px" data-rate-kn="outStevedoring" value="${rN.outStevedoring}" /></label>
          </div>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th class="th-center">#</th><th>DATE-OUT</th><th>D/O NO.</th>
                <th class="th-num">CDS</th><th class="th-num">PALLET</th><th class="th-num">SKU</th>
                <th class="th-num">GW (kg)</th><th class="th-num">CBM ★</th><th class="th-center">Stev.</th>
                <th class="th-num">Tem</th><th class="th-num">PL KC</th><th class="th-num">Liq.</th><th class="th-num">OT ($)</th>
                ${customOutFees.filter(cf => cf.calcMode === 'manual').map(cf => `<th class="th-num" style="background:#5b21b6" title="${esc(cf.name)}">SL: ${esc(cf.name.slice(0, 12))}</th>`).join('')}
                <th class="th-num th-fee">${esc(tName('outCustoms', 'Customs').slice(0, 12))}</th>
                <th class="th-num th-fee">Stev.</th><th class="th-num th-fee">Label</th><th class="th-num th-fee">Lift on</th>
                <th class="th-num th-fee">Sorting</th><th class="th-num th-fee">PL Chg</th><th class="th-num th-fee">Palletize</th>
                ${customOutFees.length > 0 ? `<th class="th-num th-fee">Phí thêm</th>` : ''}
                <th class="th-num th-fee">TOTAL ($)</th><th class="th-center">Xóa</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length === 0 ? `<tr><td colspan="24" class="text-center muted" style="padding:28px">Kỳ ${range.period} chưa có dữ liệu Outgoing. Nhấn <strong>⚡ Đẩy từ Following (nhập CBM)</strong> hoặc <strong>Đồng bộ từ KCTC</strong>.</td></tr>` : filtered.map((r, idx) => {
                const c = Calc.calcNishiOutgoingRow(r, state.rates, state);
                return `
                  <tr data-nishi-row="${r.id}">
                    <td class="td-center muted">${idx + 1}</td>
                    <td><input type="date" class="cell-input w-md" data-nishi-out="${r.id}" data-field="dateOut" value="${esc(r.dateOut)}" /></td>
                    <td><input type="text" class="cell-input w-md fw-bold" data-nishi-out="${r.id}" data-field="invoice" value="${esc(r.invoice)}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-nishi-out="${r.id}" data-field="cds" value="${r.cds}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-nishi-out="${r.id}" data-field="pallet" value="${r.pallet || ''}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-nishi-out="${r.id}" data-field="sku" value="${r.sku}" /></td>
                    <td><input type="number" step="0.01" class="cell-input num w-sm" data-nishi-out="${r.id}" data-field="gw" value="${r.gw}" /></td>
                    <td><input type="number" step="0.001" class="cell-input num w-sm ${Calc.num(r.cbm) <= 0 ? 'cbm-missing' : ''}" data-nishi-out="${r.id}" data-field="cbm" value="${r.cbm || ''}" placeholder="Nhập CBM" /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-nishi-out="${r.id}" data-field="hasStevedoring" ${r.hasStevedoring ? 'checked' : ''} /></td>
                    <td><input type="number" class="cell-input num w-xs" data-nishi-out="${r.id}" data-field="labelQty" value="${r.labelQty || ''}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-nishi-out="${r.id}" data-field="palletKctc" value="${r.palletKctc || ''}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-nishi-out="${r.id}" data-field="liquidationCds" value="${r.liquidationCds || ''}" /></td>
                    <td><input type="number" step="0.01" class="cell-input num w-xs" data-nishi-out="${r.id}" data-field="serviceChargeUsd" value="${r.serviceChargeUsd || ''}" /></td>
                    ${customOutFees.filter(cf => cf.calcMode === 'manual').map(cf => `<td><input type="number" step="0.1" class="cell-input num w-xs" data-nishi-custom="${r.id}" data-cfid="${cf.id}" value="${(r.customFees && r.customFees[cf.id]) || ''}" /></td>`).join('')}
                    <td class="td-num cell-calc" data-ni-cell="customsOut">${Calc.fmtUSD(c.customsOut)}</td>
                    <td class="td-num cell-calc" data-ni-cell="stevedoring">${c.stevedoring ? Calc.fmtUSD(c.stevedoring) : '—'}</td>
                    <td class="td-num cell-calc" data-ni-cell="labelFee">${c.labelFee ? Calc.fmtUSD(c.labelFee) : '—'}</td>
                    <td class="td-num cell-calc" data-ni-cell="liftOn">${Calc.fmtUSD(c.liftOn)}</td>
                    <td class="td-num cell-calc" data-ni-cell="sorting">${Calc.fmtUSD(c.sorting)}</td>
                    <td class="td-num cell-calc" data-ni-cell="palletCharge">${c.palletCharge ? Calc.fmtUSD(c.palletCharge) : '—'}</td>
                    <td class="td-num cell-calc" data-ni-cell="palletize">${c.palletize ? Calc.fmtUSD(c.palletize) : '—'}</td>
                    ${customOutFees.length > 0 ? `<td class="td-num cell-calc" data-ni-cell="customExtra">${c.customExtra ? Calc.fmtUSD(c.customExtra) : '—'}</td>` : ''}
                    <td class="td-num cell-total" data-ni-cell="total">\$${Calc.fmtUSD(c.total)}</td>
                    <td class="td-center"><button class="btn btn-ghost btn-xs" data-del-nishi-out="${r.id}">✕</button></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="3">SUB TOTAL (${state.nishi.outgoing.length} D/O)</td>
                <td class="td-num">${nSum.outSums.cds}</td><td class="td-num">${nSum.outSums.pallet}</td><td class="td-num">${nSum.outSums.sku}</td>
                <td class="td-num">${Calc.fmtNum(nSum.outSums.gw)}</td><td class="td-num">${Calc.fmtNum(nSum.outSums.cbm, 3)}</td>
                <td colspan="${5 + customOutFees.filter(cf => cf.calcMode === 'manual').length}"></td>
                <td class="td-num">${Calc.fmtUSD(nSum.outSums.customsOut)}</td><td class="td-num">${Calc.fmtUSD(nSum.outSums.stevedoring)}</td>
                <td class="td-num">${Calc.fmtUSD(nSum.outSums.labelFee)}</td><td class="td-num">${Calc.fmtUSD(nSum.outSums.liftOn)}</td>
                <td class="td-num">${Calc.fmtUSD(nSum.outSums.sorting)}</td><td class="td-num">${Calc.fmtUSD(nSum.outSums.palletCharge)}</td>
                <td class="td-num">${Calc.fmtUSD(nSum.outSums.palletize)}</td>
                ${customOutFees.length > 0 ? `<td class="td-num">${Calc.fmtUSD(nSum.outSums.customExtra)}</td>` : ''}
                <td class="td-num">\$${Calc.fmtUSD(nSum.outgoingTotal)}</td><td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      `;
    } else if (ui.nishiSub === 'in') {
      html += `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th class="th-center">#</th><th>DATE-IN</th><th>INVOICE</th><th>B/L NO.</th>
                <th class="th-num">CDS</th><th class="th-num">Pallet</th><th class="th-num">20'</th><th class="th-num">40'</th>
                <th class="th-num">KGS</th><th class="th-num">CBM</th>
                <th class="th-center">Check</th><th class="th-center">Stev</th><th class="th-center">LiftOff</th>
                <th class="th-center">Handl</th><th class="th-center">Truck</th><th class="th-num">Local ($)</th>
                <th class="th-num th-fee">TOTAL ($)</th><th class="th-center">Xóa</th>
              </tr>
            </thead>
            <tbody>
              ${state.nishi.incoming.length === 0 ? `<tr><td colspan="18" class="text-center muted" style="padding:28px">Kỳ ${range.period} chưa có lô nhập (Incoming = \$0.00).</td></tr>` : state.nishi.incoming.map((r, idx) => {
                const c = Calc.calcNishiIncomingRow(r, state.rates, state);
                return `
                  <tr>
                    <td class="td-center muted">${idx + 1}</td>
                    <td><input type="date" class="cell-input w-md" data-nishi-in="${r.id}" data-field="dateIn" value="${esc(r.dateIn)}" /></td>
                    <td><input type="text" class="cell-input w-md fw-bold" data-nishi-in="${r.id}" data-field="invoice" value="${esc(r.invoice)}" /></td>
                    <td><input type="text" class="cell-input w-md" data-nishi-in="${r.id}" data-field="blNo" value="${esc(r.blNo)}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-nishi-in="${r.id}" data-field="cds" value="${r.cds}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-nishi-in="${r.id}" data-field="pallet" value="${r.pallet || ''}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-nishi-in="${r.id}" data-field="cont20" value="${r.cont20 || ''}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-nishi-in="${r.id}" data-field="cont40" value="${r.cont40 || ''}" /></td>
                    <td><input type="number" step="0.01" class="cell-input num w-sm" data-nishi-in="${r.id}" data-field="kgs" value="${r.kgs || ''}" /></td>
                    <td><input type="number" step="0.001" class="cell-input num w-sm" data-nishi-in="${r.id}" data-field="cbm" value="${r.cbm || ''}" /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-nishi-in="${r.id}" data-field="hasChecking" ${r.hasChecking !== false ? 'checked' : ''} /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-nishi-in="${r.id}" data-field="hasStevedoring" ${r.hasStevedoring ? 'checked' : ''} /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-nishi-in="${r.id}" data-field="hasLiftOff" ${r.hasLiftOff ? 'checked' : ''} /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-nishi-in="${r.id}" data-field="hasHandling" ${r.hasHandling ? 'checked' : ''} /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-nishi-in="${r.id}" data-field="hasTransport" ${r.hasTransport !== false ? 'checked' : ''} /></td>
                    <td><input type="number" step="0.01" class="cell-input num w-sm" data-nishi-in="${r.id}" data-field="localChargeUsd" value="${r.localChargeUsd || ''}" /></td>
                    <td class="td-num cell-total">\$${Calc.fmtUSD(c.total)}</td>
                    <td class="td-center"><button class="btn btn-ghost btn-xs" data-del-nishi-in="${r.id}">✕</button></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
            <tfoot><tr><td colspan="16">SUBTOTAL INCOMING (USD)</td><td class="td-num">\$${Calc.fmtUSD(nSum.incomingTotal)}</td><td></td></tr></tfoot>
          </table>
        </div>
      `;
    } else {
      const daily = Calc.calcDailyStorage(state.meta, state.nishi.storage.openingBalance, state.nishi.incoming, state.nishi.outgoing, state.nishi.storage.dailyOverrides);
      html += `
        <div class="card-body">
          <div class="two-col-equal mb-3">
            <div>
              <h3 class="mb-2" style="color:var(--navy-900)">Cấu hình phí Lưu kho (USD)</h3>
              <div class="form-grid">
                <div class="form-field" style="grid-column:1/-1">
                  <label>Cách tính phí lưu kho (Kỳ ${range.period})</label>
                  <select id="nishiStorageMode">
                    <option value="fixed_m2" ${(state.nishi.storage.mode || 'fixed_m2') === 'fixed_m2' ? 'selected' : ''}>Thuê cố định theo diện tích (m² / tháng)</option>
                    <option value="per_pallet_day" ${state.nishi.storage.mode === 'per_pallet_day' ? 'selected' : ''}>Tính theo Pallet / Ngày (áp dụng kỳ T08–T09/2026)</option>
                  </select>
                </div>
                ${state.nishi.storage.mode === 'per_pallet_day' ? `
                  <div class="form-field"><label>Đơn giá Konoike (USD / Pallet / Ngày)</label><input type="number" step="0.05" id="nishiPalletDayRate" value="${state.nishi.storage.palletDayRate !== undefined ? state.nishi.storage.palletDayRate : 1.0}" /></div>
                  <div class="form-field"><label>Tiền lưu kho cơ sở (USD — để trống tự cộng ngày)</label><input type="number" step="0.01" id="nishiStorageOverrideUsd" value="${state.nishi.storage.overrideUsd !== undefined && state.nishi.storage.overrideUsd !== null ? state.nishi.storage.overrideUsd : ''}" placeholder="Tự tính theo tồn ngày" /></div>
                  <div class="form-field"><label>Mức tối thiểu (Min USD/tháng)</label><input type="number" step="10" id="nishiStorageMinDayUsd" value="${state.nishi.storage.minChargeUsd !== undefined ? state.nishi.storage.minChargeUsd : 200}" /></div>
                ` : `
                  <div class="form-field"><label>Diện tích thuê (m²/tháng)</label><input type="number" data-rate-kn="storageAreaM2" value="${rN.storageAreaM2}" /></div>
                  <div class="form-field"><label>Đơn giá Konoike (USD/m²/tháng)</label><input type="number" step="0.5" data-rate-kn="storageRateM2" value="${rN.storageRateM2}" /></div>
                  <div class="form-field"><label>Mức tối thiểu (Min USD/tháng)</label><input type="number" step="10" data-rate-kn="storageMinCharge" value="${rN.storageMinCharge}" /></div>
                `}
                <div class="form-field"><label>WH Management Fee (%)</label><input type="number" step="1" data-rate-kn="storageMgmtPct" value="${rN.storageMgmtPct}" /></div>
                <div class="form-field"><label>Tồn Pallet đầu kỳ (${daily.range.fromVN})</label><input type="number" id="nishiOpeningBal" value="${state.nishi.storage.openingBalance}" /></div>
              </div>
            </div>
            <div>
              <h3 class="mb-2" style="color:var(--navy-900)">Tổng hợp Storage Charge (USD)</h3>
              <table class="data-table">
                <tbody>
                  <tr><td>1. ${state.nishi.storage.mode === 'per_pallet_day' ? `Lưu kho theo Pallet/Ngày (\$${state.nishi.storage.palletDayRate || 1.0}/PL/ngày, min \$${Calc.fmtUSD(state.nishi.storage.minChargeUsd !== undefined ? state.nishi.storage.minChargeUsd : 200)})` : `${esc(tName('storageRateM2', 'Normal / DG WH'))} (${rN.storageAreaM2} m² × \$${rN.storageRateM2}, min \$${Calc.fmtUSD(rN.storageMinCharge)})`}</td><td class="td-num fw-bold">\$${Calc.fmtUSD(nSum.storageBase)}</td></tr>
                  <tr><td>2. ${esc(tName('storageMgmtPct', 'WH MANAGEMENT FEE'))} (${rN.storageMgmtPct}%)</td><td class="td-num fw-bold">\$${Calc.fmtUSD(nSum.mgmtFee)}</td></tr>
                  ${nSum.storageCustomExtra > 0 ? `<tr><td>3. Phí lưu kho thêm khác</td><td class="td-num fw-bold">\$${Calc.fmtUSD(nSum.storageCustomExtra)}</td></tr>` : ''}
                  <tr style="background:#dbeafe"><td><strong>Subtotal Storage Charge (USD)</strong></td><td class="td-num fw-bold" style="font-size:14px">\$${Calc.fmtUSD(nSum.storageTotal)}</td></tr>
                  <tr><td class="muted">Tồn Pallet cuối kỳ (${daily.range.toVN})</td><td class="td-num fw-bold">${daily.closingBalance} PL (Nhập +${daily.totalIn} / Xuất -${daily.totalOut})</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div class="flex justify-between items-center mb-2">
            <div><strong>Storage Charge in Detail ${esc(daily.range.englishRange)}</strong></div>
            <button class="btn btn-outline btn-xs" id="btnResetDailyOverrides">Khôi phục tự động theo ngày</button>
          </div>
          <div class="table-wrap no-max-h">
            <table class="data-table daily-table">
              <thead><tr><th class="sticky-col">Mô tả</th><th>Đầu kỳ</th><th>Tổng</th>${daily.series.map(d => `<th>${d.day}</th>`).join('')}</tr></thead>
              <tbody>
                <tr><td class="sticky-col fw-bold">1. In-coming (PL)</td><td class="muted">—</td><td class="fw-bold">${daily.totalIn}</td>${daily.series.map(d => `<td><input type="number" class="daily-input" style="${d.hasOverrideIn ? 'background:#fef3c7' : ''}" data-daily-in="${d.iso}" value="${d.inQty || ''}" /></td>`).join('')}</tr>
                <tr><td class="sticky-col fw-bold">2. Out-going (PL)</td><td class="muted">—</td><td class="fw-bold">${daily.totalOut}</td>${daily.series.map(d => `<td><input type="number" class="daily-input" style="${d.hasOverrideOut ? 'background:#fef3c7' : ''}" data-daily-out="${d.iso}" value="${d.outQty || ''}" /></td>`).join('')}</tr>
                <tr style="background:#f0f9ff"><td class="sticky-col fw-bold" style="background:#f0f9ff">3. Balance Q'ty (PL)</td><td class="fw-bold">${daily.openingBalance}</td><td class="fw-bold" style="color:var(--navy-700)">${daily.closingBalance}</td>${daily.series.map(d => `<td class="fw-bold">${d.balance}</td>`).join('')}</tr>
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    html += `</div>`;
    return html;
  }

  // ==================== RENDER TAB 4: TARIFF & SETTINGS ====================
  function renderTariffTab() {
    const state = getState();
    const edit = ui.tariffEditMode;
    const groups = [
      { key: 'outgoing', title: '1. PHÍ XUẤT KHO (OUTGOING — USD)' },
      { key: 'incoming', title: '2. PHÍ NHẬP KHO (INCOMING — USD)' },
      { key: 'storage', title: '3. PHÍ LƯU KHO (STORAGE)' }
    ];
    const modeLabels = {
      core: 'Chuẩn hệ thống', manual: 'Nhập SL tay', per_shipment: 'Cố định / Lô',
      per_cds: 'Theo CDS', per_sku: 'Theo SKU', per_pallet: 'Theo Pallet',
      per_ton: 'Theo Tấn (GW)', per_cbm: 'Theo CBM', monthly_flat: 'Cố định / Tháng'
    };

    function renderGroupTable(gKey) {
      const items = state.tariffItems.filter(t => t.group === gKey);
      return `
        <div class="table-wrap no-max-h">
          <table class="data-table">
            <thead>
              <tr>
                ${edit ? '<th class="th-center" style="width:68px">Sắp xếp</th>' : ''}
                <th>Tên chi phí</th><th>ĐVT</th><th class="th-num th-kctc">KCTC (USD)</th>
                <th class="th-num">KONOIKE (USD)</th><th class="th-num">Lãi / ĐV</th><th>Quy tắc / Ghi chú</th>
                ${edit ? '<th class="th-center" style="width:60px">Xóa</th>' : ''}
              </tr>
            </thead>
            <tbody>
              ${items.map((t, idx) => {
                const hasK = t.kctcPrice !== null && t.kctcPrice !== undefined && t.kctcPrice !== '';
                const hasN = t.konoikePrice !== null && t.konoikePrice !== undefined && t.konoikePrice !== '';
                const diff = hasK && hasN ? Calc.round(Calc.num(t.konoikePrice) - Calc.num(t.kctcPrice), 2) : null;
                return `
                  <tr style="${t.enabled === false ? 'opacity:0.45' : ''}">
                    ${edit ? `<td class="td-center" style="white-space:nowrap"><button class="btn btn-outline btn-xs" data-tariff-move="${t.id}" data-dir="-1" ${idx === 0 ? 'disabled' : ''}>▲</button> <button class="btn btn-outline btn-xs" data-tariff-move="${t.id}" data-dir="1" ${idx === items.length - 1 ? 'disabled' : ''}>▼</button></td>` : ''}
                    <td>${edit ? `<input type="text" class="tariff-edit-input fw-bold" data-tariff-id="${t.id}" data-tfield="name" value="${esc(t.name)}" />` : `<strong>${esc(t.name)}</strong> ${!t.isCore ? `<span class="badge badge-violet">${esc(modeLabels[t.calcMode] || 'Tùy chỉnh')}</span>` : ''}`}</td>
                    <td>${edit ? `<input type="text" class="tariff-edit-input" style="width:125px" data-tariff-id="${t.id}" data-tfield="unit" value="${esc(t.unit)}" />` : `<span class="muted">${esc(t.unit)}</span>`}</td>
                    <td class="td-num">${(t.kctcKey || !t.isCore || edit) ? `<input type="number" step="0.1" class="tariff-input" data-tariff-id="${t.id}" data-tfield="kctcPrice" value="${hasK ? t.kctcPrice : ''}" placeholder="—" />` : '<span class="muted">—</span>'}</td>
                    <td class="td-num">${(t.knKey || !t.isCore || edit) ? `<input type="number" step="0.1" class="tariff-input" data-tariff-id="${t.id}" data-tfield="konoikePrice" value="${hasN ? t.konoikePrice : ''}" placeholder="—" />` : '<span class="muted">—</span>'}</td>
                    <td class="td-num">${diff !== null ? `<span class="${diff >= 0 ? 'profit-positive' : 'profit-negative'}">${diff >= 0 ? '+' : ''}${Calc.fmtUSD(diff)}</span>` : '<span class="muted">—</span>'}</td>
                    <td>${edit ? `<input type="text" class="tariff-edit-input" data-tariff-id="${t.id}" data-tfield="note" value="${esc(t.note || '')}" />` : `<span class="muted">${esc(t.note || '')}</span>`}</td>
                    ${edit ? `<td class="td-center">${!t.isCore ? `<button class="btn btn-danger btn-xs" data-tariff-del="${t.id}">✕</button>` : `<span class="muted">Chuẩn</span>`}</td>` : ''}
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    return `
      <div class="import-strip" data-dropzone="tariff">
        <div class="import-strip-info">
          <div class="import-strip-icon" style="background:#ede9fe;color:#7c3aed;">💲</div>
          <div>
            <strong>Bảng giá riêng của [${esc(state.customer.code)}] ${esc(state.meta.customerName)}</strong>
            <div class="muted">Chỉnh sửa tên chi phí, đơn giá, sắp xếp thứ tự hoặc Import file Excel bảng giá tự phân nhóm.</div>
          </div>
        </div>
        <div class="import-strip-actions">
          <button class="btn ${edit ? 'btn-success' : 'btn-primary'} btn-sm" id="btnToggleTariffEdit">${edit ? '✓ Xong chỉnh sửa' : '✏️ Chỉnh sửa tên phí & sắp xếp'}</button>
          <button class="btn btn-accent btn-sm" id="btnAddTariffItem">+ Thêm chi phí mới</button>
          <button class="btn btn-warning btn-sm" id="btnImportTariff">📥 Import file bảng giá</button>
          <button class="btn btn-outline btn-sm" id="btnExportTariff">📤 Xuất bảng giá Excel</button>
        </div>
      </div>

      <div class="two-col">
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Bảng Đơn Giá Đối Chiếu: KCTC vs KONOIKE</div>
              <div class="card-subtitle">Thay đổi chỉ áp dụng cho khách hàng [${esc(state.customer.code)}] đang chọn.</div>
            </div>
            <div style="display:flex;gap:6px">
              <button class="btn btn-outline btn-sm" id="btnAutoSortTariff">↕ Tự sắp xếp lại</button>
              <button class="btn btn-outline btn-sm" id="btnResetTariff">Khôi phục mặc định</button>
            </div>
          </div>
          <div class="card-body">
            ${edit ? `<div class="edit-mode-banner"><span><strong>Đang bật chế độ chỉnh sửa toàn diện:</strong> Sửa trực tiếp Tên chi phí, ĐVT, Giá, Ghi chú hoặc bấm ▲/▼.</span><button class="btn btn-success btn-xs" id="btnDoneTariffEditInline">✓ Lưu &amp; Đóng</button></div>` : ''}
            ${groups.map(g => `<div class="tariff-section-title">${g.title}</div>${renderGroupTable(g.key)}`).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-header"><div><div class="card-title">Thông tin Khách hàng &amp; Hợp đồng</div></div></div>
          <div class="card-body">
            <div class="form-grid" style="grid-template-columns:1fr">
              <div class="form-field"><label>Tên công ty phát hành (bên mình)</label><input type="text" data-meta="companyName" value="${esc(state.meta.companyName)}" /></div>
              <div class="form-field"><label>Tên khách hàng (ATTN)</label><input type="text" data-meta="customerName" value="${esc(state.meta.customerName)}" /></div>
              <div class="form-field"><label>Địa chỉ dòng 1</label><input type="text" data-meta="customerAddress1" value="${esc(state.meta.customerAddress1)}" /></div>
              <div class="form-field"><label>Địa chỉ dòng 2</label><input type="text" data-meta="customerAddress2" value="${esc(state.meta.customerAddress2)}" /></div>
              <div class="form-field"><label>Tel / Fax khách hàng</label><input type="text" data-meta="customerTelFax" value="${esc(state.meta.customerTelFax)}" /></div>
              <div class="form-field"><label>Email khách hàng</label><input type="email" data-meta="customerEmail" value="${esc(state.meta.customerEmail)}" /></div>
              <div class="form-field"><label>Số hợp đồng</label><input type="text" data-meta="contractNo" value="${esc(state.meta.contractNo)}" /></div>
              <div class="form-field"><label>Tiêu đề Debit Note khách hàng</label><input type="text" data-meta="contractTitle" value="${esc(state.meta.contractTitle)}" /></div>
              <div class="form-field"><label>Thuế suất VAT (%)</label><input type="number" step="1" data-meta="vatRate" value="${state.meta.vatRate}" /></div>
            </div>
            <div class="mt-3" style="padding-top:14px;border-top:1px solid var(--slate-200);display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-danger btn-sm" id="btnClearPeriodData">Xóa dữ liệu KCTC &amp; Debit của kỳ này</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ==================== MAIN RENDER & EVENT WIRING ====================
  function render() {
    syncHeaderAndBars();
    const root = document.getElementById('appRoot');
    if (store.activeView === 'home') {
      root.innerHTML = renderHomeView();
      bindHomeEvents();
      return;
    }
    const isVk = getActiveCustomer().profileType === 'vikhong';
    if (ui.mainTab === 'following') root.innerHTML = renderFollowingTab();
    else if (ui.mainTab === 'kctc') root.innerHTML = (isVk && ViKhongUI) ? ViKhongUI.renderVendorsTab(getState(), ui) : renderKctcTab();
    else if (ui.mainTab === 'nishi') root.innerHTML = (isVk && ViKhongUI) ? ViKhongUI.renderClientTab(getState(), ui) : renderNishiTab();
    else if (ui.mainTab === 'tariff') root.innerHTML = (isVk && ViKhongUI) ? ViKhongUI.renderTariffTab(getState(), ui) : renderTariffTab();

    bindDynamicEvents();
    if (isVk && ViKhongUI) {
      ViKhongUI.bindEvents(root, { state: getState(), ui, saveStore, render, toast, setMetaField });
    }
  }

  function bindHomeEvents() {
    const root = document.getElementById('appRoot');
    const openAdd = () => openCustomerModal(null);
    const btn1 = document.getElementById('btnHomeAddCustomer');
    if (btn1) btn1.onclick = openAdd;
    const cardAdd = document.getElementById('cardHomeAddCustomer');
    if (cardAdd) cardAdd.onclick = openAdd;

    root.querySelectorAll('[data-open-cust]').forEach(btn => {
      btn.onclick = () => {
        store.activeCustomerId = btn.dataset.openCust;
        store.activeView = 'customer';
        if (btn.dataset.openPeriod) {
          const cust = getActiveCustomer();
          cust.meta.periodMode = 'cycle';
          cust.meta.cycleStartMonth = btn.dataset.openPeriod;
          ensurePeriodBucket(cust, btn.dataset.openPeriod);
        }
        ui.mainTab = 'following';
        saveStore();
        render();
      };
    });

    root.querySelectorAll('[data-edit-cust]').forEach(btn => {
      btn.onclick = () => {
        const cust = store.customers.find(c => c.id === btn.dataset.editCust);
        if (cust) openCustomerModal(cust);
      };
    });

    root.querySelectorAll('[data-clone-cust]').forEach(btn => {
      btn.onclick = () => {
        const src = store.customers.find(c => c.id === btn.dataset.cloneCust);
        if (!src) return;
        const clone = Defaults.createNewBlankCustomer({
          customerName: src.meta.customerName + ' (Bản sao)',
          code: src.code + '2',
          contractNo: src.meta.contractNo,
          copyTariffFrom: src.tariffItems,
          color: '#0284c7',
          note: 'Sao chép bảng giá từ ' + src.code
        });
        store.customers.push(clone);
        saveStore();
        render();
        toast(`Đã nhân bản hồ sơ ${src.code} sang ${clone.code}.`, 'success');
      };
    });

    root.querySelectorAll('[data-del-cust]').forEach(btn => {
      btn.onclick = () => {
        const cust = store.customers.find(c => c.id === btn.dataset.delCust);
        if (!cust || store.customers.length <= 1) return;
        if (!confirm(`Xóa toàn bộ hồ sơ khách hàng [${cust.code}] ${cust.meta.customerName}?`)) return;
        store.customers = store.customers.filter(c => c.id !== cust.id);
        if (store.activeCustomerId === cust.id) store.activeCustomerId = store.customers[0].id;
        saveStore();
        render();
        toast(`Đã xóa khách hàng ${cust.code}.`, 'warn');
      };
    });
  }

  function updateKctcRowLive(rowId) {
    const state = getState();
    const r = state.kctc.outgoing.find(x => x.id === rowId);
    const tr = document.querySelector(`tr[data-kctc-row="${rowId}"]`);
    if (!r || !tr) return;
    const c = Calc.calcKctcOutgoingRow(r, state.rates, state.meta.exRate);
    const set = (k, val) => { const td = tr.querySelector(`[data-kc-cell="${k}"]`); if (td) td.textContent = val; };
    set('customsOut', Calc.fmtVND(c.customsOut));
    set('liftOn', Calc.fmtVND(c.liftOn));
    set('sorting', Calc.fmtVND(c.sorting));
    set('stevedoring', c.stevedoring ? Calc.fmtVND(c.stevedoring) : '—');
    set('labelFee', c.labelFee ? Calc.fmtVND(c.labelFee) : '—');
    set('palletCharge', c.palletCharge ? Calc.fmtVND(c.palletCharge) : '—');
    set('total', Calc.fmtVND(c.total));
  }

  function updateNishiRowLive(rowId) {
    const state = getState();
    const r = state.nishi.outgoing.find(x => x.id === rowId);
    const tr = document.querySelector(`tr[data-nishi-row="${rowId}"]`);
    if (!r || !tr) return;
    const c = Calc.calcNishiOutgoingRow(r, state.rates, state);
    const set = (k, val) => { const td = tr.querySelector(`[data-ni-cell="${k}"]`); if (td) td.textContent = val; };
    set('customsOut', Calc.fmtUSD(c.customsOut));
    set('stevedoring', c.stevedoring ? Calc.fmtUSD(c.stevedoring) : '—');
    set('labelFee', c.labelFee ? Calc.fmtUSD(c.labelFee) : '—');
    set('liftOn', Calc.fmtUSD(c.liftOn));
    set('sorting', Calc.fmtUSD(c.sorting));
    set('palletCharge', c.palletCharge ? Calc.fmtUSD(c.palletCharge) : '—');
    set('palletize', c.palletize ? Calc.fmtUSD(c.palletize) : '—');
    set('customExtra', c.customExtra ? Calc.fmtUSD(c.customExtra) : '—');
    set('total', '$' + Calc.fmtUSD(c.total));
  }

  function bindDynamicEvents() {
    const root = document.getElementById('appRoot');
    const state = getState();
    const byId = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };

    root.querySelectorAll('[data-dropzone]').forEach(zone => {
      zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('dragover'); });
      zone.addEventListener('dragleave', () => zone.classList.remove('dragover'));
      zone.addEventListener('drop', (e) => {
        e.preventDefault(); zone.classList.remove('dragover');
        const file = e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) handleFileUpload(zone.dataset.dropzone, file);
      });
    });

    root.querySelectorAll('[data-fol-sub]').forEach(b => b.onclick = () => { ui.followingSub = b.dataset.folSub; render(); });
    root.querySelectorAll('[data-kctc-sub]').forEach(b => b.onclick = () => { ui.kctcSub = b.dataset.kctcSub; render(); });
    root.querySelectorAll('[data-nishi-sub]').forEach(b => b.onclick = () => { ui.nishiSub = b.dataset.nishiSub; render(); });

    // Multi-period overview jump buttons
    root.querySelectorAll('[data-jump-period]').forEach(b => b.onclick = () => {
      ui.followingSub = 'out';
      switchPeriod(b.dataset.jumpPeriod);
      toast(`Đã chuyển sang kỳ ${Calc.getPeriodRange(getState().meta).period}.`, 'info');
    });
    byId('btnJumpAddPeriod', () => {
      const sel = document.getElementById('addPeriodSelect');
      if (sel) {
        ui.followingSub = 'out';
        switchPeriod(sel.value);
        toast(`Đã mở kỳ ${Calc.getPeriodRange(getState().meta).period} để nhập / import dữ liệu.`, 'success');
      }
    });

    const restoreSearchFocus = (id, pos) => {
      const el = document.getElementById(id);
      if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (_) {} }
    };

    const folScope = document.getElementById('folScopeFilter');
    if (folScope) folScope.onchange = (e) => { ui.followingScope = e.target.value; render(); };
    const folStatus = document.getElementById('folStatusFilter');
    if (folStatus) folStatus.onchange = (e) => { ui.followingStatus = e.target.value; render(); };
    const folSearch = document.getElementById('folSearchInput');
    if (folSearch) folSearch.oninput = (e) => { const pos = e.target.selectionStart; ui.followingSearch = e.target.value; render(); restoreSearchFocus('folSearchInput', pos); };

    const recFilter = document.getElementById('reconcileFilter');
    if (recFilter) recFilter.onchange = (e) => { ui.reconcileFilter = e.target.value; render(); };
    const kctcSearch = document.getElementById('kctcSearchInput');
    if (kctcSearch) kctcSearch.oninput = (e) => { const pos = e.target.selectionStart; ui.kctcSearch = e.target.value; render(); restoreSearchFocus('kctcSearchInput', pos); };
    const nishiSearch = document.getElementById('nishiSearchInput');
    if (nishiSearch) nishiSearch.oninput = (e) => { const pos = e.target.selectionStart; ui.nishiSearch = e.target.value; render(); restoreSearchFocus('nishiSearchInput', pos); };

    byId('btnImportFollowing', () => document.getElementById('fileFollowing').click());
    byId('btnFollowingToNishi', () => {
      if (state.customer.profileType === 'vikhong') {
        ui.mainTab = 'kctc';
        ui.vkVendorSub = 'overview';
        render();
      } else {
        openFollowingToNishiModal();
      }
    });
    byId('btnNishiFromFollowing', openFollowingToNishiModal);
    byId('btnQuickCbm', openQuickCbmModal);
    byId('btnExportFollowing', async () => { try { await Exporter.exportFollowingExcel(getState()); toast('Đã xuất Excel Following.', 'success'); } catch (err) { toast(err.message, 'error'); } });

    byId('btnImportKctc', () => document.getElementById('fileKctc').click());
    byId('btnExportKctc', async () => { try { await Exporter.exportKctcExcel(getState()); toast('Đã xuất Excel Debit KCTC.', 'success'); } catch (err) { toast(err.message, 'error'); } });

    byId('btnImportNishi', () => document.getElementById('fileNishi').click());
    byId('btnExportNishi', async () => { try { await Exporter.exportNishiDebitNote(getState()); toast('Đã xuất file Debit Note chuẩn Konoike (5 sheet có công thức)!', 'success'); } catch (err) { toast(err.message, 'error'); } });

    byId('btnSyncToNishi', showGenerateNishiModal);
    byId('btnGenNishi', showGenerateNishiModal);

    // Tariff Controls
    byId('btnToggleTariffEdit', () => { ui.tariffEditMode = !ui.tariffEditMode; render(); });
    byId('btnDoneTariffEditInline', () => { ui.tariffEditMode = false; render(); toast('Đã lưu chỉnh sửa bảng giá.', 'success'); });
    byId('btnAddTariffItem', openAddTariffModal);
    byId('btnImportTariff', () => document.getElementById('fileTariff').click());
    byId('btnExportTariff', async () => { try { await Exporter.exportTariffExcel(getState()); toast('Đã xuất Excel Bảng giá.', 'success'); } catch (err) { toast(err.message, 'error'); } });
    byId('btnAutoSortTariff', () => {
      const order = { outgoing: 1, incoming: 2, storage: 3 };
      state.tariffItems.sort((a, b) => {
        const ga = order[a.group] || 9, gb = order[b.group] || 9;
        if (ga !== gb) return ga - gb;
        if (a.isCore !== b.isCore) return a.isCore ? -1 : 1;
        return String(a.name).localeCompare(String(b.name), 'vi');
      });
      saveStore(); render(); toast('Đã tự động sắp xếp lại bảng giá.', 'success');
    });

    root.querySelectorAll('[data-tariff-move]').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.tariffMove, dir = parseInt(btn.dataset.dir, 10);
        const item = state.tariffItems.find(x => x.id === id);
        if (!item) return;
        const sameGroup = state.tariffItems.map((t, idx) => ({ t, idx })).filter(x => x.t.group === item.group);
        const pos = sameGroup.findIndex(x => x.t.id === id);
        const target = pos + dir;
        if (target < 0 || target >= sameGroup.length) return;
        const iA = sameGroup[pos].idx, iB = sameGroup[target].idx;
        const tmp = state.tariffItems[iA]; state.tariffItems[iA] = state.tariffItems[iB]; state.tariffItems[iB] = tmp;
        saveStore(); render();
      };
    });

    root.querySelectorAll('[data-tariff-del]').forEach(btn => {
      btn.onclick = () => {
        state.customer.tariffItems = state.tariffItems.filter(x => x.id !== btn.dataset.tariffDel);
        Defaults.syncRatesFromTariff(state.customer);
        saveStore(); render(); toast('Đã xóa hạng mục chi phí.', 'info');
      };
    });

    root.querySelectorAll('[data-tariff-id]').forEach(inp => {
      inp.onchange = () => {
        const item = state.tariffItems.find(x => x.id === inp.dataset.tariffId);
        if (!item) return;
        const f = inp.dataset.tfield;
        if (f === 'kctcPrice' || f === 'konoikePrice') {
          item[f] = inp.value === '' ? null : Calc.num(inp.value);
          if (item.knKey === 'storageAreaM2' || item.knKey === 'storageRateM2') {
            Defaults.syncRatesFromTariff(state.customer);
            const minItem = state.tariffItems.find(x => x.knKey === 'storageMinCharge');
            if (minItem) minItem.konoikePrice = Calc.round(state.rates.konoike.storageAreaM2 * state.rates.konoike.storageRateM2, 2);
          }
        } else { item[f] = inp.value; }
        Defaults.syncRatesFromTariff(state.customer);
        saveStore(); render();
      };
    });

    // Add Row buttons
    byId('btnAddFollowingRow', () => {
      const defDate = Calc.getPeriodRange(state.meta).toISO;
      if (ui.followingSub === 'out') {
        state.following.outgoing.push({
          id: Defaults.uid('fo'), stt: state.following.outgoing.length + 1, dateOut: defDate,
          invoice: '', relatedLot: '', cdsOut: '', palletFull: 0, palletKctc: 0, sku: 1,
          gw: 0, cbm: 0, packages: 0, unit: 'PKG', truckNo: '', deliveryPoint: '', status: 'Done', note: ''
        });
      } else {
        state.following.incoming.push({
          id: Defaults.uid('fi'), lotCode: `L${String(state.following.incoming.length + 1).padStart(2, '0')}`,
          dateIn: defDate, invoice: '', blNo: '', contractNo: state.meta.contractNo, cdsNo: '',
          cont20: 0, cont40: 0, palletIn: 0, kgs: 0, cbm: 0, remark: '', status: 'Đang lưu kho', note: ''
        });
      }
      saveStore(); render(); toast('Đã thêm dòng mới.', 'info');
    });

    byId('btnAddKctcOut', () => {
      state.kctc.outgoing.push({
        id: Defaults.uid('ko'), stt: state.kctc.outgoing.length + 1, dateOut: Calc.getPeriodRange(state.meta).toISO,
        invoice: '', cds: 1, pallet: 0, sku: 1, gw: 0, cbm: 0, hasStevedoring: false,
        labelQty: 0, palletKctc: 0, liquidationCds: 0, palletizeQty: 0, serviceChargeUsd: 0, skipLiftOn: false, mergedNote: ''
      });
      saveStore(); render();
    });

    byId('btnAddKctcIn', () => {
      state.kctc.incoming.push({
        id: Defaults.uid('ki'), dateIn: Calc.getPeriodRange(state.meta).toISO, invoice: '', blNo: '',
        contractNo: state.meta.contractNo, cds45: 1, cds20: 0, cont20: 0, cont40: 0, pallet: 0, kgs: 0, cbm: 0,
        hasHandling: true, peRolls: 0, hasStevedoring: false, serviceChargeVnd: 0, transportVnd: 0,
        extraTruckingVnd: 0, localChargeVnd: 0, demVnd: 0, liftOnTermVnd: 0, liftOffTermVnd: 0
      });
      saveStore(); render();
    });

    byId('btnAddNishiOut', () => {
      state.nishi.outgoing.push({
        id: Defaults.uid('no'), stt: state.nishi.outgoing.length + 1, dateOut: Calc.getPeriodRange(state.meta).toISO,
        invoice: '', cds: 1, remark: '', pallet: 0, drum: 0, palletUnpack: 0, sku: 1, gw: 0, cbm: 0,
        liquidationCds: 0, hasStevedoring: false, serviceChargeUsd: 0, labelQty: 0, palletKctc: 0, palletizeQty: 0, customFees: {}
      });
      saveStore(); render();
    });

    byId('btnAddNishiIn', () => {
      state.nishi.incoming.push({
        id: Defaults.uid('ni'), dateIn: Calc.getPeriodRange(state.meta).toISO, invoice: '', blNo: '',
        contractNo: state.meta.contractNo, cds: 1, pallet: 0, cont20: 0, cont40: 0, kgs: 0, cbm: 0,
        palletizeQty: 0, hasChecking: true, hasStevedoring: false, hasLiftOff: false, hasHandling: true,
        serviceChargeUsd: 0, hasTransport: true, transportOverrideUsd: 0, localChargeUsd: 0, demUsd: 0,
        liftOnTermUsd: 0, liftOffTermUsd: 0, customFees: {}
      });
      saveStore(); render();
    });

    // Delete Row handlers
    root.querySelectorAll('[data-del-fol-out]').forEach(b => b.onclick = () => { state.following.outgoing = state.following.outgoing.filter(x => x.id !== b.dataset.delFolOut); saveStore(); render(); });
    root.querySelectorAll('[data-del-fol-in]').forEach(b => b.onclick = () => { state.following.incoming = state.following.incoming.filter(x => x.id !== b.dataset.delFolIn); saveStore(); render(); });
    root.querySelectorAll('[data-del-kctc-out]').forEach(b => b.onclick = () => { state.kctc.outgoing = state.kctc.outgoing.filter(x => x.id !== b.dataset.delKctcOut); saveStore(); render(); });
    root.querySelectorAll('[data-del-kctc-in]').forEach(b => b.onclick = () => { state.kctc.incoming = state.kctc.incoming.filter(x => x.id !== b.dataset.delKctcIn); saveStore(); render(); });
    root.querySelectorAll('[data-del-nishi-out]').forEach(b => b.onclick = () => { state.nishi.outgoing = state.nishi.outgoing.filter(x => x.id !== b.dataset.delNishiOut); saveStore(); render(); });
    root.querySelectorAll('[data-del-nishi-in]').forEach(b => b.onclick = () => { state.nishi.incoming = state.nishi.incoming.filter(x => x.id !== b.dataset.delNishiIn); saveStore(); render(); });

    // Inline Edits
    root.querySelectorAll('[data-fol-out]').forEach(inp => {
      inp.onchange = () => {
        const item = state.following.outgoing.find(x => x.id === inp.dataset.folOut);
        if (!item) return;
        const f = inp.dataset.field;
        item[f] = inp.type === 'number' ? Calc.num(inp.value) : inp.value;
        saveStore();
        if (inp.tagName === 'SELECT' || f === 'dateOut') render();
      };
    });

    root.querySelectorAll('[data-fol-in]').forEach(inp => {
      inp.onchange = () => {
        const item = state.following.incoming.find(x => x.id === inp.dataset.folIn);
        if (!item) return;
        const f = inp.dataset.field;
        item[f] = inp.type === 'number' ? Calc.num(inp.value) : (f === 'cdsNo' ? formatCdsVertical(inp.value) : inp.value);
        saveStore();
        if (f === 'dateIn' || f === 'cdsNo') render();
      };
    });

    root.querySelectorAll('[data-kctc-out]').forEach(inp => {
      const update = (rerender) => {
        const item = state.kctc.outgoing.find(x => x.id === inp.dataset.kctcOut);
        if (!item) return;
        const f = inp.dataset.field;
        item[f] = inp.type === 'checkbox' ? inp.checked : (inp.type === 'number' ? Calc.num(inp.value) : inp.value);
        saveStore(); updateKctcRowLive(item.id);
        if (rerender) render();
      };
      inp.oninput = () => update(false);
      inp.onchange = () => update(true);
    });

    root.querySelectorAll('[data-kctc-in]').forEach(inp => {
      inp.onchange = () => {
        const item = state.kctc.incoming.find(x => x.id === inp.dataset.kctcIn);
        if (!item) return;
        const f = inp.dataset.field;
        item[f] = inp.type === 'checkbox' ? inp.checked : (inp.type === 'number' ? Calc.num(inp.value) : inp.value);
        saveStore(); render();
      };
    });

    const kctcPeRolls = document.getElementById('kctcPeRolls');
    if (kctcPeRolls) kctcPeRolls.onchange = (e) => { state.kctc.peWrappingRolls = Calc.num(e.target.value); saveStore(); render(); };
    const kctcElec = document.getElementById('kctcElectricUsd');
    if (kctcElec) kctcElec.onchange = (e) => { state.kctc.storage.electricUsd = Calc.num(e.target.value); saveStore(); render(); };
    const kctcOpen = document.getElementById('kctcOpeningBal');
    if (kctcOpen) kctcOpen.onchange = (e) => { state.kctc.storage.openingBalance = Calc.num(e.target.value); saveStore(); render(); };
    const kctcStMode = document.getElementById('kctcStorageMode');
    if (kctcStMode) kctcStMode.onchange = (e) => { state.kctc.storage.mode = e.target.value; saveStore(); render(); };
    const kctcPlDay = document.getElementById('kctcPalletDayRate');
    if (kctcPlDay) kctcPlDay.onchange = (e) => { state.kctc.storage.palletDayRate = Calc.num(e.target.value); saveStore(); render(); };
    const kctcStOv = document.getElementById('kctcStorageOverrideUsd');
    if (kctcStOv) kctcStOv.onchange = (e) => { state.kctc.storage.overrideUsd = e.target.value === '' ? null : Calc.num(e.target.value); saveStore(); render(); };

    root.querySelectorAll('[data-nishi-out]').forEach(inp => {
      const update = (rerender) => {
        const item = state.nishi.outgoing.find(x => x.id === inp.dataset.nishiOut);
        if (!item) return;
        const f = inp.dataset.field;
        item[f] = inp.type === 'checkbox' ? inp.checked : (inp.type === 'number' ? Calc.num(inp.value) : inp.value);
        if (f === 'pallet') {
          item.palletizeQty = item.pallet;
          delete item.palletizeOverrideUsd;
        }
        if (f === 'sku') delete item.sortingOverrideUsd;
        if (f === 'cbm') inp.classList.toggle('cbm-missing', Calc.num(item.cbm) <= 0);
        saveStore(); updateNishiRowLive(item.id);
        if (rerender) render();
      };
      inp.oninput = () => update(false);
      inp.onchange = () => update(true);
    });

    root.querySelectorAll('[data-nishi-custom]').forEach(inp => {
      const update = (rerender) => {
        const item = state.nishi.outgoing.find(x => x.id === inp.dataset.nishiCustom);
        if (!item) return;
        item.customFees = item.customFees || {};
        item.customFees[inp.dataset.cfid] = Calc.num(inp.value);
        saveStore(); updateNishiRowLive(item.id);
        if (rerender) render();
      };
      inp.oninput = () => update(false);
      inp.onchange = () => update(true);
    });

    root.querySelectorAll('[data-nishi-in]').forEach(inp => {
      inp.onchange = () => {
        const item = state.nishi.incoming.find(x => x.id === inp.dataset.nishiIn);
        if (!item) return;
        const f = inp.dataset.field;
        item[f] = inp.type === 'checkbox' ? inp.checked : (inp.type === 'number' ? Calc.num(inp.value) : inp.value);
        saveStore(); render();
      };
    });

    const nishiOpen = document.getElementById('nishiOpeningBal');
    if (nishiOpen) nishiOpen.onchange = (e) => { state.nishi.storage.openingBalance = Calc.num(e.target.value); saveStore(); render(); };
    const nishiStMode = document.getElementById('nishiStorageMode');
    if (nishiStMode) nishiStMode.onchange = (e) => { state.nishi.storage.mode = e.target.value; saveStore(); render(); };
    const nishiPlDay = document.getElementById('nishiPalletDayRate');
    if (nishiPlDay) nishiPlDay.onchange = (e) => { state.nishi.storage.palletDayRate = Calc.num(e.target.value); saveStore(); render(); };
    const nishiStOv = document.getElementById('nishiStorageOverrideUsd');
    if (nishiStOv) nishiStOv.onchange = (e) => { state.nishi.storage.overrideUsd = e.target.value === '' ? null : Calc.num(e.target.value); saveStore(); render(); };
    const nishiStMinDay = document.getElementById('nishiStorageMinDayUsd');
    if (nishiStMinDay) nishiStMinDay.onchange = (e) => { state.nishi.storage.minChargeUsd = Calc.num(e.target.value); saveStore(); render(); };
    root.querySelectorAll('[data-daily-in]').forEach(inp => {
      inp.onchange = () => {
        const iso = inp.dataset.dailyIn;
        state.nishi.storage.dailyOverrides[iso] = state.nishi.storage.dailyOverrides[iso] || {};
        state.nishi.storage.dailyOverrides[iso].in = inp.value === '' ? '' : Calc.num(inp.value);
        saveStore(); render();
      };
    });
    root.querySelectorAll('[data-daily-out]').forEach(inp => {
      inp.onchange = () => {
        const iso = inp.dataset.dailyOut;
        state.nishi.storage.dailyOverrides[iso] = state.nishi.storage.dailyOverrides[iso] || {};
        state.nishi.storage.dailyOverrides[iso].out = inp.value === '' ? '' : Calc.num(inp.value);
        saveStore(); render();
      };
    });
    byId('btnResetDailyOverrides', () => { state.nishi.storage.dailyOverrides = {}; saveStore(); render(); toast('Đã đồng bộ lại theo ngày.', 'info'); });

    root.querySelectorAll('[data-rate-kn]').forEach(inp => {
      inp.onchange = () => {
        state.rates.konoike[inp.dataset.rateKn] = Calc.num(inp.value);
        if (inp.dataset.rateKn === 'storageAreaM2' || inp.dataset.rateKn === 'storageRateM2') {
          state.rates.konoike.storageMinCharge = Calc.round(state.rates.konoike.storageAreaM2 * state.rates.konoike.storageRateM2, 2);
        }
        Defaults.syncTariffFromRates(state.customer);
        saveStore(); render();
      };
    });

    root.querySelectorAll('[data-rate-kctc]').forEach(inp => {
      inp.onchange = () => {
        state.rates.kctc[inp.dataset.rateKctc] = Calc.num(inp.value);
        Defaults.syncTariffFromRates(state.customer);
        saveStore(); render();
      };
    });

    root.querySelectorAll('[data-meta]').forEach(inp => {
      inp.onchange = () => {
        const k = inp.dataset.meta;
        setMetaField(k, inp.type === 'number' ? Calc.num(inp.value) : inp.value);
        saveStore(); render();
      };
    });

    byId('btnResetTariff', () => {
      if (!confirm('Khôi phục toàn bộ bảng giá & tên chi phí về mặc định HĐ 92?')) return;
      state.customer.tariffItems = JSON.parse(JSON.stringify(Defaults.DEFAULT_TARIFF_ITEMS));
      Defaults.syncRatesFromTariff(state.customer);
      saveStore(); render(); toast('Đã khôi phục bảng giá mặc định.', 'success');
    });

    byId('btnClearPeriodData', () => {
      const range = Calc.getPeriodRange(state.meta);
      if (!confirm(`Xóa dữ liệu KCTC & Debit của riêng kỳ ${range.period} (giữ nguyên các kỳ khác và Following)?`)) return;
      state.customer.periods[state.periodKey] = Defaults.createEmptyPeriodBucket(state.meta.cycleStartMonth, state.meta.exRate);
      saveStore(); render(); toast(`Đã xóa dữ liệu KCTC & Debit kỳ ${range.period}.`, 'warn');
    });
  }

  // ==================== FILE UPLOAD DISPATCHER ====================
  async function handleFileUpload(kind, file) {
    const state = getState();
    const isVk = state.customer.profileType === 'vikhong';
    try {
      if (kind === 'following') {
        const res = await Importer.importFollowingFile(file);
        res.incoming.forEach(r => { r.cdsNo = formatCdsVertical(r.cdsNo); });
        state.following.incoming = res.incoming;
        state.following.outgoing = res.outgoing;
        if (Object.keys(res.palletBalanceByPeriod).length) {
          state.following.palletBalanceByPeriod = Object.assign({}, state.following.palletBalanceByPeriod, res.palletBalanceByPeriod);
        }
        saveStore(); render(); toast(res.summary, 'success');
      } else if (kind === 'kctc') {
        if (isVk) {
          const res = await Importer.importViKhongKctcFile(file);
          if (res.exRate) setMetaField('exRate', res.exRate);
          if (res.kctcDebitNo) setMetaField('kctcDebitNo', res.kctcDebitNo);
          if (res.kctcDebitDate) setMetaField('kctcDebitDate', res.kctcDebitDate);
          state.kctc.incoming = res.incoming;
          state.kctc.outgoing = res.outgoing;
          state.kctc.storage = Object.assign({}, state.kctc.storage, res.storage);
          saveStore(); ui.mainTab = 'kctc'; ui.vkVendorSub = 'kctc_out'; render(); toast(res.summary, 'success');
        } else {
          const res = await Importer.importKctcFile(file, state.rates);
          if (res.exRate) setMetaField('exRate', res.exRate);
          if (res.kctcDebitNo) setMetaField('kctcDebitNo', res.kctcDebitNo);
          if (res.kctcDebitDate) setMetaField('kctcDebitDate', res.kctcDebitDate);
          state.kctc.incoming = res.incoming;
          state.kctc.outgoing = res.outgoing;
          state.kctc.peWrappingRolls = res.peWrappingRolls;
          state.kctc.storage = Object.assign({}, state.kctc.storage, res.storage);
          saveStore(); ui.mainTab = 'kctc'; ui.kctcSub = 'reconcile'; render(); toast(res.summary, 'success');
        }
      } else if (kind === 'nasa') {
        const res = await Importer.importViKhongNasaFile(file);
        if (res.nasaExRate) setMetaField('nasaExRate', res.nasaExRate);
        if (res.nasaDebitNo) setMetaField('nasaDebitNo', res.nasaDebitNo);
        if (res.nasaDebitDate) setMetaField('nasaDebitDate', res.nasaDebitDate);
        state.nasa.local = res.local;
        state.nasa.incoming = res.incoming;
        state.nasa.outgoing = res.outgoing;
        saveStore(); ui.mainTab = 'kctc'; ui.vkVendorSub = 'nasa_out'; render(); toast(res.summary, 'success');
      } else if (kind === 'nishi') {
        if (isVk) {
          const res = await Importer.importViKhongDebitFile(file);
          if (res.nishiDebitNo) setMetaField('nishiDebitNo', res.nishiDebitNo);
          if (res.nishiDebitDate) setMetaField('nishiDebitDate', res.nishiDebitDate);
          if (res.exRate) setMetaField('exRate', res.exRate);
          state.nishi.incoming = res.incoming;
          state.nishi.outgoing = res.outgoing;
          state.nishi.storage = Object.assign({}, state.nishi.storage, res.storage);
          saveStore(); ui.mainTab = 'nishi'; ui.nishiSub = 'out'; render(); toast(res.summary, 'success');
        } else {
          const res = await Importer.importNishiFile(file, state.rates);
          if (res.nishiDebitNo) setMetaField('nishiDebitNo', res.nishiDebitNo);
          if (res.nishiDebitDate) setMetaField('nishiDebitDate', res.nishiDebitDate);
          if (res.exRate) setMetaField('exRate', res.exRate);
          state.nishi.incoming = res.incoming;
          state.nishi.outgoing = res.outgoing;
          if (res.storage.openingBalance) state.nishi.storage.openingBalance = res.storage.openingBalance;
          saveStore(); ui.mainTab = 'nishi'; ui.nishiSub = 'out'; render(); toast(res.summary, 'success');
        }
      } else if (kind === 'tariff') {
        const res = await Importer.importTariffFile(file, state.tariffItems);
        openTariffImportPreview(res);
      }
    } catch (err) {
      console.error(err);
      toast('Lỗi đọc file: ' + (err.message || err), 'error');
    }
  }

  // ==================== GLOBAL CONTROLS ====================
  function initGlobalEvents() {
    const goHome = () => { store.activeView = 'home'; saveStore(); render(); };
    document.getElementById('btnGoHome').onclick = goHome;
    document.getElementById('btnBrandHome').onclick = goHome;

    document.getElementById('globalCustomerSelect').onchange = (e) => {
      if (e.target.value === '__add_new__') {
        render();
        openCustomerModal(null);
        return;
      }
      store.activeCustomerId = e.target.value;
      store.activeView = 'customer';
      saveStore(); render();
      toast(`Đã chuyển sang khách hàng [${getActiveCustomer().code}].`, 'info');
    };

    document.querySelectorAll('#mainTabs .main-tab').forEach(btn => {
      btn.onclick = () => { ui.mainTab = btn.dataset.tab; render(); };
    });

    document.getElementById('globalPeriodSelect').onchange = (e) => switchPeriod(e.target.value);
    document.getElementById('globalCustomFrom').onchange = (e) => { getActiveCustomer().meta.customFrom = e.target.value; saveStore(); render(); };
    document.getElementById('globalCustomTo').onchange = (e) => { getActiveCustomer().meta.customTo = e.target.value; saveStore(); render(); };
    document.getElementById('globalExRate').onchange = (e) => { setMetaField('exRate', Calc.num(e.target.value) || 26080); saveStore(); render(); };

    document.getElementById('btnQuickExportNishi').onclick = async () => {
      try {
        const s = getState();
        if (s.customer.profileType === 'vikhong') {
          await Exporter.exportViKhongDebitNote(s);
          toast('Đã xuất file Debit Note Vi Khổng (5 sheet VND có công thức)!', 'success');
        } else {
          await Exporter.exportNishiDebitNote(s);
          toast('Đã xuất file Debit Note chuẩn Konoike (5 sheet có công thức)!', 'success');
        }
      } catch (err) { toast(err.message, 'error'); }
    };

    document.getElementById('btnLoadSample').onclick = () => {
      const activeCust = getActiveCustomer();
      if (activeCust.id === 'cust_vikhong' && ViKhongHistory) {
        if (!confirm('Nạp lại toàn bộ dữ liệu 4 kỳ (T09/2026 → T12/2026) từ các file KCTC, NASA & Vi Khổng?')) return;
        const vkCust = normalizeCustomer(ViKhongHistory.buildViKhongCustomer());
        const idx = store.customers.findIndex(c => c.id === 'cust_vikhong');
        if (idx >= 0) store.customers[idx] = vkCust;
        else store.customers.push(vkCust);
        store.activeCustomerId = 'cust_vikhong';
        saveStore(); render();
        toast('Đã nạp đầy đủ 4 kỳ (T09/2026 → T12/2026) cho VI KHỔNG!', 'success');
        return;
      }
      if (!confirm('Nạp lại toàn bộ dữ liệu 5 kỳ (08/2026 → 12/2026) từ các file Debit KCTC & Nishi?')) return;
      const sampleCust = NishiHistory
        ? NishiHistory.buildFullNishiCustomer(Defaults)
        : Defaults.createCustomerFromSingleState(Defaults.createSampleData122026(), {
            id: 'cust_nishi', code: 'NISHI', color: '#1f4e78', note: 'Nishi Tokyo Chemix • Hợp đồng 92/2026/KCTC NQ'
          });
      const idx = store.customers.findIndex(c => c.id === 'cust_nishi');
      if (idx >= 0) store.customers[idx] = normalizeCustomer(sampleCust);
      else store.customers.unshift(normalizeCustomer(sampleCust));
      store.activeCustomerId = 'cust_nishi';
      saveStore(); render();
      toast('Đã nạp đầy đủ 5 kỳ (T08/2026 → T12/2026) cho Nishi Tokyo!', 'success');
    };

    document.getElementById('btnBackupJson').onclick = () => {
      const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Konoike_AllCustomers_Backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a); a.click();
      setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 400);
      toast('Đã tải file sao lưu toàn bộ khách hàng (JSON).', 'success');
    };

    document.getElementById('btnRestoreJson').onclick = () => document.getElementById('inputRestoreJson').click();
    document.getElementById('inputRestoreJson').onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const parsed = JSON.parse(ev.target.result);
          if (parsed && Array.isArray(parsed.customers) && parsed.customers.length > 0) {
            parsed.customers = parsed.customers.map(normalizeCustomer);
            store = parsed;
          } else if (parsed && parsed.meta) {
            // Restore legacy single-customer JSON into active customer
            const cust = Defaults.createCustomerFromSingleState(parsed, { id: getActiveCustomer().id, code: getActiveCustomer().code });
            const i = store.customers.findIndex(c => c.id === cust.id);
            if (i >= 0) store.customers[i] = normalizeCustomer(cust);
          } else {
            throw new Error('File JSON không đúng định dạng.');
          }
          saveStore(); render();
          toast('Đã khôi phục dữ liệu từ file sao lưu.', 'success');
        } catch (err) { toast('Lỗi khôi phục: ' + err.message, 'error'); }
      };
      reader.readAsText(file);
      e.target.value = '';
    };

    document.getElementById('fileFollowing').onchange = (e) => { if (e.target.files[0]) handleFileUpload('following', e.target.files[0]); e.target.value = ''; };
    document.getElementById('fileKctc').onchange = (e) => { if (e.target.files[0]) handleFileUpload('kctc', e.target.files[0]); e.target.value = ''; };
    document.getElementById('fileNasa').onchange = (e) => { if (e.target.files[0]) handleFileUpload('nasa', e.target.files[0]); e.target.value = ''; };
    document.getElementById('fileNishi').onchange = (e) => { if (e.target.files[0]) handleFileUpload('nishi', e.target.files[0]); e.target.value = ''; };
    document.getElementById('fileTariff').onchange = (e) => { if (e.target.files[0]) handleFileUpload('tariff', e.target.files[0]); e.target.value = ''; };
  }

  initGlobalEvents();
  render();
})();
