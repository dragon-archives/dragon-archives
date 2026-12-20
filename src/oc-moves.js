// Hissatsu and gimmick tables for OC wiki pages.
// Shared by the wiki renderer and the compose form templates.

export const HISSATSU_TYPES = [
  { value: 'Shoot', icon: '/assets/images/icons/hissatsu-shoot.png' },
  { value: 'Dribble', icon: '/assets/images/icons/hissatsu-dribble.png' },
  { value: 'Block', icon: '/assets/images/icons/hissatsu-block.png' },
  { value: 'Catch', icon: '/assets/images/icons/hissatsu-catch.png' },
];

export const GIMMICK_TYPES = [
  { value: 'Mixi Trans', icon: '/assets/images/icons/gimmick-mixi-trans.png' },
  { value: 'Soul', icon: '/assets/images/icons/gimmick-soul.png' },
  { value: 'Keshin', icon: '/assets/images/icons/gimmick-keshin.png' },
];

// Find the icon for a saved type name. Matching ignores case.
export function moveTypeIcon(kind, value) {
  const list = kind === 'gimmicks' ? GIMMICK_TYPES : HISSATSU_TYPES;
  const lower = String(value || '').trim().toLowerCase();
  const found = list.find((item) => item.value.toLowerCase() === lower);
  return found ? found.icon : '';
}

export function moveTypeLabel(kind, value) {
  const list = kind === 'gimmicks' ? GIMMICK_TYPES : HISSATSU_TYPES;
  const lower = String(value || '').trim().toLowerCase();
  const found = list.find((item) => item.value.toLowerCase() === lower);
  return found ? found.value : String(value || '').trim();
}
