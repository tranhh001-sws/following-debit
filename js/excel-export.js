(function () {
  window.KonoikeApp = window.KonoikeApp || {};

  function ensureExcelJS() {
    if (typeof window.ExcelJS === 'undefined') {
      throw new Error('Thư viện xuất Excel (ExcelJS) chưa tải được. Vui lòng kiểm tra kết nối mạng và tải lại trang.');
    }
    return window.ExcelJS;
  }

  function colLetter(n) {
    let s = '';
    while (n > 0) {
      const m = (n - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      n = Math.floor((n - 1) / 26);
    }
    return s;
  }

  function downloadBuffer(buffer, filename) {
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 500);
  }

  const THIN_BORDER = {
    top: { style: 'thin', color: { argb: 'FF94A3B8' } },
    left: { style: 'thin', color: { argb: 'FF94A3B8' } },
    bottom: { style: 'thin', color: { argb: 'FF94A3B8' } },
    right: { style: 'thin', color: { argb: 'FF94A3B8' } }
  };

  function styleRange(ws, r1, c1, r2, c2, styles) {
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        const cell = ws.getCell(r, c);
        if (styles.font) cell.font = Object.assign({}, cell.font || {}, styles.font);
        if (styles.fill) cell.fill = styles.fill;
        if (styles.border) cell.border = styles.border;
        if (styles.alignment) cell.alignment = Object.assign({}, cell.alignment || {}, styles.alignment);
        if (styles.numFmt) cell.numFmt = styles.numFmt;
      }
    }
  }

  // ==================== 1. EXPORT KONOIKE DEBIT NOTE (NISHI TOKYO - USD) ====================
  async function exportNishiDebitNote(state) {
    const ExcelJS = ensureExcelJS();
    const Calc = window.KonoikeApp.Calc;
    const meta = state.meta;
    const rN = state.rates.konoike;
    const wb = new ExcelJS.Workbook();
    wb.creator = meta.companyName || 'KONOIKE VINA';
    wb.created = new Date();

    const inList = state.nishi.incoming;
    const outList = state.nishi.outgoing;
    const inSlots = Math.max(3, inList.length);
    const outSlots = Math.max(1, outList.length);

    const inSubColIdx = 3 + inSlots;        // e.g. 3 slots -> col 6 = F
    const inSubCol = colLetter(inSubColIdx);
    const outSubColIdx = 3 + outSlots;      // e.g. 49 rows -> col 52 = AZ
    const outSubCol = colLetter(outSubColIdx);

    const storageDaily = Calc.calcDailyStorage(
      meta,
      state.nishi.storage.openingBalance,
      inList,
      outList,
      state.nishi.storage.dailyOverrides
    );
    const tName = (key, fb) => Calc.getTariffName(state, key, fb);
    const customOutFees = Calc.getCustomTariffItems(state, 'outgoing');
    const customStFees = Calc.getCustomTariffItems(state, 'storage').filter(f => Calc.num(f.konoikePrice) > 0);
    const outTotalRow = 28 + customOutFees.length;
    const stSubRow = 7 + customStFees.length;

    // -------------------- SHEET 1: TOTAL --------------------
    const wsTotal = wb.addWorksheet('TOTAL', { views: [{ showGridLines: true }] });
    wsTotal.columns = [
      { width: 16 }, { width: 32 }, { width: 14 }, { width: 14 }, { width: 22 }, { width: 16 }, { width: 22 }
    ];

    wsTotal.getCell('A1').value = 'FOR ACCOUNT OF';
    wsTotal.getCell('A1').font = { name: 'Calibri', size: 11, bold: true };
    wsTotal.mergeCells('B1:G3');
    wsTotal.getCell('B1').value = `${meta.companyName || 'KONOIKE VINA'} CO., LTD.\nLOGISTICS & WAREHOUSING SERVICES`;
    wsTotal.getCell('B1').font = { name: 'Calibri', size: 16, bold: true, color: { argb: 'FF1F4E78' } };
    wsTotal.getCell('B1').alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };

    wsTotal.getCell('A6').value = 'CUSTOMER :';
    wsTotal.getCell('A6').font = { bold: true };
    wsTotal.getCell('A9').value = 'ATTN:';
    wsTotal.getCell('A9').font = { bold: true };
    wsTotal.getCell('B9').value = meta.customerName;
    wsTotal.getCell('B9').font = { bold: true, size: 11 };
    wsTotal.getCell('B10').value = meta.customerAddress1;
    wsTotal.getCell('B11').value = meta.customerAddress2;
    wsTotal.getCell('B12').value = meta.customerTelFax;
    wsTotal.getCell('A13').value = 'EMAIL:';
    wsTotal.getCell('A13').font = { bold: true };
    wsTotal.getCell('B13').value = meta.customerEmail;

    wsTotal.mergeCells('E14:G14');
    wsTotal.getCell('E14').value = meta.contractTitle || 'DEBIT OF NISHI TOKYO CONTRACT 92';
    wsTotal.getCell('E14').font = { bold: true, size: 12, color: { argb: 'FF1F4E78' } };
    wsTotal.getCell('E14').alignment = { horizontal: 'right' };

    wsTotal.getCell('E15').value = 'DEBIT NOTE NO.:';
    wsTotal.getCell('E15').font = { bold: true };
    wsTotal.getCell('G15').value = meta.nishiDebitNo;
    wsTotal.getCell('G15').font = { bold: true };
    wsTotal.getCell('G15').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } };
    wsTotal.getCell('G15').alignment = { horizontal: 'center' };

    wsTotal.getCell('E16').value = 'DATE:';
    wsTotal.getCell('E16').font = { bold: true };
    wsTotal.getCell('G16').value = Calc.isoToExcelDateLabel(meta.nishiDebitDate);
    wsTotal.getCell('G16').alignment = { horizontal: 'center' };

    wsTotal.mergeCells('A18:A19');
    wsTotal.mergeCells('B18:B19');
    wsTotal.mergeCells('C18:F18');
    wsTotal.mergeCells('C19:F19');
    wsTotal.mergeCells('G18:G19');
    wsTotal.getCell('A18').value = 'No.';
    wsTotal.getCell('B18').value = 'Subject';
    wsTotal.getCell('C18').value = 'Amount (USD)';
    wsTotal.getCell('C19').value = 'Service charge';
    wsTotal.getCell('G18').value = 'Remarks';
    styleRange(wsTotal, 18, 1, 19, 7, {
      font: { bold: true, color: { argb: 'FFFFFFFF' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E78' } },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: THIN_BORDER
    });

    const nSum = Calc.calcNishiSummary(state);
    const summaryRows = [
      [20, 1, 'INCOMING TO BWH', { formula: `Incoming!${inSubCol}30`, result: nSum.incomingTotal }],
      [21, 2, 'OUTGOING FROM BWH', { formula: `Outgoing!${outSubCol}${outTotalRow}`, result: nSum.outgoingTotal }],
      [22, 3, 'STORAGE CHARGE', { formula: `'Storage charge'!G${stSubRow}`, result: nSum.storageTotal }]
    ];
    summaryRows.forEach(([r, no, subj, f]) => {
      wsTotal.mergeCells(`C${r}:F${r}`);
      wsTotal.getCell(r, 1).value = no;
      wsTotal.getCell(r, 1).alignment = { horizontal: 'center' };
      wsTotal.getCell(r, 2).value = subj;
      wsTotal.getCell(r, 2).font = { bold: true };
      wsTotal.getCell(r, 3).value = f;
      wsTotal.getCell(r, 3).numFmt = '#,##0.00';
      wsTotal.getCell(r, 3).alignment = { horizontal: 'right' };
      styleRange(wsTotal, r, 1, r, 7, { border: THIN_BORDER });
    });

    // Total, VAT, Grand Total
    wsTotal.mergeCells('A23:B23');
    wsTotal.mergeCells('C23:F23');
    wsTotal.getCell('A23').value = 'Total:';
    wsTotal.getCell('C23').value = { formula: 'ROUND(SUM(C20:F22),2)', result: nSum.preVat };

    wsTotal.mergeCells('A24:B24');
    wsTotal.mergeCells('C24:F24');
    wsTotal.getCell('A24').value = `VAT ${meta.vatRate}%`;
    wsTotal.getCell('C24').value = { formula: `ROUND(C23*${meta.vatRate}%,2)`, result: nSum.vat };

    wsTotal.mergeCells('A25:B25');
    wsTotal.mergeCells('C25:F25');
    wsTotal.getCell('A25').value = 'Grand Total';
    wsTotal.getCell('C25').value = { formula: 'ROUND(SUM(C23:F24),2)', result: nSum.grandTotal };

    styleRange(wsTotal, 23, 1, 25, 7, { font: { bold: true }, border: THIN_BORDER });
    styleRange(wsTotal, 23, 3, 25, 6, { numFmt: '#,##0.00', alignment: { horizontal: 'right' } });
    styleRange(wsTotal, 25, 1, 25, 7, {
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } },
      font: { bold: true, size: 12, color: { argb: 'FF1F4E78' } }
    });

    wsTotal.getCell('G28').value = meta.companyName || 'KONOIKE VINA';
    wsTotal.getCell('G28').font = { bold: true, size: 11 };
    wsTotal.getCell('G28').alignment = { horizontal: 'center' };

    // -------------------- SHEET 2: Incoming --------------------
    const wsIn = wb.addWorksheet('Incoming');
    wsIn.getColumn(1).width = 38;
    wsIn.getColumn(2).width = 16;
    for (let i = 0; i < inSlots; i++) wsIn.getColumn(3 + i).width = 16;
    wsIn.getColumn(inSubColIdx).width = 16;
    wsIn.getColumn(inSubColIdx + 2).width = 12;
    wsIn.getColumn(inSubColIdx + 3).width = 14;

    wsIn.mergeCells('A5:A10');
    wsIn.getCell('A5').value = 'INCOMING TO BWH';
    wsIn.mergeCells('A11:A15');
    wsIn.mergeCells(`${inSubCol}5:${inSubCol}9`);
    wsIn.getCell(`${inSubCol}5`).value = 'Subtotal';
    wsIn.getCell(5, inSubColIdx + 2).value = 'ex-rate';
    wsIn.getCell(5, inSubColIdx + 3).value = Calc.num(meta.exRate);

    const inMetaLabels = [
      [5, 'S/NO.'], [6, 'DATE-IN'], [7, 'INVOICE'], [8, 'B/L NO.'], [9, 'CONTRACT NO.'], [10, 'CDS'],
      [11, 'Pallet'], [12, "20'"], [13, "40'"], [14, 'KGS'], [15, 'CBM']
    ];
    inMetaLabels.forEach(([r, lbl]) => {
      wsIn.getCell(r, 2).value = lbl;
      wsIn.getCell(r, 2).font = { bold: true };
    });

    const inFeeRows = [
      [16, `${tName('inCustoms', 'CUSTOMS IN')} (${rN.inCustoms}USD)`, 'USD'],
      [17, `${tName('inDocument', 'Document fee')} (${rN.inDocument}USD)`, 'USD'],
      [18, `Unstuffing Container (${rN.inUnstuff20}usd-20ft/${rN.inUnstuff40}usd-40ft)`, 'USD'],
      [19, `${tName('inPalletize', 'Packaging + Palletaize')} (${rN.inPalletize}USD/Pallet)`, 'USD'],
      [20, `${tName('inChecking', 'Palletized cargo( checking fee)')} (${rN.inChecking} usd/Ton)`, 'USD'],
      [21, `${tName('inStevedoring', 'STEVEDORING CHARGE')} (${rN.inStevedoring} USD/Ton)`, 'USD'],
      [22, `Lift off (${rN.inLiftOffRT}usd / RT, ${rN.inLiftOffPallet}usd/Pallet)`, 'USD'],
      [23, `${tName('inHandling', 'HANDLING')} (${rN.inHandling} usd / 1 shipment)`, 'USD'],
      [24, 'Service Charge( OT fee)', 'USD'],
      [25, `TRANSPORTATION CHARGE (USD) (${rN.inTruck20}usd-20ft/${rN.inTruck40}usd-40ft)`, 'USD'],
      [26, 'TERMINAL + LOCAL CHARGE', 'Local Charge'],
      [27, '', 'Dem'],
      [28, '', 'LIFT ON'],
      [29, '', 'LIFT OFF']
    ];
    wsIn.mergeCells('A26:A29');
    inFeeRows.forEach(([r, labelA, labelB]) => {
      if (labelA) wsIn.getCell(r, 1).value = labelA;
      wsIn.getCell(r, 2).value = labelB;
    });
    wsIn.mergeCells('A30:B30');
    wsIn.getCell('A30').value = 'TOTAL (USD)';

    const firstInCol = 'C';
    const lastInCol = colLetter(2 + inSlots);

    for (let i = 0; i < inSlots; i++) {
      const cIdx = 3 + i;
      const cl = colLetter(cIdx);
      const item = inList[i];
      wsIn.getCell(5, cIdx).value = i + 1;
      if (item) {
        wsIn.getCell(6, cIdx).value = Calc.isoToVN(item.dateIn);
        wsIn.getCell(7, cIdx).value = item.invoice;
        wsIn.getCell(8, cIdx).value = item.blNo;
        wsIn.getCell(9, cIdx).value = item.contractNo || meta.contractNo;
        wsIn.getCell(10, cIdx).value = Calc.num(item.cds);
        wsIn.getCell(11, cIdx).value = Calc.num(item.pallet);
        wsIn.getCell(12, cIdx).value = Calc.num(item.cont20);
        wsIn.getCell(13, cIdx).value = Calc.num(item.cont40);
        wsIn.getCell(14, cIdx).value = Calc.num(item.kgs);
        wsIn.getCell(15, cIdx).value = Calc.num(item.cbm);

        const cIn = Calc.calcNishiIncomingRow(item, state.rates, state);
        wsIn.getCell(16, cIdx).value = item.customsOverrideUsd !== undefined && item.customsOverrideUsd !== null
          ? cIn.customsIn
          : { formula: `${rN.inCustoms}*${cl}10`, result: cIn.customsIn };
        wsIn.getCell(17, cIdx).value = item.docOverrideUsd !== undefined && item.docOverrideUsd !== null
          ? cIn.docFee
          : { formula: `${rN.inDocument}*${cl}10`, result: cIn.docFee };
        wsIn.getCell(18, cIdx).value = { formula: `${rN.inUnstuff20}*${cl}12+${rN.inUnstuff40}*${cl}13`, result: cIn.unstuffing };
        wsIn.getCell(19, cIdx).value = item.palletizeOverrideUsd !== undefined && item.palletizeOverrideUsd !== null
          ? cIn.palletize
          : (Calc.num(item.palletizeQty) > 0 ? { formula: `${rN.inPalletize}*${Calc.num(item.palletizeQty)}`, result: cIn.palletize } : 0);
        wsIn.getCell(20, cIdx).value = item.hasChecking !== false ? { formula: `ROUND(${rN.inChecking}*${cl}14/1000,2)`, result: cIn.checking } : 0;
        const stRateIn = item.stevedoringRateUsd !== undefined ? Calc.num(item.stevedoringRateUsd) : rN.inStevedoring;
        wsIn.getCell(21, cIdx).value = item.hasStevedoring ? { formula: `ROUND(${stRateIn}*${cl}14/1000,2)`, result: cIn.stevedoring } : 0;
        wsIn.getCell(22, cIdx).value = item.liftOffOverrideUsd !== undefined && item.liftOffOverrideUsd !== null
          ? cIn.liftOff
          : (item.hasLiftOff ? { formula: `ROUND(MAX(${rN.outLiftOnMin || 40},${rN.inLiftOffRT}*${cl}15+${rN.inLiftOffPallet}*${cl}11),2)`, result: cIn.liftOff } : 0);
        wsIn.getCell(23, cIdx).value = item.hasHandling ? rN.inHandling : 0;
        wsIn.getCell(24, cIdx).value = Calc.num(item.serviceChargeUsd);
        wsIn.getCell(25, cIdx).value = (item.transportOverrideUsd !== undefined && item.transportOverrideUsd !== null && Calc.num(item.transportOverrideUsd) > 0)
          ? cIn.transport
          : (item.hasTransport !== false ? { formula: `${rN.inTruck20}*${cl}12+${rN.inTruck40}*${cl}13`, result: cIn.transport } : 0);
        wsIn.getCell(26, cIdx).value = Calc.num(item.localChargeUsd);
        wsIn.getCell(27, cIdx).value = Calc.num(item.demUsd);
        wsIn.getCell(28, cIdx).value = Calc.num(item.liftOnTermUsd);
        wsIn.getCell(29, cIdx).value = Calc.num(item.liftOffTermUsd);
        wsIn.getCell(30, cIdx).value = { formula: `ROUND(SUM(${cl}16:${cl}29),2)`, result: cIn.total };
      } else {
        wsIn.getCell(30, cIdx).value = { formula: `ROUND(SUM(${cl}16:${cl}29),2)`, result: 0 };
      }
    }

    for (let r = 10; r <= 30; r++) {
      wsIn.getCell(r, inSubColIdx).value = {
        formula: r === 30 ? `ROUND(SUM(${inSubCol}16:${inSubCol}29),2)` : `SUM(${firstInCol}${r}:${lastInCol}${r})`,
        result: r === 30 ? nSum.incomingTotal : undefined
      };
    }

    styleRange(wsIn, 5, 1, 30, inSubColIdx, { border: THIN_BORDER });
    styleRange(wsIn, 5, 1, 5, inSubColIdx, {
      font: { bold: true, color: { argb: 'FFFFFFFF' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E78' } },
      alignment: { horizontal: 'center', vertical: 'middle' }
    });
    styleRange(wsIn, 16, 3, 30, inSubColIdx, { numFmt: '#,##0.00' });
    styleRange(wsIn, 30, 1, 30, inSubColIdx, {
      font: { bold: true },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } }
    });

    // -------------------- SHEET 3: Outgoing (Transposed Horizontal Konoike Format!) --------------------
    const wsOut = wb.addWorksheet('Outgoing', { views: [{ state: 'frozen', xSplit: 2, ySplit: 0 }] });
    wsOut.getColumn(1).width = 34;
    wsOut.getColumn(2).width = 24;
    for (let i = 0; i < outSlots; i++) wsOut.getColumn(3 + i).width = 14;
    wsOut.getColumn(outSubColIdx).width = 16;
    wsOut.getColumn(outSubColIdx + 1).width = 10;
    wsOut.getColumn(outSubColIdx + 2).width = 12;

    wsOut.mergeCells('A7:A11');
    wsOut.getCell('A7').value = 'OUTGOING FROM BWH';
    wsOut.mergeCells('A12:A14');
    wsOut.getCell('A12').value = 'OUTBOUND';
    wsOut.mergeCells('A15:A18');
    wsOut.getCell('A15').value = 'TOTAL';
    wsOut.mergeCells(`${outSubCol}7:${outSubCol}9`);
    wsOut.getCell(`${outSubCol}7`).value = 'SUB TOTAL';
    wsOut.getCell(7, outSubColIdx + 1).value = 'ex-rate';
    wsOut.getCell(7, outSubColIdx + 2).value = Calc.num(meta.exRate);

    const outRowHeaders = [
      [7, 'S/NO.'], [8, 'DATE-OUT'], [9, 'D/O NO.'], [10, 'CDS No'], [11, 'REMARKS (TYPE OF CARGO)'],
      [12, 'PALLET'], [13, 'DRUM'], [14, 'Total output pallets without unpacking'],
      [15, 'SKU OF OUTGOING'], [16, 'GW'], [17, 'GW'], [18, 'CBM']
    ];
    outRowHeaders.forEach(([r, txt]) => {
      wsOut.getCell(r, 2).value = txt;
      wsOut.getCell(r, 2).font = { bold: true };
    });

    const outFeeLabels = [
      [19, `${tName('outCustoms', 'Customs out fee')}\n(${rN.outCustoms}usd/cds)`],
      [20, `${tName('outLiquidation', 'Liquitation fee')}\n(${rN.outLiquidation}usd/cds)`],
      [21, `${tName('outStevedoring', 'STEVEDORING CHARGE')} (${rN.outStevedoring} USD/Ton)`],
      [22, 'Service Charge( OT fee)'],
      [23, `${tName('outLabelRate', 'Label fee')} (${rN.outLabelRate}usd/label, min ${rN.outLabelMin}$)`],
      [24, `${tName('outLiftOnRT', 'Lift on')}\n(${rN.outLiftOnRT}usd / RT, ${rN.outLiftOnPallet}usd/Pallet)`],
      [25, `${tName('outSortingSku', 'Sorting and Picking')}\n(${rN.outSortingSku}usd / DO)`],
      [26, `${tName('outPalletCharge', 'Pallet charge')}\n(${rN.outPalletCharge} USD/ Pallet)`],
      [27, `${tName('outPalletize', 'Palletaize')} (${rN.outPalletize} usd/Pallet)`]
    ];
    customOutFees.forEach((cf, idx) => {
      outFeeLabels.push([28 + idx, `${cf.name} (${cf.konoikePrice} ${cf.unit})`]);
    });
    outFeeLabels.push([outTotalRow, 'TOTAL']);
    outFeeLabels.forEach(([r, txt]) => {
      wsOut.getCell(r, 1).value = txt;
      wsOut.getCell(r, 1).alignment = { wrapText: true, vertical: 'middle' };
      wsOut.getCell(r, 2).value = 'USD';
      wsOut.getCell(r, 2).alignment = { horizontal: 'center', vertical: 'middle' };
    });

    const firstOutCol = 'C';
    const lastOutCol = colLetter(2 + outSlots);

    for (let i = 0; i < outList.length; i++) {
      const cIdx = 3 + i;
      const cl = colLetter(cIdx);
      const item = outList[i];
      wsOut.getCell(7, cIdx).value = i + 1;
      wsOut.getCell(8, cIdx).value = Calc.isoToVN(item.dateOut);
      wsOut.getCell(9, cIdx).value = item.invoice;
      wsOut.getCell(10, cIdx).value = Calc.num(item.cds);
      wsOut.getCell(11, cIdx).value = item.remark || '';
      wsOut.getCell(12, cIdx).value = Calc.num(item.pallet);
      wsOut.getCell(13, cIdx).value = Calc.num(item.drum) || null;
      wsOut.getCell(14, cIdx).value = Calc.num(item.palletUnpack) || null;
      wsOut.getCell(15, cIdx).value = Calc.num(item.sku);
      wsOut.getCell(16, cIdx).value = Calc.num(item.gw);
      wsOut.getCell(18, cIdx).value = Calc.num(item.cbm);

      // Live Excel formulas matching Konoike template (with cached results for instant preview/re-import!)
      const cOut = Calc.calcNishiOutgoingRow(item, state.rates, state);
      wsOut.getCell(19, cIdx).value = { formula: `${rN.outCustoms}*${cl}10`, result: cOut.customsOut };
      wsOut.getCell(20, cIdx).value = Calc.num(item.liquidationCds) > 0 ? { formula: `${rN.outLiquidation}*${Calc.num(item.liquidationCds)}`, result: cOut.liquidation } : 0;
      wsOut.getCell(21, cIdx).value = item.hasStevedoring ? { formula: `ROUND(${rN.outStevedoring}*${cl}16/1000,2)`, result: cOut.stevedoring } : 0;
      wsOut.getCell(22, cIdx).value = Calc.num(item.serviceChargeUsd) || 0;
      wsOut.getCell(23, cIdx).value = Calc.num(item.labelQty) > 0
        ? { formula: `IF(${Calc.num(item.labelQty)}*${rN.outLabelRate}<=${rN.outLabelMin},${rN.outLabelMin},${Calc.num(item.labelQty)}*${rN.outLabelRate})`, result: cOut.labelFee }
        : 0;
      wsOut.getCell(24, cIdx).value = { formula: `MAX(${rN.outLiftOnMin},${cl}18*${rN.outLiftOnRT}+${cl}12*${rN.outLiftOnPallet})`, result: cOut.liftOn };
      wsOut.getCell(25, cIdx).value = item.sortingOverrideUsd !== undefined && item.sortingOverrideUsd !== null
        ? cOut.sorting
        : { formula: `${cl}15*${rN.outSortingSku}`, result: cOut.sorting };
      wsOut.getCell(26, cIdx).value = Calc.num(item.palletKctc) > 0 ? { formula: `${rN.outPalletCharge}*${Calc.num(item.palletKctc)}`, result: cOut.palletCharge } : 0;
      const pltzQty = item.palletizeQty !== undefined ? Calc.num(item.palletizeQty) : Calc.num(item.pallet);
      wsOut.getCell(27, cIdx).value = item.palletizeOverrideUsd !== undefined && item.palletizeOverrideUsd !== null
        ? cOut.palletize
        : (pltzQty === Calc.num(item.pallet)
          ? { formula: `${rN.outPalletize}*${cl}12`, result: cOut.palletize }
          : { formula: `${rN.outPalletize}*${pltzQty}`, result: cOut.palletize });
      customOutFees.forEach((cf, cfi) => {
        wsOut.getCell(28 + cfi, cIdx).value = cOut.customBreakdown[cf.id] || 0;
      });
      wsOut.getCell(outTotalRow, cIdx).value = { formula: `ROUND(SUM(${cl}19:${cl}${outTotalRow - 1}),2)`, result: cOut.total };
    }

    // SUB TOTAL column formulas (with cached results)
    const outRowTotals = {
      10: nSum.outSums.cds, 12: nSum.outSums.pallet, 13: nSum.outSums.drum, 14: 0,
      15: nSum.outSums.sku, 16: nSum.outSums.gw, 17: 0, 18: nSum.outSums.cbm,
      19: nSum.outSums.customsOut, 20: nSum.outSums.liquidation, 21: nSum.outSums.stevedoring,
      22: nSum.outSums.serviceCharge, 23: nSum.outSums.labelFee, 24: nSum.outSums.liftOn,
      25: nSum.outSums.sorting, 26: nSum.outSums.palletCharge, 27: nSum.outSums.palletize
    };
    customOutFees.forEach((cf, cfi) => {
      outRowTotals[28 + cfi] = outList.reduce((s, it) => Calc.round(s + Calc.calcCustomItemAmount(cf, it, 'konoike'), 2), 0);
    });
    outRowTotals[outTotalRow] = nSum.outgoingTotal;
    [10, 12, 13, 14, 15, 16, 17, 18].forEach(r => {
      wsOut.getCell(r, outSubColIdx).value = { formula: `SUM(${firstOutCol}${r}:${lastOutCol}${r})`, result: outRowTotals[r] };
    });
    for (let r = 19; r <= outTotalRow; r++) {
      wsOut.getCell(r, outSubColIdx).value = { formula: `ROUND(SUM(${firstOutCol}${r}:${lastOutCol}${r}),2)`, result: outRowTotals[r] };
    }

    styleRange(wsOut, 7, 1, outTotalRow, outSubColIdx, { border: THIN_BORDER });
    styleRange(wsOut, 7, 1, 9, outSubColIdx, {
      font: { bold: true },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2EFDA' } },
      alignment: { horizontal: 'center', vertical: 'middle' }
    });
    styleRange(wsOut, 7, 1, 7, outSubColIdx, {
      font: { bold: true, color: { argb: 'FFFFFFFF' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E78' } }
    });
    styleRange(wsOut, 16, 3, 16, outSubColIdx, { numFmt: '#,##0.00' });
    styleRange(wsOut, 18, 3, 18, outSubColIdx, { numFmt: '#,##0.000' });
    styleRange(wsOut, 19, 3, outTotalRow, outSubColIdx, { numFmt: '#,##0.00' });
    styleRange(wsOut, outTotalRow, 1, outTotalRow, outSubColIdx, {
      font: { bold: true },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E1F2' } }
    });

    // -------------------- SHEET 4: Storage charge --------------------
    const wsSt = wb.addWorksheet('Storage charge');
    wsSt.columns = [
      { width: 10 }, { width: 26 }, { width: 16 }, { width: 18 }, { width: 18 }, { width: 16 }, { width: 18 }, { width: 12 }, { width: 14 }
    ];
    wsSt.mergeCells('A4:B4');
    wsSt.mergeCells('C4:D4');
    wsSt.getCell('A4').value = 'STORAGE CHARGE';
    wsSt.getCell('C4').value = 'Unit Price';
    wsSt.getCell('E4').value = 'Remarks';
    wsSt.getCell('F4').value = 'Quantity (m2)';
    wsSt.getCell('G4').value = 'Total (USD)';
    wsSt.getCell('H4').value = 'Ex-rate';
    wsSt.getCell('I4').value = Calc.num(meta.exRate);

    const isPerDay = state.nishi.storage && state.nishi.storage.mode === 'per_pallet_day';
    const stMinCharge = isPerDay
      ? (state.nishi.storage.minChargeUsd !== undefined ? Calc.num(state.nishi.storage.minChargeUsd) : 200)
      : Calc.num(rN.storageMinCharge);

    wsSt.getCell('A5').value = 1;
    wsSt.getCell('B5').value = isPerDay ? 'Normal / DG WH (Pallet/Day)' : tName('storageRateM2', 'Normal / DG WH');
    wsSt.getCell('C5').value = { formula: `'Storage Charge in Detail'!E12`, result: nSum.storageCalcBase };
    wsSt.getCell('D5').value = isPerDay ? '/pallet/day' : '/month';
    wsSt.getCell('F5').value = isPerDay ? '' : Calc.num(rN.storageAreaM2);
    wsSt.getCell('G5').value = { formula: `MAX(${stMinCharge},C5)`, result: nSum.storageBase };

    wsSt.mergeCells('A6:B6');
    wsSt.mergeCells('C6:D6');
    wsSt.getCell('A6').value = `${tName('storageMgmtPct', 'WH MANAGEMENT FEE')} (${rN.storageMgmtPct}%)`;
    wsSt.getCell('G6').value = { formula: `ROUND(G5*${rN.storageMgmtPct}%,2)`, result: nSum.mgmtFee };

    customStFees.forEach((cf, idx) => {
      const rIdx = 7 + idx;
      wsSt.getCell(rIdx, 1).value = idx + 2;
      wsSt.getCell(rIdx, 2).value = cf.name;
      wsSt.getCell(rIdx, 3).value = Calc.num(cf.konoikePrice);
      wsSt.getCell(rIdx, 4).value = cf.unit || '/month';
      wsSt.getCell(rIdx, 7).value = Calc.num(cf.konoikePrice);
    });

    wsSt.mergeCells(`A${stSubRow}:D${stSubRow}`);
    wsSt.getCell(`A${stSubRow}`).value = 'Subtotal';
    wsSt.getCell(`G${stSubRow}`).value = { formula: `SUM(G5:G${stSubRow - 1})`, result: nSum.storageTotal };

    styleRange(wsSt, 4, 1, stSubRow, 7, { border: THIN_BORDER });
    styleRange(wsSt, 4, 1, 4, 7, {
      font: { bold: true },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDEADA' } },
      alignment: { horizontal: 'center' }
    });
    styleRange(wsSt, 5, 3, stSubRow, 3, { numFmt: '#,##0.00' });
    styleRange(wsSt, 5, 7, stSubRow, 7, { numFmt: '#,##0.00', font: { bold: true } });
    styleRange(wsSt, stSubRow, 1, stSubRow, 7, {
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFCD5B5' } },
      font: { bold: true }
    });

    // -------------------- SHEET 5: Storage Charge in Detail --------------------
    const wsStDet = wb.addWorksheet('Storage Charge in Detail', { views: [{ state: 'frozen', xSplit: 5, ySplit: 6 }] });
    wsStDet.getColumn(1).width = 8;
    wsStDet.getColumn(2).width = 28;
    wsStDet.getColumn(3).width = 12;
    wsStDet.getColumn(4).width = 14;
    wsStDet.getColumn(5).width = 14;

    wsStDet.mergeCells('B2:E2');
    wsStDet.getCell('B2').value = 'Storage Charge in Detail';
    wsStDet.getCell('B2').font = { bold: true, size: 13 };
    wsStDet.mergeCells('B3:E3');
    wsStDet.getCell('B3').value = storageDaily.range.englishRange;
    wsStDet.getCell('B3').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFCC' } };

    wsStDet.mergeCells('A5:D5');
    wsStDet.getCell('A5').value = 'Normal and DG';
    wsStDet.getCell('A5').font = { bold: true };
    wsStDet.getCell('A5').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFCCFFCC' } };

    wsStDet.mergeCells('C6:D6');
    wsStDet.getCell('A6').value = 'S/No.';
    wsStDet.getCell('B6').value = 'Description';
    wsStDet.getCell('C6').value = 'Balance';
    wsStDet.getCell('E6').value = "Total Q'ty";

    wsStDet.getCell('A7').value = 1;
    wsStDet.getCell('B7').value = 'In-coming';
    wsStDet.getCell('A8').value = 2;
    wsStDet.getCell('B8').value = 'Out-going';
    wsStDet.getCell('A9').value = 3;
    wsStDet.getCell('B9').value = `Balance Q'ty From ${storageDaily.range.fromVN}`;
    wsStDet.getCell('C9').value = storageDaily.openingBalance;
    wsStDet.getCell('D9').value = "Q'ty";
    wsStDet.getCell('A11').value = 4;
    wsStDet.getCell('B11').value = 'Storage charge';
    wsStDet.getCell('C11').value = isPerDay ? Calc.num(state.nishi.storage.palletDayRate || 1.0) : Calc.num(rN.storageRateM2);
    wsStDet.getCell('C11').numFmt = '"$"#,##0.00';
    wsStDet.getCell('C11').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } };
    wsStDet.getCell('D11').value = isPerDay ? '/ pallet / day' : `× ${rN.storageAreaM2} m2 / month`;

    wsStDet.mergeCells('B12:D12');
    wsStDet.getCell('B12').value = 'Total (USD)';
    wsStDet.getCell('E12').value = isPerDay
      ? nSum.storageCalcBase
      : { formula: `C11*${rN.storageAreaM2}`, result: nSum.storageCalcBase };
    wsStDet.getCell('E12').numFmt = '#,##0.00';
    wsStDet.getCell('E12').font = { bold: true };

    const lastDayColIdx = 5 + storageDaily.series.length;
    const lastDayCol = colLetter(lastDayColIdx);

    wsStDet.getCell('E7').value = { formula: `SUM(F7:${lastDayCol}7)`, result: storageDaily.totalIn };
    wsStDet.getCell('E8').value = { formula: `SUM(F8:${lastDayCol}8)`, result: storageDaily.totalOut };

    storageDaily.series.forEach((d, idx) => {
      const cIdx = 6 + idx;
      const cl = colLetter(cIdx);
      const prevCl = idx === 0 ? 'C' : colLetter(cIdx - 1);
      wsStDet.getColumn(cIdx).width = 6.5;
      wsStDet.getCell(6, cIdx).value = d.day;
      wsStDet.getCell(6, cIdx).alignment = { horizontal: 'center' };
      wsStDet.getCell(7, cIdx).value = d.inQty || null;
      wsStDet.getCell(8, cIdx).value = d.outQty || null;
      wsStDet.getCell(9, cIdx).value = { formula: `${prevCl}9+${cl}7-${cl}8`, result: d.balance };
      wsStDet.getCell(9, cIdx).numFmt = '0.00';
    });

    styleRange(wsStDet, 6, 1, 12, lastDayColIdx, { border: THIN_BORDER });
    styleRange(wsStDet, 6, 1, 6, lastDayColIdx, {
      font: { bold: true, color: { argb: 'FFFFFFFF' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E78' } },
      alignment: { horizontal: 'center' }
    });

    const buf = await wb.xlsx.writeBuffer();
    const safeNo = String(meta.nishiDebitNo || 'DN').replace(/[^\w\-]+/g, '_');
    downloadBuffer(buf, `KONOIKE_DebitNote_${safeNo}_${meta.billingPeriod}.xlsx`);
  }

  // ==================== 2. EXPORT FOLLOWING EXCEL ====================
  async function exportFollowingExcel(state) {
    const ExcelJS = ensureExcelJS();
    const Calc = window.KonoikeApp.Calc;
    const wb = new ExcelJS.Workbook();

    const wsIn = wb.addWorksheet('NHẬP', { views: [{ state: 'frozen', xSplit: 2, ySplit: 1 }] });
    wsIn.columns = [
      { header: 'STT', width: 6 }, { header: 'Mã lô', width: 12 }, { header: 'Ngày nhập', width: 13 },
      { header: 'Số Invoice', width: 18 }, { header: 'Số B/L', width: 18 }, { header: 'Hợp đồng', width: 18 },
      { header: 'Số tờ khai nhập (CDS)', width: 22 }, { header: "Cont 20'", width: 9 }, { header: "Cont 40'", width: 9 },
      { header: 'Pallet nhập', width: 11 }, { header: 'KGS', width: 13 }, { header: 'CBM', width: 11 },
      { header: 'Tuyến / xe nhập (Remark)', width: 32 }, { header: 'Trạng thái lô', width: 15 }, { header: 'Ghi chú', width: 24 }
    ];
    state.following.incoming.forEach((r, i) => {
      const cdsClean = String(r.cdsNo || '').replace(/\r\n/g, '\n');
      const row = wsIn.addRow([
        i + 1, r.lotCode, Calc.isoToVN(r.dateIn), r.invoice, r.blNo, r.contractNo,
        cdsClean, r.cont20 || '', r.cont40 || '', r.palletIn, r.kgs, r.cbm, r.remark, r.status, r.note
      ]);
      const lineCount = Math.max(1, cdsClean.split('\n').filter(Boolean).length);
      row.getCell(7).alignment = { wrapText: true, vertical: 'top' };
      row.getCell(13).alignment = { wrapText: true, vertical: 'top' };
      if (lineCount > 1) row.height = Math.min(240, lineCount * 15.5 + 6);
    });
    styleRange(wsIn, 1, 1, 1, 15, {
      font: { bold: true, color: { argb: 'FFFFFFFF' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E78' } },
      alignment: { horizontal: 'center' },
      border: THIN_BORDER
    });

    const wsOut = wb.addWorksheet('XUẤT', { views: [{ state: 'frozen', xSplit: 3, ySplit: 1 }] });
    wsOut.columns = [
      { header: 'STT', width: 6 }, { header: 'Ngày xuất', width: 13 }, { header: 'Số Invoice / D-O', width: 16 },
      { header: 'Lô nhập liên quan', width: 14 }, { header: 'Số tờ khai xuất', width: 16 },
      { header: 'Pallet nguyên', width: 11 }, { header: 'Pallet KCTC', width: 11 }, { header: 'Số dòng hàng (SKU)', width: 12 },
      { header: 'GW (kg)', width: 12 }, { header: 'CBM', width: 10 }, { header: 'Số kiện', width: 10 },
      { header: 'ĐVT', width: 9 }, { header: 'Biển số xe', width: 15 }, { header: 'Điểm giao', width: 20 },
      { header: 'Trạng thái', width: 11 }, { header: 'Ghi chú', width: 34 }
    ];
    state.following.outgoing.forEach((r, i) => {
      wsOut.addRow([
        i + 1, Calc.isoToVN(r.dateOut), r.invoice, r.relatedLot, r.cdsOut,
        r.palletFull || '', r.palletKctc || '', r.sku, r.gw, r.cbm || '',
        r.packages || '', r.unit, r.truckNo, r.deliveryPoint, r.status, r.note
      ]);
    });
    styleRange(wsOut, 1, 1, 1, 16, {
      font: { bold: true, color: { argb: 'FFFFFFFF' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E78' } },
      alignment: { horizontal: 'center' },
      border: THIN_BORDER
    });

    const buf = await wb.xlsx.writeBuffer();
    downloadBuffer(buf, `KONOIKE_Following_${state.meta.billingPeriod}.xlsx`);
  }

  // ==================== 3. EXPORT DEBIT KCTC (VND) ====================
  async function exportKctcExcel(state) {
    const ExcelJS = ensureExcelJS();
    const Calc = window.KonoikeApp.Calc;
    const meta = state.meta;
    const rK = state.rates.kctc;
    const ex = Calc.num(meta.exRate) || 26080;
    const sum = Calc.calcKctcSummary(state);
    const wb = new ExcelJS.Workbook();

    const wsTotal = wb.addWorksheet('TOTAL');
    wsTotal.columns = [{ width: 12 }, { width: 32 }, { width: 20 }, { width: 18 }];
    wsTotal.getCell('A1').value = meta.kctcVendorName || 'CÔNG TY TNHH KCTC VINA';
    wsTotal.getCell('A1').font = { bold: true, size: 13, color: { argb: 'FF1F4E78' } };
    wsTotal.getCell('A3').value = 'DEBIT NOTE NO.:';
    wsTotal.getCell('B3').value = meta.kctcDebitNo;
    wsTotal.getCell('A4').value = 'DATE:';
    wsTotal.getCell('B4').value = Calc.isoToVN(meta.kctcDebitDate);
    wsTotal.getCell('A5').value = 'EX-RATE:';
    wsTotal.getCell('B5').value = ex;

    wsTotal.addRow([]);
    wsTotal.addRow(['No.', 'Subject', 'Amount (VND)', 'Amount (USD)']);
    wsTotal.addRow([1, 'INCOMING TO BWH', sum.incomingTotal, sum.usd.incoming]);
    wsTotal.addRow([2, 'OUTGOING FROM BWH', sum.outgoingTotal, sum.usd.outgoing]);
    wsTotal.addRow([3, 'STORAGE CHARGE', sum.storageTotal, sum.usd.storage]);
    wsTotal.addRow(['', 'Total', sum.preVat, sum.usd.preVat]);
    wsTotal.addRow(['', `VAT ${meta.vatRate}%`, sum.vat, sum.usd.vat]);
    wsTotal.addRow(['', 'Grand Total', sum.grandTotal, sum.usd.grandTotal]);
    styleRange(wsTotal, 7, 1, 7, 4, {
      font: { bold: true, color: { argb: 'FFFFFFFF' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF6B4C1E' } },
      border: THIN_BORDER
    });
    styleRange(wsTotal, 8, 1, 13, 4, { border: THIN_BORDER });
    styleRange(wsTotal, 8, 3, 13, 3, { numFmt: '#,##0' });
    styleRange(wsTotal, 8, 4, 13, 4, { numFmt: '#,##0.00' });

    const wsOut = wb.addWorksheet('Outgoing', { views: [{ state: 'frozen', xSplit: 3, ySplit: 2 }] });
    wsOut.getCell('A1').value = 'OUTGOING FROM BWH (KCTC - VND)';
    wsOut.getCell('A1').font = { bold: true };
    wsOut.getCell('O1').value = 'ex-rate';
    wsOut.getCell('P1').value = ex;

    const headers = [
      'S/NO.', 'DATE-OUT', 'D/O NO.', 'CDS', 'PALLET', 'SKU', 'GW', 'CBM',
      `CUSTOMS OUT (${rK.outCustoms}$)`, `LIQUIDATION (${rK.outLiquidation}$)`,
      `LIFT ON (${rK.outLiftOnPallet}$/PL, ${rK.outLiftOnRT}$/RT)`, `SORTING (${rK.outSortingSku}$/line)`,
      `PALLETIZE (${rK.outPalletize}$)`, `STEVEDORING (${rK.outStevedoring}$/T)`,
      `PE WRAPPING (${rK.outPeWrapRoll}$)`, `LABEL (${rK.outLabelRate}$)`,
      `PALLET KCTC (${rK.outPalletCharge}$)`, 'SERVICE', 'TOTAL (VND)', 'NOTE'
    ];
    wsOut.addRow(headers);
    styleRange(wsOut, 2, 1, 2, 20, {
      font: { bold: true, color: { argb: 'FFFFFFFF' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF6B4C1E' } },
      alignment: { horizontal: 'center', wrapText: true },
      border: THIN_BORDER
    });

    state.kctc.outgoing.forEach((row, idx) => {
      const c = Calc.calcKctcOutgoingRow(row, state.rates, ex);
      const pe = idx === 0 ? sum.peWrappingVnd : 0;
      wsOut.addRow([
        idx + 1, Calc.isoToVN(row.dateOut), row.invoice, row.cds, row.pallet || '', row.sku, row.gw, row.cbm,
        c.customsOut, c.liquidation || '', c.liftOn || '', c.sorting, c.palletize || '',
        c.stevedoring || '', pe || '', c.labelFee || '', c.palletCharge || '', c.serviceCharge || '',
        c.total + pe, row.mergedNote || ''
      ]);
    });

    const lastR = 2 + state.kctc.outgoing.length;
    wsOut.addRow([
      'TOTAL', '', '', sum.outSums.cds, sum.outSums.pallet, sum.outSums.sku, sum.outSums.gw, sum.outSums.cbm,
      sum.outSums.customsOut, sum.outSums.liquidation, sum.outSums.liftOn, sum.outSums.sorting,
      sum.outSums.palletize, sum.outSums.stevedoring, sum.peWrappingVnd, sum.outSums.labelFee,
      sum.outSums.palletCharge, sum.outSums.serviceCharge, sum.outgoingTotal, ''
    ]);
    styleRange(wsOut, 3, 9, lastR + 1, 19, { numFmt: '#,##0' });
    styleRange(wsOut, lastR + 1, 1, lastR + 1, 20, {
      font: { bold: true },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } },
      border: THIN_BORDER
    });

    const buf = await wb.xlsx.writeBuffer();
    downloadBuffer(buf, `KCTC_Debit_${meta.billingPeriod}.xlsx`);
  }

  // ==================== 4. EXPORT TARIFF / PRICE LIST EXCEL ====================
  async function exportTariffExcel(state) {
    const ExcelJS = ensureExcelJS();
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('BẢNG GIÁ');
    ws.columns = [
      { header: 'STT', width: 6 },
      { header: 'Nhóm', width: 14 },
      { header: 'Tên chi phí', width: 34 },
      { header: 'ĐVT', width: 18 },
      { header: 'KCTC (USD)', width: 14 },
      { header: 'KONOIKE (USD)', width: 16 },
      { header: 'Cách tính', width: 15 },
      { header: 'Ghi chú', width: 36 }
    ];

    const groupLabel = { outgoing: 'Outgoing (Xuất)', incoming: 'Incoming (Nhập)', storage: 'Storage (Lưu kho)' };
    (state.tariffItems || []).forEach((t, idx) => {
      ws.addRow([
        idx + 1,
        groupLabel[t.group] || t.group,
        t.name,
        t.unit,
        t.kctcPrice !== null && t.kctcPrice !== undefined ? t.kctcPrice : '',
        t.konoikePrice !== null && t.konoikePrice !== undefined ? t.konoikePrice : '',
        t.calcMode || 'core',
        t.note || ''
      ]);
    });

    styleRange(ws, 1, 1, 1, 8, {
      font: { bold: true, color: { argb: 'FFFFFFFF' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E78' } },
      alignment: { horizontal: 'center' },
      border: THIN_BORDER
    });
    const lastRow = 1 + (state.tariffItems || []).length;
    styleRange(ws, 2, 1, lastRow, 8, { border: THIN_BORDER });
    styleRange(ws, 2, 5, lastRow, 6, { numFmt: '#,##0.00' });

    const buf = await wb.xlsx.writeBuffer();
    downloadBuffer(buf, `KONOIKE_BangGia_${state.meta.contractNo.replace(/[^\w\-]+/g, '_')}.xlsx`);
  }

  // ==================== 5. EXPORT VI KHỔNG DEBIT NOTE (5 SHEETS - VND WITH LIVE FORMULAS) ====================
  async function exportViKhongDebitNote(state) {
    const ExcelJS = ensureExcelJS();
    const Calc = window.KonoikeApp.Calc;
    const meta = state.meta;
    const rN = state.rates.konoike;
    const ex = Calc.num(meta.exRate) || 26080;
    const wb = new ExcelJS.Workbook();
    wb.creator = meta.companyName || 'KONOIKE VINA';
    wb.created = new Date();

    const inList = state.nishi.incoming || [];
    const outList = state.nishi.outgoing || [];
    const inSlots = Math.max(2, inList.length);
    const outSlots = Math.max(1, outList.length);
    const inSubColIdx = 3 + inSlots;
    const inSubCol = colLetter(inSubColIdx);
    const outSubColIdx = 3 + outSlots;
    const outSubCol = colLetter(outSubColIdx);

    const vSum = Calc.calcVkClientSummary(state);
    const storageDaily = Calc.calcDailyStorage(
      meta,
      (state.nishi.storage && state.nishi.storage.openingBalance) || 0,
      inList,
      outList,
      (state.nishi.storage && state.nishi.storage.dailyOverrides) || {}
    );

    // -------------------- SHEET 1: Head --------------------
    const wsHead = wb.addWorksheet('Head', { views: [{ showGridLines: true }] });
    wsHead.columns = [
      { width: 16 }, { width: 34 }, { width: 16 }, { width: 14 }, { width: 22 }, { width: 16 }, { width: 22 }
    ];

    wsHead.getCell('A1').value = 'FOR ACCOUNT OF';
    wsHead.getCell('A1').font = { bold: true };
    wsHead.mergeCells('B1:G3');
    wsHead.getCell('B1').value = `${meta.companyName || 'KONOIKE VINA'} CO., LTD.\nLOGISTICS & WAREHOUSING SERVICES`;
    wsHead.getCell('B1').font = { size: 16, bold: true, color: { argb: 'FF1F4E78' } };
    wsHead.getCell('B1').alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };

    wsHead.getCell('A6').value = 'CUSTOMER :';
    wsHead.getCell('A6').font = { bold: true };
    wsHead.getCell('B6').value = meta.customerName;
    wsHead.getCell('B6').font = { bold: true, size: 11 };
    wsHead.getCell('B7').value = meta.customerAddress1;
    wsHead.getCell('B8').value = meta.customerAddress2;
    wsHead.getCell('A9').value = 'ATTN:';
    wsHead.getCell('A9').font = { bold: true };
    wsHead.getCell('B9').value = meta.customerTelFax;
    wsHead.getCell('A10').value = 'EMAIL:';
    wsHead.getCell('A10').font = { bold: true };
    wsHead.getCell('B10').value = meta.customerEmail;

    wsHead.mergeCells('E12:G12');
    wsHead.getCell('E12').value = meta.contractTitle || 'DEBIT OF VI KHỔNG';
    wsHead.getCell('E12').font = { bold: true, size: 12, color: { argb: 'FF059669' } };
    wsHead.getCell('E12').alignment = { horizontal: 'right' };

    wsHead.getCell('E13').value = 'DEBIT NOTE NO.:';
    wsHead.getCell('E13').font = { bold: true };
    wsHead.getCell('G13').value = meta.nishiDebitNo;
    wsHead.getCell('G13').font = { bold: true };
    wsHead.getCell('G13').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } };
    wsHead.getCell('G13').alignment = { horizontal: 'center' };

    wsHead.getCell('E14').value = 'DATE:';
    wsHead.getCell('E14').font = { bold: true };
    wsHead.getCell('G14').value = Calc.isoToExcelDateLabel(meta.nishiDebitDate);
    wsHead.getCell('G14').alignment = { horizontal: 'center' };

    wsHead.mergeCells('A16:A17');
    wsHead.mergeCells('B16:B17');
    wsHead.mergeCells('C16:F16');
    wsHead.mergeCells('C17:F17');
    wsHead.mergeCells('G16:G17');
    wsHead.getCell('A16').value = 'No.';
    wsHead.getCell('B16').value = 'Subject';
    wsHead.getCell('C16').value = 'Amount (VND)';
    wsHead.getCell('C17').value = 'Service charge';
    wsHead.getCell('G16').value = 'Remarks';
    styleRange(wsHead, 16, 1, 17, 7, {
      font: { bold: true, color: { argb: 'FFFFFFFF' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: THIN_BORDER
    });

    [
      [18, 1, 'INCOMING TO BWH', { formula: `Incoming!${inSubCol}25`, result: vSum.incomingTotal }],
      [19, 2, 'OUTGOING FROM BWH', { formula: `Outgoing!${outSubCol}31`, result: vSum.outgoingTotal }],
      [20, 3, 'STORAGE CHARGE', { formula: `Storage!G7`, result: vSum.storageTotal }]
    ].forEach(([r, no, subj, f]) => {
      wsHead.mergeCells(`C${r}:F${r}`);
      wsHead.getCell(r, 1).value = no;
      wsHead.getCell(r, 1).alignment = { horizontal: 'center' };
      wsHead.getCell(r, 2).value = subj;
      wsHead.getCell(r, 2).font = { bold: true };
      wsHead.getCell(r, 3).value = f;
      wsHead.getCell(r, 3).numFmt = '"VND "#,##0';
      wsHead.getCell(r, 3).alignment = { horizontal: 'right' };
      styleRange(wsHead, r, 1, r, 7, { border: THIN_BORDER });
    });

    wsHead.mergeCells('A21:B21'); wsHead.mergeCells('C21:F21');
    wsHead.getCell('A21').value = 'Total:';
    wsHead.getCell('C21').value = { formula: 'ROUND(SUM(C18:F20),0)', result: vSum.preVat };

    wsHead.mergeCells('A22:B22'); wsHead.mergeCells('C22:F22');
    wsHead.getCell('A22').value = `VAT ${meta.vatRate}%`;
    wsHead.getCell('C22').value = { formula: `ROUND(C21*${meta.vatRate}%,0)`, result: vSum.vat };

    wsHead.mergeCells('A23:B23'); wsHead.mergeCells('C23:F23');
    wsHead.getCell('A23').value = 'Grand Total';
    wsHead.getCell('C23').value = { formula: 'ROUND(SUM(C21:F22),0)', result: vSum.grandTotal };

    styleRange(wsHead, 21, 1, 23, 7, { font: { bold: true }, border: THIN_BORDER });
    styleRange(wsHead, 21, 3, 23, 6, { numFmt: '"VND "#,##0', alignment: { horizontal: 'right' } });
    styleRange(wsHead, 23, 1, 23, 7, {
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } },
      font: { bold: true, size: 12, color: { argb: 'FF065F46' } }
    });

    wsHead.getCell('A26').value = 'Bank Information:';
    wsHead.getCell('A26').font = { bold: true };
    wsHead.getCell('B26').value = 'SUMITOMO MITSUI BANKING CORPORATION - HO CHI MINH CITY BRANCH';
    wsHead.getCell('B27').value = 'A/C Name: KONOIKE VINA CO., LTD. • SWIFT: SMBCVNVX';
    wsHead.getCell('G29').value = meta.companyName || 'KONOIKE VINA';
    wsHead.getCell('G29').font = { bold: true };
    wsHead.getCell('G29').alignment = { horizontal: 'center' };

    // -------------------- SHEET 2: Incoming (VND) --------------------
    const wsIn = wb.addWorksheet('Incoming');
    wsIn.getColumn(1).width = 40;
    wsIn.getColumn(2).width = 16;
    for (let i = 0; i < inSlots; i++) wsIn.getColumn(3 + i).width = 18;
    wsIn.getColumn(inSubColIdx).width = 18;
    wsIn.getColumn(inSubColIdx + 1).width = 12;
    wsIn.getColumn(inSubColIdx + 2).width = 14;

    wsIn.mergeCells('A5:A10'); wsIn.getCell('A5').value = 'INCOMING TO BWH';
    wsIn.mergeCells('A11:A16'); wsIn.getCell('A11').value = 'TOTAL';
    wsIn.mergeCells(`${inSubCol}5:${inSubCol}10`); wsIn.getCell(`${inSubCol}5`).value = 'Subtotal';
    wsIn.getCell(5, inSubColIdx + 1).value = 'ex-rate';
    wsIn.getCell(5, inSubColIdx + 2).value = ex;
    const inExRef = `$${colLetter(inSubColIdx + 2)}$5`;

    [
      [5, 'S/NO.'], [6, 'DATE-IN'], [7, 'INVOICE NO.'], [8, 'B/L NO.'], [9, 'CDS NO.'], [10, 'CONTRACT NO.'],
      [11, 'Pallet'], [12, "20'"], [13, "40'"], [14, 'Ton'], [15, 'CBM'], [16, 'Truck No.']
    ].forEach(([r, lbl]) => { wsIn.getCell(r, 2).value = lbl; wsIn.getCell(r, 2).font = { bold: true }; });

    [
      [17, `Unloading Container (${rN.inUnload20}usd-20ft/${rN.inUnload40}usd-40ft)`],
      [18, `CUSTOMS IN (${rN.inCustoms}usd/CDS)`],
      [19, `HANDLING (${rN.inHandling}usd/shipment)`],
      [20, 'Infrastructure fee'],
      [21, 'Lift off fee (port)'],
      [22, 'Lift on + IMO transit'],
      [23, 'Local charge (Shipping line)'],
      [24, 'TRANSPORTATION CHARGE (VND)'],
      [25, 'TOTAL (VND)']
    ].forEach(([r, txt]) => { wsIn.getCell(r, 1).value = txt; wsIn.getCell(r, 2).value = '(VND)'; });

    const lastInCol = colLetter(2 + inSlots);
    for (let i = 0; i < inSlots; i++) {
      const cIdx = 3 + i;
      const cl = colLetter(cIdx);
      const item = inList[i];
      wsIn.getCell(5, cIdx).value = i + 1;
      if (item) {
        const cIn = Calc.calcVkClientIncomingRow(item, state.rates, ex);
        wsIn.getCell(6, cIdx).value = Calc.isoToVN(item.dateIn);
        wsIn.getCell(7, cIdx).value = item.invoice;
        wsIn.getCell(8, cIdx).value = item.blNo;
        wsIn.getCell(9, cIdx).value = item.cdsNo;
        wsIn.getCell(10, cIdx).value = item.contractNo || meta.contractNo;
        wsIn.getCell(11, cIdx).value = Calc.num(item.pallet);
        wsIn.getCell(12, cIdx).value = Calc.num(item.cont20);
        wsIn.getCell(13, cIdx).value = Calc.num(item.cont40);
        wsIn.getCell(14, cIdx).value = Calc.num(item.ton);
        wsIn.getCell(15, cIdx).value = Calc.num(item.cbm);
        wsIn.getCell(16, cIdx).value = item.truckNo || '';
        wsIn.getCell(17, cIdx).value = { formula: `(${rN.inUnload20}*${cl}12+${rN.inUnload40}*${cl}13)*${inExRef}`, result: cIn.unloading };
        wsIn.getCell(18, cIdx).value = item.hasCustomsIn ? { formula: `${rN.inCustoms}*${inExRef}`, result: cIn.customsIn } : 0;
        wsIn.getCell(19, cIdx).value = item.hasHandling ? { formula: `${rN.inHandling}*${inExRef}`, result: cIn.handling } : 0;
        wsIn.getCell(20, cIdx).value = cIn.infra;
        wsIn.getCell(21, cIdx).value = cIn.liftOff;
        wsIn.getCell(22, cIdx).value = cIn.liftOnImo;
        wsIn.getCell(23, cIdx).value = cIn.localCharge;
        wsIn.getCell(24, cIdx).value = cIn.transport;
        wsIn.getCell(25, cIdx).value = { formula: `ROUND(SUM(${cl}17:${cl}24),0)`, result: cIn.total };
      } else {
        wsIn.getCell(25, cIdx).value = { formula: `ROUND(SUM(${cl}17:${cl}24),0)`, result: 0 };
      }
    }
    for (let r = 11; r <= 25; r++) {
      if (r === 16) continue;
      wsIn.getCell(r, inSubColIdx).value = {
        formula: r === 25 ? `ROUND(SUM(${inSubCol}17:${inSubCol}24),0)` : `SUM(C${r}:${lastInCol}${r})`,
        result: r === 25 ? vSum.incomingTotal : undefined
      };
    }
    styleRange(wsIn, 5, 1, 25, inSubColIdx, { border: THIN_BORDER });
    styleRange(wsIn, 5, 1, 5, inSubColIdx, { font: { bold: true, color: { argb: 'FFFFFFFF' } }, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } }, alignment: { horizontal: 'center' } });
    styleRange(wsIn, 17, 3, 25, inSubColIdx, { numFmt: '#,##0' });
    styleRange(wsIn, 25, 1, 25, inSubColIdx, { font: { bold: true }, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } } });

    // -------------------- SHEET 3: Outgoing (VND) --------------------
    const wsOut = wb.addWorksheet('Outgoing', { views: [{ state: 'frozen', xSplit: 2, ySplit: 0 }] });
    wsOut.getColumn(1).width = 38;
    wsOut.getColumn(2).width = 24;
    for (let i = 0; i < outSlots; i++) wsOut.getColumn(3 + i).width = 16;
    wsOut.getColumn(outSubColIdx).width = 18;
    wsOut.getColumn(outSubColIdx + 1).width = 11;
    wsOut.getColumn(outSubColIdx + 2).width = 14;

    wsOut.mergeCells('A6:A9'); wsOut.getCell('A6').value = 'OUTGOING FROM BWH';
    wsOut.mergeCells('A10:A13'); wsOut.getCell('A10').value = 'OUTBOUND';
    wsOut.mergeCells('A14:A17'); wsOut.getCell('A14').value = 'TOTAL';
    wsOut.mergeCells(`${outSubCol}6:${outSubCol}9`); wsOut.getCell(`${outSubCol}6`).value = 'SUB TOTAL';
    wsOut.getCell(6, outSubColIdx + 1).value = 'ex-rate';
    wsOut.getCell(6, outSubColIdx + 2).value = ex;
    const outExRef = `$${colLetter(outSubColIdx + 2)}$6`;

    [
      [6, 'S/NO.'], [7, 'DATE-OUT'], [8, 'END USER'], [9, 'D/O NO.'],
      [10, 'PALLET'], [11, 'Total output pallets without unpacking'], [12, 'PALLET KCTC'], [13, 'CDS NO.'],
      [14, 'SKU OF OUTGOING'], [15, 'TON'], [16, 'CBM'], [17, 'Truck No.']
    ].forEach(([r, txt]) => { wsOut.getCell(r, 2).value = txt; wsOut.getCell(r, 2).font = { bold: true }; });

    [
      [18, `CUSTOMS OUT (${rN.outCustomsOut}usd/CDS)`],
      [19, `CUSTOMS IN (${rN.outCustomsIn}usd/CDS)`],
      [20, `Factory Inbound Customer Liquidation (${rN.outLiquidation}usd/CDS)`],
      [21, `DO CHARGE (${rN.outDoCharge}usd/shipment)`],
      [22, `Ownership transfer (${rN.outOwnership}usd/shipment)`],
      [23, `Packaging fee (${rN.outPackaging}usd/pallet)`],
      [24, `Sorting and Picking (${rN.outSorting}usd/line)`],
      [25, `Lift on (${rN.outLiftOnCbm}usd/CBM, min ${rN.outLiftOnMin}usd)`],
      [26, `Pallet charge (${rN.outPalletCharge}usd/pallet)`],
      [27, `Extension Contract (${rN.outExtension}usd/shipment)`],
      [28, 'Service Charge (VND)'],
      [29, 'TRANSPORTATION CHARGE (VND)'],
      [30, 'Remarks'],
      [31, 'TOTAL (VND)']
    ].forEach(([r, txt]) => { wsOut.getCell(r, 1).value = txt; wsOut.getCell(r, 2).value = r === 30 ? '' : '(VND)'; });

    const lastOutCol = colLetter(2 + outSlots);
    for (let i = 0; i < outList.length; i++) {
      const cIdx = 3 + i;
      const cl = colLetter(cIdx);
      const item = outList[i];
      const cOut = Calc.calcVkClientOutgoingRow(item, state.rates, ex);
      wsOut.getCell(6, cIdx).value = i + 1;
      wsOut.getCell(7, cIdx).value = Calc.isoToVN(item.dateOut);
      wsOut.getCell(8, cIdx).value = item.endUser || '';
      wsOut.getCell(9, cIdx).value = item.invoice;
      wsOut.getCell(10, cIdx).value = Calc.num(item.pallet);
      wsOut.getCell(11, cIdx).value = Calc.num(item.packPallet);
      wsOut.getCell(12, cIdx).value = Calc.num(item.palletKctc);
      wsOut.getCell(13, cIdx).value = Calc.num(item.cds);
      wsOut.getCell(14, cIdx).value = Calc.num(item.sku);
      wsOut.getCell(15, cIdx).value = Calc.num(item.ton);
      wsOut.getCell(16, cIdx).value = Calc.num(item.cbm);
      wsOut.getCell(17, cIdx).value = item.truckNo || '';

      wsOut.getCell(18, cIdx).value = item.hasCustomsOut ? { formula: `${rN.outCustomsOut}*${outExRef}`, result: cOut.customsOut } : 0;
      wsOut.getCell(19, cIdx).value = item.hasCustomsIn ? { formula: `${rN.outCustomsIn}*${outExRef}`, result: cOut.customsIn } : 0;
      wsOut.getCell(20, cIdx).value = item.hasLiquidation ? { formula: `${rN.outLiquidation}*${outExRef}`, result: cOut.liquidation } : 0;
      wsOut.getCell(21, cIdx).value = item.hasDoCharge ? { formula: `${rN.outDoCharge}*${outExRef}`, result: cOut.doCharge } : 0;
      wsOut.getCell(22, cIdx).value = item.hasOwnership ? { formula: `${rN.outOwnership}*${outExRef}`, result: cOut.ownership } : 0;
      wsOut.getCell(23, cIdx).value = { formula: `${cl}11*${rN.outPackaging}*${outExRef}`, result: cOut.packaging };
      wsOut.getCell(24, cIdx).value = { formula: `${cl}14*${rN.outSorting}*${outExRef}`, result: cOut.sorting };
      wsOut.getCell(25, cIdx).value = item.skipLiftOn ? 0 : { formula: `MAX(${rN.outLiftOnMin},${cl}16*${rN.outLiftOnCbm})*${outExRef}`, result: cOut.liftOn };
      wsOut.getCell(26, cIdx).value = { formula: `${cl}12*${rN.outPalletCharge}*${outExRef}`, result: cOut.palletCharge };
      wsOut.getCell(27, cIdx).value = item.hasExtension ? { formula: `${rN.outExtension}*${outExRef}`, result: cOut.extension } : 0;
      wsOut.getCell(28, cIdx).value = cOut.service;
      wsOut.getCell(29, cIdx).value = cOut.transport;
      wsOut.getCell(30, cIdx).value = item.remark || '';
      wsOut.getCell(31, cIdx).value = { formula: `ROUND(SUM(${cl}18:${cl}29),0)`, result: cOut.total };
    }

    [10, 11, 12, 13, 14, 15, 16].forEach(r => {
      wsOut.getCell(r, outSubColIdx).value = { formula: `SUM(C${r}:${lastOutCol}${r})` };
    });
    for (let r = 18; r <= 29; r++) {
      wsOut.getCell(r, outSubColIdx).value = { formula: `ROUND(SUM(C${r}:${lastOutCol}${r}),0)` };
    }
    wsOut.getCell(31, outSubColIdx).value = { formula: `ROUND(SUM(C31:${lastOutCol}31),0)`, result: vSum.outgoingTotal };

    styleRange(wsOut, 6, 1, 31, outSubColIdx, { border: THIN_BORDER });
    styleRange(wsOut, 6, 1, 6, outSubColIdx, { font: { bold: true, color: { argb: 'FFFFFFFF' } }, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } }, alignment: { horizontal: 'center' } });
    styleRange(wsOut, 18, 3, 29, outSubColIdx, { numFmt: '#,##0' });
    styleRange(wsOut, 31, 1, 31, outSubColIdx, { font: { bold: true }, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } }, numFmt: '#,##0' });

    // -------------------- SHEET 4: Storage (VND) --------------------
    const wsSt = wb.addWorksheet('Storage');
    wsSt.columns = [
      { width: 10 }, { width: 28 }, { width: 16 }, { width: 18 }, { width: 16 }, { width: 14 }, { width: 20 }, { width: 12 }, { width: 14 }
    ];
    wsSt.mergeCells('A4:B4'); wsSt.mergeCells('C4:D4');
    wsSt.getCell('A4').value = 'STORAGE CHARGE';
    wsSt.getCell('C4').value = 'Base (USD)';
    wsSt.getCell('E4').value = 'Remarks';
    wsSt.getCell('F4').value = 'Rate';
    wsSt.getCell('G4').value = 'Total (VND)';
    wsSt.getCell('H4').value = 'Ex-rate';
    wsSt.getCell('I4').value = ex;

    wsSt.getCell('A5').value = 1;
    wsSt.getCell('B5').value = 'Normal / DG WH Storage';
    wsSt.getCell('C5').value = { formula: `'Storage Charge in Detail'!E12`, result: vSum.storageBaseUsd };
    wsSt.getCell('D5').value = 'USD';
    wsSt.getCell('F5').value = `$${(state.nishi.storage && state.nishi.storage.palletDayRate) || 0.16}/PL/day`;
    wsSt.getCell('G5').value = { formula: 'ROUND(C5*I4,0)', result: vSum.storageVnd };

    wsSt.mergeCells('A6:B6'); wsSt.mergeCells('C6:D6');
    wsSt.getCell('A6').value = `WH MANAGEMENT FEE (${rN.storageMgmtPct || 15}%)`;
    wsSt.getCell('G6').value = { formula: `ROUND(G5*${rN.storageMgmtPct || 15}%,0)`, result: vSum.mgmtVnd };

    wsSt.mergeCells('A7:F7');
    wsSt.getCell('A7').value = 'Subtotal Storage (VND)';
    wsSt.getCell('G7').value = { formula: 'SUM(G5:G6)', result: vSum.storageTotal };

    styleRange(wsSt, 4, 1, 7, 7, { border: THIN_BORDER });
    styleRange(wsSt, 4, 1, 4, 7, { font: { bold: true }, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDEADA' } }, alignment: { horizontal: 'center' } });
    wsSt.getCell('C5').numFmt = '#,##0.00';
    styleRange(wsSt, 5, 7, 7, 7, { numFmt: '#,##0', font: { bold: true } });
    styleRange(wsSt, 7, 1, 7, 7, { fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } }, font: { bold: true } });

    // -------------------- SHEET 5: Storage Charge in Detail --------------------
    const wsStDet = wb.addWorksheet('Storage Charge in Detail', { views: [{ state: 'frozen', xSplit: 5, ySplit: 6 }] });
    wsStDet.getColumn(1).width = 8; wsStDet.getColumn(2).width = 28;
    wsStDet.getColumn(3).width = 12; wsStDet.getColumn(4).width = 14; wsStDet.getColumn(5).width = 14;
    wsStDet.mergeCells('B2:E2'); wsStDet.getCell('B2').value = 'Storage Charge in Detail (VI KHỔNG)'; wsStDet.getCell('B2').font = { bold: true, size: 13 };
    wsStDet.mergeCells('B3:E3'); wsStDet.getCell('B3').value = storageDaily.range.englishRange;

    wsStDet.mergeCells('C6:D6');
    wsStDet.getCell('A6').value = 'S/No.'; wsStDet.getCell('B6').value = 'Description';
    wsStDet.getCell('C6').value = 'Balance'; wsStDet.getCell('E6').value = "Total Q'ty";
    wsStDet.getCell('A7').value = 1; wsStDet.getCell('B7').value = 'In-coming';
    wsStDet.getCell('A8').value = 2; wsStDet.getCell('B8').value = 'Out-going';
    wsStDet.getCell('A9').value = 3; wsStDet.getCell('B9').value = `Balance Q'ty From ${storageDaily.range.fromVN}`;
    wsStDet.getCell('C9').value = storageDaily.openingBalance;
    wsStDet.getCell('A11').value = 4; wsStDet.getCell('B11').value = 'Storage charge';
    wsStDet.getCell('C11').value = Calc.num((state.nishi.storage && state.nishi.storage.palletDayRate) || 0.16);
    wsStDet.getCell('C11').numFmt = '"$"#,##0.00';
    wsStDet.getCell('D11').value = '/ pallet / day';
    wsStDet.mergeCells('B12:D12'); wsStDet.getCell('B12').value = 'Total (USD)';
    wsStDet.getCell('E12').value = vSum.storageBaseUsd;
    wsStDet.getCell('E12').numFmt = '#,##0.00'; wsStDet.getCell('E12').font = { bold: true };

    const lastDayColIdx = 5 + storageDaily.series.length;
    const lastDayCol = colLetter(lastDayColIdx);
    wsStDet.getCell('E7').value = { formula: `SUM(F7:${lastDayCol}7)`, result: storageDaily.totalIn };
    wsStDet.getCell('E8').value = { formula: `SUM(F8:${lastDayCol}8)`, result: storageDaily.totalOut };
    storageDaily.series.forEach((d, idx) => {
      const cIdx = 6 + idx;
      const cl = colLetter(cIdx);
      const prevCl = idx === 0 ? 'C' : colLetter(cIdx - 1);
      wsStDet.getColumn(cIdx).width = 6;
      wsStDet.getCell(6, cIdx).value = d.day;
      wsStDet.getCell(7, cIdx).value = d.inQty || null;
      wsStDet.getCell(8, cIdx).value = d.outQty || null;
      wsStDet.getCell(9, cIdx).value = { formula: `${prevCl}9+${cl}7-${cl}8`, result: d.balance };
    });
    styleRange(wsStDet, 6, 1, 12, lastDayColIdx, { border: THIN_BORDER });
    styleRange(wsStDet, 6, 1, 6, lastDayColIdx, { font: { bold: true, color: { argb: 'FFFFFFFF' } }, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } }, alignment: { horizontal: 'center' } });

    const buf = await wb.xlsx.writeBuffer();
    const safeNo = String(meta.nishiDebitNo || 'DN_VIKHONG').replace(/[^\w\-]+/g, '_');
    downloadBuffer(buf, `KONOIKE_DebitNote_VIKHONG_${safeNo}_${meta.billingPeriod}.xlsx`);
  }

  window.KonoikeApp.Export = {
    exportNishiDebitNote,
    exportViKhongDebitNote,
    exportFollowingExcel,
    exportKctcExcel,
    exportTariffExcel
  };
})();
