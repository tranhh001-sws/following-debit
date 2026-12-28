(function () {
  window.KonoikeApp = window.KonoikeApp || {};

  // Dedicated Tariff Items for Vi Khổng (2 Vendors: KCTC [Kho] + NASA [Chứng từ & Trucking] -> Konoike thu Vi Khổng bằng VND)
  const VIKHONG_TARIFF_ITEMS = [
    // OUTGOING
    { id: 'vk_out_customs_in', group: 'outgoing', name: 'Customs In (Xuất giao trực tiếp Vi Khổng)', unit: 'USD / Lô', vendor: 'NASA', kctcPrice: null, nasaPrice: 43, konoikePrice: 50, vkKey: 'outCustomsIn', nasaKey: 'outCustomsIn', note: 'NASA $43 • Konoike $50 (khi End User là Vi Khổng)', isCore: true, enabled: true, calcMode: 'core' },
    { id: 'vk_out_customs_out', group: 'outgoing', name: 'Customs Out (Khai hải quan xuất)', unit: 'USD / Lô', vendor: 'NASA', kctcPrice: null, nasaPrice: 18, konoikePrice: 40, vkKey: 'outCustomsOut', nasaKey: 'outCustomsOut', note: 'NASA $18 • Konoike $40', isCore: true, enabled: true, calcMode: 'core' },
    { id: 'vk_out_liq', group: 'outgoing', name: 'Factory Inbound Customer Liquidation', unit: 'USD / Lô', vendor: 'NASA', kctcPrice: null, nasaPrice: 18, konoikePrice: 20, vkKey: 'outLiquidation', nasaKey: 'outLiquidation', note: 'Thanh lý tờ khai nhập khẩu: NASA $18 • Konoike $20', isCore: true, enabled: true, calcMode: 'core' },
    { id: 'vk_out_do', group: 'outgoing', name: 'DO Charge (Phí chứng từ)', unit: 'USD / Lô', vendor: 'NASA', kctcPrice: null, nasaPrice: 18, konoikePrice: 30, vkKey: 'outDoCharge', nasaKey: 'outDoCharge', note: 'NASA $18 • Konoike $30', isCore: true, enabled: true, calcMode: 'core' },
    { id: 'vk_out_owner', group: 'outgoing', name: 'Ownership Transfer / Name Change', unit: 'USD / Lô', vendor: 'NASA', kctcPrice: null, nasaPrice: 28, konoikePrice: 40, vkKey: 'outOwnership', nasaKey: 'outOwnership', note: 'Chuyển quyền sở hữu: NASA $28 • Konoike $40', isCore: true, enabled: true, calcMode: 'core' },
    { id: 'vk_out_pack', group: 'outgoing', name: 'Packaging Fee (Đóng kiện / Palletize)', unit: 'USD / Pallet', vendor: 'KCTC', kctcPrice: 4.6, nasaPrice: null, konoikePrice: 10, vkKey: 'outPackaging', kctcKey: 'outPackaging', note: 'KCTC $4.6/PL • Konoike $10/PL (× Tổng PL xuất)', isCore: true, enabled: true, calcMode: 'core' },
    { id: 'vk_out_sort', group: 'outgoing', name: 'Sorting and Picking (Soạn hàng)', unit: 'USD / Line', vendor: 'KCTC', kctcPrice: 1, nasaPrice: null, konoikePrice: 2, vkKey: 'outSorting', kctcKey: 'outSorting', note: 'KCTC $1/SKU • Konoike $2/SKU', isCore: true, enabled: true, calcMode: 'core' },
    { id: 'vk_out_lifton', group: 'outgoing', name: 'Lift on (Phí nâng)', unit: 'USD / CBM', vendor: 'KCTC', kctcPrice: 2.5, nasaPrice: null, konoikePrice: 3, vkKey: 'outLiftOnCbm', kctcKey: 'outLiftOnCbm', note: 'KCTC $2.5/CBM • Konoike $3/CBM (Min $30)', isCore: true, enabled: true, calcMode: 'core' },
    { id: 'vk_out_lifton_min', group: 'outgoing', name: 'Lift on Min Charge (Konoike)', unit: 'USD / Lô', vendor: 'KCTC', kctcPrice: null, nasaPrice: null, konoikePrice: 30, vkKey: 'outLiftOnMin', note: 'Mức sàn tối thiểu $30/lô', isCore: true, enabled: true, calcMode: 'core' },
    { id: 'vk_out_plchg', group: 'outgoing', name: 'Pallet Charge (Pallet kho cấp)', unit: 'USD / Pallet', vendor: 'KCTC', kctcPrice: 7, nasaPrice: null, konoikePrice: 10, vkKey: 'outPalletCharge', kctcKey: 'outPalletCharge', note: 'KCTC $7/PL • Konoike $10/PL (× SL PL thêm)', isCore: true, enabled: true, calcMode: 'core' },
    { id: 'vk_out_ext', group: 'outgoing', name: 'Extension Contract / Gia hạn TK', unit: 'USD / Lô', vendor: 'KCTC', kctcPrice: 57.58, nasaPrice: null, konoikePrice: 65, vkKey: 'outExtension', note: 'KCTC 1,500,000₫/TK • Konoike $65/lô', isCore: true, enabled: true, calcMode: 'core' },

    // INCOMING
    { id: 'vk_in_unload20', group: 'incoming', name: "Unloading Container 20'", unit: "USD / Cont 20'", vendor: 'KCTC', kctcPrice: 50, nasaPrice: null, konoikePrice: 60, vkKey: 'inUnload20', kctcKey: 'inUnload20', note: 'Dỡ hàng cont 20ft: KCTC $50 • Konoike $60', isCore: true, enabled: true, calcMode: 'core' },
    { id: 'vk_in_unload40', group: 'incoming', name: "Unloading Container 40'", unit: "USD / Cont 40'", vendor: 'KCTC', kctcPrice: 70, nasaPrice: null, konoikePrice: 80, vkKey: 'inUnload40', kctcKey: 'inUnload40', note: 'Dỡ hàng cont 40ft: KCTC $70 • Konoike $80', isCore: true, enabled: true, calcMode: 'core' },
    { id: 'vk_in_customs', group: 'incoming', name: 'Customs In (Khai HQ nhập KNQ)', unit: 'USD / CDS', vendor: 'NASA', kctcPrice: null, nasaPrice: 43, konoikePrice: 50, vkKey: 'inCustoms', nasaKey: 'inCustoms', note: 'NASA $43 • Konoike $50', isCore: true, enabled: true, calcMode: 'core' },
    { id: 'vk_in_handling', group: 'incoming', name: 'Handling (Phí xử lý lô nhập)', unit: 'USD / Shipment', vendor: 'NASA', kctcPrice: null, nasaPrice: 10, konoikePrice: 10, vkKey: 'inHandling', nasaKey: 'inHandling', note: 'NASA $10 • Konoike $10', isCore: true, enabled: true, calcMode: 'core' },
    { id: 'vk_in_truck20', group: 'incoming', name: "Trucking Cont 20' (Cảng → KCTC)", unit: "USD / Cont 20'", vendor: 'NASA', kctcPrice: null, nasaPrice: 122, konoikePrice: 140, vkKey: 'inTruck20', nasaKey: 'inTruck20', note: 'Chưa gồm phụ phí trả rỗng +12$/+15$ & 15% fuel', isCore: true, enabled: true, calcMode: 'core' },

    // STORAGE
    { id: 'vk_st_month', group: 'storage', name: 'Normal / DG WH Storage (Theo Pallet/Tháng)', unit: 'USD / PL / Tháng', vendor: 'KCTC', kctcPrice: 4.8, nasaPrice: null, konoikePrice: 5.0, vkKey: 'storagePerPlMonth', kctcKey: 'storagePerPlMonth', note: 'KCTC $4.8/PL/tháng ($0.15–$0.16/ngày) • Konoike $5/PL/tháng ($0.16/ngày)', isCore: true, enabled: true, calcMode: 'core' },
    { id: 'vk_st_mgmt', group: 'storage', name: 'WH Management Fee', unit: '% trên Storage', vendor: 'KCTC', kctcPrice: 10, nasaPrice: null, konoikePrice: 15, vkKey: 'storageMgmtPct', kctcKey: 'storageMgmtPct', note: 'KCTC 10% • Konoike 15%', isCore: true, enabled: true, calcMode: 'core' }
  ];

  const VIKHONG_RATES = {
    kctc: {
      inUnload20: 50,
      inUnload40: 70,
      inUnloadLcl: 2.5,
      inStevedoring: 2.5,
      inPeWrap: 2,
      outPackaging: 4.6,
      outSorting: 1,
      outLiftOnCbm: 2.5,
      outPalletCharge: 7,
      outStevedoring: 2.5,
      outExtVnd: 1500000,
      storagePerPlMonth: 4.8,
      storageMgmtPct: 10
    },
    nasa: {
      inCustoms: 43,
      inHandling: 10,
      inTruck20: 122,
      inTruck40: 126,
      outCustomsOut: 18,
      outCustomsIn: 43,
      outCustomsOla: 43,
      outLiquidation: 18,
      outDoCharge: 18,
      outOwnership: 28
    },
    konoike: {
      inUnload20: 60,
      inUnload40: 80,
      inCustoms: 50,
      inHandling: 10,
      inStevedoring: 3,
      inPeWrap: 3,
      inTruck20: 140,
      inTruck40: 145,
      outCustomsOut: 40,
      outCustomsIn: 50,
      outCustomsOla: 50,
      outLiquidation: 20,
      outDoCharge: 30,
      outOwnership: 40,
      outLiquidationBwh: 20,
      outPackaging: 10,
      outSorting: 2,
      outLiftOnCbm: 3,
      outLiftOnMin: 30,
      outPalletCharge: 10,
      outServiceCharge: 50,
      outExtension: 65,
      storagePerPlMonth: 5.0,
      storageMgmtPct: 15
    }
  };

  function buildFollowingIncoming() {
    return [
      { id: 'vk_fi_01', lotCode: 'VK-0926-01', dateIn: '2026-08-29', invoice: 'TH2026081401', blNo: 'MEDUAAP34758', contractNo: '28/2026/KCTC NQ', cdsNo: '108574293660', cont20: 1, cont40: 0, palletIn: 8, kgs: 12160, cbm: 24.00, remark: 'SPITC → KCTC Nhơn Trạch | Xe 50H-21646', status: 'Đã nhập kho', note: 'KCTC ghi Inv: 2026081401' },
      { id: 'vk_fi_02', lotCode: 'VK-1026-01', dateIn: '2026-10-19', invoice: 'YR-DL2026082715-01', blNo: 'HKGCB26002747', contractNo: '28/2026/KCTC NQ', cdsNo: '108726910830', cont20: 1, cont40: 0, palletIn: 10, kgs: 10500, cbm: 28.00, remark: 'Hạ G-Fortune Đồng An → KCTC Nhơn Trạch | Xe 50E-75950', status: 'Đã nhập kho', note: '480 Carton' }
    ];
  }

  function buildFollowingOutgoing() {
    // [dateOut, invoice, endUser, cdsOut, plOut, plPack, plKctc, sku, gw, cbm, truckNo, note]
    const raw = [
      // T09/2026 (6 D/Os)
      ['2026-08-27', 'VK-US20260821', 'THUẬN ÍCH', '108569295550', 0, 2, 2, 2, 1040, 1.785, '', '2 PL kho KCTC'],
      ['2026-08-28', 'YRVK26082026', 'VI KHỔNG', '108572256220', 3, 3, 0, 1, 4040, 5.544, '72H-05019', 'Trucking 5T/8T → Vi Khổng Bình Dương'],
      ['2026-09-09', 'VKPY03092026', 'PHƯỚC Ý', '108601579810', 7, 7, 0, 4, 8100, 14.240, '', ''],
      ['2026-09-09', 'VKCB04092026', 'CYBER LINK', '108606484600', 1, 1, 0, 1, 520, 0.990, '', 'KCTC ghi 0 PL / 0.89 CBM'],
      ['2026-09-10', 'VK-US20260908', 'THUẬN ÍCH', '108606506410', 2, 2, 0, 2, 2040, 3.570, '', ''],
      ['2026-09-22', 'VK-VT18092026', 'VĨNH TỶ', '108644577750', 3, 3, 0, 3, 3240, 6.540, '72H-09109', 'Trucking 3.5T → KCN Bình Minh, Vĩnh Long'],
      // T10/2026 (5 D/Os)
      ['2026-09-26', 'VKCB21082026', 'CYBER LINK', '', 0, 0, 0, 0, 0, 0, '', 'Chứng từ DO + Chuyển quyền sở hữu (lô 22/08)'],
      ['2026-10-09', 'VKPY28092026', 'CHINLI MỸ PHƯỚC', '108691450120', 1, 1, 0, 1, 1020, 2.180, '50H-82078', 'Trucking 1.7T/1.9T → KCN Mỹ Phước 2'],
      ['2026-10-20', 'VKPY12102026', 'PHƯỚC Ý', '108727060850', 2, 3, 1, 1, 2180, 4.356, '72H-07901', '1 PL kho KCTC • Ghép xe 5T → Vi Khổng BD'],
      ['2026-10-20', 'VKCL12102026', 'CHINLI MỸ PHƯỚC', '108733190640', 1, 1, 0, 1, 1020, 2.180, '72H-07901', 'Gia hạn TK 107622679140 • Ghép xe 5T'],
      ['2026-10-20', 'VKCB13102026', 'CYBER LINK', '108732002630', 1, 1, 0, 1, 870, 2.178, '72H-07901', 'Ghép xe 5T → Vi Khổng BD'],
      // T11/2026 (5 D/Os)
      ['2026-11-04', 'YRVK21102026', 'VI KHỔNG', '', 5, 5, 0, 1, 4360, 10.890, '50E-902.53', 'Trucking 8T → Vi Khổng Thủ Dầu Một'],
      ['2026-11-04', 'YRVK26102026', 'VI KHỔNG', '', 6, 6, 0, 1, 6125, 17.424, '72H-079.01', 'Trucking 8T → Vi Khổng Thủ Dầu Một'],
      ['2026-11-16', 'VK-VT13112026', 'VĨNH TỶ', '', 1, 1, 0, 1, 695, 2.180, '', ''],
      ['2026-11-17', 'VK-TI20261112', 'THUẬN ÍCH', '', 1, 1, 0, 2, 1040, 1.785, '', ''],
      ['2026-11-23', 'VK-VT19112026', 'VĨNH TỶ', '', 2, 3, 1, 1, 3045, 6.540, '72H-091.09', '1 PL kho KCTC • Trucking 3.5T → Vĩnh Long'],
      // T12/2026 (4 D/Os)
      ['2026-11-26', 'VKCB23112026', 'CYBER LINK', '108850939630', 1, 1, 0, 1, 656, 2.178, '', ''],
      ['2026-12-03', 'VKCL01122026', 'CHINLI MỸ PHƯỚC', '108877492620', 2, 3, 1, 2, 3027, 6.540, '', '1 PL kho KCTC'],
      ['2026-12-21', 'YRVK14122026', 'VI KHỔNG', '108924320040', 2, 3, 1, 3, 3850, 8.720, '', '1 PL kho KCTC • Customs In'],
      ['2026-12-21', 'VKPY15122026', 'PHƯỚC Ý', '108930846360', 1, 2, 1, 1, 1093, 4.356, '', '1 PL kho KCTC']
    ];
    return raw.map((r, i) => ({
      id: 'vk_fo_' + (i + 1),
      stt: i + 1,
      dateOut: r[0],
      invoice: r[1],
      relatedLot: '',
      cdsOut: r[3],
      palletFull: r[4],
      palletKctc: r[6],
      sku: r[7],
      gw: r[8],
      cbm: r[9],
      packages: r[5],
      unit: 'PL',
      truckNo: r[10],
      deliveryPoint: r[2],
      status: 'Done',
      note: r[11]
    }));
  }

  function getAllFourPeriods() {
    return {
      // ==================== KỲ T09/2026 (26/08 -> 25/09/2026) ====================
      '2026-08': {
        nishiDebitNo: 'DN 235/KCTC/26',
        nishiDebitDate: '2026-09-25',
        kctcDebitNo: '01-DN 09-2026',
        kctcDebitDate: '2026-09-26',
        nasaDebitNo: '01-DN 09/2026',
        nasaDebitDate: '2026-09-25',
        exRate: 26170,
        nasaExRate: 26180,
        kctc: {
          incoming: [
            { id: 'vkk_in_09_1', dateIn: '2026-08-29', invoice: '2026081401', blNo: 'MEDUAAP34758', cdsNo: '108574293660', contractNo: '28/2026/KCTC NQ', pallet: 8, cont20: 1, cont40: 0, ton: 12.16, cbm: 24.00, hasStevedoring: false, pePallet: 0, remark: 'CQ1I/2604751' }
          ],
          outgoing: [
            { id: 'vkk_out_09_1', dateOut: '2026-08-27', endUser: 'THUẬN ÍCH', invoice: 'VK-US20260821', pallet: 0, packPallet: 2, cds: 1, sku: 2, ton: 1.04, cbm: 1.785, extVnd: 0, serviceVnd: 0, hasStevedoring: false, remark: 'CQ1I/2604752' },
            { id: 'vkk_out_09_2', dateOut: '2026-08-28', endUser: 'VI KHỔNG', invoice: 'YRVK26082026', pallet: 3, packPallet: 3, cds: 1, sku: 1, ton: 4.04, cbm: 5.544, extVnd: 0, serviceVnd: 0, hasStevedoring: false, remark: 'CQ1I/2604753' },
            { id: 'vkk_out_09_3', dateOut: '2026-09-09', endUser: 'PHƯỚC Ý', invoice: 'VKPY03092026', pallet: 7, packPallet: 7, cds: 1, sku: 4, ton: 8.10, cbm: 14.240, extVnd: 0, serviceVnd: 0, hasStevedoring: false, remark: 'CQ1I/2604754' },
            { id: 'vkk_out_09_4', dateOut: '2026-09-09', endUser: 'CYBER LINK', invoice: 'VKCB04092026', pallet: 0, packPallet: 0, cds: 1, sku: 1, ton: 0.52, cbm: 0.890, extVnd: 0, serviceVnd: 0, hasStevedoring: false, remark: 'CQ1I/2604755' },
            { id: 'vkk_out_09_5', dateOut: '2026-09-10', endUser: 'THUẬN ÍCH', invoice: 'VK-US20260908', pallet: 2, packPallet: 2, cds: 1, sku: 2, ton: 2.04, cbm: 3.570, extVnd: 0, serviceVnd: 0, hasStevedoring: false, remark: 'CQ1I/2604756' },
            { id: 'vkk_out_09_6', dateOut: '2026-09-22', endUser: 'VĨNH TỶ', invoice: 'VK-VT18092026', pallet: 3, packPallet: 3, cds: 1, sku: 3, ton: 3.24, cbm: 6.540, extVnd: 0, serviceVnd: 0, hasStevedoring: false, remark: 'CQ1I/2604757' }
          ],
          peWrappingRolls: 0,
          storage: { mode: 'per_pallet_day', palletDayRate: 0.15, overrideUsd: 103.05, openingBalance: 23, electricUsd: 0, dailyOverrides: {} }
        },
        nasa: {
          local: [
            { id: 'vkn_loc_09_1', dateIn: '2026-08-27', invoice: '2026081401', blNo: 'MEDUAAP34758', cdsNo: '108574293660', pallet: 8, cont20: 1, cont40: 0, ton: 12.16, infraVnd: 0, liftOffVnd: 805500, liftOnImoVnd: 473148, localChargeVnd: 4554756, otherVnd: 0, remark: 'CQ1I/2604758' }
          ],
          incoming: [
            { id: 'vkn_in_09_1', dateIn: '2026-08-27', invoice: '2026081401', blNo: 'MEDUAAP34758', cdsNo: '108574293660', cont20: 1, cont40: 0, hasCustomsIn: true, hasHandling: true, transportVnd: 3978954, route: 'SPITC → KCTC Nhơn Trạch (122$×1.15 + 266k×1.15)', truckNo: '50H-21646', remark: 'CQ1I/2604759' }
          ],
          outgoing: [
            { id: 'vkn_out_09_1', dateOut: '2026-08-27', endUser: 'THUẬN ÍCH', invoice: 'VK-US20260821', cdsNo: '108569295550', hasCustomsIn: false, hasCustomsOut: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, transportVnd: 0, route: '', truckNo: '', remark: 'CQ1I/2604760' },
            { id: 'vkn_out_09_2', dateOut: '2026-08-28', endUser: 'VI KHỔNG', invoice: 'YRVK26082026', cdsNo: '108572256220', hasCustomsIn: true, hasCustomsOut: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: false, transportVnd: 3664664, route: 'KCTC → Thủ Dầu Một (5T: 102$×1.15 + 593,750)', truckNo: '72H-05019', remark: 'CQ1I/2604761' },
            { id: 'vkn_out_09_3', dateOut: '2026-09-09', endUser: 'PHƯỚC Ý', invoice: 'VKPY03092026', cdsNo: '108601579810', hasCustomsIn: false, hasCustomsOut: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, transportVnd: 0, route: '', truckNo: '', remark: 'CQ1I/2604762' },
            { id: 'vkn_out_09_4', dateOut: '2026-09-09', endUser: 'CYBER LINK', invoice: 'VKCB04092026', cdsNo: '108606484600', hasCustomsIn: false, hasCustomsOut: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, transportVnd: 0, route: '', truckNo: '', remark: 'CQ1I/2604763' },
            { id: 'vkn_out_09_5', dateOut: '2026-09-10', endUser: 'THUẬN ÍCH', invoice: 'VK-US20260908', cdsNo: '108606506410', hasCustomsIn: false, hasCustomsOut: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, transportVnd: 0, route: '', truckNo: '', remark: 'CQ1I/2604764' },
            { id: 'vkn_out_09_6', dateOut: '2026-09-22', endUser: 'VĨNH TỶ', invoice: 'VK-VT18092026', cdsNo: '108644577750', hasCustomsIn: false, hasCustomsOut: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, transportVnd: 4748516, route: 'KCTC → KCN Bình Minh, Vĩnh Long (3.5T: 138$×1.15 + 593,750)', truckNo: '72H-09109', remark: 'CQ1I/2604765' }
          ]
        },
        nishi: {
          incoming: [
            { id: 'vkc_in_09_1', dateIn: '2026-08-29', invoice: 'TH2026081401', blNo: 'MEDUAAP34758', cdsNo: '108574293660', contractNo: '28/2026/KCTC NQ', pallet: 8, cont20: 1, cont40: 0, ton: 12.16, cbm: 24.00, hasCustomsIn: true, hasHandling: true, infraVnd: 0, liftOffVnd: 805500, liftOnImoVnd: 473148, localChargeVnd: 4554756, transportVnd: 4664803, truckNo: '50H-21646', remark: 'DQ1I/2603116' }
          ],
          outgoing: [
            { id: 'vkc_out_09_1', dateOut: '2026-08-27', endUser: 'THUẬN ÍCH', invoice: 'VK-US20260821', pallet: 0, packPallet: 2, palletKctc: 2, cds: 1, sku: 2, ton: 1.04, cbm: 1.785, hasCustomsOut: false, hasCustomsIn: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, hasExtension: false, serviceVnd: 0, transportVnd: 0, truckNo: '', remark: 'DQ1I/2603123' },
            { id: 'vkc_out_09_2', dateOut: '2026-08-28', endUser: 'VI KHỔNG', invoice: 'YRVK26082026', pallet: 3, packPallet: 3, palletKctc: 0, cds: 1, sku: 1, ton: 4.04, cbm: 5.544, hasCustomsOut: false, hasCustomsIn: true, hasLiquidation: true, hasDoCharge: true, hasOwnership: false, hasExtension: false, serviceVnd: 0, transportVnd: 3912415, truckNo: '72H-05019', remark: '8T Thủ Dầu Một (130$×1.15) • DQ1I/2603132' },
            { id: 'vkc_out_09_3', dateOut: '2026-09-09', endUser: 'PHƯỚC Ý', invoice: 'VKPY03092026', pallet: 7, packPallet: 7, palletKctc: 0, cds: 1, sku: 4, ton: 8.10, cbm: 14.240, hasCustomsOut: false, hasCustomsIn: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, hasExtension: false, serviceVnd: 0, transportVnd: 0, truckNo: '', remark: 'DQ1I/2603133' },
            { id: 'vkc_out_09_4', dateOut: '2026-09-09', endUser: 'CYBER LINK', invoice: 'VKCB04092026', pallet: 1, packPallet: 1, palletKctc: 0, cds: 1, sku: 1, ton: 0.52, cbm: 0.990, hasCustomsOut: false, hasCustomsIn: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, hasExtension: false, serviceVnd: 0, transportVnd: 0, truckNo: '', remark: 'DQ1I/2603136' },
            { id: 'vkc_out_09_5', dateOut: '2026-09-10', endUser: 'THUẬN ÍCH', invoice: 'VK-US20260908', pallet: 2, packPallet: 2, palletKctc: 0, cds: 1, sku: 2, ton: 2.04, cbm: 3.570, hasCustomsOut: false, hasCustomsIn: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, hasExtension: false, serviceVnd: 0, transportVnd: 0, truckNo: '', remark: 'DQ1I/2603138' },
            { id: 'vkc_out_09_6', dateOut: '2026-09-22', endUser: 'VĨNH TỶ', invoice: 'VK-VT18092026', pallet: 3, packPallet: 3, palletKctc: 0, cds: 1, sku: 3, ton: 3.24, cbm: 6.540, hasCustomsOut: false, hasCustomsIn: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, hasExtension: false, serviceVnd: 0, transportVnd: 4867620, truckNo: '72H-09109', remark: '3.5T Vĩnh Long (155$×1.2) • DQ1I/2603144' }
          ],
          storage: { mode: 'per_pallet_day', palletDayRate: 0.16, minChargeUsd: 0, overrideUsd: 109.92, openingBalance: 23, dailyOverrides: { '2026-09-09': { out: 7 } } }
        }
      },

      // ==================== KỲ T10/2026 (26/09 -> 25/10/2026) ====================
      '2026-09': {
        nishiDebitNo: 'DN 257/KCTC/26',
        nishiDebitDate: '2026-10-25',
        kctcDebitNo: '01-DN 10-2026',
        kctcDebitDate: '2026-10-26',
        nasaDebitNo: '01-DN 10/2026',
        nasaDebitDate: '2026-10-25',
        exRate: 26050,
        nasaExRate: 26020,
        kctc: {
          incoming: [
            { id: 'vkk_in_10_1', dateIn: '2026-10-19', invoice: 'YR-DL2026082715-01', blNo: 'HKGCB26002747', cdsNo: '108726910830', contractNo: '28/2026/KCTC NQ', pallet: 10, cont20: 1, cont40: 0, ton: 10.50, cbm: 28.00, hasStevedoring: false, pePallet: 0, remark: 'CQ1I/2605317' }
          ],
          outgoing: [
            { id: 'vkk_out_10_1', dateOut: '2026-10-09', endUser: 'MỸ PHƯỚC', invoice: 'VKPY28092026', pallet: 1, packPallet: 1, cds: 1, sku: 1, ton: 1.02, cbm: 2.180, extVnd: 0, serviceVnd: 0, hasStevedoring: false, remark: 'CQ1I/2605318' },
            { id: 'vkk_out_10_2', dateOut: '2026-10-20', endUser: 'MỸ PHƯỚC', invoice: 'VKCL12102026', pallet: 1, packPallet: 1, cds: 1, sku: 1, ton: 1.02, cbm: 2.180, extVnd: 1500000, serviceVnd: 0, hasStevedoring: false, remark: 'Gia hạn TK 107622679140 • CQ1I/2605319' },
            { id: 'vkk_out_10_3', dateOut: '2026-10-20', endUser: 'CYBER LINK', invoice: 'VKCB13102026', pallet: 1, packPallet: 1, cds: 1, sku: 1, ton: 0.87, cbm: 2.178, extVnd: 0, serviceVnd: 0, hasStevedoring: false, remark: 'VKCB13102026' },
            { id: 'vkk_out_10_4', dateOut: '2026-10-20', endUser: 'PHƯỚC Ý', invoice: 'VKPY12102026', pallet: 2, packPallet: 3, cds: 1, sku: 1, ton: 2.18, cbm: 4.356, extVnd: 0, serviceVnd: 0, hasStevedoring: false, remark: 'CQ1I/2605321' }
          ],
          peWrappingRolls: 0,
          storage: { mode: 'per_pallet_day', palletDayRate: 0.16, overrideUsd: 81.44, openingBalance: 16, electricUsd: 0, dailyOverrides: {} }
        },
        nasa: {
          local: [
            { id: 'vkn_loc_10_1', dateIn: '2026-10-16', invoice: 'YR-DL2026082715-01', blNo: 'HKGCB26002747', cdsNo: '108726910830', pallet: 10, cont20: 1, cont40: 0, ton: 10.50, infraVnd: 0, liftOffVnd: 1217593, liftOnImoVnd: 1796200, localChargeVnd: 6750000, otherVnd: 0, remark: 'CQ1I/2605323' }
          ],
          incoming: [
            { id: 'vkn_in_10_1', dateIn: '2026-10-16', invoice: 'YR-DL2026082715-01', blNo: 'HKGCB26002747', cdsNo: '108726910830', cont20: 1, cont40: 0, hasCustomsIn: true, hasHandling: true, transportVnd: 4009682, route: 'ICD Nhơn Trạch → KCTC, hạ G-Fortune Đồng An (134$×1.15)', truckNo: '50E-75950', remark: 'CQ1I/2605324' }
          ],
          outgoing: [
            { id: 'vkn_out_10_1', dateOut: '2026-09-26', endUser: 'CYBERLINK', invoice: 'VKCB21082026', cdsNo: '', hasCustomsIn: false, hasCustomsOut: false, hasLiquidation: false, hasDoCharge: true, hasOwnership: true, transportVnd: 0, route: '', truckNo: '', remark: 'CQ1I/2605325' },
            { id: 'vkn_out_10_2', dateOut: '2026-10-09', endUser: 'CHINLI', invoice: 'VKPY28092026', cdsNo: '108691450120', hasCustomsIn: false, hasCustomsOut: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, transportVnd: 2130534, route: 'KCTC → KCN Mỹ Phước 2 (1.7T: 58$×1.15 + 395,000)', truckNo: '50H-82078', remark: 'CQ1I/2605326' },
            { id: 'vkn_out_10_3', dateOut: '2026-10-20', endUser: 'CYBERLINK', invoice: 'VKCB13102026', cdsNo: '108732002630', hasCustomsIn: false, hasCustomsOut: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, transportVnd: 1149049, route: 'Ghép xe 5T → Vi Khổng BD (1/3 chuyến)', truckNo: '72H-07901', remark: 'CQ1I/2605327' },
            { id: 'vkn_out_10_4', dateOut: '2026-10-20', endUser: 'PHƯỚC Ý', invoice: 'VKPY12102026', cdsNo: '108727060850', hasCustomsIn: false, hasCustomsOut: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, transportVnd: 1149048, route: 'Ghép xe 5T → Vi Khổng BD (1/3 chuyến)', truckNo: '72H-07901', remark: 'CQ1I/2605328' },
            { id: 'vkn_out_10_5', dateOut: '2026-10-20', endUser: 'CHINLI', invoice: 'VKCL12102026', cdsNo: '108733190640', hasCustomsIn: false, hasCustomsOut: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, transportVnd: 1149049, route: 'Ghép xe 5T → Vi Khổng BD (1/3 chuyến)', truckNo: '72H-07901', remark: 'CQ1I/2605329' }
          ]
        },
        nishi: {
          incoming: [
            { id: 'vkc_in_10_1', dateIn: '2026-10-19', invoice: 'YR-DL2026082715', blNo: 'HKGCB26002747', cdsNo: '108726910830', contractNo: '28/2026/KCTC NQ', pallet: 10, cont20: 1, cont40: 0, ton: 10.50, cbm: 28.00, hasCustomsIn: true, hasHandling: true, infraVnd: 0, liftOffVnd: 1217593, liftOnImoVnd: 1796200, localChargeVnd: 6750000, transportVnd: 4643413, truckNo: '50E 759.50', remark: 'DQ1I/2603513' }
          ],
          outgoing: [
            { id: 'vkc_out_10_1', dateOut: '2026-09-26', endUser: 'CYBER LINK', invoice: 'VKCB21082026', pallet: 0, packPallet: 0, palletKctc: 0, cds: 0, sku: 0, ton: 0, cbm: 0, hasCustomsOut: false, hasCustomsIn: false, hasLiquidation: false, hasDoCharge: true, hasOwnership: true, hasExtension: false, skipLiftOn: true, serviceVnd: 0, transportVnd: 0, truckNo: '', remark: 'Ngày gốc 22/08 • DQ1I/2603514' },
            { id: 'vkc_out_10_2', dateOut: '2026-10-09', endUser: 'CHINLI', invoice: 'VKPY28092026', pallet: 1, packPallet: 1, palletKctc: 0, cds: 1, sku: 1, ton: 1.02, cbm: 2.180, hasCustomsOut: false, hasCustomsIn: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, hasExtension: false, serviceVnd: 0, transportVnd: 2246813, truckNo: '50H-82078', remark: '1.7T Mỹ Phước (75$×1.15) • DQ1I/2603516' },
            { id: 'vkc_out_10_3', dateOut: '2026-10-20', endUser: 'PHƯỚC Ý', invoice: 'VKPY12102026', pallet: 2, packPallet: 3, palletKctc: 1, cds: 1, sku: 1, ton: 2.18, cbm: 4.356, hasCustomsOut: false, hasCustomsIn: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, hasExtension: false, serviceVnd: 0, transportVnd: 3654815, truckNo: '72H-07901', remark: '5T Thủ Dầu Một (122$×1.15) • DQ1I/2603518' },
            { id: 'vkc_out_10_4', dateOut: '2026-10-20', endUser: 'CHINLI', invoice: 'VKCL12102026', pallet: 1, packPallet: 1, palletKctc: 0, cds: 1, sku: 1, ton: 1.02, cbm: 2.180, hasCustomsOut: false, hasCustomsIn: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, hasExtension: true, serviceVnd: 0, transportVnd: 0, truckNo: '72H-07901', remark: 'Gia hạn HĐ $65 • DQ1I/2603519' },
            { id: 'vkc_out_10_5', dateOut: '2026-10-20', endUser: 'CYBER LINK', invoice: 'VKCB13102026', pallet: 1, packPallet: 1, palletKctc: 0, cds: 1, sku: 1, ton: 0.87, cbm: 2.178, hasCustomsOut: false, hasCustomsIn: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, hasExtension: false, serviceVnd: 0, transportVnd: 0, truckNo: '72H-07901', remark: 'DQ1I/2603520' }
          ],
          storage: { mode: 'per_pallet_day', palletDayRate: 0.16, minChargeUsd: 0, overrideUsd: 81.44, openingBalance: 16, dailyOverrides: {} }
        }
      },

      // ==================== KỲ T11/2026 (26/10 -> 25/11/2026) ====================
      '2026-10': {
        nishiDebitNo: 'DN 277/KCTC/26',
        nishiDebitDate: '2026-11-25',
        kctcDebitNo: '01-DN 11-2026',
        kctcDebitDate: '2026-11-25',
        nasaDebitNo: '01-DN 11/2026',
        nasaDebitDate: '2026-11-25',
        exRate: 25970,
        nasaExRate: 25970,
        kctc: {
          incoming: [],
          outgoing: [
            { id: 'vkk_out_11_1', dateOut: '2026-11-04', endUser: 'VI KHỔNG', invoice: 'YRVK26102026', pallet: 6, packPallet: 6, cds: 1, sku: 1, ton: 6.125, cbm: 17.424, extVnd: 0, serviceVnd: 0, hasStevedoring: false, remark: 'CQ1I/2605598' },
            { id: 'vkk_out_11_2', dateOut: '2026-11-04', endUser: 'VI KHỔNG', invoice: 'YRVK21102026', pallet: 5, packPallet: 5, cds: 1, sku: 1, ton: 4.360, cbm: 10.890, extVnd: 0, serviceVnd: 0, hasStevedoring: false, remark: 'CQ1I/2605600' },
            { id: 'vkk_out_11_3', dateOut: '2026-11-16', endUser: 'VĨNH TỶ', invoice: 'VK-VT13112026', pallet: 1, packPallet: 1, cds: 1, sku: 1, ton: 0.695, cbm: 2.180, extVnd: 0, serviceVnd: 0, hasStevedoring: false, remark: 'CQ1I/2605602' },
            { id: 'vkk_out_11_4', dateOut: '2026-11-17', endUser: 'THUẬN ÍCH', invoice: 'VK-TI20261112', pallet: 1, packPallet: 1, cds: 1, sku: 2, ton: 1.040, cbm: 1.785, extVnd: 0, serviceVnd: 0, hasStevedoring: false, remark: 'CQ1I/2605603' },
            { id: 'vkk_out_11_5', dateOut: '2026-11-23', endUser: 'VĨNH TỶ', invoice: 'VK-VT19112026', pallet: 2, packPallet: 3, cds: 1, sku: 1, ton: 3.045, cbm: 6.540, extVnd: 0, serviceVnd: 0, hasStevedoring: false, remark: 'CQ1I/2605605' }
          ],
          peWrappingRolls: 0,
          storage: { mode: 'per_pallet_day', palletDayRate: 0.155, overrideUsd: 59.46, openingBalance: 21, electricUsd: 0, dailyOverrides: {} }
        },
        nasa: {
          local: [],
          incoming: [],
          outgoing: [] // Chưa gửi file NASA T11/2026 — có thể Import thêm sau!
        },
        nishi: {
          incoming: [],
          outgoing: [
            { id: 'vkc_out_11_1', dateOut: '2026-11-04', endUser: 'VI KHỔNG', invoice: 'YRVK21102026', pallet: 5, packPallet: 5, palletKctc: 0, cds: 1, sku: 1, ton: 4.360, cbm: 10.890, hasCustomsOut: false, hasCustomsIn: true, hasLiquidation: true, hasDoCharge: true, hasOwnership: false, hasExtension: false, serviceVnd: 0, transportVnd: 3882515, truckNo: '50E 902.53', remark: '8T Thủ Dầu Một (130$×1.15) • DQ1I/2603772' },
            { id: 'vkc_out_11_2', dateOut: '2026-11-04', endUser: 'VI KHỔNG', invoice: 'YRVK26102026', pallet: 6, packPallet: 6, palletKctc: 0, cds: 1, sku: 1, ton: 6.125, cbm: 17.424, hasCustomsOut: false, hasCustomsIn: true, hasLiquidation: true, hasDoCharge: true, hasOwnership: false, hasExtension: false, serviceVnd: 0, transportVnd: 3882515, truckNo: '72H 079.01', remark: '8T Thủ Dầu Một (130$×1.15) • DQ1I/2603775' },
            { id: 'vkc_out_11_3', dateOut: '2026-11-16', endUser: 'VĨNH TỶ', invoice: 'VK-VT13112026', pallet: 1, packPallet: 1, palletKctc: 0, cds: 1, sku: 1, ton: 0.695, cbm: 2.180, hasCustomsOut: false, hasCustomsIn: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, hasExtension: false, serviceVnd: 0, transportVnd: 0, truckNo: '', remark: 'DQ1I/2603777' },
            { id: 'vkc_out_11_4', dateOut: '2026-11-17', endUser: 'THUẬN ÍCH', invoice: 'VK-TI20261112', pallet: 1, packPallet: 1, palletKctc: 0, cds: 1, sku: 2, ton: 1.040, cbm: 1.785, hasCustomsOut: false, hasCustomsIn: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, hasExtension: false, serviceVnd: 0, transportVnd: 0, truckNo: '', remark: 'DQ1I/2603779' },
            { id: 'vkc_out_11_5', dateOut: '2026-11-23', endUser: 'VĨNH TỶ', invoice: 'VK-VT19112026', pallet: 2, packPallet: 3, palletKctc: 1, cds: 1, sku: 1, ton: 3.045, cbm: 6.540, hasCustomsOut: false, hasCustomsIn: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, hasExtension: false, serviceVnd: 0, transportVnd: 4588899, truckNo: '72H 091.09', remark: '3.5T Vĩnh Long (155$×1.14) • DQ1I/2603780' }
          ],
          storage: { mode: 'per_pallet_day', palletDayRate: 0.16, minChargeUsd: 0, overrideUsd: 61.44, openingBalance: 21, dailyOverrides: {} }
        }
      },

      // ==================== KỲ T12/2026 (26/11 -> 25/12/2026) ====================
      '2026-11': {
        nishiDebitNo: 'DN 277/KCTC/26',
        nishiDebitDate: '2026-12-25',
        kctcDebitNo: '01-DN 12-2026',
        kctcDebitDate: '2026-12-25',
        nasaDebitNo: '01-DN 12/2026',
        nasaDebitDate: '2026-12-25',
        exRate: 26080,
        nasaExRate: 26080,
        kctc: {
          incoming: [],
          outgoing: [], // Chưa gửi file KCTC T12/2026 — có thể Import thêm sau!
          peWrappingRolls: 0,
          storage: { mode: 'per_pallet_day', palletDayRate: 0.155, overrideUsd: null, openingBalance: 6, electricUsd: 0, dailyOverrides: {} }
        },
        nasa: {
          local: [],
          incoming: [],
          outgoing: [
            { id: 'vkn_out_12_1', dateOut: '2026-11-26', endUser: 'CYBER LINK', invoice: 'VKCB23112026', cdsNo: '108850939630', hasCustomsIn: false, hasCustomsOut: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, transportVnd: 0, route: '', truckNo: '', remark: '' },
            { id: 'vkn_out_12_2', dateOut: '2026-12-03', endUser: 'CHINLI MỸ PHƯỚC', invoice: 'VKCL01122026', cdsNo: '108877492620', hasCustomsIn: false, hasCustomsOut: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, transportVnd: 0, route: '', truckNo: '', remark: '' },
            { id: 'vkn_out_12_3', dateOut: '2026-12-21', endUser: 'PHƯỚC Ý', invoice: 'VKPY15122026', cdsNo: '108930846360', hasCustomsIn: false, hasCustomsOut: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, transportVnd: 0, route: '', truckNo: '', remark: '' },
            { id: 'vkn_out_12_4', dateOut: '2026-12-21', endUser: 'VI KHỔNG', invoice: 'YRVK14122026', cdsNo: '108924320040', hasCustomsIn: true, hasCustomsOut: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: false, transportVnd: 0, route: '', truckNo: '', remark: '' }
          ]
        },
        nishi: {
          incoming: [],
          outgoing: [
            { id: 'vkc_out_12_1', dateOut: '2026-11-26', endUser: 'CYBER LINK', invoice: 'VKCB23112026', pallet: 1, packPallet: 1, palletKctc: 0, cds: 1, sku: 1, ton: 0.656, cbm: 2.178, hasCustomsOut: false, hasCustomsIn: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, hasExtension: false, serviceVnd: 0, transportVnd: 0, truckNo: '', remark: '' },
            { id: 'vkc_out_12_2', dateOut: '2026-12-03', endUser: 'CHINLI MY PHUOC', invoice: 'VKCL01122026', pallet: 2, packPallet: 3, palletKctc: 1, cds: 2, sku: 2, ton: 3.027, cbm: 6.540, hasCustomsOut: false, hasCustomsIn: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, hasExtension: false, serviceVnd: 0, transportVnd: 0, truckNo: '', remark: '' },
            { id: 'vkc_out_12_3', dateOut: '2026-12-21', endUser: 'VI KHỔNG', invoice: 'YRVK14122026', pallet: 2, packPallet: 3, palletKctc: 1, cds: 2, sku: 3, ton: 3.850, cbm: 8.720, hasCustomsOut: false, hasCustomsIn: true, hasLiquidation: true, hasDoCharge: true, hasOwnership: false, hasExtension: false, serviceVnd: 0, transportVnd: 0, truckNo: '', remark: '' },
            { id: 'vkc_out_12_4', dateOut: '2026-12-21', endUser: 'PHƯỚC Ý', invoice: 'VKPY15122026', pallet: 1, packPallet: 2, palletKctc: 1, cds: 1, sku: 1, ton: 1.093, cbm: 4.356, hasCustomsOut: false, hasCustomsIn: false, hasLiquidation: true, hasDoCharge: true, hasOwnership: true, hasExtension: false, serviceVnd: 0, transportVnd: 0, truckNo: '', remark: '' }
          ],
          storage: { mode: 'per_pallet_day', palletDayRate: 0.16, minChargeUsd: 0, overrideUsd: 14.24, openingBalance: 6, dailyOverrides: {} }
        }
      }
    };
  }

  function syncViKhongRatesFromTariff(cust) {
    cust.rates = cust.rates || JSON.parse(JSON.stringify(VIKHONG_RATES));
    cust.rates.kctc = Object.assign({}, VIKHONG_RATES.kctc, cust.rates.kctc || {});
    cust.rates.nasa = Object.assign({}, VIKHONG_RATES.nasa, cust.rates.nasa || {});
    cust.rates.konoike = Object.assign({}, VIKHONG_RATES.konoike, cust.rates.konoike || {});

    (cust.tariffItems || []).forEach(t => {
      if (t.kctcKey && t.kctcPrice !== null && t.kctcPrice !== undefined && t.kctcPrice !== '') {
        cust.rates.kctc[t.kctcKey] = Number(t.kctcPrice) || 0;
      }
      if (t.nasaKey && t.nasaPrice !== null && t.nasaPrice !== undefined && t.nasaPrice !== '') {
        cust.rates.nasa[t.nasaKey] = Number(t.nasaPrice) || 0;
      }
      if (t.vkKey && t.konoikePrice !== null && t.konoikePrice !== undefined && t.konoikePrice !== '') {
        cust.rates.konoike[t.vkKey] = Number(t.konoikePrice) || 0;
      }
    });
  }

  function buildViKhongCustomer() {
    const cust = {
      id: 'cust_vikhong',
      code: 'VIKHONG',
      profileType: 'vikhong',
      billingCurrency: 'VND',
      hasSecondVendor: true,
      secondVendorName: 'NASA Logistics',
      color: '#059669',
      note: '2 NCC: KCTC (Kho) + NASA (Trucking & Chứng từ) • Thu VND • Đã nạp T09–T12/2026',
      createdAt: '2026-08-26',
      meta: {
        companyName: 'KONOIKE VINA',
        customerName: 'CONG TY TNHH CONG NGHE VAT LIEU VI KHONG',
        customerAddress1: 'ELECTORONIC MATERIALS GROUP No.1',
        customerAddress2: 'SO 3, DUONG C2, KHU 3, PHUONG BINH DUONG, THANH PHO HO CHI MINH, VIET NAM.',
        customerTelFax: 'ATTN: Mr. NAVY',
        customerEmail: 'zhuanghuabi18@gmail.com',
        contractNo: '28/2026/KCTC NQ',
        contractTitle: 'DEBIT OF VI KHỔNG',
        kctcTitle: 'DEBIT OF KONOIKE VINA-VI KHỔNG',
        kctcVendorName: 'CÔNG TY TNHH KCTC VINA',
        nasaVendorName: 'CÔNG TY TNHH NASA LOGISTICS',
        periodMode: 'cycle',
        cycleStartMonth: '2026-08',
        billingPeriod: '2026-09',
        customFrom: '2026-08-26',
        customTo: '2026-09-25',
        nishiDebitNo: 'DN 235/KCTC/26',
        nishiDebitDate: '2026-09-25',
        kctcDebitNo: '01-DN 09-2026',
        kctcDebitDate: '2026-09-26',
        nasaDebitNo: '01-DN 09/2026',
        nasaDebitDate: '2026-09-25',
        exRate: 26170,
        nasaExRate: 26180,
        vatRate: 8
      },
      rates: JSON.parse(JSON.stringify(VIKHONG_RATES)),
      tariffItems: JSON.parse(JSON.stringify(VIKHONG_TARIFF_ITEMS)),
      following: {
        incoming: buildFollowingIncoming(),
        outgoing: buildFollowingOutgoing(),
        palletBalanceByPeriod: {
          '2026-09': 16,
          '2026-10': 21,
          '2026-11': 6,
          '2026-12': 0
        }
      },
      periods: getAllFourPeriods()
    };
    syncViKhongRatesFromTariff(cust);
    return cust;
  }

  window.KonoikeApp.ViKhongHistory = {
    VIKHONG_TARIFF_ITEMS,
    VIKHONG_RATES,
    syncViKhongRatesFromTariff,
    getAllFourPeriods,
    buildViKhongCustomer
  };
})();
