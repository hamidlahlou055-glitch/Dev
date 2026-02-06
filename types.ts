
export type Day = 'Lundi' | 'Mardi' | 'Mercredi' | 'Jeudi' | 'Vendredi';
export type DailySubject = 'Arabe' | 'Français';
export type WeeklySubject = 'Anglais' | 'Maths';
export type Subject = DailySubject | WeeklySubject;

export interface WeeklyHomework {
  id: string;
  level: string;
  weekRange: string;
  daily: {
    [key in Day]: {
      [key in DailySubject]: string;
    };
  };
  weekly: {
    [key in WeeklySubject]: string;
  };
  settings: {
    fontSizes: {
      [key in Subject]: number;
    };
  };
}

export interface ParentNotice {
  id: string;
  object: string;
  body: string;
  date: string;
  isCondensed: boolean;
}

export interface StoredWeek {
  id: string;
  level: string;
  weekRange: string;
  timestamp: number;
}

export interface ThemeColors {
  id: string;
  name: string;
  header: string;
  sidebar: string;
  cell: string;
  text: string;
  border: string;
  accent1: string;
  accent2: string;
  isDark: boolean;
}
