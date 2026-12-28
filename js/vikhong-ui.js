(function () {
  window.KonoikeApp = window.KonoikeApp || {};

  function esc(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ==================== TAB 2: 2 VENDORS (KCTC + NASA) ====================
  function renderVendorsTab(state, ui) {
    const Calc = window.KonoikeApp.Calc;
    const range = Calc.getPeriodRange(state.meta);
    const ex = Calc.num(state.meta.exRate) || 26080;
    const nasaEx = Calc.num(state.meta.nasaExRate || state.meta.exRate) || 26080;

    const kSum = Calc.calcVkKctcSummary(state);
    const nSum = Calc.calcVkNasaSummary(state);
    const cSum = Calc.calcVkClientSummary(state);
    const vendorPreVat = kSum.preVat + nSum.preVat;
    const vendorGrand = kSum.grandTotal + nSum.grandTotal;
    const profitPreVat = cSum.preVat - vendorPreVat;

    const sub = ui.vkVendorSub || 'overview';
    const kOut = state.kctc.outgoing || [];
    const kIn = state.kctc.incoming || [];
    const nOut = (state.nasa && state.nasa.outgoing) || [];
    const nIn = (state.nasa && state.nasa.incoming) || [];
    const nLoc = (state.nasa && state.nasa.local) || [];

    const hasKctcData = kOut.length > 0 || kIn.length > 0 || (state.kctc.storage && state.kctc.storage.overrideUsd > 0);
    const hasNasaData = nOut.length > 0 || nIn.length > 0 || nLoc.length > 0;

    let html = `
      <div class="import-strip" data-dropzone="kctc">
        <div class="import-strip-info">
          <div class="import-strip-icon" style="background:#fef3c7;color:#b45309;">🏭</div>
          <div>
            <strong>2 Nhà cung cấp (KCTC + NASA) — Vi Khổng • Kỳ ${range.period} (${range.fromVN} → ${range.toVN})</strong>
            <div class="muted"><strong>KCTC</strong>: Lưu kho, soạn hàng, đóng gói, nâng hạ, pallet &nbsp;|&nbsp; <strong>NASA</strong>: Chứng từ HQ, DO, chuyển quyền, Local charge &amp; Trucking.</div>
          </div>
        </div>
        <div class="import-strip-actions">
          <button class="btn btn-warning btn-sm" id="btnVkImportKctc">📥 Import KCTC (.xlsx)</button>
          <button class="btn btn-primary btn-sm" id="btnVkImportNasa">📥 Import NASA (.xlsx)</button>
          <button class="btn btn-success btn-sm" id="btnVkMergeToClient">⚡ Tổng hợp KCTC + NASA → Debit Vi Khổng</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card amber">
          <span class="kpi-label">1. KCTC Vina (Kho • Gồm VAT)</span>
          <span class="kpi-value">${hasKctcData ? Calc.fmtVND(kSum.grandTotal) + ' ₫' : 'Chưa có file'}</span>
          <span class="kpi-sub">${hasKctcData ? `Trước thuế: ${Calc.fmtVND(kSum.preVat)} ₫ • Tỷ giá ${Calc.fmtVND(ex)}` : 'Bấm Import KCTC để nạp kỳ này'}</span>
        </div>
        <div class="kpi-card sky">
          <span class="kpi-label">2. NASA Logistics (Chứng từ &amp; Xe)</span>
          <span class="kpi-value">${hasNasaData ? Calc.fmtVND(nSum.grandTotal) + ' ₫' : 'Chưa có file'}</span>
          <span class="kpi-sub">${hasNasaData ? `Trước thuế: ${Calc.fmtVND(nSum.preVat)} ₫ • Tỷ giá ${Calc.fmtVND(nasaEx)}` : 'Bấm Import NASA để nạp kỳ này'}</span>
        </div>
        <div class="kpi-card violet">
          <span class="kpi-label">Tổng chi phí 2 NCC (KCTC + NASA)</span>
          <span class="kpi-value">${Calc.fmtVND(vendorGrand)} ₫</span>
          <span class="kpi-sub">Trước thuế: ${Calc.fmtVND(vendorPreVat)} ₫</span>
        </div>
        <div class="kpi-card ${profitPreVat >= 0 ? 'green' : 'rose'}">
          <span class="kpi-label">Lợi nhuận gộp trước VAT</span>
          <span class="kpi-value" style="color:${profitPreVat >= 0 ? 'var(--emerald-600)' : 'var(--rose-600)'}">${profitPreVat >= 0 ? '+' : ''}${Calc.fmtVND(profitPreVat)} ₫</span>
          <span class="kpi-sub">Thu Vi Khổng trước thuế: ${Calc.fmtVND(cSum.preVat)} ₫</span>
        </div>
      </div>

      <div class="card">
        <div class="sub-tabs">
          <div class="sub-tab-group">
            <button class="sub-tab ${sub === 'overview' ? 'active' : ''}" data-vk-vsub="overview">1. Tổng hợp KCTC + NASA</button>
            <button class="sub-tab ${sub === 'kctc_out' ? 'active' : ''}" data-vk-vsub="kctc_out">2. KCTC Outgoing (${kOut.length})</button>
            <button class="sub-tab ${sub === 'kctc_in' ? 'active' : ''}" data-vk-vsub="kctc_in">3. KCTC In (${kIn.length}) &amp; Storage</button>
            <button class="sub-tab ${sub === 'nasa_out' ? 'active' : ''}" data-vk-vsub="nasa_out">4. NASA Outgoing (${nOut.length})</button>
            <button class="sub-tab ${sub === 'nasa_in' ? 'active' : ''}" data-vk-vsub="nasa_in">5. NASA In (${nIn.length}) &amp; Local (${nLoc.length})</button>
          </div>
          <div class="toolbar-right">
            ${sub === 'kctc_out' ? `<button class="btn btn-accent btn-sm" id="btnVkAddKctcOut">+ Thêm D/O KCTC</button>` : ''}
            ${sub === 'kctc_in' ? `<button class="btn btn-accent btn-sm" id="btnVkAddKctcIn">+ Thêm lô Nhập KCTC</button>` : ''}
            ${sub === 'nasa_out' ? `<button class="btn btn-accent btn-sm" id="btnVkAddNasaOut">+ Thêm D/O NASA</button>` : ''}
            ${sub === 'nasa_in' ? `<button class="btn btn-accent btn-sm" id="btnVkAddNasaLoc">+ Thêm Local</button> <button class="btn btn-primary btn-sm" id="btnVkAddNasaIn">+ Thêm Nhập NASA</button>` : ''}
          </div>
        </div>
    `;

    if (sub === 'overview') {
      html += `
        <div class="card-body">
          ${(!hasKctcData || !hasNasaData) ? `
            <div class="alert-banner warn mb-3">
              <span>
                ${!hasKctcData ? '<strong>Lưu ý:</strong> Kỳ ' + range.period + ' hiện chưa có file Debit <strong>KCTC</strong>. ' : ''}
                ${!hasNasaData ? '<strong>Lưu ý:</strong> Kỳ ' + range.period + ' hiện chưa có file Debit <strong>NASA</strong>. ' : ''}
                Bạn có thể bấm nút <strong>Import KCTC</strong> hoặc <strong>Import NASA</strong> ở trên bất cứ lúc nào để bổ sung.
              </span>
            </div>
          ` : ''}
          <div class="two-col-equal">
            <div class="card" style="margin-bottom:0">
              <div class="card-header" style="background:#fffbeb">
                <div>
                  <div class="card-title" style="color:#92400e">NCC 1: KCTC VINA (Lưu kho &amp; Soạn hàng)</div>
                  <div class="card-subtitle">Tỷ giá áp dụng: <strong>${Calc.fmtVND(ex)} ₫/$</strong> (dùng chung thanh trên)</div>
                </div>
                <button class="btn btn-warning btn-xs" id="btnVkImportKctcInline">Import KCTC</button>
              </div>
              <div class="card-body">
                <div class="form-grid mb-2">
                  <div class="form-field"><label>Số Debit KCTC</label><input type="text" data-meta="kctcDebitNo" value="${esc(state.meta.kctcDebitNo)}" /></div>
                  <div class="form-field"><label>Ngày Debit KCTC</label><input type="date" data-meta="kctcDebitDate" value="${esc(state.meta.kctcDebitDate)}" /></div>
                </div>
                <table class="data-table">
                  <thead><tr><th>Hạng mục KCTC</th><th class="th-num">Thành tiền (VND)</th></tr></thead>
                  <tbody>
                    <tr><td>1. Incoming (${kIn.length} lô)</td><td class="td-num fw-bold">${Calc.fmtVND(kSum.incomingTotal)} ₫</td></tr>
                    <tr><td>2. Outgoing (${kOut.length} D/O)</td><td class="td-num fw-bold">${Calc.fmtVND(kSum.outgoingTotal)} ₫</td></tr>
                    <tr><td>3. Storage ($${Calc.fmtUSD(kSum.storageBaseUsd)} + ${state.rates.kctc.storageMgmtPct || 10}% Mgmt)</td><td class="td-num fw-bold">${Calc.fmtVND(kSum.storageTotal)} ₫</td></tr>
                    <tr style="background:#f8fafc"><td><strong>Tổng trước VAT</strong></td><td class="td-num fw-bold">${Calc.fmtVND(kSum.preVat)} ₫</td></tr>
                    <tr><td>VAT ${state.meta.vatRate}%</td><td class="td-num">${Calc.fmtVND(kSum.vat)} ₫</td></tr>
                    <tr style="background:#fef3c7"><td><strong>TỔNG CỘNG KCTC</strong></td><td class="td-num fw-bold" style="color:#92400e;font-size:14px">${Calc.fmtVND(kSum.grandTotal)} ₫</td></tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div class="card" style="margin-bottom:0">
              <div class="card-header" style="background:#f0f9ff">
                <div>
                  <div class="card-title" style="color:#0369a1">NCC 2: NASA LOGISTICS (Chứng từ &amp; Trucking)</div>
                  <div class="card-subtitle">Tỷ giá riêng NASA có thể khác KCTC</div>
                </div>
                <button class="btn btn-primary btn-xs" id="btnVkImportNasaInline">Import NASA</button>
              </div>
              <div class="card-body">
                <div class="form-grid mb-2" style="grid-template-columns:1fr 1fr 1fr">
                  <div class="form-field"><label>Số Debit NASA</label><input type="text" data-vk-meta="nasaDebitNo" value="${esc(state.meta.nasaDebitNo || '')}" /></div>
                  <div class="form-field"><label>Ngày Debit NASA</label><input type="date" data-vk-meta="nasaDebitDate" value="${esc(state.meta.nasaDebitDate || '')}" /></div>
                  <div class="form-field"><label>Tỷ giá NASA (₫/$)</label><input type="number" step="10" data-vk-meta="nasaExRate" value="${nasaEx}" /></div>
                </div>
                <table class="data-table">
                  <thead><tr><th>Hạng mục NASA</th><th class="th-num">Thành tiền (VND)</th></tr></thead>
                  <tbody>
                    <tr><td>1. Local Charges (Chi hộ cảng / hãng tàu: ${nLoc.length} lô)</td><td class="td-num fw-bold">${Calc.fmtVND(nSum.localTotal)} ₫</td></tr>
                    <tr><td>2. Incoming (Customs In, Handling, Cont Truck: ${nIn.length} lô)</td><td class="td-num fw-bold">${Calc.fmtVND(nSum.incomingTotal)} ₫</td></tr>
                    <tr><td>3. Outgoing (Chứng từ + Trucking nội địa: ${nOut.length} D/O)</td><td class="td-num fw-bold">${Calc.fmtVND(nSum.outgoingTotal)} ₫</td></tr>
                    <tr style="background:#f8fafc"><td><strong>Tổng trước VAT</strong></td><td class="td-num fw-bold">${Calc.fmtVND(nSum.preVat)} ₫</td></tr>
                    <tr><td>VAT ${state.meta.vatRate}%</td><td class="td-num">${Calc.fmtVND(nSum.vat)} ₫</td></tr>
                    <tr style="background:#e0f2fe"><td><strong>TỔNG CỘNG NASA</strong></td><td class="td-num fw-bold" style="color:#0369a1;font-size:14px">${Calc.fmtVND(nSum.grandTotal)} ₫</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      `;
    } else if (sub === 'kctc_out') {
      const rK = state.rates.kctc;
      html += `
        <div class="toolbar">
          <div class="toolbar-left muted">Đơn giá KCTC: Đóng gói <strong>$${rK.outPackaging}/PL</strong> • Soạn <strong>$${rK.outSorting}/SKU</strong> • Lift on <strong>$${rK.outLiftOnCbm}/CBM</strong> • Pallet thêm <strong>$${rK.outPalletCharge}/PL</strong> • Tỷ giá <strong>${Calc.fmtVND(ex)}</strong></div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th class="th-center th-kctc">#</th><th class="th-kctc">DATE-OUT</th><th class="th-kctc">END USER</th><th class="th-kctc">D/O NO.</th>
                <th class="th-num th-kctc">PL kho</th><th class="th-num th-kctc">PL xuất</th><th class="th-num th-kctc">SKU</th>
                <th class="th-num th-kctc">Ton</th><th class="th-num th-kctc">CBM</th><th class="th-num th-kctc">Gia hạn (₫)</th>
                <th class="th-num th-kctc">Service (₫)</th><th class="th-num th-fee">Pack (₫)</th><th class="th-num th-fee">Sort (₫)</th>
                <th class="th-num th-fee">LiftOn (₫)</th><th class="th-num th-fee">PL Chg (₫)</th><th class="th-num th-fee">TOTAL (VND)</th><th class="th-center th-kctc">Xóa</th>
              </tr>
            </thead>
            <tbody>
              ${kOut.length === 0 ? `<tr><td colspan="17" class="text-center muted" style="padding:28px">Kỳ ${range.period} chưa có dữ liệu KCTC Outgoing.</td></tr>` : kOut.map((r, i) => {
                const c = Calc.calcVkKctcOutgoingRow(r, state.rates, ex);
                return `
                  <tr data-vkk-row="${r.id}">
                    <td class="td-center muted">${i + 1}</td>
                    <td><input type="date" class="cell-input w-md" data-vkk-out="${r.id}" data-field="dateOut" value="${esc(r.dateOut)}" /></td>
                    <td><input type="text" class="cell-input w-md" data-vkk-out="${r.id}" data-field="endUser" value="${esc(r.endUser)}" /></td>
                    <td><input type="text" class="cell-input w-md fw-bold" data-vkk-out="${r.id}" data-field="invoice" value="${esc(r.invoice)}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-vkk-out="${r.id}" data-field="pallet" value="${r.pallet || ''}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-vkk-out="${r.id}" data-field="packPallet" value="${r.packPallet || ''}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-vkk-out="${r.id}" data-field="sku" value="${r.sku || ''}" /></td>
                    <td><input type="number" step="0.001" class="cell-input num w-sm" data-vkk-out="${r.id}" data-field="ton" value="${r.ton || ''}" /></td>
                    <td><input type="number" step="0.001" class="cell-input num w-sm" data-vkk-out="${r.id}" data-field="cbm" value="${r.cbm || ''}" /></td>
                    <td><input type="number" step="1000" class="cell-input num w-sm" data-vkk-out="${r.id}" data-field="extVnd" value="${r.extVnd || ''}" /></td>
                    <td><input type="number" step="1000" class="cell-input num w-sm" data-vkk-out="${r.id}" data-field="serviceVnd" value="${r.serviceVnd || ''}" /></td>
                    <td class="td-num cell-calc">${c.packaging ? Calc.fmtVND(c.packaging) : '—'}</td>
                    <td class="td-num cell-calc">${c.sorting ? Calc.fmtVND(c.sorting) : '—'}</td>
                    <td class="td-num cell-calc">${c.liftOn ? Calc.fmtVND(c.liftOn) : '—'}</td>
                    <td class="td-num cell-calc">${c.palletCharge ? Calc.fmtVND(c.palletCharge) : '—'}</td>
                    <td class="td-num cell-total">${Calc.fmtVND(c.total)}</td>
                    <td class="td-center"><button class="btn btn-ghost btn-xs" data-del-vkk-out="${r.id}">✕</button></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="4">TỔNG KCTC OUTGOING (${kOut.length} D/O)</td>
                <td class="td-num">${kSum.outSums.pallet}</td><td class="td-num">${kSum.outSums.packPallet}</td><td class="td-num">${kSum.outSums.sku}</td>
                <td class="td-num">${Calc.fmtNum(kSum.outSums.ton, 3)}</td><td class="td-num">${Calc.fmtNum(kSum.outSums.cbm, 3)}</td>
                <td class="td-num">${Calc.fmtVND(kSum.outSums.extVnd)}</td><td class="td-num">${Calc.fmtVND(kSum.outSums.serviceVnd)}</td>
                <td class="td-num">${Calc.fmtVND(kSum.outSums.packaging)}</td><td class="td-num">${Calc.fmtVND(kSum.outSums.sorting)}</td>
                <td class="td-num">${Calc.fmtVND(kSum.outSums.liftOn)}</td><td class="td-num">${Calc.fmtVND(kSum.outSums.palletCharge)}</td>
                <td class="td-num">${Calc.fmtVND(kSum.outgoingTotal)} ₫</td><td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      `;
    } else if (sub === 'kctc_in') {
      const st = state.kctc.storage || {};
      html += `
        <div class="card-body">
          <h3 class="mb-2" style="color:var(--navy-900)">1. KCTC Incoming (Dỡ container nhập kho)</h3>
          <div class="table-wrap mb-3">
            <table class="data-table">
              <thead>
                <tr>
                  <th class="th-center th-kctc">#</th><th class="th-kctc">DATE-IN</th><th class="th-kctc">INVOICE</th><th class="th-kctc">B/L NO.</th>
                  <th class="th-kctc">CDS NO.</th><th class="th-num th-kctc">Pallet</th><th class="th-num th-kctc">20'</th><th class="th-num th-kctc">40'</th>
                  <th class="th-num th-kctc">Ton</th><th class="th-num th-kctc">CBM</th><th class="th-num th-fee">TOTAL (VND)</th><th class="th-center th-kctc">Xóa</th>
                </tr>
              </thead>
              <tbody>
                ${kIn.length === 0 ? `<tr><td colspan="12" class="text-center muted" style="padding:22px">Kỳ ${range.period} không có lô nhập KCTC.</td></tr>` : kIn.map((r, i) => {
                  const c = Calc.calcVkKctcIncomingRow(r, state.rates, ex);
                  return `
                    <tr>
                      <td class="td-center muted">${i + 1}</td>
                      <td><input type="date" class="cell-input w-md" data-vkk-in="${r.id}" data-field="dateIn" value="${esc(r.dateIn)}" /></td>
                      <td><input type="text" class="cell-input w-md fw-bold" data-vkk-in="${r.id}" data-field="invoice" value="${esc(r.invoice)}" /></td>
                      <td><input type="text" class="cell-input w-md" data-vkk-in="${r.id}" data-field="blNo" value="${esc(r.blNo)}" /></td>
                      <td><input type="text" class="cell-input w-md" data-vkk-in="${r.id}" data-field="cdsNo" value="${esc(r.cdsNo)}" /></td>
                      <td><input type="number" class="cell-input num w-xs" data-vkk-in="${r.id}" data-field="pallet" value="${r.pallet || ''}" /></td>
                      <td><input type="number" class="cell-input num w-xs" data-vkk-in="${r.id}" data-field="cont20" value="${r.cont20 || ''}" /></td>
                      <td><input type="number" class="cell-input num w-xs" data-vkk-in="${r.id}" data-field="cont40" value="${r.cont40 || ''}" /></td>
                      <td><input type="number" step="0.01" class="cell-input num w-sm" data-vkk-in="${r.id}" data-field="ton" value="${r.ton || ''}" /></td>
                      <td><input type="number" step="0.01" class="cell-input num w-sm" data-vkk-in="${r.id}" data-field="cbm" value="${r.cbm || ''}" /></td>
                      <td class="td-num cell-total">${Calc.fmtVND(c.total)}</td>
                      <td class="td-center"><button class="btn btn-ghost btn-xs" data-del-vkk-in="${r.id}">✕</button></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
              <tfoot><tr><td colspan="10">TỔNG INCOMING KCTC</td><td class="td-num">${Calc.fmtVND(kSum.incomingTotal)} ₫</td><td></td></tr></tfoot>
            </table>
          </div>

          <h3 class="mb-2" style="color:var(--navy-900)">2. KCTC Storage (Lưu kho theo Pallet / Ngày + ${state.rates.kctc.storageMgmtPct || 10}% Mgmt)</h3>
          <div class="two-col-equal">
            <div class="form-grid">
              <div class="form-field"><label>Tồn Pallet đầu kỳ (${range.fromVN})</label><input type="number" id="vkKctcOpenBal" value="${st.openingBalance || 0}" /></div>
              <div class="form-field"><label>Đơn giá KCTC (USD / PL / Ngày)</label><input type="number" step="0.005" id="vkKctcDayRate" value="${st.palletDayRate || 0.155}" /></div>
              <div class="form-field" style="grid-column:1/-1"><label>Tiền lưu kho cơ sở USD (để trống = tự cộng theo ngày)</label><input type="number" step="0.01" id="vkKctcOvUsd" value="${st.overrideUsd !== null && st.overrideUsd !== undefined ? st.overrideUsd : ''}" placeholder="Tự tính theo tồn ngày" /></div>
            </div>
            <table class="data-table">
              <tbody>
                <tr><td>Lưu kho cơ sở ($${Calc.fmtUSD(kSum.storageBaseUsd)} × ${Calc.fmtVND(ex)})</td><td class="td-num fw-bold">${Calc.fmtVND(kSum.storageVnd)} ₫</td></tr>
                <tr><td>Phí quản lý kho (${state.rates.kctc.storageMgmtPct || 10}%)</td><td class="td-num fw-bold">${Calc.fmtVND(kSum.mgmtVnd)} ₫</td></tr>
                <tr style="background:#fef3c7"><td><strong>Tổng Storage KCTC (VND)</strong></td><td class="td-num fw-bold">${Calc.fmtVND(kSum.storageTotal)} ₫</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else if (sub === 'nasa_out') {
      const rNa = state.rates.nasa;
      html += `
        <div class="toolbar" style="background:#f0f9ff">
          <div class="toolbar-left">
            <strong style="color:#0369a1">Tỷ giá NASA:</strong>
            <input type="number" step="10" class="tariff-input" style="width:88px" data-vk-meta="nasaExRate" value="${nasaEx}" /> ₫/$
            <span class="muted" style="margin-left:8px">Customs In: $${rNa.outCustomsIn} • Liq: $${rNa.outLiquidation} • DO: $${rNa.outDoCharge} • Ownership: $${rNa.outOwnership}</span>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th class="th-center">#</th><th>DATE-OUT</th><th>END USER</th><th>D/O NO.</th><th>CDS NO.</th>
                <th class="th-center">Cust In<br/>($${rNa.outCustomsIn})</th><th class="th-center">Liq<br/>($${rNa.outLiquidation})</th>
                <th class="th-center">DO<br/>($${rNa.outDoCharge})</th><th class="th-center">Owner<br/>($${rNa.outOwnership})</th>
                <th class="th-num">Trucking (VND)</th><th>Biển số xe</th><th>Tuyến / Ghi chú</th>
                <th class="th-num th-fee">TOTAL (VND)</th><th class="th-center">Xóa</th>
              </tr>
            </thead>
            <tbody>
              ${nOut.length === 0 ? `<tr><td colspan="14" class="text-center muted" style="padding:28px">Kỳ ${range.period} chưa có dữ liệu NASA Outgoing. Bấm <strong>Import NASA (.xlsx)</strong> hoặc <strong>+ Thêm D/O NASA</strong>.</td></tr>` : nOut.map((r, i) => {
                const c = Calc.calcVkNasaOutgoingRow(r, state.rates, nasaEx);
                return `
                  <tr>
                    <td class="td-center muted">${i + 1}</td>
                    <td><input type="date" class="cell-input w-md" data-vkn-out="${r.id}" data-field="dateOut" value="${esc(r.dateOut)}" /></td>
                    <td><input type="text" class="cell-input w-md" data-vkn-out="${r.id}" data-field="endUser" value="${esc(r.endUser)}" /></td>
                    <td><input type="text" class="cell-input w-md fw-bold" data-vkn-out="${r.id}" data-field="invoice" value="${esc(r.invoice)}" /></td>
                    <td><input type="text" class="cell-input w-md" data-vkn-out="${r.id}" data-field="cdsNo" value="${esc(r.cdsNo)}" /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-vkn-out="${r.id}" data-field="hasCustomsIn" ${r.hasCustomsIn ? 'checked' : ''} /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-vkn-out="${r.id}" data-field="hasLiquidation" ${r.hasLiquidation ? 'checked' : ''} /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-vkn-out="${r.id}" data-field="hasDoCharge" ${r.hasDoCharge ? 'checked' : ''} /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-vkn-out="${r.id}" data-field="hasOwnership" ${r.hasOwnership ? 'checked' : ''} /></td>
                    <td><input type="number" step="1000" class="cell-input num w-md" data-vkn-out="${r.id}" data-field="transportVnd" value="${r.transportVnd || ''}" /></td>
                    <td><input type="text" class="cell-input w-sm" data-vkn-out="${r.id}" data-field="truckNo" value="${esc(r.truckNo)}" /></td>
                    <td><input type="text" class="cell-input w-xl" data-vkn-out="${r.id}" data-field="route" value="${esc(r.route)}" /></td>
                    <td class="td-num cell-total">${Calc.fmtVND(c.total)}</td>
                    <td class="td-center"><button class="btn btn-ghost btn-xs" data-del-vkn-out="${r.id}">✕</button></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="9">TỔNG NASA OUTGOING (${nOut.length} D/O)</td>
                <td class="td-num">${Calc.fmtVND(nSum.outSums.transport)}</td>
                <td colspan="2"></td>
                <td class="td-num">${Calc.fmtVND(nSum.outgoingTotal)} ₫</td><td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      `;
    } else {
      html += `
        <div class="card-body">
          <h3 class="mb-2" style="color:var(--navy-900)">1. NASA Local Charges (Chi hộ cảng &amp; hãng tàu)</h3>
          <div class="table-wrap mb-3">
            <table class="data-table">
              <thead>
                <tr>
                  <th class="th-center">#</th><th>Ngày</th><th>Invoice</th><th>B/L NO.</th>
                  <th class="th-num">Cơ sở HT (₫)</th><th class="th-num">Lift Off (₫)</th>
                  <th class="th-num">Lift On + IMO (₫)</th><th class="th-num">Local Charge (₫)</th>
                  <th class="th-num th-fee">TOTAL (VND)</th><th class="th-center">Xóa</th>
                </tr>
              </thead>
              <tbody>
                ${nLoc.length === 0 ? `<tr><td colspan="10" class="text-center muted" style="padding:20px">Không có Local Charge kỳ ${range.period}.</td></tr>` : nLoc.map((r, i) => {
                  const c = Calc.calcVkNasaLocalRow(r);
                  return `
                    <tr>
                      <td class="td-center muted">${i + 1}</td>
                      <td><input type="date" class="cell-input w-md" data-vkn-loc="${r.id}" data-field="dateIn" value="${esc(r.dateIn)}" /></td>
                      <td><input type="text" class="cell-input w-md fw-bold" data-vkn-loc="${r.id}" data-field="invoice" value="${esc(r.invoice)}" /></td>
                      <td><input type="text" class="cell-input w-md" data-vkn-loc="${r.id}" data-field="blNo" value="${esc(r.blNo)}" /></td>
                      <td><input type="number" step="1000" class="cell-input num w-md" data-vkn-loc="${r.id}" data-field="infraVnd" value="${r.infraVnd || ''}" /></td>
                      <td><input type="number" step="1000" class="cell-input num w-md" data-vkn-loc="${r.id}" data-field="liftOffVnd" value="${r.liftOffVnd || ''}" /></td>
                      <td><input type="number" step="1000" class="cell-input num w-md" data-vkn-loc="${r.id}" data-field="liftOnImoVnd" value="${r.liftOnImoVnd || ''}" /></td>
                      <td><input type="number" step="1000" class="cell-input num w-md" data-vkn-loc="${r.id}" data-field="localChargeVnd" value="${r.localChargeVnd || ''}" /></td>
                      <td class="td-num cell-total">${Calc.fmtVND(c.total)}</td>
                      <td class="td-center"><button class="btn btn-ghost btn-xs" data-del-vkn-loc="${r.id}">✕</button></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
              <tfoot><tr><td colspan="8">TỔNG LOCAL CHARGE</td><td class="td-num">${Calc.fmtVND(nSum.localTotal)} ₫</td><td></td></tr></tfoot>
            </table>
          </div>

          <h3 class="mb-2" style="color:var(--navy-900)">2. NASA Incoming (Khai HQ nhập, Handling &amp; Kéo container)</h3>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th class="th-center">#</th><th>Ngày</th><th>Invoice</th><th>B/L NO.</th>
                  <th class="th-center">Cust In ($${state.rates.nasa.inCustoms})</th><th class="th-center">Handling ($${state.rates.nasa.inHandling})</th>
                  <th class="th-num">Trucking Cont (VND)</th><th>Biển số xe</th><th>Tuyến</th>
                  <th class="th-num th-fee">TOTAL (VND)</th><th class="th-center">Xóa</th>
                </tr>
              </thead>
              <tbody>
                ${nIn.length === 0 ? `<tr><td colspan="11" class="text-center muted" style="padding:20px">Không có lô Incoming NASA kỳ ${range.period}.</td></tr>` : nIn.map((r, i) => {
                  const c = Calc.calcVkNasaIncomingRow(r, state.rates, nasaEx);
                  return `
                    <tr>
                      <td class="td-center muted">${i + 1}</td>
                      <td><input type="date" class="cell-input w-md" data-vkn-in="${r.id}" data-field="dateIn" value="${esc(r.dateIn)}" /></td>
                      <td><input type="text" class="cell-input w-md fw-bold" data-vkn-in="${r.id}" data-field="invoice" value="${esc(r.invoice)}" /></td>
                      <td><input type="text" class="cell-input w-md" data-vkn-in="${r.id}" data-field="blNo" value="${esc(r.blNo)}" /></td>
                      <td class="td-center"><input type="checkbox" class="cell-check" data-vkn-in="${r.id}" data-field="hasCustomsIn" ${r.hasCustomsIn ? 'checked' : ''} /></td>
                      <td class="td-center"><input type="checkbox" class="cell-check" data-vkn-in="${r.id}" data-field="hasHandling" ${r.hasHandling ? 'checked' : ''} /></td>
                      <td><input type="number" step="1000" class="cell-input num w-md" data-vkn-in="${r.id}" data-field="transportVnd" value="${r.transportVnd || ''}" /></td>
                      <td><input type="text" class="cell-input w-sm" data-vkn-in="${r.id}" data-field="truckNo" value="${esc(r.truckNo)}" /></td>
                      <td><input type="text" class="cell-input w-xl" data-vkn-in="${r.id}" data-field="route" value="${esc(r.route)}" /></td>
                      <td class="td-num cell-total">${Calc.fmtVND(c.total)}</td>
                      <td class="td-center"><button class="btn btn-ghost btn-xs" data-del-vkn-in="${r.id}">✕</button></td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
              <tfoot><tr><td colspan="9">TỔNG INCOMING NASA</td><td class="td-num">${Calc.fmtVND(nSum.incomingTotal)} ₫</td><td></td></tr></tfoot>
            </table>
          </div>
        </div>
      `;
    }

    html += `</div>`;
    return html;
  }

  // ==================== TAB 3: DEBIT NOTE KONOIKE -> VI KHỔNG (VND) ====================
  function renderClientTab(state, ui) {
    const Calc = window.KonoikeApp.Calc;
    const range = Calc.getPeriodRange(state.meta);
    const ex = Calc.num(state.meta.exRate) || 26080;
    const rN = state.rates.konoike;

    const cSum = Calc.calcVkClientSummary(state);
    const kSum = Calc.calcVkKctcSummary(state);
    const nSum = Calc.calcVkNasaSummary(state);
    const vendorPreVat = kSum.preVat + nSum.preVat;
    const profitPreVat = cSum.preVat - vendorPreVat;
    const marginPct = cSum.preVat > 0 ? Calc.round((profitPreVat / cSum.preVat) * 100, 1) : 0;

    const sub = ui.nishiSub || 'total';
    const outList = state.nishi.outgoing || [];
    const inList = state.nishi.incoming || [];

    let html = `
      <div class="import-strip" data-dropzone="nishi">
        <div class="import-strip-info">
          <div class="import-strip-icon" style="background:#d1fae5;color:#059669;">💼</div>
          <div>
            <strong>Debit Note ${esc(state.meta.companyName)} → VI KHỔNG (VND) — Kỳ ${range.period}</strong>
            <div class="muted">Tổng hợp 1 chạm từ KCTC + NASA, chỉnh sửa trực tiếp từng dòng hoặc xuất Excel 5 sheet chuẩn VND có công thức.</div>
          </div>
        </div>
        <div class="import-strip-actions">
          <button class="btn btn-primary btn-sm" id="btnVkMergeToClient2">⚡ Tổng hợp từ KCTC + NASA</button>
          <button class="btn btn-outline btn-sm" id="btnVkImportClient">📥 Import Debit Vi Khổng</button>
          <button class="btn btn-success btn-sm" id="btnVkExportClient">⬇ Xuất Excel Debit Vi Khổng (VND)</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-label">Incoming + Outgoing (VND)</span>
          <span class="kpi-value">${Calc.fmtVND(cSum.incomingTotal + cSum.outgoingTotal)} ₫</span>
          <span class="kpi-sub">In: ${Calc.fmtVND(cSum.incomingTotal)} ₫ • Out: ${Calc.fmtVND(cSum.outgoingTotal)} ₫ (${outList.length} D/O)</span>
        </div>
        <div class="kpi-card sky">
          <span class="kpi-label">Storage (+${rN.storageMgmtPct || 15}% Mgmt)</span>
          <span class="kpi-value">${Calc.fmtVND(cSum.storageTotal)} ₫</span>
          <span class="kpi-sub">Base: $${Calc.fmtUSD(cSum.storageBaseUsd)} (${Calc.fmtVND(cSum.storageVnd)} ₫) + Mgmt ${Calc.fmtVND(cSum.mgmtVnd)} ₫</span>
        </div>
        <div class="kpi-card green">
          <span class="kpi-label">Grand Total Vi Khổng (Gồm VAT ${state.meta.vatRate}%)</span>
          <span class="kpi-value">${Calc.fmtVND(cSum.grandTotal)} ₫</span>
          <span class="kpi-sub">Chưa VAT: ${Calc.fmtVND(cSum.preVat)} ₫ • VAT: ${Calc.fmtVND(cSum.vat)} ₫</span>
        </div>
        <div class="kpi-card ${profitPreVat >= 0 ? 'green' : 'rose'}">
          <span class="kpi-label">Lợi nhuận gộp (Konoike − KCTC − NASA)</span>
          <span class="kpi-value" style="color:${profitPreVat >= 0 ? 'var(--emerald-600)' : 'var(--rose-600)'}">${profitPreVat >= 0 ? '+' : ''}${Calc.fmtVND(profitPreVat)} ₫</span>
          <span class="kpi-sub">Margin: <strong>${marginPct}%</strong> • 2 NCC chưa VAT: ${Calc.fmtVND(vendorPreVat)} ₫</span>
        </div>
      </div>

      <div class="card">
        <div class="sub-tabs">
          <div class="sub-tab-group">
            <button class="sub-tab ${sub === 'total' ? 'active' : ''}" data-nishi-sub="total">1. TOTAL &amp; Lợi nhuận (VND)</button>
            <button class="sub-tab ${sub === 'out' ? 'active' : ''}" data-nishi-sub="out">2. Outgoing (${outList.length})</button>
            <button class="sub-tab ${sub === 'in' ? 'active' : ''}" data-nishi-sub="in">3. Incoming (${inList.length})</button>
            <button class="sub-tab ${sub === 'storage' ? 'active' : ''}" data-nishi-sub="storage">4. Storage &amp; Tồn theo ngày</button>
          </div>
          <div class="toolbar-right">
            ${sub === 'out' ? `<button class="btn btn-primary btn-sm" id="btnVkAddClientOut">+ Thêm D/O Vi Khổng</button>` : ''}
            ${sub === 'in' ? `<button class="btn btn-primary btn-sm" id="btnVkAddClientIn">+ Thêm lô Nhập</button>` : ''}
          </div>
        </div>
    `;

    if (sub === 'total') {
      const diffIn = cSum.incomingTotal - (kSum.incomingTotal + nSum.localTotal + nSum.incomingTotal);
      const diffOut = cSum.outgoingTotal - (kSum.outgoingTotal + nSum.outgoingTotal);
      const diffSt = cSum.storageTotal - kSum.storageTotal;
      html += `
        <div class="card-body">
          <div class="two-col">
            <div class="dn-sheet-preview">
              <div class="dn-header-grid">
                <div>
                  <div class="dn-company-banner">
                    <span class="dn-company-badge" style="background:#059669">${esc(state.meta.companyName)}</span>
                    <span class="muted">FOR ACCOUNT OF</span>
                  </div>
                  <div style="font-size:13px">
                    <div><strong>${esc(state.meta.customerName)}</strong></div>
                    <div class="muted">${esc(state.meta.customerAddress1)}</div>
                    <div class="muted">${esc(state.meta.customerAddress2)}</div>
                    <div class="muted">${esc(state.meta.customerTelFax)} • ${esc(state.meta.customerEmail)}</div>
                  </div>
                </div>
                <div class="dn-meta-box">
                  <div style="font-weight:800;color:#065f46;margin-bottom:8px;font-size:13px;">${esc(state.meta.contractTitle)}</div>
                  <div class="dn-meta-row"><label>DEBIT NOTE NO.:</label><input type="text" class="search-input" style="min-width:130px;width:150px;font-weight:700;background:#fefce8" data-meta="nishiDebitNo" value="${esc(state.meta.nishiDebitNo)}" /></div>
                  <div class="dn-meta-row"><label>DATE:</label><input type="date" class="search-input" style="min-width:130px;width:150px" data-meta="nishiDebitDate" value="${esc(state.meta.nishiDebitDate)}" /></div>
                  <div class="dn-meta-row"><label>VAT (%):</label><input type="number" class="search-input" style="min-width:80px;width:80px;text-align:right" data-meta="vatRate" value="${state.meta.vatRate}" /></div>
                </div>
              </div>

              <table class="data-table">
                <thead><tr><th class="th-center" style="width:50px">No.</th><th>Subject</th><th class="th-num">Amount (VND)</th></tr></thead>
                <tbody>
                  <tr><td class="td-center">1</td><td><strong>INCOMING TO BWH</strong></td><td class="td-num fw-bold">${Calc.fmtVND(cSum.incomingTotal)} ₫</td></tr>
                  <tr><td class="td-center">2</td><td><strong>OUTGOING FROM BWH</strong></td><td class="td-num fw-bold">${Calc.fmtVND(cSum.outgoingTotal)} ₫</td></tr>
                  <tr><td class="td-center">3</td><td><strong>STORAGE CHARGE</strong></td><td class="td-num fw-bold">${Calc.fmtVND(cSum.storageTotal)} ₫</td></tr>
                  <tr style="background:#f8fafc"><td colspan="2" class="fw-bold">Total:</td><td class="td-num fw-bold">${Calc.fmtVND(cSum.preVat)} ₫</td></tr>
                  <tr><td colspan="2">VAT ${state.meta.vatRate}%</td><td class="td-num">${Calc.fmtVND(cSum.vat)} ₫</td></tr>
                  <tr style="background:#d1fae5"><td colspan="2" class="fw-bold" style="font-size:14px;color:#065f46">Grand Total (VND)</td><td class="td-num fw-bold" style="font-size:15px;color:#065f46">${Calc.fmtVND(cSum.grandTotal)} ₫</td></tr>
                </tbody>
              </table>
            </div>

            <div>
              <div class="card" style="margin-bottom:14px">
                <div class="card-header">
                  <div>
                    <div class="card-title">Đối chiếu Lợi nhuận: Konoike vs (KCTC + NASA)</div>
                    <div class="card-subtitle">Tất cả tính theo VND chưa VAT</div>
                  </div>
                </div>
                <div class="table-wrap no-max-h">
                  <table class="data-table">
                    <thead><tr><th>Hạng mục</th><th class="th-num">Konoike thu</th><th class="th-num">KCTC</th><th class="th-num">NASA</th><th class="th-num">Lợi nhuận (₫)</th></tr></thead>
                    <tbody>
                      <tr>
                        <td>1. Incoming + Local</td>
                        <td class="td-num">${Calc.fmtVND(cSum.incomingTotal)}</td>
                        <td class="td-num">${Calc.fmtVND(kSum.incomingTotal)}</td>
                        <td class="td-num">${Calc.fmtVND(nSum.localTotal + nSum.incomingTotal)}</td>
                        <td class="td-num ${diffIn >= 0 ? 'profit-positive' : 'profit-negative'}">${diffIn >= 0 ? '+' : ''}${Calc.fmtVND(diffIn)}</td>
                      </tr>
                      <tr>
                        <td>2. Outgoing</td>
                        <td class="td-num">${Calc.fmtVND(cSum.outgoingTotal)}</td>
                        <td class="td-num">${Calc.fmtVND(kSum.outgoingTotal)}</td>
                        <td class="td-num">${Calc.fmtVND(nSum.outgoingTotal)}</td>
                        <td class="td-num ${diffOut >= 0 ? 'profit-positive' : 'profit-negative'}">${diffOut >= 0 ? '+' : ''}${Calc.fmtVND(diffOut)}</td>
                      </tr>
                      <tr>
                        <td>3. Storage</td>
                        <td class="td-num">${Calc.fmtVND(cSum.storageTotal)}</td>
                        <td class="td-num">${Calc.fmtVND(kSum.storageTotal)}</td>
                        <td class="td-num muted">—</td>
                        <td class="td-num ${diffSt >= 0 ? 'profit-positive' : 'profit-negative'}">${diffSt >= 0 ? '+' : ''}${Calc.fmtVND(diffSt)}</td>
                      </tr>
                      <tr style="background:#ecfdf5">
                        <td><strong>Tổng trước VAT</strong></td>
                        <td class="td-num fw-bold">${Calc.fmtVND(cSum.preVat)}</td>
                        <td class="td-num fw-bold">${Calc.fmtVND(kSum.preVat)}</td>
                        <td class="td-num fw-bold">${Calc.fmtVND(nSum.preVat)}</td>
                        <td class="td-num ${profitPreVat >= 0 ? 'profit-positive' : 'profit-negative'}" style="font-size:13.5px">${profitPreVat >= 0 ? '+' : ''}${Calc.fmtVND(profitPreVat)} (${marginPct}%)</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div class="card" style="margin-bottom:0">
                <div class="card-header"><div class="card-title">Cơ cấu phí Outgoing thu Vi Khổng (VND)</div></div>
                <div class="table-wrap no-max-h">
                  <table class="data-table">
                    <tbody>
                      <tr><td>Chứng từ HQ (Customs In/Out, Liq, DO, Ownership)</td><td class="td-num fw-bold">${Calc.fmtVND(cSum.outSums.customsIn + cSum.outSums.customsOut + cSum.outSums.liquidation + cSum.outSums.doCharge + cSum.outSums.ownership)} ₫</td></tr>
                      <tr><td>Kho vận (Packaging + Sorting + Lift On + Pallet + Gia hạn)</td><td class="td-num fw-bold">${Calc.fmtVND(cSum.outSums.packaging + cSum.outSums.sorting + cSum.outSums.liftOn + cSum.outSums.palletCharge + cSum.outSums.extension + cSum.outSums.service)} ₫</td></tr>
                      <tr><td>Trucking giao hàng nội địa</td><td class="td-num fw-bold">${Calc.fmtVND(cSum.outSums.transport)} ₫</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    } else if (sub === 'out') {
      html += `
        <div class="toolbar" style="background:#ecfdf5">
          <div class="toolbar-left muted">Đơn giá Konoike (× ${Calc.fmtVND(ex)}): CustIn $${rN.outCustomsIn} • Liq $${rN.outLiquidation} • DO $${rN.outDoCharge} • Owner $${rN.outOwnership} • Pack $${rN.outPackaging}/PL • Sort $${rN.outSorting}/SKU • LiftOn $${rN.outLiftOnCbm}/CBM (Min $${rN.outLiftOnMin}) • PL $${rN.outPalletCharge} • Ext $${rN.outExtension}</div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th class="th-center">#</th><th>DATE</th><th>END USER</th><th>D/O NO.</th>
                <th class="th-num">PL</th><th class="th-num">Pack</th><th class="th-num">PL KC</th>
                <th class="th-num">SKU</th><th class="th-num">CBM</th>
                <th class="th-center">C.In</th><th class="th-center">Liq</th><th class="th-center">DO</th><th class="th-center">Own</th><th class="th-center">Ext</th>
                <th class="th-num">Trucking (₫)</th><th>Biển số xe</th>
                <th class="th-num th-fee">Chứng từ (₫)</th><th class="th-num th-fee">Kho vận (₫)</th><th class="th-num th-fee">TOTAL (VND)</th><th class="th-center">Xóa</th>
              </tr>
            </thead>
            <tbody>
              ${outList.length === 0 ? `<tr><td colspan="20" class="text-center muted" style="padding:28px">Chưa có dòng Outgoing Vi Khổng. Bấm <strong>⚡ Tổng hợp từ KCTC + NASA</strong>.</td></tr>` : outList.map((r, i) => {
                const c = Calc.calcVkClientOutgoingRow(r, state.rates, ex);
                const docVnd = c.customsOut + c.customsIn + c.liquidation + c.doCharge + c.ownership;
                const whVnd = c.packaging + c.sorting + c.liftOn + c.palletCharge + c.extension + c.service;
                return `
                  <tr data-vkc-row="${r.id}">
                    <td class="td-center muted">${i + 1}</td>
                    <td><input type="date" class="cell-input w-md" data-vkc-out="${r.id}" data-field="dateOut" value="${esc(r.dateOut)}" /></td>
                    <td><input type="text" class="cell-input w-md" data-vkc-out="${r.id}" data-field="endUser" value="${esc(r.endUser)}" /></td>
                    <td><input type="text" class="cell-input w-md fw-bold" data-vkc-out="${r.id}" data-field="invoice" value="${esc(r.invoice)}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-vkc-out="${r.id}" data-field="pallet" value="${r.pallet || ''}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-vkc-out="${r.id}" data-field="packPallet" value="${r.packPallet || ''}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-vkc-out="${r.id}" data-field="palletKctc" value="${r.palletKctc || ''}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-vkc-out="${r.id}" data-field="sku" value="${r.sku || ''}" /></td>
                    <td><input type="number" step="0.001" class="cell-input num w-sm" data-vkc-out="${r.id}" data-field="cbm" value="${r.cbm || ''}" /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-vkc-out="${r.id}" data-field="hasCustomsIn" ${r.hasCustomsIn ? 'checked' : ''} /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-vkc-out="${r.id}" data-field="hasLiquidation" ${r.hasLiquidation ? 'checked' : ''} /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-vkc-out="${r.id}" data-field="hasDoCharge" ${r.hasDoCharge ? 'checked' : ''} /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-vkc-out="${r.id}" data-field="hasOwnership" ${r.hasOwnership ? 'checked' : ''} /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-vkc-out="${r.id}" data-field="hasExtension" ${r.hasExtension ? 'checked' : ''} /></td>
                    <td><input type="number" step="1000" class="cell-input num w-md" data-vkc-out="${r.id}" data-field="transportVnd" value="${r.transportVnd || ''}" /></td>
                    <td><input type="text" class="cell-input w-sm" data-vkc-out="${r.id}" data-field="truckNo" value="${esc(r.truckNo)}" /></td>
                    <td class="td-num cell-calc">${Calc.fmtVND(docVnd)}</td>
                    <td class="td-num cell-calc">${Calc.fmtVND(whVnd)}</td>
                    <td class="td-num cell-total">${Calc.fmtVND(c.total)}</td>
                    <td class="td-center"><button class="btn btn-ghost btn-xs" data-del-vkc-out="${r.id}">✕</button></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
            <tfoot>
              <tr>
                <td colspan="4">SUB TOTAL (${outList.length} D/O)</td>
                <td class="td-num">${cSum.outSums.pallet}</td><td class="td-num">${cSum.outSums.packPallet}</td><td class="td-num">${cSum.outSums.palletKctc}</td>
                <td class="td-num">${cSum.outSums.sku}</td><td class="td-num">${Calc.fmtNum(cSum.outSums.cbm, 3)}</td>
                <td colspan="5"></td>
                <td class="td-num">${Calc.fmtVND(cSum.outSums.transport)}</td><td></td>
                <td class="td-num">${Calc.fmtVND(cSum.outSums.customsOut + cSum.outSums.customsIn + cSum.outSums.liquidation + cSum.outSums.doCharge + cSum.outSums.ownership)}</td>
                <td class="td-num">${Calc.fmtVND(cSum.outSums.packaging + cSum.outSums.sorting + cSum.outSums.liftOn + cSum.outSums.palletCharge + cSum.outSums.extension + cSum.outSums.service)}</td>
                <td class="td-num">${Calc.fmtVND(cSum.outgoingTotal)} ₫</td><td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      `;
    } else if (sub === 'in') {
      html += `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th class="th-center">#</th><th>DATE-IN</th><th>INVOICE</th><th>B/L NO.</th>
                <th class="th-num">PL</th><th class="th-num">20'</th><th class="th-num">40'</th>
                <th class="th-center">C.In</th><th class="th-center">Handl</th>
                <th class="th-num">LiftOff (₫)</th><th class="th-num">LiftOn+IMO (₫)</th><th class="th-num">Local (₫)</th><th class="th-num">Trucking (₫)</th>
                <th>Biển số xe</th><th class="th-num th-fee">TOTAL (VND)</th><th class="th-center">Xóa</th>
              </tr>
            </thead>
            <tbody>
              ${inList.length === 0 ? `<tr><td colspan="16" class="text-center muted" style="padding:28px">Kỳ ${range.period} không có lô nhập (Incoming = 0 ₫).</td></tr>` : inList.map((r, i) => {
                const c = Calc.calcVkClientIncomingRow(r, state.rates, ex);
                return `
                  <tr>
                    <td class="td-center muted">${i + 1}</td>
                    <td><input type="date" class="cell-input w-md" data-vkc-in="${r.id}" data-field="dateIn" value="${esc(r.dateIn)}" /></td>
                    <td><input type="text" class="cell-input w-md fw-bold" data-vkc-in="${r.id}" data-field="invoice" value="${esc(r.invoice)}" /></td>
                    <td><input type="text" class="cell-input w-md" data-vkc-in="${r.id}" data-field="blNo" value="${esc(r.blNo)}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-vkc-in="${r.id}" data-field="pallet" value="${r.pallet || ''}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-vkc-in="${r.id}" data-field="cont20" value="${r.cont20 || ''}" /></td>
                    <td><input type="number" class="cell-input num w-xs" data-vkc-in="${r.id}" data-field="cont40" value="${r.cont40 || ''}" /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-vkc-in="${r.id}" data-field="hasCustomsIn" ${r.hasCustomsIn ? 'checked' : ''} /></td>
                    <td class="td-center"><input type="checkbox" class="cell-check" data-vkc-in="${r.id}" data-field="hasHandling" ${r.hasHandling ? 'checked' : ''} /></td>
                    <td><input type="number" step="1000" class="cell-input num w-sm" data-vkc-in="${r.id}" data-field="liftOffVnd" value="${r.liftOffVnd || ''}" /></td>
                    <td><input type="number" step="1000" class="cell-input num w-sm" data-vkc-in="${r.id}" data-field="liftOnImoVnd" value="${r.liftOnImoVnd || ''}" /></td>
                    <td><input type="number" step="1000" class="cell-input num w-md" data-vkc-in="${r.id}" data-field="localChargeVnd" value="${r.localChargeVnd || ''}" /></td>
                    <td><input type="number" step="1000" class="cell-input num w-md" data-vkc-in="${r.id}" data-field="transportVnd" value="${r.transportVnd || ''}" /></td>
                    <td><input type="text" class="cell-input w-sm" data-vkc-in="${r.id}" data-field="truckNo" value="${esc(r.truckNo)}" /></td>
                    <td class="td-num cell-total">${Calc.fmtVND(c.total)}</td>
                    <td class="td-center"><button class="btn btn-ghost btn-xs" data-del-vkc-in="${r.id}">✕</button></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
            <tfoot><tr><td colspan="14">TỔNG INCOMING (VND)</td><td class="td-num">${Calc.fmtVND(cSum.incomingTotal)} ₫</td><td></td></tr></tfoot>
          </table>
        </div>
      `;
    } else {
      const st = state.nishi.storage || {};
      const daily = Calc.calcDailyStorage(state.meta, st.openingBalance || 0, inList, outList, st.dailyOverrides || {});
      html += `
        <div class="card-body">
          <div class="two-col-equal mb-3">
            <div>
              <h3 class="mb-2" style="color:var(--navy-900)">Cấu hình Lưu kho Vi Khổng (VND)</h3>
              <div class="form-grid">
                <div class="form-field"><label>Tồn Pallet đầu kỳ (${daily.range.fromVN})</label><input type="number" id="vkClientOpenBal" value="${st.openingBalance || 0}" /></div>
                <div class="form-field"><label>Đơn giá Konoike (USD / PL / Ngày)</label><input type="number" step="0.01" id="vkClientDayRate" value="${st.palletDayRate || 0.16}" /></div>
                <div class="form-field"><label>WH Management Fee (%)</label><input type="number" step="1" id="vkClientMgmtPct" value="${rN.storageMgmtPct || 15}" /></div>
                <div class="form-field"><label>Base Storage USD (trống = tự cộng ngày)</label><input type="number" step="0.01" id="vkClientOvUsd" value="${st.overrideUsd !== null && st.overrideUsd !== undefined ? st.overrideUsd : ''}" placeholder="Tự tính" /></div>
              </div>
            </div>
            <div>
              <h3 class="mb-2" style="color:var(--navy-900)">Tổng hợp Storage Charge (VND)</h3>
              <table class="data-table">
                <tbody>
                  <tr><td>1. Lưu kho ($${Calc.fmtUSD(cSum.storageBaseUsd)} × ${Calc.fmtVND(ex)})</td><td class="td-num fw-bold">${Calc.fmtVND(cSum.storageVnd)} ₫</td></tr>
                  <tr><td>2. WH Management Fee (${rN.storageMgmtPct || 15}%)</td><td class="td-num fw-bold">${Calc.fmtVND(cSum.mgmtVnd)} ₫</td></tr>
                  <tr style="background:#d1fae5"><td><strong>Subtotal Storage (VND)</strong></td><td class="td-num fw-bold" style="font-size:14px">${Calc.fmtVND(cSum.storageTotal)} ₫</td></tr>
                  <tr><td class="muted">Tồn Pallet cuối kỳ (${daily.range.toVN})</td><td class="td-num fw-bold">${daily.closingBalance} PL (Nhập +${daily.totalIn} / Xuất -${daily.totalOut})</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div class="flex justify-between items-center mb-2">
            <strong>Storage Charge in Detail ${esc(daily.range.englishRange)}</strong>
            <button class="btn btn-outline btn-xs" id="btnResetDailyOverrides">Khôi phục tự động theo ngày</button>
          </div>
          <div class="table-wrap no-max-h">
            <table class="data-table daily-table">
              <thead><tr><th class="sticky-col">Mô tả</th><th>Đầu kỳ</th><th>Tổng</th>${daily.series.map(d => `<th>${d.day}</th>`).join('')}</tr></thead>
              <tbody>
                <tr><td class="sticky-col fw-bold">1. In-coming (PL)</td><td class="muted">—</td><td class="fw-bold">${daily.totalIn}</td>${daily.series.map(d => `<td><input type="number" class="daily-input" style="${d.hasOverrideIn ? 'background:#fef3c7' : ''}" data-daily-in="${d.iso}" value="${d.inQty || ''}" /></td>`).join('')}</tr>
                <tr><td class="sticky-col fw-bold">2. Out-going (PL)</td><td class="muted">—</td><td class="fw-bold">${daily.totalOut}</td>${daily.series.map(d => `<td><input type="number" class="daily-input" style="${d.hasOverrideOut ? 'background:#fef3c7' : ''}" data-daily-out="${d.iso}" value="${d.outQty || ''}" /></td>`).join('')}</tr>
                <tr style="background:#ecfdf5"><td class="sticky-col fw-bold" style="background:#ecfdf5">3. Balance Q'ty (PL)</td><td class="fw-bold">${daily.openingBalance}</td><td class="fw-bold" style="color:#065f46">${daily.closingBalance}</td>${daily.series.map(d => `<td class="fw-bold">${d.balance}</td>`).join('')}</tr>
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    html += `</div>`;
    return html;
  }

  // ==================== TAB 4: 3-COLUMN TARIFF (KCTC | NASA | KONOIKE -> VI KHỔNG) ====================
  function renderTariffTab(state) {
    const Calc = window.KonoikeApp.Calc;
    const groups = [
      { key: 'outgoing', title: '1. PHÍ XUẤT KHO & CHỨNG TỪ (OUTGOING — USD, QUY ĐỔI VND)' },
      { key: 'incoming', title: '2. PHÍ NHẬP KHO (INCOMING — USD, QUY ĐỔI VND)' },
      { key: 'storage', title: '3. PHÍ LƯU KHO (STORAGE)' }
    ];

    function renderGroup(gKey) {
      const items = (state.tariffItems || []).filter(t => t.group === gKey);
      return `
        <div class="table-wrap no-max-h">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tên chi phí</th><th>ĐVT</th><th class="th-center">NCC</th>
                <th class="th-num th-kctc">KCTC ($)</th><th class="th-num" style="background:#0369a1">NASA ($)</th>
                <th class="th-num" style="background:#065f46">KONOIKE ($)</th><th class="th-num">Lãi / ĐV</th><th>Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              ${items.map(t => {
                const hasK = t.kctcPrice !== null && t.kctcPrice !== undefined && t.kctcPrice !== '';
                const hasNa = t.nasaPrice !== null && t.nasaPrice !== undefined && t.nasaPrice !== '';
                const hasKn = t.konoikePrice !== null && t.konoikePrice !== undefined && t.konoikePrice !== '';
                const cost = (hasK ? Calc.num(t.kctcPrice) : 0) + (hasNa ? Calc.num(t.nasaPrice) : 0);
                const diff = (hasKn && (hasK || hasNa)) ? Calc.round(Calc.num(t.konoikePrice) - cost, 2) : null;
                return `
                  <tr>
                    <td><input type="text" class="tariff-edit-input fw-bold" data-vkt-id="${t.id}" data-tfield="name" value="${esc(t.name)}" /></td>
                    <td class="muted">${esc(t.unit)}</td>
                    <td class="td-center"><span class="badge ${t.vendor === 'NASA' ? 'badge-info' : 'badge-warn'}">${esc(t.vendor || 'KCTC')}</span></td>
                    <td class="td-num">${t.kctcKey ? `<input type="number" step="0.1" class="tariff-input" data-vkt-id="${t.id}" data-tfield="kctcPrice" value="${hasK ? t.kctcPrice : ''}" />` : '<span class="muted">—</span>'}</td>
                    <td class="td-num">${t.nasaKey ? `<input type="number" step="0.5" class="tariff-input" data-vkt-id="${t.id}" data-tfield="nasaPrice" value="${hasNa ? t.nasaPrice : ''}" />` : '<span class="muted">—</span>'}</td>
                    <td class="td-num">${t.vkKey ? `<input type="number" step="0.5" class="tariff-input" data-vkt-id="${t.id}" data-tfield="konoikePrice" value="${hasKn ? t.konoikePrice : ''}" />` : '<span class="muted">—</span>'}</td>
                    <td class="td-num">${diff !== null ? `<span class="${diff >= 0 ? 'profit-positive' : 'profit-negative'}">${diff >= 0 ? '+' : ''}${Calc.fmtUSD(diff)}</span>` : '<span class="muted">—</span>'}</td>
                    <td class="muted">${esc(t.note || '')}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    return `
      <div class="two-col">
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Bảng Đơn Giá 3 Cột: KCTC | NASA | KONOIKE → VI KHỔNG</div>
              <div class="card-subtitle">Chỉnh giá trực tiếp ở ô nhập — toàn bộ các bảng KCTC, NASA và Vi Khổng tự tính lại ngay lập tức.</div>
            </div>
            <button class="btn btn-outline btn-sm" id="btnVkResetTariff">Khôi phục giá chuẩn Vi Khổng</button>
          </div>
          <div class="card-body">
            ${groups.map(g => `<div class="tariff-section-title">${g.title}</div>${renderGroup(g.key)}`).join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-header"><div class="card-title">Thông tin Khách hàng VI KHỔNG &amp; Hợp đồng</div></div>
          <div class="card-body">
            <div class="form-grid" style="grid-template-columns:1fr">
              <div class="form-field"><label>Tên công ty phát hành</label><input type="text" data-meta="companyName" value="${esc(state.meta.companyName)}" /></div>
              <div class="form-field"><label>Tên khách hàng</label><input type="text" data-meta="customerName" value="${esc(state.meta.customerName)}" /></div>
              <div class="form-field"><label>Bộ phận / Địa chỉ 1</label><input type="text" data-meta="customerAddress1" value="${esc(state.meta.customerAddress1)}" /></div>
              <div class="form-field"><label>Địa chỉ 2</label><input type="text" data-meta="customerAddress2" value="${esc(state.meta.customerAddress2)}" /></div>
              <div class="form-field"><label>ATTN</label><input type="text" data-meta="customerTelFax" value="${esc(state.meta.customerTelFax)}" /></div>
              <div class="form-field"><label>Email</label><input type="email" data-meta="customerEmail" value="${esc(state.meta.customerEmail)}" /></div>
              <div class="form-field"><label>Số hợp đồng</label><input type="text" data-meta="contractNo" value="${esc(state.meta.contractNo)}" /></div>
              <div class="form-field"><label>Thuế suất VAT (%)</label><input type="number" step="1" data-meta="vatRate" value="${state.meta.vatRate}" /></div>
            </div>
            <div class="mt-3" style="padding-top:14px;border-top:1px solid var(--slate-200)">
              <button class="btn btn-danger btn-sm" id="btnClearPeriodData">Xóa dữ liệu KCTC / NASA / Debit của kỳ này</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ==================== EVENT BINDING FOR VI KHỔNG ====================
  function bindEvents(root, ctx) {
    const { state, ui, saveStore, render, toast, setMetaField } = ctx;
    const Calc = window.KonoikeApp.Calc;
    const Defaults = window.KonoikeApp.Defaults;
    const Exporter = window.KonoikeApp.Export;
    const ViKhongHistory = window.KonoikeApp.ViKhongHistory;
    const byId = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };

    root.querySelectorAll('[data-vk-vsub]').forEach(b => b.onclick = () => { ui.vkVendorSub = b.dataset.vkVsub; render(); });

    const triggerKctc = () => document.getElementById('fileKctc').click();
    const triggerNasa = () => document.getElementById('fileNasa').click();
    const triggerClient = () => document.getElementById('fileNishi').click();
    byId('btnVkImportKctc', triggerKctc);
    byId('btnVkImportKctcInline', triggerKctc);
    byId('btnVkImportNasa', triggerNasa);
    byId('btnVkImportNasaInline', triggerNasa);
    byId('btnVkImportClient', triggerClient);

    byId('btnVkExportClient', async () => {
      try { await Exporter.exportViKhongDebitNote(state); toast('Đã xuất Excel Debit Note Vi Khổng (5 sheet VND có công thức)!', 'success'); }
      catch (err) { toast(err.message, 'error'); }
    });

    const doMerge = () => {
      const merged = Calc.mergeKctcNasaToVkDebit(state);
      if (merged.outgoing.length === 0 && merged.incoming.length === 0) {
        toast('Chưa có dữ liệu KCTC hoặc NASA trong kỳ này để tổng hợp.', 'warn');
        return;
      }
      if (!confirm(`Tổng hợp ${merged.incoming.length} lô Nhập & ${merged.outgoing.length} lô Xuất từ KCTC + NASA sang Debit Note Vi Khổng kỳ này?`)) return;
      state.nishi.incoming = merged.incoming;
      state.nishi.outgoing = merged.outgoing;
      state.nishi.storage = Object.assign({ mode: 'per_pallet_day', palletDayRate: 0.16, minChargeUsd: 0, overrideUsd: null, dailyOverrides: {} }, state.nishi.storage || {}, {
        openingBalance: merged.openingBalance,
        overrideUsd: null
      });
      saveStore();
      ui.mainTab = 'nishi';
      ui.nishiSub = 'out';
      render();
      toast(`Đã tổng hợp ${merged.outgoing.length} D/O & ${merged.incoming.length} lô Nhập sang Debit Vi Khổng!`, 'success');
    };
    byId('btnVkMergeToClient', doMerge);
    byId('btnVkMergeToClient2', doMerge);

    // NASA meta fields
    root.querySelectorAll('[data-vk-meta]').forEach(inp => {
      inp.onchange = () => {
        const k = inp.dataset.vkMeta;
        setMetaField(k, inp.type === 'number' ? Calc.num(inp.value) : inp.value);
        saveStore(); render();
      };
    });

    // Add rows
    const defDate = Calc.getPeriodRange(state.meta).toISO;
    byId('btnVkAddKctcOut', () => {
      state.kctc.outgoing.push({ id: Defaults.uid('vkk_out'), dateOut: defDate, endUser: '', invoice: '', pallet: 0, packPallet: 0, cds: 1, sku: 1, ton: 0, cbm: 0, extVnd: 0, serviceVnd: 0, hasStevedoring: false, remark: '' });
      saveStore(); render();
    });
    byId('btnVkAddKctcIn', () => {
      state.kctc.incoming.push({ id: Defaults.uid('vkk_in'), dateIn: defDate, invoice: '', blNo: '', cdsNo: '', contractNo: state.meta.contractNo, pallet: 0, cont20: 1, cont40: 0, ton: 0, cbm: 0, hasStevedoring: false, pePallet: 0, remark: '' });
      saveStore(); render();
    });
    byId('btnVkAddNasaOut', () => {
      state.nasa.outgoing.push({ id: Defaults.uid('vkn_out'), dateOut: defDate, endUser: '', invoice: '', cdsNo: '', hasCustomsIn: false, hasCustomsOut: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, transportVnd: 0, route: '', truckNo: '', remark: '' });
      saveStore(); render();
    });
    byId('btnVkAddNasaLoc', () => {
      state.nasa.local.push({ id: Defaults.uid('vkn_loc'), dateIn: defDate, invoice: '', blNo: '', cdsNo: '', pallet: 0, cont20: 1, cont40: 0, ton: 0, infraVnd: 0, liftOffVnd: 0, liftOnImoVnd: 0, localChargeVnd: 0, otherVnd: 0, remark: '' });
      saveStore(); render();
    });
    byId('btnVkAddNasaIn', () => {
      state.nasa.incoming.push({ id: Defaults.uid('vkn_in'), dateIn: defDate, invoice: '', blNo: '', cdsNo: '', cont20: 1, cont40: 0, hasCustomsIn: true, hasHandling: true, transportVnd: 0, route: '', truckNo: '', remark: '' });
      saveStore(); render();
    });
    byId('btnVkAddClientOut', () => {
      state.nishi.outgoing.push({ id: Defaults.uid('vkc_out'), dateOut: defDate, endUser: '', invoice: '', pallet: 0, packPallet: 0, palletKctc: 0, cds: 1, sku: 1, ton: 0, cbm: 0, hasCustomsOut: false, hasCustomsIn: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, hasExtension: false, serviceVnd: 0, transportVnd: 0, truckNo: '', remark: '' });
      saveStore(); render();
    });
    byId('btnVkAddClientIn', () => {
      state.nishi.incoming.push({ id: Defaults.uid('vkc_in'), dateIn: defDate, invoice: '', blNo: '', cdsNo: '', contractNo: state.meta.contractNo, pallet: 0, cont20: 1, cont40: 0, ton: 0, cbm: 0, hasCustomsIn: true, hasHandling: true, infraVnd: 0, liftOffVnd: 0, liftOnImoVnd: 0, localChargeVnd: 0, transportVnd: 0, truckNo: '', remark: '' });
      saveStore(); render();
    });

    // Delete rows
    root.querySelectorAll('[data-del-vkk-out]').forEach(b => b.onclick = () => { state.kctc.outgoing = state.kctc.outgoing.filter(x => x.id !== b.dataset.delVkkOut); saveStore(); render(); });
    root.querySelectorAll('[data-del-vkk-in]').forEach(b => b.onclick = () => { state.kctc.incoming = state.kctc.incoming.filter(x => x.id !== b.dataset.delVkkIn); saveStore(); render(); });
    root.querySelectorAll('[data-del-vkn-out]').forEach(b => b.onclick = () => { state.nasa.outgoing = state.nasa.outgoing.filter(x => x.id !== b.dataset.delVknOut); saveStore(); render(); });
    root.querySelectorAll('[data-del-vkn-loc]').forEach(b => b.onclick = () => { state.nasa.local = state.nasa.local.filter(x => x.id !== b.dataset.delVknLoc); saveStore(); render(); });
    root.querySelectorAll('[data-del-vkn-in]').forEach(b => b.onclick = () => { state.nasa.incoming = state.nasa.incoming.filter(x => x.id !== b.dataset.delVknIn); saveStore(); render(); });
    root.querySelectorAll('[data-del-vkc-out]').forEach(b => b.onclick = () => { state.nishi.outgoing = state.nishi.outgoing.filter(x => x.id !== b.dataset.delVkcOut); saveStore(); render(); });
    root.querySelectorAll('[data-del-vkc-in]').forEach(b => b.onclick = () => { state.nishi.incoming = state.nishi.incoming.filter(x => x.id !== b.dataset.delVkcIn); saveStore(); render(); });

    // Inline editors helper
    function bindList(attr, list) {
      root.querySelectorAll(`[${attr}]`).forEach(inp => {
        inp.onchange = () => {
          const id = inp.getAttribute(attr);
          const item = list.find(x => x.id === id);
          if (!item) return;
          const f = inp.dataset.field;
          item[f] = inp.type === 'checkbox' ? inp.checked : (inp.type === 'number' ? Calc.num(inp.value) : inp.value);
          saveStore(); render();
        };
      });
    }
    bindList('data-vkk-out', state.kctc.outgoing);
    bindList('data-vkk-in', state.kctc.incoming);
    bindList('data-vkn-out', state.nasa.outgoing);
    bindList('data-vkn-loc', state.nasa.local);
    bindList('data-vkn-in', state.nasa.incoming);
    bindList('data-vkc-out', state.nishi.outgoing);
    bindList('data-vkc-in', state.nishi.incoming);

    // Storage config edits
    const onChg = (id, fn) => { const el = document.getElementById(id); if (el) el.onchange = (e) => { fn(e.target.value); saveStore(); render(); }; };
    onChg('vkKctcOpenBal', v => { state.kctc.storage.openingBalance = Calc.num(v); });
    onChg('vkKctcDayRate', v => { state.kctc.storage.palletDayRate = Calc.num(v); });
    onChg('vkKctcOvUsd', v => { state.kctc.storage.overrideUsd = v === '' ? null : Calc.num(v); });
    onChg('vkClientOpenBal', v => { state.nishi.storage.openingBalance = Calc.num(v); });
    onChg('vkClientDayRate', v => { state.nishi.storage.palletDayRate = Calc.num(v); });
    onChg('vkClientMgmtPct', v => { state.rates.konoike.storageMgmtPct = Calc.num(v); });
    onChg('vkClientOvUsd', v => { state.nishi.storage.overrideUsd = v === '' ? null : Calc.num(v); });

    // 3-column tariff edits
    root.querySelectorAll('[data-vkt-id]').forEach(inp => {
      inp.onchange = () => {
        const item = state.tariffItems.find(x => x.id === inp.dataset.vktId);
        if (!item) return;
        const f = inp.dataset.tfield;
        item[f] = (f === 'kctcPrice' || f === 'nasaPrice' || f === 'konoikePrice') ? (inp.value === '' ? null : Calc.num(inp.value)) : inp.value;
        ViKhongHistory.syncViKhongRatesFromTariff(state.customer);
        saveStore(); render();
      };
    });

    byId('btnVkResetTariff', () => {
      if (!confirm('Khôi phục bảng giá 3 cột (KCTC | NASA | Konoike) về giá chuẩn hợp đồng Vi Khổng?')) return;
      state.customer.tariffItems = JSON.parse(JSON.stringify(ViKhongHistory.VIKHONG_TARIFF_ITEMS));
      state.customer.rates = JSON.parse(JSON.stringify(ViKhongHistory.VIKHONG_RATES));
      ViKhongHistory.syncViKhongRatesFromTariff(state.customer);
      saveStore(); render(); toast('Đã khôi phục bảng giá chuẩn Vi Khổng.', 'success');
    });
  }

  window.KonoikeApp.ViKhongUI = {
    renderVendorsTab,
    renderClientTab,
    renderTariffTab,
    bindEvents
  };
})();
