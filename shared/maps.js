// Cartes originales décrites en ASCII.
// Légende : '#' ou ' ' mur | '.' sol | 'c' caisse basse | 'C' caisse haute
//           'A' / 'B' zone de pose | 'T' spawn attaquants | 'D' spawn défenseurs | 'H' coffre (Battle Royale)
import { indexBoxes } from './physics.js';
export const CELL = 4;
export const WALL_H = 9;
export const CRATE_LOW = 1.2;
export const CRATE_HIGH = 2.6;

const RAW = {
  // Battle Royale (1.59) : la ville la plus développée (192 m) : quartier résidentiel, église et cimetière, parc et étang,
  // centre-ville (mairie, place, fontaine, marché, boutiques), immeubles, école, gare, port industriel, silos, station-service
  bellevue: {
    name: 'BELLEVUE', subtitle: 'Grande ville à 9 quartiers (Battle Royale)',
    theme: { sky: '#f5b58a', fog: '#efbf9c', fogNear: 70, fogFar: 270, wall: 'sand', floor: 'sandfloor', crate: 'crate', sun: '#ffd9b0', sunInt: 2.5, hemiSky: '#ffd8b8', hemiGround: '#6b4a3a', hemiInt: 1.05, accent: '#ff8a4a', night: false },
    disp: [[16, 12], [31, 12], [8, 30], [24, 30], [40, 29], [24, 11], [10, 45], [44, 45]],
    grid: [
      '################################################',
      '#.............................................H#',
      '#.######.######...########.....................#',
      '#.#...c#.#c...#...#......#..c.c.....########...#',
      '#.#...H#.#....#...#.H....#.......H.........#...#',
      '#.#....#.#H...#..........#..c.c.....#......#...#',
      '#.###.##.###.##...###.####..........#......#...#',
      '#.................#......#..c.c.....########...#',
      '#.ccc.cc.ccc.cc.c.#......#.....................#',
      '#.######.######...#..H...#.....................#',
      '#.#...c#.#...H#...###..###........#...#...#...c#',
      '#.#..H.#.#..c.#......................H.........#',
      '#.#....#.#....#................c......##.#.....#',
      '#.###.##.###.##.........H..........#..#..#..#..#',
      '#.......c.......H.....................#.H#.....#',
      '#.ccc.cc.ccc.cc................H......#.##.....#',
      '#.................#####.######.................#',
      '#.##.###..##.###..#.H..#.....#..######.........#',
      '#.#....#..#....#..#....#.....#..#...c#......CC.#',
      '#.#....#..#H..c......................#......CC.#',
      '#.#.......#....#..#....#H....#..#..H.#.........#',
      '#.#...c#..######..#H...#...c.#..###.##.######..#',
      '#.##.###..........#####..#####.........#....#..#',
      '#.#....#..................................cH#..#',
      '#.#.HH.#..######............H...######.######..#',
      '#.#..H.#..#....#..c..c..c..c....#..c.#.........#',
      '#.#.......#.H.......H..CC...........H#......CC.#',
      '#.#....#..#c...#.......CC..H....#....#...c.c...#',
      '#.######..######..c..c..c..c....######.........#',
      '#..................H...........H...............#',
      '#.......H.......H.............c.............H..#',
      '#...............c.......H......................#',
      '#..............................######.#######..#',
      '#.#####.######.................#.....#..H..H#..#',
      '#.#H....#....#...####.#####....#..C..#.H.C..#..#',
      '#.#.....#..c.#...#.H..H...#..........#......#..#',
      '#......H...c..............#....#...............#',
      '#.#.....#....#...#......c.#....#..C..#...C..#..#',
      '#.#.....#H...#...#####.####....#.....#......#..#',
      '#.############.................######.#######..#',
      '#..............................................#',
      '#................ccc.ccc.ccc.c...............H.#',
      '#...C...C...C.....H........H....C.CC.CC.CC.CC..#',
      '#..............################................#',
      '#.....H.........................C.CC.CC.CC.CC..#',
      '#H.............................H...............#',
      '#...........c..................................#',
      '################################################'
    ],
  },
  // Battle Royale (1.58) : lotissement ensoleillé, pavillons avec jardins autour d'un grand parc central (kiosque, fontaine, terrain de foot)
  valfleuri: {
    name: 'VAL-FLEURI', subtitle: 'Quartier avec de vraies maisons, entrepôts et station-service (Battle Royale)',
    theme: { sky: '#86c1ef', fog: '#c9e3d0', fogNear: 80, fogFar: 260, wall: 'sand', floor: 'moss', crate: 'crate', sun: '#fff1d0', sunInt: 2.7, hemiSky: '#eaf6ff', hemiGround: '#557d3e', hemiInt: 1.15, accent: '#ff8f5a', night: false },
    disp: [[21, 12], [12, 21], [36, 21], [21, 34], [40, 8], [5, 40], [26, 22]],
    buildings: [["maison", 2, 2, 0], ["villa", 7, 2, 0], ["maison", 13, 2, 0], ["garage", 17, 3, 0], ["maison", 2, 9, 2], ["bungalow", 7, 9, 2], ["maison", 11, 9, 2], ["villa", 15, 9, 2], ["maison", 2, 15, 0], ["garage", 6, 16, 0], ["maison", 10, 15, 0], ["bungalow", 15, 16, 0], ["entrepot", 26, 3, 0], ["entrepot", 34, 11, 1], ["garage", 26, 12, 0], ["garage", 29, 12, 0], ["maison", 2, 25, 2], ["maison", 7, 25, 2], ["villa", 12, 25, 2], ["garage", 17, 25, 2], ["maison", 2, 31, 0], ["bungalow", 7, 32, 0], ["maison", 11, 31, 0], ["bungalow", 16, 32, 0], ["villa", 2, 37, 2], ["maison", 8, 37, 2], ["maison", 13, 37, 2], ["bungalow", 17, 38, 2], ["station", 33, 25, 0], ["maison", 25, 33, 0], ["maison", 30, 33, 1], ["villa", 35, 33, 0], ["maison", 25, 38, 2], ["bungalow", 30, 39, 2], ["garage", 33, 39, 2], ["maison", 37, 38, 2]],
    props: [["pillar", 105, 102, 0], ["pillar", 126, 102, 0], ["pillar", 105, 119, 0], ["pillar", 126, 119, 0], ["pump", 108, 106, 1], ["pump", 108, 114, 1], ["pump", 116, 106, 1], ["pump", 116, 114, 1], ["car", 112, 110, 0], ["car", 120.5, 110, 0], ["car", 58, 82, 1], ["car", 90, 60, 0], ["car", 90, 120, 0], ["car", 40, 86, 1], ["car", 140, 86, 1], ["car", 86, 30, 0], ["car", 164, 92, 1], ["car", 60, 118, 1], ["car", 150, 124, 1], ["car", 128, 64, 1], ["car", 118, 64, 1], ["container", 108, 36, 0], ["container", 114, 36, 0], ["container", 120, 36, 0], ["container", 152, 6, 1], ["container", 164, 30, 0], ["pallet", 134.5, 26, 0], ["pallet", 100, 20, 0], ["pallet", 100, 24, 0], ["tree", 26, 30, 0], ["tree", 50, 30, 0], ["tree", 30, 58, 0], ["tree", 6, 82, 0], ["tree", 78, 56, 0], ["tree", 26, 92, 0], ["tree", 46, 92, 0], ["tree", 70, 92, 0], ["tree", 36, 122, 0], ["tree", 62, 122, 0], ["tree", 96, 132, 0], ["tree", 112, 148, 0], ["tree", 170, 148, 0], ["tree", 102, 168, 0], ["tree", 136, 170, 0], ["tree", 168, 106, 0], ["tree", 170, 70, 0], ["tree", 98, 78, 0], ["tree", 98, 54, 0], ["hedge", 10, 28, 0], ["hedge", 34, 28, 0], ["hedge", 58, 28, 0], ["hedge", 14, 76, 0], ["hedge", 46, 76, 0], ["hedge", 102, 128, 0], ["hedge", 130, 128, 0], ["bench", 82, 70, 1], ["bench", 70, 82, 0], ["bench", 98, 98, 0], ["bench", 82, 106, 1], ["trashbin", 84, 66, 0], ["trashbin", 66, 84, 0], ["trashbin", 100, 100, 0]],
    canopies: [{"x0": 104, "z0": 101, "x1": 127, "z1": 120, "y": 4.6}],
    grid: [
      '############################################',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#.......................................H..#',
      '#....................H.....................#',
      '#..........................................#',
      '#...........H..............................#',
      '#..........................................#',
      '#..............................H...........#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#....H..........................H.....H....#',
      '#..........H...............................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#.......................H..................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#....................H.....................#',
      '#..........................................#',
      '#..........................................#',
      '#..H....................................H..#',
      '#..........................................#',
      '############################################',
    ],
  },
  sapins: {
    name: 'LES TILLEULS', subtitle: 'Lotissement et grand parc (Battle Royale)',
    theme: { sky: '#8ec5f0', fog: '#bfe0c8', fogNear: 70, fogFar: 240, wall: 'sand', floor: 'moss', crate: 'crate', sun: '#fff4d6', sunInt: 2.6, hemiSky: '#e8f6ff', hemiGround: '#4f7a3a', hemiInt: 1.1, accent: '#ff8f5a', night: false },
    disp: [[12, 10], [27, 10], [12, 29], [27, 29], [19, 16], [20, 31]],
    grid: [
      '########################################',
      '#......................................#',
      '#......................................#',
      '#..######.######.######.######.######..#',
      '#..#c...#.#c...#.#c...#.#c...#.#c...#..#',
      '#..#..H.#.#..H.#.#..H.#.#..H.#.#..H.#..#',
      '#..#....#.#....#.#....#.#....#.#....#..#',
      '#..###.##.###.##.###.##.###.##.###.##..#',
      '#......................................#',
      '#.Hccc.cccccc.cc.ccc.cc.ccc.cccccc.ccH.#',
      '#......................................#',
      '#..#####.c....................c.#####..#',
      '#..#c..#.c....................c.#c..#..#',
      '#..#.H.............H..............H.#..#',
      '#..#...#.c.......c....c.......c.#...#..#',
      '#..#####.c.....#........#.....c.#####..#',
      '#......................................#',
      '#.........c.....H......H...............#',
      '#..#####.c...c............c...c.#####..#',
      '#..#c..#.c.........CC......H..c.#c..#..#',
      '#..#.H......H......CC.............H.#..#',
      '#..#...#.c...c............c...c.#...#..#',
      '#..#####.c......H......H.....cc.#####..#',
      '#......................................#',
      '#..............#........#..............#',
      '#..#####.c.......c....c.......c.#####..#',
      '#..#c..#.c..........H.........c.#c..#..#',
      '#..#.H............................H.#..#',
      '#..#...#.c....C..........C....c.#...#..#',
      '#..#####.c....C..........C....c.#####..#',
      '#.Hccc.cccccc.cc.ccc.cc.ccc.cc.ccc.ccH.#',
      '#......................................#',
      '#..###.##.###.##.###.##.###.##.###.##..#',
      '#..#c...#.#c...#.#c...#.#c...#.#c...#..#',
      '#..#..H.#.#..H.#.#..H.#.#..H.#.#..H.#..#',
      '#..#....#.#....#.#....#.#....#.#....#..#',
      '#..######.######.######.######.######..#',
      '#......................................#',
      '#......................................#',
      '########################################'
    ],
  },
  // Battle Royale (1.53) : vallée agricole, 176 m de côté, ferme, hameau, chapelle, entrepôt, haies et silos, 28 coffres
  vallee: {
    name: 'VALLÉE', subtitle: 'Champs et fermes (Battle Royale)',
    theme: { sky: '#a9cbe0', fog: '#b9d2c0', fogNear: 70, fogFar: 260, wall: 'temple', floor: 'moss', crate: 'stonecrate', sun: '#fff1cf', sunInt: 2.4, hemiSky: '#e4f3d6', hemiGround: '#4d6a3a', hemiInt: 1.05, accent: '#ffd36b', night: false },
    disp: [[10, 10], [33, 10], [10, 33], [33, 25], [22, 16], [24, 40]],
    grid: [
      '############################################',
      '#..........................................#',
      '#.......................................H..#',
      '#...........#######........................#',
      '#...######..#.....#...CC......#####........#',
      '#...#c...#...Hc.......CC......#..c#..#####.#',
      '#...#.......#...c.#...........#...#....c...#',
      '#...#..Hc#..#.H...#...........#cH.#...c.H#.#',
      '#...##.###..###.###...........##.##..#...#.#',
      '#....................................#####.#',
      '#...................H.....##.............#.#',
      '#..........................................#',
      '#....##.##.....................##.###......#',
      '#....#...#.....................#....#......#',
      '#....#.........c.........H.....#.cHc.......#',
      '#....#..c#.....c...............#....#......#',
      '#....#cH.#...H.................######......#',
      '#....#####.....c............H..............#',
      '#..............c...######..................#',
      '#..............c...#.cH.#...............#..#',
      '#......................c#...............#..#',
      '#.......#......c...#....#..................#',
      '#.H............c...#..............CC.......#',
      '#..............c...#H...#..........C.......#',
      '#..........CC......##.###..................#',
      '#..............c.........cc.cc.cc.cc.cH....#',
      '#...cc.cc.cc...c...........................#',
      '#..........................................#',
      '#.........H................######.######...#',
      '#..........................#.........H.#...#',
      '#...##.###........#..H.....#...H....c..#...#',
      '#...#..c.#............c.......C..c..C..#...#',
      '#...#c................c....#...........#...#',
      '#...#..HH#.................#..C.....C......#',
      '#...#....#............c.............H.H#...#',
      '#...######...##.##....c....#...........#...#',
      '#............#..H#.........######.######...#',
      '#............#.c.#....c....................#',
      '#............#..c#....c....................#',
      '#............#####.......#...............H.#',
      '#..#.........................H.............#',
      '#................H...................#.....#',
      '#..........................................#',
      '############################################'
    ],
  },
  // Battle Royale (1.42) : petite ville, 160 m de côté, rues, maisons ouvertes, place centrale, 32 coffres
  ville: {
    name: 'BOURG', subtitle: 'Petite ville au crépuscule (Battle Royale)',
    theme: { sky: '#f3a46b', fog: '#e9a27a', fogNear: 60, fogFar: 230, wall: 'sand', floor: 'sandfloor', crate: 'crate', sun: '#ffd1a1', sunInt: 2.3, hemiSky: '#ffc8a0', hemiGround: '#6b4a3a', hemiInt: 1.05, accent: '#ff7a3d', night: false },
    grid: [
      '########################################',
      '#......................................#',
      '#.######.......#####H.......#####......#',
      '#.#............#............#..........#',
      '#.#..H.#..c....#.H.#...c....#.H.#...c..#',
      '#.#....#.......#...#........#...#......#',
      '#.###.##.....H.##.##......H.##.##.##.#.#',
      '#......##.##........##.##.........#..#.#',
      '#......#...#........#...#.........#..#.#',
      '#........H.#..........H.#...........H#.#',
      '#..C...#...#....C...#...#....C....#..#.#',
      '#......#####........#####.........####.#',
      '#......................................#',
      '#.....H.............C............H.....#',
      '#......................................#',
      '#.######....................######.....#',
      '#.#.............H......H....#..........#',
      '#.#..H.#..c.......c.........#..H.#..c..#',
      '#.#....#..............c.....#....#.....#',
      '#.###.##...........CC.......###.##.....#',
      '#.H.....##.#.C.....CC.....C.......##.H.#',
      '#.......#..#.....c................#..#.#',
      '#.........H#.........c..............H#.#',
      '#..C....#..#....H......H.....C....#..#.#',
      '#.......####......................####.#',
      '#......................................#',
      '#.....H.............C............H.....#',
      '#......................................#',
      '#.#####........#####........#####......#',
      '#.#............#............#..........#',
      '#.#...#...c....#.H.#...c....#.H.#...c..#',
      '#.#.H.#........#...#........#...#......#',
      '#.#...#........##.####.##...##.##......#',
      '#.##.##.##.#.H......#...#.H......##.##.#',
      '#.......#..#........#...#........#...#.#',
      '#.........H#..........H.#..........H.#.#',
      '#..C....#..#....C...#...#....C...#...#.#',
      '#.......####........H####........#####.#',
      '#......................................#',
      '########################################'
    ],
  },
  dune: {
    name: 'DUNE', subtitle: 'Avant-poste désertique',
    theme: { sky: '#f0c290', fog: '#efc79c', fogNear: 50, fogFar: 190, wall: 'sand', floor: 'sandfloor', crate: 'crate', sun: '#fff0d6', sunInt: 2.6, hemiSky: '#ffe4bf', hemiGround: '#9a6c43', hemiInt: 1.0, accent: '#ff9d3b', night: false },
    grid: [
      '################################',
      '#AAAAAAA#####DDDDDD####BBBBBBBB#',
      '#AAcAAAA#####DDDDDD####BBBCBBBB#',
      '#AAAAAAA.....DDDDDD.....BBBBBBB#',
      '#AAACAAA.....DDDDDD.....BBBBcBB#',
      '#AAAAAAA##.....c.....###BBBBBBB#',
      '##..######.........#####BB######',
      '##..######...####..#####..######',
      '##..#####....####...####..######',
      '##..#####.C..####..C####..######',
      '#.......#....####.......#......#',
      '#..c....#............c..#..c...#',
      '#.......####...C.....####......#',
      '#.......####.........####......#',
      '####..######...####..######..###',
      '####..######...####..######..###',
      '####...........####..........###',
      '####..c........####......c...###',
      '#######..####........####..#####',
      '#######..####........####..#####',
      '#######..####TTTTTTTT####..#####',
      '#######......TTTTTTTT......#####',
      '#######......TTTTTTTT......#####',
      '################################',
    ],
  },
  neon: {
    name: 'NÉON', subtitle: 'Quartier cyberpunk',
    theme: { sky: '#0a0720', fog: '#120a2e', fogNear: 30, fogFar: 150, wall: 'neon', floor: 'neonfloor', crate: 'neoncrate', sun: '#8f7cff', sunInt: 1.1, hemiSky: '#5b4bd1', hemiGround: '#1a0f33', hemiInt: 1.3, accent: '#00e5ff', night: true },
    grid: [
      '##################################',
      '##DDDDDD########......############',
      '##DDDDDD########......####BBBBBBB#',
      '##DDDDDD..............####BBBcBBB#',
      '##DDDDDD..............C...BBBBBBB#',
      '######..####..######......BBCBBBB#',
      '#AAAAA..####..######..#####BBBBBB#',
      '#AAcAA......c.........#####BBB####',
      '#AAAAAAC..............#####...####',
      '#AAAAAA...######..C.....##....####',
      '#AACAAA...######........##.c..####',
      '##..####..######..####..##....####',
      '##..####..........####........####',
      '##..####....c.....####..c.....####',
      '##......######..########..########',
      '##......######..########..########',
      '##..c...######....TTTTTT......####',
      '######............TTTTTT..c...####',
      '######............TTTTTT......####',
      '##################################',
    ],
  },
  glacier: {
    name: 'GLACIER', subtitle: 'Station polaire',
    theme: { sky: '#bcd9ef', fog: '#d7e9f6', fogNear: 35, fogFar: 160, wall: 'ice', floor: 'snow', crate: 'icecrate', sun: '#ffffff', sunInt: 2.3, hemiSky: '#dff1ff', hemiGround: '#7f9bb3', hemiInt: 1.1, accent: '#5ad1ff', night: false },
    grid: [
      '####################################',
      '#########AAAAAAAA########.....DDDDD#',
      '#..######AAAcAAAA####.........DDDDD#',
      '#........AAAAAAAA####..c......DDDDD#',
      '#..c.....AAAACAAA.............DDDDD#',
      '#........AAAAAAAA....##########..###',
      '####..#######..#######.......##..###',
      '####..#######..###.......C...##..###',
      '#TTT.....###.....###.........##..###',
      '#TTT.....###..c..###..####.......###',
      '#TTT..C........C......####..c....###',
      '#TTT.....###..c..###..####.......###',
      '#TTT.....###.....###.........##..###',
      '####..#######..###.......C...##..###',
      '####..#######..#######.......##..###',
      '#........BBBBBBBB....##########..###',
      '#..c.....BBBBCBBB.............DDDDD#',
      '#........BBBBBBBB####..c......DDDDD#',
      '#..######BBBcBBBB####.........DDDDD#',
      '#########BBBBBBBB########.....DDDDD#',
      '####################################',
    ],
  },
  temple: {
    name: 'TEMPLE', subtitle: 'Ruines de la jungle',
    theme: { sky: '#9fc7a8', fog: '#a9c9a3', fogNear: 30, fogFar: 150, wall: 'temple', floor: 'moss', crate: 'stonecrate', sun: '#fff5d0', sunInt: 2.2, hemiSky: '#d8f2c9', hemiGround: '#3c5a34', hemiInt: 1.0, accent: '#7dff8a', night: false },
    grid: [
      '##################################',
      '#############DDDDDDDD#############',
      '#######......DDDDDDDD......#######',
      '#######..c...DDDDDDDD...c..#######',
      '#AAAAAA......................BBBBB#',
      '#AAAAAA###..####....####..###BBBBB#',
      '#AAcAAA###..####....####..###BcBBB#',
      '#AAAAAA.......##....##.......BBBBB#',
      '#AAACAA.......##....##.......BBCBB#',
      '#AAAAAA###....##.C..##....###BBBBB#',
      '###..#####..............#####..####',
      '###..#####...C......C...#####..####',
      '###..######....####....######..####',
      '#.........#....####....#.........##',
      '#..c......#....####....#......c..##',
      '#....C.........####.........C....##',
      '#.........###........###.........##',
      '######..#####...TT...#####..#######',
      '######..#####TTTTTTTT#####..#######',
      '######.......TTTTTTTT.......#######',
      '######.......TTTTTTTT.......#######',
      '##################################',
    ],
  },
  // ---------- petites cartes (Duel 1v1) ----------
  fosse: {
    name: 'FOSSE', subtitle: 'Arène de duel — ruines', small: true,
    theme: { sky: '#9fc7a8', fog: '#a9c9a3', fogNear: 30, fogFar: 120, wall: 'temple', floor: 'moss', crate: 'stonecrate', sun: '#fff5d0', sunInt: 2.2, hemiSky: '#d8f2c9', hemiGround: '#3c5a34', hemiInt: 1.0, accent: '#7dff8a', night: false },
    grid: [
      '##################',
      '#TT...#....#...DD#',
      '#TT.c.#.c..#.c.DD#',
      '#TT.......C....DD#',
      '#.....##..##.....#',
      '#.C...#....#...C.#',
      '#.....#.cc.#.....#',
      '#.C...#....#...C.#',
      '#.....##..##.....#',
      '#TT....C.......DD#',
      '#TT.c.#..c.#.c.DD#',
      '#TT...#....#...DD#',
      '##################',
    ],
  },
  cube: {
    name: 'CUBE', subtitle: 'Arène de duel — néon', small: true,
    theme: { sky: '#0a0720', fog: '#120a2e', fogNear: 25, fogFar: 110, wall: 'neon', floor: 'neonfloor', crate: 'neoncrate', sun: '#8f7cff', sunInt: 1.1, hemiSky: '#5b4bd1', hemiGround: '#1a0f33', hemiInt: 1.3, accent: '#ff3fa4', night: true },
    grid: [
      '################',
      '#TTT...##...c..#',
      '#TTT.c.##.C....#',
      '#TTT...........#',
      '#...####..####.#',
      '#.c.#......#...#',
      '#...#..CC..#.c.#',
      '#.c.#..CC..#...#',
      '#...#......#.c.#',
      '#.####..####...#',
      '#...........DDD#',
      '#....C.##.c.DDD#',
      '#..c...##...DDD#',
      '################',
    ],
  },
  igloo: {
    name: 'IGLOO', subtitle: 'Arène de duel — banquise', small: true,
    theme: { sky: '#bcd9ef', fog: '#d7e9f6', fogNear: 30, fogFar: 120, wall: 'ice', floor: 'snow', crate: 'icecrate', sun: '#ffffff', sunInt: 2.3, hemiSky: '#dff1ff', hemiGround: '#7f9bb3', hemiInt: 1.1, accent: '#5ad1ff', night: false },
    grid: [
      '####################',
      '#TT....c....c....DD#',
      '#TT.####....####.DD#',
      '#TT.#..C....C..#.DD#',
      '#...#..........#...#',
      '#.c....##..##....c.#',
      '#...#..........#...#',
      '#TT.#..C....C..#.DD#',
      '#TT.####....####.DD#',
      '#TT....c....c....DD#',
      '####################',
    ],
  },
};

export const MAP_ORDER = ['dune', 'neon', 'glacier', 'temple', 'fosse', 'cube', 'igloo'];
export const LARGE_MAPS = ['dune', 'neon', 'glacier', 'temple'];
export const SMALL_MAPS = ['fosse', 'cube', 'igloo'];
export const BR_MAPS = ['ville', 'vallee', 'sapins', 'bellevue', 'valfleuri'];
export const mapsForMode = mode => mode === 'br' || mode === 'br2' || mode === 'br4' ? BR_MAPS : mode === 'duel' ? SMALL_MAPS : mode === 'assault' ? LARGE_MAPS : MAP_ORDER;
export const MAP_INFO = Object.fromEntries([...MAP_ORDER, ...BR_MAPS].map(id => [id, { id, name: RAW[id].name, subtitle: RAW[id].subtitle, theme: RAW[id].theme, small: !!RAW[id].small }]));

const FLOORISH = new Set(['.', 'A', 'B', 'T', 'D', 'H']);
const cache = {};


// ---------- 1.62 : vrais bâtiments (murs fins, portes, fenêtres, toits, meubles) ----------
// Les modèles sont décrits en cases (4 m), porte d'entrée au sud (z = h). Les murs suivent les bords des cases :
// les bots savent ainsi par où passer (une porte = un passage entre deux cases).
// Meubles : [type, x, z, rot] en mètres dans le bâtiment (rot en quarts de tour).
export const PROP_SIZE = { // largeur (x), profondeur (z), hauteur ; nocol = décor sans collision
  sofa: [2.2, 0.95, 0.85], armchair: [1, 0.95, 0.85], table: [1.6, 0.95, 0.76], chair: [0.5, 0.5, 0.9, 1], bed: [1.6, 2.1, 0.6], wardrobe: [1.3, 0.6, 2.05],
  counter: [2.6, 0.65, 0.92], fridge: [0.8, 0.72, 1.85], tv: [1.7, 0.45, 0.55], shelf: [1.6, 0.4, 1.95], bathtub: [1.75, 0.8, 0.6], desk: [1.4, 0.7, 0.76], lamp: [0.4, 0.4, 1.6, 1], plant: [0.5, 0.5, 1.1, 1], rug: [2.4, 1.6, 0.02, 1],
  rack: [4, 1.2, 3.3], pallet: [1.3, 1.3, 1.25], forklift: [1.3, 2.4, 2.1], container: [2.5, 6, 2.6], pump: [0.9, 0.55, 1.7], pillar: [0.5, 0.5, 4.6], cashier: [2.2, 0.75, 1.05], storeshelf: [3, 0.85, 1.7], drinks: [2.4, 0.75, 2], car: [2, 4.3, 1.45], tree: [0.6, 0.6, 6], hedge: [3.6, 0.8, 1.2], bench: [1.8, 0.6, 0.85], trashbin: [0.7, 0.7, 1.1],
};
export const BUILDINGS = {
  maison: { w: 3, h: 3, wallH: 3.4, roof: 'gable', floor: 'wood',
    doors: [['S', 1]], windows: [['N', 0], ['N', 2], ['E', 0], ['E', 2], ['W', 0], ['W', 2], ['S', 0], ['S', 2]],
    inner: [[0, 1, 3, 1, [1, 2]], [2, 0, 2, 1, []]], chests: [[0, 2], [2, 0]],
    furn: [['bed', 1.3, 1.6, 0], ['wardrobe', 6.9, 0.55, 0], ['shelf', 0.45, 3.0, 1], ['bed', 10.0, 1.6, 0], ['lamp', 11.4, 0.6, 0],
      ['sofa', 1.0, 7.6, 1], ['tv', 4.6, 4.6, 0], ['rug', 3.2, 7.6, 0], ['armchair', 3.2, 10.9, 2], ['plant', 0.6, 11.4, 0],
      ['counter', 10.5, 7.6, 3], ['fridge', 11.4, 5.0, 3], ['table', 8.6, 9.7, 1], ['chair', 7.7, 9.3, 0], ['chair', 9.5, 10.2, 0]] },
  villa: { w: 4, h: 3, wallH: 3.6, roof: 'gable', floor: 'wood',
    doors: [['S', 1], ['N', 3]], windows: [['N', 0], ['N', 1], ['E', 0], ['E', 1], ['E', 2], ['W', 0], ['W', 1], ['W', 2], ['S', 0], ['S', 2], ['S', 3]],
    inner: [[0, 1, 4, 1, [1, 3]], [2, 0, 2, 1, []], [3, 1, 3, 3, [1]]], chests: [[0, 0], [3, 2], [2, 2]],
    furn: [['bed', 1.3, 1.6, 0], ['wardrobe', 6.9, 0.55, 0], ['bathtub', 10.0, 0.6, 0], ['shelf', 15.5, 2.0, 3], ['desk', 13.0, 0.5, 0],
      ['sofa', 1.0, 7.0, 1], ['sofa', 3.4, 11.4, 2], ['tv', 4.8, 4.6, 0], ['rug', 3.4, 7.6, 0], ['plant', 0.6, 11.4, 0], ['lamp', 11.4, 4.6, 0],
      ['counter', 15.4, 7.0, 3], ['fridge', 15.5, 4.8, 3], ['table', 9.0, 9.6, 1], ['chair', 8.1, 9.2, 0], ['chair', 9.9, 10.1, 0], ['shelf', 12.4, 11.6, 2]] },
  bungalow: { w: 2, h: 2, wallH: 3.2, roof: 'gable', floor: 'wood',
    doors: [['S', 0]], windows: [['N', 0], ['N', 1], ['E', 0], ['W', 1], ['S', 1]], inner: [[1, 0, 1, 1, []]], chests: [[1, 1]],
    furn: [['bed', 1.0, 1.4, 0], ['wardrobe', 3.1, 0.5, 0], ['sofa', 7.4, 2.4, 3], ['tv', 5.2, 0.4, 0], ['counter', 0.45, 6.0, 1], ['table', 6.0, 6.6, 0]] },
  entrepot: { w: 7, h: 5, wallH: 7, roof: 'flat', floor: 'concrete', color: '#9aa3ad', roofColor: '#6c747e',
    doors: [['S', 1], ['S', 5], ['W', 2], ['E', 2], ['N', 3]], windows: [], inner: [], chests: [[0, 0], [3, 2], [6, 4], [6, 0]],
    furn: [['rack', 6, 2.2, 0], ['rack', 14, 2.2, 0], ['rack', 22, 2.2, 0], ['rack', 6, 10, 0], ['rack', 22, 10, 0], ['rack', 6, 17.8, 0], ['rack', 14, 17.8, 0], ['rack', 22, 17.8, 0],
      ['pallet', 2.2, 12.5, 0], ['pallet', 25.8, 5.5, 0], ['pallet', 25.8, 14.5, 0], ['forklift', 9.8, 14.2, 1], ['container', 17.6, 10.2, 1]] },
  station: { w: 3, h: 2, wallH: 3.6, roof: 'flat', floor: 'tiles', color: '#f2f2ee', roofColor: '#d93a2b',
    doors: [['S', 1]], windows: [['S', 0], ['S', 2], ['E', 0], ['W', 0]], inner: [], chests: [[0, 0], [2, 1]],
    furn: [['cashier', 9.6, 5.6, 0], ['storeshelf', 4.0, 2.4, 0], ['storeshelf', 4.0, 5.2, 0], ['drinks', 6.8, 0.45, 0], ['drinks', 10.6, 0.45, 0], ['plant', 0.6, 7.3, 0]] },
  garage: { w: 2, h: 2, wallH: 3.2, roof: 'flat', floor: 'concrete', color: '#c9c3b8', roofColor: '#555b63',
    doors: [['S', 0], ['S', 1]], windows: [['E', 0]], inner: [], chests: [[0, 0]],
    furn: [['car', 4.4, 4.4, 0], ['shelf', 0.45, 2.0, 1], ['shelf', 7.55, 2.0, 3]] },
};
const HOUSE_COLORS = ['#efe4cf', '#f3d9c2', '#dfe8ef', '#f1ecdc', '#e8d6d0', '#dbe6d3', '#f6efe2'];
const ROOF_COLORS = ['#a63d2f', '#7a4031', '#4c5563', '#8a3a3a', '#5e4b3c', '#b5523b'];
const WT = 0.4, DOOR_W = 1.6, DOOR_H = 2.3;
// pose un modèle : x, z en cases, rot en quarts de tour (0 = porte au sud)
export function placeBuilding(def, bx, bz, rot, seed) {
  const T = BUILDINGS[def.k || def];
  rot = ((rot % 4) + 4) % 4;
  const W = T.w, Hc = T.h, sw = rot % 2 ? Hc : W, sh = rot % 2 ? W : Hc;
  // case locale -> case monde (coin), et point local (mètres) -> monde
  const tp = (x, z, cw, ch) => rot === 0 ? [x, z] : rot === 1 ? [ch - z, x] : rot === 2 ? [cw - x, ch - z] : [z, cw - x];
  const P = (x, z) => { const [a, b] = tp(x, z, W * CELL, Hc * CELL); return [bx * CELL + a, bz * CELL + b]; };
  const C = (x, z) => { const [a, b] = tp(x, z, W, Hc); return [bx + a, bz + b]; };
  const color = T.color || HOUSE_COLORS[seed % HOUSE_COLORS.length], roofColor = T.roofColor || ROOF_COLORS[(seed * 3 + 1) % ROOF_COLORS.length];
  const out = { walls: [], wins: [], doors: [], edges: [], props: [], chests: [], roof: null, floor: null, wallH: T.wallH, color, roofColor };
  // segments : périmètre + cloisons. Un segment = suite de morceaux d'une case ; chaque morceau est plein, porte ou fenêtre.
  const segs = [];
  const side = (s, idx) => s === 'S' ? [idx, Hc, idx + 1, Hc] : s === 'N' ? [idx, 0, idx + 1, 0] : s === 'W' ? [0, idx, 0, idx + 1] : [W, idx, W, idx + 1];
  const kindAt = new Map();
  for (const [s, i] of T.doors) kindAt.set(side(s, i).join(), 'door');
  for (const [s, i] of T.windows) if (!kindAt.has(side(s, i).join())) kindAt.set(side(s, i).join(), 'win');
  for (let i = 0; i < W; i++) { segs.push(side('N', i)); segs.push(side('S', i)); }
  for (let i = 0; i < Hc; i++) { segs.push(side('W', i)); segs.push(side('E', i)); }
  for (const [x1, z1, x2, z2, doors] of T.inner) {
    const n = Math.max(Math.abs(x2 - x1), Math.abs(z2 - z1));
    for (let k = 0; k < n; k++) { const s = x1 === x2 ? [x1, z1 + k, x1, z1 + k + 1] : [x1 + k, z1, x1 + k + 1, z1]; segs.push(s); if (doors.includes(x1 === x2 ? z1 + k : x1 + k)) kindAt.set(s.join(), 'door'); }
  }
  for (const s of segs) {
    const kind = kindAt.get(s.join()) || 'wall';
    const [ax, az] = P(s[0] * CELL, s[1] * CELL), [cx, cz] = P(s[2] * CELL, s[3] * CELL);
    const vert = Math.abs(ax - cx) < 0.01, lo = vert ? Math.min(az, cz) : Math.min(ax, cx), hi = lo + CELL, fix = vert ? ax : az, mid = (lo + hi) / 2;
    const box = (a, b, y0, y1) => ({ min: vert ? [fix - WT / 2, y0, a] : [a, y0, fix - WT / 2], max: vert ? [fix + WT / 2, y1, b] : [b, y1, fix + WT / 2], kind: 'hwall', vis: 'hwall' });
    const ext = WT / 2; // les murs se rejoignent aux coins
    if (kind === 'door') {
      out.walls.push(box(lo - ext, mid - DOOR_W / 2, 0, T.wallH), box(mid + DOOR_W / 2, hi + ext, 0, T.wallH), box(mid - DOOR_W / 2, mid + DOOR_W / 2, DOOR_H, T.wallH));
      out.doors.push({ x: vert ? fix : mid, z: vert ? mid : fix, vert });
    } else {
      out.walls.push(box(lo - ext, hi + ext, 0, T.wallH));
      if (kind === 'win') out.wins.push({ x: vert ? fix : mid, z: vert ? mid : fix, vert, y: 1.0, h: 1.3, w: 1.6 });
    }
    // passage pour les bots : bloqué sauf porte
    if (kind !== 'door') {
      const [c1, c2] = [C(s[0], s[1]), C(s[2], s[3])];
      const ci = Math.min(c1[0], c2[0]), cj = Math.min(c1[1], c2[1]);
      out.edges.push(vert ? [ci - 1, cj, ci, cj] : [ci, cj - 1, ci, cj]);
    }
  }
  const [x0, z0] = [bx * CELL, bz * CELL], [x1, z1] = [(bx + sw) * CELL, (bz + sh) * CELL];
  out.floor = { x0, z0, x1, z1, kind: T.floor };
  // toit : plat, ou à deux pans en marches (on peut y monter et marcher dessus)
  const ridgeX = sw >= sh; // faîtage le long du côté le plus long
  const span = ridgeX ? z1 - z0 : x1 - x0, rise = T.roof === 'gable' ? Math.min(2.6, span * 0.22) : 0, steps = T.roof === 'gable' ? 8 : 0;
  out.roof = { x0, z0, x1, z1, y: T.wallH, kind: T.roof, ridgeX, rise };
  out.walls.push({ min: [x0 - 0.2, T.wallH, z0 - 0.2], max: [x1 + 0.2, T.wallH + 0.25, z1 + 0.2], kind: 'roof', vis: false });
  for (let k = 1; k < steps; k++) {
    const inset = span / 2 * k / steps, y = T.wallH + 0.25 + rise * (k - 1) / steps;
    out.walls.push(ridgeX ? { min: [x0, y, z0 + inset], max: [x1, y + rise / steps, z1 - inset], kind: 'roof', vis: false } : { min: [x0 + inset, y, z0], max: [x1 - inset, y + rise / steps, z1], kind: 'roof', vis: false });
  }
  for (const [ci, cj] of T.chests) { const [a, b] = C(ci + 0.5, cj + 0.5); out.chests.push([a * CELL, b * CELL]); }
  for (const [type, fx, fz, frot] of T.furn) { const [px, pz] = P(fx, fz); out.props.push(makeProp(type, px, pz, (frot + rot) % 4)); }
  return out;
}
export function makeProp(type, x, z, rot = 0, y = 0) {
  const [w, d, h, nocol] = PROP_SIZE[type]; const sx = rot % 2 ? d : w, sz = rot % 2 ? w : d;
  return { type, x, z, y, rot, w, d, h, box: nocol ? null : { min: [x - sx / 2, y, z - sz / 2], max: [x + sx / 2, y + h, z + sz / 2], kind: 'prop', vis: false } };
}

export function parseMap(id) {
  if (cache[id]) return cache[id];
  const raw = RAW[id] || RAW.dune;
  const h = raw.grid.length;
  const w = Math.max(...raw.grid.map(r => r.length));
  const grid = raw.grid.map(r => r.padEnd(w, '#'));
  // bordures forcées en mur
  for (let j = 0; j < h; j++) {
    const row = grid[j].split('');
    for (let i = 0; i < w; i++) if (i === 0 || j === 0 || i === w - 1 || j === h - 1) row[i] = '#';
    grid[j] = row.join('');
  }
  const ch = (i, j) => (i < 0 || j < 0 || i >= w || j >= h) ? '#' : grid[j][i];
  const isWall = c => !(FLOORISH.has(c) || c === 'c' || c === 'C');

  // Fusion gloutonne des murs en rectangles
  const boxes = [];
  const used = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (used[j * w + i] || !isWall(ch(i, j))) continue;
      let i2 = i;
      while (i2 + 1 < w && !used[j * w + i2 + 1] && isWall(ch(i2 + 1, j))) i2++;
      let j2 = j;
      outer: while (j2 + 1 < h) {
        for (let k = i; k <= i2; k++) if (used[(j2 + 1) * w + k] || !isWall(ch(k, j2 + 1))) break outer;
        j2++;
      }
      for (let jj = j; jj <= j2; jj++) for (let k = i; k <= i2; k++) used[jj * w + k] = 1;
      boxes.push({ min: [i * CELL, 0, j * CELL], max: [(i2 + 1) * CELL, WALL_H, (j2 + 1) * CELL], kind: 'wall' });
    }
  }
  const crates = [];
  const spawns = { atk: [], def: [] };
  const sites = { A: [], B: [] };
  const floor = [];
  const chests = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const c = ch(i, j);
    const cx = (i + 0.5) * CELL, cz = (j + 0.5) * CELL;
    if (c === 'c' || c === 'C') {
      const ins = 0.35, ht = c === 'c' ? CRATE_LOW : CRATE_HIGH;
      const box = { min: [i * CELL + ins, 0, j * CELL + ins], max: [(i + 1) * CELL - ins, ht, (j + 1) * CELL - ins], kind: c === 'c' ? 'crate' : 'crateHigh' };
      boxes.push(box); crates.push(box);
    }
    if (FLOORISH.has(c)) floor.push([i, j]);
    if (c === 'T') spawns.atk.push([cx, cz]);
    if (c === 'D') spawns.def.push([cx, cz]);
    if (c === 'A') sites.A.push([i, j]);
    if (c === 'B') sites.B.push([i, j]);
    if (c === 'H') chests.push([cx, cz]);
  }
  // 1.62 : bâtiments, décor et auvents
  const structures = raw.buildings ? { buildings: [], props: [], canopies: raw.canopies || [] } : null;
  const blocked = new Set();
  if (structures) {
    raw.buildings.forEach(([k, bx, bz, rot], n) => {
      const b = placeBuilding(k, bx, bz, rot, n * 7 + 3); b.k = k; structures.buildings.push(b);
      for (const w of b.walls) boxes.push(w);
      for (const pr of b.props) { structures.props.push(pr); if (pr.box) boxes.push(pr.box); }
      for (const c of b.chests) chests.push(c);
      for (const [a, b2, c, d2] of b.edges) { blocked.add(`${a},${b2},${c},${d2}`); blocked.add(`${c},${d2},${a},${b2}`); }
    });
    for (const [t, x, z, r] of raw.props || []) { const pr = makeProp(t, x, z, r); structures.props.push(pr); if (pr.box) boxes.push(pr.box); }
    for (const c of structures.canopies) boxes.push({ min: [c.x0, c.y, c.z0], max: [c.x1, c.y + 0.35, c.z1], kind: 'roof', vis: false });
    // un coffre ne doit jamais être sous un meuble : on le décale dans sa pièce
    const hit = (x, z) => structures.props.some(pr => pr.box && x > pr.box.min[0] - 0.75 && x < pr.box.max[0] + 0.75 && z > pr.box.min[2] - 0.55 && z < pr.box.max[2] + 0.55);
    const OFF = [[0, 0], [0, 0.9], [0, -0.9], [0.9, 0], [-0.9, 0], [0.9, 0.9], [-0.9, 0.9], [0.9, -0.9], [-0.9, -0.9], [0, 1.4], [0, -1.4], [1.4, 0], [-1.4, 0]];
    for (const c of chests) { const o = OFF.find(([dx, dz]) => !hit(c[0] + dx, c[1] + dz)); if (o) { c[0] += o[0]; c[1] += o[1]; } }
  }
  const center = cells => {
    if (!cells.length) return null;
    let x = 0, z = 0;
    for (const [i, j] of cells) { x += (i + 0.5) * CELL; z += (j + 0.5) * CELL; }
    return [x / cells.length, z / cells.length];
  };
  const map = {
    id, name: raw.name, subtitle: raw.subtitle, theme: raw.theme, small: !!raw.small, w, h, grid, boxes: indexBoxes(boxes), crates, spawns, floor, chests, disp: raw.disp || null,
    sites: { A: { cells: sites.A, center: center(sites.A) }, B: { cells: sites.B, center: center(sites.B) } },
    size: [w * CELL, h * CELL],
    cellAt(x, z) { return ch(Math.floor(x / CELL), Math.floor(z / CELL)); },
    walkable(i, j) { return FLOORISH.has(ch(i, j)); },
    structures,
    // passage entre deux cases voisines (mur fin sans porte = bloqué)
    passable(i, j, ni, nj) { return !blocked.has(`${i},${j},${ni},${nj}`); },
  };
  cache[id] = map;
  return map;
}

// A* sur la grille (pour les bots)
export function findPath(map, from, to) {
  const { w, h } = map;
  const si = Math.floor(from[0] / CELL), sj = Math.floor(from[1] / CELL);
  const ti = Math.floor(to[0] / CELL), tj = Math.floor(to[1] / CELL);
  if (!map.walkable(ti, tj)) return null;
  const key = (i, j) => j * w + i;
  const g = new Map(), came = new Map();
  const open = [[si, sj, 0]];
  g.set(key(si, sj), 0);
  const hfn = (i, j) => Math.hypot(i - ti, j - tj);
  const closed = new Set();
  let guard = 0;
  while (open.length && guard++ < 5000) {
    let bi = 0;
    for (let k = 1; k < open.length; k++) if (open[k][2] < open[bi][2]) bi = k;
    const [ci, cj] = open.splice(bi, 1)[0];
    const ck = key(ci, cj);
    if (closed.has(ck)) continue;
    closed.add(ck);
    if (ci === ti && cj === tj) {
      const path = [];
      let k = ck;
      while (k !== undefined) { const i = k % w, j = (k - i) / w; path.unshift([(i + 0.5) * CELL, (j + 0.5) * CELL]); k = came.get(k); }
      return path;
    }
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue;
      const ni = ci + di, nj = cj + dj;
      if (!map.walkable(ni, nj)) continue;
      if (di && dj && (!map.walkable(ci + di, cj) || !map.walkable(ci, cj + dj))) continue;
      if (map.passable && (di && dj ? !(map.passable(ci, cj, ci + di, cj) && map.passable(ci + di, cj, ni, nj) && map.passable(ci, cj, ci, cj + dj) && map.passable(ci, cj + dj, ni, nj)) : !map.passable(ci, cj, ni, nj))) continue;
      const nk = key(ni, nj);
      const ng = g.get(ck) + (di && dj ? 1.414 : 1);
      if (ng < (g.has(nk) ? g.get(nk) : Infinity)) {
        g.set(nk, ng); came.set(nk, ck);
        open.push([ni, nj, ng + hfn(ni, nj)]);
      }
    }
  }
  return null;
}
