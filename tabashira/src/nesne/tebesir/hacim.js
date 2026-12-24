// Döşenen 3B gürültü hacmi (kodla, GPU'da dilim dilim). Tebeşirin pürüzü, kırıkları, çukurları ve tozun girdabı buradan okunur.
// r: 4 sekizli eğim gürültüsü (-1..1)   g: hücre uzaklığı, 12 hücre (0..1)   b: ince tane (0..1)   a: hücre uzaklığı, 6 hücre (0..1)
import * as THREE from 'three';
import { Gecis } from '../../cekirdek/motor.js';
import * as G from '../../cekirdek/glsl.js';
export function hacimKur(r, n = 128) {
  const rt = new THREE.WebGL3DRenderTarget(n, n, n, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }), t = rt.texture;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  const g = new Gecis(`precision highp float; precision highp int; in vec2 vUv; out vec4 o; uniform float z; ${G.gurultu}
    ivec3 sar(ivec3 p, int k){ return ((p % k) + k) % k; }
    float egT(vec3 p, int k, int s){ vec3 i = floor(p), f = p - i, u = f*f*f*(f*(f*6.0-15.0)+10.0); ivec3 c = ivec3(i), S = ivec3(s*37, s*59, s*83);
      #define _g(a,b,d) dot(normalize(rast3(sar(c+ivec3(a,b,d),k)+S)*2.0-1.0001), f - vec3(a,b,d))
      return 1.35*mix(mix(mix(_g(0,0,0),_g(1,0,0),u.x), mix(_g(0,1,0),_g(1,1,0),u.x), u.y), mix(mix(_g(0,0,1),_g(1,0,1),u.x), mix(_g(0,1,1),_g(1,1,1),u.x), u.y), u.z); }
    float dgT(vec3 p, int k, int s){ vec3 i = floor(p), f = p - i, u = f*f*(3.0-2.0*f); ivec3 c = ivec3(i), S = ivec3(s*37, s*59, s*83);
      #define _d(a,b,d) rast3(sar(c+ivec3(a,b,d),k)+S).x
      return mix(mix(mix(_d(0,0,0),_d(1,0,0),u.x), mix(_d(0,1,0),_d(1,1,0),u.x), u.y), mix(mix(_d(0,0,1),_d(1,0,1),u.x), mix(_d(0,1,1),_d(1,1,1),u.x), u.y), u.z); }
    float huT(vec3 p, int k, int s){ vec3 f = fract(p); ivec3 c = ivec3(floor(p)), S = ivec3(s*37, s*59, s*83); float d = 9.0; for(int z=-1;z<=1;z++) for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 q = vec3(x,y,z), h = rast3(sar(c+ivec3(x,y,z),k)+S); q += h - f; d = min(d, dot(q,q)); } return sqrt(d); }
    void main(){ vec3 p = vec3(vUv, z);
      float a = 0.533*egT(p*4.0,4,1) + 0.267*egT(p*8.0,8,2) + 0.133*egT(p*16.0,16,3) + 0.067*egT(p*32.0,32,4);
      o = vec4(a*1.6, min(1.0, huT(p*12.0,12,5)), 0.6*dgT(p*32.0,32,6) + 0.4*dgT(p*64.0,64,7), min(1.0, huT(p*6.0,6,8))); }`, { z: { value: 0 } }), kam = new THREE.Camera();
  for (let i = 0; i < n; i++) { if (i === n - 1) t.generateMipmaps = true; g.u.z.value = (i + 0.5) / n; r.setRenderTarget(rt, i); r.render(g.s, kam); }
  t.generateMipmaps = false; r.setRenderTarget(null); g.m.dispose(); return t;
}
export const hacimGLSL = /* glsl */`
#ifndef TEB_HACIM
#define TEB_HACIM
precision highp sampler3D;
uniform sampler3D hac;
vec4 tbHc(vec3 p, float l){ return textureLod(hac, p, l); }
vec3 tbHc3(vec3 p, float l){ return vec3(textureLod(hac, p, l).r, textureLod(hac, p.yzx+vec3(0.37,0.11,0.73), l).r, textureLod(hac, p.zxy+vec3(0.81,0.59,0.23), l).r); }
#endif
`;
