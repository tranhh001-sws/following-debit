(function () {
  window.KonoikeApp = window.KonoikeApp || {};

  function uid(prefix) {
    return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 9);
  }

  // Default Customer & Billing Metadata (Nishi Tokyo Contract 92)
  const DEFAULT_META = {
    companyName: 'KONOIKE VINA',
    customerName: 'Nishi Tokyo Chemix Corporation',
    customerAddress1: '1-6, Kandanishiki-cho, Chiyoda-ku,',
    customerAddress2: 'Tokyo, 101-0054, Japan',
    customerTelFax: 'Tel/ +81-3-5207-7011 Fax/ +81-3-5207-7015',
    customerEmail: 'n.thao@nishi-tokyo.co.jp',
    contractNo: '92/2026/KCTC NQ',
    contractTitle: 'DEBIT OF NISHI TOKYO CONTRACT 92',
    kctcTitle: 'DEBIT OF KONOIKE VINA-NISHI TOKYO CONTRACT 92',
    kctcVendorName: 'CÔNG TY TNHH KCTC VINA',
    // Period selection: 'cycle' uses cycleStartMonth (YYYY-MM -> 26th of that month to 25th of next month)
    // e.g. '2026-11' means 26/11/2026 -> 25/12/2026 (Kỳ 12/2026)
    periodMode: 'cycle',
    cycleStartMonth: '2026-11',
    billingPeriod: '2026-12', // kept in sync for file naming / display (ending month)
    customFrom: '2026-11-26',
    customTo: '2026-12-25',
    nishiDebitNo: 'DN 281-2026',
    nishiDebitDate: '2026-12-25',
    kctcDebitNo: '01-DN 12-2026',
    kctcDebitDate: '2026-12-25',
    exRate: 26080,
    vatRate: 8
  };

  // Editable Tariff Rates (synced automatically with tariffItems)
  const DEFAULT_RATES = {
    konoike: {
      inCustoms: 60,
      inDocument: 15,
      inUnstuff20: 120,
      inUnstuff40: 135,
      inPalletize: 15,
      inChecking: 0.9,
      inStevedoring: 2.7,
      inLiftOffRT: 6,
      inLiftOffPallet: 4.2,
      inHandling: 20,
      inTruck20: 215,
      inTruck40: 220,

      outCustoms: 45,
      outLiquidation: 25,
      outStevedoring: 2.7,
      outLabelRate: 0.3,
      outLabelMin: 10,
      outLiftOnRT: 6,
      outLiftOnPallet: 4.2,
      outLiftOnMin: 40,
      outSortingSku: 3,
      outPalletCharge: 20,
      outPalletize: 15,

      storageAreaM2: 120,
      storageRateM2: 17,
      storageMinCharge: 2040,
      storageMgmtPct: 15,
      storageCool20Rate: 0.4,
      storageCool5Rate: 0.8
    },
    kctc: {
      inCustoms45: 45,
      inCustoms20: 20,
      inHandling: 10,
      inUnstuff20: 100,
      inUnstuff40: 120,
      inLiftOffRT: 3,
      inLiftOffPallet: 3,
      inPeWrapRoll: 5.6,
      inStevedoring: 2.5,

      outCustoms: 20,
      outLiquidation: 20,
      outLiftOnRT: 3,
      outLiftOnPallet: 3,
      outSortingSku: 3,
      outPalletize: 10,
      outStevedoring: 2.5,
      outPeWrapRoll: 5.6,
      outLabelRate: 0.2,
      outPalletCharge: 7,

      storageAreaM2: 120,
      storageRateM2: 15,
      storageMgmtPct: 10,
      storageCool20Rate: 0.4,
      storageCool5Rate: 0.8
    }
  };

  // Master Tariff Items — FULLY EDITABLE (Name, Unit, KCTC Price, Konoike Price, Note, Order, Custom items!)
  const DEFAULT_TARIFF_ITEMS = [
    // OUTGOING
    { id: 't_out_customs', group: 'outgoing', name: 'Customs out fee', unit: 'USD / CDS', kctcKey: 'outCustoms', knKey: 'outCustoms', kctcPrice: 20, konoikePrice: 45, note: 'Phí mở tờ khai xuất', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_out_liq', group: 'outgoing', name: 'Liquidation fee', unit: 'USD / CDS', kctcKey: 'outLiquidation', knKey: 'outLiquidation', kctcPrice: 20, konoikePrice: 25, note: 'Phí thanh lý tờ khai', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_out_stev', group: 'outgoing', name: 'STEVEDORING CHARGE', unit: 'USD / Ton', kctcKey: 'outStevedoring', knKey: 'outStevedoring', kctcPrice: 2.5, konoikePrice: 2.7, note: '= Giá × GW(kg) / 1000', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_out_label', group: 'outgoing', name: 'Label fee', unit: 'USD / Label', kctcKey: 'outLabelRate', knKey: 'outLabelRate', kctcPrice: 0.2, konoikePrice: 0.3, note: 'Konoike áp mức sàn Min khi SL > 0', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_out_label_min', group: 'outgoing', name: 'Label fee (Min Konoike)', unit: 'USD / lô', kctcKey: null, knKey: 'outLabelMin', kctcPrice: null, konoikePrice: 10, note: '= IF(SL>0, MAX(Min, SL×Giá), 0)', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_out_lifton_rt', group: 'outgoing', name: 'Lift on (RT / CBM)', unit: 'USD / RT', kctcKey: 'outLiftOnRT', knKey: 'outLiftOnRT', kctcPrice: 3, konoikePrice: 6, note: 'Konoike: MAX(Min, CBM×RT + PL×PL)', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_out_lifton_pl', group: 'outgoing', name: 'Lift on (Pallet)', unit: 'USD / Pallet', kctcKey: 'outLiftOnPallet', knKey: 'outLiftOnPallet', kctcPrice: 3, konoikePrice: 4.2, note: 'KCTC: nếu có PL tính PL, không thì CBM', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_out_lifton_min', group: 'outgoing', name: 'Lift on (Min Konoike)', unit: 'USD / lô', kctcKey: null, knKey: 'outLiftOnMin', kctcPrice: null, konoikePrice: 40, note: 'Mức sàn tối thiểu mỗi D-O', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_out_sorting', group: 'outgoing', name: 'Sorting and Picking', unit: 'USD / SKU', kctcKey: 'outSortingSku', knKey: 'outSortingSku', kctcPrice: 3, konoikePrice: 3, note: '= Giá × Số dòng hàng (SKU)', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_out_pallet', group: 'outgoing', name: 'Pallet charge (Pallet KCTC)', unit: 'USD / Pallet', kctcKey: 'outPalletCharge', knKey: 'outPalletCharge', kctcPrice: 7, konoikePrice: 20, note: 'Pallet kho KCTC cấp xuất hàng', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_out_palletize', group: 'outgoing', name: 'Palletaize (Wrapping)', unit: 'USD / Pallet', kctcKey: 'outPalletize', knKey: 'outPalletize', kctcPrice: 10, konoikePrice: 15, note: 'Konoike = Giá × Tổng pallet xuất', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_out_pe', group: 'outgoing', name: 'PE Wrapping (KCTC)', unit: 'USD / Cuộn', kctcKey: 'outPeWrapRoll', knKey: null, kctcPrice: 5.6, konoikePrice: null, note: 'KCTC gộp số cuộn cả tháng', isCore: true, enabled: true, calcMode: 'core' },

    // INCOMING
    { id: 't_in_customs', group: 'incoming', name: 'CUSTOMS IN (Chính)', unit: 'USD / CDS', kctcKey: 'inCustoms45', knKey: 'inCustoms', kctcPrice: 45, konoikePrice: 60, note: 'Tờ khai nhập kho ngoại quan', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_in_doc', group: 'incoming', name: 'Document fee / Customs phụ', unit: 'USD / CDS', kctcKey: 'inCustoms20', knKey: 'inDocument', kctcPrice: 20, konoikePrice: 15, note: 'KCTC 20$, Konoike Doc fee 15$', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_in_unstuff20', group: 'incoming', name: "Unstuffing Container 20'", unit: "USD / Cont 20'", kctcKey: 'inUnstuff20', knKey: 'inUnstuff20', kctcPrice: 100, konoikePrice: 120, note: 'Rút ruột cont 20ft', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_in_unstuff40', group: 'incoming', name: "Unstuffing Container 40'", unit: "USD / Cont 40'", kctcKey: 'inUnstuff40', knKey: 'inUnstuff40', kctcPrice: 120, konoikePrice: 135, note: 'Rút ruột cont 40ft', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_in_palletize', group: 'incoming', name: 'Packaging + Palletaize', unit: 'USD / Pallet', kctcKey: null, knKey: 'inPalletize', kctcPrice: null, konoikePrice: 15, note: 'Đóng gói & xếp pallet nhập', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_in_checking', group: 'incoming', name: 'Palletized cargo (Checking fee)', unit: 'USD / Ton', kctcKey: null, knKey: 'inChecking', kctcPrice: null, konoikePrice: 0.9, note: '= Giá × KGS / 1000', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_in_stev', group: 'incoming', name: 'STEVEDORING CHARGE (Nhập)', unit: 'USD / Ton', kctcKey: 'inStevedoring', knKey: 'inStevedoring', kctcPrice: 2.5, konoikePrice: 2.7, note: '= Giá × KGS / 1000', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_in_liftoff_rt', group: 'incoming', name: 'Lift off (RT / CBM)', unit: 'USD / RT', kctcKey: 'inLiftOffRT', knKey: 'inLiftOffRT', kctcPrice: 3, konoikePrice: 6, note: 'Nâng hạ nhập theo CBM', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_in_liftoff_pl', group: 'incoming', name: 'Lift off (Pallet)', unit: 'USD / Pallet', kctcKey: 'inLiftOffPallet', knKey: 'inLiftOffPallet', kctcPrice: 3, konoikePrice: 4.2, note: 'Nâng hạ nhập theo Pallet', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_in_handling', group: 'incoming', name: 'HANDLING', unit: 'USD / Shipment', kctcKey: 'inHandling', knKey: 'inHandling', kctcPrice: 10, konoikePrice: 20, note: 'Phí xử lý lô nhập', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_in_truck20', group: 'incoming', name: "TRANSPORTATION CHARGE 20'", unit: "USD / Cont 20'", kctcKey: null, knKey: 'inTruck20', kctcPrice: null, konoikePrice: 215, note: 'Vận chuyển cont 20ft', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_in_truck40', group: 'incoming', name: "TRANSPORTATION CHARGE 40'", unit: "USD / Cont 40'", kctcKey: null, knKey: 'inTruck40', kctcPrice: null, konoikePrice: 220, note: 'Vận chuyển cont 40ft', isCore: true, enabled: true, calcMode: 'core' },

    // STORAGE
    { id: 't_st_area', group: 'storage', name: 'Diện tích thuê kho cố định', unit: 'm² / tháng', kctcKey: 'storageAreaM2', knKey: 'storageAreaM2', kctcPrice: 120, konoikePrice: 120, note: 'Hợp đồng 92: 120 m²', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_st_rate', group: 'storage', name: 'Normal / DG WH Storage', unit: 'USD / m² / tháng', kctcKey: 'storageRateM2', knKey: 'storageRateM2', kctcPrice: 15, konoikePrice: 17, note: 'KCTC 15$ • Konoike 17$', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_st_min', group: 'storage', name: 'Storage Min Charge (Konoike)', unit: 'USD / tháng', kctcKey: null, knKey: 'storageMinCharge', kctcPrice: null, konoikePrice: 2040, note: '120 m² × 17$ = 2,040$', isCore: true, enabled: true, calcMode: 'core' },
    { id: 't_st_mgmt', group: 'storage', name: 'WH MANAGEMENT FEE', unit: '% trên Storage', kctcKey: 'storageMgmtPct', knKey: 'storageMgmtPct', kctcPrice: 10, konoikePrice: 15, note: 'KCTC 10% • Konoike 15%', isCore: true, enabled: true, calcMode: 'core' }
  ];

  // Sync state.rates from state.tariffItems so every calculator & exporter always stays aligned!
  function syncRatesFromTariff(state) {
    if (!state.tariffItems || !Array.isArray(state.tariffItems)) {
      state.tariffItems = JSON.parse(JSON.stringify(DEFAULT_TARIFF_ITEMS));
    }
    state.rates = state.rates || JSON.parse(JSON.stringify(DEFAULT_RATES));
    state.rates.konoike = Object.assign({}, DEFAULT_RATES.konoike, state.rates.konoike || {});
    state.rates.kctc = Object.assign({}, DEFAULT_RATES.kctc, state.rates.kctc || {});

    state.tariffItems.forEach(item => {
      if (item.kctcKey && item.kctcPrice !== null && item.kctcPrice !== undefined && item.kctcPrice !== '') {
        state.rates.kctc[item.kctcKey] = Number(item.kctcPrice) || 0;
      }
      if (item.knKey && item.konoikePrice !== null && item.konoikePrice !== undefined && item.konoikePrice !== '') {
        state.rates.konoike[item.knKey] = Number(item.konoikePrice) || 0;
      }
    });
  }

  // Sync tariffItems back if someone edited a quick-rate box directly
  function syncTariffFromRates(state) {
    if (!state.tariffItems || !Array.isArray(state.tariffItems)) {
      state.tariffItems = JSON.parse(JSON.stringify(DEFAULT_TARIFF_ITEMS));
    }
    state.tariffItems.forEach(item => {
      if (item.kctcKey && state.rates.kctc[item.kctcKey] !== undefined) {
        item.kctcPrice = state.rates.kctc[item.kctcKey];
      }
      if (item.knKey && state.rates.konoike[item.knKey] !== undefined) {
        item.konoikePrice = state.rates.konoike[item.knKey];
      }
    });
  }

  function createSampleData122026() {
    const followingIn = [
      { id: uid('fi'), lotCode: 'L01-0826', dateIn: '2026-08-18', invoice: 'JV-2600017A', blNo: 'YHCMT017/26', contractNo: '92/2026/KCTC NQ', cdsNo: '108532876100', cont20: 0, cont40: 2, palletIn: 57, kgs: 34710.30, cbm: 79.390, remark: 'TCTT CÁI MÉP->KNQ KCTC-VINA NHƠN TRẠCH/ 72H-01094, 72C-14121', status: 'Đang lưu kho', note: '' },
      { id: uid('fi'), lotCode: 'L02-1026', dateIn: '2026-10-07', invoice: '9190065859', blNo: '122600048302598', contractNo: '92/2026/KCTC NQ', cdsNo: '309023110560', cont20: 0, cont40: 0, palletIn: 13, kgs: 8047.50, cbm: 16.520, remark: '', status: 'Đang lưu kho', note: '' },
      { id: uid('fi'), lotCode: 'L03-1026', dateIn: '2026-10-13', invoice: 'JV-2600023A', blNo: 'YHCMT025/26', contractNo: '92/2026/KCTC NQ', cdsNo: '108706675560\n108706709050', cont20: 0, cont40: 1, palletIn: 21, kgs: 12864.15, cbm: 28.307, remark: 'TCTT CÁI MÉP ->KCTC VINA,NHƠN TRẠCH-> AP-622 DEPOT/72H-06247', status: 'Đang lưu kho', note: '' },
      { id: uid('fi'), lotCode: 'L04-1026', dateIn: '2026-10-16', invoice: 'JV-2600023B-A', blNo: 'YHCMT026/26', contractNo: '92/2026/KCTC NQ', cdsNo: '108719204420\n108719264250\n108719280020\n108719300650\n108719322240', cont20: 0, cont40: 2, palletIn: 70, kgs: 44805.53, cbm: 97.475, remark: 'TCTT CÁI MÉP ->KCTC VINA,NHƠN TRẠCH-> AP-622 DEPOT/72C-14121,72H-06241', status: 'Đang lưu kho', note: '' },
      { id: uid('fi'), lotCode: 'L05-1026', dateIn: '2026-10-22', invoice: '111480701', blNo: '122600049142945', contractNo: '92/2026/KCTC NQ', cdsNo: '309084226640', cont20: 0, cont40: 0, palletIn: 1, kgs: 271.00, cbm: 0.665, remark: '', status: 'Đang lưu kho', note: '' },
      { id: uid('fi'), lotCode: 'L06-1026', dateIn: '2026-10-31', invoice: 'JV-2600024A-1', blNo: 'YHCMT027/26', contractNo: '92/2026/KCTC NQ', cdsNo: '108764923960\n108764931700', cont20: 0, cont40: 1, palletIn: 18, kgs: 11329.16, cbm: 26.267, remark: 'TÂN CẢNG CÁI MÉP->NHƠN TRẠCH->AP 622/60LD-04319', status: 'Đang lưu kho', note: '' },
      { id: uid('fi'), lotCode: 'L07-1126', dateIn: '2026-11-04', invoice: 'VV-2602734', blNo: '', contractNo: '92/2026/KCTC NQ', cdsNo: '108767340360\n108767782320\n108768060330\n108768627220\n108768630350\n108768632120\n108768637610\n108768641220\n108768646230\n108767459400', cont20: 0, cont40: 0, palletIn: 9, kgs: 6199.06, cbm: 5.989, remark: '', status: 'Đang lưu kho', note: '' },
      { id: uid('fi'), lotCode: 'L08-1126', dateIn: '2026-11-10', invoice: '9190066824', blNo: '122600050094937', contractNo: '92/2026/KCTC NQ', cdsNo: '309148816120', cont20: 0, cont40: 0, palletIn: 3, kgs: 1609.00, cbm: 3.812, remark: '', status: 'Đang lưu kho', note: '' }
    ];

    const rawFollowingOut = [
      ['2026-11-26', 'VV-2603918', 0, 0, 4, 201.74, 0, 15, 'PKG', '51C-16572', 'NIVS', 'Done', ''],
      ['2026-11-26', 'VV-2604076', 0, 0, 1, 412.50, 0, 25, 'PKG', '51D19859', 'NIDEC', 'Done', 'CHỤP LOT HSD'],
      ['2026-11-26', 'VV-2604090', 0, 0, 1, 23.84, 0, 1, 'PKG', '51D19859', 'NIDEC', 'Done', 'CHỤP LOT HSD'],
      ['2026-11-27', 'VV-2603949', 0, 0, 2, 1272.00, 0, 60, 'CAN', '51C-46105', 'YKK', 'Done', ''],
      ['2026-11-27', 'VV-2604059', 0, 0, 1, 238.50, 0, 15, 'CAN', '51C-461.05', 'NIDEC', 'Done', ''],
      ['2026-11-30', 'VV-2604034', 0, 0, 1, 127.20, 0, 6, 'PKG', '50H-236.24', 'FURUKUWA', 'Done', ''],
      ['2026-11-30', 'VV-2602893', 0, 0, 1, 242.16, 0, 12, 'PKG', '50h75905', 'KURABE', 'Done', ''],
      ['2026-11-30', 'VV-2603665', 0, 0, 1, 6.30, 0, 12, 'BTL', '60H-344.77', 'NIDEC', 'Done', ''],
      ['2026-12-01', 'VV-2604122', 0, 0, 6, 200.02, 0, 22, 'PKG', '51C-03102', 'NIDEC', 'Done', ''],
      ['2026-12-01', 'VV-2604106', 0, 0, 1, 420.00, 0, 16, 'PKG', '51C-03102', 'NIDEC', 'Done', ''],
      ['2026-12-02', 'VV-2604094', 0, 0, 1, 290.44, 0, 11, 'PKG', '61H-08063', 'FIGLA', 'Done', ''],
      ['2026-12-03', 'VV-2604109', 0, 0, 2, 18.96, 0, 4, 'PKG', '51C-16572', 'NIDEC', 'Done', ''],
      ['2026-12-03', 'VV-2604171', 0, 0, 2, 49.41, 0, 8, 'PKG', '51D 36871', 'NIDEC', 'Done', ''],
      ['2026-12-04', 'VV-2603742', 0, 0, 1, 17.20, 0, 1, 'CAN', '60H-300.36', 'MITSUBA', 'Done', ''],
      ['2026-12-04', 'VV-2604133', 0, 0, 2, 281.50, 0, 18, 'CAN', '51D-501.34', 'NIDEC', 'Done', 'chụp lot và hsd trước khi xuất, 2 lô xuất pallet, quấn màng co kỹ | có bốc xếp + dán tem + quấn PE'],
      ['2026-12-04', 'VV-2604134', 0, 0, 1, 468.00, 0, 30, 'CAN', '51D-501.34', 'NIDEC', 'Done', 'có bốc xếp + dán tem + quấn PE'],
      ['2026-12-04', 'VV-2604207', 0, 0, 4, 1496.25, 0, 57, 'BAG', '50H-22932', 'NIDEC', 'Done', '2PP trong đó có 1PP quấn PE'],
      ['2026-12-07', 'VV-2603577', 0, 0, 1, 109.20, 0, 6, 'CAN', '50H-236.24', 'FURUKUWA', 'Done', ''],
      ['2026-12-07', 'VV-2604194', 0, 0, 2, 736.00, 0, 4, 'DRUM', '61H09103', 'TAKAKO', 'Done', ''],
      ['2026-12-07', 'VV-2604152', 0, 0, 2, 105.00, 0, 5, 'CAN', '50H-32205', 'TOHO KOGYO', 'Done', ''],
      ['2026-12-09', 'VV-2604097', 0, 0, 1, 21.12, 0, 1, 'PKG', '50E60518', 'YUWA', 'Done', ''],
      ['2026-12-11', 'VV-2603602', 0, 0, 13, 1152.64, 0, 81, 'PKG', '60H-12688', 'ICD LONG BINH', 'Done', 'Hàng chuyển kho Long Bình'],
      ['2026-12-11', 'VV-2604185', 0, 0, 1, 39.12, 0, 2, 'CAN', '50E-14076', 'NIDEC', 'Done', ''],
      ['2026-12-11', 'VV-2604316', 0, 0, 1, 3.60, 0, 15, 'BOX', '51C86810', 'NIDEC', 'Done', 'HÀNG CẦN CHỤP LOT, HSD VÀ DÁN ĐẦY ĐỦ TEM PHỤ'],
      ['2026-12-11', 'VV-2604293', 0, 0, 1, 5.28, 0, 3, 'BOTTLES', '51C-03102', 'NIDEC', 'Done', ''],
      ['2026-12-14', 'VV-2604294', 0, 1, 1, 104.72, 0, 7, 'CAN', '50h75905', 'NIDEC', 'Done', 'lô xuất 1 pallet kctc, quấn màng co'],
      ['2026-12-14', 'VV-2604295', 0, 0, 1, 78.00, 0, 5, 'CAN', '50h75905', 'NIDEC', 'Done', ''],
      ['2026-12-14', 'VV-2604215', 0, 0, 1, 2.40, 0, 1, 'Package', '61C11208', 'FUJIKURA', 'Done', ''],
      ['2026-12-16', 'VV-2603866', 0, 0, 2, 81.60, 0, 6, 'CAN', '50E40454', 'Vietnam Create Medic', 'Done', ''],
      ['2026-12-16', 'VV-2604350', 0, 0, 1, 101.29, 0, 7, 'CAN', '51C86810', 'NIDEC', 'Done', 'HÀNG CẦN CHỤP LOT, HSD VÀ DÁN ĐẦY ĐỦ TEM PHỤ'],
      ['2026-12-16', 'VV-2604071', 0, 0, 1, 10.80, 0, 4, 'CTN', '51C86810', 'Nidec Vietnam Corp', 'Done', 'HÀNG CẦN CHỤP LOT, HSD VÀ DÁN ĐẦY ĐỦ TEM PHỤ'],
      ['2026-12-16', 'VV-2604360', 0, 0, 1, 193.00, 0, 1, 'DRUM', '61C-13590', 'FUJIYA', 'Done', ''],
      ['2026-12-17', 'VV-2604202', 0, 0, 2, 158.60, 0, 8, 'CAN', '50H-23606', 'TOSHIBA', 'Done', ''],
      ['2026-12-17', 'VV-2604203', 0, 0, 2, 553.20, 0, 41, 'Package', '50H-23606', 'TOSHIBA', 'Done', 'Có quấn 1PL'],
      ['2026-12-17', 'VV-2604343', 0, 0, 4, 66.08, 0, 8, 'CTN', '51C-01879', 'NIDEC', 'Done', ''],
      ['2026-12-17', 'VV-2604364', 0, 0, 4, 93.70, 0, 15, 'CTN', '50H-22932', 'Nidec Instruments', 'Done', ''],
      ['2026-12-21', 'VV-2604329', 0, 0, 3, 138.40, 0, 8, 'CAN', '61H01119', 'Takako Vietnam', 'Done', 'đã gửi tk+mv 18/12 lấy hàng ngày 21/12'],
      ['2026-12-21', 'VV-2604331', 0, 0, 3, 1147.40, 0, 7, 'DRUM', '61H01119', 'Takako Vietnam', 'Done', 'đã gửi tk+mv 18/12 lấy hàng ngày 21/12'],
      ['2026-12-21', 'VV-2603938', 0, 0, 1, 129.60, 0, 8, 'CAN', '61H01119', 'Takako Vietnam', 'Done', 'đã gửi tk+mv 18/12 lấy hàng ngày 21/12'],
      ['2026-12-22', 'VV-2604381', 0, 1, 1, 1032.00, 0, 60, 'CAN', '60H.025.41', 'Tombow Vietnam', 'Done', 'Xuất 60 kiện 2 pallet 1 pallet kctc'],
      ['2026-12-22', 'VV-2602703', 0, 0, 2, 1.56, 0, 2, 'CTN', '54X-3114', 'Nidec Precision', 'Done', ''],
      ['2026-12-23', 'VV-2604082', 0, 0, 1, 91.20, 0, 6, 'CAN', '54X-3114', 'NIDEC', 'Done', ''],
      ['2026-12-24', 'VV-2604322', 0, 0, 1, 18.00, 0, 1, 'CAN', '60C05276', 'JUKI', 'Done', ''],
      ['2026-12-24', 'VV-2604325', 0, 0, 2, 1.80, 0, 4, 'CAN', '60C05276', 'JUKI', 'Done', ''],
      ['2026-12-24', 'VV-2604324', 0, 0, 3, 707.48, 0, 44, 'CAN', '60C05276', 'Juki Vietnam', 'Done', 'Có quấn PE'],
      ['2026-12-24', 'VV-2604383', 0, 0, 2, 129.20, 0, 4, 'CTN', '61E 01391', 'Qualiserv (Vietnam)', 'Done', 'khách tự thanh lý tk'],
      ['2026-12-24', 'VV-2604406', 0, 0, 1, 7.20, 0, 6, 'CTN', '51D19859', 'Nidec Vietnam Corp', 'Done', 'HÀNG CẦN CHỤP LOT, HSD VÀ DÁN ĐẦY ĐỦ TEM PHỤ'],
      ['2026-12-24', 'VV-2604083', 0, 0, 4, 20.56, 0, 4, 'CTN', '60H00051', 'NIDEC', 'Done', ''],
      ['2026-12-24', 'VV-2604398', 0, 0, 3, 193.20, 0, 12, 'CTN+CAN', '51C-03102', 'Nidec Instruments', 'Done', ''],
      ['2026-12-17', 'VV-2604342', 0, 0, 1, 4.00, 0, 1, 'CTN', '', 'NIDEC', 'Pending', ''],
      ['2026-12-19', 'VV-2604380', 0, 0, 1, 1420.80, 0, 74, 'CAN', '', 'Tombow Vietnam', 'Pending', ''],
      ['2026-12-25', 'VV-2604416', 0, 0, 2, 32.28, 0, 2, 'CAN+CTN', '', 'Fujikura Conec Vietnam', 'Pending', ''],
      ['2026-12-25', 'VV-2603639', 0, 0, 1, 141.75, 0, 15, 'CTN', '', 'Nidec Powertrain', 'Pending', '']
    ];

    const followingOut = rawFollowingOut.map((r, idx) => ({
      id: uid('fo'),
      stt: idx + 1,
      dateOut: r[0],
      invoice: r[1],
      relatedLot: '',
      cdsOut: '',
      palletFull: r[2],
      palletKctc: r[3],
      sku: r[4],
      gw: r[5],
      cbm: r[6],
      packages: r[7],
      unit: r[8],
      truckNo: r[9],
      deliveryPoint: r[10],
      status: r[11],
      note: r[12]
    }));

    const rawKctcOut = [
      ['2026-11-26', 'VV-2603918', 1, 0, 5, 201.74, 0.432, false, 0, 0, 0, 0, 0, ''],
      ['2026-11-26', 'VV-2604076', 1, 1, 3, 412.50, 0.413, true, 26, 0, 0, 0, 0, 'Gộp PL & 26 tem với VV-2604090'],
      ['2026-11-26', 'VV-2604090', 1, 0, 1, 23.04, 0.046, true, 0, 0, 0, 0, 0, '↳ Chung PL & tem với VV-2604076'],
      ['2026-11-27', 'VV-2603949', 1, 2, 3, 1272.00, 3.095, false, 0, 0, 0, 0, 0, ''],
      ['2026-11-27', 'VV-2604059', 1, 0, 1, 238.50, 0.238, false, 0, 0, 0, 0, 0, ''],
      ['2026-11-30', 'VV-2602893', 1, 1, 2, 242.16, 0.504, false, 0, 0, 0, 0, 0, ''],
      ['2026-11-30', 'VV-2603665', 1, 0, 1, 6.30, 0.015, false, 0, 0, 0, 0, 0, ''],
      ['2026-11-30', 'VV-2604034', 1, 0, 1, 127.20, 0.309, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-01', 'VV-2604106', 1, 1, 1, 420.00, 0.959, true, 0, 0, 0, 0, 0, 'Gộp 1 PL với VV-2604122'],
      ['2026-12-01', 'VV-2604122', 1, 0, 9, 200.02, 0.395, true, 0, 0, 0, 0, 0, '↳ Chung PL với VV-2604106'],
      ['2026-12-02', 'VV-2604094', 1, 0, 2, 290.44, 0.688, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-03', 'VV-2604109', 1, 0, 2, 18.96, 0.043, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-03', 'VV-2604171', 1, 0, 4, 49.41, 0.108, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-04', 'VV-2603742', 1, 0, 1, 17.20, 0.039, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-04', 'VV-2604133', 1, 2, 3, 281.50, 0.383, true, 30, 0, 0, 0, 0, 'Gộp 2 PL & 30 tem với VV-2604134'],
      ['2026-12-04', 'VV-2604134', 1, 0, 3, 468.00, 1.056, true, 0, 0, 0, 0, 0, '↳ Chung PL & tem với VV-2604133'],
      ['2026-12-04', 'VV-2604207', 1, 2, 4, 1496.25, 3.418, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-07', 'VV-2603577', 1, 0, 2, 109.20, 0.245, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-07', 'VV-2604152', 1, 0, 2, 105.00, 0.236, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-07', 'VV-2604194', 1, 0, 3, 736.00, 1.593, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-09', 'VV-2604097', 1, 0, 1, 21.12, 0.045, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-11', 'VV-2603602', 1, 3, 15, 1152.64, 2.586, true, 15, 0, 0, 0, 0, ''],
      ['2026-12-11', 'VV-2604185', 1, 0, 2, 39.12, 0.095, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-11', 'VV-2604293', 1, 0, 1, 5.28, 0.008, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-11', 'VV-2604316', 1, 0, 1, 3.60, 0.008, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-14', 'VV-2604294', 1, 1, 2, 104.72, 0.248, false, 0, 1, 0, 0, 0, 'Gộp 1 PL & 1 PL KCTC với VV-2604295'],
      ['2026-12-14', 'VV-2604295', 1, 0, 1, 78.00, 0.176, false, 0, 0, 0, 0, 0, '↳ Chung PL với VV-2604294'],
      ['2026-12-15', 'VV-2604215', 1, 0, 1, 2.40, 0.005, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-16', 'VV-2603866', 1, 0, 2, 81.60, 0.185, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-16', 'VV-2604071', 1, 0, 2, 10.80, 0.011, true, 11, 0, 0, 0, 0, ''],
      ['2026-12-16', 'VV-2604350', 1, 0, 1, 101.29, 0.225, true, 0, 0, 0, 0, 0, ''],
      ['2026-12-16', 'VV-2604360', 1, 0, 1, 193.00, 0.438, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-17', 'VV-2604202', 1, 2, 2, 158.60, 0.350, false, 0, 0, 0, 0, 0, 'Gộp 2 PL với VV-2604203'],
      ['2026-12-17', 'VV-2604203', 1, 0, 2, 553.20, 1.244, false, 0, 0, 0, 0, 0, '↳ Chung PL với VV-2604202'],
      ['2026-12-17', 'VV-2604364', 1, 0, 4, 93.70, 0.186, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-21', 'VV-2603938', 1, 3, 2, 129.60, 0.309, false, 0, 0, 0, 0, 0, 'Gộp 3 PL với VV-2604329, VV-2604331'],
      ['2026-12-21', 'VV-2604329', 1, 0, 4, 138.40, 0.324, false, 0, 0, 0, 0, 0, '↳ Chung PL với VV-2603938'],
      ['2026-12-21', 'VV-2604331', 1, 0, 5, 1147.40, 2.459, false, 0, 0, 0, 0, 0, '↳ Chung PL với VV-2603938'],
      ['2026-12-22', 'VV-2604343', 1, 0, 5, 66.08, 0.148, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-22', 'VV-2604381', 1, 2, 2, 1032.00, 2.303, false, 0, 1, 0, 0, 0, ''],
      ['2026-12-23', 'VV-2602703', 1, 0, 2, 1.56, 0.001, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-23', 'VV-2604082', 1, 1, 1, 91.20, 0.217, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-23', 'VV-2604322', 1, 0, 1, 18.00, 0.038, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-23', 'VV-2604324', 1, 0, 6, 707.48, 1.652, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-23', 'VV-2604325', 1, 0, 4, 3.60, 0.008, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-24', 'VV-2604083', 1, 0, 4, 20.56, 0.045, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-24', 'VV-2604383', 1, 0, 2, 129.20, 0.123, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-24', 'VV-2604398', 1, 0, 3, 193.20, 0.426, false, 0, 0, 0, 0, 0, ''],
      ['2026-12-24', 'VV-2604406', 1, 0, 2, 7.20, 0.014, true, 6, 0, 0, 0, 0, '']
    ];

    const kctcOutgoing = rawKctcOut.map((r, idx) => ({
      id: uid('ko'),
      stt: idx + 1,
      dateOut: r[0],
      invoice: r[1],
      cds: r[2],
      pallet: r[3],
      sku: r[4],
      gw: r[5],
      cbm: r[6],
      hasStevedoring: r[7],
      labelQty: r[8],
      palletKctc: r[9],
      liquidationCds: r[10],
      palletizeQty: r[11],
      serviceChargeUsd: r[12],
      skipLiftOn: r[13].startsWith('↳') && r[1] !== 'VV-2604134',
      mergedNote: r[13]
    }));

    const nishiOutgoing = kctcOutgoing.map((k, idx) => ({
      id: uid('no'),
      stt: idx + 1,
      dateOut: k.dateOut,
      invoice: k.invoice,
      cds: k.cds,
      remark: '',
      pallet: k.pallet,
      drum: 0,
      palletUnpack: 0,
      sku: k.sku,
      gw: k.gw,
      cbm: k.cbm,
      liquidationCds: k.liquidationCds,
      hasStevedoring: k.hasStevedoring,
      serviceChargeUsd: k.serviceChargeUsd,
      labelQty: k.labelQty,
      palletKctc: k.palletKctc,
      palletizeQty: k.pallet,
      customFees: {}
    }));

    return {
      meta: Object.assign({}, DEFAULT_META),
      rates: JSON.parse(JSON.stringify(DEFAULT_RATES)),
      tariffItems: JSON.parse(JSON.stringify(DEFAULT_TARIFF_ITEMS)),
      following: {
        incoming: followingIn,
        outgoing: followingOut,
        palletBalanceByPeriod: {
          '2026-08': 54,
          '2026-09': 40,
          '2026-10': 109,
          '2026-11': 80,
          '2026-12': 62
        }
      },
      kctc: {
        incoming: [],
        outgoing: kctcOutgoing,
        peWrappingRolls: 6,
        storage: {
          openingBalance: 83,
          electricUsd: 0,
          dailyOverrides: {},
          cool20Opening: 0,
          cool5Opening: 0
        }
      },
      nishi: {
        incoming: [],
        outgoing: nishiOutgoing,
        storage: {
          openingBalance: 83,
          dailyOverrides: {},
          cool20Opening: 0,
          cool5Opening: 0
        }
      }
    };
  }

  function createEmptyPeriodBucket(cycleStartMonth, defaultExRate) {
    const parts = String(cycleStartMonth || '2026-11').split('-').map(Number);
    const y = parts[0] || 2026;
    const m = parts[1] || 11;
    const endDate = new Date(y, m, 25);
    const pad = (n) => (n < 10 ? '0' + n : '' + n);
    const endISO = `${endDate.getFullYear()}-${pad(endDate.getMonth() + 1)}-${pad(endDate.getDate())}`;
    const mm = pad(endDate.getMonth() + 1);
    const yyyy = endDate.getFullYear();

    return {
      nishiDebitNo: `DN-${mm}-${yyyy}`,
      nishiDebitDate: endISO,
      kctcDebitNo: `01-DN ${mm}-${yyyy}`,
      kctcDebitDate: endISO,
      nasaDebitNo: `01-DN ${mm}/${yyyy}`,
      nasaDebitDate: endISO,
      exRate: defaultExRate || 26080,
      nasaExRate: defaultExRate || 26080,
      kctc: {
        incoming: [],
        outgoing: [],
        peWrappingRolls: 0,
        storage: { openingBalance: 0, electricUsd: 0, dailyOverrides: {}, cool20Opening: 0, cool5Opening: 0 }
      },
      nasa: {
        local: [],
        incoming: [],
        outgoing: []
      },
      nishi: {
        incoming: [],
        outgoing: [],
        storage: { openingBalance: 0, dailyOverrides: {}, cool20Opening: 0, cool5Opening: 0 }
      }
    };
  }

  function createCustomerFromSingleState(single, opts) {
    const o = opts || {};
    const periodKey = (single.meta && single.meta.cycleStartMonth) || '2026-11';
    const cust = {
      id: o.id || uid('cust'),
      code: o.code || 'NISHI',
      color: o.color || '#1f4e78',
      note: o.note || 'Kho ngoại quan KCTC Nhơn Trạch — Hợp đồng 92',
      createdAt: new Date().toISOString().slice(0, 10),
      meta: Object.assign({}, DEFAULT_META, single.meta || {}),
      rates: JSON.parse(JSON.stringify(single.rates || DEFAULT_RATES)),
      tariffItems: JSON.parse(JSON.stringify(single.tariffItems || DEFAULT_TARIFF_ITEMS)),
      following: JSON.parse(JSON.stringify(single.following || { incoming: [], outgoing: [], palletBalanceByPeriod: {} })),
      periods: {}
    };
    cust.periods[periodKey] = {
      nishiDebitNo: cust.meta.nishiDebitNo,
      nishiDebitDate: cust.meta.nishiDebitDate,
      kctcDebitNo: cust.meta.kctcDebitNo,
      kctcDebitDate: cust.meta.kctcDebitDate,
      exRate: cust.meta.exRate,
      kctc: JSON.parse(JSON.stringify(single.kctc)),
      nishi: JSON.parse(JSON.stringify(single.nishi))
    };
    syncRatesFromTariff(cust);
    return cust;
  }

  function createNewBlankCustomer(opts) {
    const o = opts || {};
    const baseTariff = o.copyTariffFrom
      ? JSON.parse(JSON.stringify(o.copyTariffFrom))
      : JSON.parse(JSON.stringify(DEFAULT_TARIFF_ITEMS));
    const periodKey = o.cycleStartMonth || '2026-11';
    const meta = Object.assign({}, DEFAULT_META, {
      customerName: o.customerName || 'Khách hàng mới',
      customerAddress1: o.customerAddress1 || '',
      customerAddress2: o.customerAddress2 || '',
      customerTelFax: o.customerTelFax || '',
      customerEmail: o.customerEmail || '',
      contractNo: o.contractNo || '',
      contractTitle: o.contractTitle || (`DEBIT OF ${String(o.customerName || 'CUSTOMER').toUpperCase()}`),
      kctcTitle: `DEBIT OF KONOIKE VINA - ${String(o.customerName || 'CUSTOMER').toUpperCase()}`,
      cycleStartMonth: periodKey,
      periodMode: 'cycle',
      exRate: o.exRate || 26080,
      vatRate: o.vatRate !== undefined ? o.vatRate : 8
    });
    const cust = {
      id: uid('cust'),
      code: (o.code || String(o.customerName || 'KH').slice(0, 8)).toUpperCase().replace(/\s+/g, ''),
      color: o.color || '#0284c7',
      note: o.note || '',
      createdAt: new Date().toISOString().slice(0, 10),
      meta,
      rates: JSON.parse(JSON.stringify(DEFAULT_RATES)),
      tariffItems: baseTariff,
      following: { incoming: [], outgoing: [], palletBalanceByPeriod: {} },
      periods: {}
    };
    cust.periods[periodKey] = createEmptyPeriodBucket(periodKey, meta.exRate);
    syncRatesFromTariff(cust);
    return cust;
  }

  function createInitialStore() {
    let nishiCust;
    if (window.KonoikeApp.NishiHistory && typeof window.KonoikeApp.NishiHistory.buildFullNishiCustomer === 'function') {
      nishiCust = window.KonoikeApp.NishiHistory.buildFullNishiCustomer(window.KonoikeApp.Defaults);
    } else {
      const nishiSingle = createSampleData122026();
      nishiCust = createCustomerFromSingleState(nishiSingle, {
        id: 'cust_nishi',
        code: 'NISHI',
        color: '#1f4e78',
        note: 'Nishi Tokyo Chemix • Hợp đồng 92/2026/KCTC NQ'
      });
    }
    const customers = [nishiCust];
    if (window.KonoikeApp.ViKhongHistory && typeof window.KonoikeApp.ViKhongHistory.buildViKhongCustomer === 'function') {
      customers.push(window.KonoikeApp.ViKhongHistory.buildViKhongCustomer());
    }
    return {
      activeView: 'home', // 'home' | 'customer'
      activeCustomerId: nishiCust.id,
      customers
    };
  }

  window.KonoikeApp.Defaults = {
    uid,
    DEFAULT_META,
    DEFAULT_RATES,
    DEFAULT_TARIFF_ITEMS,
    syncRatesFromTariff,
    syncTariffFromRates,
    createSampleData122026,
    createEmptyPeriodBucket,
    createCustomerFromSingleState,
    createNewBlankCustomer,
    createInitialStore
  };
})();
