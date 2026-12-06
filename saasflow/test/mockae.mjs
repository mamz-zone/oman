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

const clone = (v) => (Array.isArray(v) ? v.map(clone) : (v instanceof Shape ? cloneShape(v) : (v instanceof TextDocument ? Object.assign(new TextDocument(v.text), v) : v)));
function cloneShape(s) { const n = new Shape(); n.vertices = clone(s.vertices); n.inTangents = clone(s.inTangents); n.outTangents = clone(s.outTangents); n.closed = s.closed; return n; }

// ---------------------------------------------------------------------------
// property definitions
// ---------------------------------------------------------------------------
// leaf: { mn, name, dims: 1|2|3|4|'shape'|'text'|'layer'|'mask', value, spatial, max, noExpr }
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
  'ADBE Drop Shadow': ['Drop Shadow', [L4('ADBE Drop Shadow-0001', 'Shadow Color', [0, 0, 0, 1]), L1('ADBE Drop Shadow-0002', 'Opacity', 127.5, { max: 255 }),
    L1('ADBE Drop Shadow-0003', 'Direction', 135), L1('ADBE Drop Shadow-0004', 'Distance', 5), L1('ADBE Drop Shadow-0005', 'Softness', 0), L1('ADBE Drop Shadow-0006', 'Shadow Only', 0)]],
  'ADBE Fill': ['Fill', [{ mn: 'ADBE Fill-0010', name: 'Fill Mask', dims: 'mask', value: 0 }, L1('ADBE Fill-0007', 'All Masks', 0), L4('ADBE Fill-0002', 'Color', [1, 0, 0, 1]),
    L1('ADBE Fill-0006', 'Invert', 0), L1('ADBE Fill-0003', 'Horizontal Feather', 0), L1('ADBE Fill-0004', 'Vertical Feather', 0), L1('ADBE Fill-0005', 'Opacity', 1, { max: 1 })]],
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
    L1('ADBE Set Matte3-0003', 'Invert Matte', 0), L1('ADBE Set Matte3-0004', 'If Layer Sizes Differ', 1), L1('ADBE Set Matte3-0005', 'Composite Matte with Original', 1), L1('ADBE Set Matte3-0006', 'Premultiply Matte Layer', 1)]]
};
function fxDef(mn) {
  const f = FX[mn];
  if (!f) { return null; }
  return { mn, name: f[0], kids: f[1].map((k) => Object.assign({}, k)), effect: true };
}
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
  'ADBE Text Anchor Point 3D': () => L3('ADBE Text Anchor Point 3D', 'Anchor Point', [0, 0, 0])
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
    L1('ADBE Vector Stroke Width', 'Stroke Width', 2), L1('ADBE Vector Stroke Line Cap', 'Line Cap', 1), L1('ADBE Vector Stroke Line Join', 'Line Join', 1)] })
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
export function createAE() {
  const log = { exprSet: [], undo: 0, maxUndoDepth: 0 };
  const prefs = { createAtCTI: false };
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
    remove() {
      this._chk();
      const top = this._topGroup();
      const a = this._parent._kids;
      a.splice(a.indexOf(this), 1);
      this._invalidateSubtree();
      if (top !== this) { for (const k of top._kids) { k._invalidateSubtree(); } }
      revalidate(top);
    }
  }
  // after a structural change, the live tree is reachable again through fresh lookups:
  // we model that by handing out *new* wrapper objects; simplest equivalent: mark nodes invalid,
  // then rebuild node identities so later lookups return valid objects.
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
      return this._kids.find((c) => c.matchName === k) || this._kids.find((c) => c._name === k) || null;
    }
    canAddProperty(mn) { return !!(this._def.add && this._def.add(mn)); }
    addProperty(mn) {
      this._chk();
      const d = this._def.add ? this._def.add(mn) : null;
      if (!d) { throw new Error('Can not add a property with name "' + mn + '" to this PropertyGroup (' + this.matchName + ')'); }
      const p = build(d, this, this._layer);
      this._kids.push(p);
      const top = this._topGroup();
      for (const k of top._kids) { k._invalidateSubtree(); }
      revalidate(top);
      return findSuccessor(p);
    }
    get maskMode() { this._chk(); return this._maskMode; }
    set maskMode(v) { this._chk(); if (!this._def.mask) { throw new Error('not a mask'); } this._maskMode = v; }
    get selected() { return false; }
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
    get canSetExpression() { return !this._def.noExpr && this._def.dims !== 'layer' && this._def.dims !== 'mask'; }
    get expression() { this._chk(); return this._expr; }
    set expression(s) {
      this._chk();
      if (!this.canSetExpression) { throw new Error('cannot set expression on ' + this.matchName); }
      this._expr = String(s);
      this._exprOn = true;
      if (this._expr) { log.exprSet.push({ prop: this, code: this._expr }); }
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
      this._sep = !!v;
      if (v) { const g = this._parent; for (let i = 0; i < 3; i++) { g.property('ADBE Position_' + i)._value = cur[i] || 0; } }
    }
    _coerce(v) {
      const d = this.dims;
      if (d === 'layer') { return v; }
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
      if (this._keys.length) { throw new Error('setValue on keyframed property ' + this.matchName); }
      if (this._def.dims === 'layer') { this._ref = v > 0 ? this._layer._comp.layer(v) : null; return; }
      if (this._def.dropdown && this._items && (v < 1 || v > this._items.length)) { throw new Error('dropdown value out of range'); }
      if (this._def.posDim !== undefined) { this._value = this._coerce(v); return; }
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
          return lerp(k[i].v, k[i + 1].v, u);
        }
      }
      return clone(this._value);
    }
    _static(t) { return this._staticRaw(t); }
    _post(t, extra) {
      if (!this._expr || !this._exprOn) { return this._static(t); }
      return evaluate(this, t, extra);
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
    setTemporalContinuousAtKey() {}
    setTemporalAutoBezierAtKey() {}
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
  class Layer {
    constructor(comp, kind, name) {
      this._comp = comp; this._kind = kind; this._name = name;
      // 'Create Layers at Composition Start Time' off: new layers start at the playhead
      const t0 = prefs.createAtCTI ? comp.time : 0;
      this._start = t0; this._in = t0; this._out = t0 + comp.duration; this._srcDur = null;
      this.motionBlur = false;
      this._parentLayer = null; this._3d = false; this.comment = ''; this.label = 1; this.shy = false; this.enabled = true; this.guideLayer = false;
      this.selectedProperties = []; this._removed = false; this.id = nextId++;
      const kids = [{ mn: 'ADBE Mask Parade', name: 'Masks', indexed: true, kids: [], add: (mn) => (mn === 'ADBE Mask Atom' ? MASK_ATOM() : null) },
        { mn: 'ADBE Effect Parade', name: 'Effects', indexed: true, kids: [], add: fxDef }, transformDef(false)];
      if (kind === 'text') {
        kids.push({ mn: 'ADBE Text Properties', name: 'Text', kids: [{ mn: 'ADBE Text Document', name: 'Source Text', dims: 'text', value: new TextDocument('') },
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
    get name() { this._chk(); return this._name; }
    set name(v) { this._chk(); this._name = String(v); }
    get containingComp() { return this._comp; }
    get parent() { return this._parentLayer; }
    set parent(v) { this._parentLayer = v || null; }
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
    setParentWithJump(P) {
      const t = this._comp.time;
      const c = toComp(this, anchorOf(this, t), t);
      this._parentLayer = P || null;
      const local = P ? fromComp(P, c, t) : c;
      const pos = this.property('ADBE Transform Group').property('ADBE Position');
      pos._value = this._3d ? [local[0], local[1], local[2] || 0] : [local[0], local[1]];
    }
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
      for (const L of a) { if (L._parentLayer === this) { L._parentLayer = null; } }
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
    _add(L) { this._comp._layers.unshift(L); return L; }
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
    addFootage(name, w, h) {
      const L = new AVLayer(this._comp, 'footage', name, w, h);
      L.source = { mainSource: new FileSource(), width: w, height: h };
      L._srcDur = this._comp.duration;
      this._init(L, [w / 2, h / 2]);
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
      this.motionBlur = false;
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
    get numLayers() { return this._layers.length; }
    layer(k) {
      if (typeof k === 'number') { if (k < 1 || k > this._layers.length) { throw new Error('layer index out of range: ' + k); } return this._layers[k - 1]; }
      return this._layers.find((L) => L._name === k) || null;
    }
    get selectedLayers() { return this._selection.filter((L) => !L._removed); }
    select(list) { this._selection = list.slice(); }
  }

  // ---------------------------------------------------------------------------
  // transforms (2D, with z passed through)
  // ---------------------------------------------------------------------------
  const tg = (L) => L.property('ADBE Transform Group');
  function anchorOf(L, t) { return tg(L).property('ADBE Anchor Point')._post(t); }
  function localToParent(L, p, t) {
    const T = tg(L);
    const A = T.property('ADBE Anchor Point')._post(t), P = T.property('ADBE Position')._post(t), S = T.property('ADBE Scale')._post(t);
    const r = T.property('ADBE Rotate Z')._post(t) * Math.PI / 180;
    const dx = (p[0] - A[0]) * S[0] / 100, dy = (p[1] - A[1]) * S[1] / 100;
    const out = [P[0] + dx * Math.cos(r) - dy * Math.sin(r), P[1] + dx * Math.sin(r) + dy * Math.cos(r)];
    if (p.length > 2 || P.length > 2) { out.push((P[2] || 0) + ((p[2] || 0) - (A[2] || 0))); }
    return out;
  }
  function parentToLocal(L, p, t) {
    const T = tg(L);
    const A = T.property('ADBE Anchor Point')._post(t), P = T.property('ADBE Position')._post(t), S = T.property('ADBE Scale')._post(t);
    const r = T.property('ADBE Rotate Z')._post(t) * Math.PI / 180;
    const dx = p[0] - P[0], dy = p[1] - P[1];
    const ux = dx * Math.cos(r) + dy * Math.sin(r), uy = -dx * Math.sin(r) + dy * Math.cos(r);
    const out = [A[0] + ux / (S[0] / 100 || 1e-9), A[1] + uy / (S[1] / 100 || 1e-9)];
    if (p.length > 2) { out.push((A[2] || 0) + (p[2] - (P[2] || 0))); }
    return out;
  }
  function toComp(L, p, t) { let q = p.slice(); let cur = L; let guard = 0; while (cur && guard++ < 50) { q = localToParent(cur, q, t); cur = cur._parentLayer; } return q; }
  function fromComp(L, p, t) {
    const chain = []; let cur = L; let guard = 0;
    while (cur && guard++ < 50) { chain.unshift(cur); cur = cur._parentLayer; }
    let q = p.slice();
    for (const c of chain) { q = parentToLocal(c, q, t); }
    return q;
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
      get value() { return leaf._post(t, extra); },
      valueAtTime: (tt) => leaf._post(tt, extra),
      velocityAtTime: (tt) => velocity(leaf, tt),
      get numKeys() { return leaf._keys.length; },
      key: (n) => ({ time: leaf._key(n).t, value: clone(leaf._key(n).v), index: n }),
      valueOf() { return leaf._post(t, extra); }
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
      get yRotation() { return tp('ADBE Rotate Y'); }, get orientation() { return tp('ADBE Orientation'); }, get opacity() { return tp('ADBE Opacity'); }
    } : null;
    return {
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
      fromComp: (p, tt) => fromComp(L, vec(p), tt === undefined ? t : tt)
    };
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
      const p = typeof k === 'number' ? e._kids[k - 1] : e._kids.find((x) => x._name === k || x.matchName === k);
      if (!p) { throw new Error('effect param missing: ' + name + ' / ' + k); }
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
      Object.defineProperty(env, 'value', { get: () => { const v = leaf._static(t); return (leaf._def.dims === 'text') ? (typeof v === 'string' ? v : v.text) : v; } });
      env.thisLayer = lp;
      env.thisProperty = propProxy(leaf, t, extra);
      env.thisComp = {
        width: C.width, height: C.height, duration: C.duration, frameDuration: C.frameDuration, numLayers: C.numLayers,
        layer: (k) => layerProxy(C.layer(k), t)
      };
      Object.defineProperty(env, 'numKeys', { get: () => leaf._keys.length });
      env.key = (n) => ({ time: leaf._key(n).t, value: clone(leaf._key(n).v), index: n });
      env.nearestKey = (tt) => {
        if (!leaf._keys.length) { throw new Error('nearestKey: no keys'); }
        let best = 0;
        leaf._keys.forEach((k, i) => { if (Math.abs(k.t - tt) < Math.abs(leaf._keys[best].t - tt)) { best = i; } });
        return { time: leaf._keys[best].t, index: best + 1, value: clone(leaf._keys[best].v) };
      };
      env.velocityAtTime = (tt) => velocity(leaf, tt);
      env.valueAtTime = (tt) => leaf._static(tt);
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
  const app = {
    project: { activeItem: null },
    beginUndoGroup() { log.undo++; log.maxUndoDepth = Math.max(log.maxUndoDepth, log.undo); },
    endUndoGroup() { log.undo--; }
  };
  function newComp(name = 'Main', w = 1920, h = 1080, dur = 10, fps = 30) {
    const c = new CompItem(name, w, h, 1, dur, fps);
    app.project.activeItem = c;
    return c;
  }
  const globals = {
    app, CompItem, AVLayer, TextLayer, ShapeLayer, CameraLayer, LightLayer, Shape, KeyframeEase, TextDocument, SolidSource, FileSource,
    PropertyType, PropertyValueType, KeyframeInterpolationType, MaskMode, ParagraphJustification
  };
  return { globals, app, log, prefs, newComp, toComp, fromComp, evaluate, layerProxy, Leaf, Group, findSuccessor };
}
