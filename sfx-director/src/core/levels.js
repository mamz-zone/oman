/** The three working levels. `perMinute` is a ceiling for the planner, not a target. */
export const LEVELS = {
  simple: { perMinute: 9, maxLayers: 1, music: "none", tracks: 2, gainOffset: -4, framesPerWindow: 50, windowSeconds: 90 },
  medium: { perMinute: 18, maxLayers: 2, music: "single", tracks: 3, gainOffset: -1, framesPerWindow: 70, windowSeconds: 75 },
  pro: { perMinute: 36, maxLayers: 3, music: "sections", tracks: 5, gainOffset: 0, framesPerWindow: 90, windowSeconds: 60 },
};

export const STYLES = ["auto", "ads", "social", "cinematic", "documentary"];

export const CATEGORIES = ["whoosh", "impact", "riser", "ui", "pop", "glitch", "foley", "ambience", "sub", "stinger"];

/** Which moment of the sound belongs on the event: its start, its loudest hit, or its end. */
export const SYNC = ["start", "peak", "end"];
