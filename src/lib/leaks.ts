/** Words behind the numbers of leaks.json, in the order the collection writes them. A test keeps both sides alike. */
export const STATE = ['claimed', 'corroborated', 'confirmed', 'contested', 'withdrawn'] as const;
export const LEVELS = ['low', 'medium', 'high', 'critical'] as const;
export const NATURE = [
  'identity',
  'health',
  'finance',
  'access',
  'staff',
  'customers',
  'legal',
  'technical',
  'mail',
  'bases',
] as const;
