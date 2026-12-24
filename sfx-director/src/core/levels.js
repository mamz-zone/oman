/** The three working levels. `perMinute` is a ceiling for the planner, not a target. */
export const LEVELS = {
  simple: { perMinute: 8, maxLayers: 1, music: "none", gainOffset: -5, finish: 0, framesPerWindow: 50, windowSeconds: 90 },
  medium: { perMinute: 14, maxLayers: 2, music: "single", gainOffset: -2, finish: 0.6, framesPerWindow: 75, windowSeconds: 60 },
  pro: { perMinute: 24, maxLayers: 4, music: "sections", gainOffset: 0, finish: 1, framesPerWindow: 110, windowSeconds: 40, heroLayers: true, takes: 2 },
};

export const CATEGORIES = ["whoosh", "impact", "riser", "ui", "pop", "glitch", "foley", "ambience", "sub", "stinger"];

/** Which moment of the sound belongs on the event: its start, its loudest hit, or its end. */
export const SYNC = ["start", "peak", "end"];
