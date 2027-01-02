// The cars the customizer knows. All of them are in the same firmware (MHI2Q_ER_AUG22_P5092_MU1329) on every MMI. The code finds
// everything in a car's files by name; here are the names, the originals' checksums and what was measured in the pictures.

// Pictures of the car menu's pages that contain bits of Audi's silver car (left-hand drive): [what to do, outline].
//   cut    take it out: the 3D car behind the picture shows
//   light  take only the light out, the shading stays
//   trim   cut, dark: chrome trim, for the black optic only: taken out, or made black
//   paint  the paint's colour (where the picture covers the 3D car, or shows a part that it does not have); with two numbers behind the outline: only
//          on the left, from the first to the second the 3D car takes over
// The ready-made look (tools/build_au492_mod.py) leaves them as they are. These pages have the same picture in the Avant, the sedan and most in the allroad.
const DOORS = {
  'Overlays_AU491/HUD.png': [['paint', [[205, 372], [268, 338], [330, 372], [530, 482], [205, 482]]]],     // door
  'Overlays_AU491/HUD_RHD.png': [['paint', [[205, 414], [630, 340.5], [702, 327], [702, 484], [205, 484]]]],
  'Overlays_AU491/nightvision.png': [['cut', [[132, 246], [139, 244], [160, 242], [160, 264], [132, 264]]]],  // hood
  'Overlays_AU491/laneAssist.png': [['cut', [[50, 162], [75, 162], [75, 193], [50, 193]]]],                 // mirror
  'Overlays_AU491/umluft.png': [['light', [[-4, 26], [10, 28], [24, 38], [44, 49], [60, 58], [56, 66], [30, 60], [-4, 50]]]],   // door
  'Overlays_AU491/zentralverriegelung.png': [['grille', [[180, 90], [272, 90], [272, 144], [180, 144]]]],     // grille with rings
};
const SEATS_Q7 = [['cut', [[160, -4], [242, -4], [242, 6], [160, 6]]], ['paint', [[17, 58], [60, 60], [50, 122], [178, 129], [178, 141], [17, 130]]], ['paint', [[208, 66], [224, 68], [210, 100], [180, 136], [150, 130], [150, 106], [176, 100], [200, 90]]], ['fade', [19, 58, 61, 134]]];
const pic = (name, size, kind) => ({ name, size, kind });
// cameras that are the same for the Avant and the sedan: main menu, trailer assist, boot animation
const MAIN = [[-0.5928, -0.02307, 0.80502, -0.21373], [0.12562, 0.98471, 0.12072, -0.87881], [0.79549, -0.17269, 0.58083, 24.29421]];
const TRAILER = { M: [[0, 0, -1, 0], [-0.77851, 0.62764, 0, 2.07155], [-0.62764, -0.77851, 0, 8.51785]], F: 1037.25, cx: 510, cy: 75 };
const BOOT = { M: [[0, 0, 1, 0], [0.11909, 0.99288, 0, -0.86839], [0.99288, -0.11909, 0, 13.60033]], F: 1643.02, cx: 246, cy: 183 };

// the A3's boot animations. The MMI chooses by the lettering (StartupImageConfig.txt), so all bodies play the same ones, whatever their names say; Audi's picture is
// always the same car, further left with a longer lettering (bootDx). bootFree: from where to where the floor right of the quattro's car comes in
// keep in the A3s: the headlights (the windscreen's pillar lies beside them), the grille, and in two of them the mirrors' glass, which has the paint's material
// its screen: 800 x 480, and where drive select's part of the scene begins there (measured in the emulator; the pages have it in the file)
const A3_SCREEN = { w: 800, drive: -18 };
/** the grey rim of a wheel arch: a piece of a ring, from one angle to the other */
const rim = (x, y, r0, r1, from, to) => ['grey', [r0, r1].flatMap((r, k) => Array.from({ length: 13 }, (_, i) => { const a = (from + ((to - from) * (k ? 12 - i : i)) / 12) * Math.PI / 180; return [x + r * Math.cos(a), y - r * Math.sin(a)]; }))];
/** boxes where a page's picture has bits of Audi's silver car in it (roof, window frames, edges): what is grey there goes, what is coloured stays */
const grey = (...boxes) => boxes.map(([a, b, c, d]) => ['grey', [[a, b], [c, b], [c, d], [a, d]]]);
const A3_BOOT = {
  boot: { a4: 'A3_3_Tuerer_NavigationPlus', quattro: 'A3_3_Tuerer_quattro_NavigationPlus', s3: 'S3_3_Tuerer_quattro_NavigationPlus', rs3: 'RS3_5_Tuerer_quattro_NavigationPlus', gtron: 'A3_5_Tuerer_gtron_NavigationPlus' },
  bootSums: {
    S3_3_Tuerer_quattro_NavigationPlus: '684a4a07484e4e1e61950f4d50f5582a9259e5932540e122ee6136f6a2773b08',
    RS3_5_Tuerer_quattro_NavigationPlus: 'a016a864cfe3c52dc1b57189a8a8cdbdebbc2cb697ef2cc17d9f0fa91c848214',
    A3_5_Tuerer_gtron_NavigationPlus: '4f0512db00609da00253710dc519ae9b414dff2de78a6c4a230b28ac4debc34e',
    A3_3_Tuerer_NavigationPlus: '31603d70396ceb35d709fe42d013d0063eb59fc4e659d9275d76a9c924826c3b',
    A3_3_Tuerer_quattro_NavigationPlus: '1d34bdf0febd21bbfdfe823c3a596070b8e0e6dfe0f0aae946c774f76205e162',
  },
  bootLabels: { a4: 'A3', quattro: 'A3 quattro' }, bootDx: { quattro: -70 }, bootBox: { x: 85, y: 85, w: 360, h: 300 }, bootFree: [385, 414],
  bootShadow: [[10, 262], [350, 262], [358, 292], [2, 292]], bootDown: 129,
};
const A3_BOOT_VIEW = { M: [[-0.00337, 0, 0.99999, 0], [0.11559, 0.9933, 0.00039, -0.79464], [0.99329, -0.11559, 0.00334, 14.58266]],
        F: 1474.39759, cx: 179.63164, cy: 151.03301 };

// what the other cars have in common. CUBE: the studio lights' and the scene's pictures by the names that the A4's have
const nodes = (places, parts) => places.flatMap((p) => parts.map((n) => `/Prefabs/${p}${n}`));
const CUBE = { 'Cubemap/minus_z.png': 'Cubemap/Mo_2/carCube_minus_z.png', 'Cubemap/plus_y.png': 'Cubemap/Mo_2/carCube_plus_y.png', 'Cubemap/minus_y.png': 'Cubemap/Mo_2/carCube_minus_y.png',
  'Cubemap_Window/grau.png': 'Cubemap/Window/carCube_grau.png', 'Cubemap_Window/plus_y.png': 'Cubemap/Window/carCube_plus_y.png',
  'Gridtexture/grid_new.png': 'Gridtexture/car_grid_new.png', 'Overlays_AU491/Saule_rechts.png': 'Saule_rechts.png', 'Overlays_AU491/WeicheMaske2.png': 'WeicheMaske2.png' };
// the three A5: headlights, their picture from above, the third brake light, grey tones for parts inside; no roof rails
const A5 = { scene: 'A5', tint: 0.3, low: { max: 17, lean: 10, by: 4 }, rims: { min: 17, max: 23, audi: 20 }, keep: [[415, 770, 860, 934], [750, 925, 865, 1000], [803, 1253, 1000, 1275], [1246, 1483, 1360, 1500]],
  housing: [[951, 1093], [1295, 1087], [1306, 1203], [1315, 1230], [1345, 1247], [1323, 1261], [1301, 1273], [1283, 1279], [1266, 1277], [1230, 1272], [1195, 1265], [1160, 1255], [1125, 1244], [1090, 1232], [1055, 1219], [1020, 1206], [984, 1189], [951, 1172]],      // the headlights' inside
  plates: [[[462.9, 1226.1], [509.0, 1204.8], [558.1, 1188.7], [581.5, 1242.2], [536.1, 1259.0], [520.8, 1269.3], [479.7, 1270.0]]],      // and their back wall
  frame: [510, 935, 840, 1186], rails: [],
  blades: [[[481.6, 1325.9], [486.3, 1325.9], [492.9, 1330.7], [509.0, 1330.7], [516.8, 1325.9], [546.1, 1325.9], [554.4, 1330.8], [553.7, 1331.1], [492.2, 1332.7], [488.5, 1331.9]]],      // the bright trims on the front wings and doors
  bootLabels: { a4: 'A5', quattro: 'A5 quattro' } };
// the Q models: other materials (the numbers: see kzb.js), cladding, grille and rails in materials of their own
// where a page's reflections are looked up from, moved: on the A4s' seats page the light met only the two ends of the sill, now it runs along it
const SEATS_A4 = { Sitze: [0, -25, 0] };
// drive select's first lamp. Audi has it behind the A4s, the Q5 and the Q7, whose bonnet is left in the shade. The A4s get the A5's, above the car.
// On the Q5 and Q7 the MMI places it itself, whatever the file says (seen in Audi's software): there it is only made stronger
// the A4s' light: across bonnet and roof as on the A5, where Audi's own point draws it lengthwise and in patches along the doors. Drive select's point, and
// the main menu's, whose picture then reflects as strongly as drive select. light: the studio's line, see build.js
const GLOSSY = { light: 'across', menuShine: [31, -4, 10] };           // on the A5s and the Q2 only these: their drive select has the light across already. On Q5 and Q7 the doors turned grey with it
const ACROSS = { ...GLOSSY, driveShine: [[0, -10, 130], [-20, 9, 26]] };
const ABOVE = { pos: [-8, 60, 18], att: 0.8 }, STRONGER = { att: 1.4 };
const SHADER = 'car_cubeMapShader/';
const Q = { cladding: true, frame: [0, 0, 0, 0], rails: [], trims: [335], windows: [344], raise: ['HUD'] };      // raise: more pages on which a lowered car is raised, because the 3D door shows beside the picture
const Q_MATS = { 298: 'car_surfaceShader/Q7_InteriorBWMaterial', 299: 'car_surfaceShader/Q7_InteriorRGBMaterial', 336: SHADER + 'CarLack_Shader', 337: SHADER + 'Q7_KunstoffMat',
  339: SHADER + 'Q7_RearLights', 340: SHADER + 'Q7_rim', 341: SHADER + 'Q7_Rubber', 345: 'GlassShader/Scheinwerfer_Glass' };
// the parking aid's cameras of the Avant; the allroad uses the Avant's file
const OPS_AVANT = {
  OPS0: { M: [[-0.00006, 0.00069, -1, -0.00635], [-0.7026, 0.71158, 0.00053, -0.24382], [-0.71158, -0.7026, -0.00044, 19.9673]],
    F: 694.51, cx: 55.5, cy: 94.5 },
  // Audi's cameras for the two pictures from above stand a little to one side (the upright one by 6 degrees): these look
  // straight down, so the car is seen the same on both sides
  OPS1: { M: [[1, 0, 0, -0.00324], [0, 0, -1, 0], [0, -1, 0, 20.80861]],
    F: 803.03, cx: 143.0, cy: 64.0, side: true },
  OPS2: { M: [[0, 0, -1, 0], [-1, 0, 0, 0.00621], [0, -1, 0, 29.80055]],
    F: 915.12, cx: 51.0, cy: 113.5 },
};

export const MODELS = {
  AU492: {
    id: 'AU492', kinds: ['sline', 'sfront', 's', 'rs4'], sport: { s: 'S4', rs4: 'RS4' }, menuAt: [91, 111], driveLamp: ABOVE, pageShine: SEATS_A4, ...ACROSS, key: 'avant', label: 'A4 Avant', tried: true, bumpers: true,          // tried in a car
    sums: {       // the five files, in the installer's order
      MEKKA_COMPASS_AU492: '94882add6a0fd8868cd9a9ed7a74d04c7ec1863fc02d7f79b66d81f7db01efdb',
      OPS_AU492: 'a20910067f4e7b56e4b4843faedeb488bd6cda2918c0b10bf56cf9537cfe56a9',
      ARA_AU492: '855f1ce3c4d5dc0600aed4f1ee63fd1bc5c0d8cb9e9ea0d71cb2c2e1b175c46b',
      CARMENU_AU492: '9f218ed70c5608857b677989610db9e411e436a54948cbcba6bf65e8e34be91f',
      MAINWIZARD_AU492: '68d312736968af37d683f37d8df040ec48a9ad389e3752c6422eb9f6b2d999af',
    },
    boot: { a4: 'A4_avant_NavigationPlus', quattro: 'A4_avant_quattro_NavigationPlus' },
    bootSums: { A4_avant_NavigationPlus: 'e32fb21b6e5090d074f6868b05003c72c3d90cd57aa1a3e0f05c2be857db3e1c',
      A4_avant_quattro_NavigationPlus: '4f94bf4561dba8cdbb5105ddf4a1b0818dfcea75a7540804df870a9be44b407a' },
    // the 3D model
    meshes: { Exterior: 'AU492_Exterior', Glas: 'AU492_Glas', Interior: 'AU492_Interior', Tires: 'AU492_Tires', Reflection: 'AU492_Reflection' },
    images: { ATLAS: 'Car_Tex/AU492_Atlas_BW.png', ATLAS_RGB: 'Car_Tex/AU492_Atlas_RGB.png' },
    nodes: ['AU492', 'AU492_RHD'].flatMap((p) => ['Exterior', 'Glas', 'Interior'].map((n) => `/Prefabs/${p}/b9/Au492/${n}`)),      // lowered
    clips: { AdBlue: 'AdBlue_492' },              // the page has two camera positions, one for each car
    keep: [[795, 1025, 1280, 1230], [1362, 1186, 1500, 1234], [1208, 1246, 1305, 1297]],      // body texture (of 1500): headlight, its picture from above, badge
    doors: { ...DOORS,
      'Overlays_AU492/Belegung_Lenkradtaste_AU492.png': [
        ['light', [[240, 314], [260, 320], [400, 337], [500, 357], [645, 387], [645, 482], [240, 482]]],        // door
        ['light', [[560, 45], [645, 40], [645, 74], [560, 82]]],                                                // roof
        ['dark', [[333, 303], [345, 305], [400, 319], [500, 339], [600, 359], [628, 364], [642, 350], [646, 362],
          [633, 377], [600, 370], [500, 350], [400, 329], [340, 314]]]],                                        // window trim
      'Overlays_AU492/SideAssist_492.png': [
        ['cut', [[205, 125], [285, 125], [285, 150], [205, 140]]], ['cut', [[240, 300], [372, 300], [372, 322], [240, 322]]],   // hood, rear
        ['cut', [[150, 143], [167, 143], [167, 166], [150, 166]]], ['cut', [[336, 243], [350, 243], [350, 257], [336, 257]]]],  // mirror
      'Overlays_AU492/RDK_AU492.png': [['solid', [[204, 98], [224, 101], [230, 106], [231, 112], [226, 118], [214, 122]]], ['solid', [[54, 181], [68, 181], [70, 192], [58, 196]]]],      // mirror, wheel arch
      'Overlays_AU492/AdBLue_AU492.png': [['trim', [[-6, -6], [260, -6], [260, 20], [-6, 20]]],                 // roof rail
        ['paint', [[154, 108], [156, 98], [163, 80], [174, 80], [174, 112], [162, 130], [154, 130], [154, 119], [159, 112]]]],      // fuel flap
      'Overlays_AU492/Sitze_AU492_RHD.png': [['trim', [[130, -7], [257, -7], [257, 19], [130, 15]]]],
      'Overlays_AU492/Sitze_AU492.png': [['trim', [[133, -6], [260, -6], [260, 20], [133, 16]]],                // roof rail
        ['cut', [[15, 54], [27, 47], [33, 40], [66, 23], [75, 23], [75, 30], [56, 37], [38, 47], [28, 57], [22, 62], [15, 62]]]],   // pillar
    },
    // the pictures of the car on the other screens
    pictures: {
      MAINWIZARD: [pic('decorators/AU491/mw_B9_AVANT.png', [331, 173], 'main')],
      MEKKA_COMPASS: [pic('mekka_car_492.png', [141, 117], 'rear')],
      OPS: [pic('perspective/ops_car_au492.png', [111, 189], 'top'),
        pic('liegend/ops_car_au492.png', [286, 128], 'top'), pic('ops_car_au492.png', [102, 227], 'top')],
      ARA: [pic('ara_car_backdrop_b9avant_g22.png', [1024, 440], 'ara')],
    },
    menu: { scale: 1, dx: 0, dy: 0 },                        // how the main menu picture lies compared to the Avant's
    views: {                                 // the pictures' cameras, see carpics.js
      MAINWIZARD0: { M: MAIN, F: 1419.41, cx: 165.5, cy: 86.5 },
      MEKKA_COMPASS0: { M: [[0.0004, 0.00151, -1, 0.00093], [-0.12156, 0.99258, 0.00145, -0.91559], [-0.99258, -0.12156, -0.00058, 27.88246]],
        F: 1315.38, cx: 70.5, cy: 58.5 },
      ...OPS_AVANT,
      ARA0: TRAILER, boot: BOOT,
    },
  },

  AU491: {
    id: 'AU491', kinds: ['sline', 's', 'rs4'], sport: { s: 'S4', rs4: 'RS4' }, menuAt: [91, 115], driveLamp: ABOVE, pageShine: SEATS_A4, ...ACROSS, key: 'sedan', label: 'A4 sedan', tried: false, bumpers: true,
    sums: {
      MEKKA_COMPASS_AU491: '07365d364e83e6cdc01599734919abdc0ac14b1b618ebfc5bd1bf56db43e1851',
      OPS_AU491: 'b1f0bc9ee135fd88047922456aa6f2d90d753b0fc08790eb4295813ae7b072e0',
      ARA_AU491: 'e1ade055d465a0675058c0f6760bdf4d73ee2dfa8f5dd5c94d9aa18988e56a7d',
      CARMENU_AU491: '5f3e6e82c059b839061089594c62fc255a136b400245f77b566081433e6839a2',
      MAINWIZARD_AU491: '5427468fbd17f98596656a322c85f6fb23522db1f5a78a47b189517c6cfa68ce',
    },
    boot: { a4: 'A4_NavigationPlus', quattro: 'A4_quattro_NavigationPlus' },
    bootSums: { A4_NavigationPlus: 'e21641490f3ae1c3951afa54db5640a6eb058d52cde86d04093c19ff848b4f5f',
      A4_quattro_NavigationPlus: 'ab410373c46d6cf546698319b6df46155fe996f1a9c061179636c41c83a0122a' },
    meshes: { Exterior: 'AU491_Exterior', Glas: 'AU491_Glas', Interior: 'AU491_Interior_x1', Tires: 'AU491_Tires', Reflection: 'AU491_ReflModel' },
    images: { ATLAS: 'Car_Tex/AU491_Atlas_BW.png', ATLAS_RGB: 'Car_Tex/AU491_Atlas_RGB.png' },
    nodes: ['AU491', 'AU491_RHD'].flatMap((p) => ['Exterior', 'Glas', 'Interior'].map((n) => `/Prefabs/${p}/Q7/Au491/AU491_${n}`)),
    keep: [[795, 1025, 1280, 1230], [1364, 1051, 1500, 1102], [1208, 1246, 1305, 1297], [15, 1381, 98, 1440]],      // where the Avant has the second one, the sedan has its boot lid; the last one: the rings at the back, here with the paint's material
    rails: [[1208, 1246, 1310, 1290], [15, 1381, 98, 1440]], frayed: [[1302, 1307, 1424, 1318]],
    doors: { ...DOORS, 'Overlays_AU491/Reifendruckkontrolle.png': [['solid', [[204, 90], [224, 91], [230, 97], [229, 105], [222, 112], [214, 118]]]],      // beside the mirror
                                             // its pictures of the seats and the steering wheel have no silver car in them
      'Overlays_AU491/sideAssist.png': [
        ['cut', [[205, 125], [285, 125], [285, 150], [205, 140]]], ['cut', [[253, 340], [357, 340], [357, 352], [253, 352]]],        // hood, bumper
        ['cut', [[150, 143], [167, 143], [167, 166], [150, 166]]],                                                                   // mirror
        ['cut', [[222, 253], [234, 253], [234, 281], [222, 281]]], ['cut', [[361, 299], [373, 299], [373, 315], [361, 315]]]],       // pillar, tail
      'Overlays_AU491/adblue.png': [['paint', [[154, 80], [156, 70], [163, 52], [174, 52], [174, 84], [162, 102], [154, 102], [154, 91], [159, 84]]]],   // fuel flap
    },
    pictures: {
      MAINWIZARD: [pic('decorators/AU491/mw_B9_lIMO.png', [330, 168], 'main')],
      MEKKA_COMPASS: [pic('mekka_car_491.png', [141, 117], 'rear')],
      OPS: [pic('perspective/ops_car_au491.png', [111, 190], 'top'),
        pic('liegend/ops_car_au491.png', [288, 128], 'top'), pic('ops_car_au491.png', [102, 227], 'top')],
      ARA: [pic('ara_car_backdrop_b9_g22.png', [1024, 440], 'ara')],
    },
    menu: { scale: 0.99, dx: 0.9, dy: -3.7 },                        // how the main menu picture lies compared to the Avant's
    views: {                                 // the pictures' cameras, see carpics.js
      MAINWIZARD0: { M: MAIN, F: 1405.22, cx: 164.745, cy: 81.935 },
      MEKKA_COMPASS0: { M: [[0.00116, -0.00065, -1, -0.00071], [-0.12007, 0.99277, -0.00079, -0.90576], [-0.99277, -0.12007, -0.00107, 25.52697]],
        F: 1200.09, cx: 70.5, cy: 58.5 },
      OPS0: { M: [[0.00057, 0.00024, -1, -0.00487], [-0.70083, 0.71333, -0.00023, -0.19995], [-0.71333, -0.70083, -0.00058, 17.84711]],
        F: 621.04, cx: 55.5, cy: 95.0 },
      OPS1: { M: [[0.99992, -0.01289, 0.00015, 0.00069], [0.00015, 0.00061, -1, 0.00263], [-0.01289, -0.99992, -0.00062, 25.99214]],
        F: 1015.48, cx: 144.0, cy: 64.0, side: true },
      OPS2: { M: [[-0.00049, -0.06295, -0.99802, 0.04035], [-0.99984, 0.01773, -0.00063, 0.00838], [-0.01773, -0.99786, 0.06295, 35.06826]],
        F: 1079.74, cx: 51.0, cy: 113.5 },
      ARA0: TRAILER, boot: BOOT,
    },
  },

  AU496: {
    id: 'AU496', menuAt: [91, 110], driveLamp: ABOVE, pageShine: SEATS_A4, ...ACROSS, key: 'allroad', label: 'A4 allroad', tried: false,
    sums: {
      MEKKA_COMPASS_AU496: 'c8188f9ab9fc78ccd8898fcfd86e2b77b50228758585deec89ea5bba4818c6ff',
      OPS_AU492: 'a20910067f4e7b56e4b4843faedeb488bd6cda2918c0b10bf56cf9537cfe56a9',
      ARA_AU496: 'd4b35675c91544e76cf82b045aecf0116cb76f165353112ab7849791361952f2',
      CARMENU_AU496: '494d277d43f6dca0259d1701bce06c33d1dcc3fe35cd6bbebf07381c8566886b',
      MAINWIZARD_AU496: '0af34d26cdb6c856657f00704b202c186eed71cdd08070bcb97ff453fe7ad678',
    },
    boot: { quattro: 'A4_allroad_quattro_NavigationPlus' },
    bootSums: {
      A4_allroad_quattro_NavigationPlus: '08c0d5485012e258212e48a2e814a426a1a688f55a6a2a54c473dfde3cf85a96' },
    cladding: true, low: { max: 19, lean: 11, by: 3 }, bootDx: { quattro: -51 }, bootLabels: { quattro: 'A4 allroad' },
    meshes: { Exterior: 'AU_496_Exterior', Glas: 'AU492_Glas', Interior: 'AU_496_Interior', Tires: 'AU_496_Tires', Reflection: 'AU_496_Reflectionmodel' },
    images: { ATLAS: 'Car_Tex/AU496_Atlas_BW.png', ATLAS_RGB: 'Car_Tex/AU492_Atlas_RGB.png' },
    nodes: nodes(['AU496/b9/Au496/', 'AU496_RHD/b9/Au496/'], ['Exterior', 'Glas', 'Interior']),
    clips: { AdBlue: 'AdBlue_492' },
    keep: [[795, 1052, 1280, 1230], [1140, 1025, 1280, 1052], [1362, 1186, 1500, 1234], [1208, 1246, 1305, 1297], [612, 1028, 625, 1256], [5, 1469, 235, 1497], [1268, 1486, 1282, 1500]],      // also the bars of its grille, the silver lip and a dark tone
    plates: [[[1032, 1009], [1143, 1003.5], [1143, 1018], [1051, 1020.5], [1032, 1011]]],      // "allroad" on the front wings
    rails: [[1208, 1246, 1310, 1290], [612, 1028, 625, 1256]],
    doors: {},
    pictures: {
      MAINWIZARD: [pic('decorators/AU491/mw_B9_ALLROAD.png', [334, 175], 'ground')],
      MEKKA_COMPASS: [pic('mekka_car_496.png', [143, 119], 'rear')],
      OPS: [pic('perspective/ops_car_au492.png', [111, 189], 'top'),
        pic('liegend/ops_car_au492.png', [286, 128], 'top'),
        pic('ops_car_au492.png', [102, 227], 'top')],
      ARA: [pic('ara_car_backdrop_b9allroad_g22.png', [1024, 440], 'floor')],
    },
    views: {
      MAINWIZARD0: { M: [[-0.58745, -0.03123, 0.80866, -0.20132], [0.1211, 0.98461, 0.12599, -0.87743], [0.80014, -0.17195, 0.57462, 24.23104]],
        F: 1420.08, cx: 167, cy: 87.5 },
      MEKKA_COMPASS0: { M: [[0.00096, 0.00158, -1, -0.00337], [-0.11683, 0.99315, 0.00146, -0.92487], [-0.99315, -0.11683, -0.00114, 25.70971]],
        F: 1202.04, cx: 71.5, cy: 59.5 },
      ARA0: { M: [[0, 0, -1, 0], [-0.77851, 0.62764, 0, 2.07155], [-0.62764, -0.77851, 0, 8.51783]],
        F: 1073.09, cx: 510.92, cy: 70 },
      boot: { M: [[0, 0, 1, 0], [0.11789, 0.99302, 0, -0.88467], [0.99302, -0.11789, 0, 13.47948]],
        F: 1590.95, cx: 248, cy: 182.06 },
      ...OPS_AVANT,
    },
  },

  AU493: {
    id: 'AU493', kinds: ['s', 'rs'], sport: { s: 'S5', rs: 'RS5' }, menuAt: [86, 118], ...GLOSSY, key: 'a5-sportback', label: 'A5 Sportback', tried: false,
    sums: {
      MEKKA_COMPASS_AU493: '25603f67fee42f54cabc6a864c67b968301365cd9a57ee29ef7affae876e5bf2',
      OPS_AU493: 'fe223eb67e187b83caa33b7b24f08942a130429f50921a27ff0f5004e9696ba9',
      ARA_AU493: 'faf10498589ffc938b445f36beb63fd0294823011bb123cc151670856350f347',
      CARMENU_AU493: '345aae679ff08f628111e69cb6ec9bd90a8db1f5a9dd83ecedd2b33781b056a3',
      MAINWIZARD_AU493: '5a853a1dbd6736270960e6dd390d907913b61ec24672a7a4db631765ec925bba',
    },
    boot: { a4: 'A5_NavigationPlus', quattro: 'A5_quattro_NavigationPlus' },
    bootSums: {
      A5_NavigationPlus: 'db75657b9a64eb1cb39181ef6b4c13cfe56864fa56fd43227bc80d69501d7460',
      A5_quattro_NavigationPlus: 'fc8b89795cf292458e0633fcaefffa684eb4b14e8926cfd2a31fa1e0e4964fec' },
    ...A5, keep: [...A5.keep, [1160, 1058, 1192, 1080]],          // the mirrors' glass: here it has the paint's material
    blades: [[[472.0, 1325.0], [476.1, 1325.0], [482.7, 1329.3], [498.8, 1329.3], [506.8, 1325.0], [538.7, 1325.0], [546.0, 1329.7], [544.9, 1330.3], [484.1, 1331.8], [480.5, 1330.8]]],
    dark: [[88, 1361, 110.6, 1389]],             // the corner between grille and headlight: Audi's body texture is dark there, on this car only
    front: { x: 347.3, y: 1447.5 },
    meshes: { Exterior: 'AU493_Exterior', Glas: 'AU493_Glass', Interior: 'AU493_Interior', Tires: 'AU493_Wheels', Reflection: 'AU493_Mirror' },
    driveShine: [[0, -35, 100], [-20, 9, 26]],          // where drive select's reflections are looked up from: Audi left it at zero, these are the Coupé's
    images: { ...CUBE, ATLAS: 'Car_Tex/AU493_Atlas_BW.png', ATLAS_RGB: 'Car_Tex/AU493_A5_RGB_Atlas_22_07_2015.png' },
    nodes: nodes(['AU493/Q7/AU493/AU493_', 'AU493_RHD/Q7/AU493/AU493_'], ['Exterior', 'Glass', 'Interior']),
    doors: {},
    pictures: {
      MAINWIZARD: [pic('decorators/AU49X/car_ref_493.png', [332, 224], 'ground')],
      MEKKA_COMPASS: [pic('mekka_car_493.png', [160, 124], 'rear')],
      OPS: [pic('perspective/ops_car_au493.png', [109, 187], 'top'),
        pic('liegend/ops_car_au493.png', [300, 135], 'top'),
        pic('ops_car_au493.png', [101, 227], 'top')],
      ARA: [pic('ara_car_backdrop_b9coupe_cabrio_sb_g22.png', [1023, 480], 'floor')],
    },
    views: {
      MAINWIZARD0: { M: [[-0.58781, -0.03871, 0.80807, -0.16054], [0.13731, 0.97959, 0.14681, -0.29329], [0.79726, -0.19725, 0.57049, 25.42661]],
        F: 1481.43, cx: 166, cy: 112 },
      MEKKA_COMPASS0: { M: [[0.0009, 0.00126, -1, -0.00336], [-0.1149, 0.99338, 0.00114, -0.88396], [-0.99338, -0.1149, -0.00104, 22.41157]],
        F: 1153.02, cx: 80, cy: 62 },
      OPS0: { M: [[-0.00132, -0.00045, -1, 0.00757], [-0.71222, 0.70196, 0.00062, -0.0908], [-0.70196, -0.71222, 0.00124, 15.97615]],
        F: 537.85, cx: 54.5, cy: 93.5 },
      OPS1: { M: [[0.99982, -0.01929, 0.0002, -0.0329], [0.00028, 0.00484, -0.99999, -0.01043], [-0.01929, -0.99981, -0.00485, 25.78323]],
        F: 1053.17, cx: 150, cy: 67.5, side: true },
      OPS2: { M: [[0.0003, -0.01631, -0.99987, 0.00814], [-0.99943, 0.03368, -0.00085, 0.02909], [-0.03369, -0.9993, 0.01629, 42.62642]],
        F: 1330.76, cx: 50.5, cy: 113.5 },
      ARA0: { M: [[0, 0, -1, 0], [-0.77851, 0.62764, 0, 2.07155], [-0.62764, -0.77851, 0, 8.51782]],
        F: 1057.63, cx: 508.9, cy: 64.87 },
      boot: { M: [[0, 0, 1, 0], [0.11956, 0.99282, 0, -0.86189], [0.99282, -0.11956, 0, 13.7286]],
        F: 1606.89, cx: 245.75, cy: 176.6 },
    },
  },

  AU494: {
    id: 'AU494', kinds: ['s', 'rs'], sport: { s: 'S5', rs: 'RS5' }, menuAt: [88, 121], ...GLOSSY, key: 'a5-coupe', label: 'A5 Coupé', tried: false,
    sums: {
      MEKKA_COMPASS_AU494: '74a42f2830184af0d497374f100eadf03f47f7d1a438994d24971857c5b5587c',
      OPS_AU494: 'fc461d6d98839de33089682087b363a7ae45d33b40a65fd615469bf44a17696b',
      ARA_AU494: '2ea414a7f8ac93740cdd997e00132b9613538aa51473bdd24674041b2f3202ad',
      CARMENU_AU494: '0228f003d2904a5c9cfcbfbf879bce8b29bf9fdec480df6936a29991b2734f72',
      MAINWIZARD_AU494: '9d5379b0be8876072a72c0da799623ccc956adec2d58a504ba1fb593eb20881b',
    },
    boot: { a4: 'A5_NavigationPlus', quattro: 'A5_quattro_NavigationPlus' },
    bootSums: {
      A5_NavigationPlus: 'db75657b9a64eb1cb39181ef6b4c13cfe56864fa56fd43227bc80d69501d7460',
      A5_quattro_NavigationPlus: 'fc8b89795cf292458e0633fcaefffa684eb4b14e8926cfd2a31fa1e0e4964fec' },
    ...A5, front: { x: 347.4, y: 1447.8 }, glassSwapped: true, low: { max: 17, lean: 9, by: 4 },
    meshes: { Exterior: 'AU494_Exterior', Glas: 'AU494_Glas', Interior: 'AU494_Interior', Tires: 'AU494_Tires', Reflection: 'AU494_ReflModel' },
    images: { ...CUBE, ATLAS: 'Car_Tex/AU494_Atlas_BW.png', ATLAS_RGB: 'Car_Tex/AU494_Atlas_RGB_512x.png' },
    nodes: nodes(['AU494/A5/AU494/AU494_', 'AU494_car_RHD/A5/AU494/AU494_'], ['Exterior', 'Glas', 'Interior']),
    doors: {},
    pictures: {
      MAINWIZARD: [pic('decorators/AU49X/car_ref_494.png', [330, 221], 'ground')],
      MEKKA_COMPASS: [pic('mekka_car_494.png', [160, 123], 'rear')],
      OPS: [pic('perspective/ops_car_au494.png', [111, 187], 'top'),
        pic('liegend/ops_car_au494.png', [300, 135], 'top'),
        pic('ops_car_au494.png', [101, 227], 'top')],
      ARA: [pic('ara_car_backdrop_b9coupe_cabrio_sb_g22.png', [1023, 480], 'floor')],
    },
    views: {
      MAINWIZARD0: { M: [[-0.59117, -0.03391, 0.80584, -0.18916], [0.13809, 0.98011, 0.14254, -0.265], [0.79464, -0.19554, 0.57472, 24.95923]],
        F: 1446.24, cx: 165, cy: 110.5 },
      MEKKA_COMPASS0: { M: [[0.00105, 0.00036, -1, -0.0022], [-0.11575, 0.99328, 0.00023, -0.88685], [-0.99328, -0.11575, -0.00108, 22.47414]],
        F: 1156.36, cx: 80, cy: 61.5 },
      OPS0: { M: [[-0.00079, 0.00253, -1, 0.00146], [-0.70712, 0.70709, 0.00234, -0.15613], [-0.7071, -0.70712, -0.00124, 16.07507]],
        F: 555.26, cx: 55.5, cy: 93.5 },
      OPS1: { M: [[0.99985, -0.01736, 0.00086, 0.01432], [0.00078, -0.00454, -0.99999, -0.01399], [-0.01737, -0.99984, 0.00451, 28.09278]],
        F: 1163.27, cx: 150, cy: 67.5, side: true },
      OPS2: { M: [[-0.00069, 0.01846, -0.99983, -0.01833], [-0.99919, 0.04013, 0.00143, -0.01918], [-0.04014, -0.99902, -0.01842, 44.49808]],
        F: 1405.09, cx: 50.5, cy: 113.5 },
      ARA0: { M: [[0, 0, -1, 0], [-0.77851, 0.62764, 0, 2.07155], [-0.62764, -0.77851, 0, 8.51782]],
        F: 1066.37, cx: 508.98, cy: 78.08 },
      boot: { M: [[0, 0, 1, 0], [0.12077, 0.99268, 0, -0.84516], [0.99268, -0.12077, 0, 13.76241]],
        F: 1609, cx: 245.75, cy: 178.11 },
    },
  },

  AU495: {
    id: 'AU495', kinds: ['s'], sport: { s: 'S5' }, menuAt: [89, 119], ...GLOSSY, key: 'a5-cabrio', label: 'A5 Cabriolet', tried: false,
    sums: {
      MEKKA_COMPASS_AU495: '9cc9fd36f7fdb247953a0c79423e147a8d87485a3385c255be78bd7d7d2aa2b1',
      OPS_AU495: '461707894d0271d987f40eb09b69d0d3f9250c08c1820cb2c572185a82c9fd71',
      ARA_AU495: '2ea414a7f8ac93740cdd997e00132b9613538aa51473bdd24674041b2f3202ad',
      CARMENU_AU495: '42a906c732729522e2cf7eceb0b6cf5e164dba48f804b4fe45b84ad05d160338',
      MAINWIZARD_AU495: 'e545b4c2eee3056578a7e31ebc3a351ba83a4f33ddb76eaf72fa0ec275acb362',
    },
    boot: { a4: 'A5_NavigationPlus', quattro: 'A5_quattro_NavigationPlus' },
    bootSums: {
      A5_NavigationPlus: 'db75657b9a64eb1cb39181ef6b4c13cfe56864fa56fd43227bc80d69501d7460',
      A5_quattro_NavigationPlus: 'fc8b89795cf292458e0633fcaefffa684eb4b14e8926cfd2a31fa1e0e4964fec' },
    ...A5, softTop: true, front: { x: 347.4, y: 1447.4 }, housing: [[951, 1121], [1295, 1121], [1295, 1203], [1345, 1247], [1323, 1261], [1301, 1273], [1283, 1279], [1266, 1277], [1230, 1272], [1195, 1265], [1160, 1255], [1125, 1244], [1090, 1232], [1055, 1219], [1020, 1206], [984, 1189], [951, 1172]],      // its fuel flap lies above
    meshes: { Exterior: 'AU495_Exterieur', Glas: 'AU495_Glass', Interior: 'AU495_Interieur', Tires: 'AU495_Tires', Reflection: 'AU495_Reflection' },
    images: { ...CUBE, ATLAS: 'Car_Tex/AU495_Atlas_BW.png', ATLAS_RGB: 'Car_Tex/AU494_Atlas_RGB_512x.png' },
    nodes: nodes(['AU495/Q7/AU495/AU495_', 'AU495_RHD/Q7/AU495/AU495_'], ['Exterieur', 'Glass', 'Interieur']),
    doors: {},
    pictures: {
      MAINWIZARD: [pic('decorators/AU49X/car_ref_495.png', [329, 223], 'ground')],
      MEKKA_COMPASS: [pic('mekka_car_495.png', [158, 124], 'rear')],
      OPS: [pic('perspective/ops_car_au495.png', [111, 187], 'top'),
        pic('liegend/ops_car_au495.png', [300, 135], 'top'),
        pic('ops_car_au495.png', [101, 227], 'top')],
      ARA: [pic('ara_car_backdrop_b9coupe_cabrio_sb_g22.png', [1023, 480], 'floor')],
    },
    views: {
      MAINWIZARD0: { M: [[-0.58878, -0.04015, 0.8073, -0.17635], [0.13811, 0.97908, 0.14942, -0.28587], [0.79641, -0.19948, 0.57091, 25.48949]],
        F: 1482.82, cx: 164.5, cy: 111.5 },
      MEKKA_COMPASS0: { M: [[0.00017, -0.00083, -1, -0.00078], [-0.11982, 0.9928, -0.00085, -0.8919], [-0.9928, -0.11982, -0.00007, 23.99338]],
        F: 1231.71, cx: 79, cy: 62 },
      OPS0: { M: [[-0.00107, 0.00443, -0.99999, -0.00014], [-0.70652, 0.70768, 0.0039, -0.15794], [-0.70769, -0.70652, -0.00238, 16.155]],
        F: 558.25, cx: 55.5, cy: 93.5 },
      OPS1: { M: [[0.99986, -0.01693, 0.0008, 0.01455], [0.00066, -0.00766, -0.99997, -0.0118], [-0.01694, -0.99983, 0.00764, 27.54539]],
        F: 1141.55, cx: 150, cy: 67.5, side: true },
      OPS2: { M: [[0.0005, -0.04882, -0.99881, 0.03146], [-0.99961, 0.02768, -0.00186, -0.0026], [-0.02773, -0.99842, 0.04879, 38.5838]],
        F: 1210.29, cx: 50.5, cy: 113.5 },
      ARA0: { M: [[0, 0, -1, 0], [-0.77851, 0.62764, 0, 2.07155], [-0.62764, -0.77851, 0, 8.51782]],
        F: 1067.47, cx: 508.91, cy: 78.06 },
      boot: { M: [[0, 0, 1, 0], [0.11955, 0.99282, 0, -0.86198], [0.99282, -0.11955, 0, 13.73586]],
        F: 1607.75, cx: 245.79, cy: 176.6 },
    },
  },

  AU276: {
    id: 'AU276', kinds: ['s'], sport: { s: 'SQ2' }, menuAt: [96, 113], ...GLOSSY, key: 'q2', label: 'Q2', tried: false,
    sums: {
      MEKKA_COMPASS_AU276: '091bbc6b5f07e59b8cfd09a63188191148dbfabe355b297bc903807c5a9bfa1f',
      OPS_AU276: '72100d3278a129c353fc9ab3225bd78735e05bde6db19593e0c87757bccf4cdf',
      CARMENU_AU276: '5210f0b6b022917e3949b485bd0144ca360d106ea30f2c83f3c8500b49846418',
      MAINWIZARD_AU276: '80c00ea8b22d0c36fe2be8085b0b567b5d6732e8b24afeb410e49ba48348774b',
    },
    boot: { a4: 'Q2_NavigationPlus', quattro: 'Q2_quattro_NavigationPlus' },
    bootSums: {
      Q2_NavigationPlus: 'ca9e9a31dfe8694c98c0ffb014d1f1121331397a2e68be33b60548b93f7c868f',
      Q2_quattro_NavigationPlus: 'e6d372860a13f3602319a6fa2e7ee155b44db256f74e556e05c340a2706a8357' },
    ...Q, dull: [[1002, 1484, 1011, 1500, [0.27, -0.91, 0.32]], [1060, 1403, 1083, 1427, [0.71, -0.71, 0]]], scene: 'Q2', unit: 574.7, low: { max: 24, lean: 14, by: 3 }, rims: { min: 17, max: 22, audi: 19, start: 19 }, front: { x: 174.8, y: 702.4 }, bootBox: { x: 88, y: 36, w: 492, h: 386 }, bootDx: { a4: 0, quattro: -69 }, bootLabels: { a4: 'Q2', quattro: 'Q2 quattro' },
    meshes: { Exterior: 'AU276_Exterieur', Glas: 'AU276_Glass', Interior: 'AU276_Interior', Tires: 'AU276_Tires', Reflection: 'AU276_Reflection' },
    images: { ...CUBE, 'Overlays_AU491/Saule_rechts.png': 'Overlays/Saule_rechts.png', 'Overlays_AU491/WeicheMaske2.png': 'Maske/WeicheMaske2.png', ATLAS: 'Car_Tex/Q1_Atlas_BW_1024.png', ATLAS_RGB: 'Car_Tex/Q1_Atlas_RGB_1024.jpg' },
    nodes: nodes(['AU276_car/Q7/Q2/AU276_', 'AU276_car_RHD/Q7/AU276_'], ['Exterior', 'Glass', 'Interior']),
    mats: { ...Q_MATS, 335: SHADER + 'Chrome', 344: 'GlassShader/Glass_New' },
    keep: [[671, 543, 1075, 700], [590, 562, 676, 770], [671, 705, 902, 762], [783, 1099, 935, 1131], [1036, 1393, 1165, 1449], [1103, 1108, 1225, 1132]],      // headlights, rear and brake lights, badge, trims at the front
    doors: {},
    pictures: {
      MAINWIZARD: [pic('decorators/AU276/car_ref_Q1.png', [313, 222], 'ground')],
      MEKKA_COMPASS: [pic('mekka_car_276.png', [152, 135], 'rear')],
      OPS: [pic('perspective/ops_car_au276.png', [125, 189], 'top'),
        pic('liegend/ops_car_au276.png', [297, 148], 'top'),
        pic('ops_car_au276.png', [113, 227], 'top')],
    },
    views: {
      MAINWIZARD0: { M: [[-0.56329, -0.04428, 0.82507, -0.22466], [0.1355, 0.9801, 0.14511, -0.51449], [0.81507, -0.19354, 0.54607, 31.48088]],
        F: 1558, cx: 156.5, cy: 111 },
      MEKKA_COMPASS0: { M: [[0.00077, 0.00098, -1, 0.0078], [-0.10895, 0.99404, 0.00089, -1.11141], [-0.99404, -0.10895, -0.00087, 27.76181]],
        F: 1227.44, cx: 76, cy: 67.5 },
      OPS0: { M: [[0.0005, 0.0027, -1, -0.0053], [-0.66838, 0.74382, 0.00167, -0.70831], [-0.74382, -0.66837, -0.00217, 27.37408]],
        F: 940.85, cx: 62.5, cy: 94.5 },
      OPS1: { M: [[0.99999, -0.00457, 0.00012, 0.29894], [0.00009, -0.00512, -0.99998, 0.00742], [-0.00457, -0.99998, 0.00512, 22.58358]],
        F: 869.21, cx: 148.5, cy: 74, side: true },
      OPS2: { M: [[0.00006, -0.00649, -0.99998, 0.0103], [-0.99955, 0.02977, -0.00024, -0.32271], [-0.02977, -0.99954, 0.00649, 36.70476]],
        F: 1102.51, cx: 56.5, cy: 113.5 },
      boot: { M: [[0, 0, 1, 0], [0.11922, 0.99286, 0, -1.0079], [0.99286, -0.11922, 0, 16.20754]],
        F: 1735.23, cx: 246.25, cy: 198.6 },
    },
  },

  AU426: {
    id: 'AU426', kinds: ['s'], sport: { s: 'SQ5' }, menuAt: [102, 111], driveLamp: STRONGER, key: 'q5', label: 'Q5', tried: false,
    sums: {
      MEKKA_COMPASS_AU426: 'ae95c9cdc083b383043475b4141e7bab9328b4536a1713e1c875026b0c7bc410',
      OPS_AU426: 'ce41f4572062634c2605aa1167d98050fd7994f2488ccdf3350c8a91b32a0541',
      ARA_AU426: '0fdf2493730de3854d98ba2f29c62da267f4cd9b7656636243ed088d59b14830',
      CARMENU_AU426: '8c5c2df80a02fb945cad2848a88329d74e73f63389ac8b23adda1fefbff5e980',
      MAINWIZARD_AU426: 'fd6e690e8608393390c4632ba6b7d370f8c5cc2cf9f7ec44b8f520c779ed4472',
    },
    boot: { a4: 'Q5_NavigationPlus', quattro: 'Q5_quattro_NavigationPlus' },
    bootSums: {
      Q5_NavigationPlus: 'dee071cea6f4a9a287c898642bd00f5129a04def704df9c1ffef08b3befa0e9f',
      Q5_quattro_NavigationPlus: '08dbb005398fbf4070942bdf686e1d5cc76b035cb0b10e07abb836ce62d83722' },
    ...Q, scene: 'Q5', unit: 615.8, low: { max: 25, lean: 14, by: 3 }, rims: { min: 18, max: 24, audi: 20, start: 21 }, front: { x: 339.6, y: 1448.5 }, bootBox: { x: 88, y: 36, w: 492, h: 386 }, bootDx: { a4: -16, quattro: -71 }, bootLabels: { a4: 'Q5', quattro: 'Q5 quattro' },
    meshes: { Exterior: 'AU426_Exterieur', Glas: 'AU426_Glass', Interior: 'AU426_Interior', Tires: 'AU426_Tires', Reflection: 'AU426_Reflection' },
    driveShine: [[16, 19.5, 36.5], [0, 0, 80]],         // Audi's own from the right-hand drive car: the other one shows hardly any reflections
    images: { ...CUBE, ATLAS: 'Car_Tex/AU426_Atlas_BW.png', ATLAS_RGB: 'Car_Tex/AU426_Atlas_RGB.png' },
    nodes: nodes(['Q5_car/Q5/Q5_new/Q5_', 'Q5_car_RHD/Q5/Q5_'], ['Exterior', 'Glass', 'Interior']),
    mats: { ...Q_MATS, 335: SHADER + 'Chrom', 350: SHADER + 'Singleframe', 351: SHADER + 'Q7_Grillstreben', 352: SHADER + 'Reiling', 360: SHADER + 'Scheinwerfer_dunkler',
      361: SHADER + 'Q7_Alu_diffusor', 362: SHADER + 'CarLack_Shader_darker', 344: 'GlassShader/Glass_Sides', 346: 'GlassShader/Glass_Rear', 347: 'GlassShader/Glass_front_rear' },
    trims: [335, 350, 351, 352], windows: [344, 347], white: { mats: [352], at: [0.4407, 0.4099] },
    keep: [[1000, 1424, 1203, 1440], [1031, 1443, 1109, 1484], [1264, 1486, 1274, 1500]],      // brake light, badge, a dark tone
    dull: [[1079, 1444, 1104, 1467, [0.5, -0.87, 0]]], clearLamps: true,      // the mirrors' glass
    doors: {                                  // pictures with the silver car's roof, pillars, grille and fog lights in them, to polish the 3D car's
      'Fahrzeuginfo.png': [['cut', [[-4, 42], [190, 42], [190, 52], [292, 52], [292, 238], [-4, 238]]]],
      'datum_uhrzeit.png': [['cut', [[-4, 90], [162, 90], [162, 100], [278, 100], [278, 298], [-4, 298]]]],
      'zentralverriegelung.png': [['cut', [[30, -4], [204, -4], [204, 16], [92, 16], [104, 66], [97, 66], [80, 16], [66, 9], [30, 6]]], ['cut', [[201, 105], [328, 105], [328, 201], [201, 201]]]],
      'PEA.png': [['cut', [[95, -4], [262, -4], [262, 26], [142, 26], [145, 98], [110, 98], [95, 10]]], ['cut', [[132, 122], [356, 122], [356, 182], [324, 192], [198, 192], [132, 180]]]],
      'Ambientlight.png': [['cut', [[-4, 95], [246, 95], [246, 185], [-4, 185]]]],
      'Wischerwechsel.png': [['cut', [[-4, 125], [249, 125], [249, 219], [-4, 219]]]],
      'zuheizer.png': [['cut', [[-4, 101], [347, 101], [347, 197], [-4, 197]]]],
    },
    pictures: {
      MAINWIZARD: [pic('decorators/AU426/car_ref_Q5.png', [311, 220], 'ground')],
      MEKKA_COMPASS: [pic('mekka_car_426.png', [143, 134], 'ground')],
      OPS: [pic('perspective/ops_car_au426.png', [113, 192], 'top'),
        pic('liegend/ops_car_au426.png', [291, 146], 'top'),
        pic('ops_car_au426.png', [109, 227], 'top')],
      ARA: [pic('ara_car_backdrop_q5_g22.png', [1024, 440], 'floor')],
    },
    views: {
      MAINWIZARD0: { M: [[-0.58083, -0.02929, 0.8135, -0.31814], [0.12593, 0.98409, 0.12534, -0.59129], [0.80423, -0.17525, 0.56789, 27.73727]],
        F: 1381.63, cx: 155.5, cy: 110 },
      MEKKA_COMPASS0: { M: [[-0.00098, -0.00018, -1, 0.00403], [-0.10723, 0.99423, -0.00007, -1.05433], [-0.99423, -0.10723, 0.001, 29.299]],
        F: 1209.27, cx: 71.5, cy: 67 },
      OPS0: { M: [[-0.0006, 0.01512, -0.99989, -0.00358], [-0.74224, 0.67004, 0.01058, -0.66672], [-0.67013, -0.74216, -0.01082, 45.82929]],
        F: 1446.35, cx: 56.5, cy: 96 },
      OPS1: { M: [[0.99987, -0.01658, -0.00031, 0.24843], [0.00015, 0.02803, -0.99961, -0.02561], [-0.01658, -0.99947, -0.02804, 13.19315]],
        F: 464.42, cx: 145.5, cy: 73, side: true },
      OPS2: { M: [[0.00027, -0.02057, -0.99978, 0.02463], [-0.99667, 0.08145, -0.00194, -0.26003], [-0.08146, -0.99647, 0.02048, 43.56238]],
        F: 1279.77, cx: 54.5, cy: 113.5 },
      ARA0: { M: [[0, 0, -1, 0], [-0.77851, 0.62764, 0, 2.2485], [-0.62764, -0.77851, 0, 9.2454]],
        F: 957.31, cx: 509.6, cy: 113.55 },
      boot: { M: [[0, 0, 1, 0], [0.11893, 0.9929, 0, -0.94499], [0.9929, -0.11893, 0, 15.26475]],
        F: 1668.99, cx: 247.75, cy: 209.65 },
    },
  },

  AU736: {
    id: 'AU736', kinds: ['s'], sport: { s: 'SQ7' }, menuAt: [92, 103], driveLamp: STRONGER, key: 'q7', label: 'Q7', tried: false,
    sums: {
      MEKKA_COMPASS_AU736: '83a1a77aad9c76defe4422bebb6a26d1e13499eb73f0b18a0d68bbc09b6b5a46',
      OPS_AU736: '8754ab0f033d9384e553b77a539686a35e000809b02a15e2d6df10c15120859b',
      ARA_AU736: '6105cd4a969900556d345c575daae037a800e61c2f1e96a3925ce89a56e60320',
      CARMENU_AU736: '9085b56f809cf474a0829492c1ef20321af7bc70d42bad8501dce3efbd827e6c',
      MAINWIZARD_AU736: '6032d32baf14e45c63578c685fe24c582ecbaf86a25725afe0f374c4ffbdcbb5',
    },
    boot: { quattro: 'Q7_quattro_NavigationPlus' },
    bootSums: {
      Q7_quattro_NavigationPlus: '66ff25992a3da6fd98e7a5bd82fbfbe6c7681ac47f7a8bef4374331420313e74' },
    ...Q, frayed: [[1300, 138, 1499, 224]], scene: 'Q7', unit: 667.2, low: { max: 31, lean: 16, by: 3 }, rims: { min: 20, max: 24, audi: 22, start: 22 }, front: { x: 339.4, y: 1446.5 }, bootBox: { x: 88, y: 36, w: 492, h: 396 }, bootLabels: { quattro: 'Q7 quattro' },
    meshes: { Exterior: 'Q7_Exterior', Rear: 'Q7_Rearlights', Glas: 'Q7_Glass', Interior: 'Q7_Interior', Tires: 'Q7_tires', Reflection: 'Q7_Reflectionmodel' },
    images: { ...CUBE, ATLAS: 'Car_Tex/Q7_Atlas_BW.png', ATLAS_RGB: 'Car_Tex/Q7_Atlas_RGB.png' },
    nodes: nodes(['Q7_car/Q7/Q7_new/Q7_', 'Q7_car_RHD/Q7/Q7_'], ['Exterior', 'Glass', 'Interior', 'Rearlights']),
    mats: { ...Q_MATS, 335: SHADER + 'Q7_Alu', 350: SHADER + 'Q7_Grillmat', 351: SHADER + 'Chromrand', 352: SHADER + 'Reiling', 361: SHADER + 'Q7_KunstoffMat_x1',
      344: 'GlassShader/Glass_New', 347: 'GlassShader/Glass_Front' },
    trims: [335, 350, 351, 352], windows: [344, 347], white: { mats: [352], at: [0.6277, 0.5979] },
    frame: [511, 864, 840, 1153], paintedFrame: true, dull: [[1058, 1444, 1081, 1467, [0.94, -0.34, 0]]],
    plates: [[[693, 1225], [981.5, 1203.5], [1044.5, 1200], [1046, 1208.5], [981.5, 1213], [693, 1234]]],      // the shadow below the doors' strip
    keep: [[851, 503, 1051, 995], [668, 758, 880, 836], [823, 1003, 1018, 1020], [1025, 1385, 1134, 1489], [1246, 1480, 1480, 1500], [0, 1463, 110, 1492], [110, 1467, 159, 1492]],      // front lip, headlights, brake light, tailpipes and badge, grey tones
    doors: {                                  // as in the Q5's
      'Sitze.png': SEATS_Q7, 'Sitzheitzung.png': SEATS_Q7, 'Sitzlueftung.png': SEATS_Q7,       // the silver door, seen through
      'Fahrzeuginfo.png': [['cut', [[-4, 42], [190, 42], [190, 52], [257, 52], [257, 241], [-4, 241]]]],
      'zentralverriegelung.png': [['cut', [[10, -4], [198, -4], [243, 62], [236, 62], [196, 17], [94, 17], [104, 64], [98, 64], [80, 14], [60, 5], [14, 20], [8, 16]]], ['cut', [[199, 100], [301, 100], [301, 202], [199, 202]]]],
      'PEA.png': [['cut', [[70, -4], [254, -4], [254, 20], [130, 20], [126, 66], [116, 66], [114, 12], [84, 38], [74, 38]]], ['cut', [[188, 110], [310, 110], [310, 172], [188, 172]]], ['cut', [[280, 180], [312, 180], [312, 198], [280, 198]]]],
      'Ambientlight.png': [['cut', [[-4, 95], [192, 95], [192, 164], [-4, 164]]]],
      'Wischerwechsel.png': [['cut', [[-4, 125], [215, 125], [215, 200], [-4, 200]]]],
      'zuheizer.png': [['cut', [[222, 66], [240, 20], [262, -4], [307, -4], [307, 8], [266, 8], [246, 28], [232, 68]]], ['cut', [[-4, 165], [52, 165], [52, 202], [-4, 202]]]],
    },
    pictures: {
      MAINWIZARD: [pic('decorators/AU736/car_ref_Q7.png', [335, 230], 'ground')],
      MEKKA_COMPASS: [pic('mekka_car_q7.png', [143, 137], 'ground')],
      OPS: [pic('perspective/ops_car_au736.png', [116, 188], 'top'),
        pic('liegend/ops_car_au736.png', [288, 135], 'top'),
        pic('ops_car_au736.png', [102, 227], 'top')],
      ARA: [pic('ara_car_backdrop_q7_g22.png', [1024, 440], 'floor')],
    },
    views: {
      MAINWIZARD0: { M: [[-0.61118, -0.02375, 0.79114, -0.31049], [0.13003, 0.98296, 0.12996, -0.64785], [0.78074, -0.1823, 0.59767, 27.75692]],
        F: 1469.11, cx: 167.5, cy: 115 },
      MEKKA_COMPASS0: { M: [[-0.00114, 0.00275, -1, 0.0097], [-0.09489, 0.99548, 0.00284, -1.11337], [-0.99548, -0.0949, 0.00087, 28.17287]],
        F: 1225.61, cx: 71.5, cy: 68.5 },
      OPS0: { M: [[-0.00046, 0.00674, -0.99998, -0.00716], [-0.6534, 0.75699, 0.0054, -0.70762], [-0.757, -0.65339, -0.00406, 29.17653]],
        F: 982.48, cx: 58, cy: 94 },
      OPS1: { M: [[0.99969, -0.02513, 0.00098, 0.23888], [0.00036, -0.02462, -0.99969, 0.03223], [-0.02514, -0.99938, 0.0246, 18.91779]],
        F: 674.17, cx: 144, cy: 67.5, side: true },
      OPS2: { M: [[-0.00049, 0.00963, -0.99995, -0.0096], [-0.99669, 0.08122, 0.00127, -0.31863], [-0.08122, -0.99665, -0.00956, 61.44684]],
        F: 1779.27, cx: 51, cy: 113.5 },
      ARA0: { M: [[0, 0, -1, 0], [-0.77851, 0.62764, 0, 2.07528], [-0.62764, -0.77851, 0, 8.53321]],
        F: 903.38, cx: 509.05, cy: 94.32 },
      boot: { M: [[0, 0, 1, 0], [0.12549, 0.99209, 0, -0.77394], [0.99209, -0.12549, 0, 14.90277]],
        F: 1698.25, cx: 250.5, cy: 237.02 },
    },
  },

  // A3 / S3 (8V): the same files sit in the Harman MHI2 firmware (AU37x) and in the Delphi MHS2 one. Folder there: HMISystemEvoHighScale
  AU375: {
    id: 'AU375', kinds: ['s'], sport: { s: 'S3' }, key: 'a3-cabrio', label: 'A3 Cabriolet', tried: false, scene: 'A3', layers: 'B9', screen: A3_SCREEN, menuAt: [58, 141], tint: 0, low: { max: 16, lean: 9, by: 3 }, rims: { min: 17, max: 21, audi: 18, start: 18 }, softTop: true, darkGrille: true, front: { x: 347.4, y: 1448.2 },
    sums: {
      MEKKA_COMPASS_AU375: '693dc8928e5547e3818f603cdde1363a8ac7bcd6e6493ba0cc59aaac5e7dc2b0',
      OPS_AU375: 'c4bc19d2f53bfff89a3d95ab2ed190ba9c6fb5712b64223b5c9481ce9d1c959b',
      CARMENU_AU375: '3e83b326b2055e2936f95ad33a884af93296ad2f4dc95ca36ec618e33579b596',
      MAINWIZARD_AU375: '94858ead60e3b1f963ba016baaa838608f730b02495fba513481fecb85407b6e',
    },
    also: { OPS_AU375: '4630518277ecaf61acb3b66fcff6033111dc2d7f141acef997d665b861a75744' }, ...A3_BOOT,
    meshes: { Exterior: 'AU375_PA_Exterior', Glas: 'AU375_PA_Glass', Interior: 'AU375_PA_Interior', Tires: 'AU375_PA_Tires', Reflection: 'AU375_PA_Reflektion' },
    images: { ATLAS: 'Car_Tex/375/AU375_Atlas_BW.png', ATLAS_RGB: 'Car_Tex/375/AU375_Atlas_RGB.png', 'Overlays_AU491/Saule_rechts.png': 'Overlays_AU370/Saule_rechts.png', 'Overlays_AU491/WeicheMaske2.png': 'Maske/WeicheMaske2.png' },
    nodes: ['AU375_PA', 'AU375_PA_RHD'].flatMap((p) => ['Exterior', 'Glas', 'Interior'].map((n) => `/Prefabs/${p}/Q7/Au491/AU491_${n}`)),
    mats: { 335: SHADER + 'B9_Alu', 336: SHADER + 'B9_CarPaintMaterial', 337: SHADER + 'B9_Plastic', 338: SHADER + 'B9_Plastic_darker', 339: SHADER + 'B9_RearLights', 340: SHADER + 'B9_rim', 341: SHADER + 'B9_Rubber',
      344: 'GlassShader/Glass_Front_Back', 345: 'GlassShader/Scheinwerfer_Glass', 350: SHADER + 'B9_Framematerial' },
    trims: [335, 350], windows: [344], keep: [[490, 780, 690, 1165], [490, 1165, 600, 1215], [700, 870, 975, 1140], [849, 1207, 870, 1224]], rails: [], frame: [0, 0, 0, 0], doors: {
      'Overlays_AU375/AU375_ACC.png': grey([396, 150, 415, 169], [364, 164, 492, 215], [440, 220, 492, 230], [446, 237, 461, 250], [414, 241, 492, 261]),
      'Overlays_AU375/AU375_Abstandwarner.png': grey([396, 150, 415, 169], [364, 164, 492, 215], [440, 220, 492, 230], [446, 237, 461, 250], [414, 241, 492, 261]),
      'Overlays_AU375/AU375_Adblue.png': [...grey([37, 61, 161, 75]), ['grey', [[114, 124], [122, 130], [165, 131], [168, 124], [171, 132], [160, 141], [112, 140]]], ['paint', [[167, 122], [172, 92], [178, 86], [181, 88], [181, 118], [172, 124]]]],
      'Overlays_AU375/AU375_Ambientebeleuchtung.png': [...grey([0, 123, 121, 172]), ['grey', [[0, 58], [38, 3], [190, 5], [195, 62], [189, 62], [184, 10], [45, 8], [8, 56], [4, 60]]]],
      'Overlays_AU375/AU375_Ambientebeleuchtung_RHD.png': [...grey([0, 123, 121, 172]), ['grey', [[0, 58], [38, 3], [190, 5], [195, 62], [189, 62], [184, 10], [45, 8], [8, 56], [4, 60]]]],
      'Overlays_AU375/AU375_Einparkhilfe.png': grey([544, 85, 567, 120], [564, 124, 585, 153], [578, 150, 601, 178], [594, 175, 619, 204], [612, 200, 641, 230], [638, 188, 714, 230], [645, 179, 694, 204]),
      'Overlays_AU375/AU375_Laneassist.png': grey([63, 133, 81, 152], [55, 154, 220, 202], [93, 211, 140, 217], [166, 227, 187, 232], [94, 234, 214, 255], [97, 259, 223, 264]),
      'Overlays_AU375/AU375_Pausenempfehlung.png': [...grey([859, 239, 976, 250], [854, 272, 969, 283], [841, 298, 914, 309], [911, 298, 951, 307], [947, 300, 969, 308], [965, 300, 978, 308], [974, 300, 987, 313]), ['grey', [[820, 214], [830, 214], [845, 229], [970, 230], [972, 238], [840, 237]]], ...grey([880, 282, 988, 288])],
      'Overlays_AU375/AU375_PreSense.png': grey([155, 47, 259, 59], [250, 109, 262, 115], [223, 110, 246, 116], [267, 110, 287, 115], [287, 111, 303, 128], [181, 124, 317, 151], [245, 183, 309, 190], [177, 195, 214, 223], [227, 214, 299, 221]),
      'Overlays_AU375/AU375_SideAssist.png': grey([179, 135, 217, 167], [213, 134, 252, 189], [215, 185, 228, 240], [248, 134, 322, 153], [218, 241, 367, 274], [234, 295, 388, 309], [245, 318, 367, 344], [250, 350, 370, 361]),
      'Overlays_AU375/AU375_Sitze.png': [...grey([0, 47, 29, 55]), ...grey([274, 43, 304, 50])],
      'Overlays_AU375/AU375_Sitze_RHD.png': [...grey([0, 47, 29, 55]), ...grey([274, 43, 304, 50])],
      'Overlays_AU375/AU375_Stauassist.png': grey([641, 263, 725, 278], [647, 273, 748, 288], [648, 287, 778, 350], [695, 363, 781, 368], [689, 383, 783, 396], [705, 394, 772, 401]),
      'Overlays_AU375/AU375_Zentralverriegelung.png': [...grey([69, 0, 154, 20], [150, 0, 194, 18], [190, 10, 217, 38], [211, 34, 227, 50], [220, 46, 231, 56], [227, 54, 233, 60], [0, 66, 13, 115]), ['grey', [[72, 55], [232, 56], [232, 61], [72, 60]]], ['grey', [[66, 38], [76, 38], [76, 61], [66, 61]]], ['grey', [[95, 90], [103, 90], [119, 108], [119, 118], [112, 118], [96, 104]]], ['grey', [[115, 68], [122, 68], [146, 90], [143, 94]]], ['grey', [[181, 99], [243, 99], [243, 105], [181, 105]]], ['grey', [[182, 149], [243, 149], [243, 163], [182, 163]]], ['grey', [[84, 143], [96, 147], [121, 155], [121, 161], [96, 156], [84, 150]]]],
      'Overlays_AU375/AU375_Zuheizer.png': [...grey([16, 123, 72, 181], [68, 150, 124, 188], [119, 126, 163, 142], [0, 138, 6, 163], [192, 180, 214, 198], [95, 184, 195, 198]), ['grey', [[80, 64], [136, 8], [150, -1], [282, 14], [282, 24], [146, 17], [92, 64]]], ['grey', [[255, 82], [268, 20], [282, 20], [282, 78], [262, 84]]], ...grey([24, 108, 132, 134])],
      'Overlays_AU375/AU375_Belegung_Lenkradtaste.png': [['dark', [[400, 204], [420, 185], [450, 158], [500, 116], [550, 79], [600, 48], [618, 38], [618, 60], [600, 68], [550, 97], [500, 133], [450, 173], [420, 200], [408, 210]]], ['dark', [[416, 255], [801, 315], [801, 333], [416, 264]]]],
      'Overlays_AU375/AU375_Belegung_Lenkradtaste_RHD.png': [['dark', [[618, 54], [630, 52], [720, 100], [801, 176], [801, 206], [700, 118], [618, 76]]]],
    },     // Audi's silver trim lines in the pages go black with the black optic
    pictures: {
      MAINWIZARD: [pic('decorators/AU37x/car_ref_375.png', [287, 185], 'ground')],
      MEKKA_COMPASS: [pic('mekka_car_375.png', [138, 114], 'rear')],
      OPS: [pic('perspective/ops_car_au375.png', [118, 193], 'top'), pic('liegend/ops_car_au375.png', [324, 151], 'top'), pic('ops_car_au375.png', [104, 223], 'top')],
    },
    views: {                                 // the pictures' cameras, fitted to Audi's pictures (silhouette and windows)
      MAINWIZARD0: { M: [[-0.55405, -0.0588, 0.8304, 0.04704], [0.12255, 0.98087, 0.15123, -0.7847], [0.8234, -0.18556, 0.53625, 28.37191]],
        F: 1533.29996, cx: 126.30568, cy: 74.06798 },
      MEKKA_COMPASS0: { M: [[-0.00172, 0, -1.0, 0], [-0.11673, 0.99316, 0.0002, -0.79453], [-0.99316, -0.11673, 0.00171, 24.91144]],
        F: 1175.22309, cx: 69.26238, cy: 62.17005 },
      OPS0: { M: [[0.00133, 0, -1.0, 0], [-0.68667, 0.72697, -0.00091, -0.58158], [-0.72697, -0.68667, -0.00097, 25.08216]],
        F: 975.95692, cx: 59.28227, cy: 93.17121 },
      OPS1: { M: [[0.99994, 0.0105, -0.00172, -0.0084], [-0.00192, 0.01844, -0.99983, -0.01475], [0.01047, -0.99977, -0.01846, 22.42699]],
        F: 1058.09143, cx: 174.04577, cy: 75.53414, side: true },
      boot: A3_BOOT_VIEW,
      OPS2: { M: [[-0.00114, -0.00586, -0.99998, 0.00469], [-0.99999, 0.00348, 0.00112, -0.00278], [-0.00347, -0.99998, 0.00586, 31.49534]],
        F: 1032.20062, cx: 51.86538, cy: 119.45221 },
    }, menu: { scale: 1, dx: 0, dy: 0 },
  },

  AU370: {
    id: 'AU370', kinds: ['s', 'rs'], sport: { s: 'S3', rs: 'RS3' }, key: 'a3-3door', label: 'A3 3-door', tried: false, scene: 'A3', layers: 'B9', screen: A3_SCREEN, menuAt: [61, 139], tint: 0, low: { max: 16, lean: 9, by: 3 }, rims: { min: 17, max: 21, audi: 18, start: 18 }, darkGrille: true, front: { x: 347.4, y: 1448.2 },
    sums: {
      MEKKA_COMPASS_AU370: 'd19b344d6ec3afd707775afc6dac19f8a33c43356b8c8b7090732e25eecff6ba',
      OPS_AU370: 'ac220c96e39c15f48a53bc55ab3a83717bf926a79558259cfb903aae2871a65c',
      CARMENU_AU370: '3eaa4f892309a36a4c05d02940d58955715e388873ff901520587d86858031d8',
      MAINWIZARD_AU370: '607ba8698262bb1acfd82d04fe5706924c2455e4ffaead5bbaa5fa5a8fb0161f',
    },
    also: { OPS_AU370: '77d4d40ca46915f375adaf8eaf52e5635215f863c87ee85248e59ce446e78b12' }, ...A3_BOOT,
    meshes: { Exterior: 'AU370_PA_Exterior', Glas: 'AU370_PA_Glass', Interior: 'AU370_PA_Interior', Tires: 'AU370_PA_Wheels', Reflection: 'AU370_PA_Reflection' },
    images: { ATLAS: 'Car_Tex/370/AAAAAAAAAAA_A370_PA_BW_Atlas_8bit_V1-0_2015-05-07.png', ATLAS_RGB: 'Car_Tex/370/AU370_PA_RGB_Atlas_8bit_2048_V1-0_2015-05-07.png', 'Overlays_AU491/Saule_rechts.png': 'Overlays_AU370/Saule_rechts.png', 'Overlays_AU491/WeicheMaske2.png': 'Maske/WeicheMaske2.png' },
    nodes: ['AU370_PA', 'AU370_PA_RHD'].flatMap((p) => ['Exterior', 'Glas', 'Interior'].map((n) => `/Prefabs/${p}/Q7/Au491/AU491_${n}`)),
    mats: { 335: SHADER + 'B9_Alu', 336: SHADER + 'B9_CarPaintMaterial', 337: SHADER + 'B9_Plastic', 338: SHADER + 'B9_Plastic_darker', 339: SHADER + 'B9_RearLights', 340: SHADER + 'B9_rim', 341: SHADER + 'B9_Rubber',
      344: 'GlassShader/Glass_Front_Back', 345: 'GlassShader/Scheinwerfer_Glass', 350: SHADER + 'B9_Framematerial' },
    trims: [335, 350], windows: [344], keep: [[490, 780, 690, 1165], [490, 1165, 600, 1215], [700, 870, 975, 1140], [1053, 1433, 1085, 1465]], rails: [], frame: [0, 0, 0, 0], doors: {
      'Overlays_AU370/AU370_ACC.png': grey([703, 232, 754, 281], [752, 235, 800, 279], [655, 234, 736, 299], [736, 275, 746, 310], [744, 303, 800, 313], [748, 319, 800, 334]),
      'Overlays_AU370/AU370_Abstandwarner.png': grey([705, 234, 752, 279], [752, 235, 800, 279], [668, 234, 736, 299], [736, 275, 746, 310], [744, 303, 800, 313], [748, 319, 800, 334]),
      'Overlays_AU370/AU370_AdBlue.png': [...grey([111, 0, 142, 17], [60, 6, 78, 14], [77, 9, 93, 17], [91, 8, 127, 43], [148, 15, 202, 67]), rim(154.5, 239.5, 82.5, 91, 186, 50), ['grey', [[136, 79], [160, 81], [160, 86], [136, 85]]], ['grey', [[177, 80], [203, 81], [203, 89], [178, 88]]], ['grey', [[114, 84], [161, 84], [159, 101], [120, 101]]], ['paint', [[161, 119], [168, 84], [171, 77], [177, 86], [177, 104], [168, 121]]]],
      'Overlays_AU370/AU370_Ambientlight.png': [...grey([194, 3, 220, 35], [196, 33, 201, 50], [198, 49, 202, 64], [176, 85, 204, 108], [122, 90, 183, 118], [15, 104, 126, 121], [2, 165, 133, 183]), ['grey', [[48, -1], [192, -1], [192, 12], [53, 12]]], ['grey', [[10, 60], [46, -1], [56, -1], [52, 13], [16, 60]]], ...grey([170, 64, 196, 84])],
      'Overlays_AU370/AU370_LaneAssist.png': [...grey([93, 172, 218, 192], [88, 212, 230, 223]), ...grey([62, 140, 93, 174])],
      'Overlays_AU370/AU370_Pausenempfehlung.png': grey([620, 230, 640, 250], [643, 242, 749, 250], [641, 259, 762, 280]),
      'Overlays_AU370/AU370_Presense.png': grey([102, 58, 171, 145], [177, 111, 301, 156], [175, 128, 301, 168], [204, 172, 268, 178], [186, 181, 299, 205], [147, 189, 170, 227]),
      'Overlays_AU370/AU370_SideAssist.png': grey([233, 204, 243, 221], [250, 220, 365, 241], [237, 274, 380, 291], [241, 309, 377, 337]),
      'Overlays_AU370/AU370_Sitze.png': [['grey', [[60, 12], [75, -1], [235, -1], [235, 14], [205, 12], [212, 37], [206, 37], [196, 20], [180, 13], [85, 10]]], ['grey', [[140, 52], [225, 52], [225, 64], [140, 64]]]],
      'Overlays_AU370/AU370_Sitze_RHD.png': [['grey', [[60, 12], [75, -1], [235, -1], [235, 14], [205, 12], [212, 37], [206, 37], [196, 20], [180, 13], [85, 10]]], ['grey', [[140, 52], [225, 52], [225, 64], [140, 64]]]],
      'Overlays_AU370/AU370_Zentralverriegelung.png': [['grey', [[159, 150], [221, 150], [221, 160], [159, 160]]]],
      'Overlays_AU370/AU370_zuheizer.png': [...grey([88, 156, 107, 185], [10, 174, 186, 197]), ['grey', [[64, 62], [120, -1], [272, -1], [272, 40], [95, 40], [74, 64]]], ...grey([2, 110, 114, 140])],
      'Overlays_AU370/AU370_Lenkradtaste.png': [      // the whole door is in the picture
        ['paint', [[421, 262], [801, 319], [801, 481], [-1, 481], [-1, 290], [413, 262]]], ['dark', [[420, 246], [801, 301], [801, 317], [420, 260]]],
        ['paint', [[404, 200], [420, 184], [450, 142], [500, 100], [550, 63], [600, 33], [650, 9], [680, -1], [801, -1], [801, -1], [775, -1], [750, 2.5], [700, 12.5], [650, 29], [600, 51.5], [550, 81], [500, 117], [450, 157], [420, 187], [410, 198]]], ['dark', [[410, 198], [420, 187], [450, 157], [500, 117], [550, 81], [600, 51.5], [650, 29], [700, 12.5], [750, 2.5], [775, -1], [801, -1], [801, 5], [750, 11], [700, 21.5], [650, 38], [600, 60], [550, 91], [500, 127], [450, 167], [420, 196], [414, 202]]]],
    },     // Audi's silver trim lines in the pages go black with the black optic
    pictures: {
      MAINWIZARD: [pic('decorators/AU37x/car_ref_370.png', [284, 188], 'ground')],
      MEKKA_COMPASS: [pic('mekka_car_370.png', [139, 117], 'rear')],
      OPS: [pic('perspective/ops_car_au370.png', [119, 185], 'top'), pic('liegend/ops_car_au370.png', [311, 154], 'top'), pic('ops_car_au370.png', [106, 216], 'top')],
    },
    views: {
                                    // the pictures' cameras, fitted to Audi's pictures (silhouette and windows)
      MAINWIZARD0: { M: [[-0.56426, -0.04386, 0.82444, 0.03509], [0.12779, 0.98191, 0.1397, -0.78553], [0.81565, -0.18418, 0.54844, 24.73234]],
        F: 1319.86002, cx: 121.10387, cy: 77.81616 },
      MEKKA_COMPASS0: { M: [[0.00096, 0.0024, -1.0, -0.00192], [-0.12121, 0.99263, 0.00226, -0.7941], [-0.99262, -0.1212, -0.00124, 19.60416]],
        F: 915.72822, cx: 69.61218, cy: 63.97191 },
      OPS0: { M: [[-0.00149, 0.00125, -1.0, -0.001], [-0.68876, 0.72499, 0.00193, -0.57999], [-0.72499, -0.68876, 0.00022, 23.91455]],
        F: 937.99524, cx: 59.00569, cy: 94.86003 },
      OPS1: { M: [[0.99962, 0.02742, -0.0006, -0.02194], [-0.00058, -0.00069, -1.0, 0.00055], [0.02742, -0.99962, 0.00067, 22.40328]],
        F: 1076.98966, cx: 171.54389, cy: 77.12912, side: true },
      boot: { ...A3_BOOT_VIEW, M: A3_BOOT_VIEW.M.map(([x, y, z, t]) => [x, y, z, t - 0.04 * y]) },      // its body sits 0.04 up by itself, in Audi's picture it does not
      OPS2: { M: [[-0.00057, 0.00387, -0.99999, -0.0031], [-1.0, 0.00015, 0.00057, -0.00012], [-0.00015, -0.99999, -0.00387, 31.18724]],
        F: 1056.43467, cx: 52.94021, cy: 120.53483 },
    }, menu: { scale: 1, dx: 0, dy: 0 },
  },

  AU371: {
    id: 'AU371', kinds: ['s', 'rs'], sport: { s: 'S3', rs: 'RS3' }, key: 'a3-sedan', label: 'A3 sedan', tried: false, scene: 'A3', layers: 'B9', screen: A3_SCREEN, menuAt: [58, 142], tint: 0, low: { max: 16, lean: 9, by: 3 }, rims: { min: 17, max: 21, audi: 18, start: 18 }, darkGrille: true, front: { x: 347.7, y: 1448.2 },
    sums: {
      MEKKA_COMPASS_AU371: 'd63857db302584bd565c1d26aa2a525dd7cb14fe7a19ae1d95e5bc15cf4851bf',
      OPS_AU371: '06381929fb432dafaa84aa52172a80df64210c1dad58f708180c7eed59b7dad4',
      CARMENU_AU371: '9bb86a4f709e877054f6fef36479038f985a8b6d0b26913a06084c1451f19c27',
      MAINWIZARD_AU371: 'd21eb45129d75b9c1844aa34b71056f652adaf8629b60bcea195f75d828f691d',
    },
    also: { OPS_AU371: 'e908e4aba78740aa49849ec356f14163a25acc4900c753aa7d71974c8e5077b5' },          // the parking aid of MHI2_ER_AU37x_P4203 (MU1168); its other files are the same
    ...A3_BOOT,
    meshes: { Exterior: 'AU371_Exterieur', Glas: 'AU371_Glass', Interior: 'AU371_Interieur', Tires: 'AU371_Tires', Reflection: 'AU371_Reflection' },
    images: { ATLAS: 'Car_Tex/371/AU371_A3_Limo_BW_Atlas_8bit_2048.png', ATLAS_RGB: 'Car_Tex/371/AU371_A3_Limo_RGB_Atlas_8bit_2048.png', 'Overlays_AU491/Saule_rechts.png': 'Overlays_AU370/Saule_rechts.png', 'Overlays_AU491/WeicheMaske2.png': 'Maske/WeicheMaske2.png' },
    nodes: ['/Prefabs/AU371_PA/Q7/Au491/AU491_Exterior', '/Prefabs/AU371_PA/Q7/Au491/AU37X_Glass', '/Prefabs/AU371_PA/Q7/Au491/AU37X_Interior', ...['Exterior', 'Glass', 'Interior'].map((n) => `/Prefabs/AU371_PA_RHD/Q7/AU37X/AU37X_${n}`)],
    mats: { 335: SHADER + 'B9_Alu', 336: SHADER + 'B9_CarPaintMaterial', 337: SHADER + 'B9_Plastic', 338: SHADER + 'B9_Plastic_darker', 339: SHADER + 'B9_RearLights', 340: SHADER + 'B9_rim', 341: SHADER + 'B9_Rubber',
      344: 'GlassShader/Glass_Front_Back', 345: 'GlassShader/Scheinwerfer_Glass', 350: SHADER + 'B9_Framematerial' },
    trims: [335, 350], windows: [344], keep: [[490, 780, 690, 1165], [490, 1165, 600, 1215], [700, 870, 975, 1140]], rails: [], frame: [0, 0, 0, 0], doors: {
      'Overlays_AU371/AU371_ACC.png': grey([669, 240, 705, 253], [732, 262, 800, 275], [742, 298, 800, 307], [750, 307, 800, 318], [773, 320, 800, 327], [747, 324, 800, 343]),
      'Overlays_AU371/AU371_Abstand.png': grey([669, 240, 705, 253], [732, 262, 800, 275], [742, 298, 800, 307], [750, 307, 800, 318], [773, 320, 800, 327], [747, 324, 800, 343]),
      'Overlays_AU371/AU371_Adblue.png': [...grey([68, 0, 187, 51], [195, 69, 209, 74], [17, 71, 51, 95], [0, 122, 13, 136], [24, 188, 82, 207]), rim(205.7, 208.5, 61, 72, 152, 62), ['grey', [[172, 75], [222, 75], [220, 86], [172, 88]]], ['grey', [[163, 113], [175, 108], [215, 110], [224, 104], [230, 118], [226, 126], [150, 126]]], ['paint', [[218, 107], [226, 72], [231, 66], [234, 68], [234, 100], [226, 110]]]],
      'Overlays_AU371/AU371_Ambientebeleuchtung.png': [...grey([198, 3, 225, 32], [200, 32, 225, 46], [202, 46, 205, 61], [126, 60, 181, 112], [17, 156, 117, 171], [2, 162, 133, 179]), ['grey', [[46, 3], [196, 3], [196, 9.5], [50, 9.5]]], ['grey', [[12, 56], [42, 6], [48, 6], [17, 56]]], ['grey', [[191, 1], [196, 1], [203, 66], [198, 66]]]],
      'Overlays_AU371/AU371_Ambientebeleuchtung_RHD.png': [...grey([198, 3, 225, 32], [200, 32, 225, 46], [202, 46, 205, 61], [126, 60, 181, 112], [17, 156, 117, 171], [2, 162, 133, 179]), ['grey', [[46, 3], [196, 3], [196, 9.5], [50, 9.5]]], ['grey', [[12, 56], [42, 6], [48, 6], [17, 56]]], ['grey', [[191, 1], [196, 1], [203, 66], [198, 66]]]],
      'Overlays_AU371/AU371_Aussenbeleuchtung.png': [['grey', [[120, 68], [244, 69], [244, 75], [120, 74]]]],
      'Overlays_AU371/AU371_Einparkhilfe.png': grey([279, 121, 309, 142], [305, 135, 336, 174], [329, 170, 354, 223], [349, 185, 394, 240], [390, 173, 414, 194], [411, 172, 425, 189], [418, 187, 433, 204], [390, 201, 436, 236], [368, 246, 410, 261], [406, 237, 429, 254], [425, 224, 449, 245]),
      'Overlays_AU371/AU371_Laneassist.png': grey([54, 129, 85, 173], [90, 157, 201, 165], [87, 196, 217, 205], [93, 209, 208, 220], [125, 228, 189, 236], [94, 235, 215, 257], [71, 256, 237, 269]),
      'Overlays_AU371/AU371_Pausenempfehlung.png': [...grey([646, 204, 744, 211], [660, 209, 672, 216], [697, 210, 710, 217], [674, 220, 685, 232], [644, 233, 762, 241], [650, 240, 767, 251], [654, 264, 763, 283], [643, 280, 765, 290], [627, 294, 668, 303])],
      'Overlays_AU371/AU371_PreSense.png': grey([155, 51, 203, 57], [89, 67, 107, 81], [172, 104, 271, 115], [85, 113, 131, 186], [208, 113, 242, 121], [169, 165, 309, 183], [221, 187, 282, 196], [176, 191, 312, 225], [161, 220, 191, 234]),
      'Overlays_AU371/AU371_SideAssist.png': grey([165, 111, 303, 162], [238, 214, 351, 225], [249, 277, 376, 309], [251, 318, 377, 344]),
      'Overlays_AU371/AU371_Sitze.png': [...grey([0, 39, 41, 50]), ['grey', [[46, 50], [46, 40], [100, 10], [120, 0], [286, 0], [286, 58], [278, 58], [250, 36], [228, 22], [190, 16], [160, 13], [115, 18], [52, 52]]], ['grey', [[33, 107], [100, 111], [215, 119], [215, 125], [120, 120], [33, 114]]], ['grey', [[228, 98], [286, 98], [286, 112], [228, 112]]]],
      'Overlays_AU371/AU371_Sitze_RHD.png': [...grey([0, 39, 41, 50]), ['grey', [[46, 50], [46, 40], [100, 10], [120, 0], [286, 0], [286, 58], [278, 58], [250, 36], [228, 22], [190, 16], [160, 13], [115, 18], [52, 52]]], ['grey', [[33, 107], [100, 111], [215, 119], [215, 125], [120, 120], [33, 114]]], ['grey', [[228, 98], [286, 98], [286, 112], [228, 112]]]],
      'Overlays_AU371/AU371_Stauassist.png': grey([668, 273, 747, 283], [669, 280, 721, 355], [630, 285, 638, 293], [699, 363, 783, 371], [697, 378, 725, 391]),
      'Overlays_AU371/AU371_Zentralverriegelung.png': [...grey([71, 4, 175, 13], [0, 63, 12, 111], [84, 130, 100, 149]), ['grey', [[180, 2], [190, 2], [232, 50], [232, 58], [224, 56]]]],
      'Overlays_AU371/AU371_Zuheizer.png': [...grey([262, 17, 271, 33], [256, 30, 271, 48], [247, 53, 256, 64], [243, 63, 250, 70], [241, 68, 250, 76], [247, 62, 258, 77], [254, 44, 271, 75], [2, 105, 22, 122], [113, 126, 180, 139], [6, 144, 109, 181], [106, 177, 201, 194]), ['grey', [[66, 56], [130, -1], [142, -1], [74, 56]]]],
      'Overlays_AU371/AU371_Belegung_Lenkradtaste.png': [['paint', [[405, 214], [420, 199], [450, 158], [500, 119], [550, 85], [600, 56], [650, 33], [700, 16], [750, 4], [790, -1], [801, -1], [801, 26], [750, 30], [700, 38], [650, 53], [600, 74], [550, 102], [500, 134], [450, 172], [420, 203], [412, 212]]], ['dark', [[412, 212], [420, 203], [450, 172], [500, 134], [550, 102], [600, 74], [650, 53], [700, 38], [750, 30], [801, 26], [801, 34], [750, 38], [700, 48], [650, 63], [600, 84], [550, 113], [500, 145], [450, 183], [418, 212]]], ['dark', [[414, 260], [801, 331], [801, 348], [414, 268]]]],
      'Overlays_AU371/AU371_Belegung_Lenkradtaste_RHD.png': [['paint', [[290, 36], [400, 36], [500, 48], [600, 78], [700, 133], [801, 216], [801, 236], [760, 204], [700, 160], [650, 130], [600, 106], [560, 96], [500, 88], [400, 83], [290, 82]]], ['dark', [[290, 82], [400, 83], [500, 88], [560, 96], [600, 106], [650, 130], [700, 160], [760, 204], [801, 236], [801, 246], [700, 172], [600, 118], [500, 98], [290, 92]]]],
    },     // Audi's silver trim lines in the pages go black with the black optic
    pictures: {
      MAINWIZARD: [pic('decorators/AU37x/car_ref_371.png', [287, 185], 'ground')],
      MEKKA_COMPASS: [pic('mekka_car_371.png', [138, 115], 'rear')],
      OPS: [pic('perspective/ops_car_au371.png', [116, 191], 'top'), pic('liegend/ops_car_au371.png', [311, 143], 'top'), pic('ops_car_au371.png', [101, 224], 'top')],
    },
    views: {                                 // the pictures' cameras, fitted to Audi's pictures (silhouette and windows)
      MAINWIZARD0: { M: [[-0.55853, -0.05488, 0.82767, 0.0439], [0.12127, 0.98168, 0.14693, -0.78534], [0.82057, -0.18243, 0.54164, 25.58592]],
        F: 1364.23405, cx: 125.88832, cy: 74.11831 },
      MEKKA_COMPASS0: { M: [[0.00169, 0, -1.0, 0], [-0.11789, 0.99303, -0.0002, -0.79442], [-0.99302, -0.11789, -0.00168, 27.47731]],
        F: 1301.02471, cx: 68.87696, cy: 62.22679 },
      OPS0: { M: [[-0.00121, 0, -1.0, -0.0], [-0.68677, 0.72687, 0.00083, -0.5815], [-0.72687, -0.68677, 0.00088, 27.22533]],
        F: 1044.45112, cx: 57.75262, cy: 92.08054 },
      OPS1: { M: [[1.0, 0.00042, 1e-05, -0.00034], [0.0, 0.00065, -1.0, -0.00052], [0.00042, -1.0, -0.00065, 23.17682]],
        F: 1037.64578, cx: 165.37994, cy: 71.52141, side: true },
      boot: A3_BOOT_VIEW,
      OPS2: { M: [[-0.00029, -0.0019, -1.0, 0.00152], [-0.99999, 0.00405, 0.00028, -0.00324], [-0.00405, -0.99999, 0.0019, 31.55238]],
        F: 1026.36148, cx: 50.03739, cy: 119.0514 },
    }, menu: { scale: 1, dx: 0, dy: 0 },
  },

  AU373: {
    id: 'AU373', kinds: ['s', 'rs'], sport: { s: 'S3', rs: 'RS3' }, key: 'a3-sportback', label: 'A3 Sportback', tried: true, scene: 'A3', layers: 'B9', screen: A3_SCREEN, menuAt: [61, 139], tint: 0, low: { max: 16, lean: 9, by: 3 }, rims: { min: 17, max: 21, audi: 18, start: 18 }, darkGrille: true, front: { x: 347.8, y: 1448.8 },
    sums: {
      MEKKA_COMPASS_AU373: '6fdfd89ddaff4dbd77df2d15c5b7de723511e8eaa4893e633dfffcba290bb9c6',
      OPS_AU373: 'a070f73d5d080424ff048b31d28e9e306f0fe83842e96a047bb139b20452009a',
      CARMENU_AU373: '2aa53aa0c6a7670a9fab5196a458bd277b2797b9100ab804288372f05785cddd',
      MAINWIZARD_AU373: 'a4edb38773d018dec856f4cb349ad8ac3ae391e71fdf173b673199a6ee558ac0',
    },
    also: { OPS_AU373: '410b6943da905e388d7fffbace0d83f96fadfcd8edb7bb9e70b316d5db03e03b' }, ...A3_BOOT,
    meshes: { Exterior: 'AU_373_Exterior', Glas: 'AU_373_Glass', Interior: 'AU_373_Interior', Tires: 'AU_373_Tires', Reflection: 'AU_373_Reflection' },
    images: { ATLAS: 'Car_Tex/373/A370_1_PA_BW_Atlas_8bit_V1-0_2015-05-11.png', ATLAS_RGB: 'Car_Tex/373/A3_SB_RGB_Atlas_8bit_2048.png', 'Overlays_AU491/Saule_rechts.png': 'Overlays_AU370/Saule_rechts.png', 'Overlays_AU491/WeicheMaske2.png': 'Maske/WeicheMaske2.png' },
    nodes: ['AU373_PA', 'AU373_PA_RHD'].flatMap((p) => ['Exterior', 'Glas', 'Interior'].map((n) => `/Prefabs/${p}/Q7/Au491/AU491_${n}`)),
    mats: { 335: SHADER + 'B9_Alu', 336: SHADER + 'B9_CarPaintMaterial', 337: SHADER + 'B9_Plastic', 338: SHADER + 'B9_Plastic_darker', 339: SHADER + 'B9_RearLights', 340: SHADER + 'B9_rim', 341: SHADER + 'B9_Rubber',
      344: 'GlassShader/Glass_Front_Back', 345: 'GlassShader/Scheinwerfer_Glass', 350: SHADER + 'B9_Framematerial' },
    trims: [335, 350], windows: [344], keep: [[490, 780, 690, 1165], [490, 1165, 600, 1215], [700, 870, 975, 1140]], rails: [], frame: [0, 0, 0, 0], doors: {
      'Overlays_AU373/AU370_1_ACC.png': grey([703, 232, 754, 281], [752, 235, 800, 279], [655, 234, 736, 299], [736, 275, 746, 310], [744, 303, 800, 313], [748, 319, 800, 334]),
      'Overlays_AU373/AU370_1_Abstand.png': grey([705, 234, 752, 279], [752, 235, 800, 279], [668, 234, 736, 299], [736, 275, 746, 310], [744, 303, 800, 313], [748, 319, 800, 334]),
      'Overlays_AU373/AU370_1_Adblue.png': [...grey([116, 0, 218, 24], [77, 18, 130, 51], [134, 20, 218, 72]), rim(163.8, 247.7, 82.7, 91.5, 186, 45), ['grey', [[123, 83], [180, 86], [180, 92], [123, 90]]], ['grey', [[189, 88], [219, 89], [219, 96], [189, 95]]], ['grey', [[130, 92], [170, 93], [172, 103], [168, 108], [130, 108]]], ['paint', [[171, 126], [172, 118], [181, 92], [183, 84], [188, 92], [188, 108], [182, 126], [174, 129]]]],
      'Overlays_AU373/AU370_1_Ambientebeleuchtung.png': [...grey([194, 3, 223, 35], [196, 33, 223, 50], [198, 49, 213, 64], [176, 87, 204, 110], [15, 107, 126, 124], [2, 168, 133, 186]), ['grey', [[48, -1], [192, -1], [192, 12], [53, 13]]], ['grey', [[10, 60], [46, -1], [56, -1], [52, 14], [16, 60]]], ['grey', [[145, 98], [180, 69], [190, 69], [194, 72], [165, 100], [145, 103]]]],
      'Overlays_AU373/AU370_1_Ambientebeleuchtung_RHD.png': [...grey([194, 3, 223, 35], [196, 33, 223, 50], [198, 49, 213, 64], [176, 87, 204, 110], [15, 107, 126, 124], [2, 168, 133, 186]), ['grey', [[48, -1], [192, -1], [192, 12], [53, 13]]], ['grey', [[10, 60], [46, -1], [56, -1], [52, 14], [16, 60]]], ['grey', [[145, 98], [180, 69], [190, 69], [194, 72], [165, 100], [145, 103]]]],
      'Overlays_AU373/AU370_1_Einparkhilfe.png': [...grey([257, 79, 260, 84], [259, 77, 265, 85], [279, 121, 311, 149], [292, 146, 310, 172], [307, 136, 339, 178], [311, 175, 352, 203], [328, 200, 355, 231], [355, 208, 368, 248], [371, 255, 391, 267], [388, 249, 407, 263], [405, 241, 424, 256], [421, 236, 433, 249], [430, 233, 441, 244]), ['grey', [[376, 97], [383, 97], [438, 194], [432, 197], [421, 180], [413, 180], [376, 112]]]],
      'Overlays_AU373/AU370_1_Laneassist.png': [...grey([80, 160, 157, 216], [153, 160, 184, 170], [185, 125, 200, 149], [180, 146, 212, 172], [153, 168, 230, 216], [68, 135, 79, 142], [64, 141, 78, 151], [96, 245, 213, 258]), ...grey([55, 127, 90, 161])],
      'Overlays_AU373/AU370_1_Pausenempfehlung.png': [...grey([627, 227, 741, 247], [648, 257, 764, 278]), ['grey', [[655, 187], [745, 187], [756, 209], [648, 209]]]],
      'Overlays_AU373/AU370_1_PreSense.png': [...grey([101, 55, 183, 168], [189, 112, 301, 156], [196, 162, 270, 169], [206, 171, 270, 177], [180, 182, 301, 213]), ...grey([232, 54, 278, 110])],
      'Overlays_AU373/AU370_1_SideAssist.png': grey([177, 128, 303, 149], [176, 144, 211, 156], [208, 145, 251, 225], [249, 236, 359, 245], [237, 274, 376, 291], [238, 310, 372, 337]),
      'Overlays_AU373/AU370_1_Sitze.png': [...grey([150, 0, 242, 9], [0, 39, 19, 57], [16, 36, 25, 47], [24, 32, 32, 41], [30, 15, 64, 38], [60, 8, 124, 23], [120, 9, 184, 21], [182, 15, 212, 24], [211, 19, 242, 54]), ...grey([203, 54, 243, 62])],
      'Overlays_AU373/AU370_1_Sitze_RHD.png': [...grey([150, 0, 242, 9], [0, 39, 19, 57], [16, 36, 25, 47], [24, 32, 32, 41], [30, 15, 64, 38], [60, 8, 124, 23], [120, 9, 184, 21], [182, 15, 212, 24], [211, 19, 242, 54]), ...grey([203, 54, 243, 62])],
      'Overlays_AU373/AU370_1_Stauassist.png': grey([648, 278, 687, 343], [686, 315, 786, 355], [702, 354, 776, 361], [693, 371, 781, 387]),
      'Overlays_AU373/AU370_1_Zentralverriegelung.png': [...grey([138, 20, 158, 35], [170, 27, 184, 39], [144, 33, 154, 40], [153, 35, 161, 41], [177, 41, 189, 52], [186, 41, 200, 57]), ['grey', [[60, -1], [178, -1], [178, 16], [60, 17]]], ['grey', [[5, 34], [5, -1], [60, -1], [66, 70], [56, 70], [52, 14], [20, 10]]], ['grey', [[174, 14], [180, 12], [228, 66], [222, 70]]], ['grey', [[174, 106], [234, 106], [234, 170], [173, 170]]], ['grey', [[0, 40], [0, 20], [16, -1], [60, -1], [60, 12], [30, 10], [12, 40]]]],
      'Overlays_AU373/AU370_1_Zuheizer.png': [...grey([269, 27, 271, 30], [267, 30, 271, 33], [264, 33, 271, 40], [260, 40, 271, 53], [250, 51, 271, 82], [4, 117, 57, 133], [55, 118, 72, 128], [70, 122, 84, 127], [83, 123, 112, 144], [88, 161, 107, 190], [9, 179, 186, 202]), ['grey', [[64, 66], [120, -1], [272, -1], [272, 40], [95, 40], [74, 68]]]],
      'Overlays_AU373/AU370_1_Belegung_Lenkradtaste.png': [['paint', [[402, 198], [420, 175], [450, 148], [500, 107], [550, 70], [600, 40], [650, 16], [690, -1], [801, -1], [801, 3.5], [750, 10], [700, 20], [650, 36], [600, 57.5], [550, 88], [500, 123], [450, 163], [420, 190], [408, 202]]], ['dark', [[408, 202], [420, 190], [450, 163], [500, 123], [550, 88], [600, 57.5], [650, 36], [700, 20], [750, 10], [801, 3.5], [801, 12], [750, 18], [700, 29], [650, 45], [600, 68], [550, 97.5], [500, 133], [450, 174], [420, 201], [414, 206]]], ['dark', [[416, 255], [801, 310], [801, 326], [416, 265]]]],
    },     // Audi's silver trim lines in the pages go black with the black optic
    pictures: {
      MAINWIZARD: [pic('decorators/AU37x/car_ref_373.png', [284, 188], 'ground')],
      MEKKA_COMPASS: [pic('mekka_car_373.png', [138, 117], 'rear')],
      OPS: [pic('perspective/ops_car_au373.png', [119, 188], 'top'), pic('liegend/ops_car_au373.png', [323, 155], 'top'), pic('ops_car_au373.png', [108, 224], 'top')],
    },
    views: {                                 // the pictures' cameras, fitted to Audi's pictures (silhouette and windows)
      MAINWIZARD0: { M: [[-0.55369, -0.05629, 0.83082, 0.04504], [0.12159, 0.98156, 0.14755, -0.78524], [0.8238, -0.18272, 0.53663, 29.45145]],
        F: 1593.0891, cx: 123.34798, cy: 77.57192 },
      MEKKA_COMPASS0: { M: [[-0.00346, 0, -0.99999, -0.0], [-0.13483, 0.99087, 0.00047, -0.7927], [-0.99086, -0.13483, 0.00343, 24.78486]],
        F: 1170.97689, cx: 68.84483, cy: 64.85604 },
      OPS0: { M: [[0.00013, 0, -1.0, 0], [-0.6851, 0.72845, -9e-05, -0.58276], [-0.72845, -0.6851, -0.0001, 24.3265]],
        F: 953.98757, cx: 59.11077, cy: 94.16887 },
      OPS1: { M: [[1.0, -0.00024, -0.0026, 0.00019], [-0.0026, 0.00665, -0.99997, -0.00532], [-0.00026, -0.99998, -0.00665, 21.93293]],
        F: 1063.99826, cx: 176.74048, cy: 77.87332, side: true },
      boot: A3_BOOT_VIEW,
      OPS2: { M: [[-0.00082, 0.00129, -1.0, -0.00103], [-1.0, -0.00218, 0.00082, 0.00175], [0.00218, -1.0, -0.00129, 30.37722]],
        F: 1043.47617, cx: 53.7366, cy: 122.55073 },
    }, menu: { scale: 1, dx: 0, dy: 0 },
  },

};
// bits of Audi's silver car in the other cars' pictures. flap: the open fuel flap of the AdBlue page, the same picture at another place
const flap = (x, y) => ['paint', [[1, 44], [8, 26], [6, 14], [11, 2], [18, 2], [18, 38], [7, 50]].map(([a, b]) => [a + x, b + y])];
const HUD_A5 = [['paint', [[50, 335], [170, 350], [475, 482], [50, 482]]], ['dark', [[172, 338], [190, 345], [530, 478], [530, 482], [475, 482], [172, 350]]],      // door, its trim
  ['paint', [[170, 300], [225, 235], [292, 168], [392, 86], [505, 3], [510, -5], [545, -5], [400, 95], [300, 174], [230, 240], [174, 300]]],                 // roof, its trim
  ['dark', [[545, -5], [600, -5], [600, 12], [500, 55], [420, 100], [310, 185], [230, 250], [178, 300], [174, 300], [230, 240], [300, 174], [400, 95]]]];
// right-hand drive: the car's other side. stack: lines from the top down with what lies between them; what comes last goes to the picture's bottom
const stack = (...s) => s.flatMap((w, i) => { const [what, ...ramp] = [w].flat();
  return typeof what === 'string' ? [[what, [...s[i - 1], ...[...(s[i + 1] || [s[i - 1][0], s[i - 1].at(-1)].map(([x]) => [x, 484]))].reverse()], ramp]] : []; });
const HUD_A5_RHD = [...stack([[150, 445], [400, 401.5], [640, 358], [702, 345.5]], 'dark', [[150, 466], [340, 431], [520, 393], [702, 356]], 'paint'),      // door trim, door
  ...stack([[140, -2], [180, 5], [260, 21], [340, 41], [380, 53], [420, 67.5], [460, 85.5], [500, 106], [540, 130], [580, 159], [620, 190.5], [702, 266]], 'paint',      // roof, its trim
    [[140, 39], [180, 42], [260, 52], [300, 58], [380, 74], [420, 86], [460, 100], [500, 118], [540, 140], [580, 168], [620, 199], [702, 271]], 'dark',
    [[140, 62], [220, 71], [260, 73], [300, 77], [380, 91], [420, 100], [460, 111], [500, 128.5], [540, 150.5], [580, 177.5], [620, 209.5], [702, 285]])];
const ALLROAD = Object.entries(DOORS).filter(([n]) => n !== 'Overlays_AU491/zentralverriegelung.png');            // its grille is another
Object.assign(MODELS.AU496.doors, Object.fromEntries(ALLROAD), Object.fromEntries(['Overlays_AU492/SideAssist_492.png', 'Overlays_AU492/Sitze_AU492.png', 'Overlays_AU492/Sitze_AU492_RHD.png'].map((n) => [n, MODELS.AU492.doors[n]])),
  { 'Overlays_AU496/AdBlue_AU496.png': [flap(195, 74), ['trim', [[95, -4], [284, -4], [284, 6], [140, 8], [98, 16]]]] });
// the air recirculation page's look inside is cut off in the middle of the front door
for (const id of ['AU491', 'AU492', 'AU496', 'AU493', 'AU494', 'AU495']) for (const n of ['umluft.png', 'umluft_RHD.png']) (MODELS[id].doors[(/A5/.test(MODELS[id].scene) ? '' : 'Overlays_AU491/') + n] ||= []).push(['fade', [0, 30]]);
Object.assign(MODELS.AU493.doors, { 'Overlays_AU493/HUD_493.png': HUD_A5, 'Overlays_AU493/HUD_493_RHD.png': HUD_A5_RHD, 'Overlays_AU493/AdBlue_AU493.png': [flap(126, 8)] });
Object.assign(MODELS.AU494.doors, { 'HUD.png': HUD_A5, 'HUD_RHD.png': HUD_A5_RHD, 'adblue.png': [flap(179, 52)] });
Object.assign(MODELS.AU495.doors, {
  'Overlays_AU495/AU495_Zentralverriegelung.png': [['cut', [[148, -2], [156, 0], [202, 42], [202, 48], [194, 46], [148, 3]]], ['trim', [[161, 88], [242, 88], [242, 94], [161, 94]]],      // pillar, grille frame, lip
    ['trim', [[161, 125], [240, 125], [240, 132], [161, 132]]], ['cut', [[161, 133], [251, 133], [251, 141], [161, 141]]]],
  'Overlays_AU495/AU495_HUD_LH.png': [['paint', [[80, 330], [258, 352], [558, 482], [80, 482]]], ['dark', [[262, 340], [657, 474], [657, 482], [558, 482], [262, 354]]],
    ['dark', [[255, 300], [330, 205], [420, 115], [525, 35], [535, 52], [430, 130], [345, 215], [268, 302]]]],      // the windscreen's frame
  'Overlays_AU495/AU495_HUD_RH.png': [...stack([[150, 436], [196, 427.5], [242, 415.5], [610, 351.5], [659, 341]], 'dark', [[150, 451], [200, 440], [300, 427], [400, 411], [659, 356.5]], 'paint'),
    ...stack([[466, 100], [513, 132.5], [537, 150.5], [561, 170.5], [609, 212.5], [659, 262]], 'dark', [[473, 112], [466, 119], [513, 152.5], [561, 189.5], [609, 231.5], [659, 278]])],
  'Overlays_AU495/AU495_AdBlue.png': [flap(216, 62), ['cut', [[184, 111], [214, 111], [214, 117], [184, 117]]]] });
// the Q models: pillars, roof edges, grille and bonnet of the silver car in the pictures of nearly every page
const cut = (x0, y0, x1, y1) => ['cut', [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]], Q2 = 'Overlays/AU276_';
const AHEAD_Q2 = [cut(460, 231, 473, 243), cut(505, 235, 574, 253), cut(533, 269, 618, 282), cut(544, 300, 632, 316), cut(534, 326, 629, 350)];
Object.assign(MODELS.AU276.doors, {
   [Q2 + 'LaneAssist.png']: [cut(47, 116, 69, 135), cut(100, 140, 236, 154), cut(141, 185, 233, 193), cut(100, 227, 254, 247)],
  [Q2 + 'Presense.png']: [cut(150, 37, 247, 50), cut(131, 72, 151, 98), cut(151, 83, 174, 98), cut(197, 117, 323, 167), cut(223, 169, 307, 186), cut(191, 212, 317, 229)],
  [Q2 + 'Einparkhilfe.png']: [['cut', [[458, 200], [526, 170], [549, 200], [546, 210], [508, 230], [500, 224], [530, 204], [522, 182], [464, 208]]]],
  [Q2 + 'StauAssistent.png']: [cut(470, 313, 558, 322), cut(485, 345, 558, 358), cut(470, 374, 578, 386)],
  [Q2 + 'ACC.PNG']: AHEAD_Q2,  [Q2 + 'Abstand.PNG']: AHEAD_Q2,
  [Q2 + 'Pausenempfehlung.png']: [cut(452, 184, 576, 196), cut(459, 224, 554, 238), cut(435, 268, 594, 282)],
  [Q2 + 'Ambientebeleuchtung.png']: [cut(182, 62, 213, 97), cut(3, 92, 147, 163), cut(146, 165, 195, 176), cut(-2, 169, 21, 193)],
  [Q2 + 'Ambientebeleuchtung_RHD.png']: [cut(182, 62, 213, 97), cut(3, 92, 147, 163), cut(146, 165, 213, 176), cut(-2, 169, 21, 193)],
  [Q2 + 'Zentralverriegelung.png']: [cut(90, 5, 206, 14), ['cut', [[200, 6], [207, 6], [232, 30], [228, 34], [200, 14]]], ['cut', [[80, 5], [92, 5], [104, 60], [97, 62], [89, 24]]], ['cut', [[99, 60], [110, 60], [150, 82], [148, 92], [99, 68]]],
    cut(241, 39, 255, 53), cut(279, 72, 290, 82), cut(230, 88, 291, 97), ['cut', [[213, 93], [306, 93], [306, 150], [213, 154]]], cut(248, 164, 287, 184)],
  [Q2 + 'Zuheizer.png']: [['cut', [[128, -2], [270, 4], [270, 12], [134, 5], [98, 31], [95, 28]]], ['cut', [[177, 102], [214, 83], [246, 69], [253, 71], [251, 81], [219, 95], [184, 109]]], ['cut', [[-2, 96], [20, 96], [131, 113], [131, 120], [104, 175], [-2, 175]]]], 'Overlays/AU276_Lenkradtaste_LHD.PNG': [['paint', [[215, 235], [330, 130], [450, 55], [560, 15], [676, -4], [676, 40], [560, 55], [450, 95], [340, 165], [240, 238]]]],
  [Q2 + 'Lenkradtaste_RHD.png']: [...stack([[190, 424], [392, 397.5], [680, 358]], 'paint'), ...stack([[200, -4], [470, -4], [500, 9], [545, 24.5], [590, 41.5], [635, 66.5], [680, 97]], 'paint',      // door, roof
    [[200, 33.5], [365, 35.5], [410, 37.5], [455, 41.5], [500, 47.5], [545, 57.5], [590, 71.5], [635, 91.5], [680, 119]])],
  [Q2 + 'HUD_RHD.png']: [...stack([[330, 480], [370, 469.5], [490, 441.5], [570, 421.5], [659, 402]], 'paint'),
    ...stack([[250, -4], [318, -4], [335, 9], [370, 26.5], [405, 45.5], [440, 67.5], [475, 92.5], [510, 120.5], [545, 150.5], [615, 216.5], [659, 262]], 'paint',
      [[215, -4], [230, 5.5], [265, 13.5], [300, 23.5], [370, 48.5], [405, 63.5], [440, 83.5], [475, 105.5], [510, 132.5], [545, 161.5], [615, 227.5], [659, 271]])] });
const PEDAL_Q5 = [['cut', [[28, 46], [60, 18], [95, -4], [256, -4], [256, 18], [225, 10], [170, 5], [105, 6], [75, 22], [52, 46], [46, 52], [28, 52]]]];
const PEDAL_ROOF = [['cut', [[110, -4], [309, -4], [309, 72], [270, 50], [215, 25], [160, 10]]]];
Object.assign(MODELS.AU426.doors, {
  'laneAssist.png': [['cut', [[78, 108], [195, 108], [232, 150], [240, 180], [240, 222], [78, 222]]]], 'nightvision.png': [cut(215, 244, 285, 290)],
  'preSense.png': [cut(194, 112, 344, 172), cut(134, 60, 176, 97)], 'umluft.png': [cut(-4, 4, 50, 55)],
  'fussraumtemperatur.png': PEDAL_ROOF, 'fussraumtemperatur_RHD.png': PEDAL_ROOF, 'AmbientlightRHD.png': MODELS.AU426.doors['Ambientlight.png'],
  'acc.png': [cut(272, 229, 345, 254), cut(366, 264, 456, 310)], 'Abstandwarner.png': [cut(272, 233, 345, 254), cut(366, 264, 456, 310)],
  'Anhaenger_Luftfeder.png': [cut(25, -4, 145, 50), cut(92, 60, 130, 72), ['cut', [[106, 115], [170, 115], [170, 128], [100, 128]]]],
  'GaragentorAnlehrnen_Scheinwerfer_Links.png': [cut(40, -4, 212, 12), cut(192, 45, 212, 66), cut(5, 158, 65, 198), cut(65, 124, 209, 218), cut(266, 164, 286, 198)],
  'GaragentorAnlehrnen_Scheinwerfer_Rechts.png': [cut(42, -4, 212, 12), cut(192, 45, 212, 66), ['cut', [[80, 126], [228, 126], [236, 212], [68, 212], [68, 160], [80, 155]]], cut(216, 163, 286, 200), cut(228, 208, 256, 224)],
  'GaragentorAnlehrnen_Audiringe.png': [cut(50, -4, 222, 12), cut(200, 45, 222, 64), cut(15, 158, 76, 198), cut(72, 126, 234, 160), cut(168, 160, 236, 198), ['grey', [[72, 160], [168, 160], [168, 197], [72, 197]]],
    cut(148, 196, 262, 214), cut(70, 197, 90, 212), cut(228, 160, 292, 200), cut(235, 210, 262, 226)],
  'Feedback_Fahrpedal.png': PEDAL_Q5, 'Feedback_Fahrpedal_RHD.png': PEDAL_Q5,
  'HUD.png': [['dark', [[180, 345], [205, 340], [410, 482], [330, 482]]]],
  'HUD_RHD.png': [...stack([[140, 420], [341, 378.5], [637, 324]], 'dark', [[140, 446], [200, 432], [400, 391], [488, 370.5], [586, 349], [637, 339]], ['paint', 130, 345],      // door trim, door
    [[140, 474], [243, 452], [439, 408], [586, 380], [637, 372]]),
    ...stack([[398, -4], [410, -4], [418, 8.5], [442, 28.5], [466, 50.5], [514, 97.5], [538, 122.5], [562, 149.5], [637, 239]], 'paint',      // roof, its trim
      [[398, -4], [418, 18.5], [442, 37], [466, 57.5], [490, 79.5], [538, 127.5], [562, 153.5], [586, 181.5], [637, 244]], 'dark',
      [[370, -4], [370, -1], [394, 11.5], [418, 26.5], [442, 44.5], [466, 64.5], [490, 86.5], [538, 134.5], [586, 188.5], [610, 217.5], [637, 253]])],
  'BelegungLenkradtasteInterior_RHD.png': [...stack([[150, 411], [258, 396], [307, 387.5], [356, 380.5], [552, 355.5], [652, 341]], 'dark', [[150, 427], [258, 413.5], [652, 359]]),      // door trim
    ...stack([[450, -4], [466, -4], [503, 15], [552, 36], [601, 67], [652, 107]], 'dark', [[454, 3], [503, 21.5], [552, 43.5], [601, 75], [652, 113]]),      // roof rail; roof, its trim
    ...stack([[150, 3], [258, 6], [307, 9], [405, 18], [424, 21.5], [427, -4], [440, -4], [454, 3], [503, 21.5], [552, 43.5], [601, 75], [652, 113]], ['paint', 180, 420],
      [[150, 13], [258, 16.5], [356, 23.5], [405, 29.5], [454, 38.5], [503, 50.5], [552, 69], [601, 97], [652, 131]], 'dark',
      [[150, 27], [307, 31.5], [356, 35.5], [405, 41.5], [454, 49.5], [503, 61.5], [552, 80.5], [601, 107.5], [652, 142]]),
    ['paint', [[418, 139.5], [440, 141.5], [480, 146.5], [560, 158], [592, 163.5], [625, 187], [600, 180.5], [540, 165.5], [480, 152], [440, 145]]]],      // the bonnet, seen through the windscreen
  'lenkradtaste.png': [['dark', [[305, 148], [420, 76], [520, 42], [639, 10], [639, 38], [540, 62], [430, 98], [318, 155]]], ['dark', [[488, 32], [560, 2], [615, -3], [612, 3], [560, 15]]]],
  'adblue.png': [flap(204, 92), ['paint', [[122, 150], [145, 140], [214, 140], [216, 165], [190, 163], [160, 163], [135, 172], [122, 178]]], ['paint', [[246, 162], [272, 158], [272, 205], [262, 185], [250, 176]]],
    ['trim', [[100, -4], [272, -4], [272, 8], [180, 10], [104, 18]]]] });
const pedalQ7 = (y) => [['cut', [[30, 60], [30, 45], [60, 26], [95, 10], [130, 7], [256, 22], [256, 29], [225, 20], [130, 15], [98, 16], [62, 33], [50, 42], [50, 60]]],
  ['paint', [[118, 131], [180, 133], [188, 141], [118, 140]]], ['paint', [[178, 67], [232, 67], [210, 92], [192, 112], [186, 134], [165, 134], [162, 104], [176, 100], [205, 90]]]].map(([w, l]) => [w, l.map(([a, b]) => [a, b + y])]);
Object.assign(MODELS.AU736.doors, {
  'Anhaenger_Luftfeder.png': [cut(12, -4, 86, 22)], 'laneAssist.png': [['cut', [[84, 106], [205, 106], [217, 130], [240, 188], [236, 193], [84, 193]]]],
  'GaragentorAnlehrnen_Scheinwerfer_Links.png': [['cut', [[-4, 3], [136, 3], [136, 56], [131, 81], [-4, 81]]], ['grey', [[136, 3], [152, 3], [152, 60], [136, 56]]]],
  'GaragentorAnlehrnen_Scheinwerfer_Rechts.png': [cut(84, -4, 225, 77), ['grey', [[70, -4], [84, -4], [84, 44], [70, 44]]], ['cut', [[73, 44], [84, 44], [84, 76], [74, 60]]]],
  'GaragentorAnlehrnen_Audiringe.png': [cut(78, -4, 234, 38), ['grey', [[78, 38], [166, 38], [166, 74], [78, 74]]], cut(166, 38, 234, 74)],
  'Feedback_Fahrpedal.png': pedalQ7(0), 'Feedback_Fahrpedal_RHD.png': pedalQ7(-9), 'umluft.png': [cut(-4, 30, 14, 60)],
  'HUD.png': [['paint', [[185, 365], [195, 350], [205, 362], [375, 482], [185, 482]]], ['paint', [[290, 140], [345, 60], [395, -2], [418, -2], [370, 60], [300, 145]]]],
  'HUD_RHD.png': [...stack([[60, 440], [251, 401.5], [365, 379.5], [422, 367], [536, 345.5], [593, 337], [652, 325]], 'dark', [[60, 462], [137, 445], [422, 385], [652, 341]]),      // the windows' trim
    ...stack([[356, -4], [376, -4], [392, 8], [424, 26.5], [456, 49.5], [488, 75.5], [520, 106], [584, 176.5], [616, 215.5], [652, 264]], 'dark',
      [[356, 2], [392, 17.5], [424, 36], [456, 58.5], [488, 84], [520, 114.5], [552, 147.5], [584, 183.5], [616, 224], [652, 272]])],
  'AmbientlightRHD.png': MODELS.AU736.doors['Ambientlight.png'], ...Object.fromEntries(['Sitze', 'Sitzheitzung', 'Sitzlueftung'].map((n) => [n + '_RHD.png', SEATS_Q7])),
  'BelegungLenkradtasteInterior_RHD.png': [...stack([[130, 450], [300, 418.5], [420, 400.5], [652, 368]], 'paint'), ...stack([[440, -4], [534, -4], [560, 13.5], [590, 30.5], [620, 49.5], [652, 72]], 'paint',      // door; roof, its trim
    [[440, -2], [470, 4], [500, 11.5], [530, 21.5], [560, 34.5], [620, 67.5], [652, 90]]), ...stack([[400, -4], [420, -4], [440, 2], [500, 17.5], [530, 28.5], [560, 41.5], [590, 56.5], [620, 73.5], [652, 94]], 'dark',
    [[400, 4], [470, 20.5], [530, 39.5], [560, 52.5], [590, 67.5], [620, 84.5], [652, 106]]),
    ['paint', [[378, 121], [404, 125.5], [452, 131.5], [524, 140], [617, 154.5], [650, 179], [648, 181.5], [620, 173.5], [548, 155], [476, 139.5], [404, 127.5]]]],      // the bonnet, seen through the windscreen
  'lenkradtaste.png': [['paint', [[150, 330], [245, 318], [255, 312], [648, 398], [648, 482], [150, 482]]],
    ['paint', [[228, 222], [330, 140], [425, 70], [520, 20], [590, -5], [648, -5], [648, 28], [560, 45], [440, 100], [345, 165], [268, 222]]],
    ['paint', [[340, 211], [347, 204], [372, 202.5], [396, 200.5], [432, 196.5], [460, 194.5], [460, 196], [432, 199], [408, 202.5], [372, 207], [341, 212]]]],      // the bonnet, seen through the windscreen
  'adblue.png': [flap(225, 81), ['trim', [[105, -4], [220, -4], [220, 5], [105, 12]]]] });

for (const m of Object.values(MODELS)) {
  m.files = Object.keys(m.sums);
  m.fileOf = Object.fromEntries(m.files.map((n) => [n.slice(0, n.lastIndexOf('_')), n]));      // OPS -> OPS_AU492 ...
  m.bootFiles = Object.values(m.boot);
}
