// Pass de Noël (1.80) : le chalet de Noël. Un cadeau s'ouvre chaque jour de l'événement Noël (on peut rattraper
// les jours manqués), plus des cadeaux bonus en montant de niveau pendant l'événement. Gratuit pour tout le monde.
export const XMAS = { days: 14, levelGifts: [2, 5, 10] }; // cadeaux bonus : niveaux gagnés pendant Noël

// les cadeaux du calendrier (mêmes chaque année, dans l'ordre des jours)
export const XMAS_GIFTS = [
  { type: 'eclats', amount: 100 }, { type: 'skin', id: 'flocon' }, { type: 'eclats', amount: 150 }, { type: 'skin', id: 'givreleger' },
  { type: 'eclats', amount: 150 }, { type: 'skin', id: 'lacgele' }, { type: 'eclats', amount: 200 }, { type: 'skin', id: 'neigetactique' },
  { type: 'eclats', amount: 200 }, { type: 'skin', id: 'blizzard' }, { type: 'eclats', amount: 250 }, { type: 'skin', id: 'reinedesneiges' },
  { type: 'eclats', amount: 300 }, { type: 'skin', id: 'tigredesneiges' },
];
export const XMAS_LEVEL_GIFTS = [{ type: 'skin', id: 'polaire' }, { type: 'skin', id: 'curdeglace' }, { type: 'skin', id: 'aurore' }];
export const WRAPS = ['#e63946', '#2a9d8f', '#f4a261', '#8338ec', '#e76f51', '#3a86ff', '#d62828'];
