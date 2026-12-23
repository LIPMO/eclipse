// 1.92 : plans intérieurs des bâtiments. Partagé par le serveur (collisions, bots) et les joueurs (rendu).
// Un modèle est décrit en cases (4 m), porte d'entrée au sud (z = h). Meubles : [type, x, z, regard, hauteur] en mètres dans le bâtiment.
// « regard » = côté vers lequel le meuble est tourné (S, W, N, E) : un canapé regarde la télé, un frigo regarde la cuisine.
// Couloirs à laisser libres pour les bots : d'un centre de case à l'autre (± 0,45 m) et 1,4 m de chaque côté d'une porte (± 0,95 m).
// Fenêtre : milieu de la case, 1,6 m de large, appui à 1 m : jamais de meuble haut devant (vérifié par tests/interieurs.mjs).
export const [S, W, N, E] = [0, 1, 2, 3];
const flip = (w, list) => list.map(([t, x, z, r, y]) => [t, w - x, z, r === W ? E : r === E ? W : r, y]);
const flipR = (w, rooms) => rooms.map(([a, b, c, d, ...k]) => [w - c, b, w - a, d, ...k]);
// chambre d'une case (4 × 4 m), porte au sud : lit dans l'angle, table de nuit, armoire en face
const BED = [['bed', 1.285, 0.9, E], ['nightstand', 0.49, 1.81, E], ['wardrobe', 3.44, 0.93, W], ['rug', 1.95, 2.65, S], ['ceil', 2, 2, S, 2.75]];
const DESK = [['desk', 3.39, 2.5, W], ['chair', 2.8, 2.5, E], ['picture', 3.74, 2.5, W, 1.4]];
const at = (dx, dz, list) => list.map(([t, x, z, r, y]) => [t, x + dx, z + dz, r, y]);
// salle de bain d'une case, porte au sud : baignoire au fond, WC, lavabo avec miroir, lave-linge
const BATH = [['bathtub', 1.14, 0.66, S], ['toilet', 3.2, 0.62, S], ['washbasin', 3.49, 2.3, W], ['washer', 0.57, 2.2, E], ['mat', 1.5, 1.45, S], ['ceil', 2, 2, S, 2.75]];
// coin salon : télé contre la cloison nord, canapé en face, table basse entre les deux
const LOUNGE = [['tv', 4, 4.49, S], ['sofa', 4, 8.9, N], ['coffeetable', 4, 7.35, S], ['rug', 4, 7.4, S], ['armchair', 2.95, 7.2, E], ['lamp', 5.35, 9.05, S], ['ceil', 4, 7.9, S, 2.75]];
const TABLE4 = [['table', 8, 8, S], ['chair', 7.6, 7.25, S], ['chair', 8.4, 7.25, S], ['chair', 7.6, 8.75, N], ['chair', 8.4, 8.75, N], ['ceil', 8, 8, S, 2.6]];
export const BUILDINGS = {
  maison: { w: 3, h: 3, wallH: 3.4, roof: 'gable', floor: 'wood',
    doors: [['S', 1]], windows: [['N', 0], ['N', 1], ['N', 2], ['E', 0], ['E', 2], ['W', 0], ['W', 2], ['S', 0], ['S', 2]],
    inner: [[0, 1, 3, 1, [0, 1, 2]], [1, 0, 1, 1, []], [2, 0, 2, 1, []]],
    rooms: [[0, 0, 4, 4, 'wood', 'blue'], [4, 0, 8, 4, 'bath', 'bath'], [8, 0, 12, 4, 'wood', 'rose'], [0, 4, 9.4, 12, 'wood', 'main'], [9.4, 4, 12, 12, 'kit', 'main']],
    loot: [[0.65, 11.1, E], [11.35, 3.2, W]],
    furn: [...BED, ...DESK, ['dresser', 0.51, 3.2, E], ...at(4, 0, BATH), ...flip(12, BED), ['shelf', 8.46, 2.6, E],
      ...LOUNGE, ['shelf', 0.46, 7.2, E], ['plant', 0.6, 4.65, S], ['bench', 3.9, 11.44, N], ['picture', 3.9, 11.74, N, 1.45], ['coatrack', 7.35, 11.55, N], ['mat', 6, 11.25, S],
      ...TABLE4, ['fridge', 11.38, 4.7, W], ['kupper', 11.43, 5.72, W], ['stove', 11.43, 6.69, W], ['kupper', 11.43, 7.66, W], ['kbase', 11.43, 8.88, W], ['ksink', 11.43, 10.14, W], ['trashbin', 11.38, 11.35, W], ['dresser', 9.9, 11.48, N], ['ceil', 10.4, 8, S, 2.75]] },
  villa: { w: 4, h: 3, wallH: 3.6, roof: 'gable', floor: 'wood',
    doors: [['S', 1], ['N', 3]], windows: [['N', 0], ['N', 1], ['N', 2], ['E', 0], ['E', 1], ['E', 2], ['W', 0], ['W', 1], ['W', 2], ['S', 0], ['S', 2], ['S', 3]],
    inner: [[0, 1, 4, 1, [0, 1, 2, 3]], [1, 0, 1, 1, []], [2, 0, 2, 1, []], [3, 0, 3, 1, []], [3, 1, 3, 3, [1]]],
    rooms: [[0, 0, 4, 4, 'wood', 'blue'], [4, 0, 8, 4, 'bath', 'bath'], [8, 0, 12, 4, 'wood', 'rose'], [12, 0, 16, 4, 'kit', 'white'], [0, 4, 12, 12, 'wood', 'main'], [12, 4, 16, 12, 'kit', 'white']],
    loot: [[0.65, 3.2, E], [12.65, 11.1, E], [9.4, 11.35, N], [15.35, 2, W]],
    furn: [...BED, ...DESK, ...at(4, 0, BATH), ...flip(12, BED), ['desk', 8.61, 2.5, E], ['chair', 9.2, 2.5, W], ['dresser', 11.49, 3.2, W],
      ['washer', 12.57, 0.62, E], ['washer', 12.57, 1.27, E], ['shelf', 12.46, 2.6, E], ['coatrack', 15.4, 0.6, S], ['mat', 14, 0.8, S], ['ceil', 14, 2, S, 2.95], // buanderie et entrée de service
      ...LOUNGE, ['fireplace', 0.51, 8, E], ['plant', 0.6, 4.65, S], ['plant', 0.6, 11.4, S], ['bench', 3.9, 11.44, N], ['picture', 3.9, 11.74, N, 1.45], ['coatrack', 7.35, 11.55, N], ['mat', 6, 11.25, S],
      ...TABLE4, ['picture', 8, 4.26, S, 1.45], ['dresser', 11.49, 8.2, W], ['picture', 11.74, 8.2, W, 1.45], ['shelf', 11.54, 10.3, W],
      ['fridge', 15.38, 4.7, W], ['ksink', 15.43, 5.99, W], ['kupper', 15.43, 7.42, W], ['stove', 15.43, 8.38, W], ['kbase', 15.43, 9.35, W], ['kbase', 15.43, 10.57, W], ['plant', 15.35, 11.5, S],
      ['table', 12.74, 8.9, E], ['chair', 12.74, 7.85, S], ['chair', 12.74, 9.95, N], ['chair', 13.4, 8.9, W], ['ceil', 14, 8, S, 2.95]] },
  bungalow: { w: 2, h: 2, wallH: 3.2, roof: 'gable', floor: 'wood',
    doors: [['S', 0]], windows: [['N', 0], ['N', 1], ['E', 0], ['W', 0], ['W', 1], ['S', 1]], inner: [[0, 1, 2, 1, [0, 1]], [1, 0, 1, 1, []]],
    rooms: [[0, 0, 4, 4, 'wood', 'blue'], [4, 0, 8, 4, 'bath', 'bath'], [0, 4, 5.6, 8, 'wood', 'main'], [5.6, 4, 8, 8, 'kit', 'main']],
    loot: [[6.35, 7.36, N]],
    furn: [...BED, ...DESK, ['dresser', 0.51, 3.2, E], ['toilet', 4.8, 0.62, S], ['bathtub', 6.86, 0.66, S], ['washbasin', 4.51, 2.3, E], ['washer', 7.43, 3.3, W], ['mat', 6.4, 1.45, S], ['ceil', 6, 2, S, 2.6],
      ['tv', 4, 4.49, S], ['sofa', 4.15, 7.26, N], ['ceil', 4, 6, S, 2.6], ['cafetable', 0.66, 6, S], ['chair', 0.66, 5.3, S], ['chair', 0.66, 6.7, N], ['plant', 0.6, 4.65, S], ['mat', 2, 7.3, S],
      ['fridge', 7.38, 4.7, W], ['ksink', 7.43, 5.77, W], ['stove', 7.43, 6.78, W]] },
  immeuble: (() => { // deux appartements en miroir : chambre avec bureau, salle de bain, séjour avec cuisine
    const flat = [['bed', 1.285, 0.9, E], ['nightstand', 0.49, 1.81, E], ['wardrobe', 3.44, 5.1, W], ['rug', 2, 3.6, W], ['ceil', 2, 3, S, 2.75], ['desk', 6, 0.61, S], ['chair', 6, 1.2, N], ['shelf', 7.54, 2, W], ['dresser', 5.4, 3.49, N], ['picture', 5.4, 3.74, N, 1.45], ['ceil', 6, 2, S, 2.75],
      ...at(4, 4, BATH), ['tv', 4, 8.49, S], ['sofa', 4, 12.9, N], ['coffeetable', 4, 11.35, S], ['rug', 4, 11.4, S], ['ceil', 4, 11.9, S, 2.75], ['shelf', 0.46, 12, E], ['plant', 0.6, 8.65, S], ['mat', 2, 15.25, S],
      ['fridge', 7.38, 8.7, W], ['kupper', 7.43, 9.72, W], ['stove', 7.43, 10.69, W], ['kupper', 7.43, 11.66, W], ['ksink', 7.43, 12.92, W], ['ceil', 6.4, 11.9, S, 2.75],
      ['table', 5.6, 15.24, S], ['chair', 4.55, 15.24, E], ['chair', 6.65, 15.24, W], ['chair', 5.2, 14.5, S], ['chair', 6, 14.5, S], ['coatrack', 3.3, 15.5, N]];
    const rooms = [[0, 0, 4, 8, 'wood', 'blue'], [4, 0, 8, 4, 'wood', 'blue'], [4, 4, 8, 8, 'bath', 'bath'], [0, 8, 5.6, 16, 'wood', 'main'], [5.6, 8, 8, 16, 'kit', 'main']];
    return { w: 4, h: 4, wallH: 9, ceil: 3.4, roof: 'flat', floor: 'wood', color: '#d8cfc3', roofColor: '#555b63',
      doors: [['S', 0], ['S', 3]], windows: [['N', 0], ['N', 1], ['N', 2], ['N', 3], ['E', 0], ['E', 1], ['E', 2], ['E', 3], ['W', 0], ['W', 1], ['W', 2], ['W', 3], ['S', 1], ['S', 2]], winRows: [1.1, 4.4, 6.9],
      inner: [[0, 2, 4, 2, [0, 1, 2, 3]], [2, 0, 2, 4, []], [1, 1, 1, 2, []], [3, 1, 3, 2, []], [1, 1, 3, 1, []]], rooms: [...rooms, ...flipR(16, rooms)],
      loot: [[0.65, 7.1, E], [15.35, 7.1, W], [0.65, 15.1, E], [15.35, 15.1, W]], furn: [...flat, ...flip(16, flat)] };
  })(),
  entrepot: { w: 7, h: 5, wallH: 7, roof: 'flat', floor: 'concrete', color: '#9aa3ad', roofColor: '#6c747e',
    doors: [['W', 2], ['E', 2], ['N', 3]], gates: [['S', 4.5, 7.5, 3.2], ['S', 20.5, 23.5, 3.2]], windows: [], winRows: [], inner: [], loot: [[0.75, 1, E], [12.1, 12.1, S], [27.25, 19, W], [27.25, 1, W]],
    furn: [...[4, 16].flatMap(z => [6, 10.1, 18, 22.1].map(x => ['rack', x, z, S])), ['container', 18.2, 8, W], ['forklift', 12, 8, W], ['pallet', 8, 8, S], ['pallet', 8, 12, S], ['pallet', 20, 12, S], ['pallet', 24, 12, S], ['workbench', 24.4, 0.61, S]] },
  station: { w: 3, h: 2, wallH: 3.6, roof: 'flat', floor: 'tiles', color: '#f2f2ee', roofColor: '#d93a2b',
    doors: [['S', 1]], windows: [['S', 0], ['S', 2], ['E', 0], ['W', 0]], inner: [], rooms: [[0, 0, 12, 8, 'tiles', 'white']], loot: [[0.65, 1, E], [9.4, 7.35, N]],
    furn: [['storeshelf', 4, 4, W], ['storeshelf', 8, 4, W], ['cashier', 10.86, 5.4, W], ['stool', 11.5, 5.4, W], ['drinks', 3.2, 0.65, S], ['drinks', 7.9, 0.65, S], ['plant', 0.6, 7.3, S], ['mat', 6, 7.3, S], ['ceil', 4, 5.9, S, 2.95], ['ceil', 8, 5.9, S, 2.95]] },
  garage: { w: 2, h: 2, wallH: 3.2, roof: 'flat', floor: 'concrete', color: '#c9c3b8', roofColor: '#555b63', // porte assez large pour la voiture
    doors: [], gates: [['S', 1.4, 6.6, 2.6]], windows: [['E', 0], ['W', 0]], inner: [], rooms: [[0, 0, 8, 8, 'concrete', 'grey']], loot: [[0.65, 1, E]],
    furn: [['car', 4, 4.25, S], ['workbench', 4, 0.61, S], ['shelf', 6.6, 0.46, S], ['tires', 7.36, 4.4, S], ['tires', 7.36, 5.2, S], ['ceil', 4, 1.6, S, 2.6]] },
  eglise: { w: 4, h: 6, wallH: 7.5, roof: 'gable', floor: 'tiles', color: '#e6dccb', roofColor: '#5a5f68', shut: true, // vitraux fermés
    doors: [['S', 1], ['S', 2], ['W', 3]], windows: [['E', 0], ['E', 1], ['E', 2], ['E', 3], ['E', 4], ['E', 5], ['W', 0], ['W', 1], ['W', 2], ['W', 4], ['W', 5], ['N', 0], ['N', 3]], winRows: [1.4, 4.2], inner: [],
    rooms: [[0, 0, 16, 24, 'tiles', 'stone']], loot: [[5.4, 0.85, S], [10.6, 0.85, S], [0.65, 16.5, E], [15.35, 22.8, W]],
    furn: [['altar', 8, 0.98, S], ['lamp', 6.5, 1.0, S], ['lamp', 9.5, 1.0, S], ['plant', 0.6, 0.6, S], ['plant', 15.4, 0.6, S], ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => ['runner', 8, 2.9 + k * 2.4, S]),
      ...[7.3, 8.7, 11.3, 12.7, 15.3, 16.7, 19.3, 20.7].flatMap(z => [['pew', 4, z, N], ['pew', 12, z, N]])] },
  mairie: { w: 5, h: 4, wallH: 5, roof: 'gable', floor: 'tiles', color: '#efe6d6', roofColor: '#4c5563',
    doors: [['S', 2], ['N', 2]], windows: [['S', 0], ['S', 1], ['S', 3], ['S', 4], ['E', 0], ['E', 1], ['E', 2], ['E', 3], ['W', 0], ['W', 1], ['W', 2], ['W', 3], ['N', 0], ['N', 1], ['N', 3], ['N', 4]], winRows: [1.1, 3.0],
    inner: [[0, 1, 5, 1, [0, 2, 4]], [1, 1, 1, 4, [2]], [4, 1, 4, 4, [2]]],
    rooms: [[0, 0, 20, 4, 'wood', 'white'], [0, 4, 4, 16, 'wood', 'green'], [16, 4, 20, 16, 'wood', 'green'], [4, 4, 16, 16, 'tiles', 'main']],
    loot: [[0.65, 3.1, E], [19.35, 3.1, W], [0.65, 15.1, E], [19.35, 15.1, W], [4.65, 13, E]],
    furn: [...[2, 6, 14, 18].flatMap(x => [['desk', x, 0.61, S], ['chair', x, 1.2, N]]), ...[5, 7, 13, 15].map(x => ['shelf', x, 3.54, N]), ['ceil', 4, 2, S, 3.6], ['ceil', 16, 2, S, 3.6], // bureaux
      ...[6, 10].flatMap(z => [['desk', 0.61, z, E], ['chair', 1.2, z, W]]), ['shelf', 3.54, 6.6, W], ['shelf', 3.54, 13.4, W], ['plant', 0.6, 4.7, S], ['ceil', 2, 10, S, 3.6], // bureau du maire
      ...[7, 13].flatMap(z => [['table', 19.26, z, W], ['chair', 18.6, z - 0.4, E], ['chair', 18.6, z + 0.4, E]]), ['shelf', 16.46, 6.6, E], ['shelf', 16.46, 13.4, E], ['ceil', 18, 10, S, 3.6], // salle de réunion
      ['cashier', 8, 7.75, S], ['stool', 8, 7.1, S], ['cashier', 12, 7.75, S], ['stool', 12, 7.1, S], ...[11.4, 12.6].flatMap(z => [['bench', 8, z, N], ['bench', 12, z, N]]), ['rug', 10, 13, W], ['rug', 10, 10.6, W], // accueil et attente
      ['plant', 4.6, 15.4, S], ['plant', 15.4, 15.4, S], ['plant', 4.6, 4.65, S], ['plant', 15.4, 4.65, S], ['picture', 4.26, 7.2, E, 1.6], ['picture', 15.74, 7.2, W, 1.6], ['ceil', 8, 10, S, 3.6], ['ceil', 12, 10, S, 3.6]] },
  cafe: { w: 3, h: 2, wallH: 3.6, roof: 'gable', floor: 'wood', color: '#f3e3c3', roofColor: '#8a3a3a',
    doors: [['S', 1]], windows: [['S', 0], ['S', 2], ['E', 0], ['W', 0], ['N', 2]], inner: [], rooms: [[0, 0, 12, 8, 'wood', 'main']], loot: [[11.35, 1, W]],
    furn: [['bar', 4.7, 0.6, S], ['menu', 4.7, 0.27, S, 1.35], ['stool', 3.9, 1.25, N], ['stool', 4.7, 1.25, N], ['stool', 5.5, 1.25, N], ['cashier', 2.2, 0.66, S], ['drinks', 7.4, 0.65, S],
      ...[4, 8].flatMap(x => [['cafetable', x, 4, S], ['chair', x, 3.3, S], ['chair', x, 4.7, N], ['chair', x - 0.7, 4, E], ['chair', x + 0.7, 4, W], ['ceil', x, 4, S, 2.8]]),
      ...[2.9, 9.1].flatMap(x => [['cafetable', x, 7.2, S], ['chair', x - 0.7, 7.2, E], ['chair', x + 0.7, 7.2, W]]), ['plant', 0.6, 7.4, S], ['plant', 11.4, 7.4, S], ['mat', 6, 7.3, S], ['picture', 0.26, 5, E, 1.5], ['picture', 11.74, 5, W, 1.5]] },
  magasin: { w: 3, h: 3, wallH: 3.6, roof: 'flat', floor: 'tiles', color: '#f2efe6', roofColor: '#2e7d4f',
    doors: [['S', 1]], windows: [['S', 0], ['S', 2], ['E', 1], ['W', 1]], inner: [], rooms: [[0, 0, 12, 12, 'tiles', 'white']], loot: [[0.65, 1, E], [9.4, 11.35, N]],
    furn: [['storeshelf', 4, 4, W], ['storeshelf', 8, 4, W], ['storeshelf', 4, 8, W], ['storeshelf', 8, 8, W], ['cashier', 10.86, 9.2, W], ['stool', 11.5, 9.2, W], ['drinks', 3.2, 0.65, S], ['drinks', 6, 0.65, S], ['drinks', 8.8, 0.65, S],
      ['storeshelf', 0.72, 9.4, E], ['storeshelf', 11.28, 2.5, W], ['mat', 6, 11.2, S], ['plant', 0.6, 11.5, S], ['ceil', 6, 4, S, 2.95], ['ceil', 6, 8, S, 2.95]] },
  ecole: { w: 6, h: 3, wallH: 4, roof: 'flat', floor: 'wood', color: '#f0d9b5', roofColor: '#6b4a3a',
    doors: [['S', 1], ['S', 4]], windows: [['N', 0], ['N', 2], ['N', 3], ['N', 5], ['E', 0], ['E', 1], ['E', 2], ['W', 0], ['W', 1], ['W', 2], ['S', 0], ['S', 2], ['S', 3], ['S', 5]],
    inner: [[3, 0, 3, 3, []]], rooms: [[0, 0, 12, 12, 'wood', 'green'], [12, 0, 24, 12, 'wood', 'blue']], loot: [[0.65, 1, E], [23.35, 11.1, W], [11.35, 11.1, W]],
    furn: [...[0, 12].flatMap(ox => [['blackboard', ox + 6, 0.29, S], ['desk', ox + 7.6, 1.18, N], ['chair', ox + 7.6, 0.62, S], ['ceil', ox + 4, 6, S, 3.3], ['ceil', ox + 8, 6, S, 3.3], ...[3.2, 4.8, 7.2, 8.8].flatMap(x => [3.1, 4.6, 7.1, 8.6].map(z => ['schooldesk', ox + x, z, S]))]),
      ['shelf', 11.54, 3.4, W], ['shelf', 11.54, 7.4, W], ['shelf', 12.46, 3.4, E], ['shelf', 12.46, 7.4, E], ['coatrack', 4.6, 11.5, N], ['coatrack', 16.6, 11.5, N]] },
  grange: { w: 4, h: 5, wallH: 6.5, roof: 'gable', floor: 'concrete', color: '#a5423a', roofColor: '#4a3326', // grande porte : le tracteur passe
    doors: [['N', 1]], gates: [['S', 5.4, 10.6, 3.4]], windows: [['E', 1], ['E', 3], ['W', 1], ['W', 3]], winRows: [2.2], inner: [], loot: [[0.75, 1, E], [15.25, 1, W], [0.75, 19, E], [15.25, 14, W]],
    furn: [['tractor', 8, 12, S], ['hay', 0.9, 4, W], ['hay', 0.9, 5.3, W], ['hay', 0.9, 8, W], ['hay', 0.9, 12, W], ['hay', 15.1, 4, W], ['hay', 15.1, 5.3, W], ['hay', 15.1, 12, W], ['hay', 3.4, 0.9, S], ['hay', 12, 0.9, S], ['hay', 15.1, 16, W], ['pallet', 4, 16, S], ['workbench', 15.39, 8.6, W]] },
  gare: { w: 5, h: 2, wallH: 5, roof: 'flat', floor: 'tiles', color: '#e4d6bf', roofColor: '#3c4a5a',
    doors: [['S', 1], ['S', 3], ['N', 2]], windows: [['S', 0], ['S', 2], ['S', 4], ['E', 0], ['W', 0], ['N', 0], ['N', 4]], winRows: [1.2, 3.1], inner: [], rooms: [[0, 0, 20, 8, 'tiles', 'main']], loot: [[0.65, 4.2, E], [19.35, 4.2, W]],
    furn: [['cashier', 5.6, 1.17, S], ['stool', 5.6, 0.55, S], ['board', 5.6, 0.27, S, 2], ...[4, 8, 12, 16].flatMap(x => [['bench', x, 3.65, N], ['bench', x, 4.35, S]]), ['drinks', 14.4, 0.65, S], ['plant', 0.6, 7.4, S], ['plant', 19.4, 7.4, S], ['ceil', 6, 6, S, 3.6], ['ceil', 14, 6, S, 3.6]] },
};
export const FURNITURE_SIZE = { // largeur (x), profondeur (z), hauteur ; 4e valeur = décor sans collision
  bed: [1.28, 2.05, 0.6], toilet: [0.42, 0.7, 0.8], washbasin: [0.8, 0.5, 0.88], washer: [0.62, 0.62, 0.88], nightstand: [0.45, 0.45, 0.5], coffeetable: [1.1, 0.6, 0.4], dresser: [1, 0.5, 0.85],
  kbase: [1.2, 0.62, 0.92], kupper: [1.2, 0.62, 0.92], ksink: [1.28, 0.62, 0.92], stove: [0.7, 0.62, 0.92], fireplace: [1.5, 0.5, 1.2], workbench: [2.4, 0.7, 0.92], tires: [0.7, 0.7, 0.75], bar: [2.6, 0.65, 1.05],
  coatrack: [0.4, 0.4, 1.75, 1], picture: [0.9, 0.04, 0.6, 1], ceil: [0.5, 0.5, 0.45, 1], stool: [0.4, 0.4, 0.7, 1], mat: [1, 0.6, 0.02, 1], runner: [1.6, 2.4, 0.02, 1], menu: [2.2, 0.06, 0.9, 1], board: [2.6, 0.08, 1, 1],
};
