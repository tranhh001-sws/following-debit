(function () {
  window.KonoikeApp = window.KonoikeApp || {};

  function num(val) {
    if (val === null || val === undefined || val === '') return 0;
    if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
    const cleaned = String(val).replace(/,/g, '').trim();
    const n = parseFloat(cleaned);
    return Number.isFinite(n) ? n : 0;
  }

  function round(val, decimals) {
    const d = decimals === undefined ? 2 : decimals;
    const p = Math.pow(10, d);
    return Math.round((num(val) + Number.EPSILON) * p) / p;
  }

  function normInv(inv) {
    return String(inv || '').trim().toUpperCase().replace(/\s+/g, '');
  }

  function fmtUSD(val, decimals) {
    const d = decimals === undefined ? 2 : decimals;
    const n = num(val);
    return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  function fmtVND(val) {
    const n = Math.round(num(val));
    return n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }

  function fmtNum(val, decimals) {
    const d = decimals === undefined ? 2 : decimals;
    return num(val).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  function pad(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function buildPeriodOptions(startYear, endYear) {
    const opts = [];
    for (let y = startYear; y <= endYear; y++) {
      for (let m = 1; m <= 12; m++) {
        const startM = `${y}-${pad(m)}`;
        const endDate = new Date(y, m, 25); // 25th of next month (m is 1-based -> Date month index m is next month!)
        const endY = endDate.getFullYear();
        const endM = endDate.getMonth() + 1;
        opts.push({
          value: startM, // cycleStartMonth: e.g. '2026-11'
          billingPeriod: `${endY}-${pad(endM)}`, // e.g. '2026-12'
          label: `26/${pad(m)}/${y} → 25/${pad(endM)}/${endY}  (Kỳ T${pad(endM)}/${endY})`
        });
      }
    }
    return opts;
  }

  // Accepts either meta object OR legacy 'YYYY-MM' string (ending month)
  function getPeriodRange(metaOrPeriod) {
    let startDate, endDate, periodLabel;
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

    if (metaOrPeriod && typeof metaOrPeriod === 'object') {
      const m = metaOrPeriod;
      if (m.periodMode === 'custom' && m.customFrom && m.customTo) {
        const sf = m.customFrom.split('-').map(Number);
        const st = m.customTo.split('-').map(Number);
        startDate = new Date(sf[0], sf[1] - 1, sf[2]);
        endDate = new Date(st[0], st[1] - 1, st[2]);
        if (endDate < startDate) endDate = new Date(startDate);
        periodLabel = `${pad(endDate.getMonth() + 1)}/${endDate.getFullYear()}`;
      } else if (m.cycleStartMonth) {
        // 26th of cycleStartMonth -> 25th of next month
        const parts = String(m.cycleStartMonth).split('-');
        const y = parseInt(parts[0], 10) || 2026;
        const mon = parseInt(parts[1], 10) || 11;
        startDate = new Date(y, mon - 1, 26);
        endDate = new Date(y, mon, 25);
        periodLabel = `${pad(endDate.getMonth() + 1)}/${endDate.getFullYear()}`;
      } else {
        const parts = String(m.billingPeriod || '2026-12').split('-');
        const y = parseInt(parts[0], 10) || 2026;
        const mon = parseInt(parts[1], 10) || 12;
        startDate = new Date(y, mon - 2, 26);
        endDate = new Date(y, mon - 1, 25);
        periodLabel = `${pad(mon)}/${y}`;
      }
    } else {
      const parts = String(metaOrPeriod || '2026-12').split('-');
      const year = parseInt(parts[0], 10) || 2026;
      const month = parseInt(parts[1], 10) || 12;
      startDate = new Date(year, month - 2, 26);
      endDate = new Date(year, month - 1, 25);
      periodLabel = `${pad(month)}/${year}`;
    }

    const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const toVN = (d) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;

    const days = [];
    const cur = new Date(startDate);
    let guard = 0;
    while (cur <= endDate && guard < 95) {
      days.push({
        iso: toISO(cur),
        day: cur.getDate(),
        month: cur.getMonth() + 1,
        year: cur.getFullYear(),
        label: String(cur.getDate())
      });
      cur.setDate(cur.getDate() + 1);
      guard++;
    }

    return {
      period: periodLabel,
      billingKey: `${endDate.getFullYear()}-${pad(endDate.getMonth() + 1)}`,
      fromISO: toISO(startDate),
      toISO: toISO(endDate),
      fromVN: toVN(startDate),
      toVN: toVN(endDate),
      englishRange: `(From ${startDate.getDate()} ${monthNames[startDate.getMonth()]} to ${endDate.getDate()} ${monthNames[endDate.getMonth()]} ${endDate.getFullYear()})`,
      days
    };
  }

  function isoToVN(iso) {
    if (!iso) return '';
    const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return String(iso);
    return `${m[3]}/${m[2]}/${m[1]}`;
  }

  function isoToExcelDateLabel(iso) {
    if (!iso) return '';
    const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return String(iso);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${parseInt(m[3], 10)}-${months[parseInt(m[2], 10) - 1]}-${m[1].slice(2)}`;
  }

  function isDateInPeriod(isoDate, metaOrPeriod) {
    if (!isoDate) return false;
    const range = getPeriodRange(metaOrPeriod);
    return isoDate >= range.fromISO && isoDate <= range.toISO;
  }

  // Dynamic tariff label helper (reflects user's renamed fee labels!)
  function getTariffName(state, knOrKctcKey, fallback) {
    if (state && Array.isArray(state.tariffItems)) {
      const found = state.tariffItems.find(t => t.knKey === knOrKctcKey || t.kctcKey === knOrKctcKey || t.id === knOrKctcKey);
      if (found && found.name) return found.name;
    }
    return fallback;
  }

  function getCustomTariffItems(state, group) {
    if (!state || !Array.isArray(state.tariffItems)) return [];
    return state.tariffItems.filter(t => !t.isCore && t.enabled !== false && t.group === group);
  }

  // Evaluate a custom user-added tariff item on a shipment row
  function calcCustomItemAmount(item, row, side) {
    const price = side === 'kctc' ? num(item.kctcPrice) : num(item.konoikePrice);
    if (price <= 0) return 0;
    const mode = item.calcMode || 'manual';
    if (mode === 'per_shipment') return round(price, 2);
    if (mode === 'per_cds') return round(price * num(row.cds || 1), 2);
    if (mode === 'per_sku') return round(price * num(row.sku), 2);
    if (mode === 'per_pallet') return round(price * num(row.pallet), 2);
    if (mode === 'per_ton') return round(price * (num(row.gw || row.kgs) / 1000), 2);
    if (mode === 'per_cbm') return round(price * num(row.cbm), 2);
    // manual qty stored in row.customFees[item.id]
    const qty = row.customFees ? num(row.customFees[item.id]) : 0;
    return round(price * qty, 2);
  }

  // ==================== KCTC CALCULATIONS (VND) ====================

  function calcKctcIncomingRow(row, rates, exRate) {
    const r = rates.kctc;
    const ex = num(exRate) || 26080;
    const customs45 = round(num(row.cds45) * r.inCustoms45 * ex, 0);
    const customs20 = round(num(row.cds20) * r.inCustoms20 * ex, 0);
    const handling = row.hasHandling ? round(r.inHandling * ex, 0) : 0;
    const unstuffing = round((num(row.cont20) * r.inUnstuff20 + num(row.cont40) * r.inUnstuff40) * ex, 0);
    let liftOff = 0;
    if (row.liftOffOverrideVnd !== undefined && row.liftOffOverrideVnd !== null) {
      liftOff = round(num(row.liftOffOverrideVnd), 0);
    } else if (row.skipLiftOff) {
      liftOff = 0;
    } else if (row.liftOffByCbm) {
      liftOff = round(num(row.cbm) * r.inLiftOffRT * ex, 0);
    } else {
      liftOff = num(row.pallet) > 0
        ? round(num(row.pallet) * r.inLiftOffPallet * ex, 0)
        : round(num(row.cbm) * r.inLiftOffRT * ex, 0);
    }
    const peWrapping = row.peOverrideVnd !== undefined && row.peOverrideVnd !== null
      ? round(num(row.peOverrideVnd), 0)
      : round(num(row.peRolls) * r.inPeWrapRoll * ex, 0);
    const stevedoring = row.hasStevedoring ? round((num(row.kgs) / 1000) * r.inStevedoring * ex, 0) : 0;
    const serviceCharge = round(num(row.serviceChargeVnd), 0);
    const transport = round(num(row.transportVnd), 0);
    const extraTrucking = round(num(row.extraTruckingVnd), 0);
    const localCharge = round(num(row.localChargeVnd), 0);
    const dem = round(num(row.demVnd), 0);
    const liftOnTerm = round(num(row.liftOnTermVnd), 0);
    const liftOffTerm = round(num(row.liftOffTermVnd), 0);

    const total = customs45 + customs20 + handling + unstuffing + liftOff + peWrapping +
      stevedoring + serviceCharge + transport + extraTrucking + localCharge + dem + liftOnTerm + liftOffTerm;

    return {
      customs45, customs20, handling, unstuffing, liftOff, peWrapping, stevedoring,
      serviceCharge, transport, extraTrucking, localCharge, dem, liftOnTerm, liftOffTerm,
      total
    };
  }

  function calcKctcOutgoingRow(row, rates, exRate) {
    const r = rates.kctc;
    const ex = num(exRate) || 26080;
    const customsOut = round(num(row.cds) * r.outCustoms * ex, 0);
    const liqRate = row.liquidationRateUsd !== undefined ? num(row.liquidationRateUsd) : r.outLiquidation;
    const liquidation = round(num(row.liquidationCds) * liqRate * ex, 0);
    let liftOn = 0;
    if (row.liftOnOverrideVnd !== undefined && row.liftOnOverrideVnd !== null) {
      liftOn = round(num(row.liftOnOverrideVnd), 0);
    } else if (!row.skipLiftOn) {
      if (row.liftOnByCbm) {
        liftOn = round(num(row.cbm) * r.outLiftOnRT * ex, 0);
      } else if (num(row.pallet) > 0) {
        liftOn = round(num(row.pallet) * r.outLiftOnPallet * ex, 0);
      } else {
        liftOn = round(num(row.cbm) * r.outLiftOnRT * ex, 0);
      }
    }
    const sorting = round(num(row.sku) * r.outSortingSku * ex, 0);
    const palletize = round(num(row.palletizeQty) * r.outPalletize * ex, 0);
    const stevedoring = row.hasStevedoring ? round((num(row.gw) / 1000) * r.outStevedoring * ex, 0) : 0;
    const labelFee = round(num(row.labelQty) * r.outLabelRate * ex, 0);
    const palletCharge = round(num(row.palletKctc) * r.outPalletCharge * ex, 0);
    const serviceCharge = round(num(row.serviceChargeUsd) * ex, 0);
    const total = customsOut + liquidation + liftOn + sorting + palletize + stevedoring + labelFee + palletCharge + serviceCharge;

    return {
      customsOut, liquidation, liftOn, sorting, palletize, stevedoring, labelFee, palletCharge, serviceCharge, total
    };
  }

  function calcKctcSummary(state) {
    const ex = num(state.meta.exRate) || 26080;
    const vatPct = num(state.meta.vatRate);
    const r = state.rates.kctc;

    let incomingTotal = 0;
    state.kctc.incoming.forEach(row => {
      incomingTotal += calcKctcIncomingRow(row, state.rates, ex).total;
    });

    const outSums = {
      cds: 0, pallet: 0, sku: 0, gw: 0, cbm: 0,
      customsOut: 0, liquidation: 0, liftOn: 0, sorting: 0,
      palletize: 0, stevedoring: 0, labelFee: 0, palletCharge: 0, serviceCharge: 0
    };
    state.kctc.outgoing.forEach(row => {
      const c = calcKctcOutgoingRow(row, state.rates, ex);
      outSums.cds += num(row.cds);
      outSums.pallet += num(row.pallet);
      outSums.sku += num(row.sku);
      outSums.gw += num(row.gw);
      outSums.cbm += num(row.cbm);
      outSums.customsOut += c.customsOut;
      outSums.liquidation += c.liquidation;
      outSums.liftOn += c.liftOn;
      outSums.sorting += c.sorting;
      outSums.palletize += c.palletize;
      outSums.stevedoring += c.stevedoring;
      outSums.labelFee += c.labelFee;
      outSums.palletCharge += c.palletCharge;
      outSums.serviceCharge += c.serviceCharge;
    });

    const peWrappingVnd = round(num(state.kctc.peWrappingRolls) * r.outPeWrapRoll * ex, 0);
    const outgoingTotal = outSums.customsOut + outSums.liquidation + outSums.liftOn + outSums.sorting +
      outSums.palletize + outSums.stevedoring + peWrappingVnd + outSums.labelFee + outSums.palletCharge + outSums.serviceCharge;

    const stObj = state.kctc.storage || {};
    let storageUsdBase = num(r.storageAreaM2) * num(r.storageRateM2);
    if (stObj.mode === 'per_pallet_day') {
      if (stObj.overrideUsd !== undefined && stObj.overrideUsd !== null && stObj.overrideUsd !== '') {
        storageUsdBase = num(stObj.overrideUsd);
      } else {
        const dailyK = calcDailyStorage(state.meta, stObj.openingBalance, state.kctc.incoming, state.kctc.outgoing, stObj.dailyOverrides);
        const dayRate = num(stObj.palletDayRate || 0.8);
        storageUsdBase = round(dailyK.series.reduce((acc, d) => acc + Math.max(0, d.balance) * dayRate, 0), 2);
      }
    }
    const storageVnd = round(storageUsdBase * ex, 0);
    const electricVnd = round(num(stObj.electricUsd) * ex, 0);
    const mgmtFeeVnd = round(storageVnd * (num(r.storageMgmtPct) / 100), 0);
    const storageTotal = storageVnd + electricVnd + mgmtFeeVnd;

    const preVat = round(incomingTotal + outgoingTotal + storageTotal, 0);
    const vat = round(preVat * (vatPct / 100), 0);
    const grandTotal = preVat + vat;

    return {
      incomingTotal,
      outSums,
      peWrappingVnd,
      outgoingTotal,
      storageUsdBase,
      storageVnd,
      electricVnd,
      mgmtFeeVnd,
      storageTotal,
      preVat,
      vat,
      grandTotal,
      usd: {
        incoming: round(incomingTotal / ex, 2),
        outgoing: round(outgoingTotal / ex, 2),
        storage: round(storageTotal / ex, 2),
        preVat: round(preVat / ex, 2),
        vat: round(vat / ex, 2),
        grandTotal: round(grandTotal / ex, 2)
      }
    };
  }

  // ==================== KONOIKE (NISHI) CALCULATIONS (USD) ====================

  function calcNishiIncomingRow(row, rates, state) {
    const r = rates.konoike;
    const customsIn = row.customsOverrideUsd !== undefined && row.customsOverrideUsd !== null
      ? round(num(row.customsOverrideUsd), 2)
      : round(num(row.cds) * r.inCustoms, 2);
    const docFee = row.docOverrideUsd !== undefined && row.docOverrideUsd !== null
      ? round(num(row.docOverrideUsd), 2)
      : round(num(row.cds) * r.inDocument, 2);
    const unstuffing = round(num(row.cont20) * r.inUnstuff20 + num(row.cont40) * r.inUnstuff40, 2);
    const palletize = row.palletizeOverrideUsd !== undefined && row.palletizeOverrideUsd !== null
      ? round(num(row.palletizeOverrideUsd), 2)
      : round(num(row.palletizeQty) * r.inPalletize, 2);
    const checking = row.hasChecking !== false ? round((num(row.kgs) / 1000) * r.inChecking, 2) : 0;
    const stevRate = row.stevedoringRateUsd !== undefined ? num(row.stevedoringRateUsd) : r.inStevedoring;
    const stevedoring = row.hasStevedoring ? round((num(row.kgs) / 1000) * stevRate, 2) : 0;
    const liftOff = row.liftOffOverrideUsd !== undefined && row.liftOffOverrideUsd !== null
      ? round(num(row.liftOffOverrideUsd), 2)
      : (row.hasLiftOff ? round(Math.max(r.outLiftOnMin || 40, num(row.cbm) * r.inLiftOffRT + num(row.pallet) * r.inLiftOffPallet), 2) : 0);
    const handling = row.hasHandling ? round(r.inHandling, 2) : 0;
    const serviceCharge = round(num(row.serviceChargeUsd), 2);
    const transport = row.transportOverrideUsd !== undefined && row.transportOverrideUsd !== null && num(row.transportOverrideUsd) > 0
      ? round(num(row.transportOverrideUsd), 2)
      : (row.hasTransport !== false ? round(num(row.cont20) * r.inTruck20 + num(row.cont40) * r.inTruck40, 2) : 0);
    const localCharge = round(num(row.localChargeUsd), 2);
    const dem = round(num(row.demUsd), 2);
    const liftOnTerm = round(num(row.liftOnTermUsd), 2);
    const liftOffTerm = round(num(row.liftOffTermUsd), 2);

    let customExtra = 0;
    const customBreakdown = {};
    if (state) {
      getCustomTariffItems(state, 'incoming').forEach(item => {
        const amt = calcCustomItemAmount(item, row, 'konoike');
        customBreakdown[item.id] = amt;
        customExtra = round(customExtra + amt, 2);
      });
    }

    const total = round(
      customsIn + docFee + unstuffing + palletize + checking + stevedoring +
      liftOff + handling + serviceCharge + transport + localCharge + dem + liftOnTerm + liftOffTerm + customExtra,
      2
    );

    return {
      customsIn, docFee, unstuffing, palletize, checking, stevedoring,
      liftOff, handling, serviceCharge, transport, localCharge, dem, liftOnTerm, liftOffTerm,
      customExtra, customBreakdown, total
    };
  }

  function calcNishiOutgoingRow(row, rates, state) {
    const r = rates.konoike;
    const customsOut = round(num(row.cds) * r.outCustoms, 2);
    const liquidation = round(num(row.liquidationCds) * r.outLiquidation, 2);
    const stevedoring = row.hasStevedoring ? round((num(row.gw) / 1000) * r.outStevedoring, 2) : 0;
    const serviceCharge = round(num(row.serviceChargeUsd), 2);
    const labelRaw = num(row.labelQty) * r.outLabelRate;
    const labelFee = num(row.labelQty) > 0 ? round(Math.max(r.outLabelMin, labelRaw), 2) : 0;
    const liftOnCalc = num(row.cbm) * r.outLiftOnRT + num(row.pallet) * r.outLiftOnPallet;
    const liftOn = round(Math.max(r.outLiftOnMin, liftOnCalc), 2);
    const sorting = row.sortingOverrideUsd !== undefined && row.sortingOverrideUsd !== null
      ? round(num(row.sortingOverrideUsd), 2)
      : round(num(row.sku) * r.outSortingSku, 2);
    const palletCharge = round(num(row.palletKctc) * r.outPalletCharge, 2);
    const palletizeQty = row.palletizeQty !== undefined && row.palletizeQty !== null ? num(row.palletizeQty) : num(row.pallet);
    const palletize = row.palletizeOverrideUsd !== undefined && row.palletizeOverrideUsd !== null
      ? round(num(row.palletizeOverrideUsd), 2)
      : round(palletizeQty * r.outPalletize, 2);

    let customExtra = 0;
    const customBreakdown = {};
    if (state) {
      getCustomTariffItems(state, 'outgoing').forEach(item => {
        const amt = calcCustomItemAmount(item, row, 'konoike');
        customBreakdown[item.id] = amt;
        customExtra = round(customExtra + amt, 2);
      });
    }

    const total = round(
      customsOut + liquidation + stevedoring + serviceCharge + labelFee +
      liftOn + sorting + palletCharge + palletize + customExtra,
      2
    );

    return {
      customsOut, liquidation, stevedoring, serviceCharge, labelFee,
      liftOn, sorting, palletCharge, palletize, customExtra, customBreakdown, total
    };
  }

  function calcDailyStorage(metaOrPeriod, openingBalance, incomingRows, outgoingRows, overrides) {
    const range = getPeriodRange(metaOrPeriod);
    const ov = overrides || {};

    const inByDate = {};
    (incomingRows || []).forEach(r => {
      if (r.dateIn) {
        inByDate[r.dateIn] = (inByDate[r.dateIn] || 0) + num(r.pallet || r.palletIn);
      }
    });

    const outByDate = {};
    (outgoingRows || []).forEach(r => {
      if (r.dateOut) {
        outByDate[r.dateOut] = (outByDate[r.dateOut] || 0) + num(r.pallet);
      }
    });

    let balance = num(openingBalance);
    let totalIn = 0;
    let totalOut = 0;

    const series = range.days.map(d => {
      const dayOv = ov[d.iso] || {};
      const inQty = dayOv.in !== undefined && dayOv.in !== '' ? num(dayOv.in) : (inByDate[d.iso] || 0);
      const outQty = dayOv.out !== undefined && dayOv.out !== '' ? num(dayOv.out) : (outByDate[d.iso] || 0);
      balance = round(balance + inQty - outQty, 2);
      totalIn += inQty;
      totalOut += outQty;
      return {
        iso: d.iso,
        day: d.day,
        label: d.label,
        inQty,
        outQty,
        balance,
        hasOverrideIn: dayOv.in !== undefined && dayOv.in !== '',
        hasOverrideOut: dayOv.out !== undefined && dayOv.out !== ''
      };
    });

    return {
      range,
      openingBalance: num(openingBalance),
      totalIn,
      totalOut,
      closingBalance: balance,
      series
    };
  }

  function calcNishiSummary(state) {
    const vatPct = num(state.meta.vatRate);
    const ex = num(state.meta.exRate) || 26080;
    const r = state.rates.konoike;

    let incomingTotal = 0;
    state.nishi.incoming.forEach(row => {
      incomingTotal = round(incomingTotal + calcNishiIncomingRow(row, state.rates, state).total, 2);
    });

    const outSums = {
      cds: 0, pallet: 0, drum: 0, sku: 0, gw: 0, cbm: 0,
      customsOut: 0, liquidation: 0, stevedoring: 0, serviceCharge: 0,
      labelFee: 0, liftOn: 0, sorting: 0, palletCharge: 0, palletize: 0, customExtra: 0
    };
    state.nishi.outgoing.forEach(row => {
      const c = calcNishiOutgoingRow(row, state.rates, state);
      outSums.cds += num(row.cds);
      outSums.pallet += num(row.pallet);
      outSums.drum += num(row.drum);
      outSums.sku += num(row.sku);
      outSums.gw += num(row.gw);
      outSums.cbm += num(row.cbm);
      outSums.customsOut = round(outSums.customsOut + c.customsOut, 2);
      outSums.liquidation = round(outSums.liquidation + c.liquidation, 2);
      outSums.stevedoring = round(outSums.stevedoring + c.stevedoring, 2);
      outSums.serviceCharge = round(outSums.serviceCharge + c.serviceCharge, 2);
      outSums.labelFee = round(outSums.labelFee + c.labelFee, 2);
      outSums.liftOn = round(outSums.liftOn + c.liftOn, 2);
      outSums.sorting = round(outSums.sorting + c.sorting, 2);
      outSums.palletCharge = round(outSums.palletCharge + c.palletCharge, 2);
      outSums.palletize = round(outSums.palletize + c.palletize, 2);
      outSums.customExtra = round(outSums.customExtra + c.customExtra, 2);
    });

    const outgoingTotal = round(
      outSums.customsOut + outSums.liquidation + outSums.stevedoring + outSums.serviceCharge +
      outSums.labelFee + outSums.liftOn + outSums.sorting + outSums.palletCharge + outSums.palletize + outSums.customExtra,
      2
    );

    const stObj = state.nishi.storage || {};
    let storageCalcBase = round(num(r.storageAreaM2) * num(r.storageRateM2), 2);
    let storageBase = round(Math.max(num(r.storageMinCharge), storageCalcBase), 2);
    if (stObj.mode === 'per_pallet_day') {
      if (stObj.overrideUsd !== undefined && stObj.overrideUsd !== null && stObj.overrideUsd !== '') {
        storageCalcBase = round(num(stObj.overrideUsd), 2);
      } else {
        const dailyN = calcDailyStorage(state.meta, stObj.openingBalance, state.nishi.incoming, state.nishi.outgoing, stObj.dailyOverrides);
        const dayRate = num(stObj.palletDayRate || 1.0);
        storageCalcBase = round(dailyN.series.reduce((acc, d) => acc + Math.max(0, d.balance) * dayRate, 0), 2);
      }
      const minP = stObj.minChargeUsd !== undefined ? num(stObj.minChargeUsd) : 200;
      storageBase = round(Math.max(minP, storageCalcBase), 2);
    }
    const mgmtFee = round(storageBase * (num(r.storageMgmtPct) / 100), 2);
    let storageCustomExtra = 0;
    getCustomTariffItems(state, 'storage').forEach(item => {
      if (num(item.konoikePrice) > 0) storageCustomExtra = round(storageCustomExtra + num(item.konoikePrice), 2);
    });
    const storageTotal = round(storageBase + mgmtFee + storageCustomExtra, 2);

    const preVat = round(incomingTotal + outgoingTotal + storageTotal, 2);
    const vat = round(preVat * (vatPct / 100), 2);
    const grandTotal = round(preVat + vat, 2);

    return {
      incomingTotal,
      outSums,
      outgoingTotal,
      storageCalcBase,
      storageBase,
      mgmtFee,
      storageCustomExtra,
      storageTotal,
      preVat,
      vat,
      grandTotal,
      vnd: {
        preVat: round(preVat * ex, 0),
        grandTotal: round(grandTotal * ex, 0)
      }
    };
  }

  // ==================== RECONCILIATION: FOLLOWING <-> KCTC ====================

  function reconcileFollowingAndKctc(state) {
    const folInPeriod = state.following.outgoing.filter(r =>
      isDateInPeriod(r.dateOut, state.meta) && String(r.status || 'Done').toLowerCase() === 'done'
    );

    const folMap = new Map();
    folInPeriod.forEach(r => {
      const key = normInv(r.invoice);
      if (key) folMap.set(key, r);
    });

    const kctcMap = new Map();
    state.kctc.outgoing.forEach(r => {
      const key = normInv(r.invoice);
      if (key) kctcMap.set(key, r);
    });

    const allKeys = new Set([...kctcMap.keys(), ...folMap.keys()]);
    const items = [];

    allKeys.forEach(key => {
      const f = folMap.get(key) || null;
      const k = kctcMap.get(key) || null;
      const issues = [];

      if (f && !k) {
        issues.push({ type: 'error', code: 'MISSING_KCTC', text: 'Có trong Following (Done), KCTC chưa charge' });
      } else if (!f && k) {
        issues.push({ type: 'error', code: 'MISSING_FOL', text: 'KCTC charge nhưng không thấy ở Following kỳ này' });
      } else if (f && k) {
        if (f.dateOut !== k.dateOut) {
          issues.push({ type: 'warn', code: 'DIFF_DATE', text: `Ngày lệch: Fol ${isoToVN(f.dateOut)} vs KCTC ${isoToVN(k.dateOut)}` });
        }
        if (num(f.sku) !== num(k.sku)) {
          issues.push({ type: 'warn', code: 'DIFF_SKU', text: `SKU lệch: Fol ${num(f.sku)} vs KCTC ${num(k.sku)}` });
        }
        if (Math.abs(num(f.gw) - num(k.gw)) > 0.05) {
          issues.push({ type: 'warn', code: 'DIFF_GW', text: `GW lệch: Fol ${fmtNum(f.gw)} vs KCTC ${fmtNum(k.gw)}` });
        }
        if (num(f.palletKctc) !== num(k.palletKctc)) {
          issues.push({ type: 'warn', code: 'DIFF_PL_KCTC', text: `PL KCTC lệch: Fol ${num(f.palletKctc)} vs KCTC ${num(k.palletKctc)}` });
        }
        const noteLow = String(f.note || '').toLowerCase();
        if ((noteLow.includes('dán tem') || noteLow.includes('tem phụ')) && num(k.labelQty) === 0 && !String(k.mergedNote || '').startsWith('↳')) {
          issues.push({ type: 'info', code: 'NOTE_LABEL', text: 'Note Following có "dán tem" nhưng KCTC không charge tem' });
        }
        if ((noteLow.includes('bốc xếp') || noteLow.includes('bốc xêp')) && !k.hasStevedoring) {
          issues.push({ type: 'info', code: 'NOTE_STEV', text: 'Note Following có "bốc xếp" nhưng KCTC chưa charge' });
        }
      }

      const status = issues.some(i => i.type === 'error')
        ? 'error'
        : issues.some(i => i.type === 'warn')
          ? 'warn'
          : issues.some(i => i.type === 'info')
            ? 'info'
            : 'ok';

      items.push({
        key,
        invoice: (k && k.invoice) || (f && f.invoice) || key,
        dateDisplay: (k && k.dateOut) || (f && f.dateOut) || '',
        following: f,
        kctc: k,
        issues,
        status
      });
    });

    items.sort((a, b) => (a.dateDisplay || '').localeCompare(b.dateDisplay || '') || a.invoice.localeCompare(b.invoice));

    const stats = {
      total: items.length,
      ok: items.filter(i => i.status === 'ok').length,
      warn: items.filter(i => i.status === 'warn').length,
      error: items.filter(i => i.status === 'error').length,
      info: items.filter(i => i.status === 'info').length
    };

    return { items, stats };
  }

  // Convert any ISO date YYYY-MM-DD to its 26->25 cycleStartMonth key (YYYY-MM of the 26th)
  function dateToCycleStartMonth(isoDate) {
    if (!isoDate) return null;
    const m = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    const y = parseInt(m[1], 10);
    const mon = parseInt(m[2], 10);
    const day = parseInt(m[3], 10);
    if (day >= 26) {
      return `${y}-${pad(mon)}`;
    }
    const prev = new Date(y, mon - 2, 1);
    return `${prev.getFullYear()}-${pad(prev.getMonth() + 1)}`;
  }

  // Compute an overview table across ALL periods that have data (Following, KCTC, or Customer Debit)
  function getCustomerPeriodSummaries(customer) {
    const keys = new Set(Object.keys(customer.periods || {}));
    if (customer.meta && customer.meta.cycleStartMonth) keys.add(customer.meta.cycleStartMonth);

    (customer.following.incoming || []).forEach(r => {
      const k = dateToCycleStartMonth(r.dateIn);
      if (k) keys.add(k);
    });
    (customer.following.outgoing || []).forEach(r => {
      const k = dateToCycleStartMonth(r.dateOut);
      if (k) keys.add(k);
    });

    const list = [];
    Array.from(keys).filter(k => /^\d{4}-\d{2}$/.test(k)).sort().forEach(cycleStart => {
      const range = getPeriodRange({ periodMode: 'cycle', cycleStartMonth: cycleStart });
      const folIn = (customer.following.incoming || []).filter(r => r.dateIn >= range.fromISO && r.dateIn <= range.toISO);
      const folOut = (customer.following.outgoing || []).filter(r => r.dateOut >= range.fromISO && r.dateOut <= range.toISO);
      const folOutDone = folOut.filter(r => String(r.status || 'Done').toLowerCase() === 'done');
      const folOutPending = folOut.filter(r => String(r.status || '').toLowerCase() === 'pending');

      const bucket = (customer.periods && customer.periods[cycleStart]) || null;
      let kctcVnd = 0, kctcUsd = 0, nishiUsd = 0, nishiPreVat = 0, kctcPreVatUsd = 0;
      let kctcOutCount = 0, nishiOutCount = 0;

      if (bucket) {
        const tempState = {
          meta: Object.assign({}, customer.meta, {
            periodMode: 'cycle',
            cycleStartMonth: cycleStart,
            billingPeriod: range.billingKey,
            exRate: bucket.exRate || customer.meta.exRate
          }),
          rates: customer.rates,
          tariffItems: customer.tariffItems,
          following: customer.following,
          kctc: bucket.kctc,
          nishi: bucket.nishi
        };
        kctcOutCount = (bucket.kctc.outgoing || []).length;
        nishiOutCount = (bucket.nishi.outgoing || []).length;
        const hasKctcData = kctcOutCount > 0 || (bucket.kctc.incoming || []).length > 0;
        const hasNishiData = nishiOutCount > 0 || (bucket.nishi.incoming || []).length > 0;
        if (hasKctcData) {
          const ks = calcKctcSummary(tempState);
          kctcVnd = ks.grandTotal;
          kctcUsd = ks.usd.grandTotal;
          kctcPreVatUsd = ks.usd.preVat;
        }
        if (hasNishiData) {
          const ns = calcNishiSummary(tempState);
          nishiUsd = ns.grandTotal;
          nishiPreVat = ns.preVat;
        }
      }

      const hasAnyData = folIn.length > 0 || folOut.length > 0 || kctcOutCount > 0 || nishiOutCount > 0;
      list.push({
        cycleStart,
        range,
        folInCount: folIn.length,
        folInKg: folIn.reduce((s, r) => s + num(r.kgs), 0),
        folOutDoneCount: folOutDone.length,
        folOutDoneKg: folOutDone.reduce((s, r) => s + num(r.gw), 0),
        folOutPendingCount: folOutPending.length,
        kctcOutCount,
        kctcVnd,
        kctcUsd,
        nishiOutCount,
        nishiUsd,
        nishiPreVat,
        profitPreVatUsd: (nishiPreVat > 0 && kctcPreVatUsd > 0) ? round(nishiPreVat - kctcPreVatUsd, 2) : null,
        debitNo: bucket ? bucket.nishiDebitNo : '',
        hasAnyData
      });
    });

    return list;
  }

  window.KonoikeApp.Calc = {
    num,
    round,
    normInv,
    fmtUSD,
    fmtVND,
    fmtNum,
    buildPeriodOptions,
    getPeriodRange,
    dateToCycleStartMonth,
    getCustomerPeriodSummaries,
    isoToVN,
    isoToExcelDateLabel,
    isDateInPeriod,
    getTariffName,
    getCustomTariffItems,
    calcCustomItemAmount,
    calcKctcIncomingRow,
    calcKctcOutgoingRow,
    calcKctcSummary,
    calcNishiIncomingRow,
    calcNishiOutgoingRow,
    calcDailyStorage,
    calcNishiSummary,
    reconcileFollowingAndKctc
  };
})();
