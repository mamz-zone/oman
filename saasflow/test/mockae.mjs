// A small After Effects object model + expression evaluator, good enough to run the
// SaaSFlow host script and every expression it writes. Not a renderer.
//
// Deliberately strict where After Effects is strict:
//  - property references inside a top-level group become invalid after that group changes
//  - expression results must have the property's dimension
//  - expression cycles are reported

export const PropertyType = { PROPERTY: 6212, NAMED_GROUP: 6213, INDEXED_GROUP: 6214 };
export const PropertyValueType = {
  NO_VALUE: 6412, ThreeD_SPATIAL: 6413, ThreeD: 6414, TwoD_SPATIAL: 6415, TwoD: 6416, OneD: 6417,
  COLOR: 6418, CUSTOM_VALUE: 6419, MARKER: 6420, LAYER_INDEX: 6421, MASK_INDEX: 6422, SHAPE: 6423, TEXT_DOCUMENT: 6424
};
export const KeyframeInterpolationType = { LINEAR: 6612, BEZIER: 6613, HOLD: 6614 };
export const MaskMode = { NONE: 6812, ADD: 6813, SUBTRACT: 6814, INTERSECT: 6815, LIGHTEN: 6816, DARKEN: 6817, DIFFERENCE: 6818 };
export const ParagraphJustification = { LEFT_JUSTIFY: 7413, RIGHT_JUSTIFY: 7414, CENTER_JUSTIFY: 7415 };

export class Shape {
  constructor() { this.vertices = []; this.inTangents = []; this.outTangents = []; this.closed = true; }
}
export class KeyframeEase {
  constructor(speed, influence) {
    if (!isFinite(speed) || !isFinite(influence)) { throw new Error('KeyframeEase: bad numbers'); }
    if (influence < 0.1 || influence > 100) { throw new Error('KeyframeEase: influence out of range ' + influence); }
    this.speed = speed; this.influence = influence;
  }
}
export class TextDocument {
  constructor(text) {
    this.text = String(text); this.fontSize = 72; this.applyFill = true; this.fillColor = [1, 1, 1];
    this.justification = ParagraphJustification.LEFT_JUSTIFY; this.font = 'Inter';
  }
}
export class SolidSource {}
export class FileSource {}
export const BlendingMode = { NORMAL: 5212, DISSOLVE: 5213, DARKEN: 5214, MULTIPLY: 5215, COLOR_BURN: 5216, LINEAR_BURN: 5217, ADD: 5218, LIGHTEN: 5219,
  SCREEN: 5220, COLOR_DODGE: 5221, LINEAR_DODGE: 5222, OVERLAY: 5223, SOFT_LIGHT: 5224, HARD_LIGHT: 5225, DIFFERENCE: 5226, HUE: 5227, SATURATION: 5228, COLOR: 5229, LUMINOSITY: 5230 };
export const LightType = { PARALLEL: 4412, SPOT: 4413, POINT: 4414, AMBIENT: 4415 };
export const AutoOrientType = { NO_AUTO_ORIENT: 4212, ALONG_PATH: 4213, CAMERA_OR_POINT_OF_INTEREST: 4214, CHARACTERS_TOWARD_CAMERA: 4215 };
export const TrackMatteType = { NO_TRACK_MATTE: 5012, ALPHA: 5013, ALPHA_INVERTED: 5014, LUMA: 5015, LUMA_INVERTED: 5016 };
export class MarkerValue { constructor(comment) { this.comment = String(comment || ''); this.duration = 0; this.protectedRegion = false; this.label = 0; } }

const clone = (v) => (Array.isArray(v) ? v.map(clone) : (v instanceof Shape ? cloneShape(v) : (v instanceof TextDocument ? Object.assign(new TextDocument(v.text), v) : v)));
function cloneShape(s) { const n = new Shape(); n.vertices = clone(s.vertices); n.inTangents = clone(s.inTangents); n.outTangents = clone(s.outTangents); n.closed = s.closed; return n; }
// a parameter whose expressions see another unit than scripts (escale: expression units per script unit).
// After Effects 2027 does this with Fill's Opacity: 0-1 to scripts (maxValue 1), 0-100 to expressions
const escOf = (leaf) => (leaf && leaf._def && leaf._def.escale) || 1;
const sc = (v, k) => (typeof v === 'number' ? v * k : (Array.isArray(v) ? v.map((x) => sc(x, k)) : v));
const toE = (leaf, v) => (escOf(leaf) === 1 ? v : sc(v, escOf(leaf)));
const fromE = (leaf, v) => (escOf(leaf) === 1 ? v : sc(v, 1 / escOf(leaf)));

// ---------------------------------------------------------------------------
// property definitions
// ---------------------------------------------------------------------------
// leaf: { mn, name, dims: 1|2|3|4|'shape'|'text'|'layer'|'mask', value, spatial, max, noExpr, escale, trap }
// (trap: a parameter host code must leave alone; an expression on it, or a value below its maximum, is logged)
// group: { mn, name, kids: [...], indexed, add: (mn) => def }
const L1 = (mn, name, value, o) => Object.assign({ mn, name, dims: 1, value }, o || {});
const L2 = (mn, name, value, o) => Object.assign({ mn, name, dims: 2, value }, o || {});
const L3 = (mn, name, value, o) => Object.assign({ mn, name, dims: 3, value }, o || {});
const L4 = (mn, name, value, o) => Object.assign({ mn, name, dims: 4, value }, o || {});

const FX = {
  'ADBE Slider Control': ['Slider Control', [L1('ADBE Slider Control-0001', 'Slider', 0)]],
  'ADBE Checkbox Control': ['Checkbox Control', [L1('ADBE Checkbox Control-0001', 'Checkbox', 0)]],
  'ADBE Color Control': ['Color Control', [L4('ADBE Color Control-0001', 'Color', [1, 0, 0, 1])]],
  'ADBE Angle Control': ['Angle Control', [L1('ADBE Angle Control-0001', 'Angle', 0)]],
  'ADBE Point Control': ['Point Control', [L2('ADBE Point Control-0001', 'Point', [0, 0], { spatial: true })]],
  'ADBE Layer Control': ['Layer Control', [{ mn: 'ADBE Layer Control-0001', name: 'Layer', dims: 'layer', value: 0 }]],
  'ADBE Dropdown Control': ['Dropdown Menu Control', [L1('ADBE Dropdown Control-0001', 'Menu', 1, { dropdown: true })]],
  'ADBE Gaussian Blur 2': ['Gaussian Blur', [L1('ADBE Gaussian Blur 2-0001', 'Blurriness', 0), L1('ADBE Gaussian Blur 2-0002', 'Blur Dimensions', 1), L1('ADBE Gaussian Blur 2-0003', 'Repeat Edge Pixels', 0)]],
  'ADBE Box Blur2': ['Fast Box Blur', [L1('ADBE Box Blur2-0001', 'Blur Radius', 0, { min: 0 }), L1('ADBE Box Blur2-0002', 'Iterations', 1, { min: 1, maxv: 50 }), L1('ADBE Box Blur2-0003', 'Blur Dimensions', 1, { popup: 3 }), L1('ADBE Box Blur2-0004', 'Repeat Edge Pixels', 0)]],
  'ADBE Drop Shadow': ['Drop Shadow', [L4('ADBE Drop Shadow-0001', 'Shadow Color', [0, 0, 0, 1]), L1('ADBE Drop Shadow-0002', 'Opacity', 127.5, { max: 255 }),
    L1('ADBE Drop Shadow-0003', 'Direction', 135), L1('ADBE Drop Shadow-0004', 'Distance', 5), L1('ADBE Drop Shadow-0005', 'Softness', 0), L1('ADBE Drop Shadow-0006', 'Shadow Only', 0)]],
  'ADBE Fill': ['Fill', [{ mn: 'ADBE Fill-0001', name: 'Fill Mask', dims: 'mask', value: 0 }, L1('ADBE Fill-0007', 'All Masks', 0), L4('ADBE Fill-0002', 'Color', [1, 0, 0, 1]),
    L1('ADBE Fill-0006', 'Invert', 0), L1('ADBE Fill-0003', 'Horizontal Feather', 0), L1('ADBE Fill-0004', 'Vertical Feather', 0),
    // Opacity: the opacity of everything the layer shows once filled (not how much colour is laid on), 0-1 to
    // scripts and 0-100 to expressions (self check 2.0.6)
    L1('ADBE Fill-0005', 'Opacity', 1, { max: 1, escale: 100, trap: 'Fill Opacity fades all the layer shows' })]],
  'ADBE Ramp': ['Gradient Ramp', [L2('ADBE Ramp-0001', 'Start of Ramp', [0, 0], { spatial: true }), L4('ADBE Ramp-0002', 'Start Color', [0, 0, 0, 1]),
    L2('ADBE Ramp-0003', 'End of Ramp', [100, 100], { spatial: true }), L4('ADBE Ramp-0004', 'End Color', [1, 1, 1, 1]), L1('ADBE Ramp-0005', 'Ramp Shape', 1),
    L1('ADBE Ramp-0006', 'Ramp Scatter', 0), L1('ADBE Ramp-0007', 'Blend With Original', 0, { max: 100 })]],
  'ADBE Mosaic': ['Mosaic', [L1('ADBE Mosaic-0001', 'Horizontal Blocks', 10, { min: 1, maxv: 4000 }), L1('ADBE Mosaic-0002', 'Vertical Blocks', 10, { min: 1, maxv: 4000 }),
    L1('ADBE Mosaic-0003', 'Sharp Colors', 0)]],
  'ADBE Wave Warp': ['Wave Warp', [L1('ADBE Wave Warp-0001', 'Wave Type', 1, { popup: 9 }), L1('ADBE Wave Warp-0002', 'Wave Height', 10), L1('ADBE Wave Warp-0003', 'Wave Width', 40, { min: 1 }),
    L1('ADBE Wave Warp-0004', 'Direction', 90), L1('ADBE Wave Warp-0005', 'Wave Speed', 1), L1('ADBE Wave Warp-0006', 'Pinning', 1, { popup: 7 }), L1('ADBE Wave Warp-0007', 'Phase', 0),
    L1('ADBE Wave Warp-0008', 'Antialiasing (Best Quality)', 1, { popup: 3 })]],
  'CC Light Sweep': ['CC Light Sweep', [L2('CC Light Sweep-0001', 'Center', [0, 0], { spatial: true }), L1('CC Light Sweep-0002', 'Direction', -35),
    L1('CC Light Sweep-0003', 'Shape', 2, { popup: 3 }), L1('CC Light Sweep-0004', 'Width', 50, { min: 0 }), L1('CC Light Sweep-0005', 'Sweep Intensity', 50),
    L1('CC Light Sweep-0006', 'Edge Intensity', 100), L1('CC Light Sweep-0007', 'Edge Thickness', 1), L4('CC Light Sweep-0008', 'Light Color', [1, 1, 1, 1]),
    L1('CC Light Sweep-0009', 'Light Reception', 1, { popup: 3 })]],
  'ADBE Set Matte3': ['Set Matte', [{ mn: 'ADBE Set Matte3-0001', name: 'Take Matte From Layer', dims: 'layer', value: 0 }, L1('ADBE Set Matte3-0002', 'Use For Matte', 4),
    L1('ADBE Set Matte3-0003', 'Invert Matte', 0), L1('ADBE Set Matte3-0004', 'If Layer Sizes Differ', 1), L1('ADBE Set Matte3-0005', 'Composite Matte with Original', 1), L1('ADBE Set Matte3-0006', 'Premultiply Matte Layer', 1)]],
  // ---- 2.0
  'ADBE Glo2': ['Glow', [L1('ADBE Glo2-0001', 'Glow Based On', 2, { popup: 2 }), L1('ADBE Glo2-0002', 'Glow Threshold', 60, { max: 100 }), L1('ADBE Glo2-0003', 'Glow Radius', 10, { min: 0 }),
    L1('ADBE Glo2-0004', 'Glow Intensity', 1, { min: 0 }), L1('ADBE Glo2-0005', 'Composite Original', 2, { popup: 3 }), L1('ADBE Glo2-0006', 'Glow Operation', 3, { popup: 26 }),
    L1('ADBE Glo2-0007', 'Glow Colors', 1, { popup: 3 }), L1('ADBE Glo2-0008', 'Color Looping', 3, { popup: 4 }), L1('ADBE Glo2-0009', 'Color Loops', 1, { min: 0 }),
    L1('ADBE Glo2-0010', 'Color Phase', 0), L1('ADBE Glo2-0011', 'A & B Midpoint', 0.5, { max: 1 }), L4('ADBE Glo2-0012', 'Color A', [1, 1, 1, 1]), L4('ADBE Glo2-0013', 'Color B', [0, 0, 0, 1]),
    L1('ADBE Glo2-0014', 'Glow Dimensions', 1, { popup: 3 })]],
  'ADBE Geometry2': ['Transform', [L2('ADBE Geometry2-0001', 'Anchor Point', [960, 540], { spatial: true }), L2('ADBE Geometry2-0002', 'Position', [960, 540], { spatial: true }),
    L1('ADBE Geometry2-0011', 'Uniform Scale', 1), L1('ADBE Geometry2-0003', 'Scale Height', 100), L1('ADBE Geometry2-0004', 'Scale Width', 100), L1('ADBE Geometry2-0005', 'Skew', 0),
    L1('ADBE Geometry2-0006', 'Skew Axis', 0), L1('ADBE Geometry2-0007', 'Rotation', 0), L1('ADBE Geometry2-0008', 'Opacity', 100, { max: 100 }),
    L1('ADBE Geometry2-0009', "Use Composition's Shutter Angle", 1), L1('ADBE Geometry2-0010', 'Shutter Angle', 0, { min: 0, maxv: 360 }), L1('ADBE Geometry2-0012', 'Sampling', 1, { popup: 2 })]],
  'ADBE Motion Blur': ['Directional Blur', [L1('ADBE Motion Blur-0001', 'Direction', 0), L1('ADBE Motion Blur-0002', 'Blur Length', 0, { min: 0 })]],
  'ADBE Radial Blur': ['Radial Blur', [L1('ADBE Radial Blur-0001', 'Amount', 10, { min: 0 }), L2('ADBE Radial Blur-0002', 'Center', [960, 540], { spatial: true }), L1('ADBE Radial Blur-0003', 'Type', 1, { popup: 2 }),
    L1('ADBE Radial Blur-0004', 'Antialiasing (Best Quality)', 1, { popup: 2 })]],
  'CC Radial Fast Blur': ['CC Radial Fast Blur', [L2('CC Radial Fast Blur-0001', 'Center', [960, 540], { spatial: true }), L1('CC Radial Fast Blur-0002', 'Amount', 50, { min: 0 }), L1('CC Radial Fast Blur-0003', 'Zoom', 1, { popup: 3 })]],
  'ADBE Channel Blur': ['Channel Blur', [L1('ADBE Channel Blur-0001', 'Red Blurriness', 0, { min: 0 }), L1('ADBE Channel Blur-0002', 'Green Blurriness', 0, { min: 0 }), L1('ADBE Channel Blur-0003', 'Blue Blurriness', 0, { min: 0 }),
    L1('ADBE Channel Blur-0004', 'Alpha Blurriness', 0, { min: 0 }), L1('ADBE Channel Blur-0005', 'Edge Behavior', 0), L1('ADBE Channel Blur-0006', 'Blur Dimensions', 1, { popup: 3 })]],
  'ADBE Optics Compensation': ['Optics Compensation', [L1('ADBE Optics Compensation-0001', 'Field Of View (FOV)', 0, { min: 0, maxv: 180 }), L1('ADBE Optics Compensation-0002', 'Reverse Lens Distortion', 0),
    L1('ADBE Optics Compensation-0003', 'FOV Orientation', 1, { popup: 3 }), L2('ADBE Optics Compensation-0004', 'View Center', [960, 540], { spatial: true }),
    L1('ADBE Optics Compensation-0005', 'Optimal Pixels (Invalidates Reversal)', 0), L1('ADBE Optics Compensation-0006', 'Resize', 1, { popup: 4 })]],
  'ADBE Lens Flare': ['Lens Flare', [L2('ADBE Lens Flare-0001', 'Flare Center', [960, 540], { spatial: true }), L1('ADBE Lens Flare-0002', 'Flare Brightness', 100, { min: 0, maxv: 300 }),
    L1('ADBE Lens Flare-0003', 'Lens Type', 1, { popup: 3 }), L1('ADBE Lens Flare-0004', 'Blend With Original', 0, { max: 100 })]],
  'CC Light Rays': ['CC Light Rays', [L1('CC Light Rays-0001', 'Intensity', 100, { min: 0 }), L2('CC Light Rays-0002', 'Center', [960, 540], { spatial: true }), L1('CC Light Rays-0003', 'Radius', 40, { min: 0 }),
    L1('CC Light Rays-0004', 'Warp Softness', 50, { min: 0 }), L1('CC Light Rays-0005', 'Shape', 1, { popup: 2 }), L1('CC Light Rays-0006', 'Direction', 0), L1('CC Light Rays-0007', 'Color from Source', 1),
    L1('CC Light Rays-0008', 'Allow Brightening', 1), L4('CC Light Rays-0009', 'Color', [1, 1, 1, 1]), L1('CC Light Rays-0010', 'Transfer Mode', 1, { popup: 5 })]],
  'ADBE Tint': ['Tint', [L4('ADBE Tint-0001', 'Map Black To', [0, 0, 0, 1]), L4('ADBE Tint-0002', 'Map White To', [1, 1, 1, 1]), L1('ADBE Tint-0003', 'Amount to Tint', 100, { max: 100 })]],
  'ADBE Tritone': ['Tritone', [L4('ADBE Tritone-0001', 'Highlights', [1, 1, 1, 1]), L4('ADBE Tritone-0002', 'Midtones', [0.5, 0.4, 0.3, 1]), L4('ADBE Tritone-0003', 'Shadows', [0, 0, 0, 1]),
    L1('ADBE Tritone-0004', 'Blend With Original', 0, { max: 100 })]],
  // match names as After Effects exports them: not in panel order
  'CC Toner': ['CC Toner', [L1('CC Toner-0005', 'Tones', 2, { popup: 4 }), L4('CC Toner-0001', 'Highlights', [1, 1, 1, 1]), L4('CC Toner-0006', 'Brights', [0.75, 0.75, 0.75, 1]),
    L4('CC Toner-0002', 'Midtones', [0.5, 0.5, 0.5, 1]), L4('CC Toner-0007', 'Darktones', [0.25, 0.25, 0.25, 1]), L4('CC Toner-0003', 'Shadows', [0, 0, 0, 1]),
    L1('CC Toner-0004', 'Blend w. Original', 0, { max: 100 })]],
  'CC Composite': ['CC Composite', [L1('CC Composite-0001', 'Opacity', 100, { max: 100 }), L1('CC Composite-0002', 'Composite Original', 1, { popup: 20 }), L1('CC Composite-0003', 'RGB Only', 0)]],
  'ADBE Noise': ['Noise', [L1('ADBE Noise-0001', 'Amount of Noise', 0, { max: 100 }), L1('ADBE Noise-0002', 'Noise Type', 1), L1('ADBE Noise-0003', 'Clipping', 1)]],
  'ADBE Posterize': ['Posterize', [L1('ADBE Posterize-0001', 'Level', 6, { min: 2, maxv: 255 })]],
  'ADBE Color Balance (HLS)': ['Color Balance (HLS)', [L1('ADBE Color Balance (HLS)-0001', 'Hue', 0), L1('ADBE Color Balance (HLS)-0002', 'Lightness', 0, { min: -100, maxv: 100 }),
    L1('ADBE Color Balance (HLS)-0003', 'Saturation', 0, { min: -100, maxv: 100 })]],
  'ADBE Leave Color': ['Leave Color', [L1('ADBE Leave Color-0001', 'Amount to Decolor', 0, { max: 100 }), L4('ADBE Leave Color-0002', 'Color To Leave', [1, 0, 0, 1]), L1('ADBE Leave Color-0003', 'Tolerance', 20, { max: 100 }),
    L1('ADBE Leave Color-0004', 'Edge Softness', 0, { max: 100 }), L1('ADBE Leave Color-0005', 'Match colors', 1, { popup: 2 })]],
  'ADBE 4ColorGradient': ['4-Color Gradient', [{ mn: 'ADBE 4ColorGradient-0013', name: 'Positions & Colors', dims: 'topic', value: 0 }, L2('ADBE 4ColorGradient-0001', 'Point 1', [192, 108], { spatial: true }), L4('ADBE 4ColorGradient-0002', 'Color 1', [1, 1, 0, 1]),
    L2('ADBE 4ColorGradient-0003', 'Point 2', [1728, 108], { spatial: true }), L4('ADBE 4ColorGradient-0004', 'Color 2', [0, 1, 0, 1]), L2('ADBE 4ColorGradient-0005', 'Point 3', [192, 972], { spatial: true }),
    L4('ADBE 4ColorGradient-0006', 'Color 3', [1, 0, 1, 1]), L2('ADBE 4ColorGradient-0007', 'Point 4', [1728, 972], { spatial: true }), L4('ADBE 4ColorGradient-0008', 'Color 4', [0, 0, 1, 1]),
    { mn: 'ADBE 4ColorGradient-0014', name: '', dims: 'topic', value: 0 },
    L1('ADBE 4ColorGradient-0009', 'Blend', 100, { min: 0 }), L1('ADBE 4ColorGradient-0010', 'Jitter', 0, { min: 0 }), L1('ADBE 4ColorGradient-0011', 'Opacity', 100, { max: 100 }),
    L1('ADBE 4ColorGradient-0012', 'Blending Mode', 1, { popup: 20 })]],
  'ADBE Bevel Alpha': ['Bevel Alpha', [L1('ADBE Bevel Alpha-0001', 'Edge Thickness', 2, { min: 0 }), L1('ADBE Bevel Alpha-0002', 'Light Angle', -60), L4('ADBE Bevel Alpha-0003', 'Light Color', [1, 1, 1, 1]),
    L1('ADBE Bevel Alpha-0004', 'Light Intensity', 0.4, { max: 1 })]],
  'ADBE Bulge': ['Bulge', [L1('ADBE Bulge-0001', 'Horizontal Radius', 50, { min: 0 }), L1('ADBE Bulge-0002', 'Vertical Radius', 50, { min: 0 }), L2('ADBE Bulge-0003', 'Bulge Center', [960, 540], { spatial: true }),
    L1('ADBE Bulge-0004', 'Bulge Height', 1, { min: -4, maxv: 4 }), L1('ADBE Bulge-0005', 'Taper Radius', 0, { min: 0 }), L1('ADBE Bulge-0006', 'Antialiasing (Best Qual Only)', 1, { popup: 2 }), L1('ADBE Bulge-0007', 'Pinning', 0)]],
  'ADBE Twirl': ['Twirl', [L1('ADBE Twirl-0001', 'Angle', 0), L1('ADBE Twirl-0002', 'Twirl Radius', 30, { min: 0, maxv: 100 }), L2('ADBE Twirl-0003', 'Twirl Center', [960, 540], { spatial: true })]],
  'ADBE Ripple': ['Ripple', [L1('ADBE Ripple-0001', 'Radius', 50, { min: 0, maxv: 100 }), L2('ADBE Ripple-0002', 'Center of Ripple', [960, 540], { spatial: true }), L1('ADBE Ripple-0003', 'Type of Conversion', 1, { popup: 2 }),
    L1('ADBE Ripple-0004', 'Wave Speed', 1), L1('ADBE Ripple-0005', 'Wave Width', 40, { min: 0 }), L1('ADBE Ripple-0006', 'Wave Height', 20, { min: 0 }), L1('ADBE Ripple-0007', 'Ripple Phase', 0)]],
  'CC Lens': ['CC Lens', [L2('CC Lens-0001', 'Center', [960, 540], { spatial: true }), L1('CC Lens-0002', 'Size', 50, { min: 0 }), L1('CC Lens-0003', 'Convergence', 0)]],
  'CC Kaleida': ['CC Kaleida', [L2('CC Kaleida-0001', 'Center', [960, 540], { spatial: true }), L1('CC Kaleida-0002', 'Size', 40, { min: 0 }), L1('CC Kaleida-0003', 'Mirroring', 1, { popup: 9 }),
    L1('CC Kaleida-0004', 'Rotation', 0), L1('CC Kaleida-0005', 'Floating Center', 0)]],
  'ADBE Polar Coordinates': ['Polar Coordinates', [L1('ADBE Polar Coordinates-0001', 'Interpolation', 0, { max: 100 }), L1('ADBE Polar Coordinates-0002', 'Type of Conversion', 1, { popup: 2 })]],
  'ADBE Turbulent Displace': ['Turbulent Displace', [L1('ADBE Turbulent Displace-0001', 'Displacement', 1, { popup: 9 }), L1('ADBE Turbulent Displace-0002', 'Amount', 50),
    L1('ADBE Turbulent Displace-0003', 'Size', 100, { min: 2 }), L2('ADBE Turbulent Displace-0004', 'Offset (Turbulence)', [960, 540], { spatial: true }),
    L1('ADBE Turbulent Displace-0005', 'Complexity', 1, { min: 1, maxv: 10 }), L1('ADBE Turbulent Displace-0006', 'Evolution', 0)]],
  'ADBE Mirror': ['Mirror', [L2('ADBE Mirror-0001', 'Reflection Center', [960, 540], { spatial: true }), L1('ADBE Mirror-0002', 'Reflection Angle', 0)]],
  'ADBE Echo': ['Echo', [L1('ADBE Echo-0001', 'Echo Time (seconds)', -0.033), L1('ADBE Echo-0002', 'Number Of Echoes', 1, { min: 0 }), L1('ADBE Echo-0003', 'Starting Intensity', 1, { min: 0, maxv: 1 }),
    L1('ADBE Echo-0004', 'Decay', 1, { min: 0, maxv: 1 }), L1('ADBE Echo-0005', 'Echo Operator', 1, { popup: 7 })]],
  'ADBE Posterize Time': ['Posterize Time', [L1('ADBE Posterize Time-0001', 'Frame Rate', 12, { min: 0.1 })]],
  'ADBE Grow Bounds': ['Grow Bounds', [L1('ADBE Grow Bounds-0001', 'Number of Pixels', 0, { min: 0 })]],
  'ADBE Venetian Blinds': ['Venetian Blinds', [L1('ADBE Venetian Blinds-0001', 'Transition Completion', 0, { max: 100 }), L1('ADBE Venetian Blinds-0002', 'Direction', 0),
    L1('ADBE Venetian Blinds-0003', 'Width', 10, { min: 1 }), L1('ADBE Venetian Blinds-0004', 'Feather', 0, { min: 0 })]],
  'ADBE Linear Wipe': ['Linear Wipe', [L1('ADBE Linear Wipe-0001', 'Transition Completion', 0, { max: 100 }), L1('ADBE Linear Wipe-0002', 'Wipe Angle', 90), L1('ADBE Linear Wipe-0003', 'Feather', 0, { min: 0 })]],
  'ADBE Radial Wipe': ['Radial Wipe', [L1('ADBE Radial Wipe-0001', 'Transition Completion', 0, { max: 100 }), L1('ADBE Radial Wipe-0002', 'Start Angle', 0),
    L2('ADBE Radial Wipe-0003', 'Wipe Center', [960, 540], { spatial: true }), L1('ADBE Radial Wipe-0004', 'Wipe', 1, { popup: 3 }), L1('ADBE Radial Wipe-0005', 'Feather', 0, { min: 0 })]],
  'ADBE Block Dissolve': ['Block Dissolve', [L1('ADBE Block Dissolve-0001', 'Transition Completion', 0, { max: 100 }), L1('ADBE Block Dissolve-0002', 'Block Width', 10, { min: 1 }),
    L1('ADBE Block Dissolve-0003', 'Block Height', 10, { min: 1 }), L1('ADBE Block Dissolve-0004', 'Feather', 0, { min: 0 }), L1('ADBE Block Dissolve-0005', 'Soft Edges (Best Quality)', 1)]],
  'CC Page Turn': ['CC Page Turn', [L1('CC Page Turn-0001', 'Controls', 6, { popup: 6 }), L2('CC Page Turn-0002', 'Fold Position', [960, 540], { spatial: true }), L1('CC Page Turn-0003', 'Fold Direction', 0),
    L1('CC Page Turn-0004', 'Fold Radius', 50, { min: 4, maxv: 1000 }), L1('CC Page Turn-0005', 'Light Direction', 0), L1('CC Page Turn-0006', 'Render', 1, { popup: 3 }),
    { mn: 'CC Page Turn-0007', name: 'Back Page', dims: 'layer', value: 0 }, L1('CC Page Turn-0008', 'Back Opacity', 50, { max: 100 }), L4('CC Page Turn-0009', 'Paper Color', [1, 1, 1, 1])]],
  'ADBE Corner Pin': ['Corner Pin', [L2('ADBE Corner Pin-0001', 'Upper Left', [0, 0], { spatial: true }), L2('ADBE Corner Pin-0002', 'Upper Right', [100, 0], { spatial: true }),
    L2('ADBE Corner Pin-0003', 'Lower Left', [0, 100], { spatial: true }), L2('ADBE Corner Pin-0004', 'Lower Right', [100, 100], { spatial: true })]],
  'ADBE Tile': ['Motion Tile', [L2('ADBE Tile-0001', 'Tile Center', [960, 540], { spatial: true }), L1('ADBE Tile-0002', 'Tile Width', 100, { min: 0 }), L1('ADBE Tile-0003', 'Tile Height', 100, { min: 0 }),
    L1('ADBE Tile-0004', 'Output Width', 100, { min: 0 }), L1('ADBE Tile-0005', 'Output Height', 100, { min: 0 }), L1('ADBE Tile-0006', 'Mirror Edges', 0), L1('ADBE Tile-0007', 'Phase', 0),
    L1('ADBE Tile-0008', 'Horizontal Phase Shift', 0)]],
  'ADBE Offset': ['Offset', [L2('ADBE Offset-0001', 'Shift Center To', [960, 540], { spatial: true }), L1('ADBE Offset-0002', 'Blend With Original', 0, { max: 100 })]],
  'ADBE Minimax': ['Minimax', [L1('ADBE Minimax-0001', 'Operation', 2, { popup: 4 }), L1('ADBE Minimax-0002', 'Radius', 0, { min: 0 }), L1('ADBE Minimax-0003', 'Channel', 1, { popup: 6 }),
    L1('ADBE Minimax-0004', 'Direction', 1, { popup: 3 }), L1('ADBE Minimax-0005', "Don't Shrink Edges", 0)]],
  'ADBE CHANNEL MIXER': ['Channel Mixer', ['Red-Red', 'Red-Green', 'Red-Blue', 'Red-Const', 'Green-Red', 'Green-Green', 'Green-Blue', 'Green-Const',
    'Blue-Red', 'Blue-Green', 'Blue-Blue', 'Blue-Const'].map((n, i) => L1('ADBE CHANNEL MIXER-' + String(i + 1).padStart(4, '0'), n, [0, 5, 10].includes(i) ? 100 : 0, { min: -200, maxv: 200 }))
    .concat([L1('ADBE CHANNEL MIXER-0013', 'Monochrome', 0)])],
  'ADBE Brightness & Contrast 2': ['Brightness & Contrast', [L1('ADBE Brightness & Contrast 2-0001', 'Brightness', 0, { min: -150, maxv: 150 }),
    L1('ADBE Brightness & Contrast 2-0002', 'Contrast', 0, { min: -100, maxv: 100 }), L1('ADBE Brightness & Contrast 2-0003', 'Use Legacy (supports HDR)', 0)]],
  // 3D Camera Tracker and Warp Stabilizer keep most settings inside topic groups, as in After Effects
  'ADBE 3D Tracker': ['3D Camera Tracker', [L1('ADBE 3D Tracker-0001', 'Shot Type', 1, { popup: 3 }), L1('ADBE 3D Tracker-0002', 'Horizontal Angle of View', 40, { min: 1, maxv: 179 }),
    L1('ADBE 3D Tracker-0003', 'Render Track Points', 0), L1('ADBE 3D Tracker-0004', 'Track Point Size', 100, { min: 1, maxv: 1000 }),
    { mn: 'ADBE 3D Tracker-0005', name: 'Advanced', kids: [L1('ADBE 3D Tracker-0006', 'Solve Method', 1, { popup: 4 }), L1('ADBE 3D Tracker-0007', 'Detailed Analysis', 0),
      L1('ADBE 3D Tracker-0008', 'Auto-delete Points Across Time', 0)] }]],
  'ADBE SubspaceStabilizer': ['Warp Stabilizer', [
    { mn: 'ADBE SubspaceStabilizer-0010', name: 'Stabilization', kids: [L1('ADBE SubspaceStabilizer-0001', 'Result', 1, { popup: 2 }),
      L1('ADBE SubspaceStabilizer-0002', 'Smoothness', 50, { min: 0, maxv: 1000 }), L1('ADBE SubspaceStabilizer-0003', 'Method', 4, { popup: 4 })] },
    { mn: 'ADBE SubspaceStabilizer-0011', name: 'Borders', kids: [L1('ADBE SubspaceStabilizer-0004', 'Framing', 3, { popup: 4 }),
      { mn: 'ADBE SubspaceStabilizer-0012', name: 'Auto-scale', kids: [L1('ADBE SubspaceStabilizer-0005', 'Maximum Scale', 150, { min: 100, maxv: 1000 })] },
      L1('ADBE SubspaceStabilizer-0006', 'Additional Scale', 100, { min: 1, maxv: 1000 })] },
    { mn: 'ADBE SubspaceStabilizer-0013', name: 'Advanced', kids: [L1('ADBE SubspaceStabilizer-0007', 'Detailed Analysis', 0)] }]],
  'ADBE Aud Reverb': ['Reverb', [L1('ADBE Aud Reverb-0001', 'Reverb Time (milliseconds)', 100, { min: 1, maxv: 5000 }), L1('ADBE Aud Reverb-0002', 'Diffusion', 75, { max: 100 }),
    L1('ADBE Aud Reverb-0003', 'Decay', 25, { max: 100 }), L1('ADBE Aud Reverb-0004', 'Brightness', 10, { max: 100 }), L1('ADBE Aud Reverb-0005', 'Dry Out', 90, { max: 100 }),
    L1('ADBE Aud Reverb-0006', 'Wet Out', 10, { max: 100 })]],
  'ADBE Aud Delay': ['Delay', [L1('ADBE Aud Delay-0001', 'Delay Time (milliseconds)', 500, { min: 1, maxv: 10000 }), L1('ADBE Aud Delay-0002', 'Delay Amount', 50, { max: 100 }),
    L1('ADBE Aud Delay-0003', 'Feedback', 50, { max: 100 }), L1('ADBE Aud Delay-0004', 'Dry Out', 75, { max: 100 }), L1('ADBE Aud Delay-0005', 'Wet Out', 75, { max: 100 })]],
  'ADBE Aud HiLo': ['High-Low Pass', [L1('ADBE Aud HiLo-0001', 'Filter Options', 1, { popup: 2 }), L1('ADBE Aud HiLo-0002', 'Cutoff Frequency', 2000, { min: 1, maxv: 22050 }),
    L1('ADBE Aud HiLo-0003', 'Dry Out', 0, { max: 100 }), L1('ADBE Aud HiLo-0004', 'Wet Out', 100, { max: 100 })]],
  'ADBE Aud BT': ['Bass & Treble', [L1('ADBE Aud BT-0001', 'Bass', 0, { min: -100, maxv: 100 }), L1('ADBE Aud BT-0002', 'Treble', 0, { min: -100, maxv: 100 })]],
  'ADBE Aud Reverse': ['Backwards', [L1('ADBE Aud Reverse-0001', 'Swap Channels', 0)]],
  'ADBE Aud Stereo Mixer': ['Stereo Mixer', [L1('ADBE Aud Stereo Mixer-0001', 'Left Level', 100, { min: 0, maxv: 10000 }), L1('ADBE Aud Stereo Mixer-0002', 'Right Level', 100, { min: 0, maxv: 10000 }),
    L1('ADBE Aud Stereo Mixer-0003', 'Left Pan', -100, { min: -100, maxv: 100 }), L1('ADBE Aud Stereo Mixer-0004', 'Right Pan', 100, { min: -100, maxv: 100 }), L1('ADBE Aud Stereo Mixer-0005', 'Invert Phase', 0)]],
  'ADBE Aud Flange': ['Flange & Chorus', [L1('ADBE Aud Flange-0001', 'Voice Separation Time (ms)', 2, { min: 0.1, maxv: 200 }), L1('ADBE Aud Flange-0002', 'Voices', 1, { min: 1, maxv: 8 }),
    L1('ADBE Aud Flange-0003', 'Modulation Rate', 0.4, { min: 0, maxv: 20 }), L1('ADBE Aud Flange-0004', 'Modulation Depth', 50, { max: 100 }), L1('ADBE Aud Flange-0005', 'Voice Phase Change', 0, { max: 100 }),
    L1('ADBE Aud Flange-0006', 'Invert Phase', 0), L1('ADBE Aud Flange-0007', 'Stereo Voices', 0), L1('ADBE Aud Flange-0008', 'Dry Out', 50, { max: 100 }), L1('ADBE Aud Flange-0009', 'Wet Out', 50, { max: 100 })]],
  'ADBE Aud Modulator': ['Modulator', [L1('ADBE Aud Modulator-0001', 'Modulation Type', 1, { popup: 2 }), L1('ADBE Aud Modulator-0002', 'Modulation Rate', 10, { min: 0.01, maxv: 100 }),
    L1('ADBE Aud Modulator-0003', 'Modulation Depth', 2, { max: 100 }), L1('ADBE Aud Modulator-0004', 'Amplitude Modulation', 0, { max: 100 })]],
  'ADBE Aud Tone': ['Tone', [L1('ADBE Aud Tone-0001', 'Waveform options', 1, { popup: 4 }), L1('ADBE Aud Tone-0002', 'Frequency 1', 440, { min: 1, maxv: 22050 }),
    L1('ADBE Aud Tone-0003', 'Frequency 2', 493.88, { min: 1, maxv: 22050 }), L1('ADBE Aud Tone-0004', 'Frequency 3', 587.33, { min: 1, maxv: 22050 }),
    L1('ADBE Aud Tone-0005', 'Frequency 4', 659.26, { min: 1, maxv: 22050 }), L1('ADBE Aud Tone-0006', 'Frequency 5', 784, { min: 1, maxv: 22050 }), L1('ADBE Aud Tone-0007', 'Level', 20, { max: 100 })]],
  'ADBE AudWave': ['Audio Waveform', [{ mn: 'ADBE AudWave-0001', name: 'Audio Layer', dims: 'layer', value: 0 }, L2('ADBE AudWave-0002', 'Start Point', [480, 540], { spatial: true }),
    L2('ADBE AudWave-0003', 'End Point', [1440, 540], { spatial: true }), { mn: 'ADBE AudWave-0004', name: 'Path', dims: 'mask', value: 0 }, L1('ADBE AudWave-0005', 'Displayed Samples', 200, { min: 1 }),
    L1('ADBE AudWave-0006', 'Maximum Height', 100, { min: 0 }), L1('ADBE AudWave-0007', 'Audio Duration (milliseconds)', 200, { min: 1 }), L1('ADBE AudWave-0008', 'Audio Offset (milliseconds)', 0),
    L1('ADBE AudWave-0009', 'Thickness', 2, { min: 0 }), L1('ADBE AudWave-0010', 'Softness', 30, { max: 100 }), L1('ADBE AudWave-0011', 'Random Seed (Analog)', 10),
    L4('ADBE AudWave-0012', 'Inside Color', [1, 1, 1, 1]), L4('ADBE AudWave-0013', 'Outside Color', [0, 0, 1, 1]), L1('ADBE AudWave-0014', 'Waveform Options', 1, { popup: 3 }),
    L1('ADBE AudWave-0015', 'Display Options', 2, { popup: 3 }), L1('ADBE AudWave-0016', 'Composite On Original', 0)]],
  'ADBE AudSpect': ['Audio Spectrum', [{ mn: 'ADBE AudSpect-0001', name: 'Audio Layer', dims: 'layer', value: 0 }, L2('ADBE AudSpect-0002', 'Start Point', [480, 540], { spatial: true }),
    L2('ADBE AudSpect-0003', 'End Point', [1440, 540], { spatial: true }), { mn: 'ADBE AudSpect-0004', name: 'Path', dims: 'mask', value: 0 }, L1('ADBE AudSpect-0005', 'Use Polar Path', 0),
    L1('ADBE AudSpect-0006', 'Start Frequency', 20, { min: 1 }), L1('ADBE AudSpect-0007', 'End Frequency', 800, { min: 1 }), L1('ADBE AudSpect-0008', 'Frequency bands', 64, { min: 1, maxv: 4096 }),
    L1('ADBE AudSpect-0009', 'Maximum Height', 4000, { min: 0 }), L1('ADBE AudSpect-0010', 'Audio Duration (milliseconds)', 90, { min: 1 }), L1('ADBE AudSpect-0011', 'Audio Offset (milliseconds)', 0),
    L1('ADBE AudSpect-0012', 'Thickness', 3, { min: 0 }), L1('ADBE AudSpect-0013', 'Softness', 50, { max: 100 }), L4('ADBE AudSpect-0014', 'Inside Color', [1, 1, 1, 1]),
    L4('ADBE AudSpect-0015', 'Outside Color', [0, 0, 1, 1]), L1('ADBE AudSpect-0016', 'Blend Overlapping Colors', 1), L1('ADBE AudSpect-0017', 'Hue Interpolation', 0),
    L1('ADBE AudSpect-0018', 'Dynamic Hue Phase', 0), L1('ADBE AudSpect-0019', 'Color Symmetry', 0), L1('ADBE AudSpect-0020', 'Display Options', 1, { popup: 3 }),
    L1('ADBE AudSpect-0021', 'Side Options', 1, { popup: 3 }), L1('ADBE AudSpect-0022', 'Duration Averaging', 0), L1('ADBE AudSpect-0023', 'Composite On Original', 0)]]
};
// effects whose parameter match names were read from files After Effects exported; for every other
// effect the match names above are only our guess, so host code must not rely on them (see strictFx)
const FX_VERIFIED = new Set(['ADBE Gaussian Blur 2', 'ADBE Drop Shadow', 'ADBE Fill', 'ADBE Ramp', 'ADBE Set Matte3', 'ADBE Geometry2',
  'ADBE Motion Blur', 'ADBE Bulge', 'ADBE Tile', 'ADBE Corner Pin', 'ADBE Brightness & Contrast 2', 'CC Toner', 'ADBE Tint',
  'ADBE Tritone', 'ADBE Venetian Blinds', 'ADBE Linear Wipe', 'ADBE Radial Wipe', 'ADBE Echo', 'ADBE Fractal Noise',
  'ADBE Slider Control', 'ADBE Checkbox Control', 'ADBE Color Control', 'ADBE Angle Control', 'ADBE Point Control',
  'ADBE Layer Control', 'ADBE Dropdown Control']);
// units: { matchName: { max, value, escale } } overrides a parameter's units in one mock (createAE opts.units)
function fxDef(mn, units) {
  const f = FX[mn];
  if (!f) { return null; }
  return { mn, name: f[0], kids: f[1].map((k) => Object.assign({}, k, (units && units[k.mn]) || {})), effect: true, unverified: !FX_VERIFIED.has(mn) };
}
const isMN = (k) => typeof k === 'string' && /-\d{4}$/.test(k);
const MASK_ATOM = () => ({
  mn: 'ADBE Mask Atom', name: 'Mask', mask: true,
  kids: [{ mn: 'ADBE Mask Shape', name: 'Mask Path', dims: 'shape', value: new Shape() }, L2('ADBE Mask Feather', 'Mask Feather', [0, 0]),
    L1('ADBE Mask Opacity', 'Mask Opacity', 100), L1('ADBE Mask Offset', 'Mask Expansion', 0)]
});
const TEXT_ANIM_PROPS = {
  'ADBE Text Position 3D': () => L3('ADBE Text Position 3D', 'Position', [0, 0, 0]),
  'ADBE Text Scale 3D': () => L3('ADBE Text Scale 3D', 'Scale', [100, 100, 100]),
  'ADBE Text Rotation': () => L1('ADBE Text Rotation', 'Rotation', 0),
  'ADBE Text Opacity': () => L1('ADBE Text Opacity', 'Opacity', 100),
  'ADBE Text Blur': () => L2('ADBE Text Blur', 'Blur', [0, 0]),
  'ADBE Text Tracking Amount': () => L1('ADBE Text Tracking Amount', 'Tracking Amount', 0),
  'ADBE Text Fill Color': () => L4('ADBE Text Fill Color', 'Fill Color', [1, 0, 0, 1]),
  'ADBE Text Anchor Point 3D': () => L3('ADBE Text Anchor Point 3D', 'Anchor Point', [0, 0, 0]),
  'ADBE Text Rotation X': () => L1('ADBE Text Rotation X', 'X Rotation', 0, { perChar3D: true }),
  'ADBE Text Rotation Y': () => L1('ADBE Text Rotation Y', 'Y Rotation', 0, { perChar3D: true }),
  'ADBE Text Skew': () => L1('ADBE Text Skew', 'Skew', 0),
  'ADBE Text Skew Axis': () => L1('ADBE Text Skew Axis', 'Skew Axis', 0),
  'ADBE Text Character Offset': () => L1('ADBE Text Character Offset', 'Character Offset', 0),
  'ADBE Text Stroke Color': () => L4('ADBE Text Stroke Color', 'Stroke Color', [1, 0, 0, 1]),
  'ADBE Text Stroke Width': () => L1('ADBE Text Stroke Width', 'Stroke Width', 0),
  'ADBE Text Line Spacing': () => L2('ADBE Text Line Spacing', 'Line Spacing', [0, 0])
};
const SELECTOR = (mn) => {
  if (mn === 'ADBE Text Expressible Selector') {
    return { mn, name: 'Expression Selector', kids: [L1('ADBE Text Range Type2', 'Based On', 1), L3('ADBE Text Expressible Amount', 'Amount', [100, 100, 100], { selector: true })] };
  }
  if (mn === 'ADBE Text Selector') {
    return { mn, name: 'Range Selector', kids: [L1('ADBE Text Percent Start', 'Start', 0), L1('ADBE Text Percent End', 'End', 100)] };
  }
  return null;
};
const TEXT_ANIMATOR = () => ({
  mn: 'ADBE Text Animator', name: 'Animator',
  kids: [{ mn: 'ADBE Text Selectors', name: 'Selectors', indexed: true, kids: [Object.assign(SELECTOR('ADBE Text Selector'), { name: 'Range Selector 1' })], add: SELECTOR },
    { mn: 'ADBE Text Animator Properties', name: 'Properties', indexed: true, kids: [], add: (mn) => (TEXT_ANIM_PROPS[mn] ? TEXT_ANIM_PROPS[mn]() : null) }]
});
const VECTOR_ITEMS = {
  'ADBE Vector Group': () => ({
    mn: 'ADBE Vector Group', name: 'Group',
    kids: [{ mn: 'ADBE Vectors Group', name: 'Contents', indexed: true, kids: [], add: vectorItem },
      { mn: 'ADBE Vector Transform Group', name: 'Transform', kids: [L2('ADBE Vector Anchor', 'Anchor Point', [0, 0]), L2('ADBE Vector Position', 'Position', [0, 0]),
        L2('ADBE Vector Scale', 'Scale', [100, 100]), L1('ADBE Vector Skew', 'Skew', 0), L1('ADBE Vector Skew Axis', 'Skew Axis', 0), L1('ADBE Vector Rotation', 'Rotation', 0),
        L1('ADBE Vector Group Opacity', 'Opacity', 100)] }]
  }),
  'ADBE Vector Shape - Group': () => ({ mn: 'ADBE Vector Shape - Group', name: 'Path', kids: [L1('ADBE Vector Shape Direction', 'Shape Direction', 1), { mn: 'ADBE Vector Shape', name: 'Path', dims: 'shape', value: new Shape() }] }),
  'ADBE Vector Shape - Ellipse': () => ({ mn: 'ADBE Vector Shape - Ellipse', name: 'Ellipse Path', kids: [L2('ADBE Vector Ellipse Size', 'Size', [100, 100]), L2('ADBE Vector Ellipse Position', 'Position', [0, 0])] }),
  'ADBE Vector Shape - Rect': () => ({ mn: 'ADBE Vector Shape - Rect', name: 'Rectangle Path', kids: [L2('ADBE Vector Rect Size', 'Size', [100, 100]), L2('ADBE Vector Rect Position', 'Position', [0, 0]), L1('ADBE Vector Rect Roundness', 'Roundness', 0)] }),
  'ADBE Vector Graphic - Fill': () => ({ mn: 'ADBE Vector Graphic - Fill', name: 'Fill', kids: [L4('ADBE Vector Fill Color', 'Color', [1, 0, 0, 1]), L1('ADBE Vector Fill Opacity', 'Opacity', 100)] }),
  'ADBE Vector Filter - Trim': () => ({ mn: 'ADBE Vector Filter - Trim', name: 'Trim Paths', kids: [L1('ADBE Vector Trim Start', 'Start', 0, { min: 0, maxv: 100 }),
    L1('ADBE Vector Trim End', 'End', 100, { min: 0, maxv: 100 }), L1('ADBE Vector Trim Offset', 'Offset', 0), L1('ADBE Vector Trim Type', 'Trim Multiple Shapes', 1, { popup: 2 })] }),
  'ADBE Vector Graphic - Stroke': () => ({ mn: 'ADBE Vector Graphic - Stroke', name: 'Stroke', kids: [L4('ADBE Vector Stroke Color', 'Color', [1, 1, 1, 1]), L1('ADBE Vector Stroke Opacity', 'Opacity', 100),
    L1('ADBE Vector Stroke Width', 'Stroke Width', 2), L1('ADBE Vector Stroke Line Cap', 'Line Cap', 1), L1('ADBE Vector Stroke Line Join', 'Line Join', 1),
    { mn: 'ADBE Vector Stroke Dashes', name: 'Dashes', indexed: true, kids: [], add: (mn) => (STROKE_DASH[mn] ? STROKE_DASH[mn]() : null) }] }),
  'ADBE Vector Filter - Repeater': () => ({ mn: 'ADBE Vector Filter - Repeater', name: 'Repeater', kids: [L1('ADBE Vector Repeater Copies', 'Copies', 3, { min: 0 }),
    L1('ADBE Vector Repeater Offset', 'Offset', 0), L1('ADBE Vector Repeater Order', 'Composite', 1, { popup: 2 }),
    { mn: 'ADBE Vector Repeater Transform', name: 'Transform', kids: [L2('ADBE Vector Repeater Anchor', 'Anchor Point', [0, 0]), L2('ADBE Vector Repeater Position', 'Position', [100, 0]),
      L2('ADBE Vector Repeater Scale', 'Scale', [100, 100]), L1('ADBE Vector Repeater Rotation', 'Rotation', 0), L1('ADBE Vector Repeater Opacity 1', 'Start Opacity', 100),
      L1('ADBE Vector Repeater Opacity 2', 'End Opacity', 100)] }] }),
  'ADBE Vector Shape - Star': () => ({ mn: 'ADBE Vector Shape - Star', name: 'Polystar Path', kids: [L1('ADBE Vector Star Type', 'Type', 1, { popup: 2 }), L1('ADBE Vector Star Points', 'Points', 5, { min: 3 }),
    L2('ADBE Vector Star Position', 'Position', [0, 0]), L1('ADBE Vector Star Rotation', 'Rotation', 0), L1('ADBE Vector Star Inner Radius', 'Inner Radius', 50, { min: 0 }),
    L1('ADBE Vector Star Outer Radius', 'Outer Radius', 100, { min: 0 }), L1('ADBE Vector Star Inner Roundess', 'Inner Roundness', 0), L1('ADBE Vector Star Outer Roundess', 'Outer Roundness', 0)] }),
  'ADBE Vector Filter - RC': () => ({ mn: 'ADBE Vector Filter - RC', name: 'Round Corners', kids: [L1('ADBE Vector RoundCorner Radius', 'Radius', 10, { min: 0 })] }),
  'ADBE Vector Filter - Zigzag': () => ({ mn: 'ADBE Vector Filter - Zigzag', name: 'Zig Zag', kids: [L1('ADBE Vector Zigzag Size', 'Size', 10), L1('ADBE Vector Zigzag Detail', 'Ridges per segment', 5, { min: 0 }),
    L1('ADBE Vector Zigzag Points', 'Points', 1, { popup: 2 })] })
};
const STROKE_DASH = {
  'ADBE Vector Stroke Dash 1': () => L1('ADBE Vector Stroke Dash 1', 'Dash', 10, { min: 0 }),
  'ADBE Vector Stroke Gap 1': () => L1('ADBE Vector Stroke Gap 1', 'Gap', 10, { min: 0 }),
  'ADBE Vector Stroke Offset': () => L1('ADBE Vector Stroke Offset', 'Offset', 0)
};
function vectorItem(mn) { return VECTOR_ITEMS[mn] ? VECTOR_ITEMS[mn]() : null; }

function transformDef(is3D) {
  const z = is3D;
  return {
    mn: 'ADBE Transform Group', name: 'Transform',
    kids: [
      Object.assign(z ? L3('ADBE Anchor Point', 'Anchor Point', [0, 0, 0]) : L2('ADBE Anchor Point', 'Anchor Point', [0, 0]), { spatial: true }),
      Object.assign(z ? L3('ADBE Position', 'Position', [0, 0, 0]) : L2('ADBE Position', 'Position', [0, 0]), { spatial: true, position: true }),
      L1('ADBE Position_0', 'X Position', 0, { posDim: 0 }), L1('ADBE Position_1', 'Y Position', 0, { posDim: 1 }), L1('ADBE Position_2', 'Z Position', 0, { posDim: 2 }),
      z ? L3('ADBE Scale', 'Scale', [100, 100, 100]) : L2('ADBE Scale', 'Scale', [100, 100]),
      L3('ADBE Orientation', 'Orientation', [0, 0, 0]), L1('ADBE Rotate X', 'X Rotation', 0), L1('ADBE Rotate Y', 'Y Rotation', 0), L1('ADBE Rotate Z', 'Rotation', 0),
      L1('ADBE Opacity', 'Opacity', 100)
    ]
  };
}

// ---------------------------------------------------------------------------
// runtime
// ---------------------------------------------------------------------------
export function createAE(opts = {}) {
  const log = { exprSet: [], undo: 0, maxUndoDepth: 0, guessedMN: [], traps: [] };
  const strict = { fx: false };
  // createAtCTI: new layers start at the playhead; noAME: Media Encoder is missing; frameAsync: saveFrameToPng writes nothing
  // viewerStays: openInViewer leaves the active comp as it was; noScriptTrackers: a script cannot add a tracker
  // (only After Effects' own Track Motion command makes one)
  // aeSelect: as After Effects does, a new layer is the only selected one, and a layer that is deselected
  // loses its selected properties and keys (2.1.0's check on Windows). aeInvalidate: objects a command
  // replaces become invalid (precompose moving layers, exportAsMotionGraphicsTemplate renewing the comp)
  // sampleImage: null leaves layers without sampleImage (the check's probes then read an error, as before); a
  // function (layer, point, radius, postEffect, time) => [r, g, b, a] stands in for After Effects' pixels
  const prefs = { createAtCTI: false, noAME: false, frameAsync: false, stopRender: false, viewerStays: false, noScriptTrackers: false, aeSelect: false, aeInvalidate: false, sampleImage: null, refuseSet: null };
  let cmdBusy = false;
  let nextId = 1;
  const evalStack = [];

  class Prop {
    constructor(def, parent, layer) {
      this._def = def; this._parent = parent; this._layer = layer; this._name = def.name; this.matchName = def.mn; this._invalid = false;
    }
    _chk() { if (this._invalid) { throw new Error('Object is invalid (' + this.matchName + ')'); } if (this._layer && this._layer._removed) { throw new Error('Object is invalid (layer removed)'); } }
    get name() { this._chk(); return this._name; }
    set name(v) { this._chk(); this._name = String(v); }
    get parentProperty() { this._chk(); return this._parent; }
    get propertyIndex() { this._chk(); return this._parent ? this._parent._kids.indexOf(this) + 1 : 0; }
    get propertyDepth() { this._chk(); let d = 0, p = this; while (p._parent) { d++; p = p._parent; } return d; }
    propertyGroup(n = 1) {
      this._chk();
      let p = this;
      for (let i = 0; i < n; i++) { p = p._parent; if (!p) { throw new Error('propertyGroup: above the layer'); } }
      return p._parent ? p : this._layer;
    }
    _topGroup() { let p = this; while (p._parent && p._parent._parent) { p = p._parent; } return p; }
    _invalidateSubtree() { this._invalid = true; if (this._kids) { for (const k of this._kids) { k._invalidateSubtree(); } } }
    moveTo(n) {
      this._chk();
      const par = this._parent;
      if (!par || !par._def.indexed) { throw new Error('moveTo: ' + this.matchName + ' is not in an indexed group'); }
      const a = par._kids, i = a.indexOf(this);
      if (!Number.isInteger(n) || n < 1 || n > a.length) { throw new Error('moveTo: index out of range ' + n); }
      a.splice(i, 1); a.splice(n - 1, 0, this);
      const top = this._topGroup();
      for (const k of top._kids) { k._invalidateSubtree(); }
      revalidate(top);
    }
    remove() {
      this._chk();
      const top = this._topGroup();
      const a = this._parent._kids;
      a.splice(a.indexOf(this), 1);
      this._invalidateSubtree();
      if (top !== this) { for (const k of top._kids) { k._invalidateSubtree(); } }
      revalidate(top);
    }
    // a selected property is one of its layer's selectedProperties (After Effects keeps them per layer)
    get selected() { const L = this._layer; return !!(L && L.selectedProperties && L.selectedProperties.indexOf(findSuccessor(this)) >= 0); }
    set selected(v) {
      const L = this._layer, me = findSuccessor(this);
      if (!L || !L.selectedProperties) { return; }
      const i = L.selectedProperties.indexOf(me);
      if (v && i < 0) { L.selectedProperties.push(me); }
      if (!v && i >= 0) { L.selectedProperties.splice(i, 1); }
    }
  }
  // after a structural change, the live tree is reachable again through fresh lookups:
  // we model that by handing out *new* wrapper objects; simplest equivalent: mark nodes invalid,
  // then rebuild node identities so later lookups return valid objects.
  let pseudoSeq = 1;
  function revalidate(top) {
    const fresh = (node, parent) => {
      const n = Object.create(Object.getPrototypeOf(node));
      Object.assign(n, node);
      n._invalid = false; n._parent = parent;
      if (node._kids) { n._kids = node._kids.map((k) => fresh(k, n)); }
      if (n._onRevalidate) { n._onRevalidate(node); }
      node._successor = n;
      return n;
    };
    top._kids = top._kids.map((k) => fresh(k, top));
  }

  class Group extends Prop {
    // an effect's on/off switch (fx)
    get enabled() { return this._fxOn !== false; }
    set enabled(v) { this._chk(); this._fxOn = !!v; }
    constructor(def, parent, layer) {
      super(def, parent, layer);
      this.propertyType = def.indexed ? PropertyType.INDEXED_GROUP : PropertyType.NAMED_GROUP;
      this._kids = (def.kids || []).map((k) => build(k, this, layer));
      if (def.mask) { this._maskMode = MaskMode.ADD; }
    }
    get numProperties() { this._chk(); return this._kids.length; }
    property(k) {
      this._chk();
      if (typeof k === 'number') { return this._kids[k - 1] || null; }
      // while the host runs, a guessed match name of an effect finds nothing (it may not exist in After Effects)
      if (this._def.unverified && strict.fx && isMN(k)) { log.guessedMN.push(this.matchName + ' / ' + k); return null; }
      return this._kids.find((c) => c.matchName === k) || this._kids.find((c) => c._name === k) || null;
    }
    canAddProperty(mn) { return !!(this._def.add && this._def.add(mn)); }
    addProperty(mn) {
      this._chk();
      const d = this._def.add ? this._def.add(mn) : null;
      if (!d) { throw new Error('Can not add a property with name "' + mn + '" to this PropertyGroup (' + this.matchName + ')'); }
      if (d.perChar3D && !this._layer._3dChar) { throw new Error('Can not add ' + mn + ': per-character 3D is off'); }
      const p = build(d, this, this._layer);
      this._kids.push(p);
      const top = this._topGroup();
      for (const k of top._kids) { k._invalidateSubtree(); }
      revalidate(top);
      return findSuccessor(p);
    }
    get maskMode() { this._chk(); return this._maskMode; }
    set maskMode(v) { this._chk(); if (!this._def.mask) { throw new Error('not a mask'); } this._maskMode = v; }
    get inverted() { this._chk(); return !!this._inverted; }
    set inverted(v) { this._chk(); if (!this._def.mask) { throw new Error('not a mask'); } this._inverted = !!v; }
  }
  function findSuccessor(p) { let q = p; while (q && q._successor) { q = q._successor; } return q; }

  class Leaf extends Prop {
    constructor(def, parent, layer) {
      super(def, parent, layer);
      this.propertyType = PropertyType.PROPERTY;
      this._value = clone(def.value);
      this._keys = [];
      this._expr = '';
      this._exprOn = true;
      this._selKeys = [];
      if (def.dims === 'layer') { this._ref = null; }
    }
    get propertyValueType() {
      const d = this._def.dims;
      if (d === 'shape') { return PropertyValueType.SHAPE; }
      if (d === 'text') { return PropertyValueType.TEXT_DOCUMENT; }
      if (d === 'topic') { return PropertyValueType.NO_VALUE; }
      if (d === 'layer') { return PropertyValueType.LAYER_INDEX; }
      if (d === 'mask') { return PropertyValueType.MASK_INDEX; }
      if (d === 4) { return PropertyValueType.COLOR; }
      if (d === 1) { return PropertyValueType.OneD; }
      if (d === 2) { return this._def.spatial ? PropertyValueType.TwoD_SPATIAL : PropertyValueType.TwoD; }
      return this._def.spatial ? PropertyValueType.ThreeD_SPATIAL : PropertyValueType.ThreeD;
    }
    get isSpatial() { return !!this._def.spatial; }
    get hasMax() { return this._def.max !== undefined; }
    get maxValue() { return this._def.max; }
    get hasMin() { return this._def.min !== undefined; }
    get minValue() { return this._def.min; }
    get canSetExpression() { return !this._def.noExpr && this._def.dims !== 'layer' && this._def.dims !== 'mask' && this._def.dims !== 'topic'; }
    get expression() { this._chk(); return this._expr; }
    set expression(s) {
      this._chk();
      if (!this.canSetExpression) { throw new Error('cannot set expression on ' + this.matchName); }
      this._expr = String(s);
      this._exprOn = true;
      if (this._expr) { log.exprSet.push({ prop: this, code: this._expr }); }
      if (this._expr && this._def.trap) { log.traps.push(this._def.trap + ': expression on ' + this._layer._name + ' / ' + this._parent._name); }
    }
    get expressionEnabled() { return this._exprOn; }
    get expressionError() {
      if (!this._expr || !this._exprOn) { return ''; }
      // a text selector is evaluated per character: AE checks it with a character in context
      const extra = this._def.selector ? { textIndex: 1, textTotal: 1 } : undefined;
      try { this._post(this._layer._comp.time, extra); return ''; } catch (e) { return String(e.message || e); }
    }
    set expressionEnabled(v) { this._exprOn = !!v; }
    get numKeys() { this._chk(); return this._keys.length; }
    get selectedKeys() { return this._selKeys.slice(); }
    get dims() {
      const d = this._def.dims;
      if ((this.matchName === 'ADBE Position' || this.matchName === 'ADBE Anchor Point' || this.matchName === 'ADBE Scale') && this._layer) { return this._layer.threeDLayer ? 3 : 2; }
      return d;
    }
    get dimensionsSeparated() { return !!this._sep; }
    set dimensionsSeparated(v) {
      if (!this._def.position) { throw new Error('not separable'); }
      const cur = this._static(this._layer._comp.time);
      const g = this._parent, n = this._layer.threeDLayer ? 3 : 2;
      if (v && !this._sep) {
        for (let i = 0; i < 3; i++) { g.property('ADBE Position_' + i)._value = cur[i] || 0; }
        // After Effects moves the keys to X, Y (and Z) Position, at the same times
        for (let i = 0; i < n; i++) {
          const D = g.property('ADBE Position_' + i);
          D._keys = this._keys.map((k) => ({ t: k.t, v: k.v[i] || 0, inType: k.inType, outType: k.outType, inEase: null, outEase: null }));
          D._selKeys = [];
        }
        this._keys = []; this._selKeys = [];
      } else if (!v && this._sep) {
        const X = g.property('ADBE Position_0');
        this._keys = X._keys.map((k) => ({ t: k.t, v: Array.from({ length: n }, (_, i) => g.property('ADBE Position_' + i)._static(k.t)), inType: k.inType, outType: k.outType, inEase: null, outEase: null }));
        for (let i = 0; i < 3; i++) { g.property('ADBE Position_' + i)._keys = []; }
      }
      this._sep = !!v;
    }
    _coerce(v) {
      const d = this.dims;
      if (d === 'layer' || d === 'marker') { return v; }
      if (d === 'topic') { throw new Error('setValue: ' + this.matchName + ' is a topic, not a value'); }
      if (d === 'shape') { if (!(v instanceof Shape)) { throw new Error('setValue: expected Shape'); } return cloneShape(v); }
      if (d === 'text') { return (v instanceof TextDocument) ? clone(v) : Object.assign(new TextDocument(String(v)), {}); }
      if (d === 1 || d === 'mask') { if (typeof v !== 'number' || !isFinite(v)) { throw new Error('setValue(' + this.matchName + '): expected number, got ' + JSON.stringify(v)); } rangeCheck(this, v); return v; }
      if (!Array.isArray(v)) { throw new Error('setValue(' + this.matchName + '): expected array'); }
      if (d === 4 && v.length === 3) { v = v.concat([1]); }
      if (this._isXf() && d === 2 && v.length === 3) { v = v.slice(0, 2); }
      if (this._isXf() && d === 3 && v.length === 2) { v = v.concat([this.matchName === 'ADBE Scale' ? 100 : 0]); }
      if (v.length !== d) { throw new Error('setValue(' + this.matchName + '): expected ' + d + ' values, got ' + v.length); }
      v.forEach((x) => { if (typeof x !== 'number' || !isFinite(x)) { throw new Error('setValue(' + this.matchName + '): non-finite'); } });
      return v.slice();
    }
    get value() { this._chk(); const t = this._layer._comp.time; return this._api(this._post(t), t); }
    // the scripting API hands out TextDocument objects even when an expression returns a string
    // AE scripting: Position / Anchor Point / Scale always carry three values, even on 2D layers
    _api(v, t) {
      if (this._def.dims === 'text' && typeof v === 'string') { const d = this._static(t); return Object.assign(d instanceof TextDocument ? d : new TextDocument(''), { text: v }); }
      if (this._isXf() && Array.isArray(v) && v.length === 2) { return [v[0], v[1], this.matchName === 'ADBE Scale' ? 100 : 0]; }
      return v;
    }
    _isXf() { return this.matchName === 'ADBE Position' || this.matchName === 'ADBE Anchor Point' || this.matchName === 'ADBE Scale'; }
    setValue(v) {
      this._chk();
      // a test's stand-in for a value After Effects will not set (a greyed out parameter, say): 'ignore' keeps the
      // value it had without a word, anything else true refuses it
      const refused = prefs.refuseSet ? prefs.refuseSet(this, v) : false;
      if (refused === 'ignore') { return; }
      if (refused) { throw new Error('After Effects error: ' + this.matchName + ' cannot be set to ' + JSON.stringify(v)); }
      if (this._keys.length) { throw new Error('setValue on keyframed property ' + this.matchName); }
      if (this._def.dims === 'layer') { this._ref = v > 0 ? this._layer._comp.layer(v) : null; return; }
      if (this._def.dropdown && this._items && (v < 1 || v > this._items.length)) { throw new Error('dropdown value out of range'); }
      if (this._def.posDim !== undefined) { this._value = this._coerce(v); return; }
      if (this._def.trap && typeof v === 'number' && v < this._def.max) { log.traps.push(this._def.trap + ': ' + v + ' on ' + this._layer._name + ' / ' + this._parent._name); }
      this._value = this._coerce(v);
    }
    setPropertyParameters(items) {
      this._chk();
      if (!this._def.dropdown) { throw new Error('setPropertyParameters: not a dropdown'); }
      if (!items || !items.length) { throw new Error('setPropertyParameters: empty'); }
      this._items = items.slice();
      this._value = 1;
      const fxg = this._parent;
      fxg._name = fxg._name; // AE keeps the effect, but references go stale
      // After Effects 2027: once its menu is set, the effect is a pseudo effect of its own (self check 2.0.5)
      fxg.matchName = 'Pseudo/@@sf' + (pseudoSeq++).toString(36);
      const top = this._topGroup();
      for (const k of top._kids) { k._invalidateSubtree(); }
      revalidate(top);
      return findSuccessor(this);
    }
    valueAtTime(t, pre) { this._chk(); return this._api(pre ? this._static(t) : this._post(t), t); }
    _staticRaw(t) {
      if (this._def.dims === 'layer') { return this._ref && !this._ref._removed ? this._ref.index : 0; }
      if (this.matchName === 'ADBE Position' && this._sep) {
        const g = this._parent, out = [];
        const n = this._layer.threeDLayer ? 3 : 2;
        for (let i = 0; i < n; i++) { out.push(g.property('ADBE Position_' + i)._post(t)); }
        return out;
      }
      const k = this._keys;
      if (!k.length) { return clone(this._value); }
      if (t <= k[0].t) { return clone(k[0].v); }
      if (t >= k[k.length - 1].t) { return clone(k[k.length - 1].v); }
      for (let i = 0; i < k.length - 1; i++) {
        if (t >= k[i].t && t <= k[i + 1].t) {
          if (k[i].outType === KeyframeInterpolationType.HOLD) { return clone(k[i].v); }
          const u = (t - k[i].t) / (k[i + 1].t - k[i].t);
          if (opts.easeEval && (typeof k[i].v === 'number' || Array.isArray(k[i].v))) { return this._eased(k[i], k[i + 1], t); }
          return lerp(k[i].v, k[i + 1].v, u);
        }
      }
      return clone(this._value);
    }
    _static(t) { return this._staticRaw(t); }
    // one segment with temporal ease: value = cubic bezier through (0, a), (xo, a + so*xo*dt), (1 - xi, b - si*xi*dt), (1, b)
    _eased(A, B, t) {
      const KI = KeyframeInterpolationType, dt = B.t - A.t, u = (t - A.t) / dt;
      const n = this._easeDims(), mag = n === 1 && Array.isArray(A.v);
      const ease = (side, key, avg) => {
        const lin = (side === 'out' ? key.outType : key.inType) === KI.LINEAR;
        const e = side === 'out' ? (key.outEase || []) : (key.inEase || []);
        return (i) => (lin || !e[i]) ? { s: avg, x: (lin ? 100 / 3 : 16.666666667) / 100, lin } : { s: e[i].speed, x: e[i].influence / 100 };
      };
      const curve = (y0, y3, so, xo, si, xi) => {
        const x1 = xo, x2 = 1 - xi, y1 = y0 + so * xo * dt, y2 = y3 - si * xi * dt;
        const bx = (q) => 3 * x1 * q * (1 - q) * (1 - q) + 3 * x2 * q * q * (1 - q) + q * q * q;
        let lo = 0, hi = 1, q = u;
        for (let it = 0; it < 60; it++) { const v = bx(q); if (Math.abs(v - u) < 1e-10) { break; } if (v < u) { lo = q; } else { hi = q; } q = (lo + hi) / 2; }
        return y0 * (1 - q) ** 3 + 3 * y1 * q * (1 - q) ** 2 + 3 * y2 * q * q * (1 - q) + y3 * q ** 3;
      };
      if (!mag) {
        const a = Array.isArray(A.v) ? A.v : [A.v], b = Array.isArray(B.v) ? B.v : [B.v], out = [];
        for (let i = 0; i < a.length; i++) {
          const d = n === 1 ? 0 : i, avg = (b[i] - a[i]) / dt, eo = ease('out', A, avg)(d), ei = ease('in', B, avg)(d);
          // a linear side follows the straight line between the keys
          const so = eo.lin ? avg : eo.s, si = ei.lin ? avg : ei.s;
          out.push(curve(a[i], b[i], so, eo.x, si, ei.x));
        }
        return Array.isArray(A.v) ? out : out[0];
      }
      // a motion path: distance along it follows the ease, the point is found by arc length
      const sp = !!this._def.spatial, m = Math.min(A.v.length, B.v.length);
      const p0 = A.v.slice(0, m), p3 = B.v.slice(0, m);
      const p1 = p0.map((x, i) => x + (sp && A.outS ? (A.outS[i] || 0) : 0)), p2 = p3.map((x, i) => x + (sp && B.inS ? (B.inS[i] || 0) : 0));
      const pt = (q) => p0.map((x, i) => x * (1 - q) ** 3 + 3 * p1[i] * q * (1 - q) ** 2 + 3 * p2[i] * q * q * (1 - q) + p3[i] * q ** 3);
      const N = 400, cum = [0], pts = [p0];
      for (let j = 1; j <= N; j++) { const c = pt(j / N), pr = pts[j - 1]; pts.push(c); cum.push(cum[j - 1] + Math.hypot(...c.map((x, i) => x - pr[i]))); }
      const L = cum[N];
      if (L < 1e-9) { return clone(A.v); }
      const avg = L / dt, eo = ease('out', A, avg)(0), ei = ease('in', B, avg)(0);
      const dist = Math.min(Math.max(curve(0, L, eo.lin ? avg : eo.s, eo.x, ei.lin ? avg : ei.s, ei.x), 0), L);
      let j = 1;
      while (j < N && cum[j] < dist) { j++; }
      const f = (dist - cum[j - 1]) / Math.max(cum[j] - cum[j - 1], 1e-12), c = pts[j - 1].map((x, i) => x + (pts[j][i] - x) * f);
      return A.v.length > m ? c.concat(A.v.slice(m)) : c;
    }
    _post(t, extra) {
      if (!this._expr || !this._exprOn) { return this._static(t); }
      return fromE(this, evaluate(this, t, extra));
    }
    // keyframes
    addKey(t) {
      const v = this._static(t);
      this._keys.push({ t, v, inType: KeyframeInterpolationType.LINEAR, outType: KeyframeInterpolationType.LINEAR, inEase: null, outEase: null });
      this._keys.sort((a, b) => a.t - b.t);
      return this._keys.findIndex((k) => k.t === t) + 1;
    }
    setValueAtTime(t, v) { const i = this._keys.findIndex((k) => Math.abs(k.t - t) < 1e-9); if (i >= 0) { this._keys[i].v = this._coerce(v); } else { const n = this.addKey(t); this._keys[n - 1].v = this._coerce(v); } }
    keyTime(k) { return this._key(k).t; }
    keyValue(k) { return this._api(clone(this._key(k).v), this._key(k).t); }
    setValueAtKey(k, v) { this._key(k).v = this._coerce(v); }
    _key(k) { if (k < 1 || k > this._keys.length) { throw new Error('key index out of range'); } return this._keys[k - 1]; }
    _easeDims() { const d = this.dims; return (this._def.spatial || d === 1 || d === 4) ? 1 : d; }
    keyInTemporalEase(k) { const e = this._key(k).inEase; return e ? e.slice() : Array.from({ length: this._easeDims() }, () => new KeyframeEase(0, 16.666666667)); }
    keyOutTemporalEase(k) { const e = this._key(k).outEase; return e ? e.slice() : Array.from({ length: this._easeDims() }, () => new KeyframeEase(0, 16.666666667)); }
    setTemporalEaseAtKey(k, inE, outE) {
      const n = this._easeDims();
      if (!Array.isArray(inE) || inE.length !== n || (outE && outE.length !== n)) { throw new Error('setTemporalEaseAtKey: expected ' + n + ' KeyframeEase objects'); }
      for (const e of inE.concat(outE || [])) { if (!(e instanceof KeyframeEase)) { throw new Error('setTemporalEaseAtKey: not KeyframeEase'); } }
      if (this._def.spatial) { for (const e of inE.concat(outE || [])) { if (e.speed < 0) { throw new Error('spatial ease speed must be >= 0'); } } }
      this._key(k).inEase = inE.slice(); this._key(k).outEase = (outE || inE).slice();
    }
    keyInInterpolationType(k) { return this._key(k).inType; }
    keyOutInterpolationType(k) { return this._key(k).outType; }
    setInterpolationTypeAtKey(k, a, b) { this._key(k).inType = a; this._key(k).outType = (b === undefined ? a : b); }
    setTemporalContinuousAtKey(k, b) { this._key(k).cont = !!b; }
    setTemporalAutoBezierAtKey(k, b) { this._key(k).autoBez = !!b; }
    keyTemporalContinuous(k) { return !!this._key(k).cont; }
    keyTemporalAutoBezier(k) { return !!this._key(k).autoBez; }
    setRovingAtKey(k, b) {
      if (!this._def.spatial) { throw new Error('roving needs a spatial property'); }
      if (b && (k === 1 || k === this._keys.length)) { throw new Error('the first and last keys cannot rove'); }
      this._key(k).roving = !!b;
    }
    _tan(v) { const n = Array.isArray(this._key(1).v) ? this._key(1).v.length : 2; return Array.from({ length: n }, (_, i) => (v && v[i]) || 0); }
    keyInSpatialTangent(k) { if (!this._def.spatial) { throw new Error('not a spatial property'); } return this._tan(this._key(k).inS); }
    keyOutSpatialTangent(k) { if (!this._def.spatial) { throw new Error('not a spatial property'); } return this._tan(this._key(k).outS); }
    setSpatialTangentsAtKey(k, a, b) {
      if (!this._def.spatial) { throw new Error('not a spatial property'); }
      const n = Array.isArray(this._key(k).v) ? this._key(k).v.length : 2;
      for (const x of [a, b]) { if (!Array.isArray(x) || x.length !== n || x.some((y) => typeof y !== 'number' || !isFinite(y))) { throw new Error('setSpatialTangentsAtKey: expected ' + n + ' numbers'); } }
      this._key(k).inS = a.slice(); this._key(k).outS = (b || a).slice();
    }
    keySpatialContinuous(k) { return !!this._key(k).sc; }
    keySpatialAutoBezier(k) { return !!this._key(k).sa; }
    setSpatialContinuousAtKey(k, b) { if (!this._def.spatial) { throw new Error('not a spatial property'); } this._key(k).sc = !!b; }
    setSpatialAutoBezierAtKey(k, b) { if (!this._def.spatial) { throw new Error('not a spatial property'); } this._key(k).sa = !!b; }
    keyLabel(k) { return this._key(k).label || 0; }
    setLabelAtKey(k, n) { if (!Number.isInteger(n) || n < 0 || n > 16) { throw new Error('label out of range'); } this._key(k).label = n; }
    nearestKeyIndex(t) {
      if (!this._keys.length) { throw new Error('nearestKeyIndex: no keys'); }
      let best = 0;
      this._keys.forEach((k, i) => { if (Math.abs(k.t - t) < Math.abs(this._keys[best].t - t)) { best = i; } });
      return best + 1;
    }
    keyRoving(k) { return !!this._key(k).roving; }
    removeKey(k) {
      this._chk();
      this._key(k);
      this._keys.splice(k - 1, 1);
      this._selKeys = this._selKeys.filter((x) => x !== k).map((x) => (x > k ? x - 1 : x));
    }
    keySelected(k) { this._key(k); return this._selKeys.includes(k); }
    setSelectedAtKey(k, b) { this._key(k); const i = this._selKeys.indexOf(k); if (b && i < 0) { this._selKeys.push(k); this._selKeys.sort((x, y) => x - y); } if (!b && i >= 0) { this._selKeys.splice(i, 1); } }
    setValuesAtTimes(ts, vs) { if (ts.length !== vs.length) { throw new Error('setValuesAtTimes: lengths differ'); } for (let i = 0; i < ts.length; i++) { this.setValueAtTime(ts[i], vs[i]); } }
    get isTimeVarying() { return this._keys.length > 0 || !!(this._expr && this._exprOn); }
    canAddToMotionGraphicsTemplate() { return this.canSetExpression || this._def.dims === 'text'; }
    addToMotionGraphicsTemplateAs(comp, name) {
      if (!this.canAddToMotionGraphicsTemplate(comp)) { throw new Error('addToMotionGraphicsTemplateAs: not allowed on ' + this.matchName); }
      log.egp.push({ comp, cname: comp.name, name: String(name), mn: this.matchName, layer: this._layer._name, prop: this });
      return true;
    }
  }
  // popup menus take an item number; bounded sliders refuse values outside their range (the panel clamps)
  function rangeCheck(leaf, v) {
    const d = leaf._def, where = leaf._layer._name + '/' + leaf.matchName;
    if (d.popup && (!Number.isInteger(v) || v < 1 || v > d.popup)) { throw new Error(where + ': popup value must be an integer in 1..' + d.popup + ', got ' + v); }
    if (d.min !== undefined && v < d.min - 1e-9) { throw new Error(where + ': value ' + v + ' below the minimum ' + d.min); }
    if (d.maxv !== undefined && v > d.maxv + 1e-9) { throw new Error(where + ': value ' + v + ' above the maximum ' + d.maxv); }
  }
  function lerp(a, b, u) { return Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * u) : a + (b - a) * u; }

  function build(def, parent, layer) { return def.kids ? new Group(def, parent, layer) : new Leaf(def, parent, layer); }

  // ---------------------------------------------------------------------------
  // layers & comps
  // ---------------------------------------------------------------------------
  function cloneProp(src, parent, layer) {
    let n;
    if (src._kids) {
      n = new Group(Object.assign({}, src._def, { kids: [] }), parent, layer);
      n._def = src._def; n._name = src._name; n._maskMode = src._maskMode; n._inverted = src._inverted; n.matchName = src.matchName;
      n._kids = src._kids.map((k) => cloneProp(k, n, layer));
    } else {
      n = new Leaf(src._def, parent, layer);
      n._name = src._name; n._value = clone(src._value); n._expr = src._expr; n._exprOn = src._exprOn; n._sep = src._sep; n._ref = src._ref;
      n._items = src._items ? src._items.slice() : src._items;
      n._keys = src._keys.map((k) => Object.assign({}, k, { v: clone(k.v), inEase: k.inEase ? k.inEase.slice() : null, outEase: k.outEase ? k.outEase.slice() : null }));
    }
    return n;
  }
  const TRACK_PT = () => ({ mn: 'ADBE MTracker Pt', name: 'Track Point', kids: [L2('ADBE MTracker Pt Feature Center', 'Feature Center', [0, 0], { spatial: true }),
    L2('ADBE MTracker Pt Feature Size', 'Feature Size', [40, 40]), L1('ADBE MTracker Pt Confidence', 'Confidence', 100),
    L2('ADBE MTracker Pt Attach Pt', 'Attach Point', [0, 0], { spatial: true }), L2('ADBE MTracker Pt Attach Pt Ofst', 'Attach Point Offset', [0, 0])] });
  const TRACKER = () => ({ mn: 'ADBE MTracker', name: 'Tracker', indexed: true, kids: [], add: (mn) => (mn === 'ADBE MTracker Pt' ? TRACK_PT() : null) });
  class Layer {
    constructor(comp, kind, name) {
      this._comp = comp; this._kind = kind; this._name = name;
      // 'Create Layers at Composition Start Time' off: new layers start at the playhead
      const t0 = prefs.createAtCTI ? comp.time : 0;
      this._start = t0; this._in = t0; this._out = t0 + comp.duration; this._srcDur = null;
      this.motionBlur = false;
      this._parentLayer = null; this._3d = false; this.comment = ''; this.label = 1; this.shy = false; this.enabled = true; this.guideLayer = false;
      this.selectedProperties = []; this._removed = false; this.id = nextId++;
      this.blendingMode = BlendingMode.NORMAL; this._3dChar = false; this._audio = false; this._audioOn = true;
      this._matte = null; this._matteType = TrackMatteType.NO_TRACK_MATTE;
      const is3 = kind === 'camera' || kind === 'light';
      if (is3) { this._3d = true; }
      this.autoOrient = kind === 'camera' ? AutoOrientType.CAMERA_OR_POINT_OF_INTEREST : AutoOrientType.NO_AUTO_ORIENT;
      const kids = [{ mn: 'ADBE Mask Parade', name: 'Masks', indexed: true, kids: [], add: (mn) => (mn === 'ADBE Mask Atom' ? MASK_ATOM() : null) },
        { mn: 'ADBE Effect Parade', name: 'Effects', indexed: true, kids: [], add: (mn) => (kind === 'audio' && !/^ADBE Aud /.test(mn) ? null : fxDef(mn, opts.units)) }, transformDef(is3),
        { mn: 'ADBE Marker', name: 'Marker', dims: 'marker', value: null, noExpr: true }];
      // a precomp layer can be tracked as well (its rendered frames are what the tracker reads)
      if (kind === 'footage' || kind === 'solid' || kind === 'precomp') { kids.push({ mn: 'ADBE MTrackers', name: 'Motion Trackers', indexed: true, kids: [], add: (mn) => (mn === 'ADBE MTracker' && (cmdBusy || !prefs.noScriptTrackers) ? TRACKER() : null) }); }
      if (kind === 'camera') {
        kids.push({ mn: 'ADBE Camera Options Group', name: 'Camera Options', kids: [L1('ADBE Camera Zoom', 'Zoom', 2666.7, { min: 1 }), L1('ADBE Camera Depth of Field', 'Depth of Field', 0),
          L1('ADBE Camera Focus Distance', 'Focus Distance', 2666.7, { min: 1 }), L1('ADBE Camera Aperture', 'Aperture', 25.3, { min: 0 }), L1('ADBE Camera Blur Level', 'Blur Level', 100, { min: 0 })] });
      }
      if (kind === 'light') {
        this.lightType = LightType.POINT;
        kids.push({ mn: 'ADBE Light Options Group', name: 'Light Options', kids: [L1('ADBE Light Intensity', 'Intensity', 100), L4('ADBE Light Color', 'Color', [1, 1, 1, 1]),
          L1('ADBE Light Cone Angle', 'Cone Angle', 90, { min: 0, maxv: 180 }), L1('ADBE Light Cone Feather 2', 'Cone Feather', 50, { min: 0, maxv: 100 }), L1('ADBE Casts Shadows', 'Casts Shadows', 0),
          L1('ADBE Light Shadow Darkness', 'Shadow Darkness', 100, { min: 0, maxv: 100 }), L1('ADBE Light Shadow Diffusion', 'Shadow Diffusion', 0, { min: 0 })] });
      }
      if (kind === 'text') {
        kids.push({ mn: 'ADBE Text Properties', name: 'Text', kids: [{ mn: 'ADBE Text Document', name: 'Source Text', dims: 'text', value: new TextDocument('') },
          { mn: 'ADBE Text Path Options', name: 'Path Options', kids: [{ mn: 'ADBE Text Path', name: 'Path', dims: 'mask', value: 0 }, L1('ADBE Text Reverse Path', 'Reverse Path', 0),
            L1('ADBE Text Perpendicular To Path', 'Perpendicular To Path', 1), L1('ADBE Text Force Align Path', 'Force Alignment', 0), L1('ADBE Text First Margin', 'First Margin', 0),
            L1('ADBE Text Last Margin', 'Last Margin', 0)] },
          { mn: 'ADBE Text More Options', name: 'More Options', kids: [L1('ADBE Text Anchor Point Option', 'Anchor Point Grouping', 1), L2('ADBE Text Anchor Point Align', 'Grouping Alignment', [0, 0])] },
          { mn: 'ADBE Text Animators', name: 'Animators', indexed: true, kids: [], add: (mn) => (mn === 'ADBE Text Animator' ? TEXT_ANIMATOR() : null) }] });
      }
      if (kind === 'shape') { kids.push({ mn: 'ADBE Root Vectors Group', name: 'Contents', indexed: true, kids: [], add: vectorItem }); }
      if (kind === 'camera' || kind === 'light') { kids.splice(0, 2); }
      this._root = new Group({ mn: 'ADBE Root', name: name, kids }, null, this);
    }
    _chk() { if (this._removed) { throw new Error('Object is invalid (layer removed)'); } }
    get startTime() { return this._start; }
    set startTime(v) { this._chk(); const d = v - this._start; this._start = v; this._in += d; this._out += d; }
    get inPoint() { return this._in; }
    set inPoint(v) {
      this._chk();
      if (!(v < this._out)) { throw new Error('inPoint ' + v + ' must be before outPoint ' + this._out + ' (' + this._name + ')'); }
      if (this._srcDur !== null && v < this._start - 1e-9) { throw new Error('inPoint before the start of the footage (' + this._name + ')'); }
      this._in = v;
    }
    get outPoint() { return this._out; }
    set outPoint(v) {
      this._chk();
      if (!(v > this._in)) { throw new Error('outPoint ' + v + ' must be after inPoint ' + this._in + ' (' + this._name + ')'); }
      if (this._srcDur !== null && v > this._start + this._srcDur + 1e-9) { throw new Error('outPoint past the end of the footage (' + this._name + ')'); }
      this._out = v;
    }
    get index() { this._chk(); return this._comp._layers.indexOf(this) + 1; }
    get selected() { return this._comp._selection.includes(this); }
    set selected(v) {
      const s = this._comp._selection, i = s.indexOf(this);
      if (v && i < 0) { s.push(this); }
      if (!v && i >= 0) { s.splice(i, 1); if (prefs.aeSelect) { this._dropSel(); } }
    }
    // deselected in After Effects: no selected properties or keys any more
    _dropSel() {
      this.selectedProperties = [];
      const walk = (n) => { if (n._selKeys) { n._selKeys = []; } if (n._kids) { n._kids.forEach(walk); } };
      if (this._root) { walk(this._root); }
    }
    get threeDPerChar() { return this._3dChar; }
    set threeDPerChar(v) { if (this._kind !== 'text') { throw new Error('threeDPerChar: not a text layer'); } this._3dChar = !!v; }
    get hasAudio() {
      if (this._audio) { return true; }
      const g = this._root && this._root._kids.find((k) => k.matchName === 'ADBE Effect Parade');
      return !!(g && g._kids.some((e) => e.matchName === 'ADBE Aud Tone'));
    }
    get solo() { return !!this._solo; }
    set solo(v) { this._chk(); this._solo = !!v; }
    get stretch() { return this._stretch || 100; }
    set stretch(v) {
      this._chk();
      if (!(v !== 0 && Math.abs(v) <= 9900)) { throw new Error('stretch out of range: ' + v); }
      const k = v / (this._stretch || 100), s0 = this._start;
      this._in = s0 + (this._in - s0) * k; this._out = s0 + (this._out - s0) * k;
      if (this._srcDur !== null) { this._srcDur = this._srcDur * k; }
      this._stretch = v;
    }
    get audioEnabled() { return this._audioOn; }
    set audioEnabled(v) { if (!this._audio) { throw new Error('audioEnabled: layer has no audio'); } this._audioOn = !!v; }
    get hasVideo() { return this._kind !== 'audio'; }
    _enableAudio() { this._audio = true; this._root._kids.push(build({ mn: 'ADBE Audio Group', name: 'Audio', kids: [L2('ADBE Audio Levels', 'Audio Levels', [0, 0])] }, this._root, this)); }
    get marker() { return this.property('ADBE Marker'); }
    // track mattes: AE 23+ setTrackMatte(any layer); the legacy trackMatteType uses the layer right above and hides it
    setTrackMatte(L, type) {
      this._chk();
      if (!L || type === TrackMatteType.NO_TRACK_MATTE) { this._matte = null; this._matteType = TrackMatteType.NO_TRACK_MATTE; return; }
      if (L === this) { throw new Error('setTrackMatte: a layer cannot be its own matte'); }
      if (L._comp !== this._comp) { throw new Error('setTrackMatte: the matte must be in the same comp'); }
      this._matte = L; this._matteType = type;
    }
    get trackMatteLayer() { return this._matte; }
    get hasTrackMatte() { return !!this._matte && this._matteType !== TrackMatteType.NO_TRACK_MATTE; }
    get isTrackMatte() { return this._comp._layers.some((x) => x._matte === this && x._matteType !== TrackMatteType.NO_TRACK_MATTE); }
    get trackMatteType() { return this._matteType; }
    set trackMatteType(v) {
      if (v === TrackMatteType.NO_TRACK_MATTE) { this._matte = null; this._matteType = v; return; }
      const above = this._comp._layers[this.index - 2];
      if (!above) { throw new Error('trackMatteType: no layer above'); }
      this._matte = above; this._matteType = v; above.enabled = false;
    }
    duplicate() {
      this._chk();
      const D = Object.create(Object.getPrototypeOf(this));
      for (const k of Object.keys(this)) { D[k] = this[k]; }
      D.id = nextId++; D.selectedProperties = [];
      D._root = cloneProp(this._root, null, D);
      const a = this._comp._layers;
      a.splice(a.indexOf(this), 0, D);
      return D;
    }
    get name() { this._chk(); return this._name; }
    set name(v) { this._chk(); this._name = String(v); }
    get containingComp() { return this._comp; }
    get parent() { return this._parentLayer; }
    // as in After Effects: setting parent keeps the layer where it is (offsets go into its transform);
    // setParentWithJump keeps the transform values and lets the layer jump
    set parent(v) {
      const P = v || null;
      if (P === this._parentLayer) { return; }
      const t = this._comp.time, T = this.property('ADBE Transform Group');
      const frame = (Q) => {
        if (!Q) { return { a: 0, k: 1 }; }
        const o = toWorld(Q, [0, 0, 0], t), x = toWorld(Q, [1, 0, 0], t);
        return { a: Math.atan2(x[1] - o[1], x[0] - o[0]) * 180 / Math.PI, k: Math.hypot(x[0] - o[0], x[1] - o[1]) || 1 };
      };
      const w = toWorld(this, anchorOf(this, t), t), f0 = frame(this._parentLayer), f1 = frame(P);
      this._parentLayer = P;
      const local = P ? fromWorld(P, w, t) : w;
      const pos = T.property('ADBE Position');
      if (!pos._keys.length && !pos._sep) { pos._value = this._3d ? [local[0], local[1], local[2] || 0] : [local[0], local[1]]; }
      const rz = T.property('ADBE Rotate Z');
      if (!rz._keys.length) { rz._value += f0.a - f1.a; }
      const sc = T.property('ADBE Scale');
      if (!sc._keys.length) { sc._value = sc._value.map((x, i) => (i < 2 ? x * f0.k / f1.k : x)); }
    }
    get hasParent() { return !!this._parentLayer; }
    get nullLayer() { return this._kind === 'null'; }
    get threeDLayer() { return this._3d; }
    set threeDLayer(v) {
      v = !!v;
      if (v === this._3d) { return; }
      this._3d = v;
      const t = this.property('ADBE Transform Group');
      for (const mn of ['ADBE Anchor Point', 'ADBE Position', 'ADBE Scale']) {
        const p = t.property(mn);
        const conv = (x) => (v ? [x[0], x[1], mn === 'ADBE Scale' ? 100 : 0] : [x[0], x[1]]);
        p._value = conv(p._value);
        p._keys.forEach((k) => { k.v = conv(k.v); });
      }
    }
    property(k) { this._chk(); return this._root.property(k); }
    get numProperties() { return this._root.numProperties; }
    setParentWithJump(P) { this._parentLayer = P || null; }
    moveBefore(L) { this._move(L.index - 1); }
    moveAfter(L) { this._move(L.index); }
    moveToBeginning() { this._move(0); }
    moveToEnd() { this._move(this._comp._layers.length); }
    _move(pos) {
      const a = this._comp._layers;
      const i = a.indexOf(this);
      a.splice(i, 1);
      if (pos > i) { pos--; }
      a.splice(Math.max(0, Math.min(pos, a.length)), 0, this);
    }
    remove() {
      this._chk();
      const a = this._comp._layers;
      a.splice(a.indexOf(this), 1);
      this._removed = true;
      for (const L of a) { if (L._parentLayer === this) { L._parentLayer = null; } if (L._matte === this) { L._matte = null; L._matteType = TrackMatteType.NO_TRACK_MATTE; } }
    }
    sourceRectAtTime(t) {
      this._chk();
      if (this._kind === 'text') {
        const td = this.property('ADBE Text Properties').property('ADBE Text Document')._post(t);
        const txt = typeof td === 'string' ? td : td.text;
        const fs = (typeof td === 'object' && td.fontSize) || 72;
        const lines = String(txt).split(/\r|\n|\u0003/);
        const w = Math.max(1, ...lines.map((l) => l.length)) * fs * 0.52, h = lines.length * fs * 1.2;
        const just = typeof td === 'object' ? td.justification : ParagraphJustification.LEFT_JUSTIFY;
        const left = just === ParagraphJustification.CENTER_JUSTIFY ? -w / 2 : (just === ParagraphJustification.RIGHT_JUSTIFY ? -w : 0);
        return { top: -fs * 0.8, left, width: w, height: h };
      }
      if (this._kind === 'shape') { return shapeBounds(this, t); }
      if (this._kind === 'camera' || this._kind === 'light') { return { top: 0, left: 0, width: 0, height: 0 }; }
      return { top: 0, left: 0, width: this.width, height: this.height };
    }
  }
  class AVLayer extends Layer {
    constructor(comp, kind, name, w, h) { super(comp, kind, name); this.width = w; this.height = h; this.adjustmentLayer = false; this.source = null; }
    // as in After Effects: `layer instanceof AVLayer` is false for text and shape layers
    static [Symbol.hasInstance](o) {
      const plain = Function.prototype[Symbol.hasInstance];
      if (this !== AVLayer) { return plain.call(this, o); }
      return plain.call(AVLayer, o) && !plain.call(TextLayer, o) && !plain.call(ShapeLayer, o);
    }
  }
  class TextLayer extends AVLayer {}
  class ShapeLayer extends AVLayer {}
  class CameraLayer extends Layer {}
  class LightLayer extends Layer {}

  function shapeBounds(L, t) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const walk = (g, ox, oy) => {
      for (const k of g._kids) {
        if (k.matchName === 'ADBE Vector Group') {
          const tg = k.property('ADBE Vector Transform Group');
          const p = tg.property('ADBE Vector Position')._post(t), a = tg.property('ADBE Vector Anchor')._post(t);
          walk(k.property('ADBE Vectors Group'), ox + p[0] - a[0], oy + p[1] - a[1]);
        } else if (k.matchName === 'ADBE Vector Shape - Group') {
          const s = k.property('ADBE Vector Shape')._post(t);
          for (const v of s.vertices) { x0 = Math.min(x0, v[0] + ox); y0 = Math.min(y0, v[1] + oy); x1 = Math.max(x1, v[0] + ox); y1 = Math.max(y1, v[1] + oy); }
        } else if (k.matchName === 'ADBE Vector Shape - Rect') {
          const s = k.property('ADBE Vector Rect Size')._post(t), p = k.property('ADBE Vector Rect Position')._post(t);
          x0 = Math.min(x0, ox + p[0] - s[0] / 2); y0 = Math.min(y0, oy + p[1] - s[1] / 2); x1 = Math.max(x1, ox + p[0] + s[0] / 2); y1 = Math.max(y1, oy + p[1] + s[1] / 2);
        } else if (k.matchName === 'ADBE Vector Shape - Ellipse') {
          const s = k.property('ADBE Vector Ellipse Size')._post(t), p = k.property('ADBE Vector Ellipse Position')._post(t);
          x0 = Math.min(x0, ox + p[0] - s[0] / 2); y0 = Math.min(y0, oy + p[1] - s[1] / 2); x1 = Math.max(x1, ox + p[0] + s[0] / 2); y1 = Math.max(y1, oy + p[1] + s[1] / 2);
        }
      }
    };
    walk(L.property('ADBE Root Vectors Group'), 0, 0);
    if (!isFinite(x0)) { return { top: 0, left: 0, width: 0, height: 0 }; }
    return { top: y0, left: x0, width: x1 - x0, height: y1 - y0 };
  }

  class LayerCollection {
    constructor(comp) { this._comp = comp; }
    get length() { return this._comp._layers.length; }
    _add(L) {
      this._comp._layers.unshift(L);
      if (prefs.aeSelect) {
        for (const X of this._comp._selection.slice()) { if (X !== L) { X.selected = false; } }
        this._comp._selection = [L];
      }
      return L;
    }
    addNull(dur) { const L = new AVLayer(this._comp, 'null', 'Null 1', 100, 100); this._init(L, [50, 50]); this._dur(L, dur); return this._add(L); }
    _dur(L, dur) { if (dur !== undefined) { L._out = L._in + dur; } }
    addShape() { const L = new ShapeLayer(this._comp, 'shape', 'Shape Layer 1', this._comp.width, this._comp.height); this._init(L, [0, 0]); return this._add(L); }
    addSolid(color, name, w, h, pa, dur) {
      const L = new AVLayer(this._comp, 'solid', name, w, h);
      L.source = { mainSource: new SolidSource(), width: w, height: h };
      this._init(L, [w / 2, h / 2]);
      this._dur(L, dur);
      return this._add(L);
    }
    addText(text) {
      const L = new TextLayer(this._comp, 'text', String(text || 'Text'), this._comp.width, this._comp.height);
      L.property('ADBE Text Properties').property('ADBE Text Document')._value = new TextDocument(text || '');
      this._init(L, [0, 0]);
      return this._add(L);
    }
    addFootage(name, w, h, opts) {
      const L = new AVLayer(this._comp, 'footage', name, w, h);
      L.source = { mainSource: new FileSource(), width: w, height: h };
      L._srcDur = (opts && opts.duration) || this._comp.duration;
      this._init(L, [w / 2, h / 2]);
      if (opts && opts.audio) { L._enableAudio(); }
      return this._add(L);
    }
    // an imported project item (see app.project.importFile)
    add(item, dur) {
      if (item instanceof CompItem) {
        if (item === this._comp) { throw new Error('layers.add: a comp cannot contain itself'); }
        const P = new AVLayer(this._comp, 'precomp', item.name, item.width, item.height);
        P.source = item;
        P._srcDur = item.duration;
        this._init(P, [item.width / 2, item.height / 2]);
        this._dur(P, dur === undefined ? item.duration : dur);
        return this._add(P);
      }
      if (!item || !item.__footage) { throw new Error('layers.add: not a footage item'); }
      const w = item.hasVideo ? item.width : 0, h = item.hasVideo ? item.height : 0;
      const L = new AVLayer(this._comp, item.hasVideo ? 'footage' : 'audio', item.name, w, h);
      L.source = item;
      L._srcDur = item.duration;
      this._init(L, [w / 2, h / 2]);
      this._dur(L, dur === undefined ? item.duration : dur);
      if (item.hasAudio) { L._enableAudio(); }
      return this._add(L);
    }
    // the layers move into a new comp; one layer of that comp takes the topmost one's place
    precompose(idx, name, moveAll) {
      const c = this._comp;
      if (!Array.isArray(idx) || !idx.length) { throw new Error('precompose: no layers'); }
      const Ls = idx.map((i) => c.layer(i)).sort((a, b) => a.index - b.index), top = Ls[0].index;
      const P = new CompItem(String(name), c.width, c.height, c.pixelAspect, c.duration, c.frameRate);
      P._moveAll = !!moveAll;
      app.project.items.push(P);
      for (const L of Ls) {
        c._layers.splice(c._layers.indexOf(L), 1);
        if (prefs.aeInvalidate) {
          // the precomp holds new objects for the layers (same ids); the old ones are invalid
          const F = Object.create(Object.getPrototypeOf(L));
          for (const k of Object.keys(L)) { F[k] = L[k]; }
          F._comp = P; F.selectedProperties = [];
          F._root = cloneProp(L._root, null, F);
          L._removed = true;
          P._layers.push(F);
          continue;
        }
        L._comp = P; P._layers.push(L);
      }
      const N = new AVLayer(c, 'precomp', P.name, P.width, P.height);
      N.source = P;
      N._srcDur = P.duration;
      this._init(N, [P.width / 2, P.height / 2]);
      c._layers.splice(top - 1, 0, N);
      c._selection = [];
      return P;
    }
    addCamera(name, center) {
      const L = new CameraLayer(this._comp, 'camera', String(name));
      const t = L.property('ADBE Transform Group'), c = center || [this._comp.width / 2, this._comp.height / 2];
      t.property('ADBE Anchor Point')._value = [c[0], c[1], 0];
      t.property('ADBE Position')._value = [c[0], c[1], -2666.7];
      return this._add(L);
    }
    addLight(name, center) {
      const L = new LightLayer(this._comp, 'light', String(name));
      const t = L.property('ADBE Transform Group'), c = center || [this._comp.width / 2, this._comp.height / 2];
      t.property('ADBE Anchor Point')._value = [c[0], c[1], 0];
      t.property('ADBE Position')._value = [c[0] - 300, c[1] - 300, -444];
      return this._add(L);
    }
    _init(L, anchor) {
      const t = L.property('ADBE Transform Group');
      t.property('ADBE Anchor Point')._value = anchor.slice();
      t.property('ADBE Position')._value = [this._comp.width / 2, this._comp.height / 2];
    }
  }
  class CompItem {
    constructor(name, w, h, pa, dur, fps) {
      this.name = name; this.width = w; this.height = h; this.pixelAspect = pa; this.duration = dur; this.frameRate = fps; this.time = 0;
      this._layers = []; this.layers = new LayerCollection(this); this.id = nextId++; this._selection = [];
      this.motionBlur = false; this.motionGraphicsTemplateName = '';
      this.workAreaStart = 0; this.workAreaDuration = dur;
      // Item.remove(): out of the project
      this.remove = () => { const i = app.project.items.indexOf(this); if (i >= 0) { app.project.items.splice(i, 1); } this._removed = true; };
      this._markers = new Leaf({ mn: 'ADBE Marker', name: 'Marker', dims: 'marker', value: null, noExpr: true }, null, null);
      // After Effects takes integers in these ranges only
      const intProp = (key, lo, hi, v0) => {
        let v = v0;
        Object.defineProperty(this, key, { enumerable: true, get: () => v,
          set: (x) => { if (!Number.isInteger(x) || x < lo || x > hi) { throw new Error(key + ': expected an integer in [' + lo + '..' + hi + '], got ' + x); } v = x; } });
      };
      intProp('shutterAngle', 0, 720, 180); intProp('shutterPhase', -360, 360, -90);
      intProp('motionBlurSamplesPerFrame', 2, 64, 16); intProp('motionBlurAdaptiveSampleLimit', 16, 256, 128);
    }
    get frameDuration() { return 1 / this.frameRate; }
    get numLayers() { this._live(); return this._layers.length; }
    layer(k) {
      this._live();
      if (typeof k === 'number') { if (k < 1 || k > this._layers.length) { throw new Error('layer index out of range: ' + k); } return this._layers[k - 1]; }
      return this._layers.find((L) => L._name === k) || null;
    }
    get selectedLayers() { return this._selection.filter((L) => !L._removed); }
    select(list) { this._selection = list.slice(); }
    get activeCamera() { return this._layers.find((L) => L._kind === 'camera' && L.enabled) || null; }
    exportAsMotionGraphicsTemplate(overwrite, path) {
      if (!path) { throw new Error('exportAsMotionGraphicsTemplate: no path'); }
      if (fsys.files.has(String(path)) && !overwrite) { return false; }
      log.mogrt.push({ comp: this.name, name: this.motionGraphicsTemplateName, path: String(path) });
      fsys.files.set(String(path), { size: 1 });
      if (prefs.aeInvalidate) { this._renew(); }
      return true;
    }
    // the project holds a new object for this comp (same id); this one is invalid from now on
    _renew() {
      const F = Object.create(Object.getPrototypeOf(this));
      for (const k of Object.keys(this)) { const d = Object.getOwnPropertyDescriptor(this, k); Object.defineProperty(F, k, d); }
      F.layers = new LayerCollection(F);
      F.remove = () => { const i = app.project.items.indexOf(F); if (i >= 0) { app.project.items.splice(i, 1); } F._removed = true; };
      for (const L of F._layers) { L._comp = F; }
      const items = app.project.items, i = items.indexOf(this);
      if (i >= 0) { items[i] = F; }
      for (const it of items) { if (it instanceof CompItem) { for (const L of it._layers) { if (L.source === this) { L.source = F; } } } }
      if (app.project.activeItem === this) { app.project.activeItem = F; }
      this._stale = true;
    }
    _live() { if (this._stale) { throw new Error('Object is invalid (comp)'); } }
    openInEssentialGraphics() { log.egOpen = (log.egOpen || 0) + 1; }
    // the comp in the viewer is the active one (menu commands act on it)
    openInViewer() { log.viewer = this.name; log.viewers = (log.viewers || 0) + 1; if (!prefs.viewerStays) { app.project.activeItem = this; } }
    get markerProperty() { return this._markers; }
    // the Essential Graphics controllers added to this comp, in order
    get motionGraphicsTemplateControllerCount() { return log.egp.filter((e) => e.comp === this).length; }
    getMotionGraphicsTemplateControllerName(i) {
      const a = log.egp.filter((e) => e.comp === this);
      if (i < 1 || i > a.length) { throw new Error('controller index out of range: ' + i); }
      return a[i - 1].name;
    }
    // undocumented in After Effects; newer versions may write the file later (prefs.frameAsync)
    saveFrameToPng(t, f) {
      log.frames.push({ comp: this.name, t, path: f.fsName, async: prefs.frameAsync });
      if (!prefs.frameAsync) { fsys.files.set(f.fsName, { size: 1 }); }
    }
  }

  // ---------------------------------------------------------------------------
  // transforms (2D, with z passed through)
  // ---------------------------------------------------------------------------
  const tg = (L) => L.property('ADBE Transform Group');
  function anchorOf(L, t) { return tg(L).property('ADBE Anchor Point')._post(t); }
  // 2D layers: scale and Z rotation, z passed through. 3D layers: full rotation (orientation, X, Y, Z).
  const D2R = Math.PI / 180;
  function rotM(L, t) {
    const T = tg(L);
    const o = T.property('ADBE Orientation')._post(t), rx = T.property('ADBE Rotate X')._post(t), ry = T.property('ADBE Rotate Y')._post(t), rz = T.property('ADBE Rotate Z')._post(t);
    const X = (a) => { const c = Math.cos(a * D2R), s = Math.sin(a * D2R); return [[1, 0, 0], [0, c, -s], [0, s, c]]; };
    const Y = (a) => { const c = Math.cos(a * D2R), s = Math.sin(a * D2R); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; };
    const Z = (a) => { const c = Math.cos(a * D2R), s = Math.sin(a * D2R); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; };
    const mul = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
    // orientation, then X, Y and Z rotation (applied to a point: Z first)
    return [X(o[0]), Y(o[1]), Z(o[2]), X(rx), Y(ry), Z(rz)].reduce(mul);
  }
  const mv = (M, v) => [0, 1, 2].map((i) => M[i][0] * v[0] + M[i][1] * v[1] + M[i][2] * v[2]);
  const mtv = (M, v) => [0, 1, 2].map((i) => M[0][i] * v[0] + M[1][i] * v[1] + M[2][i] * v[2]);
  function localToParent(L, p, t) {
    const T = tg(L);
    const A = T.property('ADBE Anchor Point')._post(t), P = T.property('ADBE Position')._post(t), S = T.property('ADBE Scale')._post(t);
    if (L._3d && L._kind !== 'camera' && L._kind !== 'light') {
      const d = [(p[0] - A[0]) * S[0] / 100, (p[1] - A[1]) * S[1] / 100, ((p[2] || 0) - (A[2] || 0)) * (S[2] === undefined ? 100 : S[2]) / 100];
      const r = mv(rotM(L, t), d);
      return [P[0] + r[0], P[1] + r[1], (P[2] || 0) + r[2]];
    }
    if (L._kind === 'camera' || L._kind === 'light') {
      const r = mv(rotM(L, t), [p[0] || 0, p[1] || 0, p[2] || 0]);
      return [P[0] + r[0], P[1] + r[1], (P[2] || 0) + r[2]];
    }
    const r = T.property('ADBE Rotate Z')._post(t) * D2R;
    const dx = (p[0] - A[0]) * S[0] / 100, dy = (p[1] - A[1]) * S[1] / 100;
    const out = [P[0] + dx * Math.cos(r) - dy * Math.sin(r), P[1] + dx * Math.sin(r) + dy * Math.cos(r)];
    if (p.length > 2 || P.length > 2) { out.push((P[2] || 0) + ((p[2] || 0) - (A[2] || 0))); }
    return out;
  }
  function parentToLocal(L, p, t) {
    const T = tg(L);
    const A = T.property('ADBE Anchor Point')._post(t), P = T.property('ADBE Position')._post(t), S = T.property('ADBE Scale')._post(t);
    if (L._3d && L._kind !== 'camera' && L._kind !== 'light') {
      const r = mtv(rotM(L, t), [p[0] - P[0], p[1] - P[1], (p[2] || 0) - (P[2] || 0)]);
      const sz = S[2] === undefined ? 100 : S[2];
      return [A[0] + r[0] / (S[0] / 100 || 1e-9), A[1] + r[1] / (S[1] / 100 || 1e-9), (A[2] || 0) + r[2] / (sz / 100 || 1e-9)];
    }
    const r = T.property('ADBE Rotate Z')._post(t) * D2R;
    const dx = p[0] - P[0], dy = p[1] - P[1];
    const ux = dx * Math.cos(r) + dy * Math.sin(r), uy = -dx * Math.sin(r) + dy * Math.cos(r);
    const out = [A[0] + ux / (S[0] / 100 || 1e-9), A[1] + uy / (S[1] / 100 || 1e-9)];
    if (p.length > 2) { out.push((A[2] || 0) + (p[2] - (P[2] || 0))); }
    return out;
  }
  // layer space -> world space through the parent chain (toWorld)
  function toWorld(L, p, t) { let q = p.slice(); let cur = L; let guard = 0; while (cur && guard++ < 50) { q = localToParent(cur, q, t); cur = cur._parentLayer; } return q; }
  function fromWorld(L, p, t) {
    const chain = []; let cur = L; let guard = 0;
    while (cur && guard++ < 50) { chain.unshift(cur); cur = cur._parentLayer; }
    let q = p.slice();
    for (const c of chain) { q = parentToLocal(c, q, t); }
    return q;
  }
  // the comp's view: the active camera, or After Effects' default 50 mm view when there is none
  // (a camera sitting on its point of interest, like a bare test fixture, also falls back to it)
  function viewOf(C, t) {
    const zoom0 = C.width / 2 / Math.tan(39.6 / 2 * D2R);
    const def = { pos: [C.width / 2, C.height / 2, -zoom0], f: [0, 0, 1], r: [1, 0, 0], d: [0, 1, 0], zoom: zoom0 };
    const cam = C.activeCamera;
    if (!cam) { return def; }
    const T = tg(cam), P = T.property('ADBE Position')._post(t), POI = T.property('ADBE Anchor Point')._post(t);
    const par = cam._parentLayer, up = (q) => (par ? toWorld(par, q, t) : q);
    const pos = up([P[0], P[1], P[2] || 0]);
    const zoom = cam.property('ADBE Camera Options Group').property('ADBE Camera Zoom')._post(t);
    const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return l < 1e-9 ? null : v.map((x) => x / l); };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let f, r, d;
    if (cam.autoOrient !== 4212) {
      const poi = up([POI[0], POI[1], POI[2] || 0]);
      f = norm([poi[0] - pos[0], poi[1] - pos[1], poi[2] - pos[2]]);
      if (!f) { return def; }
      r = norm(cross([0, 1, 0], f)) || [1, 0, 0];
      d = cross(f, r);
    } else {
      // one-node camera: its own rotation, then its parents'
      const dirs = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((v) => {
        let q = mv(rotM(cam, t), v), cur = par, guard = 0;
        while (cur && guard++ < 50) { if (cur._3d) { q = mv(rotM(cur, t), q); } cur = cur._parentLayer; }
        return q;
      });
      r = dirs[0]; d = dirs[1]; f = dirs[2];
    }
    return { pos, f, r, d, zoom };
  }
  function project(C, w, t) {
    const V = viewOf(C, t), v = [w[0] - V.pos[0], w[1] - V.pos[1], (w[2] || 0) - V.pos[2]];
    const zc = v[0] * V.f[0] + v[1] * V.f[1] + v[2] * V.f[2];
    const k = V.zoom / Math.max(zc, 1e-3);
    return [C.width / 2 + (v[0] * V.r[0] + v[1] * V.r[1] + v[2] * V.r[2]) * k, C.height / 2 + (v[0] * V.d[0] + v[1] * V.d[1] + v[2] * V.d[2]) * k, w[2] || 0];
  }
  // layer space -> comp space as the comp shows it: 3D layers through the camera
  function toComp(L, p, t) { const w = toWorld(L, p, t); return L._3d && L._kind !== 'camera' && L._kind !== 'light' ? project(L._comp, w, t) : w; }
  function fromComp(L, p, t) { return fromWorld(L, p, t); }
  // a comp point as seen by the camera, on the layer's own surface (z = 0 in layer space); 2D layers: fromComp
  function fromCompToSurface(L, p, t) {
    if (!(L._3d && L._kind !== 'camera' && L._kind !== 'light')) { const q = fromWorld(L, [p[0], p[1]], t); return [q[0], q[1]]; }
    const C = L._comp, V = viewOf(C, t), sx = (p[0] - C.width / 2) / V.zoom, sy = (p[1] - C.height / 2) / V.zoom;
    const dir = [0, 1, 2].map((i) => V.f[i] + sx * V.r[i] + sy * V.d[i]);
    const o = toWorld(L, [0, 0, 0], t), ex = toWorld(L, [1, 0, 0], t), ey = toWorld(L, [0, 1, 0], t);
    const a = [ex[0] - o[0], ex[1] - o[1], ex[2] - o[2]], b = [ey[0] - o[0], ey[1] - o[1], ey[2] - o[2]];
    const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const den = dir[0] * n[0] + dir[1] * n[1] + dir[2] * n[2];
    if (Math.abs(den) < 1e-12) { return [0, 0]; }
    const k = ((o[0] - V.pos[0]) * n[0] + (o[1] - V.pos[1]) * n[1] + (o[2] - V.pos[2]) * n[2]) / den;
    const q = fromWorld(L, [V.pos[0] + dir[0] * k, V.pos[1] + dir[1] * k, V.pos[2] + dir[2] * k], t);
    return [q[0], q[1]];
  }

  // ---------------------------------------------------------------------------
  // expressions
  // ---------------------------------------------------------------------------
  function unwrap(v) {
    if (v && typeof v === 'object' && v.__prop) { return v.value; }
    return v;
  }
  function vec(v) { v = unwrap(v); return Array.isArray(v) ? v : v; }
  const vm = {
    add: (a, b) => { a = vec(a); b = vec(b); if (Array.isArray(a)) { return a.map((x, i) => x + (Array.isArray(b) ? (b[i] || 0) : b)); } return a + b; },
    sub: (a, b) => { a = vec(a); b = vec(b); if (Array.isArray(a)) { return a.map((x, i) => x - (Array.isArray(b) ? (b[i] || 0) : b)); } return a - b; },
    mul: (a, k) => { a = vec(a); k = vec(k); if (Array.isArray(a)) { return a.map((x) => x * k); } return a * k; },
    div: (a, k) => { a = vec(a); k = vec(k); if (Array.isArray(a)) { return a.map((x) => x / k); } return a / k; },
    clamp: (v, a, b) => { v = vec(v); if (Array.isArray(v)) { return v.map((x, i) => Math.min(Math.max(x, Array.isArray(a) ? a[i] : a), Array.isArray(b) ? b[i] : b)); } return Math.min(Math.max(v, a), b); },
    length: (a, b) => { a = vec(a); if (b !== undefined) { b = vec(b); a = a.map((x, i) => x - (b[i] || 0)); } if (!Array.isArray(a)) { return Math.abs(a); } return Math.sqrt(a.reduce((s, x) => s + x * x, 0)); },
    normalize: (a) => { a = vec(a); const l = vm.length(a) || 1; return a.map((x) => x / l); },
    dot: (a, b) => vec(a).reduce((s, x, i) => s + x * vec(b)[i], 0),
    lookAt: (f, a) => {
      f = vec(f); a = vec(a);
      if (f.length !== 3 || a.length !== 3) { throw new Error('lookAt needs 3D points'); }
      const d = vm.normalize(vm.sub(a, f));
      return [-Math.asin(Math.max(-1, Math.min(1, d[1]))) * 180 / Math.PI, Math.atan2(d[0], d[2]) * 180 / Math.PI, 0];
    },
    degreesToRadians: (d) => d * Math.PI / 180,
    radiansToDegrees: (r) => r * 180 / Math.PI,
    linear: (t, a, b, c, d) => { if (c === undefined) { return vm.linear(t, 0, 1, a, b); } const u = Math.min(Math.max((t - a) / (b - a), 0), 1); return Array.isArray(c) ? c.map((x, i) => x + (d[i] - x) * u) : c + (d - c) * u; },
    ease: (t, a, b, c, d) => vm.linear(t, a, b, c, d)
  };
  function hash(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
  function noise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (hash(i) * (1 - u) + hash(i + 1) * u) * 2 - 1; }

  function propProxy(leaf, t, extra) {
    const o = {
      __prop: true,
      get value() { return toE(leaf, leaf._post(t, extra)); },
      valueAtTime: (tt) => toE(leaf, leaf._post(tt, extra)),
      velocityAtTime: (tt) => toE(leaf, velocity(leaf, tt)),
      get numKeys() { return leaf._keys.length; },
      key: (n) => ({ time: leaf._key(n).t, value: toE(leaf, clone(leaf._key(n).v)), index: n }),
      valueOf() { return toE(leaf, leaf._post(t, extra)); }
    };
    return o;
  }
  function velocity(leaf, tt) {
    const h = 1e-3, a = leaf._static(tt - h), b = leaf._static(tt + h);
    return Array.isArray(a) ? a.map((x, i) => (b[i] - x) / (2 * h)) : (b - a) / (2 * h);
  }
  function layerProxy(L, t) {
    if (!L) { return null; }
    if (L._removed) { throw new Error('layer was removed'); }
    const T = tg(L);
    const tp = (mn) => (T ? propProxy(T.property(mn), t) : null);
    const transform = T ? {
      get anchorPoint() { return tp('ADBE Anchor Point'); }, get position() { return tp('ADBE Position'); }, get scale() { return tp('ADBE Scale'); },
      get rotation() { return tp('ADBE Rotate Z'); }, get zRotation() { return tp('ADBE Rotate Z'); }, get xRotation() { return tp('ADBE Rotate X'); },
      get yRotation() { return tp('ADBE Rotate Y'); }, get orientation() { return tp('ADBE Orientation'); }, get opacity() { return tp('ADBE Opacity'); },
      get pointOfInterest() { return tp('ADBE Anchor Point'); }
    } : null;
    const o = {
      __layer: L,
      get name() { return L._name; }, get index() { return L.index; },
      get inPoint() { return L.inPoint; }, get outPoint() { return L.outPoint; }, get startTime() { return L.startTime; },
      get hasParent() { return !!L._parentLayer; }, get parent() { return layerProxy(L._parentLayer, t); },
      get width() { return L.width; }, get height() { return L.height; },
      transform,
      effect: (name) => effectFn(L, name, t),
      get text() { const tp2 = L._kind === 'text' ? L.property('ADBE Text Properties').property('ADBE Text Document') : null; return tp2 ? { get sourceText() { const v = tp2._post(t); return typeof v === 'string' ? v : v.text; } } : null; },
      sourceRectAtTime: (tt, ext) => L.sourceRectAtTime(tt === undefined ? t : tt, ext),
      content: (k) => {
        const root = L._kind === 'shape' ? L.property('ADBE Root Vectors Group') : null;
        if (!root) { throw new Error('content: layer ' + L._name + ' is not a shape layer'); }
        return vectorProxy(findKid(root, k), t, k);
      },
      mask: (k) => {
        const m = findKid(L.property('ADBE Mask Parade'), k);
        if (!m) { throw new Error('mask "' + k + '" does not exist on ' + L._name); }
        return { get maskPath() { return pathProxy(m.property('ADBE Mask Shape'), t); } };
      },
      toComp: (p, tt) => toComp(L, vec(p), tt === undefined ? t : tt),
      fromComp: (p, tt) => fromComp(L, vec(p), tt === undefined ? t : tt),
      fromCompToSurface: (p, tt) => fromCompToSurface(L, vec(p), tt === undefined ? t : tt),
      toWorld: (p, tt) => toWorld(L, vec(p), tt === undefined ? t : tt),
      fromWorld: (p, tt) => fromWorld(L, vec(p), tt === undefined ? t : tt),
      get marker() {
        const mk = L.property('ADBE Marker');
        const keys = mk ? mk._keys : [];
        return { numKeys: keys.length, key: (n) => { if (n < 1 || n > keys.length) { throw new Error('marker key out of range ' + n); } return { time: keys[n - 1].t, index: n, comment: keys[n - 1].v ? keys[n - 1].v.comment : '' }; },
          nearestKey: (tt) => { if (!keys.length) { throw new Error('nearestKey: no markers'); } let b = 0; keys.forEach((k, i) => { if (Math.abs(k.t - tt) < Math.abs(keys[b].t - tt)) { b = i; } }); return { time: keys[b].t, index: b + 1 }; } };
      },
      get audioLevels() { const a = L.property('ADBE Audio Group'); if (!a) { throw new Error('layer has no audio'); } return propProxy(a.property('ADBE Audio Levels'), t); },
      motionTracker: (k) => {
        const g = L.property('ADBE MTrackers');
        const tk = g ? findKid(g, k) : null;
        if (!tk) { throw new Error('motionTracker("' + k + '") does not exist on ' + L._name); }
        return (pk) => {
          const pt = findKid(tk, pk);
          if (!pt) { throw new Error('track point "' + pk + '" does not exist'); }
          const pp = (mn) => propProxy(pt.property(mn), t);
          return { get attachPoint() { return pp('ADBE MTracker Pt Attach Pt'); }, get featureCenter() { return pp('ADBE MTracker Pt Feature Center'); },
            get confidence() { return pp('ADBE MTracker Pt Confidence'); }, get attachPointOffset() { return pp('ADBE MTracker Pt Attach Pt Ofst'); } };
        };
      }
    };
    if (typeof prefs.sampleImage === 'function') {
      o.sampleImage = (p, r, post, tt) => prefs.sampleImage(L, vec(p), r === undefined ? [0.5, 0.5] : vec(r), post === undefined ? true : !!post, tt === undefined ? t : tt);
    }
    return o;
  }
  function findKid(group, k) {
    if (!group) { return null; }
    if (typeof k === 'number') { return group._kids[k - 1] || null; }
    return group._kids.find((x) => x._name === k) || group._kids.find((x) => x.matchName === k) || null;
  }
  function vectorProxy(item, t, k) {
    if (!item) { throw new Error('content("' + k + '") does not exist'); }
    if (item.matchName === 'ADBE Vector Group') {
      const xf = item.property('ADBE Vector Transform Group');
      const vp = (mn) => propProxy(xf.property(mn), t);
      return {
        content: (n) => vectorProxy(findKid(item.property('ADBE Vectors Group'), n), t, n),
        transform: { get anchorPoint() { return vp('ADBE Vector Anchor'); }, get position() { return vp('ADBE Vector Position'); }, get scale() { return vp('ADBE Vector Scale'); },
          get rotation() { return vp('ADBE Vector Rotation'); }, get opacity() { return vp('ADBE Vector Group Opacity'); } }
      };
    }
    if (item.matchName === 'ADBE Vector Shape - Group') { return { get path() { return pathProxy(item.property('ADBE Vector Shape'), t); } }; }
    return { property: (n) => propProxy(findKid(item, n), t) };
  }
  // the path methods of a path property: positions are a share of the arc length, like After Effects
  function bezierPoint(a, b, c, d, u) {
    const v = 1 - u;
    return [v * v * v * a[0] + 3 * v * v * u * b[0] + 3 * v * u * u * c[0] + u * u * u * d[0], v * v * v * a[1] + 3 * v * v * u * b[1] + 3 * v * u * u * c[1] + u * u * u * d[1]];
  }
  function flatten(s) {
    const V = s.vertices, I = s.inTangents, O = s.outTangents, n = V.length, pts = [V[0].slice()];
    const segs = s.closed ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const a = V[i], d = V[(i + 1) % n], b = [a[0] + O[i][0], a[1] + O[i][1]], c = [d[0] + I[(i + 1) % n][0], d[1] + I[(i + 1) % n][1]];
      for (let k = 1; k <= 64; k++) { pts.push(bezierPoint(a, b, c, d, k / 64)); }
    }
    const acc = [0];
    for (let i = 1; i < pts.length; i++) { acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
    return { pts, acc, len: acc[acc.length - 1] };
  }
  function arcAt(s, u) {
    if (typeof u !== 'number' || !isFinite(u)) { throw new Error('pointOnPath: percentage must be a number, got ' + u); }
    const f = flatten(s), want = Math.min(Math.max(u, 0), 1) * f.len;
    let i = 1;
    while (i < f.acc.length - 1 && f.acc[i] < want) { i++; }
    const seg = f.acc[i] - f.acc[i - 1] || 1, w = (want - f.acc[i - 1]) / seg, a = f.pts[i - 1], b = f.pts[i];
    return { p: [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w], d: [b[0] - a[0], b[1] - a[1]] };
  }
  function pathProxy(leaf, t) {
    const shape = (tt) => { const v = leaf._post(tt === undefined ? t : tt); if (!v || !v.vertices || !v.vertices.length) { throw new Error('path is empty'); } return v; };
    return {
      __prop: true,
      get value() { return leaf._post(t); },
      pointOnPath: (u = 0.5, tt) => arcAt(shape(tt), u).p,
      tangentOnPath: (u = 0.5, tt) => { const d = arcAt(shape(tt), u).d, l = Math.hypot(d[0], d[1]) || 1; return [d[0] / l, d[1] / l]; },
      isClosed: () => !!shape().closed,
      points: (tt) => shape(tt).vertices.map((v) => v.slice())
    };
  }
  function effectFn(L, name, t) {
    const g = L.property('ADBE Effect Parade');
    const e = g && g._kids.find((k) => k._name === name);
    if (!e) { throw new Error('effect named "' + name + '" is missing or does not exist (layer ' + L._name + ')'); }
    return (k) => {
      if (e._def.unverified && isMN(k)) { throw new Error('expression reads ' + name + ' / ' + k + ' by a guessed match name'); }
      const p = typeof k === 'number' ? e._kids[k - 1] : e._kids.find((x) => x._name === k || x.matchName === k);
      if (!p) { throw new Error('effect param missing: ' + name + ' / ' + k); }
      if (p._def.dims === 'topic') { throw new Error('effect param ' + name + ' / ' + k + ' is a topic, not a value'); }
      if (p._def.dims === 'layer') { return p._ref && !p._ref._removed ? layerProxy(p._ref, t) : null; }
      return propProxy(p, t);
    };
  }
  function loopFn(leaf, t, dir) {
    return (type, n) => {
      type = type || 'cycle';
      const k = leaf._keys;
      if (k.length < 2) { return leaf._static(t); }
      const first = k[0].t, last = k[k.length - 1].t;
      const nk = (!n || n >= k.length) ? k.length - 1 : n;
      if (!['cycle', 'pingpong', 'offset', 'continue'].includes(type)) { throw new Error('bad loop type ' + type); }
      if (dir === 'out') {
        if (t <= last) { return leaf._static(t); }
        const s = k[k.length - 1 - nk].t, d = last - s;
        if (type === 'continue') { return vm.add(leaf._static(last), vm.mul(velocity(leaf, last - 1e-3), t - last)); }
        const cyc = Math.floor((t - s) / d), u = (t - s) - cyc * d;
        if (type === 'pingpong') { return leaf._static(cyc % 2 ? last - u : s + u); }
        if (type === 'offset') { return vm.add(leaf._static(s + u), vm.mul(vm.sub(leaf._static(last), leaf._static(s)), cyc)); }
        return leaf._static(s + u);
      }
      if (t >= first) { return leaf._static(t); }
      const e2 = k[nk].t, d2 = e2 - first;
      if (type === 'continue') { return vm.sub(leaf._static(first), vm.mul(velocity(leaf, first + 1e-3), first - t)); }
      const cyc2 = Math.floor((first - t) / d2), u2 = (first - t) - cyc2 * d2;
      return leaf._static(e2 - u2);
    };
  }
  function createPath(points, ins, outs, closed) {
    points = vec(points);
    if (!Array.isArray(points) || !points.length) { throw new Error('createPath: points'); }
    ins = ins || []; outs = outs || [];
    if ((ins.length && ins.length !== points.length) || (outs.length && outs.length !== points.length)) { throw new Error('createPath: tangent arrays must match points'); }
    for (const p of points.concat(ins, outs)) {
      if (!Array.isArray(p) || p.length !== 2 || !isFinite(p[0]) || !isFinite(p[1])) { throw new Error('createPath: bad point ' + JSON.stringify(p)); }
    }
    const s = new Shape(); s.vertices = points.map((p) => p.slice()); s.inTangents = ins.length ? ins.map((p) => p.slice()) : points.map(() => [0, 0]);
    s.outTangents = outs.length ? outs.map((p) => p.slice()) : points.map(() => [0, 0]); s.closed = closed !== false;
    return s;
  }
  const runner = new Function('__env', '__code', 'with (__env) { return eval(__code); }');

  function evaluate(leaf, t, extra) {
    if (evalStack.includes(leaf)) {
      const chain = evalStack.slice(evalStack.indexOf(leaf)).map((p) => p._layer._name + '/' + p.matchName).join(' -> ');
      throw new Error('expression cycle: ' + chain + ' -> ' + leaf._layer._name + '/' + leaf.matchName);
    }
    evalStack.push(leaf);
    try {
      const L = leaf._layer, C = L._comp;
      let rnd = 0x9e3779b9;
      const env = Object.create(null);
      const lp = layerProxy(L, t);
      for (const k of Object.keys(Object.getOwnPropertyDescriptors(lp))) { Object.defineProperty(env, k, Object.getOwnPropertyDescriptor(lp, k)); }
      Object.assign(env, vm);
      env.time = t;
      Object.defineProperty(env, 'value', { get: () => { const v = leaf._static(t); return (leaf._def.dims === 'text') ? (typeof v === 'string' ? v : v.text) : toE(leaf, v); } });
      env.thisLayer = lp;
      env.thisProperty = propProxy(leaf, t, extra);
      env.thisComp = {
        width: C.width, height: C.height, duration: C.duration, frameDuration: C.frameDuration, numLayers: C.numLayers,
        layer: (k) => layerProxy(C.layer(k), t),
        get activeCamera() { const cam = C.activeCamera; if (!cam) { throw new Error('no active camera'); } return layerProxy(cam, t); }
      };
      Object.defineProperty(env, 'numKeys', { get: () => leaf._keys.length });
      env.key = (n) => ({ time: leaf._key(n).t, value: toE(leaf, clone(leaf._key(n).v)), index: n });
      env.nearestKey = (tt) => {
        if (!leaf._keys.length) { throw new Error('nearestKey: no keys'); }
        let best = 0;
        leaf._keys.forEach((k, i) => { if (Math.abs(k.t - tt) < Math.abs(leaf._keys[best].t - tt)) { best = i; } });
        return { time: leaf._keys[best].t, index: best + 1, value: toE(leaf, clone(leaf._keys[best].v)) };
      };
      env.velocityAtTime = (tt) => toE(leaf, velocity(leaf, tt));
      env.valueAtTime = (tt) => toE(leaf, leaf._static(tt));
      env.loopOut = loopFn(leaf, t, 'out');
      env.loopIn = loopFn(leaf, t, 'in');
      env.createPath = createPath;
      env.seedRandom = (s) => { rnd = (Math.floor(Math.abs(s) * 9301) + 49297) % 233280 || 1; };
      env.random = (a, b) => {
        rnd = (rnd * 9301 + 49297) % 233280;
        const u = rnd / 233280;
        if (a === undefined) { return u; }
        if (b === undefined) { return u * a; }
        return a + (b - a) * u;
      };
      env.noise = (x) => { x = vec(x); const s = Array.isArray(x) ? x[0] + x[1] * 57.3 + (x[2] || 0) * 13.1 : x; return noise1(s); };
      env.posterizeTime = () => {};
      env.timeToFrames = (tt) => Math.round((tt === undefined ? t : tt) * C.frameRate);
      env.framesToTime = (f) => f / C.frameRate;
      env.easeIn = vm.linear; env.easeOut = vm.linear;
      env.wiggle = (f, a, oct, mult, tt) => {
        const v = toE(leaf, leaf._static(tt === undefined ? t : tt)), tt2 = (tt === undefined ? t : tt) * f;
        return Array.isArray(v) ? v.map((x, i) => x + a * noise1(tt2 + i * 31.7)) : v + a * noise1(tt2);
      };
      if (extra) { Object.assign(env, extra); }
      let r = runner(env, leaf._expr);
      r = unwrap(r);
      return checkResult(leaf, r);
    } finally {
      evalStack.pop();
    }
  }
  function checkResult(leaf, r) {
    const d = leaf.dims, where = leaf._layer._name + '/' + leaf.matchName;
    if (d === 'shape') {
      if (!(r instanceof Shape)) { throw new Error(where + ': expression must return a path'); }
      return r;
    }
    if (d === 'text') {
      if (typeof r === 'number') { r = String(r); }
      if (typeof r !== 'string') { throw new Error(where + ': expression must return text'); }
      return r;
    }
    if (leaf._def.selector && typeof r === 'number' && isFinite(r)) { return [r, r, r]; }
    if (d === 1) {
      if (typeof r === 'boolean') { r = r ? 1 : 0; }
      if (typeof r !== 'number' || !isFinite(r)) { throw new Error(where + ': result must be a finite number, got ' + JSON.stringify(r)); }
      rangeCheck(leaf, r);
      return r;
    }
    if (!Array.isArray(r)) { throw new Error(where + ': result must be an array of ' + d + ', got ' + JSON.stringify(r)); }
    if (r.length !== d) { throw new Error(where + ': result must be of dimension ' + d + ', not ' + r.length); }
    r.forEach((x) => { if (typeof x !== 'number' || !isFinite(x)) { throw new Error(where + ': non-finite result ' + JSON.stringify(r)); } });
    return r;
  }

  // ---------------------------------------------------------------------------
  log.commands = []; log.egp = []; log.mogrt = []; log.imports = []; log.renders = []; log.ampRuns = []; log.frames = []; log.renderRuns = []; log.ame = []; log.tasks = [];
  // a tiny file system for File / Folder
  const fsys = { files: new Map(), dirs: new Set(['/', '/docs', '/tmp']) };
  function File(p) {
    if (!(this instanceof File)) { return new File(p); }
    this.fsName = String(p && p.fsName ? p.fsName : p).replace(/\\/g, '/'); this.absoluteURI = this.fsName; this.name = this.fsName.split('/').pop();
  }
  Object.defineProperty(File.prototype, 'exists', { get() { return fsys.files.has(this.fsName); } });
  Object.defineProperty(File.prototype, 'parent', { get() { return new Folder(this.fsName.split('/').slice(0, -1).join('/') || '/'); } });
  File.prototype.remove = function () { return fsys.files.delete(this.fsName); };
  File.prototype.execute = function () { log.reveal = this.fsName; return true; };
  File.prototype.copy = function (to) {
    const dst = String(to && to.fsName ? to.fsName : to).replace(/\\/g, '/');
    if (!fsys.files.has(this.fsName)) { return false; }
    fsys.files.set(dst, Object.assign({}, fsys.files.get(this.fsName)));
    return true;
  };
  File.prototype.toString = function () { return this.fsName; };
  File.prototype.open = function (mode) {
    this._mode = mode;
    if (mode === 'r' && !fsys.files.has(this.fsName)) { return false; }
    if (mode === 'w') { this._buf = ''; }
    // append: writes go after what the file holds
    if (mode === 'a') { this._mode = 'w'; this._buf = String((fsys.files.get(this.fsName) || {}).text || ''); }
    return true;
  };
  File.prototype.write = function (s) { if (this._mode !== 'w') { throw new Error('File not open for writing'); } this._buf += String(s); return true; };
  File.prototype.read = function () { if (this._mode !== 'r') { throw new Error('File not open for reading'); } const f = fsys.files.get(this.fsName); return String((f && f.text) || ''); };
  File.prototype.close = function () { if (this._mode === 'w') { fsys.files.set(this.fsName, { size: this._buf.length, text: this._buf, encoding: this.encoding }); } this._mode = null; return true; };
  // the dialogs answer with the path a test put in fsys.pick (null = the user cancelled)
  File.saveDialog = function () { return fsys.pick ? new File(fsys.pick) : null; };
  File.openDialog = function () { return fsys.pick ? new File(fsys.pick) : null; };
  function Folder(p) {
    if (!(this instanceof Folder)) { return new Folder(p); }
    this.fsName = String(p && p.fsName ? p.fsName : p).replace(/\\/g, '/').replace(/\/$/, '') || '/'; this.absoluteURI = this.fsName; this.name = this.fsName.split('/').pop();
  }
  Object.defineProperty(Folder.prototype, 'exists', { get() { return fsys.dirs.has(this.fsName); } });
  Object.defineProperty(Folder.prototype, 'parent', { get() { const a = this.fsName.split('/').slice(0, -1).join('/'); return a ? new Folder(a) : null; } });
  Folder.prototype.create = function () { const parts = this.fsName.split('/'); for (let i = 1; i <= parts.length; i++) { fsys.dirs.add(parts.slice(0, i).join('/') || '/'); } return true; };
  Folder.prototype.getFiles = function (mask) {
    const out = [], pre = this.fsName + '/';
    for (const k of fsys.files.keys()) { if (k.startsWith(pre) && k.slice(pre.length).indexOf('/') < 0) { out.push(new File(k)); } }
    for (const k of fsys.dirs) { if (k.startsWith(pre) && k.slice(pre.length).indexOf('/') < 0 && k.length > pre.length) { out.push(new Folder(k)); } }
    return mask ? out.filter((f) => new RegExp('^' + String(mask).replace(/\./g, '\\.').replace(/\*/g, '.*') + '$', 'i').test(f.name)) : out;
  };
  Folder.prototype.toString = function () { return this.fsName; };
  Folder.prototype.execute = function () { log.reveal = this.fsName; return true; };
  // as in After Effects: only an empty folder goes
  Folder.prototype.remove = function () {
    const pre = this.fsName + '/';
    for (const k of fsys.files.keys()) { if (k.startsWith(pre)) { return false; } }
    return fsys.dirs.delete(this.fsName);
  };
  Folder.selectDialog = function () { return fsys.pickDir ? new Folder(fsys.pickDir) : null; };
  Object.defineProperty(Folder, 'myDocuments', { get: () => new Folder('/docs') });
  Object.defineProperty(Folder, 'temp', { get: () => new Folder('/tmp') });
  Object.defineProperty(Folder, 'userData', { get: () => new Folder('/docs') });
  function ImportOptions(f) { if (!(this instanceof ImportOptions)) { return new ImportOptions(f); } this.file = f; }
  ImportOptions.prototype.canImportAs = function () { return true; };
  const ImportAsType = { FOOTAGE: 3812, COMP: 3813, PROJECT: 3814, COMP_CROPPED_LAYERS: 3815 };
  const MENU = { 'Track Motion': 2061, 'Track Camera': 3982, 'Warp Stabilizer VFX': 3986, 'Stabilize Motion': 2062, 'Convert Audio to Keyframes': 3735 };
  function importFile(io) {
    const f = io && io.file;
    if (!f || !fsys.files.has(f.fsName)) { throw new Error('importFile: file not found ' + (f && f.fsName)); }
    const audio = /\.(wav|mp3|aif|aiff|m4a|aac)$/i.test(f.name);
    const meta = fsys.files.get(f.fsName);
    const item = { __footage: true, name: f.name, file: f, hasAudio: audio, hasVideo: !audio, duration: (meta.duration || 1.2), width: meta.width || 1920, height: meta.height || 1080, id: nextId++,
      mainSource: new FileSource(), parentFolder: null };
    item.remove = () => { const i = app.project.items.indexOf(item); if (i >= 0) { app.project.items.splice(i, 1); } item._removed = true; };
    app.project.items.push(item);
    log.imports.push(f.fsName);
    return item;
  }
  // the keyframes After Effects writes: one per frame across the work area; the fake sound pulses
  // twice a second (peaks at 0.25 s, 0.75 s, ...)
  function amplitudeLayer(c) {
    log.ampRuns.push({ solo: c._layers.filter((L) => L.solo).map((L) => L.name), sel: c.selectedLayers.map((L) => L.name), wa: [c.workAreaStart, c.workAreaDuration] });
    const N = c.layers.addNull(c.duration);
    N.name = 'Audio Amplitude';
    const a = c.workAreaStart, b = c.workAreaStart + c.workAreaDuration, fd = 1 / c.frameRate;
    for (const nm of ['Left Channel', 'Right Channel', 'Both Channels']) {
      const e = N.property('ADBE Effect Parade').addProperty('ADBE Slider Control');
      e.name = nm;
      const sl = N.property('ADBE Effect Parade').property(nm).property(1);
      for (let k = Math.ceil(a / fd - 1e-6); k * fd <= b + 1e-9; k++) { const t = k * fd; sl.setValueAtTime(Math.round(t * 1e6) / 1e6, 4 + 30 * Math.pow(Math.abs(Math.sin(t * Math.PI * 2)), 6)); }
    }
    return N;
  }
  // the render queue: output modules know the templates of a recent After Effects and name their file after the format
  const RQItemStatus = { WILL_CONTINUE: 3012, NEEDS_OUTPUT: 3013, UNQUEUED: 3014, QUEUED: 3015, RENDERING: 3016, USER_STOPPED: 3017, ERR_STOPPED: 3018, DONE: 3019 };
  const OM_TEMPLATES = ['High Quality', 'High Quality with Alpha', 'Lossless', 'Lossless with Alpha', 'H.264 - Match Render Settings - 15 Mbps',
    'H.264 - Match Render Settings - 40 Mbps', 'AIFF 48kHz', 'TIFF Sequence with Alpha', 'Photoshop', 'Alpha Only'];
  const FORMATS = { 'QuickTime': '.mov', 'H.264': '.mp4', 'PNG Sequence': '_[#####].png', 'TIFF Sequence': '_[#####].tif', 'WAV': '.wav', 'AIFF': '.aif' };
  function extOfTemplate(n) {
    if (/H\.264/.test(n)) { return '.mp4'; }
    if (/TIFF/.test(n)) { return '_[#####].tif'; }
    if (/Photoshop/.test(n)) { return '_[#####].psd'; }
    if (/AIFF/.test(n)) { return '.aif'; }
    return '.mov';
  }
  function makeRQ() {
    const items = [];
    const rq = {
      items: Object.assign(items, {
        add(comp) {
          if (!(comp instanceof CompItem)) { throw new Error('renderQueue.items.add: not a comp'); }
          const om = { template: 'High Quality', settings: {}, file: new File('/docs/' + comp.name + '.mov'),
            get templates() { return OM_TEMPLATES.slice(); },
            _ext(e) { this.file = new File(this.file.fsName.replace(/(_\[#+\])?\.[^./]+$/, '') + e); },
            applyTemplate(n) { if (OM_TEMPLATES.indexOf(String(n)) < 0) { throw new Error('After Effects error: no output module template named ' + n); } this.template = String(n); this._ext(extOfTemplate(this.template)); },
            setSettings(o) {
              if (o && o.Format !== undefined) { if (!FORMATS[o.Format]) { throw new Error('setSettings: unknown format ' + o.Format); } this._ext(FORMATS[o.Format]); this.template = 'Custom: ' + o.Format; }
              Object.assign(this.settings, o);
            },
            getSettings() { return Object.assign({ Format: this.template }, this.settings); } };
          let status = RQItemStatus.QUEUED;
          const it = { comp, timeSpanStart: 0, timeSpanDuration: comp.duration, template: 'Best Settings', settings: {}, outputModules: [om], numOutputModules: 1,
            outputModule(i) { if (i !== 1) { throw new Error('outputModule index out of range'); } return om; },
            applyTemplate(n) { this.template = String(n); },
            setSettings(o) { Object.assign(this.settings, o); },
            get status() { return status; },
            get render() { return status === RQItemStatus.QUEUED; },
            set render(v) { if (status === RQItemStatus.DONE) { throw new Error('render: the item is done'); } status = v ? RQItemStatus.QUEUED : RQItemStatus.UNQUEUED; },
            _done() { status = RQItemStatus.DONE; },
            _stop() { status = RQItemStatus.USER_STOPPED; },
            remove() { items.splice(items.indexOf(it), 1); } };
          items.push(it);
          log.renders.push(it);
          return it;
        }
      }),
      get numItems() { return items.length; },
      item(i) { if (i < 1 || i > items.length) { throw new Error('render queue index out of range: ' + i); } return items[i - 1]; },
      render() {
        log.rendered = true;
        for (const it of items.slice()) {
          if (it.status !== RQItemStatus.QUEUED) { continue; }
          // the user pressed Stop in the Render Queue panel
          if (prefs.stopRender) { it._stop(); continue; }
          const f = it.outputModule(1).file;
          log.renderRuns.push({ comp: it.comp.name, path: f.fsName, start: it.timeSpanStart, dur: it.timeSpanDuration, template: it.outputModule(1).template, rs: it.template, settings: Object.assign({}, it.settings) });
          fsys.files.set(f.fsName.replace('[#####]', '00000'), { size: 1 });
          it._done();
        }
      },
      showWindow(v) { log.rqWindow = !!v; },
      queueInAME(go) {
        if (prefs.noAME) { throw new Error('Adobe Media Encoder is not installed'); }
        log.ame.push({ go: !!go, comps: items.filter((it) => it.status === RQItemStatus.QUEUED).map((it) => it.comp.name) });
      }
    };
    return rq;
  }
  const app = {
    version: '26.0x1',
    project: { activeItem: null, items: Object.assign([], { addFolder(name) {
          const f = { __folder: true, name: String(name), typeName: 'Folder', id: nextId++, parentFolder: null };
          f.remove = () => { const i = app.project.items.indexOf(f); if (i >= 0) { app.project.items.splice(i, 1); } f._removed = true; };
          app.project.items.push(f); return f; },
        addComp(name, w, h, pa, dur, fps) { const c = new CompItem(String(name), w, h, pa, dur, fps); app.project.items.push(c); return c; } }),
      get numItems() { return this.items.length; }, item(i) { if (i < 1 || i > this.items.length) { throw new Error('item index out of range: ' + i); } return this.items[i - 1]; },
      file: null, importFile,
      renderQueue: makeRQ() },
    beginUndoGroup() { log.undo++; log.maxUndoDepth = Math.max(log.maxUndoDepth, log.undo); },
    endUndoGroup() { log.undo--; },
    // runs later, once the calling script has returned (the tests run log.tasks themselves)
    scheduleTask(code, delay, repeat) { log.tasks.push({ code: String(code), delay, repeat: !!repeat }); return log.tasks.length; },
    findMenuCommandId(name) { return MENU[name] || 0; },
    executeCommand(id) {
      const name = Object.keys(MENU).find((k) => MENU[k] === id);
      if (!name) { throw new Error('executeCommand: unknown command ' + id); }
      log.commands.push(name);
      const c = app.project.activeItem, sel = c ? c.selectedLayers : [];
      if (name === 'Convert Audio to Keyframes' && c) { amplitudeLayer(c); }
      if (name === 'Track Motion' && sel[0] && sel[0].property('ADBE MTrackers')) { cmdBusy = true; try { addTracker(sel[0], null, [[]]); } finally { cmdBusy = false; } }
      if (name === 'Track Camera' && sel[0]) { const e = sel[0].property('ADBE Effect Parade').addProperty('ADBE 3D Tracker'); e.name = '3D Camera Tracker'; }
      if (name === 'Warp Stabilizer VFX' && sel[0]) { const e = sel[0].property('ADBE Effect Parade').addProperty('ADBE SubspaceStabilizer'); e.name = 'Warp Stabilizer'; }
    }
  };
  // a tracker with one keyframed track point per entry of points ([[t, [x, y]], ...])
  function addTracker(L, name, points) {
    const g = () => L.property('ADBE MTrackers');
    const tk = g().addProperty('ADBE MTracker');
    const nm = name || ('Tracker ' + g().numProperties);
    tk.name = nm;
    points.forEach((keys, i) => {
      const pt = g().property(nm).addProperty('ADBE MTracker Pt');
      pt.name = 'Track Point ' + (i + 1);
      const P = (mn) => g().property(nm).property('Track Point ' + (i + 1)).property(mn);
      for (const [t, v] of keys) { P('ADBE MTracker Pt Attach Pt').setValueAtTime(t, v); P('ADBE MTracker Pt Feature Center').setValueAtTime(t, v); }
    });
    return g().property(nm);
  }
  function newComp(name = 'Main', w = 1920, h = 1080, dur = 10, fps = 30) {
    const c = new CompItem(name, w, h, 1, dur, fps);
    app.project.activeItem = c;
    return c;
  }
  function FolderItem() {}
  Object.defineProperty(FolderItem, Symbol.hasInstance, { value: (o) => !!(o && o.__folder) });
  const globals = {
    app, CompItem, FolderItem, AVLayer, TextLayer, ShapeLayer, CameraLayer, LightLayer, Shape, KeyframeEase, TextDocument, SolidSource, FileSource,
    PropertyType, PropertyValueType, KeyframeInterpolationType, MaskMode, ParagraphJustification,
    BlendingMode, LightType, TrackMatteType, AutoOrientType, MarkerValue, File, Folder, ImportOptions, ImportAsType, RQItemStatus, $: { os: 'Linux x86_64', fileName: '', sleep() {} }
  };
  return { globals, app, log, prefs, strict, newComp, toComp, fromComp, toWorld, fromWorld, evaluate, layerProxy, Leaf, Group, findSuccessor, fsys, addTracker, amplitudeLayer };
}
