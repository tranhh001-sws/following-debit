(function () {
  window.KonoikeApp = window.KonoikeApp || {};

  function ensureXLSX() {
    if (typeof window.XLSX === 'undefined') {
      throw new Error('Thư viện đọc Excel (SheetJS) chưa tải được. Vui lòng kiểm tra kết nối mạng và tải lại trang.');
    }
    return window.XLSX;
  }

  function pad(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  // Robust date parser for Excel serial numbers, DD/MM/YYYY, M/D/YYYY, ISO, Date objects
  function parseExcelDate(val, preferDMY) {
    if (val === null || val === undefined || val === '') return '';
    if (val instanceof Date && !isNaN(val.getTime())) {
      return `${val.getFullYear()}-${pad(val.getMonth() + 1)}-${pad(val.getDate())}`;
    }
    if (typeof val === 'number' && val > 20000 && val < 80000) {
      // Excel serial date
      const utcDays = Math.floor(val - 25569);
      const d = new Date(utcDays * 86400 * 1000);
      return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
    }
    const s = String(val).trim();
    if (!s) return '';
    // ISO YYYY-MM-DD
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return `${m[1]}-${pad(parseInt(m[2], 10))}-${pad(parseInt(m[3], 10))}`;

    // D-MMM-YY (e.g., 25-Dec-26)
    m = s.match(/^(\d{1,2})[-/\s]([A-Za-z]{3})[-/\s](\d{2,4})$/);
    if (m) {
      const months = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
      const mon = months[m[2].toLowerCase()];
      if (mon) {
        const yr = m[3].length === 2 ? 2000 + parseInt(m[3], 10) : parseInt(m[3], 10);
        return `${yr}-${pad(mon)}-${pad(parseInt(m[1], 10))}`;
      }
    }

    // Slash date: DD/MM/YYYY or MM/DD/YYYY
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if (m) {
      const a = parseInt(m[1], 10);
      const b = parseInt(m[2], 10);
      const yr = m[3].length === 2 ? 2000 + parseInt(m[3], 10) : parseInt(m[3], 10);
      let day, mon;
      if (a > 12) { day = a; mon = b; }
      else if (b > 12) { mon = a; day = b; }
      else if (preferDMY) { day = a; mon = b; }
      else { mon = a; day = b; }
      return `${yr}-${pad(mon)}-${pad(day)}`;
    }
    return '';
  }

  function cellVal(sheet, r, c) {
    const XLSX = ensureXLSX();
    const addr = XLSX.utils.encode_cell({ r, c });
    const cell = sheet[addr];
    if (!cell) return '';
    return cell.v !== undefined ? cell.v : (cell.w || '');
  }

  function cellRaw(sheet, r, c) {
    const XLSX = ensureXLSX();
    const addr = XLSX.utils.encode_cell({ r, c });
    return sheet[addr] || null;
  }

  function findSheetByName(wb, candidates) {
    for (const cand of candidates) {
      const exact = wb.SheetNames.find(n => n.trim().toLowerCase() === cand.toLowerCase());
      if (exact) return wb.Sheets[exact];
    }
    for (const cand of candidates) {
      const partial = wb.SheetNames.find(n => n.trim().toLowerCase().includes(cand.toLowerCase()));
      if (partial) return wb.Sheets[partial];
    }
    return null;
  }

  function readWorkbook(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const XLSX = ensureXLSX();
          const data = new Uint8Array(e.target.result);
          const wb = XLSX.read(data, { type: 'array', cellFormula: true, cellDates: false });
          resolve(wb);
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = () => reject(new Error('Không thể đọc file từ máy tính.'));
      reader.readAsArrayBuffer(file);
    });
  }

  // ==================== 1. IMPORT FOLLOWING FILE ====================

  async function importFollowingFile(file) {
    const wb = await readWorkbook(file);
    const XLSX = ensureXLSX();
    const uid = window.KonoikeApp.Defaults.uid;
    const num = window.KonoikeApp.Calc.num;

    const incoming = [];
    const outgoing = [];
    const palletBalanceByPeriod = {};

    // Sheet NHẬP
    const shIn = findSheetByName(wb, ['NHẬP', 'NHAP', 'Incoming']);
    if (shIn) {
      const rows = XLSX.utils.sheet_to_json(shIn, { header: 1, raw: true, defval: '' });
      // Find header row
      let headerIdx = rows.findIndex(r => r.some(c => String(c).toLowerCase().includes('invoice')));
      if (headerIdx < 0) headerIdx = 0;

      for (let i = headerIdx + 1; i < rows.length; i++) {
        const r = rows[i];
        const dateIn = parseExcelDate(r[2], false);
        const invoice = String(r[3] || '').trim();
        if (!invoice && !dateIn) continue;
        incoming.push({
          id: uid('fi'),
          lotCode: String(r[1] || '').trim() || `L${pad(incoming.length + 1)}`,
          dateIn,
          invoice,
          blNo: String(r[4] || '').trim(),
          contractNo: String(r[5] || '').trim(),
          cdsNo: String(r[6] || '').trim(),
          cont20: num(r[7]),
          cont40: num(r[8]),
          palletIn: num(r[9]),
          kgs: num(r[10]),
          cbm: num(r[11]),
          remark: String(r[12] || '').trim(),
          status: String(r[15] || '').trim() || 'Đang lưu kho',
          note: String(r[18] || '').trim()
        });
      }
    }

    // Sheet XUẤT
    const shOut = findSheetByName(wb, ['XUẤT', 'XUAT', 'Outgoing']);
    if (shOut) {
      const rows = XLSX.utils.sheet_to_json(shOut, { header: 1, raw: true, defval: '' });
      let headerIdx = rows.findIndex(r => r.some(c => String(c).toLowerCase().includes('invoice') || String(c).toLowerCase().includes('d-o')));
      if (headerIdx < 0) headerIdx = 0;

      for (let i = headerIdx + 1; i < rows.length; i++) {
        const r = rows[i];
        const dateOut = parseExcelDate(r[1], true);
        const invoice = String(r[2] || '').trim();
        if (!invoice && !dateOut) continue;
        const noteExtra = [String(r[18] || '').trim(), String(r[19] || '').trim()].filter(Boolean).join(' | ');
        outgoing.push({
          id: uid('fo'),
          stt: num(r[0]) || (outgoing.length + 1),
          dateOut,
          invoice,
          relatedLot: String(r[3] || '').trim(),
          cdsOut: String(r[4] || '').trim(),
          palletFull: num(r[5]),
          palletKctc: num(r[6]),
          sku: num(r[7]),
          gw: num(r[8]),
          cbm: num(r[9]),
          packages: num(r[10]),
          unit: String(r[11] || '').trim(),
          truckNo: String(r[12] || '').trim(),
          deliveryPoint: String(r[13] || '').trim(),
          status: String(r[17] || '').trim() || 'Done',
          note: noteExtra
        });
      }
    }

    // Sheet BÁO CÁO (optional pallet balance history)
    const shRep = findSheetByName(wb, ['BÁO CÁO', 'BAO CAO']);
    if (shRep) {
      const rows = XLSX.utils.sheet_to_json(shRep, { header: 1, raw: true, defval: '' });
      for (let i = 11; i < Math.min(rows.length, 45); i++) {
        const r = rows[i];
        if (r && r[11] && r[12] !== '' && r[12] !== undefined) {
          const p = String(r[11]).trim();
          const m = p.match(/^(\d{2})\/(\d{4})$/);
          if (m) palletBalanceByPeriod[`${m[2]}-${m[1]}`] = num(r[12]);
        }
      }
    }

    return {
      incoming,
      outgoing,
      palletBalanceByPeriod,
      summary: `Đã nhập ${incoming.length} lô Nhập và ${outgoing.length} lô Xuất từ file Following.`
    };
  }

  // ==================== 2. IMPORT DEBIT KCTC FILE (VND) ====================

  async function importKctcFile(file, currentRates) {
    const wb = await readWorkbook(file);
    const XLSX = ensureXLSX();
    const uid = window.KonoikeApp.Defaults.uid;
    const num = window.KonoikeApp.Calc.num;
    const rK = currentRates.kctc;

    let exRate = 26080;
    let kctcDebitNo = '';
    let kctcDebitDate = '';
    const incoming = [];
    const outgoing = [];
    let peWrappingRolls = 0;
    const storage = {
      openingBalance: 0,
      electricUsd: 0,
      dailyOverrides: {},
      cool20Opening: 0,
      cool5Opening: 0
    };

    // 1) TOTAL
    const shTotal = findSheetByName(wb, ['TOTAL']);
    if (shTotal) {
      const rows = XLSX.utils.sheet_to_json(shTotal, { header: 1, raw: true, defval: '' });
      rows.forEach(r => {
        for (let c = 0; c < r.length; c++) {
          const t = String(r[c] || '').toUpperCase();
          if (t.includes('DEBIT NOTE NO')) {
            const val = r.slice(c + 1).find(x => String(x).trim() !== '');
            if (val) kctcDebitNo = String(val).trim();
          }
          if (t === 'DATE:' || t === 'DATE') {
            const val = r.slice(c + 1).find(x => String(x).trim() !== '');
            if (val) kctcDebitDate = parseExcelDate(val, true) || kctcDebitDate;
          }
        }
      });
    }

    // 2) Outgoing (vertical table with merged cells!)
    const shOut = findSheetByName(wb, ['Outgoing']);
    if (shOut && shOut['!ref']) {
      const range = XLSX.utils.decode_range(shOut['!ref']);
      const merges = shOut['!merges'] || [];

      // Find ex-rate
      for (let r = 0; r <= Math.min(10, range.e.r); r++) {
        for (let c = 0; c <= range.e.c; c++) {
          if (String(cellVal(shOut, r, c)).toLowerCase().includes('ex-rate')) {
            const v = num(cellVal(shOut, r, c + 1));
            if (v > 10000) exRate = v;
          }
        }
      }

      // Find header row (contains "D/O NO." or "DATE-OUT")
      let headerRow = 7; // 0-indexed row 8
      for (let r = 0; r <= Math.min(15, range.e.r); r++) {
        for (let c = 0; c <= Math.min(10, range.e.c); c++) {
          const s = String(cellVal(shOut, r, c)).toUpperCase();
          if (s.includes('D/O NO') || s.includes('DATE-OUT')) {
            headerRow = r;
            break;
          }
        }
      }

      // Map columns dynamically by header text
      const colMap = {
        stt: 0, dateOut: 1, invoice: 2, cds: 3, pallet: 4, sku: 5, gw: 6, cbm: 7,
        customsOut: 8, liquidation: 9, liftOn: 10, sorting: 11, palletize: 12,
        stevedoring: 13, peWrap: 14, label: 15, palletKctc: 16, service: 17
      };
      for (let c = 0; c <= Math.min(25, range.e.c); c++) {
        const h = String(cellVal(shOut, headerRow, c)).toLowerCase().replace(/\s+/g, ' ');
        if (h.includes('date')) colMap.dateOut = c;
        else if (h.includes('d/o') || h.includes('inv')) colMap.invoice = c;
        else if (h.includes('cds')) colMap.cds = c;
        else if (h === 'pallet' || h === 'pallet ') colMap.pallet = c;
        else if (h.includes('sku')) colMap.sku = c;
        else if (h === 'gw' || h.includes('gw')) colMap.gw = c;
        else if (h.includes('cbm')) colMap.cbm = c;
        else if (h.includes('liquidation')) colMap.liquidation = c;
        else if (h.includes('lift on')) colMap.liftOn = c;
        else if (h.includes('palletaize') || h.includes('packaging')) colMap.palletize = c;
        else if (h.includes('stevedoring')) colMap.stevedoring = c;
        else if (h.includes('pe wrap')) colMap.peWrap = c;
        else if (h.includes('label')) colMap.label = c;
        else if (h.includes('7usd') || (h.includes('pallet') && c > 10)) colMap.palletKctc = c;
        else if (h.includes('service')) colMap.service = c;
      }

      // Helper to check if (r, c) is inside a vertical merge
      function findMerge(r, c) {
        return merges.find(m => r >= m.s.r && r <= m.e.r && c >= m.s.c && c <= m.e.c) || null;
      }

      // Check PE Wrapping (often merged across the entire outgoing table)
      let peVndTotal = 0;
      const seenPeMerges = new Set();

      for (let r = headerRow + 1; r <= range.e.r; r++) {
        const inv = String(cellVal(shOut, r, colMap.invoice)).trim();
        const firstCol = String(cellVal(shOut, r, 0)).trim().toUpperCase();
        if (firstCol === 'TOTAL') break;
        if (!inv) continue;

        const dateOut = parseExcelDate(cellVal(shOut, r, colMap.dateOut), false);
        const cds = num(cellVal(shOut, r, colMap.cds)) || 1;
        const sku = num(cellVal(shOut, r, colMap.sku));
        const gw = num(cellVal(shOut, r, colMap.gw));
        const cbm = num(cellVal(shOut, r, colMap.cbm));

        // Pallet with merged-cell handling
        const plMerge = findMerge(r, colMap.pallet);
        let pallet = 0;
        let mergedNote = '';
        let skipLiftOn = false;

        if (plMerge) {
          if (r === plMerge.s.r) {
            pallet = num(cellVal(shOut, plMerge.s.r, plMerge.s.c));
            const siblings = [];
            for (let sr = plMerge.s.r + 1; sr <= plMerge.e.r; sr++) {
              const sibInv = String(cellVal(shOut, sr, colMap.invoice)).trim();
              if (sibInv) siblings.push(sibInv);
            }
            if (siblings.length) mergedNote = `Gộp ${pallet} PL với ${siblings.join(', ')}`;
          } else {
            pallet = 0;
            const headInv = String(cellVal(shOut, plMerge.s.r, colMap.invoice)).trim();
            mergedNote = `↳ Chung PL với ${headInv}`;
            // Check if KCTC left Lift On blank for this merged child row
            const liftCell = cellRaw(shOut, r, colMap.liftOn);
            if (!liftCell || num(liftCell.v) === 0) skipLiftOn = true;
          }
        } else {
          pallet = num(cellVal(shOut, r, colMap.pallet));
        }

        // Liquidation
        const liqVnd = num(cellVal(shOut, r, colMap.liquidation));
        const liquidationCds = liqVnd > 0 && rK.outLiquidation > 0
          ? Math.round(liqVnd / (rK.outLiquidation * exRate))
          : 0;

        // Palletize
        const pltzVnd = num(cellVal(shOut, r, colMap.palletize));
        const palletizeQty = pltzVnd > 0 && rK.outPalletize > 0
          ? Math.round(pltzVnd / (rK.outPalletize * exRate))
          : 0;

        // Stevedoring
        const stevVnd = num(cellVal(shOut, r, colMap.stevedoring));
        const hasStevedoring = stevVnd > 0;

        // Label fee (handle merged cells!)
        const lblMerge = findMerge(r, colMap.label);
        let labelQty = 0;
        if (!lblMerge || r === lblMerge.s.r) {
          const lblVnd = num(cellVal(shOut, r, colMap.label));
          if (lblVnd > 0 && rK.outLabelRate > 0) {
            labelQty = Math.round(lblVnd / (rK.outLabelRate * exRate));
          }
        }

        // Pallet KCTC (handle merged cells!)
        const pkMerge = findMerge(r, colMap.palletKctc);
        let palletKctc = 0;
        if (!pkMerge || r === pkMerge.s.r) {
          const pkVnd = num(cellVal(shOut, r, colMap.palletKctc));
          if (pkVnd > 0 && rK.outPalletCharge > 0) {
            palletKctc = Math.round(pkVnd / (rK.outPalletCharge * exRate));
          }
        }

        // Service charge
        const srvVnd = num(cellVal(shOut, r, colMap.service));
        const serviceChargeUsd = srvVnd > 0 ? Math.round((srvVnd / exRate) * 100) / 100 : 0;

        // PE Wrapping
        const peMerge = findMerge(r, colMap.peWrap);
        const peKey = peMerge ? `${peMerge.s.r}:${peMerge.e.r}` : `row:${r}`;
        if (!seenPeMerges.has(peKey)) {
          seenPeMerges.add(peKey);
          const peCellVnd = num(cellVal(shOut, peMerge ? peMerge.s.r : r, colMap.peWrap));
          if (peCellVnd > 0) peVndTotal += peCellVnd;
        }

        outgoing.push({
          id: uid('ko'),
          stt: outgoing.length + 1,
          dateOut,
          invoice: inv,
          cds,
          pallet,
          sku,
          gw,
          cbm,
          hasStevedoring,
          labelQty,
          palletKctc,
          liquidationCds,
          palletizeQty,
          serviceChargeUsd,
          skipLiftOn,
          mergedNote
        });
      }

      if (peVndTotal > 0 && rK.outPeWrapRoll > 0) {
        peWrappingRolls = Math.round((peVndTotal / (rK.outPeWrapRoll * exRate)) * 100) / 100;
      }
    }

    // 3) Incoming (horizontal columns)
    const shIn = findSheetByName(wb, ['Incoming']);
    if (shIn && shIn['!ref']) {
      const range = XLSX.utils.decode_range(shIn['!ref']);
      // Find row with "DATE-IN"
      let dateInRow = -1;
      for (let r = 0; r <= Math.min(15, range.e.r); r++) {
        if (String(cellVal(shIn, r, 1)).toUpperCase().includes('DATE-IN')) {
          dateInRow = r;
          break;
        }
      }
      if (dateInRow >= 0) {
        for (let c = 2; c <= range.e.c; c++) {
          const head = String(cellVal(shIn, dateInRow - 1, c)).toLowerCase();
          if (head.includes('subtotal') || head.includes('ex-rate')) break;
          const dateIn = parseExcelDate(cellVal(shIn, dateInRow, c), false);
          const invoice = String(cellVal(shIn, dateInRow + 1, c)).trim();
          const pallet = num(cellVal(shIn, dateInRow + 5, c));
          const kgs = num(cellVal(shIn, dateInRow + 8, c));
          if (!dateIn && !invoice && pallet === 0 && kgs === 0) continue;
          incoming.push({
            id: uid('ki'),
            dateIn,
            invoice,
            blNo: String(cellVal(shIn, dateInRow + 2, c)).trim(),
            contractNo: String(cellVal(shIn, dateInRow + 3, c)).trim(),
            cds45: num(cellVal(shIn, dateInRow + 10, c)) > 0 ? Math.round(num(cellVal(shIn, dateInRow + 10, c)) / (rK.inCustoms45 * exRate)) : num(cellVal(shIn, dateInRow + 4, c)),
            cds20: num(cellVal(shIn, dateInRow + 11, c)) > 0 ? Math.round(num(cellVal(shIn, dateInRow + 11, c)) / (rK.inCustoms20 * exRate)) : 0,
            pallet,
            cont20: num(cellVal(shIn, dateInRow + 6, c)),
            cont40: num(cellVal(shIn, dateInRow + 7, c)),
            kgs,
            cbm: num(cellVal(shIn, dateInRow + 9, c)),
            hasHandling: num(cellVal(shIn, dateInRow + 12, c)) > 0,
            peRolls: num(cellVal(shIn, dateInRow + 15, c)) > 0 ? Math.round(num(cellVal(shIn, dateInRow + 15, c)) / (rK.inPeWrapRoll * exRate)) : 0,
            hasStevedoring: num(cellVal(shIn, dateInRow + 16, c)) > 0,
            serviceChargeVnd: num(cellVal(shIn, dateInRow + 17, c)),
            transportVnd: num(cellVal(shIn, dateInRow + 18, c)),
            extraTruckingVnd: num(cellVal(shIn, dateInRow + 19, c)),
            localChargeVnd: num(cellVal(shIn, dateInRow + 20, c)),
            demVnd: num(cellVal(shIn, dateInRow + 21, c)),
            liftOnTermVnd: num(cellVal(shIn, dateInRow + 22, c)),
            liftOffTermVnd: num(cellVal(shIn, dateInRow + 23, c))
          });
        }
      }
    }

    // 4) Storage charge & Detail
    const shStDet = findSheetByName(wb, ['Storage Charge in Detail']);
    if (shStDet) {
      const bal = num(cellVal(shStDet, 8, 2)); // C9
      if (bal > 0) storage.openingBalance = bal;
    }
    const shSt = findSheetByName(wb, ['Storage charge']);
    if (shSt) {
      const elec = num(cellVal(shSt, 5, 2)); // C6
      if (elec > 0) storage.electricUsd = elec;
    }

    return {
      exRate,
      kctcDebitNo,
      kctcDebitDate,
      incoming,
      outgoing,
      peWrappingRolls,
      storage,
      summary: `Đã nhập Debit KCTC: ${incoming.length} lô Nhập, ${outgoing.length} lô Xuất, ${peWrappingRolls} cuộn PE, tỷ giá ${exRate.toLocaleString('en-US')}.`
    };
  }

  // ==================== 3. IMPORT DEBIT NISHI FILE (USD) ====================

  async function importNishiFile(file, currentRates) {
    const wb = await readWorkbook(file);
    const XLSX = ensureXLSX();
    const uid = window.KonoikeApp.Defaults.uid;
    const num = window.KonoikeApp.Calc.num;
    const rN = currentRates.konoike;

    let nishiDebitNo = '';
    let nishiDebitDate = '';
    let exRate = null;
    const incoming = [];
    const outgoing = [];
    const storage = {
      openingBalance: 0,
      dailyOverrides: {},
      cool20Opening: 0,
      cool5Opening: 0
    };

    // TOTAL
    const shTotal = findSheetByName(wb, ['TOTAL']);
    if (shTotal) {
      const rows = XLSX.utils.sheet_to_json(shTotal, { header: 1, raw: true, defval: '' });
      rows.forEach(r => {
        for (let c = 0; c < r.length; c++) {
          const t = String(r[c] || '').toUpperCase();
          if (t.includes('DEBIT NOTE NO')) {
            const val = r.slice(c + 1).find(x => String(x).trim() !== '');
            if (val) nishiDebitNo = String(val).trim();
          }
          if (t === 'DATE:' || t === 'DATE') {
            const val = r.slice(c + 1).find(x => String(x).trim() !== '');
            if (val) nishiDebitDate = parseExcelDate(val, true) || nishiDebitDate;
          }
        }
      });
    }

    // Outgoing (HORIZONTAL COLUMNS in Konoike template!)
    const shOut = findSheetByName(wb, ['Outgoing']);
    if (shOut && shOut['!ref']) {
      const range = XLSX.utils.decode_range(shOut['!ref']);

      // Find key rows by column A/B label
      const rowMap = {};
      for (let r = 0; r <= Math.min(35, range.e.r); r++) {
        const a = String(cellVal(shOut, r, 0)).toLowerCase();
        const b = String(cellVal(shOut, r, 1)).toLowerCase();
        if (b.includes('s/no')) rowMap.sno = r;
        else if (b.includes('date-out')) rowMap.dateOut = r;
        else if (b.includes('d/o no')) rowMap.invoice = r;
        else if (b.includes('cds no')) rowMap.cds = r;
        else if (b.includes('remarks')) rowMap.remark = r;
        else if (b.trim() === 'pallet') rowMap.pallet = r;
        else if (b.trim() === 'drum') rowMap.drum = r;
        else if (b.includes('without unpacking')) rowMap.palletUnpack = r;
        else if (b.includes('sku')) rowMap.sku = r;
        else if (b.trim() === 'gw' && rowMap.gw === undefined) rowMap.gw = r;
        else if (b.trim() === 'cbm') rowMap.cbm = r;
        else if (a.includes('liquitation') || a.includes('liquidation')) rowMap.liquidation = r;
        else if (a.includes('stevedoring')) rowMap.stevedoring = r;
        else if (a.includes('service charge')) rowMap.service = r;
        else if (a.includes('label fee')) rowMap.label = r;
        else if (a.includes('pallet charge')) rowMap.palletCharge = r;
        else if (a.includes('palletaize')) rowMap.palletize = r;
      }

      if (rowMap.sno !== undefined) {
        for (let c = 2; c <= range.e.c; c++) {
          const snoVal = String(cellVal(shOut, rowMap.sno, c)).trim().toUpperCase();
          if (snoVal.includes('SUB TOTAL') || snoVal.includes('SUBTOTAL')) {
            // Check ex-rate right after SUB TOTAL
            const maybeEx = num(cellVal(shOut, rowMap.sno, c + 2));
            if (maybeEx > 10000) exRate = maybeEx;
            break;
          }
          const inv = String(cellVal(shOut, rowMap.invoice, c)).trim();
          if (!inv) continue;

          const dateOut = parseExcelDate(cellVal(shOut, rowMap.dateOut, c), true);
          const cds = num(cellVal(shOut, rowMap.cds, c)) || 1;
          const pallet = num(cellVal(shOut, rowMap.pallet, c));
          const sku = num(cellVal(shOut, rowMap.sku, c));
          const gw = num(cellVal(shOut, rowMap.gw, c));
          const cbm = num(cellVal(shOut, rowMap.cbm, c));

          const liqUsd = rowMap.liquidation !== undefined ? num(cellVal(shOut, rowMap.liquidation, c)) : 0;
          const stevUsd = rowMap.stevedoring !== undefined ? num(cellVal(shOut, rowMap.stevedoring, c)) : 0;
          const srvUsd = rowMap.service !== undefined ? num(cellVal(shOut, rowMap.service, c)) : 0;
          const lblUsd = rowMap.label !== undefined ? num(cellVal(shOut, rowMap.label, c)) : 0;
          const pkUsd = rowMap.palletCharge !== undefined ? num(cellVal(shOut, rowMap.palletCharge, c)) : 0;
          const pltzUsd = rowMap.palletize !== undefined ? num(cellVal(shOut, rowMap.palletize, c)) : 0;

          // Try to extract exact label qty from formula like IF(30*0.3<=10,10,30*0.3)
          let labelQty = 0;
          if (rowMap.label !== undefined) {
            const rawCell = cellRaw(shOut, rowMap.label, c);
            if (rawCell && rawCell.f) {
              const fm = String(rawCell.f).match(/(\d+(?:\.\d+)?)\s*\*\s*0\.3/);
              if (fm) labelQty = Math.round(parseFloat(fm[1]));
            }
            if (labelQty === 0 && lblUsd > 0) {
              labelQty = Math.max(1, Math.round(lblUsd / (rN.outLabelRate || 0.3)));
            }
          }

          outgoing.push({
            id: uid('no'),
            stt: outgoing.length + 1,
            dateOut,
            invoice: inv,
            cds,
            remark: rowMap.remark !== undefined ? String(cellVal(shOut, rowMap.remark, c)).trim() : '',
            pallet,
            drum: rowMap.drum !== undefined ? num(cellVal(shOut, rowMap.drum, c)) : 0,
            palletUnpack: rowMap.palletUnpack !== undefined ? num(cellVal(shOut, rowMap.palletUnpack, c)) : 0,
            sku,
            gw,
            cbm,
            liquidationCds: liqUsd > 0 ? Math.round(liqUsd / (rN.outLiquidation || 25)) : 0,
            hasStevedoring: stevUsd > 0,
            serviceChargeUsd: srvUsd,
            labelQty,
            palletKctc: pkUsd > 0 ? Math.round(pkUsd / (rN.outPalletCharge || 20)) : 0,
            palletizeQty: pltzUsd > 0 ? Math.round(pltzUsd / (rN.outPalletize || 15)) : pallet
          });
        }
      }
    }

    // Incoming (horizontal)
    const shIn = findSheetByName(wb, ['Incoming']);
    if (shIn && shIn['!ref']) {
      const range = XLSX.utils.decode_range(shIn['!ref']);
      let dateInRow = -1;
      for (let r = 0; r <= Math.min(12, range.e.r); r++) {
        if (String(cellVal(shIn, r, 1)).toUpperCase().includes('DATE-IN')) {
          dateInRow = r;
          break;
        }
      }
      if (dateInRow >= 0) {
        for (let c = 2; c <= range.e.c; c++) {
          const head = String(cellVal(shIn, dateInRow - 1, c)).toLowerCase();
          if (head.includes('subtotal')) break;
          const dateIn = parseExcelDate(cellVal(shIn, dateInRow, c), true);
          const invoice = String(cellVal(shIn, dateInRow + 1, c)).trim();
          const pallet = num(cellVal(shIn, dateInRow + 5, c));
          const kgs = num(cellVal(shIn, dateInRow + 8, c));
          if (!dateIn && !invoice && pallet === 0 && kgs === 0) continue;
          incoming.push({
            id: uid('ni'),
            dateIn,
            invoice,
            blNo: String(cellVal(shIn, dateInRow + 2, c)).trim(),
            contractNo: String(cellVal(shIn, dateInRow + 3, c)).trim(),
            cds: num(cellVal(shIn, dateInRow + 4, c)) || 1,
            pallet,
            cont20: num(cellVal(shIn, dateInRow + 6, c)),
            cont40: num(cellVal(shIn, dateInRow + 7, c)),
            kgs,
            cbm: num(cellVal(shIn, dateInRow + 9, c)),
            palletizeQty: num(cellVal(shIn, dateInRow + 13, c)) > 0 ? Math.round(num(cellVal(shIn, dateInRow + 13, c)) / (rN.inPalletize || 15)) : 0,
            hasChecking: num(cellVal(shIn, dateInRow + 14, c)) > 0,
            hasStevedoring: num(cellVal(shIn, dateInRow + 15, c)) > 0,
            hasLiftOff: num(cellVal(shIn, dateInRow + 16, c)) > 0,
            hasHandling: num(cellVal(shIn, dateInRow + 17, c)) > 0,
            serviceChargeUsd: num(cellVal(shIn, dateInRow + 18, c)),
            hasTransport: num(cellVal(shIn, dateInRow + 19, c)) > 0,
            transportOverrideUsd: num(cellVal(shIn, dateInRow + 19, c)),
            localChargeUsd: num(cellVal(shIn, dateInRow + 20, c)),
            demUsd: num(cellVal(shIn, dateInRow + 21, c)),
            liftOnTermUsd: num(cellVal(shIn, dateInRow + 22, c)),
            liftOffTermUsd: num(cellVal(shIn, dateInRow + 23, c))
          });
        }
      }
    }

    // Storage Detail
    const shStDet = findSheetByName(wb, ['Storage Charge in Detail']);
    if (shStDet) {
      const bal = num(cellVal(shStDet, 8, 2)); // C9
      if (bal > 0) storage.openingBalance = bal;
    }

    return {
      nishiDebitNo,
      nishiDebitDate,
      exRate,
      incoming,
      outgoing,
      storage,
      summary: `Đã nhập Debit Note Nishi: ${incoming.length} lô Nhập, ${outgoing.length} lô Xuất.`
    };
  }

  // ==================== 4. IMPORT TARIFF / PRICE LIST EXCEL (AUTO-DETECT & AUTO-SORT!) ====================

  function classifyTariffRow(nameRaw, groupHintRaw) {
    const n = String(nameRaw || '').toLowerCase().trim();
    const g = String(groupHintRaw || '').toLowerCase().trim();

    // Try matching known core tariff keys first
    const rules = [
      { test: () => n.includes('customs out') || n.includes('custom out'), key: 't_out_customs', group: 'outgoing' },
      { test: () => n.includes('liquidation') || n.includes('liquitation') || n.includes('thanh lý'), key: 't_out_liq', group: 'outgoing' },
      { test: () => (n.includes('stevedoring') || n.includes('bốc xếp')) && (g.includes('in') || n.includes('nhập')), key: 't_in_stev', group: 'incoming' },
      { test: () => n.includes('stevedoring') || n.includes('bốc xếp'), key: 't_out_stev', group: 'outgoing' },
      { test: () => n.includes('label') && n.includes('min'), key: 't_out_label_min', group: 'outgoing' },
      { test: () => n.includes('label') || n.includes('dán tem') || n.includes('tem'), key: 't_out_label', group: 'outgoing' },
      { test: () => n.includes('lift on') && n.includes('min'), key: 't_out_lifton_min', group: 'outgoing' },
      { test: () => n.includes('lift on') && (n.includes('pallet') || n.includes('pl')), key: 't_out_lifton_pl', group: 'outgoing' },
      { test: () => n.includes('lift on'), key: 't_out_lifton_rt', group: 'outgoing' },
      { test: () => n.includes('sorting') || n.includes('picking') || n.includes('soạn hàng'), key: 't_out_sorting', group: 'outgoing' },
      { test: () => n.includes('pallet charge') || n.includes('pallet kctc') || n.includes('pallet (kc)'), key: 't_out_pallet', group: 'outgoing' },
      { test: () => (n.includes('palletaize') || n.includes('palletize')) && (g.includes('in') || n.includes('nhập') || n.includes('packaging')), key: 't_in_palletize', group: 'incoming' },
      { test: () => n.includes('palletaize') || n.includes('palletize') || n.includes('đóng pallet'), key: 't_out_palletize', group: 'outgoing' },
      { test: () => n.includes('pe wrap') || n.includes('quấn pe') || n.includes('màng co'), key: 't_out_pe', group: 'outgoing' },
      { test: () => n.includes('customs in') || n.includes('custom in'), key: 't_in_customs', group: 'incoming' },
      { test: () => n.includes('document') || n.includes('chứng từ'), key: 't_in_doc', group: 'incoming' },
      { test: () => n.includes('unstuff') && n.includes('20'), key: 't_in_unstuff20', group: 'incoming' },
      { test: () => n.includes('unstuff') && n.includes('40'), key: 't_in_unstuff40', group: 'incoming' },
      { test: () => n.includes('checking') || n.includes('kiểm đếm'), key: 't_in_checking', group: 'incoming' },
      { test: () => n.includes('lift off') && (n.includes('pallet') || n.includes('pl')), key: 't_in_liftoff_pl', group: 'incoming' },
      { test: () => n.includes('lift off'), key: 't_in_liftoff_rt', group: 'incoming' },
      { test: () => n.includes('handling'), key: 't_in_handling', group: 'incoming' },
      { test: () => (n.includes('transport') || n.includes('truck')) && n.includes('20'), key: 't_in_truck20', group: 'incoming' },
      { test: () => (n.includes('transport') || n.includes('truck')) && n.includes('40'), key: 't_in_truck40', group: 'incoming' },
      { test: () => n.includes('diện tích') || n.includes('area') || n.includes('m2 cố định'), key: 't_st_area', group: 'storage' },
      { test: () => n.includes('management') || n.includes('quản lý kho'), key: 't_st_mgmt', group: 'storage' },
      { test: () => n.includes('storage') && n.includes('min'), key: 't_st_min', group: 'storage' },
      { test: () => n.includes('storage') || n.includes('lưu kho') || n.includes('thuê kho') || n.includes('normal / dg'), key: 't_st_rate', group: 'storage' }
    ];

    for (const rule of rules) {
      if (rule.test()) return { coreId: rule.key, group: rule.group };
    }

    // Fallback group classification
    let group = 'outgoing';
    if (g.includes('storage') || g.includes('lưu kho') || n.includes('kho') || n.includes('điện') || n.includes('cool')) group = 'storage';
    else if (g.includes('incoming') || g.includes('nhập') || n.includes('cont') || n.includes('nhập') || n.includes('dem')) group = 'incoming';
    return { coreId: null, group };
  }

  async function importTariffFile(file, existingItems) {
    const wb = await readWorkbook(file);
    const XLSX = ensureXLSX();
    const uid = window.KonoikeApp.Defaults.uid;
    const num = window.KonoikeApp.Calc.num;

    // Pick best sheet (prefer Bảng giá / Tariff / Price / DN / first sheet)
    const sh = findSheetByName(wb, ['BẢNG GIÁ', 'BANG GIA', 'Tariff', 'Price', 'Gia', 'DN']) || wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sh, { header: 1, raw: true, defval: '' });

    // Detect header row & columns (works for standard tariff file OR the right-side table in sheet DN!)
    let headerRowIdx = -1;
    let colGroup = -1, colName = -1, colUnit = -1, colKctc = -1, colKn = -1, colNote = -1, colMode = -1;

    for (let r = 0; r < Math.min(20, rows.length); r++) {
      const row = rows[r];
      let foundKctc = -1, foundKn = -1, foundName = -1, foundUnit = -1, foundGroup = -1, foundNote = -1, foundMode = -1;
      for (let c = 0; c < row.length; c++) {
        const s = String(row[c] || '').toLowerCase().trim();
        if (!s) continue;
        if (s.includes('kctc') || s.includes('kcctc') || s.includes('giá mua')) foundKctc = c;
        else if (s.includes('konoike') || s.includes('nishi') || s.includes('giá bán')) foundKn = c;
        else if (s.includes('tên chi phí') || s.includes('hạng mục') || s.includes('chi phí') || s.includes('subject') || s.includes('description') || s.includes('item')) foundName = c;
        else if (s === 'đvt' || s === 'dvt' || s.includes('unit') || s === 'usd') foundUnit = c;
        else if (s.includes('nhóm') || s.includes('group') || s.includes('loại')) foundGroup = c;
        else if (s.includes('ghi chú') || s.includes('quy tắc') || s.includes('note') || s.includes('remark')) foundNote = c;
        else if (s.includes('cách tính') || s.includes('mode')) foundMode = c;
      }
      if (foundKctc >= 0 || foundKn >= 0 || foundName >= 0) {
        headerRowIdx = r;
        colKctc = foundKctc;
        colKn = foundKn;
        colName = foundName >= 0 ? foundName : (foundKctc > 0 ? foundKctc - 1 : 0);
        colUnit = foundUnit >= 0 ? foundUnit : (foundKn >= 0 ? foundKn + 1 : -1);
        colGroup = foundGroup;
        colNote = foundNote;
        colMode = foundMode;
        break;
      }
    }

    if (headerRowIdx < 0) {
      throw new Error('Không tìm thấy dòng tiêu đề bảng giá (cần có cột Tên chi phí / KCTC / KONOIKE).');
    }

    // Clone existing core items as base, update matched ones, add new ones
    const baseMap = new Map();
    const baseList = JSON.parse(JSON.stringify(existingItems || window.KonoikeApp.Defaults.DEFAULT_TARIFF_ITEMS));
    baseList.forEach(item => baseMap.set(item.id, item));

    const parsedPreview = [];
    let updatedCount = 0;
    let addedCount = 0;

    for (let r = headerRowIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      const name = String(row[colName] || '').trim();
      if (!name) continue;
      const groupHint = colGroup >= 0 ? String(row[colGroup] || '').trim() : '';
      const unit = colUnit >= 0 ? String(row[colUnit] || '').trim() : '';
      const note = colNote >= 0 ? String(row[colNote] || '').trim() : '';
      const modeRaw = colMode >= 0 ? String(row[colMode] || '').trim() : '';

      const rawKctc = colKctc >= 0 ? row[colKctc] : '';
      const rawKn = colKn >= 0 ? row[colKn] : '';
      const hasKctc = rawKctc !== '' && rawKctc !== null && rawKctc !== undefined && !isNaN(parseFloat(String(rawKctc).replace(/,/g, '')));
      const hasKn = rawKn !== '' && rawKn !== null && rawKn !== undefined && !isNaN(parseFloat(String(rawKn).replace(/,/g, '')));
      if (!hasKctc && !hasKn && !unit) continue;

      const kctcVal = hasKctc ? num(rawKctc) : null;
      const knVal = hasKn ? num(rawKn) : null;

      const cls = classifyTariffRow(name, groupHint);

      if (cls.coreId && baseMap.has(cls.coreId)) {
        const target = baseMap.get(cls.coreId);
        target.name = name; // allow renaming from imported file!
        if (unit) target.unit = unit;
        if (kctcVal !== null && target.kctcKey) target.kctcPrice = kctcVal;
        if (knVal !== null && target.knKey) target.konoikePrice = knVal;
        if (note) target.note = note;
        // Also detect "min 10$" in note for label fee
        const minMatch = note.toLowerCase().match(/min\s*=?\s*(\d+(?:\.\d+)?)/);
        if (cls.coreId === 't_out_label' && minMatch && baseMap.has('t_out_label_min')) {
          baseMap.get('t_out_label_min').konoikePrice = parseFloat(minMatch[1]);
        }
        updatedCount++;
        parsedPreview.push({ action: 'Cập nhật', group: target.group, name: target.name, unit: target.unit, kctcPrice: target.kctcPrice, konoikePrice: target.konoikePrice });
      } else {
        // Brand new custom tariff item
        let calcMode = 'manual';
        const uLow = unit.toLowerCase();
        if (modeRaw) calcMode = modeRaw;
        else if (uLow.includes('cds')) calcMode = 'per_cds';
        else if (uLow.includes('sku') || uLow.includes('line')) calcMode = 'per_sku';
        else if (uLow.includes('pallet') || uLow.includes('pl')) calcMode = 'per_pallet';
        else if (uLow.includes('ton') || uLow.includes('tấn')) calcMode = 'per_ton';
        else if (uLow.includes('cbm') || uLow.includes('rt')) calcMode = 'per_cbm';
        else if (uLow.includes('shipment') || uLow.includes('lô') || uLow.includes('do')) calcMode = 'per_shipment';

        const newItem = {
          id: uid('tc'),
          group: cls.group,
          name,
          unit: unit || 'USD',
          kctcKey: null,
          knKey: null,
          kctcPrice: kctcVal,
          konoikePrice: knVal !== null ? knVal : 0,
          note: note || 'Nhập từ file bảng giá',
          isCore: false,
          enabled: true,
          calcMode
        };
        baseList.push(newItem);
        addedCount++;
        parsedPreview.push({ action: 'Thêm mới', group: newItem.group, name: newItem.name, unit: newItem.unit, kctcPrice: newItem.kctcPrice, konoikePrice: newItem.konoikePrice });
      }
    }

    // Auto-sort neatly by group order: outgoing -> incoming -> storage, core items first then custom
    const groupOrder = { outgoing: 1, incoming: 2, storage: 3 };
    const sortedItems = baseList.sort((a, b) => {
      const ga = groupOrder[a.group] || 9;
      const gb = groupOrder[b.group] || 9;
      if (ga !== gb) return ga - gb;
      if (a.isCore !== b.isCore) return a.isCore ? -1 : 1;
      return 0;
    });

    return {
      items: sortedItems,
      preview: parsedPreview,
      updatedCount,
      addedCount,
      summary: `Đã đọc file bảng giá: cập nhật ${updatedCount} mục, thêm mới ${addedCount} mục và tự sắp xếp theo nhóm.`
    };
  }

  // ==================== 5. VI KHỔNG IMPORTERS (KCTC / NASA / VI KHỔNG DEBIT) ====================

  function findRowByLabel(sh, range, colIdx, matchFn) {
    for (let r = 0; r <= range.e.r; r++) {
      const txt = String(cellVal(sh, r, colIdx) || '').trim().toLowerCase().replace(/\s+/g, ' ');
      if (txt && matchFn(txt)) return r;
    }
    return -1;
  }

  function findExRateInSheet(sh, range) {
    for (let r = 0; r <= Math.min(12, range.e.r); r++) {
      for (let c = 0; c <= range.e.c; c++) {
        const s = String(cellVal(sh, r, c) || '').toLowerCase();
        if (s.includes('ex-rate') || s.includes('ex rate')) {
          const v1 = window.KonoikeApp.Calc.num(cellVal(sh, r, c + 1));
          if (v1 > 10000) return v1;
          const v2 = window.KonoikeApp.Calc.num(cellVal(sh, r + 1, c));
          if (v2 > 10000) return v2;
        }
      }
    }
    return null;
  }

  function extractHeadMeta(wb, candidates) {
    const XLSX = ensureXLSX();
    let debitNo = '', debitDate = '';
    const sh = findSheetByName(wb, candidates);
    if (!sh) return { debitNo, debitDate };
    const rows = XLSX.utils.sheet_to_json(sh, { header: 1, raw: true, defval: '' });
    rows.forEach(r => {
      for (let c = 0; c < r.length; c++) {
        const t = String(r[c] || '').toUpperCase().trim();
        if (t.includes('DEBIT NOTE NO')) {
          const val = r.slice(c + 1).find(x => String(x).trim() !== '');
          if (val) debitNo = String(val).trim();
        }
        if (t === 'DATE:' || t === 'DATE') {
          const val = r.slice(c + 1).find(x => String(x).trim() !== '');
          if (val) debitDate = parseExcelDate(val, true) || debitDate;
        }
      }
    });
    return { debitNo, debitDate };
  }

  async function importViKhongKctcFile(file) {
    const wb = await readWorkbook(file);
    const XLSX = ensureXLSX();
    const uid = window.KonoikeApp.Defaults.uid;
    const num = window.KonoikeApp.Calc.num;
    const meta = extractHeadMeta(wb, ['TOTAL', 'Head']);
    let exRate = null;
    const incoming = [];
    const outgoing = [];
    const storage = { mode: 'per_pallet_day', palletDayRate: 0.155, overrideUsd: null, openingBalance: 0, electricUsd: 0, dailyOverrides: {} };

    // Incoming (horizontal)
    const shIn = findSheetByName(wb, ['Incoming']);
    if (shIn && shIn['!ref']) {
      const range = XLSX.utils.decode_range(shIn['!ref']);
      exRate = findExRateInSheet(shIn, range) || exRate;
      const rDate = findRowByLabel(shIn, range, 1, s => s.includes('date-in'));
      const rInv = findRowByLabel(shIn, range, 1, s => s.includes('invoice'));
      const rBl = findRowByLabel(shIn, range, 1, s => s.includes('b/l'));
      const rCds = findRowByLabel(shIn, range, 1, s => s.includes('cds'));
      const rCont = findRowByLabel(shIn, range, 1, s => s.includes('contract'));
      const rPl = findRowByLabel(shIn, range, 1, s => s === 'pallet');
      const r20 = findRowByLabel(shIn, range, 1, s => s.includes("20'"));
      const r40 = findRowByLabel(shIn, range, 1, s => s.includes("40'"));
      const rTon = findRowByLabel(shIn, range, 1, s => s === 'ton' || s === 'gw');
      const rCbm = findRowByLabel(shIn, range, 1, s => s === 'cbm');
      const rStev = findRowByLabel(shIn, range, 0, s => s.includes('stevedoring'));
      const rPe = findRowByLabel(shIn, range, 0, s => s.includes('pe wrap'));

      if (rDate >= 0) {
        for (let c = 2; c <= range.e.c; c++) {
          const head = String(cellVal(shIn, Math.max(0, rDate - 1), c)).toLowerCase();
          if (head.includes('subtotal') || head.includes('sub total') || head.includes('ex-rate')) break;
          const dateIn = parseExcelDate(cellVal(shIn, rDate, c), false);
          const inv = rInv >= 0 ? String(cellVal(shIn, rInv, c)).trim() : '';
          const pl = rPl >= 0 ? num(cellVal(shIn, rPl, c)) : 0;
          const c20 = r20 >= 0 ? num(cellVal(shIn, r20, c)) : 0;
          const c40 = r40 >= 0 ? num(cellVal(shIn, r40, c)) : 0;
          if (!dateIn && !inv && pl === 0 && c20 === 0 && c40 === 0) continue;
          incoming.push({
            id: uid('vkk_in'),
            dateIn,
            invoice: inv,
            blNo: rBl >= 0 ? String(cellVal(shIn, rBl, c)).trim() : '',
            cdsNo: rCds >= 0 ? String(cellVal(shIn, rCds, c)).trim() : '',
            contractNo: rCont >= 0 ? String(cellVal(shIn, rCont, c)).trim() : '28/2026/KCTC NQ',
            pallet: pl,
            cont20: c20,
            cont40: c40,
            ton: rTon >= 0 ? num(cellVal(shIn, rTon, c)) : 0,
            cbm: rCbm >= 0 ? num(cellVal(shIn, rCbm, c)) : 0,
            hasStevedoring: rStev >= 0 ? num(cellVal(shIn, rStev, c)) > 0 : false,
            pePallet: (rPe >= 0 && exRate && num(cellVal(shIn, rPe, c)) > 0) ? Math.round(num(cellVal(shIn, rPe, c)) / (2 * exRate)) : 0,
            remark: ''
          });
        }
      }
    }

    // Outgoing (horizontal)
    const shOut = findSheetByName(wb, ['Outgoing']);
    if (shOut && shOut['!ref']) {
      const range = XLSX.utils.decode_range(shOut['!ref']);
      exRate = findExRateInSheet(shOut, range) || exRate;
      const rSno = findRowByLabel(shOut, range, 1, s => s.includes('s/no'));
      const rDate = findRowByLabel(shOut, range, 1, s => s.includes('date-out'));
      const rEu = findRowByLabel(shOut, range, 1, s => s.includes('end user'));
      const rInv = findRowByLabel(shOut, range, 1, s => s.includes('d/o') || s.includes('invoice'));
      const rPl = findRowByLabel(shOut, range, 1, s => s === 'pallet');
      const rPack = findRowByLabel(shOut, range, 1, s => s.includes('without unpacking') || s.includes('packaging'));
      const rCds = findRowByLabel(shOut, range, 1, s => s.includes('cds'));
      const rSku = findRowByLabel(shOut, range, 1, s => s.includes('sku'));
      const rTon = findRowByLabel(shOut, range, 1, s => s === 'ton' || s === 'gw');
      const rCbm = findRowByLabel(shOut, range, 1, s => s === 'cbm');
      const rStev = findRowByLabel(shOut, range, 0, s => s.includes('stevedoring'));
      const rExt = findRowByLabel(shOut, range, 0, s => s.includes('extension') || s.includes('gia han') || s.includes('gia hạn'));
      const rSrv = findRowByLabel(shOut, range, 0, s => s.includes('service charge'));

      if (rInv >= 0) {
        for (let c = 2; c <= range.e.c; c++) {
          const snoVal = rSno >= 0 ? String(cellVal(shOut, rSno, c)).toLowerCase() : '';
          if (snoVal.includes('sub total') || snoVal.includes('subtotal') || snoVal.includes('ex-rate')) break;
          const inv = String(cellVal(shOut, rInv, c)).trim();
          const dateOut = rDate >= 0 ? parseExcelDate(cellVal(shOut, rDate, c), false) : '';
          if (!inv && !dateOut) continue;
          const pl = rPl >= 0 ? num(cellVal(shOut, rPl, c)) : 0;
          const packPl = rPack >= 0 ? num(cellVal(shOut, rPack, c)) : pl;
          outgoing.push({
            id: uid('vkk_out'),
            dateOut,
            endUser: rEu >= 0 ? String(cellVal(shOut, rEu, c)).trim() : '',
            invoice: inv,
            pallet: pl,
            packPallet: packPl,
            cds: rCds >= 0 ? (num(cellVal(shOut, rCds, c)) || 1) : 1,
            sku: rSku >= 0 ? num(cellVal(shOut, rSku, c)) : 0,
            ton: rTon >= 0 ? num(cellVal(shOut, rTon, c)) : 0,
            cbm: rCbm >= 0 ? num(cellVal(shOut, rCbm, c)) : 0,
            extVnd: rExt >= 0 ? num(cellVal(shOut, rExt, c)) : 0,
            serviceVnd: rSrv >= 0 ? num(cellVal(shOut, rSrv, c)) : 0,
            hasStevedoring: rStev >= 0 ? num(cellVal(shOut, rStev, c)) > 0 : false,
            remark: ''
          });
        }
      }
    }

    // Storage Detail
    const shStDet = findSheetByName(wb, ['Storage Charge in Detail']);
    if (shStDet && shStDet['!ref']) {
      const range = XLSX.utils.decode_range(shStDet['!ref']);
      const rBal = findRowByLabel(shStDet, range, 1, s => s.includes('balance'));
      if (rBal >= 0) storage.openingBalance = num(cellVal(shStDet, rBal, 2));
      const rRate = findRowByLabel(shStDet, range, 1, s => s.includes('storage charge'));
      if (rRate >= 0) {
        const dr = num(cellVal(shStDet, rRate, 2));
        if (dr > 0 && dr < 5) storage.palletDayRate = dr;
      }
      const rTot = findRowByLabel(shStDet, range, 1, s => s.includes('total (usd)') || s.includes('total usd'));
      if (rTot >= 0) {
        const usdTot = num(cellVal(shStDet, rTot, 4));
        if (usdTot > 0) storage.overrideUsd = Math.round(usdTot * 100) / 100;
      }
    }

    return {
      exRate,
      kctcDebitNo: meta.debitNo,
      kctcDebitDate: meta.debitDate,
      incoming,
      outgoing,
      storage,
      summary: `Đã nhập Debit KCTC (Vi Khổng): ${incoming.length} lô Nhập, ${outgoing.length} lô Xuất${exRate ? ', tỷ giá ' + exRate.toLocaleString('en-US') : ''}.`
    };
  }

  async function importViKhongNasaFile(file) {
    const wb = await readWorkbook(file);
    const XLSX = ensureXLSX();
    const uid = window.KonoikeApp.Defaults.uid;
    const num = window.KonoikeApp.Calc.num;
    const meta = extractHeadMeta(wb, ['TOTAL', 'Head']);
    let nasaExRate = null;
    const local = [];
    const incoming = [];
    const outgoing = [];

    // Local sheet (horizontal)
    const shLoc = findSheetByName(wb, ['Local']);
    if (shLoc && shLoc['!ref']) {
      const range = XLSX.utils.decode_range(shLoc['!ref']);
      const rDate = findRowByLabel(shLoc, range, 1, s => s.includes('date'));
      const rInv = findRowByLabel(shLoc, range, 1, s => s.includes('invoice'));
      const rBl = findRowByLabel(shLoc, range, 1, s => s.includes('b/l'));
      const rCds = findRowByLabel(shLoc, range, 1, s => s.includes('cds'));
      const rPl = findRowByLabel(shLoc, range, 1, s => s === 'pallet');
      const r20 = findRowByLabel(shLoc, range, 1, s => s.includes("20'"));
      const r40 = findRowByLabel(shLoc, range, 1, s => s.includes("40'"));
      const rTon = findRowByLabel(shLoc, range, 1, s => s === 'ton');
      const rInfra = findRowByLabel(shLoc, range, 0, s => s.includes('infrastructure') || s.includes('cơ sở hạ tầng'));
      const rLiftOff = findRowByLabel(shLoc, range, 0, s => s.includes('lift off'));
      const rLiftOn = findRowByLabel(shLoc, range, 0, s => s.includes('lift on'));
      const rLocalChg = findRowByLabel(shLoc, range, 0, s => s.includes('local charge'));

      if (rInv >= 0) {
        for (let c = 2; c <= range.e.c; c++) {
          const head = String(cellVal(shLoc, Math.max(0, (rDate >= 0 ? rDate : rInv) - 1), c)).toLowerCase();
          if (head.includes('subtotal') || head.includes('sub total')) break;
          const inv = String(cellVal(shLoc, rInv, c)).trim();
          const liftOff = rLiftOff >= 0 ? num(cellVal(shLoc, rLiftOff, c)) : 0;
          const liftOn = rLiftOn >= 0 ? num(cellVal(shLoc, rLiftOn, c)) : 0;
          const locChg = rLocalChg >= 0 ? num(cellVal(shLoc, rLocalChg, c)) : 0;
          const infra = rInfra >= 0 ? num(cellVal(shLoc, rInfra, c)) : 0;
          if (!inv && liftOff === 0 && liftOn === 0 && locChg === 0 && infra === 0) continue;
          local.push({
            id: uid('vkn_loc'),
            dateIn: rDate >= 0 ? parseExcelDate(cellVal(shLoc, rDate, c), false) : '',
            invoice: inv,
            blNo: rBl >= 0 ? String(cellVal(shLoc, rBl, c)).trim() : '',
            cdsNo: rCds >= 0 ? String(cellVal(shLoc, rCds, c)).trim() : '',
            pallet: rPl >= 0 ? num(cellVal(shLoc, rPl, c)) : 0,
            cont20: r20 >= 0 ? num(cellVal(shLoc, r20, c)) : 0,
            cont40: r40 >= 0 ? num(cellVal(shLoc, r40, c)) : 0,
            ton: rTon >= 0 ? num(cellVal(shLoc, rTon, c)) : 0,
            infraVnd: Math.round(infra),
            liftOffVnd: Math.round(liftOff),
            liftOnImoVnd: Math.round(liftOn),
            localChargeVnd: Math.round(locChg),
            otherVnd: 0,
            remark: ''
          });
        }
      }
    }

    // Incoming sheet (horizontal)
    const shIn = findSheetByName(wb, ['Incoming']);
    if (shIn && shIn['!ref']) {
      const range = XLSX.utils.decode_range(shIn['!ref']);
      nasaExRate = findExRateInSheet(shIn, range) || nasaExRate;
      const rDate = findRowByLabel(shIn, range, 1, s => s.includes('date-in'));
      const rInv = findRowByLabel(shIn, range, 1, s => s.includes('invoice'));
      const rBl = findRowByLabel(shIn, range, 1, s => s.includes('b/l'));
      const rCds = findRowByLabel(shIn, range, 1, s => s.includes('cds'));
      const r20 = findRowByLabel(shIn, range, 1, s => s.includes("20'"));
      const r40 = findRowByLabel(shIn, range, 1, s => s.includes("40'"));
      const rCustIn = findRowByLabel(shIn, range, 0, s => s.includes('customs in'));
      const rHand = findRowByLabel(shIn, range, 0, s => s.includes('handling'));
      const rTransStart = findRowByLabel(shIn, range, 0, s => s.includes('transportation'));
      const rTot = findRowByLabel(shIn, range, 0, s => s === 'total' || s.startsWith('total '));
      const rTruck = findRowByLabel(shIn, range, 0, s => s.includes('truck no'));

      if (rInv >= 0) {
        for (let c = 2; c <= range.e.c; c++) {
          const head = String(cellVal(shIn, Math.max(0, (rDate >= 0 ? rDate : rInv) - 1), c)).toLowerCase();
          if (head.includes('subtotal') || head.includes('sub total') || head.includes('ex-rate')) break;
          const inv = String(cellVal(shIn, rInv, c)).trim();
          const dateIn = rDate >= 0 ? parseExcelDate(cellVal(shIn, rDate, c), false) : '';
          if (!inv && !dateIn) continue;
          let transportVnd = 0;
          if (rTransStart >= 0) {
            const endR = rTot > rTransStart ? rTot - 1 : Math.min(range.e.r, rTransStart + 8);
            for (let tr = rTransStart; tr <= endR; tr++) transportVnd += num(cellVal(shIn, tr, c));
          }
          incoming.push({
            id: uid('vkn_in'),
            dateIn,
            invoice: inv,
            blNo: rBl >= 0 ? String(cellVal(shIn, rBl, c)).trim() : '',
            cdsNo: rCds >= 0 ? String(cellVal(shIn, rCds, c)).trim() : '',
            cont20: r20 >= 0 ? num(cellVal(shIn, r20, c)) : 0,
            cont40: r40 >= 0 ? num(cellVal(shIn, r40, c)) : 0,
            hasCustomsIn: rCustIn >= 0 ? num(cellVal(shIn, rCustIn, c)) > 0 : false,
            hasHandling: rHand >= 0 ? num(cellVal(shIn, rHand, c)) > 0 : false,
            transportVnd: Math.round(transportVnd),
            route: '',
            truckNo: rTruck >= 0 ? String(cellVal(shIn, rTruck, c)).trim() : '',
            remark: ''
          });
        }
      }
    }

    // Outgoing sheet (horizontal)
    const shOut = findSheetByName(wb, ['Outgoing']);
    if (shOut && shOut['!ref']) {
      const range = XLSX.utils.decode_range(shOut['!ref']);
      nasaExRate = findExRateInSheet(shOut, range) || nasaExRate;
      const rSno = findRowByLabel(shOut, range, 1, s => s.includes('s/no'));
      const rDate = findRowByLabel(shOut, range, 1, s => s.includes('date-out'));
      const rEu = findRowByLabel(shOut, range, 1, s => s.includes('end user'));
      const rInv = findRowByLabel(shOut, range, 1, s => s.includes('d/o') || s.includes('invoice'));
      const rCds = findRowByLabel(shOut, range, 1, s => s.includes('cds'));
      const rCustOut = findRowByLabel(shOut, range, 0, s => s.includes('customs out') && !s.includes('ola'));
      const rCustIn = findRowByLabel(shOut, range, 0, s => s.includes('customs in'));
      const rLiq = findRowByLabel(shOut, range, 0, s => s.includes('liquidation'));
      const rDo = findRowByLabel(shOut, range, 0, s => s.includes('do charge'));
      const rOwn = findRowByLabel(shOut, range, 0, s => s.includes('ownership'));
      const rTransStart = findRowByLabel(shOut, range, 0, s => s.includes('transportation'));
      const rTot = findRowByLabel(shOut, range, 0, s => s === 'total' || s.startsWith('total '));
      const rTruck = findRowByLabel(shOut, range, 0, s => s.includes('truck no'));

      if (rInv >= 0) {
        for (let c = 2; c <= range.e.c; c++) {
          const snoVal = rSno >= 0 ? String(cellVal(shOut, rSno, c)).toLowerCase() : '';
          if (snoVal.includes('sub total') || snoVal.includes('subtotal') || snoVal.includes('ex-rate')) break;
          const inv = String(cellVal(shOut, rInv, c)).trim();
          const dateOut = rDate >= 0 ? parseExcelDate(cellVal(shOut, rDate, c), false) : '';
          if (!inv && !dateOut) continue;
          let transportVnd = 0;
          const routes = [];
          if (rTransStart >= 0) {
            const endR = rTot > rTransStart ? rTot - 1 : Math.min(range.e.r, rTransStart + 28);
            for (let tr = rTransStart; tr <= endR; tr++) {
              const v = num(cellVal(shOut, tr, c));
              if (v > 0) {
                transportVnd += v;
                const lbl = String(cellVal(shOut, tr, 1) || cellVal(shOut, tr, 0) || '').trim();
                if (lbl) routes.push(lbl);
              }
            }
          }
          outgoing.push({
            id: uid('vkn_out'),
            dateOut,
            endUser: rEu >= 0 ? String(cellVal(shOut, rEu, c)).trim() : '',
            invoice: inv,
            cdsNo: rCds >= 0 ? String(cellVal(shOut, rCds, c)).trim() : '',
            hasCustomsOut: rCustOut >= 0 ? num(cellVal(shOut, rCustOut, c)) > 0 : false,
            hasCustomsIn: rCustIn >= 0 ? num(cellVal(shOut, rCustIn, c)) > 0 : false,
            hasLiquidation: rLiq >= 0 ? num(cellVal(shOut, rLiq, c)) > 0 : false,
            hasDoCharge: rDo >= 0 ? num(cellVal(shOut, rDo, c)) > 0 : false,
            hasOwnership: rOwn >= 0 ? num(cellVal(shOut, rOwn, c)) > 0 : false,
            transportVnd: Math.round(transportVnd),
            route: routes.join(' + '),
            truckNo: rTruck >= 0 ? String(cellVal(shOut, rTruck, c)).trim() : '',
            remark: ''
          });
        }
      }
    }

    return {
      nasaExRate,
      nasaDebitNo: meta.debitNo,
      nasaDebitDate: meta.debitDate,
      local,
      incoming,
      outgoing,
      summary: `Đã nhập Debit NASA: ${local.length} Local, ${incoming.length} Nhập, ${outgoing.length} Xuất${nasaExRate ? ', tỷ giá ' + nasaExRate.toLocaleString('en-US') : ''}.`
    };
  }

  async function importViKhongDebitFile(file) {
    const wb = await readWorkbook(file);
    const XLSX = ensureXLSX();
    const uid = window.KonoikeApp.Defaults.uid;
    const num = window.KonoikeApp.Calc.num;
    const meta = extractHeadMeta(wb, ['Head', 'TOTAL']);
    let exRate = null;
    const incoming = [];
    const outgoing = [];
    const storage = { mode: 'per_pallet_day', palletDayRate: 0.16, minChargeUsd: 0, overrideUsd: null, openingBalance: 0, dailyOverrides: {} };

    // Incoming (horizontal)
    const shIn = findSheetByName(wb, ['Incoming']);
    if (shIn && shIn['!ref']) {
      const range = XLSX.utils.decode_range(shIn['!ref']);
      exRate = findExRateInSheet(shIn, range) || exRate;
      const rDate = findRowByLabel(shIn, range, 1, s => s.includes('date-in'));
      const rInv = findRowByLabel(shIn, range, 1, s => s.includes('invoice'));
      const rBl = findRowByLabel(shIn, range, 1, s => s.includes('b/l'));
      const rCds = findRowByLabel(shIn, range, 1, s => s.includes('cds'));
      const rCont = findRowByLabel(shIn, range, 1, s => s.includes('contract'));
      const rPl = findRowByLabel(shIn, range, 1, s => s === 'pallet');
      const r20 = findRowByLabel(shIn, range, 1, s => s.includes("20'"));
      const r40 = findRowByLabel(shIn, range, 1, s => s.includes("40'"));
      const rTon = findRowByLabel(shIn, range, 1, s => s === 'ton');
      const rCbm = findRowByLabel(shIn, range, 1, s => s === 'cbm');
      const rCustIn = findRowByLabel(shIn, range, 0, s => s.includes('customs in'));
      const rHand = findRowByLabel(shIn, range, 0, s => s.includes('handling'));
      const rInfra = findRowByLabel(shIn, range, 0, s => s.includes('infrastructure'));
      const rLiftOff = findRowByLabel(shIn, range, 0, s => s.includes('lift off'));
      const rLiftOn = findRowByLabel(shIn, range, 0, s => s.includes('lift on'));
      const rLocalChg = findRowByLabel(shIn, range, 0, s => s.includes('local charge'));
      const rTransStart = findRowByLabel(shIn, range, 0, s => s.includes('transportation'));
      const rTot = findRowByLabel(shIn, range, 0, s => s === 'total' || s.startsWith('total '));
      const rTruck = findRowByLabel(shIn, range, 0, s => s.includes('truck no'));

      if (rInv >= 0) {
        for (let c = 2; c <= range.e.c; c++) {
          const head = String(cellVal(shIn, Math.max(0, (rDate >= 0 ? rDate : rInv) - 1), c)).toLowerCase();
          if (head.includes('subtotal') || head.includes('sub total') || head.includes('ex-rate')) break;
          const inv = String(cellVal(shIn, rInv, c)).trim();
          const dateIn = rDate >= 0 ? parseExcelDate(cellVal(shIn, rDate, c), false) : '';
          if (!inv && !dateIn) continue;
          let transportVnd = 0;
          if (rTransStart >= 0) {
            const endR = rTot > rTransStart ? rTot - 1 : Math.min(range.e.r, rTransStart + 8);
            for (let tr = rTransStart; tr <= endR; tr++) transportVnd += num(cellVal(shIn, tr, c));
          }
          incoming.push({
            id: uid('vkc_in'),
            dateIn, invoice: inv,
            blNo: rBl >= 0 ? String(cellVal(shIn, rBl, c)).trim() : '',
            cdsNo: rCds >= 0 ? String(cellVal(shIn, rCds, c)).trim() : '',
            contractNo: rCont >= 0 ? String(cellVal(shIn, rCont, c)).trim() : '28/2026/KCTC NQ',
            pallet: rPl >= 0 ? num(cellVal(shIn, rPl, c)) : 0,
            cont20: r20 >= 0 ? num(cellVal(shIn, r20, c)) : 0,
            cont40: r40 >= 0 ? num(cellVal(shIn, r40, c)) : 0,
            ton: rTon >= 0 ? num(cellVal(shIn, rTon, c)) : 0,
            cbm: rCbm >= 0 ? num(cellVal(shIn, rCbm, c)) : 0,
            hasCustomsIn: rCustIn >= 0 ? num(cellVal(shIn, rCustIn, c)) > 0 : false,
            hasHandling: rHand >= 0 ? num(cellVal(shIn, rHand, c)) > 0 : false,
            infraVnd: rInfra >= 0 ? Math.round(num(cellVal(shIn, rInfra, c))) : 0,
            liftOffVnd: rLiftOff >= 0 ? Math.round(num(cellVal(shIn, rLiftOff, c))) : 0,
            liftOnImoVnd: rLiftOn >= 0 ? Math.round(num(cellVal(shIn, rLiftOn, c))) : 0,
            localChargeVnd: rLocalChg >= 0 ? Math.round(num(cellVal(shIn, rLocalChg, c))) : 0,
            transportVnd: Math.round(transportVnd),
            truckNo: rTruck >= 0 ? String(cellVal(shIn, rTruck, c)).trim() : '',
            remark: ''
          });
        }
      }
    }

    // Outgoing (horizontal)
    const shOut = findSheetByName(wb, ['Outgoing']);
    if (shOut && shOut['!ref']) {
      const range = XLSX.utils.decode_range(shOut['!ref']);
      exRate = findExRateInSheet(shOut, range) || exRate;
      const rSno = findRowByLabel(shOut, range, 1, s => s.includes('s/no'));
      const rDate = findRowByLabel(shOut, range, 1, s => s.includes('date-out'));
      const rEu = findRowByLabel(shOut, range, 1, s => s.includes('end user'));
      const rInv = findRowByLabel(shOut, range, 1, s => s.includes('d/o') || s.includes('invoice'));
      const rPl = findRowByLabel(shOut, range, 1, s => s === 'pallet');
      const rPack = findRowByLabel(shOut, range, 1, s => s.includes('without unpacking') || s.includes('packaging'));
      const rCds = findRowByLabel(shOut, range, 1, s => s.includes('cds'));
      const rSku = findRowByLabel(shOut, range, 1, s => s.includes('sku'));
      const rTon = findRowByLabel(shOut, range, 1, s => s === 'ton');
      const rCbm = findRowByLabel(shOut, range, 1, s => s === 'cbm');

      const rCustOut = findRowByLabel(shOut, range, 0, s => s.includes('customs out') && !s.includes('ola'));
      const rCustIn = findRowByLabel(shOut, range, 0, s => s.includes('customs in'));
      const rLiq = findRowByLabel(shOut, range, 0, s => s.includes('liquidation') && !s.includes('bwh'));
      const rDo = findRowByLabel(shOut, range, 0, s => s.includes('do charge'));
      const rOwn = findRowByLabel(shOut, range, 0, s => s.includes('ownership'));
      const rLiftOn = findRowByLabel(shOut, range, 0, s => s.includes('lift on'));
      const rPlChg = findRowByLabel(shOut, range, 0, s => s.includes('pallet charge'));
      const rExt = findRowByLabel(shOut, range, 0, s => s.includes('extension'));
      const rSrv = findRowByLabel(shOut, range, 0, s => s.includes('service charge'));
      const rTransStart = findRowByLabel(shOut, range, 0, s => s.includes('transportation'));
      const rTot = findRowByLabel(shOut, range, 0, s => s === 'total' || s.startsWith('total '));
      const rTruck = findRowByLabel(shOut, range, 0, s => s.includes('truck no'));

      if (rInv >= 0) {
        for (let c = 2; c <= range.e.c; c++) {
          const snoVal = rSno >= 0 ? String(cellVal(shOut, rSno, c)).toLowerCase() : '';
          if (snoVal.includes('sub total') || snoVal.includes('subtotal') || snoVal.includes('ex-rate')) break;
          const inv = String(cellVal(shOut, rInv, c)).trim();
          const dateOut = rDate >= 0 ? parseExcelDate(cellVal(shOut, rDate, c), false) : '';
          if (!inv && !dateOut) continue;
          const pl = rPl >= 0 ? num(cellVal(shOut, rPl, c)) : 0;
          const packPl = rPack >= 0 ? num(cellVal(shOut, rPack, c)) : pl;
          const plChgVnd = rPlChg >= 0 ? num(cellVal(shOut, rPlChg, c)) : 0;
          const palletKctc = (plChgVnd > 0 && exRate) ? Math.round(plChgVnd / (10 * exRate)) : Math.max(0, packPl - pl);
          const liftOnVnd = rLiftOn >= 0 ? num(cellVal(shOut, rLiftOn, c)) : 0;
          let transportVnd = 0;
          if (rTransStart >= 0) {
            const endR = rTot > rTransStart ? rTot - 1 : Math.min(range.e.r, rTransStart + 28);
            for (let tr = rTransStart; tr <= endR; tr++) transportVnd += num(cellVal(shOut, tr, c));
          }
          outgoing.push({
            id: uid('vkc_out'),
            dateOut,
            endUser: rEu >= 0 ? String(cellVal(shOut, rEu, c)).trim() : '',
            invoice: inv,
            pallet: pl,
            packPallet: packPl,
            palletKctc,
            cds: rCds >= 0 ? num(cellVal(shOut, rCds, c)) : 1,
            sku: rSku >= 0 ? num(cellVal(shOut, rSku, c)) : 0,
            ton: rTon >= 0 ? num(cellVal(shOut, rTon, c)) : 0,
            cbm: rCbm >= 0 ? num(cellVal(shOut, rCbm, c)) : 0,
            hasCustomsOut: rCustOut >= 0 ? num(cellVal(shOut, rCustOut, c)) > 0 : false,
            hasCustomsIn: rCustIn >= 0 ? num(cellVal(shOut, rCustIn, c)) > 0 : false,
            hasLiquidation: rLiq >= 0 ? num(cellVal(shOut, rLiq, c)) > 0 : false,
            hasDoCharge: rDo >= 0 ? num(cellVal(shOut, rDo, c)) > 0 : false,
            hasOwnership: rOwn >= 0 ? num(cellVal(shOut, rOwn, c)) > 0 : false,
            hasExtension: rExt >= 0 ? num(cellVal(shOut, rExt, c)) > 0 : false,
            skipLiftOn: liftOnVnd === 0 && packPl === 0,
            serviceVnd: rSrv >= 0 ? Math.round(num(cellVal(shOut, rSrv, c))) : 0,
            transportVnd: Math.round(transportVnd),
            truckNo: rTruck >= 0 ? String(cellVal(shOut, rTruck, c)).trim() : '',
            remark: ''
          });
        }
      }
    }

    // Storage Detail
    const shStDet = findSheetByName(wb, ['Storage Charge in Detail']);
    if (shStDet && shStDet['!ref']) {
      const range = XLSX.utils.decode_range(shStDet['!ref']);
      const rBal = findRowByLabel(shStDet, range, 1, s => s.includes('balance'));
      if (rBal >= 0) storage.openingBalance = num(cellVal(shStDet, rBal, 2));
      const rRate = findRowByLabel(shStDet, range, 1, s => s.includes('storage charge'));
      if (rRate >= 0) {
        const dr = num(cellVal(shStDet, rRate, 2));
        if (dr > 0 && dr < 5) storage.palletDayRate = dr;
      }
      const rTot = findRowByLabel(shStDet, range, 1, s => s.includes('total (usd)') || s.includes('total usd'));
      if (rTot >= 0) {
        const usdTot = num(cellVal(shStDet, rTot, 4));
        if (usdTot > 0) storage.overrideUsd = Math.round(usdTot * 100) / 100;
      }
    }

    return {
      exRate,
      nishiDebitNo: meta.debitNo,
      nishiDebitDate: meta.debitDate,
      incoming,
      outgoing,
      storage,
      summary: `Đã nhập Debit Note Vi Khổng (VND): ${incoming.length} lô Nhập, ${outgoing.length} lô Xuất${exRate ? ', tỷ giá ' + exRate.toLocaleString('en-US') : ''}.`
    };
  }

  window.KonoikeApp.Import = {
    importFollowingFile,
    importKctcFile,
    importNishiFile,
    importTariffFile,
    importViKhongKctcFile,
    importViKhongNasaFile,
    importViKhongDebitFile,
    parseExcelDate
  };
})();
