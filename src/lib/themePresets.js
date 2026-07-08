// One-click theme presets (spec §Admin theme editor). Each is a complete
// theme blob EXCEPT headerCopy — applying a preset must never overwrite a
// site's own copy (the editor merges preset over draft, keeping headerCopy
// and logo untouched).

import { UNITY_THEME } from './theme';

const { headerCopy: _unityCopy, ...unityVisuals } = UNITY_THEME;

export const THEME_PRESETS = [
  {
    key: 'rustic-farmers-market',
    label: 'Rustic Farmers Market',
    theme: unityVisuals,
  },
  {
    key: 'clean-modern',
    label: 'Clean Modern',
    theme: {
      colors: {
        bg: '#F6F6F3',
        bgPattern: 'solid',
        surface: '#FFFFFF',
        surfaceBorder: '#E3E3DD',
        ink: '#1B1B18',
        inkMuted: '#7C7C74',
        accent: '#2F6B4F',
        accentContrast: '#FFFFFF',
        gold: '#D9A441',
        header: { bg: '#141414', text: '#FFFFFF', subtext: 'rgba(255,255,255,0.55)', accent: '#D9A441' },
      },
      fonts: {
        display: { family: 'Inter', weights: [400, 500, 600, 700], fallback: 'sans-serif' },
        body: { family: 'Inter', weights: [400, 500, 600, 700], fallback: 'sans-serif' },
        mono: { family: 'Inter', weights: [400, 500, 600, 700], fallback: 'sans-serif' },
      },
      radius: { card: 10, button: 8, input: 10 },
      shadow: { card: '0 1px 3px rgba(0,0,0,0.08), 0 4px 16px rgba(0,0,0,0.06)' },
    },
  },
  {
    key: 'cottage-garden',
    label: 'Cottage Garden',
    theme: {
      colors: {
        bg: '#F5EDE4',
        bgPattern: 'linen',
        surface: '#FFFBF4',
        surfaceBorder: '#E3D3C2',
        ink: '#4A3B32',
        inkMuted: '#9C8878',
        accent: '#A65E58',
        accentContrast: '#FFF6EE',
        gold: '#C9A227',
        header: { bg: '#5C4742', text: '#FDF3EA', subtext: 'rgba(253,243,234,0.6)', accent: '#E8B4AC' },
      },
      fonts: {
        display: { family: 'Cormorant Garamond', weights: [400, 600, 700], fallback: 'serif' },
        body: { family: 'Lora', weights: [400, 500, 600, 700], fallback: 'serif' },
        mono: { family: 'Lora', weights: [400, 500, 600, 700], fallback: 'serif' },
      },
      radius: { card: 12, button: 20, input: 12 },
      shadow: { card: '0 2px 8px rgba(92,71,66,0.14)' },
    },
  },
  {
    key: 'bold-prairie',
    label: 'Bold Prairie',
    theme: {
      colors: {
        bg: '#F2EDE3',
        bgPattern: 'diagonal-stripes',
        surface: '#FFFFFF',
        surfaceBorder: '#D8CDB8',
        ink: '#26221C',
        inkMuted: '#83796A',
        accent: '#B7791F',
        accentContrast: '#FFFDF6',
        gold: '#E3A521',
        header: { bg: '#2B2D5C', text: '#F5F1E6', subtext: 'rgba(245,241,230,0.6)', accent: '#E3A521' },
      },
      fonts: {
        display: { family: 'Alfa Slab One', weights: [400], fallback: 'serif' },
        body: { family: 'Work Sans', weights: [400, 500, 600, 700], fallback: 'sans-serif' },
        mono: { family: 'Work Sans', weights: [400, 500, 600, 700], fallback: 'sans-serif' },
      },
      radius: { card: 2, button: 4, input: 4 },
      shadow: { card: '4px 4px 0 #26221C' },
    },
  },
];
