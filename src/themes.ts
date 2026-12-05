import type { GlobalThemeOverrides } from 'naive-ui';

// Dart Browser "Daylight" palette: paper ground, ink type, one indigo accent.
const fontFamily = '"Inter Tight", "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif';
const fontFamilyMono = '"DM Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace';

export const lightThemeOverrides: GlobalThemeOverrides = {
  common: {
    fontFamily,
    fontFamilyMono,
    fontSize: '15px',
    fontSizeMedium: '15px',
    primaryColor: '#4B55DB',
    primaryColorHover: '#3942C4',
    primaryColorPressed: '#2F37A8',
    primaryColorSuppl: '#3942C4',
    textColorBase: '#1F1F1F',
    textColor1: '#1F1F1F',
    textColor2: '#3A3A3A',
    textColor3: '#5A5A5A',
    bodyColor: '#F7F7F7',
    borderRadius: '10px',
    borderRadiusSmall: '8px',
    borderColor: 'rgba(0, 0, 0, 0.14)',
    dividerColor: 'rgba(0, 0, 0, 0.08)',
  },

  Menu: {
    itemHeight: '32px',
    itemTextColorActive: '#1F1F1F',
    itemTextColorActiveHover: '#1F1F1F',
    itemIconColorActive: '#4B55DB',
    itemIconColorActiveHover: '#4B55DB',
    itemColorActive: 'rgba(75, 85, 219, 0.09)',
    itemColorActiveHover: 'rgba(75, 85, 219, 0.13)',
  },

  Layout: { color: '#F7F7F7', siderColor: '#F7F7F7', siderBorderColor: 'rgba(0, 0, 0, 0.08)' },

  Card: {
    color: '#FFFFFF',
    borderColor: 'rgba(0, 0, 0, 0.08)',
    borderRadius: '16px',
  },

  AutoComplete: {
    peers: {
      InternalSelectMenu: { height: '500px' },
    },
  },
};

export const darkThemeOverrides: GlobalThemeOverrides = {
  common: {
    fontFamily,
    fontFamilyMono,
    fontSize: '15px',
    fontSizeMedium: '15px',
    primaryColor: '#9AA1F5',
    primaryColorHover: '#B3B8F8',
    primaryColorPressed: '#7F87EE',
    primaryColorSuppl: '#B3B8F8',
    bodyColor: '#141414',
    borderRadius: '10px',
    borderRadiusSmall: '8px',
  },

  Notification: {
    color: '#262626',
  },

  AutoComplete: {
    peers: {
      InternalSelectMenu: { height: '500px', color: '#1F1F1F' },
    },
  },

  Menu: {
    itemHeight: '32px',
    itemColorActive: 'rgba(154, 161, 245, 0.14)',
    itemColorActiveHover: 'rgba(154, 161, 245, 0.2)',
  },

  Layout: {
    color: '#141414',
    siderColor: '#161616',
    siderBorderColor: 'rgba(255, 255, 255, 0.07)',
  },

  Card: {
    color: '#1C1C1C',
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: '16px',
  },

  Table: {
    tdColor: '#1C1C1C',
    thColor: '#262626',
  },
};
