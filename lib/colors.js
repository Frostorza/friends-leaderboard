// Colours a friend can pick for their line and bar. The first eight are the
// auto-assigned order (picked to stay distinguishable, including for colour-blind viewers).
export const COLORS = [
  { hex: '#338ced', name: 'Blue' },
  { hex: '#e76624', name: 'Orange' },
  { hex: '#00a888', name: 'Aqua' },
  { hex: '#d28e05', name: 'Amber' },
  { hex: '#e24d8b', name: 'Pink' },
  { hex: '#0aac23', name: 'Green' },
  { hex: '#9887ef', name: 'Violet' },
  { hex: '#eb6263', name: 'Red' },
  { hex: '#f5c542', name: 'Gold' },
  { hex: '#5fd4e8', name: 'Sky' },
  { hex: '#b9e35b', name: 'Lime' },
  { hex: '#d8dee9', name: 'Silver' },
];

export const AUTO_ORDER = COLORS.slice(0, 8).map((c) => c.hex);
export const isColor = (hex) => COLORS.some((c) => c.hex === hex);
