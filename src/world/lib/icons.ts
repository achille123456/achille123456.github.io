/** 16 × 16 glyphs, drawn both on the globe (Path2D) and in the interface (SVG). */
export const ICON = {
  news: 'M2 2.5h12v11H2zM4.5 5.5h7M4.5 8h7M4.5 10.5h4',
  cams: 'M1.500 4.500h9v7h-9zM10.500 7l4-2.200v6.400l-4-2.200',
  flights:
    'M8 1 9.300 6 15 9.300v1.500L9.300 9.500 9 12.800l1.900 1.400v.900L8 14.500l-2.900.600v-.900L7 12.800l-.300-3.300L1 10.800V9.300L6.700 6Z',
  quake: 'M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 1 0 0-13M8 5a3 3 0 1 0 0 6 3 3 0 1 0 0-6',
  fire: 'M8.6 1C9 4 12.6 5.6 12.6 9.6A4.6 4.7 0 0 1 8 14.6a4.6 4.7 0 0 1-4.6-5C3.4 7.6 4.6 6.4 5.3 5c.5.7.7 1.4.8 2.2C7.600 5.800 8.600 3.800 8.600 1Z',
  storm:
    'M8 5.300a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 1 0 0-5.400M13.500 1.800C8 .900 3.200 3.600 3.200 8.400M2.500 14.200c5.500.900 10.300-1.800 10.300-6.600',
  volcano: 'M1 14 6 5h4l5 9ZM6.500 3V1M9.500 3l1-1.700',
  sats: 'M6 6h4v4H6zM1 6.500h3v3H1zM12 6.500h3v3h-3zM4 8h2M10 8h2M8 10v3',
  aurora: 'M3 3v8M6 1.500v11M9 3.500v10M12 2v9',
} as const;
export type Layer = keyof typeof ICON;
export const LAYERS = Object.keys(ICON) as Layer[];
export const HUE: Record<Layer, string> = {
  news: '#ffffff',
  cams: '#c8ff6b',
  flights: '#8fc2ff',
  quake: '#ff6f4a',
  fire: '#ffb833',
  storm: '#7fe6ff',
  volcano: '#ff8fc4',
  sats: '#dbe6ff',
  aurora: '#5dffb0',
};
/** The layer that illustrates each subject page. */
export const HUES = {
  news: 'news',
  cams: 'cams',
  flights: 'flights',
  quake: 'quake',
  fire: 'fire',
  storm: 'storm',
  volcano: 'volcano',
  aurora: 'aurora',
  iss: 'sats',
} as const;
