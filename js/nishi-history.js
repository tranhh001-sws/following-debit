(function () {
  window.KonoikeApp = window.KonoikeApp || {};

  function hid(prefix, idx) {
    return prefix + '_' + idx;
  }

  function round2(v) {
    return Math.round((Number(v || 0) + Number.EPSILON) * 100) / 100;
  }

  // ==================== ALL 8 INCOMING LOTS (FOLLOWING) ====================
  function buildFollowingIncoming() {
    return [
      { id: 'fi_01', lotCode: 'L01-0826', dateIn: '2026-08-18', invoice: 'JV-2600017A', blNo: 'YHCMT017/26', contractNo: '92/2026/KCTC NQ', cdsNo: '108532876100', cont20: 0, cont40: 2, palletIn: 57, kgs: 34710.30, cbm: 79.390, remark: 'TCTT CÁI MÉP->KNQ KCTC-VINA NHƠN TRẠCH/ 72H-01094, 72C-14121', status: 'Đang lưu kho', note: '' },
      { id: 'fi_02', lotCode: 'L02-1026', dateIn: '2026-10-07', invoice: '9190065859', blNo: '122600048302598', contractNo: '92/2026/KCTC NQ', cdsNo: '309023110560', cont20: 0, cont40: 0, palletIn: 13, kgs: 8047.50, cbm: 16.520, remark: '', status: 'Đang lưu kho', note: '' },
      { id: 'fi_03', lotCode: 'L03-1026', dateIn: '2026-10-13', invoice: 'JV-2600023A', blNo: 'YHCMT025/26', contractNo: '92/2026/KCTC NQ', cdsNo: '108706675560\n108706709050', cont20: 0, cont40: 1, palletIn: 21, kgs: 12864.15, cbm: 28.307, remark: 'TCTT CÁI MÉP ->KCTC VINA,NHƠN TRẠCH-> AP-622 DEPOT/72H-06247', status: 'Đang lưu kho', note: '' },
      { id: 'fi_04', lotCode: 'L04-1026', dateIn: '2026-10-16', invoice: 'JV-2600023B-A', blNo: 'YHCMT026/26', contractNo: '92/2026/KCTC NQ', cdsNo: '108719204420\n108719264250\n108719280020\n108719300650\n108719322240', cont20: 0, cont40: 2, palletIn: 70, kgs: 44805.53, cbm: 97.475, remark: 'TCTT CÁI MÉP ->KCTC VINA,NHƠN TRẠCH-> AP-622 DEPOT/72C-14121,72H-06241', status: 'Đang lưu kho', note: '' },
      { id: 'fi_05', lotCode: 'L05-1026', dateIn: '2026-10-22', invoice: '111480701', blNo: '122600049142945', contractNo: '92/2026/KCTC NQ', cdsNo: '309084226640', cont20: 0, cont40: 0, palletIn: 1, kgs: 271.00, cbm: 0.665, remark: '', status: 'Đang lưu kho', note: '' },
      { id: 'fi_06', lotCode: 'L06-1026', dateIn: '2026-10-31', invoice: 'JV-2600024A-1', blNo: 'YHCMT027/26', contractNo: '92/2026/KCTC NQ', cdsNo: '108764923960\n108764931700', cont20: 0, cont40: 1, palletIn: 18, kgs: 11329.16, cbm: 26.267, remark: 'TÂN CẢNG CÁI MÉP->NHƠN TRẠCH->AP 622/60LD-04319', status: 'Đang lưu kho', note: '' },
      { id: 'fi_07', lotCode: 'L07-1126', dateIn: '2026-11-04', invoice: 'VV-2602734', blNo: '', contractNo: '92/2026/KCTC NQ', cdsNo: '108767340360\n108767782320\n108768060330\n108768627220\n108768630350\n108768632120\n108768637610\n108768641220\n108768646230\n108767459400', cont20: 0, cont40: 0, palletIn: 9, kgs: 6199.06, cbm: 5.989, remark: '', status: 'Đang lưu kho', note: '' },
      { id: 'fi_08', lotCode: 'L08-1126', dateIn: '2026-11-10', invoice: '9190066824', blNo: '122600050094937', contractNo: '92/2026/KCTC NQ', cdsNo: '309148816120', cont20: 0, cont40: 0, palletIn: 3, kgs: 1609.00, cbm: 3.812, remark: '', status: 'Đang lưu kho', note: '' }
    ];
  }

  // Helper to build standard KCTC / Nishi outgoing objects from compact tuples
  // Tuple: [dateOut, invoice, cds, pallet, sku, gw, cbm, opts?]
  function buildOutgoingPair(periodTag, rows, cfg) {
    const c = cfg || {};
    const kctcOut = rows.map((r, idx) => {
      const o = r[7] || {};
      return {
        id: hid('ko_' + periodTag, idx + 1),
        stt: idx + 1,
        dateOut: r[0],
        invoice: r[1],
        cds: r[2],
        pallet: r[3],
        sku: r[4],
        gw: r[5],
        cbm: r[6],
        hasStevedoring: !!o.kStev,
        labelQty: o.labelQty || 0,
        palletKctc: o.palletKctc || 0,
        liquidationCds: o.kLiq || 0,
        liquidationRateUsd: o.kLiqRate,
        palletizeQty: o.kPalQty || 0,
        serviceChargeUsd: o.otUsd || 0,
        skipLiftOn: !!o.skipLiftOn,
        liftOnByCbm: !!o.liftOnByCbm,
        liftOnOverrideVnd: o.liftOnOverrideVnd,
        mergedNote: o.mergedNote || ''
      };
    });

    const nishiOut = rows.map((r, idx) => {
      const o = r[7] || {};
      const nPl = o.nPallet !== undefined ? o.nPallet : r[3];
      const nPalQty = o.nPalQty !== undefined ? o.nPalQty : (c.defaultNishiPalletizeZero ? 0 : nPl);
      return {
        id: hid('no_' + periodTag, idx + 1),
        stt: idx + 1,
        dateOut: o.nDateOut || r[0],
        invoice: r[1],
        cds: o.nCds !== undefined ? o.nCds : r[2],
        remark: o.nRemark || '',
        pallet: nPl,
        drum: 0,
        palletUnpack: 0,
        sku: o.nSku !== undefined ? o.nSku : r[4],
        gw: o.nGw !== undefined ? o.nGw : r[5],
        cbm: o.nCbm !== undefined ? o.nCbm : r[6],
        liquidationCds: o.nLiq || 0,
        hasStevedoring: o.nStev !== undefined ? !!o.nStev : !!o.kStev,
        serviceChargeUsd: o.otUsd || 0,
        labelQty: o.nLabelQty !== undefined ? o.nLabelQty : (o.labelQty || 0),
        palletKctc: o.palletKctc || 0,
        palletizeQty: nPalQty,
        palletizeOverrideUsd: o.nPalOverrideUsd,
        sortingOverrideUsd: o.nSortOverrideUsd,
        customFees: {}
      };
    });

    return { kctcOut, nishiOut };
  }

  // ==================== PERIOD 1: 08/2026 (26/07 -> 25/08/2026) ====================
  const RAW_OUT_08 = [
    ['2026-08-19', 'VV-2602718', 1, 1, 10, 0, 1.261],
    ['2026-08-20', 'VV-2602731', 2, 0, 3, 379.20, 0.867],
    ['2026-08-20', 'VV-2602689', 1, 1, 4, 181.02, 0.414, { mergedNote: 'Gộp 1 PL với VV-2602724, VV-2602700' }],
    ['2026-08-20', 'VV-2602724', 1, 0, 1, 9.90, 0.023, { skipLiftOn: true, mergedNote: '↳ Chung PL với VV-2602689' }],
    ['2026-08-20', 'VV-2602700', 1, 0, 2, 79.40, 0.182, { skipLiftOn: true, mergedNote: '↳ Chung PL với VV-2602689' }],
    ['2026-08-20', 'VV-2602714', 2, 0, 6, 823.60, 1.884, { nDateOut: '2026-08-21' }],
    ['2026-08-24', 'VV-2602759', 1, 1, 4, 1267.20, 2.898, { nSku: 1 }],
    ['2026-08-24', 'VV-2602722', 1, 0, 3, 124.00, 0.284],
    ['2026-08-24', 'VV-2602778', 1, 0, 3, 16.85, 0.039],
    ['2026-08-24', 'VV-2602779', 1, 0, 1, 0.96, 0.002],
    ['2026-08-24', 'VV-2602702', 1, 0, 1, 35.00, 0.085, { kLiq: 1, kLiqRate: 10 }],
    ['2026-08-24', 'NN-2602764', 1, 0, 2, 166.08, 0.380, { nSortOverrideUsd: 4 }],
    ['2026-08-24', 'VV-2602782', 1, 0, 5, 49.80, 0.114],
    ['2026-08-25', 'VV-2602761', 1, 0, 1, 370.00, 0.846],
    ['2026-08-25', 'VV-2602825', 1, 0, 2, 6.00, 0.014],
    ['2026-08-25', 'VV-2602756', 1, 0, 1, 22.50, 0.051]
  ];

  // ==================== PERIOD 2: 09/2026 (26/08 -> 25/09/2026) ====================
  const RAW_OUT_09 = [
    ['2026-08-26', 'VV-2602701', 1, 0, 1, 21.00, 0.048],
    ['2026-08-26', 'VV-2602803', 1, 0, 1, 8.00, 0.018],
    ['2026-08-26', 'VV-2602786', 1, 0, 1, 110.00, 0.252],
    ['2026-08-26', 'VV-2602763', 1, 0, 1, 2.40, 0.005],
    ['2026-08-27', 'VV-2602748', 1, 0, 1, 18.05, 0.041],
    ['2026-08-28', 'VV-2602849', 1, 0, 1, 19.44, 0.044],
    ['2026-08-28', 'VV-2600831', 1, 1, 1, 500.00, 1.144],
    ['2026-09-03', 'VV-2602838', 1, 0, 1, 0.96, 0.002],
    ['2026-09-03', 'VV-2602839', 1, 0, 2, 78.75, 0.180],
    ['2026-09-03', 'VV-2602865', 1, 1, 8, 201.09, 0.460],
    ['2026-09-04', 'VV-2602902', 1, 0, 2, 378.00, 0.865],
    ['2026-09-07', 'VV-2602940', 1, 0, 1, 1.80, 0.004],
    ['2026-09-07', 'VV-2602890', 1, 3, 2, 2120.00, 4.849],
    ['2026-09-07', 'VV-2602924', 1, 0, 2, 96.00, 0.220],
    ['2026-09-07', 'VV-2602751', 2, 3, 15, 1681.90, 3.847],
    ['2026-09-07', 'VV-2602848', 1, 1, 2, 257.20, 0.588],
    ['2026-09-08', 'VV-2602752', 1, 0, 3, 43.68, 0.100],
    ['2026-09-09', 'VV-2602850', 1, 0, 1, 48.00, 0.110],
    ['2026-09-09', 'VV-2602932', 1, 0, 3, 103.20, 0.236],
    ['2026-09-10', 'VV-2602984', 1, 0, 1, 15.00, 0.034, { labelQty: 5 }],
    ['2026-09-10', 'VV-2602746', 1, 0, 14, 401.76, 0.919],
    ['2026-09-10', 'VV-2602747', 1, 0, 5, 68.80, 0.157],
    ['2026-09-11', 'VV-2602975', 1, 1, 2, 315.00, 0.720],
    ['2026-09-14', 'VV-2603002', 1, 0, 3, 98.56, 0.225],
    ['2026-09-14', 'VV-2603009', 1, 0, 1, 11.34, 0.026],
    ['2026-09-14', 'VV-2602995', 1, 0, 2, 480.00, 1.098],
    ['2026-09-15', 'VV-2602946', 1, 0, 2, 168.00, 0.384],
    ['2026-09-16', 'VV-2602743', 1, 0, 3, 148.80, 0.340],
    ['2026-09-16', 'VV-2602788', 1, 0, 1, 8.46, 0.019],
    ['2026-09-16', 'VV-2603059', 1, 0, 1, 1.32, 0.003],
    ['2026-09-16', 'VV-2603049', 1, 0, 3, 64.20, 0.147],
    ['2026-09-17', 'VV-2602773', 1, 1, 15, 107.56, 0.246],
    ['2026-09-17', 'VV-2603038', 1, 0, 1, 7.56, 0.017],
    ['2026-09-18', 'VV-2603026', 1, 0, 2, 54.40, 0.124],
    ['2026-09-18', 'VV-2602749', 1, 0, 1, 9.00, 0.021],
    ['2026-09-18', 'VV-2603055', 1, 0, 1, 8.00, 0.018],
    ['2026-09-18', 'VV-2603043', 1, 0, 2, 1.62, 0.004],
    ['2026-09-21', 'VV-2603079', 1, 0, 2, 18.90, 0.043],
    ['2026-09-21', 'VV-2602735', 1, 0, 3, 325.20, 0.744],
    ['2026-09-21', 'VV-2603104', 1, 1, 4, 305.107, 0.698],
    ['2026-09-21', 'VV-2603110', 1, 0, 1, 52.50, 0.120],
    ['2026-09-21', 'VV-2603111', 1, 0, 2, 86.00, 0.197],
    ['2026-09-23', 'VV-2602717', 1, 3, 8, 2350.29, 0.004],
    ['2026-09-23', 'VV-2603132', 1, 0, 2, 252.00, 0.576],
    ['2026-09-24', 'VV-2603143', 1, 0, 1, 0.06, 0.000],
    ['2026-09-25', 'VV-2602882', 1, 0, 1, 7.20, 0.016]
  ];

  // ==================== PERIOD 3: 10/2026 (26/09 -> 25/10/2026) ====================
  const RAW_OUT_10 = [
    ['2026-09-29', 'VV-2602728', 2, 10, 25, 5813.02, 13.296, { kPalQty: 1, nCds: 1, nLiq: 1 }],
    ['2026-09-29', 'VV-2603129', 1, 0, 1, 19.40, 0.044],
    ['2026-09-29', 'VV-2603171', 1, 0, 4, 51.66, 0.118],
    ['2026-09-29', 'VV-2603174', 1, 0, 1, 236.25, 0.540],
    ['2026-09-29', 'VV-2603199', 1, 0, 1, 26.25, 0.060],
    ['2026-10-01', 'VV-2602772', 2, 0, 8, 34.09, 0.078],
    ['2026-10-01', 'VV-2602965', 1, 0, 3, 390.60, 0.893],
    ['2026-10-01', 'VV-2603194', 1, 0, 1, 11.34, 0.026],
    ['2026-10-01', 'VV-2603227', 1, 0, 1, 84.00, 0.192],
    ['2026-10-02', 'VV-2602926', 1, 0, 3, 201.40, 0.461],
    ['2026-10-02', 'VV-2603197', 1, 1, 3, 355.62, 0.813, { mergedNote: 'Gộp 1 PL với VV-2603231' }],
    ['2026-10-02', 'VV-2603231', 1, 0, 3, 197.20, 0.451, { skipLiftOn: true, mergedNote: '↳ Chung PL với VV-2603197' }],
    ['2026-10-05', 'VV-2603193', 1, 1, 1, 504.00, 1.153],
    ['2026-10-05', 'VV-2603253', 1, 0, 1, 18.90, 0.043],
    ['2026-10-06', 'VV-2602979', 1, 0, 1, 97.20, 0.222],
    ['2026-10-06', 'VV-2603276', 1, 1, 2, 231.00, 0.528],
    ['2026-10-07', 'VV-2603295', 1, 0, 1, 180.00, 0.412],
    ['2026-10-07', 'VV-2603296', 1, 0, 1, 103.20, 0.236],
    ['2026-10-08', 'VV-2603326', 1, 0, 1, 15.20, 0.035],
    ['2026-10-08', 'VV-2603336', 1, 0, 1, 110.00, 0.252],
    ['2026-10-12', 'VV-2603284', 1, 1, 1, 2.64, 0.006, { skipLiftOn: true, nPallet: 0, mergedNote: '↳ Chung PL với VV-2603285' }],
    ['2026-10-12', 'VV-2603285', 1, 0, 6, 274.20, 0.627, { liftOnOverrideVnd: 78150, nPallet: 1, mergedNote: 'Gộp 1 PL với VV-2603284' }],
    ['2026-10-12', 'VV-2603342', 1, 2, 5, 568.04, 1.299],
    ['2026-10-12', 'VV-2603371', 1, 0, 1, 18.90, 0.043],
    ['2026-10-12', 'VV-2603380', 1, 0, 2, 63.60, 0.145],
    ['2026-10-14', 'VV-2603386', 1, 5, 1, 3219.00, 7.363, { kPalQty: 5 }],
    ['2026-10-15', 'VV-2603385', 1, 8, 3, 4738.50, 11.044, { liftOnByCbm: true, kStev: true }],
    ['2026-10-19', 'VV-2603448', 1, 0, 1, 11.34, 0.026],
    ['2026-10-19', 'VV-2603491', 1, 0, 2, 21.20, 0.048],
    ['2026-10-20', 'VV-2603504', 2, 0, 6, 568.52, 1.242],
    ['2026-10-20', 'VV-2603515', 1, 0, 4, 152.98, 0.333],
    ['2026-10-20', 'VV-2603554', 1, 0, 2, 222.00, 0.483],
    ['2026-10-21', 'VV-2603316', 1, 1, 7, 1033.20, 2.363],
    ['2026-10-21', 'VV-2603507', 2, 2, 10, 1731.15, 3.809, { nPallet: 1, mergedNote: 'Gộp 2 PL với VV-2603565' }],
    ['2026-10-21', 'VV-2603565', 2, 0, 2, 36.00, 0.079, { skipLiftOn: true, nPallet: 1, mergedNote: '↳ Chung PL với VV-2603507' }],
    ['2026-10-21', 'VV-2603523', 1, 0, 1, 19.56, 0.043],
    ['2026-10-21', 'VV-2603533', 1, 1, 1, 540.00, 1.175],
    ['2026-10-22', 'VV-2603503', 1, 0, 2, 13.07, 0.028],
    ['2026-10-22', 'VV-2603509', 1, 1, 2, 720.00, 1.647, { mergedNote: 'Gộp 1 PL với VV-2603510' }],
    ['2026-10-22', 'VV-2603510', 1, 0, 3, 104.00, 0.028, { skipLiftOn: true, nCbm: 0.228, mergedNote: '↳ Chung PL với VV-2603509' }],
    ['2026-10-22', 'VV-2603539', 1, 0, 1, 236.25, 0.514],
    ['2026-10-22', 'VV-2603557', 1, 0, 1, 24.00, 0.055],
    ['2026-10-22', 'VV-2603622', 1, 2, 6, 2548.00, 5.828],
    ['2026-10-23', 'VV-2603513', 1, 0, 3, 154.00, 0.338],
    ['2026-10-23', 'VV-2603608', 1, 0, 1, 26.25, 0.057],
    ['2026-10-23', 'VV-2603635', 1, 0, 2, 126.00, 0.274],
    ['2026-10-23', 'VV-2603669', 1, 0, 1, 55.00, 0.120]
  ];

  // ==================== PERIOD 4: 11/2026 (26/10 -> 25/11/2026) ====================
  const RAW_OUT_11 = [
    ['2026-10-26', 'VV-2603537', 1, 1, 1, 18.90, 0.041, { mergedNote: 'Gộp 1 PL với VV-2603574' }],
    ['2026-10-26', 'VV-2603574', 1, 0, 2, 236.60, 0.515, { skipLiftOn: true, mergedNote: '↳ Chung PL với VV-2603537' }],
    ['2026-10-26', 'VV-2603544', 1, 1, 1, 525.00, 1.142],
    ['2026-10-26', 'VV-2603545', 1, 0, 1, 525.00, 1.142],
    ['2026-10-26', 'VV-2603556', 1, 1, 2, 200.00, 0.435],
    ['2026-10-26', 'VV-2603567', 1, 2, 1, 1496.00, 3.255],
    ['2026-10-26', 'VV-2603650', 1, 0, 2, 240.00, 0.539],
    ['2026-10-27', 'VV-2603583', 1, 0, 3, 56.80, 0.130],
    ['2026-10-27', 'VV-2603585', 1, 0, 1, 5.40, 0.012],
    ['2026-10-27', 'VV-2603605', 1, 0, 2, 170.00, 0.389],
    ['2026-10-27', 'VV-2603675', 1, 1, 2, 268.50, 0.660],
    ['2026-10-29', 'VV-2602750', 1, 0, 2, 446.00, 1.020],
    ['2026-10-29', 'VV-2603648', 1, 0, 4, 122.75, 0.276],
    ['2026-10-29', 'VV-2603712', 1, 1, 6, 281.24, 0.643],
    ['2026-10-30', 'VV-2603582', 1, 1, 7, 480.36, 1.099, { skipLiftOn: true, mergedNote: '↳ Chung PL với VV-2603586' }],
    ['2026-10-30', 'VV-2603586', 1, 0, 2, 177.12, 0.385, { liftOnOverrideVnd: 78060, mergedNote: 'Gộp 1 PL với VV-2603582' }],
    ['2026-10-30', 'VV-2603697', 1, 0, 2, 0.74, 0.002],
    ['2026-11-02', 'VV-2603045', 1, 0, 4, 0.88, 0.002],
    ['2026-11-03', 'VV-2603493', 1, 0, 1, 3.24, 0.007],
    ['2026-11-03', 'VV-2603705', 1, 1, 2, 317.10, 0.725],
    ['2026-11-03', 'VV-2603752', 1, 1, 1, 388.80, 0.856],
    ['2026-11-03', 'VV-2603768', 1, 1, 1, 1050.00, 2.310],
    ['2026-11-04', 'VV-2603529', 1, 0, 1, 5.25, 0.012, { nPallet: 1 }],
    ['2026-11-04', 'VV-2603662', 1, 2, 4, 613.00, 1.283],
    ['2026-11-05', 'VV-2603471', 1, 12, 9, 9277.60, 19.912],
    ['2026-11-05', 'VV-2603543', 1, 4, 34, 3692.36, 7.966, { kStev: true }],
    ['2026-11-05', 'VV-2603770', 1, 5, 20, 1291.04, 2.747, { otUsd: 40 }],
    ['2026-11-05', 'VV-2603775', 1, 3, 3, 182.64, 0.389, { skipLiftOn: true, nPallet: 0, mergedNote: '↳ Chung 3 PL với VV-2603776' }],
    ['2026-11-05', 'VV-2603776', 1, 0, 4, 1601.25, 3.658, { liftOnByCbm: true, nPallet: 3, mergedNote: 'Gộp 3 PL với VV-2603775' }],
    ['2026-11-05', 'VV-2603807', 1, 0, 1, 200.00, 0.415],
    ['2026-11-05', 'VV-2603821', 1, 0, 1, 2.50, 0.005],
    ['2026-11-06', 'VV-2603573', 1, 0, 1, 624.36, 1.332],
    ['2026-11-06', 'VV-2603647', 1, 0, 1, 0.12, 0.000],
    ['2026-11-06', 'VV-2603726', 1, 1, 1, 12.00, 0.025, { labelQty: 4 }],
    ['2026-11-06', 'VV-2603761', 1, 0, 4, 68.88, 0.156],
    ['2026-11-06', 'VV-2603792', 1, 0, 3, 768.00, 1.727],
    ['2026-11-10', 'VV-2603780', 1, 0, 1, 64.00, 0.144],
    ['2026-11-10', 'VV-2603858', 1, 0, 3, 193.16, 0.412],
    ['2026-11-11', 'VV-2603698', 1, 0, 1, 7.50, 0.017],
    ['2026-11-11', 'VV-2603831', 1, 0, 3, 211.60, 0.470],
    ['2026-11-11', 'VV-2603841', 1, 0, 1, 0.72, 0.002],
    ['2026-11-11', 'VV-2603842', 1, 0, 1, 6.00, 0.013],
    ['2026-11-11', 'VV-2603843', 1, 2, 10, 1924.60, 4.580],
    ['2026-11-11', 'VV-2603878', 1, 0, 3, 96.00, 0.206],
    ['2026-11-12', 'VV-2603588', 1, 0, 4, 60.48, 0.123],
    ['2026-11-12', 'VV-2603838', 1, 0, 1, 3.60, 0.008],
    ['2026-11-12', 'VV-2603884', 1, 0, 5, 51.00, 0.096],
    ['2026-11-12', 'VV-2603887', 1, 0, 3, 69.84, 0.146],
    ['2026-11-12', 'VV-2603900', 1, 0, 1, 3.50, 0.008],
    ['2026-11-13', 'VV-2603846', 1, 0, 2, 28.60, 0.068],
    ['2026-11-16', 'VV-2603905', 1, 0, 2, 0.81, 0.002],
    ['2026-11-16', 'VV-2603954', 1, 0, 1, 52.80, 0.106],
    ['2026-11-16', 'VV-2603961', 1, 1, 1, 360.00, 0.753],
    ['2026-11-16', 'VV-2603972', 1, 0, 3, 160.00, 0.374],
    ['2026-11-17', 'VV-2603805', 1, 0, 1, 318.00, 0.665],
    ['2026-11-17', 'VV-2603829', 1, 0, 2, 2.15, 0.005],
    ['2026-11-17', 'VV-2603830', 1, 0, 1, 105.60, 0.241],
    ['2026-11-17', 'VV-2603913', 1, 0, 6, 202.14, 0.433],
    ['2026-11-18', 'VV-2603394', 1, 3, 9, 1566.72, 3.473],
    ['2026-11-18', 'VV-2603859', 1, 0, 1, 3.24, 0.007],
    ['2026-11-19', 'VV-2603437', 1, 8, 4, 4750.35, 9.659],
    ['2026-11-19', 'VV-2603729', 1, 0, 1, 51.84, 0.108],
    ['2026-11-19', 'VV-2603741', 1, 0, 19, 161.82, 0.336],
    ['2026-11-19', 'VV-2604006', 1, 1, 5, 691.30, 0.724, { kStev: true }],
    ['2026-11-19', 'VV-2604024', 1, 0, 2, 98.90, 0.230, { kStev: true }],
    ['2026-11-20', 'VV-2603765', 1, 0, 1, 19.92, 0.047],
    ['2026-11-20', 'VV-2603991', 1, 0, 1, 137.60, 0.321],
    ['2026-11-23', 'VV-2603896', 1, 0, 1, 5.40, 0.006],
    ['2026-11-23', 'VV-2603931', 1, 0, 4, 7.25, 0.016],
    ['2026-11-23', 'VV-2604056', 1, 0, 6, 139.64, 0.281],
    ['2026-11-25', 'VV-2603555', 1, 1, 2, 669.00, 1.439],
    ['2026-11-25', 'VV-2603740', 1, 0, 9, 27.17, 0.058],
    ['2026-11-25', 'VV-2603890', 1, 0, 3, 242.88, 0.522]
  ];

  // ==================== PERIOD 5: 12/2026 (26/11 -> 25/12/2026) ====================
  // Updated with final DN_2026-12-25_KONOIKE-NISHI_(3).xlsx ($7,607.75 grand total; PE allocated at $36/20 PL = $1.80/PL)
  const RAW_OUT_12 = [
    ['2026-11-26', 'VV-2603918', 1, 0, 5, 201.74, 0.432],
    ['2026-11-26', 'VV-2604076', 1, 1, 3, 412.50, 0.413, { kStev: true, labelQty: 26, nPalOverrideUsd: 1.80, mergedNote: 'Gộp PL & 26 tem với VV-2604090' }],
    ['2026-11-26', 'VV-2604090', 1, 0, 1, 23.04, 0.046, { kStev: true, skipLiftOn: true, mergedNote: '↳ Chung PL & tem với VV-2604076' }],
    ['2026-11-27', 'VV-2603949', 1, 2, 3, 1272.00, 3.095, { nPalOverrideUsd: 3.60 }],
    ['2026-11-27', 'VV-2604059', 1, 0, 1, 238.50, 0.238],
    ['2026-11-30', 'VV-2602893', 1, 1, 2, 242.16, 0.504, { nPalOverrideUsd: 1.80 }],
    ['2026-11-30', 'VV-2603665', 1, 0, 1, 6.30, 0.015],
    ['2026-11-30', 'VV-2604034', 1, 0, 1, 127.20, 0.309],
    ['2026-12-01', 'VV-2604106', 1, 1, 1, 420.00, 0.959, { kStev: true, nPalOverrideUsd: 1.80, mergedNote: 'Gộp 1 PL với VV-2604122' }],
    ['2026-12-01', 'VV-2604122', 1, 0, 9, 200.02, 0.395, { kStev: true, skipLiftOn: true, mergedNote: '↳ Chung PL với VV-2604106' }],
    ['2026-12-02', 'VV-2604094', 1, 0, 2, 290.44, 0.688],
    ['2026-12-03', 'VV-2604109', 1, 0, 2, 18.96, 0.043],
    ['2026-12-03', 'VV-2604171', 1, 0, 4, 49.41, 0.108],
    ['2026-12-04', 'VV-2603742', 1, 0, 1, 17.20, 0.039],
    ['2026-12-04', 'VV-2604133', 1, 2, 3, 281.50, 0.383, { kStev: true, labelQty: 30, nPalOverrideUsd: 3.60, mergedNote: 'Gộp 2 PL & 30 tem với VV-2604134' }],
    ['2026-12-04', 'VV-2604134', 1, 0, 3, 468.00, 1.056, { kStev: true, mergedNote: '↳ Chung PL & tem với VV-2604133' }],
    ['2026-12-04', 'VV-2604207', 1, 2, 4, 1496.25, 3.418, { nPalOverrideUsd: 3.60 }],
    ['2026-12-07', 'VV-2603577', 1, 0, 2, 109.20, 0.245],
    ['2026-12-07', 'VV-2604152', 1, 0, 2, 105.00, 0.236],
    ['2026-12-07', 'VV-2604194', 1, 0, 3, 736.00, 1.593],
    ['2026-12-09', 'VV-2604097', 1, 0, 1, 21.12, 0.045],
    ['2026-12-11', 'VV-2603602', 1, 3, 15, 1152.64, 2.586, { kStev: true, labelQty: 15, nStev: false, nLabelQty: 0, nPalOverrideUsd: 5.40 }],
    ['2026-12-11', 'VV-2604185', 1, 0, 2, 39.12, 0.095],
    ['2026-12-11', 'VV-2604293', 1, 0, 1, 5.28, 0.008],
    ['2026-12-11', 'VV-2604316', 1, 0, 1, 3.60, 0.008, { nStev: true, nLabelQty: 15 }],
    ['2026-12-14', 'VV-2604294', 1, 1, 2, 104.72, 0.248, { palletKctc: 1, nPalOverrideUsd: 1.80, mergedNote: 'Gộp 1 PL & 1 PL KCTC với VV-2604295' }],
    ['2026-12-14', 'VV-2604295', 1, 0, 1, 78.00, 0.176, { skipLiftOn: true, mergedNote: '↳ Chung PL với VV-2604294' }],
    ['2026-12-15', 'VV-2604215', 1, 0, 1, 2.40, 0.005],
    ['2026-12-16', 'VV-2603866', 1, 0, 2, 81.60, 0.185],
    ['2026-12-16', 'VV-2604071', 1, 0, 2, 10.80, 0.011, { kStev: true, labelQty: 11 }],
    ['2026-12-16', 'VV-2604350', 1, 0, 1, 101.29, 0.225, { kStev: true }],
    ['2026-12-16', 'VV-2604360', 1, 0, 1, 193.00, 0.438],
    ['2026-12-17', 'VV-2604202', 1, 2, 2, 158.60, 0.350, { nPalOverrideUsd: 3.60, mergedNote: 'Gộp 2 PL với VV-2604203' }],
    ['2026-12-17', 'VV-2604203', 1, 0, 2, 553.20, 1.244, { skipLiftOn: true, mergedNote: '↳ Chung PL với VV-2604202' }],
    ['2026-12-17', 'VV-2604364', 1, 0, 4, 93.70, 0.186],
    ['2026-12-21', 'VV-2603938', 1, 3, 2, 129.60, 0.309, { nPalOverrideUsd: 5.40, mergedNote: 'Gộp 3 PL với VV-2604329, VV-2604331' }],
    ['2026-12-21', 'VV-2604329', 1, 0, 4, 138.40, 0.324, { skipLiftOn: true, mergedNote: '↳ Chung PL với VV-2603938' }],
    ['2026-12-21', 'VV-2604331', 1, 0, 5, 1147.40, 2.459, { skipLiftOn: true, mergedNote: '↳ Chung PL với VV-2603938' }],
    ['2026-12-22', 'VV-2604343', 1, 0, 5, 66.08, 0.148],
    ['2026-12-22', 'VV-2604381', 1, 2, 2, 1032.00, 2.303, { palletKctc: 1, nPalOverrideUsd: 1.80 }],
    ['2026-12-23', 'VV-2602703', 1, 0, 2, 1.56, 0.001],
    ['2026-12-23', 'VV-2604082', 1, 1, 1, 91.20, 0.217, { nPalOverrideUsd: 1.80 }],
    ['2026-12-23', 'VV-2604322', 1, 0, 1, 18.00, 0.038],
    ['2026-12-23', 'VV-2604324', 1, 0, 6, 707.48, 1.652],
    ['2026-12-23', 'VV-2604325', 1, 0, 4, 3.60, 0.008],
    ['2026-12-24', 'VV-2604083', 1, 0, 4, 20.56, 0.045],
    ['2026-12-24', 'VV-2604383', 1, 0, 2, 129.20, 0.123],
    ['2026-12-24', 'VV-2604398', 1, 0, 3, 193.20, 0.426],
    ['2026-12-24', 'VV-2604406', 1, 0, 2, 7.20, 0.014, { kStev: true, labelQty: 6 }]
  ];

  // Build all 5 periods (KCTC + Nishi exact records)
  function getAllFivePeriods() {
    const p08 = buildOutgoingPair('08', RAW_OUT_08, { defaultNishiPalletizeZero: true });
    const p09 = buildOutgoingPair('09', RAW_OUT_09, { defaultNishiPalletizeZero: true });
    const p10 = buildOutgoingPair('10', RAW_OUT_10, { defaultNishiPalletizeZero: true });
    const p11 = buildOutgoingPair('11', RAW_OUT_11, { defaultNishiPalletizeZero: true });
    const p12 = buildOutgoingPair('12', RAW_OUT_12, { defaultNishiPalletizeZero: true });

    return {
      // ===== KỲ T08/2026 (26/07 -> 25/08/2026) =====
      '2026-07': {
        nishiDebitNo: 'DN 218-2026',
        nishiDebitDate: '2026-08-25',
        kctcDebitNo: '01-DN 08-2026',
        kctcDebitDate: '2026-08-25',
        exRate: 26310,
        kctc: {
          incoming: [
            {
              id: 'ki_08_1', dateIn: '2026-08-18', invoice: 'JV-2600017A', blNo: 'YHCMT017/26', contractNo: '92/2026/KCTC NQ',
              cds45: 2, cds20: 0, cont20: 0, cont40: 2, pallet: 57, kgs: 34710.30, cbm: 79.390,
              hasHandling: true, skipLiftOff: true, peRolls: 0, hasStevedoring: false,
              serviceChargeVnd: 0, transportVnd: 7360000, extraTruckingVnd: 0,
              localChargeVnd: 13085600, demVnd: 22000000, liftOnTermVnd: 2291667, liftOffTermVnd: 1650000
            }
          ],
          outgoing: p08.kctcOut,
          peWrappingRolls: 0,
          storage: {
            mode: 'per_pallet_day',
            palletDayRate: 0.8,
            overrideUsd: 352.80,
            openingBalance: 0,
            electricUsd: 0,
            dailyOverrides: {},
            cool20Opening: 0,
            cool5Opening: 0
          }
        },
        nishi: {
          incoming: [
            {
              id: 'ni_08_1', dateIn: '2026-08-18', invoice: 'JV-2600017A', blNo: 'YHCMT017/26', contractNo: '92/2026/KCTC NQ',
              cds: 2, docOverrideUsd: 15, pallet: 57, cont20: 0, cont40: 2, kgs: 34710.30, cbm: 79.390,
              palletizeQty: 0, hasChecking: false, hasStevedoring: false, hasLiftOff: false, hasHandling: true,
              serviceChargeUsd: 0, hasTransport: true, transportOverrideUsd: 506.00,
              localChargeUsd: 496.80, demUsd: 835.23, liftOnTermUsd: 87.00, liftOffTermUsd: 62.64, customFees: {}
            }
          ],
          outgoing: p08.nishiOut,
          storage: {
            mode: 'per_pallet_day',
            palletDayRate: 1.0,
            minChargeUsd: 200,
            overrideUsd: 441.00,
            openingBalance: 0,
            dailyOverrides: {},
            cool20Opening: 0,
            cool5Opening: 0
          }
        }
      },

      // ===== KỲ T09/2026 (26/08 -> 25/09/2026) =====
      '2026-08': {
        nishiDebitNo: 'DN 239-2026',
        nishiDebitDate: '2026-09-25',
        kctcDebitNo: '01-DN 09-2026',
        kctcDebitDate: '2026-09-25',
        exRate: 26180,
        kctc: {
          incoming: [],
          outgoing: p09.kctcOut,
          peWrappingRolls: 0,
          storage: {
            mode: 'per_pallet_day',
            palletDayRate: 0.8,
            overrideUsd: 1176.00,
            openingBalance: 54,
            electricUsd: 0,
            dailyOverrides: {},
            cool20Opening: 0,
            cool5Opening: 0
          }
        },
        nishi: {
          incoming: [],
          outgoing: p09.nishiOut,
          storage: {
            mode: 'per_pallet_day',
            palletDayRate: 1.0,
            minChargeUsd: 200,
            overrideUsd: 1470.00,
            openingBalance: 54,
            dailyOverrides: {},
            cool20Opening: 0,
            cool5Opening: 0
          }
        }
      },

      // ===== KỲ T10/2026 (26/09 -> 25/10/2026) =====
      '2026-09': {
        nishiDebitNo: 'DN 261-2026',
        nishiDebitDate: '2026-10-25',
        kctcDebitNo: '01-DN 10-2026',
        kctcDebitDate: '2026-10-25',
        exRate: 26050,
        kctc: {
          incoming: [
            {
              id: 'ki_10_1', dateIn: '2026-10-07', invoice: '9190065859', blNo: '122600048302598', contractNo: '92/2026/KCTC NQ',
              cds45: 1, cds20: 0, cont20: 0, cont40: 0, pallet: 13, kgs: 8047.50, cbm: 16.520,
              hasHandling: false, liftOffByCbm: true, peRolls: 6, peOverrideVnd: 870000, hasStevedoring: false,
              serviceChargeVnd: 0, transportVnd: 0, extraTruckingVnd: 0,
              localChargeVnd: 0, demVnd: 0, liftOnTermVnd: 0, liftOffTermVnd: 0
            },
            {
              id: 'ki_10_2', dateIn: '2026-10-13', invoice: 'JV-2600023A', blNo: 'YHCMT025/26', contractNo: '92/2026/KCTC NQ',
              cds45: 1, cds20: 1, cont20: 0, cont40: 1, pallet: 21, kgs: 12864.15, cbm: 28.307,
              hasHandling: true, skipLiftOff: true, peRolls: 3, peOverrideVnd: 435000, hasStevedoring: false,
              serviceChargeVnd: 0, transportVnd: 4908000, extraTruckingVnd: 0,
              localChargeVnd: 7405550, demVnd: 1980000, liftOnTermVnd: 1375000, liftOffTermVnd: 1648148
            },
            {
              id: 'ki_10_3', dateIn: '2026-10-16', invoice: 'JV-2600023B-A', blNo: 'YHCMT026/26', contractNo: '92/2026/KCTC NQ',
              cds45: 2, cds20: 4, cont20: 0, cont40: 2, pallet: 70, kgs: 44805.53, cbm: 97.475,
              hasHandling: true, skipLiftOff: true, peRolls: 3, peOverrideVnd: 435000, hasStevedoring: false,
              serviceChargeVnd: 0, transportVnd: 9816000, extraTruckingVnd: 0,
              localChargeVnd: 13075550, demVnd: 7920000, liftOnTermVnd: 2291667, liftOffTermVnd: 2473148
            },
            {
              id: 'ki_10_4', dateIn: '2026-10-22', invoice: '111480701', blNo: '122600049142945', contractNo: '92/2026/KCTC NQ',
              cds45: 1, cds20: 0, cont20: 0, cont40: 0, pallet: 1, kgs: 271.00, cbm: 0.665,
              hasHandling: false, peRolls: 0, hasStevedoring: false,
              serviceChargeVnd: 0, transportVnd: 0, extraTruckingVnd: 0,
              localChargeVnd: 0, demVnd: 0, liftOnTermVnd: 0, liftOffTermVnd: 0
            }
          ],
          outgoing: p10.kctcOut,
          peWrappingRolls: 0,
          storage: {
            mode: 'fixed_m2',
            openingBalance: 40,
            electricUsd: 0,
            dailyOverrides: {},
            cool20Opening: 0,
            cool5Opening: 0
          }
        },
        nishi: {
          incoming: [
            {
              id: 'ni_10_1', dateIn: '2026-10-07', invoice: '9190065859', blNo: '122600048302598', contractNo: '92/2026/KCTC NQ',
              cds: 1, docOverrideUsd: 15, pallet: 13, cont20: 0, cont40: 0, kgs: 8047.50, cbm: 16.520,
              palletizeQty: 13, hasChecking: false, hasStevedoring: false, hasLiftOff: true, hasHandling: true,
              serviceChargeUsd: 0, hasTransport: false, transportOverrideUsd: 0,
              localChargeUsd: 0, demUsd: 0, liftOnTermUsd: 0, liftOffTermUsd: 0, customFees: {}
            },
            {
              id: 'ni_10_2', dateIn: '2026-10-13', invoice: 'JV-2600023A', blNo: 'YHCMT025/26', contractNo: '92/2026/KCTC NQ',
              cds: 2, customsOverrideUsd: 90, docOverrideUsd: 15, pallet: 21, cont20: 0, cont40: 1, kgs: 12864.15, cbm: 28.307,
              palletizeQty: 0, palletizeOverrideUsd: 5.57, hasChecking: false, hasStevedoring: false, hasLiftOff: false, hasHandling: true,
              serviceChargeUsd: 0, hasTransport: true, transportOverrideUsd: 269.94,
              localChargeUsd: 284.28, demUsd: 76.01, liftOnTermUsd: 52.78, liftOffTermUsd: 63.27, customFees: {}
            },
            {
              id: 'ni_10_3', dateIn: '2026-10-16', invoice: 'JV-2600023B-A', blNo: 'YHCMT026/26', contractNo: '92/2026/KCTC NQ',
              cds: 5, customsOverrideUsd: 240, docOverrideUsd: 15, pallet: 70, cont20: 0, cont40: 2, kgs: 44805.53, cbm: 97.475,
              palletizeQty: 0, palletizeOverrideUsd: 5.57, hasChecking: false, hasStevedoring: false, hasLiftOff: false, hasHandling: true,
              serviceChargeUsd: 0, hasTransport: true, transportOverrideUsd: 539.88,
              localChargeUsd: 501.94, demUsd: 304.03, liftOnTermUsd: 87.97, liftOffTermUsd: 94.94, customFees: {}
            },
            {
              id: 'ni_10_4', dateIn: '2026-10-22', invoice: '111480701', blNo: '122600049142945', contractNo: '92/2026/KCTC NQ',
              cds: 1, docOverrideUsd: 15, pallet: 1, cont20: 0, cont40: 0, kgs: 271.00, cbm: 0.665,
              palletizeQty: 1, hasChecking: false, hasStevedoring: false, hasLiftOff: true, hasHandling: true,
              serviceChargeUsd: 0, hasTransport: false, transportOverrideUsd: 0,
              localChargeUsd: 0, demUsd: 0, liftOnTermUsd: 0, liftOffTermUsd: 0, customFees: {}
            }
          ],
          outgoing: p10.nishiOut,
          storage: {
            mode: 'fixed_m2',
            openingBalance: 40,
            dailyOverrides: {},
            cool20Opening: 0,
            cool5Opening: 0
          }
        }
      },

      // ===== KỲ T11/2026 (26/10 -> 25/11/2026) =====
      '2026-10': {
        nishiDebitNo: 'DN 281-2026',
        nishiDebitDate: '2026-11-25',
        kctcDebitNo: '01-DN 11-2026',
        kctcDebitDate: '2026-11-25',
        exRate: 26020,
        kctc: {
          incoming: [
            {
              id: 'ki_11_1', dateIn: '2026-10-31', invoice: 'JV-2600024A-1', blNo: 'YHCMT027/26', contractNo: '92/2026/KCTC NQ',
              cds45: 1, cds20: 1, cont20: 0, cont40: 1, pallet: 18, kgs: 11329.16, cbm: 26.267,
              hasHandling: true, skipLiftOff: true, peRolls: 0, hasStevedoring: false,
              serviceChargeVnd: 0, transportVnd: 4952751, extraTruckingVnd: 0,
              localChargeVnd: 7401500, demVnd: 0, liftOnTermVnd: 1375000, liftOffTermVnd: 1824074
            },
            {
              id: 'ki_11_2', dateIn: '2026-11-04', invoice: 'VV-2602734', blNo: '', contractNo: '92/2026/KCTC NQ',
              cds45: 10, cds20: 0, cont20: 0, cont40: 0, pallet: 9, kgs: 6199.06, cbm: 5.989,
              hasHandling: false, peRolls: 0, hasStevedoring: false,
              serviceChargeVnd: 1040800, transportVnd: 0, extraTruckingVnd: 0,
              localChargeVnd: 0, demVnd: 0, liftOnTermVnd: 0, liftOffTermVnd: 0
            },
            {
              id: 'ki_11_3', dateIn: '2026-11-10', invoice: '9190066824', blNo: '122600050094937', contractNo: '92/2026/KCTC NQ',
              cds45: 1, cds20: 0, cont20: 0, cont40: 0, pallet: 3, kgs: 1609.00, cbm: 3.812,
              hasHandling: false, peRolls: 1, hasStevedoring: true,
              serviceChargeVnd: 0, transportVnd: 0, extraTruckingVnd: 0,
              localChargeVnd: 0, demVnd: 0, liftOnTermVnd: 0, liftOffTermVnd: 0
            }
          ],
          outgoing: p11.kctcOut,
          peWrappingRolls: 1,
          storage: {
            mode: 'fixed_m2',
            openingBalance: 109,
            electricUsd: 0,
            dailyOverrides: {},
            cool20Opening: 0,
            cool5Opening: 0
          }
        },
        nishi: {
          incoming: [
            {
              id: 'ni_11_1', dateIn: '2026-10-31', invoice: 'JV-2600024A-1', blNo: 'YHCMT027/26', contractNo: '92/2026/KCTC NQ',
              cds: 2, customsOverrideUsd: 90, docOverrideUsd: 15, pallet: 21, cont20: 0, cont40: 1, kgs: 11329.16, cbm: 26.267,
              palletizeQty: 0, hasChecking: true, hasStevedoring: false, hasLiftOff: false, hasHandling: true,
              serviceChargeUsd: 0, hasTransport: true, transportOverrideUsd: 271.92,
              localChargeUsd: 287.10, demUsd: 0, liftOnTermUsd: 53.34, liftOffTermUsd: 70.76, customFees: {}
            },
            {
              id: 'ni_11_2', dateIn: '2026-11-04', invoice: 'VV-2602734', blNo: '', contractNo: '92/2026/KCTC NQ',
              cds: 10, pallet: 9, cont20: 0, cont40: 0, kgs: 6199.06, cbm: 5.989,
              palletizeQty: 0, hasChecking: true, hasStevedoring: false, hasLiftOff: true, hasHandling: true,
              serviceChargeUsd: 40, hasTransport: false, transportOverrideUsd: 0,
              localChargeUsd: 0, demUsd: 0, liftOnTermUsd: 0, liftOffTermUsd: 0, customFees: {}
            },
            {
              id: 'ni_11_3', dateIn: '2026-11-10', invoice: '9190066824', blNo: '122600050094937', contractNo: '92/2026/KCTC NQ',
              cds: 1, pallet: 3, cont20: 0, cont40: 0, kgs: 1609.00, cbm: 3.812,
              palletizeQty: 3, hasChecking: true, hasStevedoring: true, stevedoringRateUsd: 2.5, hasLiftOff: true, hasHandling: true,
              serviceChargeUsd: 0, hasTransport: false, transportOverrideUsd: 0,
              localChargeUsd: 0, demUsd: 0, liftOnTermUsd: 0, liftOffTermUsd: 0, customFees: {}
            }
          ],
          outgoing: p11.nishiOut,
          storage: {
            mode: 'fixed_m2',
            openingBalance: 109,
            dailyOverrides: {},
            cool20Opening: 0,
            cool5Opening: 0
          }
        }
      },

      // ===== KỲ T12/2026 (26/11 -> 25/12/2026) =====
      '2026-11': {
        nishiDebitNo: 'DN 281-2026',
        nishiDebitDate: '2026-12-25',
        kctcDebitNo: '01-DN 12-2026',
        kctcDebitDate: '2026-12-25',
        exRate: 26080,
        kctc: {
          incoming: [],
          outgoing: p12.kctcOut,
          peWrappingRolls: 6,
          storage: {
            mode: 'fixed_m2',
            openingBalance: 83,
            electricUsd: 0,
            dailyOverrides: {},
            cool20Opening: 0,
            cool5Opening: 0
          }
        },
        nishi: {
          incoming: [],
          outgoing: p12.nishiOut,
          storage: {
            mode: 'fixed_m2',
            openingBalance: 83,
            dailyOverrides: {},
            cool20Opening: 0,
            cool5Opening: 0
          }
        }
      }
    };
  }

  // Build full Following Outgoing across all 5 periods (08, 09, 10, 11 from Debit history + 12 from detailed Following file)
  function buildFullFollowingOutgoing(detailedFol12) {
    const out = [];
    let stt = 1;
    function pushHistorical(rawRows) {
      rawRows.forEach(r => {
        const o = r[7] || {};
        out.push({
          id: hid('fo_h', stt),
          stt: stt++,
          dateOut: r[0],
          invoice: r[1],
          relatedLot: '',
          cdsOut: '',
          palletFull: r[3] || 0,
          palletKctc: o.palletKctc || 0,
          sku: r[4] || 1,
          gw: r[5] || 0,
          cbm: r[6] || 0,
          packages: 0,
          unit: 'PKG',
          truckNo: '',
          deliveryPoint: '',
          status: 'Done',
          note: o.mergedNote || ''
        });
      });
    }

    pushHistorical(RAW_OUT_08);
    pushHistorical(RAW_OUT_09);
    pushHistorical(RAW_OUT_10);
    pushHistorical(RAW_OUT_11);

    // Append detailed 12/2026 Following rows (49 Done + 4 Pending with Truck, Delivery Point, Notes)
    const cbmMap12 = new Map();
    RAW_OUT_12.forEach(r => cbmMap12.set(String(r[1]).toUpperCase(), r[6]));

    (detailedFol12 || []).forEach(row => {
      const cloned = Object.assign({}, row, {
        stt: stt++,
        cbm: row.cbm || cbmMap12.get(String(row.invoice || '').toUpperCase()) || 0
      });
      out.push(cloned);
    });

    return out;
  }

  function buildFullNishiCustomer(Defaults) {
    const sample12 = Defaults.createSampleData122026();
    const periods = getAllFivePeriods();
    const fullFolOut = buildFullFollowingOutgoing(sample12.following.outgoing);

    const cust = {
      id: 'cust_nishi',
      code: 'NISHI',
      color: '#1f4e78',
      note: 'Nishi Tokyo Chemix • Hợp đồng 92/2026/KCTC NQ (Đã nạp đủ 5 kỳ T08–T12/2026)',
      createdAt: '2026-08-01',
      meta: Object.assign({}, Defaults.DEFAULT_META, {
        periodMode: 'cycle',
        cycleStartMonth: '2026-11',
        billingPeriod: '2026-12',
        nishiDebitNo: 'DN 281-2026',
        nishiDebitDate: '2026-12-25',
        kctcDebitNo: '01-DN 12-2026',
        kctcDebitDate: '2026-12-25',
        exRate: 26080,
        vatRate: 8
      }),
      rates: JSON.parse(JSON.stringify(Defaults.DEFAULT_RATES)),
      tariffItems: JSON.parse(JSON.stringify(Defaults.DEFAULT_TARIFF_ITEMS)),
      following: {
        incoming: buildFollowingIncoming(),
        outgoing: fullFolOut,
        palletBalanceByPeriod: {
          '2026-08': 54,
          '2026-09': 40,
          '2026-10': 109,
          '2026-11': 83,
          '2026-12': 61
        }
      },
      periods
    };
    Defaults.syncRatesFromTariff(cust);
    return cust;
  }

  window.KonoikeApp.NishiHistory = {
    buildFollowingIncoming,
    getAllFivePeriods,
    buildFullFollowingOutgoing,
    buildFullNishiCustomer
  };
})();
