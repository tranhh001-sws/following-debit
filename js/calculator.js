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
    const isVk = customer.profileType === 'vikhong';
    Array.from(keys).filter(k => /^\d{4}-\d{2}$/.test(k)).sort().forEach(cycleStart => {
      const range = getPeriodRange({ periodMode: 'cycle', cycleStartMonth: cycleStart });
      const folIn = (customer.following.incoming || []).filter(r => r.dateIn >= range.fromISO && r.dateIn <= range.toISO);
      const folOut = (customer.following.outgoing || []).filter(r => r.dateOut >= range.fromISO && r.dateOut <= range.toISO);
      const folOutDone = folOut.filter(r => String(r.status || 'Done').toLowerCase() === 'done');
      const folOutPending = folOut.filter(r => String(r.status || '').toLowerCase() === 'pending');

      const bucket = (customer.periods && customer.periods[cycleStart]) || null;
      let kctcVnd = 0, kctcUsd = 0, nasaVnd = 0, nishiUsd = 0, nishiPreVat = 0, kctcPreVatUsd = 0;
      let clientVnd = 0, clientPreVatVnd = 0, vendorTotalVnd = 0, vendorPreVatVnd = 0;
      let kctcOutCount = 0, nasaOutCount = 0, nishiOutCount = 0;

      if (bucket) {
        const tempState = {
          meta: Object.assign({}, customer.meta, {
            periodMode: 'cycle',
            cycleStartMonth: cycleStart,
            billingPeriod: range.billingKey,
            exRate: bucket.exRate || customer.meta.exRate,
            nasaExRate: bucket.nasaExRate || bucket.exRate || customer.meta.nasaExRate || customer.meta.exRate
          }),
          rates: customer.rates,
          tariffItems: customer.tariffItems,
          following: customer.following,
          kctc: bucket.kctc || { incoming: [], outgoing: [], storage: {} },
          nasa: bucket.nasa || { local: [], incoming: [], outgoing: [] },
          nishi: bucket.nishi || { incoming: [], outgoing: [], storage: {} }
        };
        kctcOutCount = (tempState.kctc.outgoing || []).length;
        nasaOutCount = (tempState.nasa.outgoing || []).length;
        nishiOutCount = (tempState.nishi.outgoing || []).length;

        if (isVk) {
          const hasKctc = kctcOutCount > 0 || (tempState.kctc.incoming || []).length > 0 || (tempState.kctc.storage && tempState.kctc.storage.overrideUsd > 0);
          const hasNasa = nasaOutCount > 0 || (tempState.nasa.incoming || []).length > 0 || (tempState.nasa.local || []).length > 0;
          const hasClient = nishiOutCount > 0 || (tempState.nishi.incoming || []).length > 0 || (tempState.nishi.storage && tempState.nishi.storage.overrideUsd > 0);
          let kPre = 0, nPre = 0;
          if (hasKctc) {
            const ks = calcVkKctcSummary(tempState);
            kctcVnd = ks.grandTotal;
            kPre = ks.preVat;
          }
          if (hasNasa) {
            const ns = calcVkNasaSummary(tempState);
            nasaVnd = ns.grandTotal;
            nPre = ns.preVat;
          }
          vendorTotalVnd = kctcVnd + nasaVnd;
          vendorPreVatVnd = kPre + nPre;
          if (hasClient) {
            const cs = calcVkClientSummary(tempState);
            clientVnd = cs.grandTotal;
            clientPreVatVnd = cs.preVat;
          }
        } else {
          const hasKctcData = kctcOutCount > 0 || (tempState.kctc.incoming || []).length > 0;
          const hasNishiData = nishiOutCount > 0 || (tempState.nishi.incoming || []).length > 0;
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
      }

      const hasAnyData = folIn.length > 0 || folOut.length > 0 || kctcOutCount > 0 || nasaOutCount > 0 || nishiOutCount > 0;
      list.push({
        cycleStart,
        range,
        currency: isVk ? 'VND' : 'USD',
        folInCount: folIn.length,
        folInKg: folIn.reduce((s, r) => s + num(r.kgs), 0),
        folOutDoneCount: folOutDone.length,
        folOutDoneKg: folOutDone.reduce((s, r) => s + num(r.gw), 0),
        folOutPendingCount: folOutPending.length,
        kctcOutCount,
        nasaOutCount,
        kctcVnd,
        kctcUsd,
        nasaVnd,
        vendorTotalVnd,
        clientVnd,
        clientPreVatVnd,
        nishiOutCount,
        nishiUsd,
        nishiPreVat,
        profitPreVatUsd: (!isVk && nishiPreVat > 0 && kctcPreVatUsd > 0) ? round(nishiPreVat - kctcPreVatUsd, 2) : null,
        profitPreVatVnd: (isVk && clientPreVatVnd > 0 && vendorPreVatVnd > 0) ? round(clientPreVatVnd - vendorPreVatVnd, 0) : null,
        debitNo: bucket ? bucket.nishiDebitNo : '',
        hasAnyData
      });
    });

    return list;
  }

  // ==================== VI KHỔNG 2-VENDOR CALCULATIONS (KCTC + NASA -> KONOIKE VND) ====================

  function calcVkKctcIncomingRow(row, rates, exRate) {
    const r = (rates && rates.kctc) || {};
    const ex = num(exRate) || 26080;
    const c20 = num(row.cont20), c40 = num(row.cont40);
    const unloading = ((c20 > 0 || c40 > 0)
      ? (c20 * (r.inUnload20 || 50) + c40 * (r.inUnload40 || 70))
      : num(row.cbm) * (r.inUnloadLcl || 2.5)) * ex;
    const stevedoring = row.hasStevedoring ? num(row.ton) * (r.inStevedoring || 2.5) * ex : 0;
    const peWrap = num(row.pePallet) * (r.inPeWrap || 2) * ex;
    const totalRaw = unloading + stevedoring + peWrap;
    return {
      unloading: round(unloading, 0),
      stevedoring: round(stevedoring, 0),
      peWrap: round(peWrap, 0),
      totalRaw,
      total: round(totalRaw, 0)
    };
  }

  function calcVkKctcOutgoingRow(row, rates, exRate) {
    const r = (rates && rates.kctc) || {};
    const ex = num(exRate) || 26080;
    const packPl = num(row.packPallet);
    const pl = num(row.pallet);
    const extraPl = Math.max(0, packPl - pl);
    const packaging = packPl * (r.outPackaging || 4.6) * ex;
    const sorting = num(row.sku) * (r.outSorting || 1) * ex;
    const liftOn = num(row.cbm) * (r.outLiftOnCbm || 2.5) * ex;
    const palletCharge = extraPl * (r.outPalletCharge || 7) * ex;
    const stevedoring = row.hasStevedoring ? num(row.ton) * (r.outStevedoring || 2.5) * ex : 0;
    const extVnd = num(row.extVnd);
    const serviceVnd = num(row.serviceVnd);
    const totalRaw = packaging + sorting + liftOn + palletCharge + stevedoring + extVnd + serviceVnd;
    return {
      extraPl,
      packagingRaw: packaging,
      sortingRaw: sorting,
      liftOnRaw: liftOn,
      palletChargeRaw: palletCharge,
      stevedoringRaw: stevedoring,
      packaging: round(packaging, 0),
      sorting: round(sorting, 0),
      liftOn: round(liftOn, 0),
      palletCharge: round(palletCharge, 0),
      stevedoring: round(stevedoring, 0),
      extVnd: round(extVnd, 0),
      serviceVnd: round(serviceVnd, 0),
      totalRaw,
      total: round(totalRaw, 0)
    };
  }

  function calcVkKctcSummary(state) {
    const ex = num(state.meta.exRate) || 26080;
    const vatPct = num(state.meta.vatRate);
    const r = (state.rates && state.rates.kctc) || {};
    const kObj = state.kctc || { incoming: [], outgoing: [], storage: {} };

    let inRaw = 0;
    (kObj.incoming || []).forEach(row => { inRaw += calcVkKctcIncomingRow(row, state.rates, ex).totalRaw; });
    const incomingTotal = round(inRaw, 0);

    const outSums = {
      pallet: 0, packPallet: 0, extraPl: 0, sku: 0, ton: 0, cbm: 0,
      packaging: 0, sorting: 0, liftOn: 0, palletCharge: 0, stevedoring: 0, extVnd: 0, serviceVnd: 0
    };
    let outRaw = 0;
    (kObj.outgoing || []).forEach(row => {
      const c = calcVkKctcOutgoingRow(row, state.rates, ex);
      outSums.pallet += num(row.pallet);
      outSums.packPallet += num(row.packPallet);
      outSums.extraPl += c.extraPl;
      outSums.sku += num(row.sku);
      outSums.ton = round(outSums.ton + num(row.ton), 3);
      outSums.cbm = round(outSums.cbm + num(row.cbm), 3);
      outSums.packaging += c.packagingRaw;
      outSums.sorting += c.sortingRaw;
      outSums.liftOn += c.liftOnRaw;
      outSums.palletCharge += c.palletChargeRaw;
      outSums.stevedoring += c.stevedoringRaw;
      outSums.extVnd += num(row.extVnd);
      outSums.serviceVnd += num(row.serviceVnd);
      outRaw += c.totalRaw;
    });
    const outgoingTotal = round(outRaw, 0);

    const stObj = kObj.storage || {};
    let storageBaseUsd = 0;
    const hasActivity = (kObj.incoming || []).length > 0 || (kObj.outgoing || []).length > 0 || (stObj.overrideUsd !== undefined && stObj.overrideUsd !== null && stObj.overrideUsd !== '');
    if (stObj.overrideUsd !== undefined && stObj.overrideUsd !== null && stObj.overrideUsd !== '') {
      storageBaseUsd = num(stObj.overrideUsd);
    } else if (hasActivity) {
      const daily = calcDailyStorage(state.meta, stObj.openingBalance, kObj.incoming, kObj.outgoing, stObj.dailyOverrides);
      const dayRate = num(stObj.palletDayRate || 0.155);
      storageBaseUsd = round(daily.series.reduce((s, d) => s + Math.max(0, d.balance) * dayRate, 0), 2);
    }
    const storageVnd = round(storageBaseUsd * ex, 0);
    const mgmtPct = r.storageMgmtPct !== undefined ? num(r.storageMgmtPct) : 10;
    const mgmtVnd = round(storageVnd * (mgmtPct / 100), 0);
    const storageTotal = storageVnd + mgmtVnd;

    const preVat = incomingTotal + outgoingTotal + storageTotal;
    const vat = round(preVat * (vatPct / 100), 0);
    const grandTotal = preVat + vat;

    return {
      incomingTotal,
      outSums: {
        pallet: outSums.pallet,
        packPallet: outSums.packPallet,
        extraPl: outSums.extraPl,
        sku: outSums.sku,
        ton: outSums.ton,
        cbm: outSums.cbm,
        packaging: round(outSums.packaging, 0),
        sorting: round(outSums.sorting, 0),
        liftOn: round(outSums.liftOn, 0),
        palletCharge: round(outSums.palletCharge, 0),
        stevedoring: round(outSums.stevedoring, 0),
        extVnd: round(outSums.extVnd, 0),
        serviceVnd: round(outSums.serviceVnd, 0)
      },
      outgoingTotal,
      storageBaseUsd,
      storageVnd,
      mgmtVnd,
      storageTotal,
      preVat,
      vat,
      grandTotal
    };
  }

  function calcVkNasaLocalRow(row) {
    const infra = num(row.infraVnd);
    const liftOff = num(row.liftOffVnd);
    const liftOnImo = num(row.liftOnImoVnd);
    const localCharge = num(row.localChargeVnd);
    const other = num(row.otherVnd);
    const total = round(infra + liftOff + liftOnImo + localCharge + other, 0);
    return { infra, liftOff, liftOnImo, localCharge, other, total };
  }

  function calcVkNasaIncomingRow(row, rates, nasaExRate) {
    const r = (rates && rates.nasa) || {};
    const ex = num(nasaExRate) || 26080;
    const customsIn = row.hasCustomsIn ? (r.inCustoms || 43) * ex : 0;
    const handling = row.hasHandling ? (r.inHandling || 10) * ex : 0;
    const transport = num(row.transportVnd);
    const totalRaw = customsIn + handling + transport;
    return {
      customsIn: round(customsIn, 0),
      handling: round(handling, 0),
      transport: round(transport, 0),
      totalRaw,
      total: round(totalRaw, 0)
    };
  }

  function calcVkNasaOutgoingRow(row, rates, nasaExRate) {
    const r = (rates && rates.nasa) || {};
    const ex = num(nasaExRate) || 26080;
    const customsIn = row.hasCustomsIn ? (r.outCustomsIn || 43) * ex : 0;
    const customsOut = row.hasCustomsOut ? (r.outCustomsOut || 18) * ex : 0;
    const liquidation = row.hasLiquidation ? (r.outLiquidation || 18) * ex : 0;
    const doCharge = row.hasDoCharge ? (r.outDoCharge || 18) * ex : 0;
    const ownership = row.hasOwnership ? (r.outOwnership || 28) * ex : 0;
    const transport = num(row.transportVnd);
    const totalRaw = customsIn + customsOut + liquidation + doCharge + ownership + transport;
    return {
      customsIn: round(customsIn, 0),
      customsOut: round(customsOut, 0),
      liquidation: round(liquidation, 0),
      doCharge: round(doCharge, 0),
      ownership: round(ownership, 0),
      transport: round(transport, 0),
      totalRaw,
      total: round(totalRaw, 0)
    };
  }

  function calcVkNasaSummary(state) {
    const nasaEx = num(state.meta.nasaExRate || state.meta.exRate) || 26080;
    const vatPct = num(state.meta.vatRate);
    const nObj = state.nasa || { local: [], incoming: [], outgoing: [] };

    let localTotal = 0;
    (nObj.local || []).forEach(row => { localTotal += calcVkNasaLocalRow(row).total; });

    let inRaw = 0;
    (nObj.incoming || []).forEach(row => { inRaw += calcVkNasaIncomingRow(row, state.rates, nasaEx).totalRaw; });
    const incomingTotal = round(inRaw, 0);

    const outSums = { customsIn: 0, customsOut: 0, liquidation: 0, doCharge: 0, ownership: 0, transport: 0 };
    let outRaw = 0;
    (nObj.outgoing || []).forEach(row => {
      const c = calcVkNasaOutgoingRow(row, state.rates, nasaEx);
      outSums.customsIn += c.customsIn;
      outSums.customsOut += c.customsOut;
      outSums.liquidation += c.liquidation;
      outSums.doCharge += c.doCharge;
      outSums.ownership += c.ownership;
      outSums.transport += c.transport;
      outRaw += c.totalRaw;
    });
    const outgoingTotal = round(outRaw, 0);

    const preVat = localTotal + incomingTotal + outgoingTotal;
    const vat = round(preVat * (vatPct / 100), 0);
    const grandTotal = preVat + vat;

    return { localTotal, incomingTotal, outSums, outgoingTotal, preVat, vat, grandTotal };
  }

  function calcVkClientIncomingRow(row, rates, exRate) {
    const r = (rates && rates.konoike) || {};
    const ex = num(exRate) || 26080;
    const unloading = (num(row.cont20) * (r.inUnload20 || 60) + num(row.cont40) * (r.inUnload40 || 80)) * ex;
    const customsIn = row.hasCustomsIn ? (r.inCustoms || 50) * ex : 0;
    const handling = row.hasHandling ? (r.inHandling || 10) * ex : 0;
    const infra = num(row.infraVnd);
    const liftOff = num(row.liftOffVnd);
    const liftOnImo = num(row.liftOnImoVnd);
    const localCharge = num(row.localChargeVnd);
    const transport = num(row.transportVnd);
    const totalRaw = unloading + customsIn + handling + infra + liftOff + liftOnImo + localCharge + transport;
    return {
      unloading: round(unloading, 0),
      customsIn: round(customsIn, 0),
      handling: round(handling, 0),
      infra: round(infra, 0),
      liftOff: round(liftOff, 0),
      liftOnImo: round(liftOnImo, 0),
      localCharge: round(localCharge, 0),
      transport: round(transport, 0),
      totalRaw,
      total: round(totalRaw, 0)
    };
  }

  function calcVkClientOutgoingRow(row, rates, exRate) {
    const r = (rates && rates.konoike) || {};
    const ex = num(exRate) || 26080;
    const customsOut = row.hasCustomsOut ? (r.outCustomsOut || 40) * ex : 0;
    const customsIn = row.hasCustomsIn ? (r.outCustomsIn || 50) * ex : 0;
    const liquidation = row.hasLiquidation ? (r.outLiquidation || 20) * ex : 0;
    const doCharge = row.hasDoCharge ? (r.outDoCharge || 30) * ex : 0;
    const ownership = row.hasOwnership ? (r.outOwnership || 40) * ex : 0;
    const packaging = num(row.packPallet) * (r.outPackaging || 10) * ex;
    const sorting = num(row.sku) * (r.outSorting || 2) * ex;
    const liftMin = r.outLiftOnMin !== undefined ? num(r.outLiftOnMin) : 30;
    const liftRate = r.outLiftOnCbm !== undefined ? num(r.outLiftOnCbm) : 3;
    const liftOn = row.skipLiftOn ? 0 : Math.max(liftMin, num(row.cbm) * liftRate) * ex;
    const palletCharge = num(row.palletKctc) * (r.outPalletCharge || 10) * ex;
    const extension = row.hasExtension ? (r.outExtension || 65) * ex : 0;
    const service = num(row.serviceVnd);
    const transport = num(row.transportVnd);
    const totalRaw = customsOut + customsIn + liquidation + doCharge + ownership + packaging + sorting + liftOn + palletCharge + extension + service + transport;
    return {
      customsOutRaw: customsOut,
      customsInRaw: customsIn,
      liquidationRaw: liquidation,
      doChargeRaw: doCharge,
      ownershipRaw: ownership,
      packagingRaw: packaging,
      sortingRaw: sorting,
      liftOnRaw: liftOn,
      palletChargeRaw: palletCharge,
      extensionRaw: extension,
      customsOut: round(customsOut, 0),
      customsIn: round(customsIn, 0),
      liquidation: round(liquidation, 0),
      doCharge: round(doCharge, 0),
      ownership: round(ownership, 0),
      packaging: round(packaging, 0),
      sorting: round(sorting, 0),
      liftOn: round(liftOn, 0),
      palletCharge: round(palletCharge, 0),
      extension: round(extension, 0),
      service: round(service, 0),
      transport: round(transport, 0),
      totalRaw,
      total: round(totalRaw, 0)
    };
  }

  function calcVkClientSummary(state) {
    const ex = num(state.meta.exRate) || 26080;
    const vatPct = num(state.meta.vatRate);
    const r = (state.rates && state.rates.konoike) || {};
    const cObj = state.nishi || { incoming: [], outgoing: [], storage: {} };

    let inRaw = 0;
    (cObj.incoming || []).forEach(row => { inRaw += calcVkClientIncomingRow(row, state.rates, ex).totalRaw; });
    const incomingTotal = round(inRaw, 0);

    const outSums = {
      pallet: 0, packPallet: 0, palletKctc: 0, sku: 0, ton: 0, cbm: 0,
      customsOut: 0, customsIn: 0, liquidation: 0, doCharge: 0, ownership: 0,
      packaging: 0, sorting: 0, liftOn: 0, palletCharge: 0, extension: 0, service: 0, transport: 0
    };
    let outRaw = 0;
    (cObj.outgoing || []).forEach(row => {
      const c = calcVkClientOutgoingRow(row, state.rates, ex);
      outSums.pallet += num(row.pallet);
      outSums.packPallet += num(row.packPallet);
      outSums.palletKctc += num(row.palletKctc);
      outSums.sku += num(row.sku);
      outSums.ton = round(outSums.ton + num(row.ton), 3);
      outSums.cbm = round(outSums.cbm + num(row.cbm), 3);
      outSums.customsOut += c.customsOutRaw;
      outSums.customsIn += c.customsInRaw;
      outSums.liquidation += c.liquidationRaw;
      outSums.doCharge += c.doChargeRaw;
      outSums.ownership += c.ownershipRaw;
      outSums.packaging += c.packagingRaw;
      outSums.sorting += c.sortingRaw;
      outSums.liftOn += c.liftOnRaw;
      outSums.palletCharge += c.palletChargeRaw;
      outSums.extension += c.extensionRaw;
      outSums.service += num(row.serviceVnd);
      outSums.transport += num(row.transportVnd);
      outRaw += c.totalRaw;
    });
    const outgoingTotal = round(outRaw, 0);

    const stObj = cObj.storage || {};
    let storageBaseUsd = 0;
    if (stObj.overrideUsd !== undefined && stObj.overrideUsd !== null && stObj.overrideUsd !== '') {
      storageBaseUsd = num(stObj.overrideUsd);
    } else {
      const daily = calcDailyStorage(state.meta, stObj.openingBalance, cObj.incoming, cObj.outgoing, stObj.dailyOverrides);
      const dayRate = num(stObj.palletDayRate || 0.16);
      storageBaseUsd = round(daily.series.reduce((s, d) => s + Math.max(0, d.balance) * dayRate, 0), 2);
    }
    const storageVnd = round(storageBaseUsd * ex, 0);
    const mgmtPct = r.storageMgmtPct !== undefined ? num(r.storageMgmtPct) : 15;
    const mgmtVnd = round(storageVnd * (mgmtPct / 100), 0);
    const storageTotal = storageVnd + mgmtVnd;

    const preVat = incomingTotal + outgoingTotal + storageTotal;
    const vat = round(preVat * (vatPct / 100), 0);
    const grandTotal = preVat + vat;

    return {
      incomingTotal,
      outSums: {
        pallet: outSums.pallet,
        packPallet: outSums.packPallet,
        palletKctc: outSums.palletKctc,
        sku: outSums.sku,
        ton: outSums.ton,
        cbm: outSums.cbm,
        customsOut: round(outSums.customsOut, 0),
        customsIn: round(outSums.customsIn, 0),
        liquidation: round(outSums.liquidation, 0),
        doCharge: round(outSums.doCharge, 0),
        ownership: round(outSums.ownership, 0),
        packaging: round(outSums.packaging, 0),
        sorting: round(outSums.sorting, 0),
        liftOn: round(outSums.liftOn, 0),
        palletCharge: round(outSums.palletCharge, 0),
        extension: round(outSums.extension, 0),
        service: round(outSums.service, 0),
        transport: round(outSums.transport, 0)
      },
      outgoingTotal,
      storageBaseUsd,
      storageVnd,
      mgmtVnd,
      storageTotal,
      preVat,
      vat,
      grandTotal
    };
  }

  // Merge KCTC (warehouse) + NASA (customs/trucking/local) into Vi Khổng Debit Note (Konoike VND)
  function mergeKctcNasaToVkDebit(state) {
    const uid = window.KonoikeApp.Defaults.uid;
    const kIn = (state.kctc && state.kctc.incoming) || [];
    const kOut = (state.kctc && state.kctc.outgoing) || [];
    const nLoc = (state.nasa && state.nasa.local) || [];
    const nIn = (state.nasa && state.nasa.incoming) || [];
    const nOut = (state.nasa && state.nasa.outgoing) || [];

    // 1) Merge Incoming by B/L or Invoice
    const inMerged = [];
    const usedNIn = new Set();
    const usedNLoc = new Set();

    kIn.forEach(k => {
      const kBl = normInv(k.blNo);
      const kInv = normInv(k.invoice);
      const niIdx = nIn.findIndex((n, i) => !usedNIn.has(i) && ((kBl && normInv(n.blNo) === kBl) || (kInv && normInv(n.invoice).includes(kInv))));
      const nlIdx = nLoc.findIndex((l, i) => !usedNLoc.has(i) && ((kBl && normInv(l.blNo) === kBl) || (kInv && normInv(l.invoice).includes(kInv))));
      const ni = niIdx >= 0 ? (usedNIn.add(niIdx), nIn[niIdx]) : null;
      const nl = nlIdx >= 0 ? (usedNLoc.add(nlIdx), nLoc[nlIdx]) : null;

      inMerged.push({
        id: uid('vkc_in'),
        dateIn: k.dateIn || (ni && ni.dateIn) || '',
        invoice: k.invoice || (ni && ni.invoice) || '',
        blNo: k.blNo || (ni && ni.blNo) || '',
        cdsNo: k.cdsNo || (ni && ni.cdsNo) || '',
        contractNo: k.contractNo || state.meta.contractNo || '',
        pallet: num(k.pallet),
        cont20: num(k.cont20) || (ni ? num(ni.cont20) : 0),
        cont40: num(k.cont40) || (ni ? num(ni.cont40) : 0),
        ton: num(k.ton),
        cbm: num(k.cbm),
        hasCustomsIn: ni ? !!ni.hasCustomsIn : true,
        hasHandling: ni ? !!ni.hasHandling : true,
        infraVnd: nl ? num(nl.infraVnd) : 0,
        liftOffVnd: nl ? num(nl.liftOffVnd) : 0,
        liftOnImoVnd: nl ? num(nl.liftOnImoVnd) : 0,
        localChargeVnd: nl ? num(nl.localChargeVnd) : 0,
        transportVnd: ni ? num(ni.transportVnd) : 0,
        truckNo: ni ? (ni.truckNo || '') : '',
        remark: ni ? (ni.route || ni.remark || '') : (k.remark || '')
      });
    });

    nIn.forEach((ni, i) => {
      if (usedNIn.has(i)) return;
      const nl = nLoc.find((l, li) => !usedNLoc.has(li) && normInv(l.blNo) === normInv(ni.blNo));
      inMerged.push({
        id: uid('vkc_in'),
        dateIn: ni.dateIn, invoice: ni.invoice, blNo: ni.blNo, cdsNo: ni.cdsNo,
        contractNo: state.meta.contractNo || '', pallet: nl ? num(nl.pallet) : 0,
        cont20: num(ni.cont20), cont40: num(ni.cont40), ton: nl ? num(nl.ton) : 0, cbm: 0,
        hasCustomsIn: !!ni.hasCustomsIn, hasHandling: !!ni.hasHandling,
        infraVnd: nl ? num(nl.infraVnd) : 0, liftOffVnd: nl ? num(nl.liftOffVnd) : 0,
        liftOnImoVnd: nl ? num(nl.liftOnImoVnd) : 0, localChargeVnd: nl ? num(nl.localChargeVnd) : 0,
        transportVnd: num(ni.transportVnd), truckNo: ni.truckNo || '', remark: ni.route || ''
      });
    });

    // 2) Merge Outgoing by Invoice
    const kOutMap = new Map();
    kOut.forEach(k => { const key = normInv(k.invoice); if (key) kOutMap.set(key, k); });
    const nOutMap = new Map();
    nOut.forEach(n => { const key = normInv(n.invoice); if (key) nOutMap.set(key, n); });

    const allKeys = [];
    const seen = new Set();
    [...nOut, ...kOut].forEach(r => {
      const key = normInv(r.invoice);
      if (key && !seen.has(key)) { seen.add(key); allKeys.push(key); }
    });

    const outMerged = allKeys.map(key => {
      const k = kOutMap.get(key) || null;
      const n = nOutMap.get(key) || null;
      const eu = (k && k.endUser) || (n && n.endUser) || '';
      const isVkEndUser = eu.toUpperCase().includes('VI KH');
      const packPl = k ? num(k.packPallet) : 0;
      const pl = k ? num(k.pallet) : 0;
      return {
        id: uid('vkc_out'),
        dateOut: (k && k.dateOut) || (n && n.dateOut) || '',
        endUser: eu,
        invoice: (k && k.invoice) || (n && n.invoice) || key,
        pallet: pl,
        packPallet: packPl,
        palletKctc: Math.max(0, packPl - pl),
        cds: k ? (num(k.cds) || 1) : (n && n.cdsNo ? 1 : 0),
        sku: k ? num(k.sku) : 0,
        ton: k ? num(k.ton) : 0,
        cbm: k ? num(k.cbm) : 0,
        hasCustomsOut: n ? !!n.hasCustomsOut : false,
        hasCustomsIn: n ? !!n.hasCustomsIn : isVkEndUser,
        hasLiquidation: n ? !!n.hasLiquidation : true,
        hasDoCharge: n ? !!n.hasDoCharge : true,
        hasOwnership: n ? !!n.hasOwnership : !isVkEndUser,
        hasExtension: k ? num(k.extVnd) > 0 : false,
        skipLiftOn: !k && !!n,
        serviceVnd: k ? num(k.serviceVnd) : 0,
        transportVnd: n ? num(n.transportVnd) : 0,
        truckNo: n ? (n.truckNo || '') : '',
        remark: (n && n.route) || (k && k.remark) || ''
      };
    });
    outMerged.sort((a, b) => (a.dateOut || '').localeCompare(b.dateOut || '') || a.invoice.localeCompare(b.invoice));

    const openingBal = (state.kctc && state.kctc.storage && num(state.kctc.storage.openingBalance)) ||
      (state.nishi && state.nishi.storage && num(state.nishi.storage.openingBalance)) || 0;

    return {
      incoming: inMerged,
      outgoing: outMerged,
      openingBalance: openingBal
    };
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
    reconcileFollowingAndKctc,
    // Vi Khổng 2-vendor VND exports
    calcVkKctcIncomingRow,
    calcVkKctcOutgoingRow,
    calcVkKctcSummary,
    calcVkNasaLocalRow,
    calcVkNasaIncomingRow,
    calcVkNasaOutgoingRow,
    calcVkNasaSummary,
    calcVkClientIncomingRow,
    calcVkClientOutgoingRow,
    calcVkClientSummary,
    mergeKctcNasaToVkDebit
  };
})();
