// LED WallPro — Hardware Catalog, Diagnostics & Field Guide Data (ES Module)
// Zero external dependencies; matches Connect Media Solutions Android hardware core.

export const ENGINEERING_DISCLAIMER =
  'Indicative engineering estimate; verify structural drawings and site load on-site.';

export const LENGTH_UNITS = {
  ft: { key: 'ft', label: 'FT', name: 'Feet', toMm: 304.8 },
  m: { key: 'm', label: 'M', name: 'Meters', toMm: 1000.0 },
  in: { key: 'in', label: 'IN', name: 'Inches', toMm: 25.4 },
  mm: { key: 'mm', label: 'MM', name: 'Millimeters', toMm: 1.0 },
};

export const AC_SUPPLIES = {
  three_400: { key: 'three_400', label: '3Φ 400/415V (IN/EU)', lineV: 415, isThreePhase: true },
  single_230: { key: 'single_230', label: '1Φ 230V (IN/EU)', lineV: 230, isThreePhase: false },
  three_208: { key: 'three_208', label: '3Φ 208V (US)', lineV: 208, isThreePhase: true },
  single_120: { key: 'single_120', label: '1Φ 120V (US)', lineV: 120, isThreePhase: false },
};

export const MOUNTING_TYPES = [
  { key: 'WALL_MOUNT', label: 'Wall Mount' },
  { key: 'MAGNETIC_FRAME', label: 'Magnetic (MS Frame)' },
  { key: 'GROUND_STACK', label: 'Ground Stack' },
  { key: 'TRUSS_HANGING', label: 'Truss / Hanging' },
  { key: 'UNIPOLE', label: 'Unipole / Billboard' },
];

export const SPARES_PRESETS = {
  MINIMAL: { key: 'MINIMAL', label: 'Minimal 2%', modulePct: 0.02, smpsPct: 0.05, rxPct: 0.03 },
  STANDARD: { key: 'STANDARD', label: 'Standard 5%', modulePct: 0.05, smpsPct: 0.08, rxPct: 0.05 },
  CRITICAL: { key: 'CRITICAL', label: 'Critical 8%', modulePct: 0.08, smpsPct: 0.12, rxPct: 0.08 },
};

export const DEFAULT_BRAND = {
  companyName: 'Connect Media Solutions',
  whiteLabelActive: false,
  customBrandName: '',
  tagline: 'LED Video Wall Supplier & Installation',
  phone: '+91 8299883006',
  email: 'info@connectmediasolutions.in',
  website: 'connectmediasolutions.in',
  portalUrl: 'calc.connectmediasolutions.in',
  address: 'CK 15/13, Sudiya, Varanasi, Uttar Pradesh — 221001',
  gstin: '09AOXPR4212G1ZI',
  gstNote: 'Attach alongside Swipe Billing App GST Invoice',
  hsnCode: '8528',
  showQr: true,
  logoDataUrl: '',
};

export const PIXEL_PITCHES = [
  // Indoor
  { id: 'p0_93_in', code: 'P0.93', pitchMm: 0.9375, env: 'INDOOR', usage: 'Broadcast / Command Center', fine: true, rental: false, pkg: 'COB / Mini-LED 0606', density: 1137777, modW: 300, modH: 168, resW: 320, resH: 180, maxW: 28, volt: 4.2, scan: '1/45', hz: 3840, bits: 16, nits: 600, ip: 'IP54 Front', minM: 0.9, optM: 2.0, maxM: 15, kgSqM: 24, ic: 'PWM High-Refresh (MBI5252 / ICN2153)' },
  { id: 'p1_25_in', code: 'P1.25', pitchMm: 1.25, env: 'INDOOR', usage: 'Boardroom / Studio', fine: true, rental: false, pkg: 'SMD1010 Black', density: 640000, modW: 320, modH: 160, resW: 256, resH: 128, maxW: 30, volt: 4.5, scan: '1/64', hz: 3840, bits: 16, nits: 700, ip: 'IP30', minM: 1.2, optM: 2.5, maxM: 20, kgSqM: 25, ic: 'ICN2153 / MBI5153' },
  { id: 'p1_53_in', code: 'P1.53', pitchMm: 1.538, env: 'INDOOR', usage: 'Conference / Showroom', fine: true, rental: false, pkg: 'SMD1212 Black', density: 422500, modW: 320, modH: 160, resW: 208, resH: 104, maxW: 28, volt: 5.0, scan: '1/52', hz: 3840, bits: 14, nits: 800, ip: 'IP30', minM: 1.5, optM: 3.0, maxM: 25, kgSqM: 24.5, ic: 'ICND2153 / SM16380' },
  { id: 'p1_86_in', code: 'P1.86', pitchMm: 1.86, env: 'INDOOR', usage: 'Auditorium / Retail', fine: true, rental: false, pkg: 'SMD1515 Black', density: 288906, modW: 320, modH: 160, resW: 172, resH: 86, maxW: 26, volt: 5.0, scan: '1/43', hz: 3840, bits: 14, nits: 800, ip: 'IP30', minM: 1.8, optM: 4.0, maxM: 30, kgSqM: 24, ic: 'ICN2153 / FM6363' },
  { id: 'p2_0_in', code: 'P2.0', pitchMm: 2.0, env: 'INDOOR', usage: 'Hotel Ballroom / Retail', fine: true, rental: false, pkg: 'SMD1515 Black', density: 250000, modW: 320, modH: 160, resW: 160, resH: 80, maxW: 25, volt: 5.0, scan: '1/40', hz: 3840, bits: 14, nits: 850, ip: 'IP30', minM: 2.0, optM: 4.5, maxM: 35, kgSqM: 23.5, ic: 'ICN2037 / ICN2153' },
  { id: 'p2_5_in', code: 'P2.5', pitchMm: 2.5, env: 'INDOOR', usage: 'Mall / Church / Stage', fine: false, rental: false, pkg: 'SMD2121 Black', density: 160000, modW: 320, modH: 160, resW: 128, resH: 64, maxW: 24, volt: 5.0, scan: '1/32', hz: 3840, bits: 14, nits: 900, ip: 'IP30', minM: 2.5, optM: 5.5, maxM: 40, kgSqM: 23, ic: 'ICN2037 / MBI5124' },
  { id: 'p2_97_in', code: 'P2.97', pitchMm: 2.976, env: 'INDOOR', usage: 'Live Events / Rental', fine: false, rental: true, pkg: 'SMD2121', density: 112896, modW: 250, modH: 250, resW: 84, resH: 84, maxW: 32, volt: 5.0, scan: '1/28', hz: 3840, bits: 14, nits: 1000, ip: 'IP40', minM: 3.0, optM: 6.5, maxM: 45, kgSqM: 28, ic: 'MBI5153 / ICN2153' },
  { id: 'p3_0_in', code: 'P3.0', pitchMm: 3.0, env: 'INDOOR', usage: 'Banquet / Exhibition', fine: false, rental: false, pkg: 'SMD2121', density: 111111, modW: 192, modH: 192, resW: 64, resH: 64, maxW: 20, volt: 5.0, scan: '1/32', hz: 1920, bits: 14, nits: 1000, ip: 'IP30', minM: 3.0, optM: 7.0, maxM: 50, kgSqM: 24, ic: 'MBI5124 / SM16208' },
  { id: 'p3_91_in', code: 'P3.91', pitchMm: 3.91, env: 'INDOOR', usage: 'Concert / Rental Stage', fine: false, rental: true, pkg: 'SMD2121', density: 65536, modW: 250, modH: 250, resW: 64, resH: 64, maxW: 30, volt: 5.0, scan: '1/16', hz: 3840, bits: 14, nits: 1100, ip: 'IP40', minM: 4.0, optM: 8.5, maxM: 60, kgSqM: 26, ic: 'ICN2037 / ICN2153' },
  { id: 'p4_0_in', code: 'P4.0', pitchMm: 4.0, env: 'INDOOR', usage: 'Indoor Lobby / Atrium', fine: false, rental: false, pkg: 'SMD2121', density: 62500, modW: 320, modH: 160, resW: 80, resH: 40, maxW: 24, volt: 5.0, scan: '1/20', hz: 1920, bits: 14, nits: 1200, ip: 'IP30', minM: 4.0, optM: 9.0, maxM: 65, kgSqM: 23, ic: 'MBI5124 / SM16208' },
  // Outdoor
  { id: 'p2_5_out', code: 'P2.5 Out', pitchMm: 2.5, env: 'OUTDOOR', usage: 'Street Kiosk / Storefront', fine: true, rental: false, pkg: 'SMD1415 Waterproof', density: 160000, modW: 320, modH: 160, resW: 128, resH: 64, maxW: 42, volt: 5.0, scan: '1/16', hz: 3840, bits: 14, nits: 4500, ip: 'IP65/IP54', minM: 2.5, optM: 5.5, maxM: 45, kgSqM: 34, ic: 'ICN2153 / MBI5153' },
  { id: 'p3_076_out', code: 'P3.076', pitchMm: 3.076, env: 'OUTDOOR', usage: 'Retail Facade / Curbside', fine: false, rental: false, pkg: 'SMD1415 / 1515', density: 105625, modW: 320, modH: 160, resW: 104, resH: 52, maxW: 40, volt: 5.0, scan: '1/13', hz: 3840, bits: 14, nits: 5000, ip: 'IP65', minM: 3.0, optM: 6.5, maxM: 55, kgSqM: 35, ic: 'ICN2153 / FM6363' },
  { id: 'p3_91_out', code: 'P3.91 Out', pitchMm: 3.91, env: 'OUTDOOR', usage: 'Outdoor Stage / Festival', fine: false, rental: true, pkg: 'SMD1921 Black', density: 65536, modW: 250, modH: 250, resW: 64, resH: 64, maxW: 45, volt: 5.0, scan: '1/16', hz: 3840, bits: 14, nits: 4800, ip: 'IP65', minM: 4.0, optM: 8.5, maxM: 65, kgSqM: 32, ic: 'MBI5153 / ICN2153' },
  { id: 'p4_out', code: 'P4.0 Out', pitchMm: 4.0, env: 'OUTDOOR', usage: 'Commercial Wall / Plaza', fine: false, rental: false, pkg: 'SMD1921 / 2525', density: 62500, modW: 320, modH: 160, resW: 80, resH: 40, maxW: 40, volt: 5.0, scan: '1/10', hz: 3840, bits: 14, nits: 5500, ip: 'IP65', minM: 4.0, optM: 9.0, maxM: 70, kgSqM: 36, ic: 'ICN2037 / ICN2153' },
  { id: 'p4_81_out', code: 'P4.81 Out', pitchMm: 4.81, env: 'OUTDOOR', usage: 'Outdoor Rental / Sports', fine: false, rental: true, pkg: 'SMD1921 / 2727', density: 43264, modW: 250, modH: 250, resW: 52, resH: 52, maxW: 42, volt: 5.0, scan: '1/13', hz: 3840, bits: 14, nits: 5000, ip: 'IP65', minM: 4.8, optM: 10.5, maxM: 80, kgSqM: 30, ic: 'ICN2037 / MBI5124' },
  { id: 'p5_out', code: 'P5.0 Out', pitchMm: 5.0, env: 'OUTDOOR', usage: 'Highway / Mall Exterior', fine: false, rental: false, pkg: 'SMD2727', density: 40000, modW: 320, modH: 160, resW: 64, resH: 32, maxW: 42, volt: 5.0, scan: '1/8', hz: 1920, bits: 14, nits: 6000, ip: 'IP65', minM: 5.0, optM: 12.0, maxM: 95, kgSqM: 38, ic: 'MBI5124 / SM16208' },
  { id: 'p6_67_out', code: 'P6.67', pitchMm: 6.67, env: 'OUTDOOR', usage: 'Rooftop / Transit Hub', fine: false, rental: false, pkg: 'SMD2727 / 3535', density: 22500, modW: 320, modH: 160, resW: 48, resH: 24, maxW: 38, volt: 5.0, scan: '1/6', hz: 1920, bits: 14, nits: 6500, ip: 'IP65', minM: 6.7, optM: 15.0, maxM: 120, kgSqM: 38, ic: 'MBI5124 / FM6124' },
  { id: 'p8_out', code: 'P8.0', pitchMm: 8.0, env: 'OUTDOOR', usage: 'Stadium / Unipole', fine: false, rental: false, pkg: 'SMD3535', density: 15625, modW: 320, modH: 160, resW: 40, resH: 20, maxW: 36, volt: 5.0, scan: '1/5', hz: 1920, bits: 14, nits: 7000, ip: 'IP65', minM: 8.0, optM: 18.0, maxM: 150, kgSqM: 40, ic: 'MBI5124 / SM16208' },
  { id: 'p10_out', code: 'P10.0', pitchMm: 10.0, env: 'OUTDOOR', usage: 'Highway Billboard', fine: false, rental: false, pkg: 'SMD3535 / DIP346', density: 10000, modW: 320, modH: 160, resW: 32, resH: 16, maxW: 35, volt: 5.0, scan: '1/4', hz: 1920, bits: 14, nits: 7500, ip: 'IP65/IP67', minM: 10.0, optM: 22.0, maxM: 200, kgSqM: 42, ic: 'MBI5124 / 74HC595' },
  { id: 'p16_out', code: 'P16.0', pitchMm: 16.0, env: 'OUTDOOR', usage: 'Mega Billboard / Facade', fine: false, rental: false, pkg: 'DIP346 Oval', density: 3906, modW: 256, modH: 128, resW: 16, resH: 8, maxW: 28, volt: 5.0, scan: 'Static', hz: 3840, bits: 14, nits: 8500, ip: 'IP65/IP67', minM: 16.0, optM: 35.0, maxM: 300, kgSqM: 48, ic: 'MBI5026 Static' },
];

export const CABINETS = [
  { id: 'cab_diecast_600x337', name: 'Die-Cast Al 600×337.5mm (16:9)', mat: 'CNC Die-Cast Al Alloy', w: 600, h: 337, d: 42, kg: 4.6, ip: 'IP30 / IP54 Front', env: 'INDOOR', rental: false },
  { id: 'cab_diecast_640x480', name: 'Die-Cast Al 640×480mm (4:3)', mat: 'Die-Cast Al Alloy', w: 640, h: 480, d: 58, kg: 6.8, ip: 'IP30', env: 'INDOOR', rental: false },
  { id: 'cab_diecast_500x500', name: 'Die-Cast Al 500×500mm Rental', mat: 'Die-Cast Al / Mag', w: 500, h: 500, d: 72, kg: 7.4, ip: 'IP40', env: 'INDOOR', rental: true },
  { id: 'cab_diecast_500x1000', name: 'Die-Cast Al 500×1000mm Rental', mat: 'Die-Cast Al Alloy', w: 500, h: 1000, d: 75, kg: 12.6, ip: 'IP40', env: 'INDOOR', rental: true },
  { id: 'cab_diecast_960x960', name: 'Die-Cast Al 960×960mm Slim', mat: 'Al-Mag Alloy', w: 960, h: 960, d: 82, kg: 21.0, ip: 'IP40', env: 'INDOOR', rental: false },
  { id: 'cab_iron_576x576', name: 'MS Steel Sheet 576×576mm', mat: 'Powder-Coated MS', w: 576, h: 576, d: 110, kg: 14.5, ip: 'IP30', env: 'INDOOR', rental: false },
  { id: 'cab_out_rental_500x500', name: 'Outdoor IP65 Die-Cast 500×500mm', mat: 'Weatherproof Die-Cast Al', w: 500, h: 500, d: 85, kg: 8.8, ip: 'IP65 Front / IP54 Rear', env: 'OUTDOOR', rental: true },
  { id: 'cab_out_rental_500x1000', name: 'Outdoor IP65 Die-Cast 500×1000mm', mat: 'Weatherproof Die-Cast Al', w: 500, h: 1000, d: 88, kg: 15.2, ip: 'IP65 Front / IP54 Rear', env: 'OUTDOOR', rental: true },
  { id: 'cab_out_mag_960x960', name: 'Outdoor Magnesium Alloy 960×960mm', mat: 'Die-Cast Mag-Al Alloy', w: 960, h: 960, d: 98, kg: 26.5, ip: 'IP65 Front / IP65 Rear', env: 'OUTDOOR', rental: false },
  { id: 'cab_out_ms_960x960', name: 'Outdoor MS Waterproof 960×960mm', mat: 'Galvanized MS Steel', w: 960, h: 960, d: 135, kg: 42.0, ip: 'IP65 Front / IP54 Rear', env: 'OUTDOOR', rental: false },
  { id: 'cab_out_ms_1024x768', name: 'Outdoor MS Billboard 1024×768mm', mat: 'Hot-Dip Galv MS', w: 1024, h: 768, d: 150, kg: 44.0, ip: 'IP65', env: 'OUTDOOR', rental: false },
  { id: 'cab_mag_ms_in', name: 'Frameless Magnetic MS Grid (Indoor)', mat: 'No Cabinet • Painted MS Tube Grid', w: 960, h: 480, d: 62, kg: 0.0, ip: 'IP30 Front-Service', env: 'INDOOR', rental: false },
  { id: 'cab_mag_ms_out', name: 'Frameless Magnetic MS Grid (Outdoor)', mat: 'No Cabinet • Epoxy/HDG MS Tube + Rear Canopy', w: 960, h: 480, d: 95, kg: 0.0, ip: 'IP65 Front + Canopy', env: 'OUTDOOR', rental: false },
];

export const SMPS_UNITS = [
  { id: 'smps_5v_40a', label: '5V 40A (200W) Ultra-Slim', v: 5.0, a: 40, w: 200, eff: 86 },
  { id: 'smps_5v_60a', label: '5V 60A (300W) Standard', v: 5.0, a: 60, w: 300, eff: 87 },
  { id: 'smps_5v_70a', label: '5V 70A (350W) Heavy Duty', v: 5.0, a: 70, w: 350, eff: 88 },
  { id: 'smps_4_5v_60a', label: '4.5V 60A (270W) Energy-Save', v: 4.5, a: 60, w: 270, eff: 90 },
  { id: 'smps_4_2v_60a', label: '4.2V 60A (252W) Common-Cathode', v: 4.2, a: 60, w: 252, eff: 91 },
];

export const CONTROLLERS = [
  { id: 'ctrl_tb30', brand: 'NovaStar', model: 'TB30', role: 'Async Multimedia Player', maxPx: 650000, ports: 1, pxPort8: 650000, pxPort10: 320000, inputs: 'HDMI Out / USB / Wi-Fi / LAN', backup: false, series: 'async' },
  { id: 'ctrl_tb60', brand: 'NovaStar', model: 'TB60', role: 'Dual-Mode Sync/Async Player', maxPx: 2300000, ports: 4, pxPort8: 650000, pxPort10: 320000, inputs: 'HDMI Loop / USB / Wi-Fi / 4G opt', backup: false, series: 'async' },
  { id: 'ctrl_vx400', brand: 'NovaStar', model: 'VX400 / MCTRL660', role: 'All-in-One Video Processor', maxPx: 2600000, ports: 4, pxPort8: 650000, pxPort10: 320000, inputs: 'HDMI 1.3 ×2, DVI, 3G-SDI, Fiber', backup: true, series: 'sync' },
  { id: 'ctrl_vx600', brand: 'NovaStar', model: 'VX600', role: 'Mid-Scale Live Processor', maxPx: 3900000, ports: 6, pxPort8: 650000, pxPort10: 320000, inputs: 'HDMI 1.3 ×2, DVI, 3G-SDI, OPT×2', backup: true, series: 'sync' },
  { id: 'ctrl_vx1000', brand: 'NovaStar', model: 'VX1000', role: 'Pro Broadcast Processor', maxPx: 6500000, ports: 10, pxPort8: 650000, pxPort10: 320000, inputs: 'HDMI 1.4, DVI, 3G-SDI, 10G OPT×2', backup: true, series: 'sync' },
  { id: 'ctrl_mctrl4k', brand: 'NovaStar', model: 'MCTRL4K / H2 Series', role: '4K HDR Master Controller', maxPx: 8847360, ports: 16, pxPort8: 650000, pxPort10: 320000, inputs: 'HDMI 2.0, DP 1.2, 12G-SDI, OPT×4', backup: true, series: 'sync' },
];

export const CONTROLLER_ECOSYSTEMS = {
  NOVASTAR: {
    key: 'NOVASTAR',
    label: 'NovaStar',
    controllers: CONTROLLERS,
    receivingCard: {
      model: 'MRV416-N',
      brand: 'NovaStar',
      maxW: 160,
      maxH: 640,
      hub75Ports: 16,
      capacityLabel: '160×640 px (16× HUB75E)',
    },
    software: [
      { name: 'NovaLCT', role: 'Setup & Calibration' },
      { name: 'VNNOX', role: 'Cloud Management' },
    ],
    asyncSoftware: { name: 'ViPlex Express', role: 'Async Publishing' },
  },
  HUIDU: {
    key: 'HUIDU',
    label: 'Huidu',
    controllers: [
      { id: 'ctrl_hd_a4l', brand: 'Huidu', model: 'HD-A4L', role: 'Async Cloud Box', maxPx: 655360, ports: 1, pxPort8: 655360, pxPort10: 320000, inputs: 'HDMI Out / USB / Wi-Fi / LAN', backup: false, series: 'async' },
      { id: 'ctrl_hd_a5l', brand: 'Huidu', model: 'HD-A5L', role: 'Dual-Mode Sync/Async Box', maxPx: 1300000, ports: 2, pxPort8: 650000, pxPort10: 320000, inputs: 'HDMI In/Out / USB / Wi-Fi / 4G opt', backup: false, series: 'async' },
      { id: 'ctrl_hd_a6l', brand: 'Huidu', model: 'HD-A6L', role: '4K Dual-Mode Player', maxPx: 2300000, ports: 4, pxPort8: 650000, pxPort10: 320000, inputs: 'HDMI In/Out / 4K Decode / Wi-Fi', backup: false, series: 'async' },
      { id: 'ctrl_hd_vp620', brand: 'Huidu', model: 'HD-VP620', role: 'All-in-One Video Processor', maxPx: 3900000, ports: 6, pxPort8: 650000, pxPort10: 320000, inputs: 'HDMI ×2, DVI, VGA, Audio, OPT', backup: true, series: 'sync' },
      { id: 'ctrl_hd_vp1020', brand: 'Huidu', model: 'HD-VP1020', role: 'Pro Video Processor', maxPx: 6500000, ports: 10, pxPort8: 650000, pxPort10: 320000, inputs: 'HDMI 2.0, DP, DVI ×2, SDI opt', backup: true, series: 'sync' },
      { id: 'ctrl_hd_vp1640a', brand: 'Huidu', model: 'HD-VP1640A', role: '4K Master Processor', maxPx: 10400000, ports: 16, pxPort8: 650000, pxPort10: 320000, inputs: 'HDMI 2.0 ×2, DP 1.2, 12G-SDI opt', backup: true, series: 'sync' },
    ],
    receivingCard: {
      model: 'R512T',
      brand: 'Huidu',
      maxW: 256,
      maxH: 512,
      hub75Ports: 12,
      capacityLabel: '256×512 px (12× HUB75E)',
    },
    software: [
      { name: 'HDPlayer', role: 'Setup & Playlist' },
      { name: 'XiaoHui Cloud', role: 'Cloud Management' },
    ],
    asyncSoftware: { name: 'HDSet', role: 'Screen Config' },
  },
};

export const STRUCTURAL_METALS = [
  { id: 'metal_ss304', name: 'Stainless Steel 304 / 316 (Fasteners)', shortName: 'SS304/316', corrosionScore: 99, weightScore: 40, strengthScore: 99, costIndex: '$$$$', profile: 'M10/M12 Hex Bolts, Expansion Anchors, Z-Clips' },
  { id: 'metal_al6061', name: 'Aluminum Alloy 6061-T6', shortName: 'Al Alloy 6061', corrosionScore: 95, weightScore: 98, strengthScore: 82, costIndex: '$$$', profile: '40×40×3mm / 50×50×3mm Box or Box-Truss' },
  { id: 'metal_al6063', name: 'Aluminum Extrusion 6063-T5', shortName: 'Al Alloy 6063', corrosionScore: 94, weightScore: 98, strengthScore: 68, costIndex: '$$', profile: '40×40 / 40×80 T-Slot Extruded Profile' },
  { id: 'metal_hdg_ms', name: 'Hot-Dip Galvanized Mild Steel (HDG MS)', shortName: 'Galvanized MS', corrosionScore: 82, weightScore: 45, strengthScore: 96, costIndex: '$$', profile: '50×50×3mm or 75×75×4mm Hollow SHS / ISMB' },
  { id: 'metal_ms_painted', name: 'Mild Steel (MS Hollow Pipe / Angle)', shortName: 'Mild Steel', corrosionScore: 48, weightScore: 45, strengthScore: 95, costIndex: '$', profile: '40×40×2.5mm or 50×50×3mm MS SHS Tube' },
];

export const RX_LED_PATTERNS = [
  { state: 'Healthy', color: 'Green', pattern: '1 flash / sec (steady heartbeat)', meaning: 'Power & Ethernet video signal OK. If black, check HUB75 ribbon or brightness = 0%.' },
  { state: 'Fault', color: 'Green', pattern: '1 slow flash / 3 sec', meaning: '5V power OK, NO Ethernet data signal from upstream cabinet or processor port.' },
  { state: 'Fault', color: 'Green', pattern: '3 rapid flashes / burst', meaning: 'Backup loop active or Ethernet port mismatch / packet error on Cat6.' },
  { state: 'Critical', color: 'Off', pattern: 'RX LED completely dark', meaning: '5V DC missing, reversed polarity, tripped SMPS, or failed receiver card.' },
];

export const FAULT_CHECKLIST = [
  {
    id: 'no_signal',
    category: 'No Signal / Black Wall',
    severity: 'CRITICAL',
    checks: [
      { id: 'ns1', title: 'Processor LCD shows active input resolution?', action: 'If "No Input", replace >10m HDMI with AOC fiber or lock laptop to 1920×1080 @ 60Hz.' },
      { id: 'ns2', title: 'Front panel BLACK / FREEZE mode disabled & brightness > 20%?', action: 'Toggle Blackout OFF on VX/MCTRL controller and inspect brightness schedule.' },
      { id: 'ns3', title: 'Main Cat6/Fiber trunk link LEDs active at Cabinet #1?', action: 'Swap main trunk cable (keep copper ≤ 80m, use OS2 SFP+ fiber beyond 80m).' },
      { id: 'ns4', title: 'Screen Connection mapping intact in NovaLCT?', action: 'Re-send saved topology mapping and click "Save to Hardware".' },
    ],
  },
  {
    id: 'dead_module',
    category: 'Dead Module / Row / Cabinet',
    severity: 'MEDIUM',
    checks: [
      { id: 'dm1', title: 'Measure 5V DC directly at module +/- pins (expect 4.85–5.15V)', action: 'Power OFF & check resistance across +/- before replacing; ~0Ω indicates shorted PCB.' },
      { id: 'dm2', title: 'Reseat or swap 16-pin HUB75 ribbon cable (power OFF first)', action: 'Check pin-1 red stripe orientation; damaged ribbon cuts R/G/B or CLK/LAT.' },
      { id: 'dm3', title: 'Cascade break: focus on link between LAST working & FIRST dead tile', action: 'Bypass test from working OUT to 2nd dead IN to pinpoint bad 74HC245 buffer IC.' },
      { id: 'dm4', title: 'Full horizontal row dead / column stuck ("caterpillar")?', action: 'Row = 4953 MOSFET fault; Caterpillar = replace single shorted SMD bead along break.' },
    ],
  },
  {
    id: 'smps_trip',
    category: 'SMPS Fault / Breaker Tripping',
    severity: 'CRITICAL',
    checks: [
      { id: 'st1', title: 'RCCB/ELCB trips instantly?', action: 'Do NOT bypass permanently! Isolate columns to find wet AC joint; use 100mA Type-A RCCB for >15 outdoor SMPS.' },
      { id: 'st2', title: 'MCB snaps instantaneously on switch-ON?', action: 'Direct L-N short! Check pinched cable under bolts or blown SMPS bridge rectifier (<5Ω L-N).' },
      { id: 'st3', title: 'MCB trips after 5–20 min on bright white?', action: 'Balance loads across R/Y/B phases, clamp current ≤ 80% MCB, and IR-scan lugs (<65°C).' },
      { id: 'st4', title: 'Check SMPS cooling fan & output ripple (< 80mV AC)', action: 'Clean dusty fan vents; replace SMPS if output sags below 4.7V under white pattern.' },
    ],
  },
  {
    id: 'flicker',
    category: 'Flickering / Camera Banding',
    severity: 'HIGH',
    checks: [
      { id: 'fl1', title: 'Stops on internal processor Test Pattern?', action: 'Yes = video source/HDMI/GPU issue. No = AC voltage sag, earth loop, or Cat6 fault.' },
      { id: 'fl2', title: 'Measure Neutral-to-Earth AC voltage (< 2.0V AC required)', action: 'Floating earth causes shimmer & shock hazard — bond frame to <2Ω earth pit.' },
      { id: 'fl3', title: 'Pink tint + flicker on 100% white?', action: 'DC voltage drop (<4.5V): Blue/Green need 3.1V while Red needs 2.0V. Thicken jumper to 2.5mm².' },
      { id: 'fl4', title: 'Rolling bars only on phone / DSLR camera?', action: 'Raise refresh rate to 3840Hz in NovaLCT, enable Genlock, set shutter to 1/50s or 1/60s.' },
    ],
  },
  {
    id: 'moisture_hdr',
    category: 'Moisture / Color / HDR Issues',
    severity: 'HIGH',
    checks: [
      { id: 'mh1', title: 'Outdoor dampness or rain droplets inside cabinet?', action: 'Isolate power, dry thoroughly with warm dry air (never heat-gun >50°C), clean oxidation with 99% IPA.' },
      { id: 'mh2', title: 'Check U-shaped drip loops & bottom weep vents', action: 'Missing drip loops cause ~60% of rainwater failures. Never silicone-plug bottom drain slots.' },
      { id: 'mh3', title: 'HDR / 10-bit washed out or flashing artifacts?', action: '10-bit HDR halves per-port capacity (320k px/port vs 650k px/port in 8-bit)! Verify port count.' },
      { id: 'mh4', title: 'Swapped colors or bright patch after spare swap?', action: 'Read/resend .rcfgx from neighbor cabinet, run seam calibration, confirm same factory LED bin.' },
    ],
  },
];

export const INSTALL_GUIDE_SECTIONS = [
  {
    id: 'install',
    title: '1. Structure & Cabinet Installation',
    env: 'Indoor / Outdoor',
    items: [
      'Project a continuous cross-line laser datum; keep frame plumb & flat within ±1.0 mm (indoor) or ±2.0 mm (outdoor).',
      'Indoor ≤280 kg wall-mounts: Al Alloy 6063-T5 T-slot extrusion or painted MS SHS grid. Hanging/truss: Al Alloy 6061-T6 mandatory.',
      'Outdoor fixed billboards/unipoles: Hot-Dip Galvanized MS (85µm + PU) or Al 6061 coastal with SS304/SS316 bolts & lock-nuts.',
      'Stack cabinets bottom-center outward so weight distributes symmetrically and seams lock flush without bowing.',
      'Fine-pitch (≤P2.0): wear ESD gloves and use a magnetic vacuum suction tool only — zero thumb pressure on SMD diodes.',
    ],
  },
  {
    id: 'grounding',
    title: '2. Power, Grounding & Surge Protection',
    env: 'Critical Safety',
    items: [
      'Target dedicated earth pit resistance < 2.0 Ω (dual copper-bonded pits for outdoor structures) bonded via 16 mm² Cu.',
      'Verify AC Neutral-to-Earth < 2.0V AC before plugging in processors or media servers to prevent HDMI port burnout.',
      'Install Type-2 SPD Surge Arrestor (40kA outdoor / 20kA indoor) and RCCB (100mA Type-A outdoor / 30mA indoor).',
      'Balance R, Y, B phases evenly across cabinet columns and keep continuous load ≤ 80% of MCB & SMPS ratings.',
      'Use stagger-on PLC timers (1–2s per column) on outdoor walls >10 kW to prevent massive SMPS inrush trips.',
    ],
  },
  {
    id: 'sealing',
    title: '3. Weather Sealing & Drip Loops',
    env: 'Outdoor IP65',
    items: [
      'Form mandatory U-shaped DRIP LOOPS on every AC and Cat6 cable before entering cabinet bottom glands.',
      'Apply ONLY neutral-cure (oxime/alcohol) UV silicone — acidic acetoxy silicone corrodes copper PCBs and silver LED pins!',
      'Seal top rain canopy flashing and vertical seams; NEVER clog bottom weep drain holes (needed for condensation escape).',
      'Keep copper Cat6 STP (T568B) runs ≤ 80m and separated ≥ 15 cm from high-current AC feeders; convert >80m to OS2 fiber.',
      'Apply thin dielectric silicone grease to outdoor PowerCON/EtherCON gaskets and cap unused sockets.',
    ],
  },
  {
    id: 'commissioning',
    title: '4. Commissioning & Handover Checklist',
    env: 'Sign-Off',
    items: [
      'Megger-test all outdoor AC circuits (> 1 MΩ L–E/N–E) before first energization; spot-check SMPS outputs at 4.85–5.15V DC.',
      'Load verified .rcfgx, map physical cabinet topology, enable redundancy loop if wired, and click "Save to Hardware".',
      'Inspect solid Red, Green, Blue, White, Black, and 10% Gray patterns at 1m and 5m for dead dots or color shift.',
      'Program auto-brightness sensor curve (Day: 85–100%, Dusk: 45%, Night: 12–20% saves ~65% power and avoids glare).',
      'Run 24 hr (indoor) / 48 hr (outdoor) burn-in + IR lug check (< 65°C). Archive .rcfgx, breaker schedule & spare bin stamp on USB.',
    ],
  },
  {
    id: 'magnetic_ms',
    title: '5. Magnetic Direct-Mount (MS Frame, No Cabinet)',
    env: 'Indoor / Outdoor',
    items: [
      'Use ONLY ferromagnetic Mild Steel (MS) hollow square tubes — magnets do NOT stick to Aluminum or SS304/316 without welded MS flat strips.',
      'Space horizontal MS rails accurately to match module height (e.g. 160 mm / 250 mm) so all 4 corner magnets sit completely flat on steel.',
      'Indoor: 25×25×1.6 mm MS tube with laser flatness ≤ ±1.0 mm, red-oxide primer + matte black enamel, slim 5V SMPS behind rail bays.',
      'Outdoor: 40×40×2.0 mm epoxy-coated / HDG MS frame, IP65 front+rear potted modules, rear waterproof canopy, drip loops & SS304 safety tether wires on every module.',
      'Always use M4/M6 neodymium high-pull magnetic feet (never cheap ferrite) and a vacuum suction tool for front-service removal without bending LED pins.',
    ],
  },
];
