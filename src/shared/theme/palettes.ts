/**
 * The themes' raw colours (D-062). Each is a real change, and the ring runs
 * through it as it fills: copper weathers, tea steeps, a fig ripens. "Original"
 * is the prototype's palette, unchanged. The others were generated in OKLCH
 * from a few key colours along that change, each on a ground of its own, then
 * darkened where needed to clear the contrast checks in
 * __tests__/themes.test.ts. Edit here, then run those tests.
 */
/** 'evergreen' is the theme shown as "Original"; the id is already stored on devices. */
export type ThemeId = 'evergreen' | 'patina' | 'blueprint' | 'fig' | 'dawn' | 'tea' | 'ink';

/** Seven stops from an empty ring to a full one. */
type Ramp = readonly [string, string, string, string, string, string, string];

/** A theme as authored in palettes.ts: its hues, before the shared rules apply. */
export type Palette = {
  id: ThemeId;
  name: string;
  /** The change its ring runs through, from empty to full, in words. */
  change: string;
  /** Progress fills: ring, bars, mini gauges. */
  ramp: Ramp;
  /** Progress as text; clears 3.5:1 on cards (4.5:1 in the newer themes). */
  textRamp: Ramp;
  /** The Add button's face, and its base (the edge that shows below it). */
  faceRamp: Ramp;
  baseRamp: Ramp;
  tones: {
    background: string;
    surface: string;
    card: string;
    field: string;
    textSecondary: string;
    textMuted: string;
    accent: string;
    scrim: string;
    mediaScrim: string;
    track: string;
    targetless: string;
    accentSoft: string;
    accentSelected: string;
    tick: string;
    gaugeEmpty: string;
    gaugeDark: string;
    gaugeLight: string;
    pageUnder: string;
    statusHit: string;
    backPanel: string;
  };
};

export const PALETTES: readonly Palette[] = [
  {
    id: 'evergreen',
    name: 'Original',
    change: 'Green to indigo, as on the app icon',
    ramp: ['#459B61', '#089C7C', '#0B9893', '#0394A6', '#008FBB', '#2985D3', '#5A79D9'],
    textRamp: ['#299453', '#0A9375', '#08928D', '#0390A2', '#098CB8', '#0686DF', '#597CEB'],
    faceRamp: ['#227C44', '#047A61', '#057773', '#007482', '#076F92', '#0467AD', '#3F5BB8'],
    baseRamp: ['#045D2D', '#015A47', '#025854', '#05555F', '#03516B', '#004A80', '#263D97'],
    tones: {
      background: '#F4F6F7',
      surface: '#DBDEDF',
      card: '#F3F7F2',
      field: '#E9ECED',
      textSecondary: '#66716B',
      textMuted: '#939899',
      accent: '#1A5B3C',
      scrim: '#082015',
      mediaScrim: '#080B09',
      track: '#DCE4DA',
      targetless: '#5E7A6B',
      accentSoft: '#E3ECE6',
      accentSelected: '#EAF1EC',
      tick: '#14402E',
      gaugeEmpty: '#E7EBE8',
      gaugeDark: '#3E6352',
      gaugeLight: '#9DB2A7',
      pageUnder: '#E2E8E5',
      statusHit: '#3E5FAF',
      backPanel: '#0B1410',
    },
  },
  {
    id: 'patina',
    name: 'Patina',
    change: 'Copper weathering to green',
    ramp: ['#BF632E', '#AA6535', '#95663A', '#7A7145', '#577A4F', '#397B5D', '#007B69'],
    textRamp: ['#A44B0D', '#975322', '#895B2F', '#6E653A', '#4B6D44', '#2E7053', '#007261'],
    faceRamp: ['#A84E13', '#94511F', '#805226', '#655D32', '#44653C', '#236649', '#006455'],
    baseRamp: ['#803704', '#6F390E', '#5D3914', '#48411E', '#2D4827', '#0F4831', '#00453A'],
    tones: {
      background: '#CEE8DE',
      surface: '#B5D1C7',
      card: '#F4FCF9',
      field: '#C1DCD3',
      textSecondary: '#51635D',
      textMuted: '#687D76',
      accent: '#703416',
      scrim: '#2A1005',
      mediaScrim: '#0F0A08',
      track: '#B3D0C6',
      targetless: '#5A796F',
      accentSoft: '#B8DBCF',
      accentSelected: '#C2E3D7',
      tick: '#512916',
      gaugeEmpty: '#C4DED4',
      gaugeDark: '#724A38',
      gaugeLight: '#95BBAE',
      pageUnder: '#C2DED4',
      statusHit: '#007060',
      backPanel: '#190F0B',
    },
  },
  {
    id: 'blueprint',
    name: 'Blueprint',
    change: 'Pale green developing to deep blue',
    ramp: ['#6A8C37', '#46895E', '#008479', '#007289', '#005F98', '#014D96', '#0F3A90'],
    textRamp: ['#4F6F15', '#2E7248', '#007269', '#006F86', '#005F98', '#014D96', '#0F3A90'],
    faceRamp: ['#53731B', '#31744A', '#006D64', '#005C70', '#004B7A', '#003B75', '#002677'],
    baseRamp: ['#3B550A', '#1E5634', '#004E47', '#003F4D', '#003051', '#002249', '#001245'],
    tones: {
      background: '#D3E6F4',
      surface: '#BBCFDF',
      card: '#F5FBFF',
      field: '#C7DBE9',
      textSecondary: '#54616B',
      textMuted: '#6D7C87',
      accent: '#0F3778',
      scrim: '#0A182F',
      mediaScrim: '#090B0F',
      track: '#B8CEDE',
      targetless: '#5F7585',
      accentSoft: '#BFD8EB',
      accentSelected: '#C8E0F2',
      tick: '#1A3460',
      gaugeEmpty: '#C9DCEA',
      gaugeDark: '#3B5580',
      gaugeLight: '#9AB5CA',
      pageUnder: '#C8DCEC',
      statusHit: '#0F3A90',
      backPanel: '#0C121A',
    },
  },
  {
    id: 'fig',
    name: 'Fig',
    change: 'Green fruit ripening to purple',
    ramp: ['#648828', '#79792C', '#89692F', '#915345', '#973754', '#812E65', '#6D2073'],
    textRamp: ['#4F7207', '#6C6B1C', '#826229', '#915345', '#973754', '#812E65', '#6D2073'],
    faceRamp: ['#507308', '#656513', '#745519', '#7B3F32', '#802241', '#6B1851', '#58045E'],
    baseRamp: ['#395400', '#494802', '#543B07', '#58281E', '#5A0C29', '#480234', '#340038'],
    tones: {
      background: '#E4EACC',
      surface: '#CDD3B3',
      card: '#F9FBF2',
      field: '#D9DFC0',
      textSecondary: '#616451',
      textMuted: '#7B7F67',
      accent: '#521B51',
      scrim: '#240F24',
      mediaScrim: '#0E0A0D',
      track: '#CCD2B0',
      targetless: '#707557',
      accentSoft: '#D5DDB4',
      accentSelected: '#DDE4BF',
      tick: '#4A2549',
      gaugeEmpty: '#DAE0C3',
      gaugeDark: '#6B4769',
      gaugeLight: '#AFB68B',
      pageUnder: '#DAE1C0',
      statusHit: '#6D2073',
      backPanel: '#160E16',
    },
  },
  {
    id: 'dawn',
    name: 'Dawn',
    change: 'Night indigo rising to coral',
    ramp: ['#4241A8', '#6B3DA8', '#8E32A7', '#AE3689', '#CF2C67', '#D53E51', '#DC4B33'],
    textRamp: ['#4241A8', '#6B3DA8', '#8E32A7', '#AD3589', '#C31D5E', '#C12842', '#C02F17'],
    faceRamp: ['#322C91', '#572791', '#781791', '#961C74', '#B60254', '#BC223E', '#C3321A'],
    baseRamp: ['#1D1266', '#3A0F67', '#550068', '#6E0654', '#87003C', '#900F2A', '#961F0B'],
    tones: {
      background: '#F9DFD3',
      surface: '#E3C8BA',
      card: '#FFF8F5',
      field: '#EED4C6',
      textSecondary: '#6E5D54',
      textMuted: '#8B776C',
      accent: '#312B73',
      scrim: '#15152E',
      mediaScrim: '#0A0B0F',
      track: '#E3C6B8',
      targetless: '#876A5C',
      accentSoft: '#F0CEBE',
      accentSelected: '#F7D7C8',
      tick: '#2F2E5F',
      gaugeEmpty: '#EFD5C9',
      gaugeDark: '#4F4F7F',
      gaugeLight: '#CCA896',
      pageUnder: '#F1D5C7',
      statusHit: '#BE2D14',
      backPanel: '#10111A',
    },
  },
  {
    id: 'tea',
    name: 'Tea',
    change: 'Pale gold steeping to amber',
    ramp: ['#A67B01', '#A46E00', '#A16000', '#985100', '#8E4208', '#7C3812', '#6B2D16'],
    textRamp: ['#876400', '#906000', '#995B00', '#985100', '#8E4208', '#7C3812', '#6B2D16'],
    faceRamp: ['#886400', '#8A5B00', '#854F00', '#7C4100', '#733200', '#642600', '#561A02'],
    baseRamp: ['#654A00', '#654200', '#603700', '#562B00', '#4C1F00', '#3E1400', '#300900'],
    tones: {
      background: '#F5EABE',
      surface: '#DFD3A3',
      card: '#FDFAED',
      field: '#EADEB1',
      textSecondary: '#696451',
      textMuted: '#877E5A',
      accent: '#2B4828',
      scrim: '#0F1C0E',
      mediaScrim: '#0A0C09',
      track: '#DED1A0',
      targetless: '#7A7254',
      accentSoft: '#EBDBA0',
      accentSelected: '#F2E3AC',
      tick: '#283B25',
      gaugeEmpty: '#EBE0B5',
      gaugeDark: '#485B46',
      gaugeLight: '#C2B170',
      pageUnder: '#EDE0B0',
      statusHit: '#6B2D16',
      backPanel: '#0E130E',
    },
  },
  {
    id: 'ink',
    name: 'Ink',
    change: 'Grey wash building to black',
    ramp: ['#7D7D7D', '#696969', '#555555', '#444444', '#333333', '#232323', '#141414'],
    textRamp: ['#656565', '#656565', '#555555', '#444444', '#333333', '#232323', '#141414'],
    faceRamp: ['#696969', '#555555', '#424242', '#313131', '#222222', '#131313', '#060606'],
    baseRamp: ['#4D4D4D', '#3A3A3A', '#292929', '#191919', '#0B0B0B', '#070707', '#070707'],
    tones: {
      background: '#E3E3E3',
      surface: '#CCCCCC',
      card: '#FAFAFA',
      field: '#D7D7D7',
      textSecondary: '#5F5F5F',
      textMuted: '#797979',
      accent: '#1B1B1B',
      scrim: '#181818',
      mediaScrim: '#0B0B0B',
      track: '#CACACA',
      targetless: '#717171',
      accentSoft: '#D4D4D4',
      accentSelected: '#DCDCDC',
      tick: '#353535',
      gaugeEmpty: '#D9D9D9',
      gaugeDark: '#555555',
      gaugeLight: '#B1B1B1',
      pageUnder: '#D9D9D9',
      statusHit: '#141414',
      backPanel: '#121212',
    },
  },
];
