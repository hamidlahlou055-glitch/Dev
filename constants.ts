
import { Day, DailySubject, WeeklySubject, WeeklyHomework, ThemeColors } from './types';

export const DAYS: Day[] = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'];
export const DAILY_SUBJECTS: DailySubject[] = ['Français', 'Arabe'];
export const WEEKLY_SUBJECTS: WeeklySubject[] = ['Anglais', 'Maths'];

export const LEVELS = ['CP', 'CE1', 'CE2', 'CM1', 'CM2', 'CE6'];

export const LEVEL_THEMES: Record<string, { main: string, light: string, text: string }> = {
  'CP': { main: '#0097e6', light: '#f0f9ff', text: '#0072ad' },
  'CE1': { main: '#10b981', light: '#ecfdf5', text: '#065f46' },
  'CE2': { main: '#8b5cf6', light: '#f5f3ff', text: '#5b21b6' },
  'CM1': { main: '#f59e0b', light: '#fffbeb', text: '#92400e' },
  'CM2': { main: '#e11d48', light: '#fff1f2', text: '#9f1239' },
  'CE6': { main: '#4f46e5', light: '#eef2ff', text: '#3730a3' }
};

export const SUBJECT_ICONS = {
  'Arabe': '🕌',
  'Français': '🗼',
  'Anglais': '🇬🇧',
  'Maths': '📐'
};

export const THEMES: ThemeColors[] = [
  {
    id: 'deep-slate',
    name: 'Slate Blue',
    header: '#33475b',
    sidebar: '#405872',
    cell: '#222222',
    text: '#ffffff',
    border: '#4a5568',
    accent1: '#facc15',
    accent2: '#22c55e',
    isDark: true
  }
];

export const INITIAL_HOMEWORK: WeeklyHomework = {
  id: Date.now().toString(),
  level: 'CP',
  weekRange: '',
  daily: {
    'Lundi': { 'Arabe': '', 'Français': '' },
    'Mardi': { 'Arabe': '', 'Français': '' },
    'Mercredi': { 'Arabe': '', 'Français': '' },
    'Jeudi': { 'Arabe': '', 'Français': '' },
    'Vendredi': { 'Arabe': '', 'Français': '' }
  },
  weekly: {
    'Anglais': '',
    'Maths': ''
  },
  settings: {
    fontSizes: {
      'Français': 12,
      'Arabe': 14,
      'Anglais': 14,
      'Maths': 14
    }
  }
};
