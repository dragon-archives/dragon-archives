// Shared data for team and formation features.
// Used by the build, the HTML templates, and sent to the browser scripts.

export const ICONS = {
  gk: '/assets/images/icons/gk.webp',
  df: '/assets/images/icons/df.webp',
  mf: '/assets/images/icons/mf.webp',
  fw: '/assets/images/icons/fw.webp',
  fire: '/assets/images/icons/fire.webp',
  forest: '/assets/images/icons/forest.webp',
  wind: '/assets/images/icons/wind.webp',
  mountain: '/assets/images/icons/mountain.webp',
  male: '/assets/images/icons/male.png',
  female: '/assets/images/icons/female.webp',
  unknownGender: '/assets/images/icons/unknown-gender.png',
  year1: '/assets/images/icons/year-1.png',
  year2: '/assets/images/icons/year-2.png',
  year3: '/assets/images/icons/year-3.png',
  yearUnknown: '/assets/images/icons/year-unknown.png',
};

// Drop-down options with an icon. "Other" is added by the forms.
export const PICKER_OPTIONS = {
  gender: [
    { value: 'Male', icon: ICONS.male },
    { value: 'Female', icon: ICONS.female },
    { value: 'Unknown', icon: ICONS.unknownGender },
  ],
  position: [
    { value: 'Goalkeeper', short: 'GK', icon: ICONS.gk },
    { value: 'Defender', short: 'DF', icon: ICONS.df },
    { value: 'Midfielder', short: 'MF', icon: ICONS.mf },
    { value: 'Forward', short: 'FW', icon: ICONS.fw },
  ],
  element: [
    { value: 'Fire', icon: ICONS.fire },
    { value: 'Forest', icon: ICONS.forest },
    { value: 'Wind', icon: ICONS.wind },
    { value: 'Mountain', icon: ICONS.mountain },
  ],
  year: [
    { value: '1st year', icon: ICONS.year1 },
    { value: '2nd year', icon: ICONS.year2 },
    { value: '3rd year', icon: ICONS.year3 },
    { value: 'Unknown', icon: ICONS.yearUnknown },
  ],
};

export const TEAM_TACTICS = ['Balanced', 'Offensive', 'Defensive', 'Counter-attack', 'Pressing'];

const shape = (id, rows) => ({ id, name: id, rows });

// Rows go from attack (top) to goalkeeper (bottom).
export const FORMATION_SHAPES = [
  shape('4-4-2', [['FW', 'FW'], ['MF', 'MF', 'MF', 'MF'], ['DF', 'DF', 'DF', 'DF'], ['GK']]),
  shape('4-4-2 diamond', [['FW', 'FW'], ['MF'], ['MF', 'MF'], ['MF'], ['DF', 'DF', 'DF', 'DF'], ['GK']]),
  shape('4-3-3', [['FW', 'FW', 'FW'], ['MF', 'MF', 'MF'], ['DF', 'DF', 'DF', 'DF'], ['GK']]),
  shape('4-2-3-1', [['FW'], ['MF', 'MF', 'MF'], ['MF', 'MF'], ['DF', 'DF', 'DF', 'DF'], ['GK']]),
  shape('4-1-2-3', [['FW', 'FW', 'FW'], ['MF', 'MF'], ['MF'], ['DF', 'DF', 'DF', 'DF'], ['GK']]),
  shape('4-1-3-2', [['FW', 'FW'], ['MF', 'MF', 'MF'], ['MF'], ['DF', 'DF', 'DF', 'DF'], ['GK']]),
  shape('4-2-1-3', [['FW', 'FW', 'FW'], ['MF'], ['MF', 'MF'], ['DF', 'DF', 'DF', 'DF'], ['GK']]),
  shape('4-2-2-2', [['FW', 'FW'], ['MF', 'MF'], ['MF', 'MF'], ['DF', 'DF', 'DF', 'DF'], ['GK']]),
  shape('4-3-1-2', [['FW', 'FW'], ['MF'], ['MF', 'MF', 'MF'], ['DF', 'DF', 'DF', 'DF'], ['GK']]),
  shape('4-3-2-1', [['FW'], ['MF', 'MF'], ['MF', 'MF', 'MF'], ['DF', 'DF', 'DF', 'DF'], ['GK']]),
  shape('4-4-1-1', [['FW'], ['MF'], ['MF', 'MF', 'MF', 'MF'], ['DF', 'DF', 'DF', 'DF'], ['GK']]),
  shape('4-5-1', [['FW'], ['MF', 'MF', 'MF', 'MF', 'MF'], ['DF', 'DF', 'DF', 'DF'], ['GK']]),
  shape('4-6-0', [['MF', 'MF', 'MF', 'MF', 'MF', 'MF'], ['DF', 'DF', 'DF', 'DF'], ['GK']]),
  shape('4-2-4', [['FW', 'FW', 'FW', 'FW'], ['MF', 'MF'], ['DF', 'DF', 'DF', 'DF'], ['GK']]),
  shape('3-5-2', [['FW', 'FW'], ['MF', 'MF', 'MF', 'MF', 'MF'], ['DF', 'DF', 'DF'], ['GK']]),
  shape('3-4-3', [['FW', 'FW', 'FW'], ['MF', 'MF', 'MF', 'MF'], ['DF', 'DF', 'DF'], ['GK']]),
  shape('3-4-1-2', [['FW', 'FW'], ['MF'], ['MF', 'MF', 'MF', 'MF'], ['DF', 'DF', 'DF'], ['GK']]),
  shape('3-3-1-3', [['FW', 'FW', 'FW'], ['MF'], ['MF', 'MF', 'MF'], ['DF', 'DF', 'DF'], ['GK']]),
  shape('3-3-3-1', [['FW'], ['MF', 'MF', 'MF'], ['MF', 'MF', 'MF'], ['DF', 'DF', 'DF'], ['GK']]),
  shape('3-3-4', [['FW', 'FW', 'FW', 'FW'], ['MF', 'MF', 'MF'], ['DF', 'DF', 'DF'], ['GK']]),
  shape('3-6-1', [['FW'], ['MF', 'MF', 'MF', 'MF', 'MF', 'MF'], ['DF', 'DF', 'DF'], ['GK']]),
  shape('5-3-2', [['FW', 'FW'], ['MF', 'MF', 'MF'], ['DF', 'DF', 'DF', 'DF', 'DF'], ['GK']]),
  shape('5-3-2 sweeper', [['FW', 'FW'], ['MF', 'MF', 'MF'], ['DF', 'DF', 'DF', 'DF'], ['DF'], ['GK']]),
  shape('5-4-1', [['FW'], ['MF', 'MF', 'MF', 'MF'], ['DF', 'DF', 'DF', 'DF', 'DF'], ['GK']]),
  shape('2-3-5', [['FW', 'FW', 'FW', 'FW', 'FW'], ['MF', 'MF', 'MF'], ['DF', 'DF'], ['GK']]),
  shape('3-2-2-3', [['FW', 'FW', 'FW'], ['MF', 'MF'], ['MF', 'MF'], ['DF', 'DF', 'DF'], ['GK']]),
  shape('2-3-2-3', [['FW', 'FW', 'FW'], ['MF', 'MF'], ['MF', 'MF', 'MF'], ['DF', 'DF'], ['GK']]),
];

export function shapeById(id) {
  const key = String(id || '').trim();
  return FORMATION_SHAPES.find((item) => item.id === key) || FORMATION_SHAPES[0];
}

export function pickerOptionFor(group, value) {
  const text = String(value || '').trim().toLowerCase();
  if (!text) return null;
  const list = PICKER_OPTIONS[group] || [];
  return (
    list.find((item) => item.value.toLowerCase() === text) ||
    ({ gk: 'goalkeeper', df: 'defender', mf: 'midfielder', fw: 'forward' }[text] &&
      list.find((item) => item.short && item.short.toLowerCase() === text)) ||
    null
  );
}
