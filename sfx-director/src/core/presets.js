/** Ready-made effect chains. Names live in i18n under `preset.<id>`. */
export const PRESETS = {
  none: { group: "basic", fx: {} },
  punch: { group: "impact", fx: { punch: 0.7, comp: 0.35, eq: [4, -2, 0, 2, 1], drive: 0.12 } },
  deepHit: { group: "impact", fx: { pitch: -5, eq: [8, 1, -3, -2, -3], drive: 0.2, reverb: 0.18, reverbSize: 0.6 } },
  trailer: { group: "impact", fx: { pitch: -3, eq: [6, 0, -1, 1, 2], comp: 0.5, drive: 0.28, reverb: 0.34, reverbSize: 0.85, width: 1.4 } },
  tension: { group: "impact", fx: { pitch: -7, highCut: 4200, eq: [5, 2, -2, 0, 0], reverb: 0.42, reverbSize: 0.95, chorus: 0.2 } },
  crispClick: { group: "ui", fx: { lowCut: 260, eq: [0, -3, 0, 4, 5], punch: 0.6 } },
  softUi: { group: "ui", fx: { lowCut: 160, highCut: 9000, eq: [0, 0, 1, -2, -3], punch: -0.35, reverb: 0.1, reverbSize: 0.25 } },
  glassUi: { group: "ui", fx: { lowCut: 700, eq: [0, 0, -1, 3, 6], reverb: 0.2, reverbSize: 0.4, delay: 0.12, delayTime: 0.11, delayFeedback: 0.25 } },
  airWhoosh: { group: "motion", fx: { lowCut: 220, eq: [0, -2, 0, 2, 6], width: 1.6, reverb: 0.12, reverbSize: 0.4 } },
  fastWhoosh: { group: "motion", fx: { speed: 1.5, eq: [2, 0, 0, 3, 3], punch: 0.3, width: 1.4 } },
  heavyWhoosh: { group: "motion", fx: { pitch: -4, eq: [6, 2, 0, 0, 1], drive: 0.15, width: 1.3, reverb: 0.15 } },
  riser: { group: "motion", fx: { sweep: { type: "lowpass", from: 350, to: 18000 }, width: 1.4, reverb: 0.2, reverbSize: 0.6 } },
  suckOut: { group: "motion", fx: { sweep: { type: "lowpass", from: 18000, to: 250 }, reverb: 0.15 } },
  hall: { group: "space", fx: { reverb: 0.5, reverbSize: 0.85, width: 1.3 } },
  room: { group: "space", fx: { reverb: 0.22, reverbSize: 0.2 } },
  distant: { group: "space", fx: { lowCut: 180, highCut: 3200, reverb: 0.55, reverbSize: 0.7, punch: -0.4 } },
  echo: { group: "space", fx: { delay: 0.45, delayTime: 0.3, delayFeedback: 0.5, highCut: 9000 } },
  dreamy: { group: "space", fx: { chorus: 0.6, reverb: 0.45, reverbSize: 0.9, highCut: 8000, width: 1.7 } },
  phone: { group: "character", fx: { lowCut: 420, highCut: 3300, drive: 0.35, width: 0, eq: [0, 0, 5, 0, 0] } },
  underwater: { group: "character", fx: { highCut: 480, chorus: 0.5, reverb: 0.3, reverbSize: 0.7 } },
  behindWall: { group: "character", fx: { highCut: 650, eq: [3, 0, 0, 0, 0], width: 0.6 } },
  lofi: { group: "character", fx: { lowCut: 120, highCut: 6500, crush: 0.25, drive: 0.25, width: 0.7 } },
  glitch: { group: "character", fx: { crush: 0.65, delay: 0.3, delayTime: 0.06, delayFeedback: 0.55, drive: 0.2 } },
  slowMotion: { group: "character", fx: { pitch: -6, speed: 0.6, highCut: 5500, reverb: 0.3, reverbSize: 0.8 } },
  underVoice: { group: "mix", fx: { eq: [0, -2, -6, -5, 0], comp: 0.25 } },
  warmMusic: { group: "mix", fx: { eq: [2, 2, -1, -2, -1], drive: 0.06, comp: 0.2 } },
  brightMusic: { group: "mix", fx: { eq: [1, -2, 0, 2, 4], comp: 0.25, width: 1.2 } },
};

export const PRESET_IDS = Object.keys(PRESETS);
export const PRESET_GROUPS = ["basic", "impact", "ui", "motion", "space", "character", "mix"];
export const presetFx = (id) => (PRESETS[id] || PRESETS.none).fx;
