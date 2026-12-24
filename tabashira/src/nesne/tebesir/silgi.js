// Tahta silgisi: tornadan çıkmış ahşap sırt, altında yan yana keçe şeritler. Yıllardır elde: vernik köşelerde uçmuş, keçe toza doymuş.
// Yerel eksen (mm): x uzun kenar, y kısa kenar, z sırta doğru; keçe yüzü z = -21.
import * as THREE from 'three';
import * as G from '../../cekirdek/glsl.js';
import { hacimGLSL } from './hacim.js';
import { isikliGLSL, KUTU } from './govde.js';
import { SILGI } from '../../cekirdek/kalem.js';
import { TAHTA, OLUK } from '../../cekirdek/dunya.js';
const A = (SILGI.en * 500).toFixed(2), B = (SILGI.boy * 500).toFixed(2), C = (SILGI.yuk * 500).toFixed(2);
const sdf = /* glsl */`
uniform mat3 sR; uniform vec3 sP;
float tbSmax(float a, float b, float k){ float h = max(k - abs(a-b), 0.0)/k; return max(a,b) + h*h*k*0.25; }
float tbKutu(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q,0.0)) + min(max(q.x,max(q.y,q.z)),0.0) - r; }
float tbAhsap(vec3 p){ float d = tbKutu(p - vec3(0,0,11.2), vec3(${A}, ${B}, 9.8), 3.4); float o = length(vec2(abs(p.y) - 32.6, p.z - 10.6)) - 8.2; return tbSmax(d, -o, 2.0); }                 // iki yanda parmak oluğu
float tbKece(vec3 p){ float d = tbKutu(p - vec3(0,0,-10.2), vec3(73.6, 26.6, 10.8), 1.7); return d; }
float tbSilgi(vec3 p){ return min(tbAhsap(p), tbKece(p)); }
`;
export function silgiKur(b, hac, isk) {
  const u = { ...b.isik.U, ...isk, hac: { value: hac }, sR: { value: new THREE.Matrix3() }, sP: { value: new THREE.Vector3() }, uKam: b.U.uKam, uPiksel: b.U.uPiksel, zP: { value: new THREE.Vector2() }, sTem: { value: 0 }, sDol: { value: 0.6 }, sYN: { value: new THREE.Vector3(0, 0, 1) } };
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: true,
    vertexShader: `uniform mat3 sR; uniform vec3 sP; out vec3 yq; void main(){ yq = position*vec3(${A}*2.0+4.0, ${B}*2.0+4.0, ${C}*2.0+5.0); gl_Position = projectionMatrix*viewMatrix*vec4(sP + sR*yq*0.001, 1.0); }`,
    fragmentShader: `precision highp float; precision highp int; in vec3 yq; out vec4 o; uniform vec3 uKam, sYN; uniform vec2 zP; uniform float uPiksel, sTem, sDol; ${isikliGLSL(b)} ${G.gurultu} ${G.isik} ${hacimGLSL} ${sdf}
    // tur: 0 ahşap, 1 keçe
    float tbAlan(vec3 p, float lb, out float tur){
      float lo = tbHc(p/160.0 + 0.3, lb-7.3).r, a = tbAhsap(p), k = tbKece(p); tur = a < k ? 0.0 : 1.0; if(min(a,k) > 4.0) return min(a,k) - 1.6;
      // köşeleri yenmiş ahşap, birkaç vuruk
      vec3 e = vec3(${A},${B},9.8) - abs(p - vec3(0,0,11.2)); float ke = min(min(e.x+e.y, e.y+e.z), e.x+e.z); vec4 n = tbHc(p/34.0, lb-5.1); a += 0.75*max(0.0, 0.5 + 1.2*n.r - ke*0.14)*smoothstep(9.0, 0.0, ke) + 1.1*smoothstep(0.20, 0.06, tbHc(p/95.0 + 0.4, lb-6.6).a)*smoothstep(0.0, 0.2, lo+0.1) + 0.05*n.r;
      a += 0.09*smoothstep(0.35, 0.60, tbHc(vec3(p.x*0.045, p.y, p.z)/9.0, lb-3.2).r);                                                                                   // damar oluğu
      // keçe: yedi şerit, aralarında yarık; ağzı tüylü ve ezik
      float sy = p.y/7.6, si = floor(sy + 0.5), yf = (sy - si)*7.6, ya = 3.8 - abs(yf), alt = smoothstep(-9.0, -21.0, p.z); vec4 f1 = tbHc(p/11.0 + si*0.37, lb-3.5), f2 = tbHc(p/4.6 + si*0.13, lb-2.2);
      k += 2.6*smoothstep(1.15, 0.0, ya + 0.5*f1.r)*smoothstep(-15.0, -21.0, p.z); k += (0.55*f1.r + 0.55*(f2.b-0.5) + 0.32*f2.r)*(0.55 + 0.75*alt) + 0.9*lo*alt + 0.9*alt*max(0.0, tbHc(vec3(si*0.31, p.x/120.0, 0.4), lb-6.9).r);
      tur = a < k ? 0.0 : 1.0; return min(a, k); }
    void main(){ vec3 ro = (uKam - sP)*sR*1000.0, rd = normalize(yq - ro), iv = 1.0/rd, bb = vec3(${A}+2.0, ${B}+2.0, ${C}+2.5), a0 = (-bb-ro)*iv, c0 = (bb-ro)*iv, mn = min(a0,c0), mx = max(a0,c0); float t = max(max(mn.x,mn.y),max(mn.z,0.0)), t1 = min(mx.x,min(mx.y,mx.z)), tur, en = 1e9, tE = t; if(t1 <= t) discard; bool vur = false;
      for(int i=0;i<64;i++){ float pr = uPiksel*t, d = tbAlan(ro+rd*t, log2(pr*128.0), tur); if(d < max(0.3*pr, 0.02)){ vur = true; break; } if(d < en*pr){ en = d/pr; tE = t; } t += max(d*0.75, 0.15*pr); if(t > t1) break; }
      float kap = 1.0; if(!vur){ kap = 1.0 - en; if(kap < 0.02) discard; t = tE; }
      vec3 q = ro + rd*t; float pr = uPiksel*t, lb = log2(pr*128.0), h = max(0.10, 0.55*pr), x; vec2 e = vec2(1,-1)*h; tbAlan(q, lb, tur);
      vec3 n = normalize(e.xyy*tbAlan(q+e.xyy,lb,x) + e.yyx*tbAlan(q+e.yyx,lb,x) + e.yxy*tbAlan(q+e.yxy,lb,x) + e.xxx*tbAlan(q+e.xxx,lb,x));
      vec3 wp = sP + sR*q*0.001, N = sR*n, v = -(sR*rd), l = tbYon(), lq = l*sR;
      float ao = 1.0; { float w = 0.6, tp = 0.0; for(int i=0;i<4;i++){ float k = i==0?0.7:i==1?2.0:i==2?5.0:11.0; tp += w*clamp(1.0 - tbAlan(q+n*k, lb+1.0, x)/k, 0.0, 1.0); w *= 0.6; } ao = clamp(1.0 - 0.75*tp, 0.0, 1.0); }
      float go = 1.0; { float s = 0.5 + pr; vec3 p0 = q + n*(0.2 + 0.3*pr); for(int i=0;i<14;i++){ float d = tbAlan(p0+lq*s, lb+0.5, x); go = min(go, 0.5 + 0.5*d/(s*0.05+0.08)); s += clamp(d, 0.4, 7.0); if(go < 0.0 || s > 60.0) break; } go = smoothstep(0.0, 1.0, clamp(go,0.0,1.0)); }
      vec3 alb; float pz, sp; vec4 n1 = tbHc(q/34.0, lb-5.1), n2 = tbHc(q/9.0 + 0.2, lb-3.2); float lo = tbHc(q/160.0+0.3, lb-7.3).r;
      if(tur < 0.5){ // ahşap: kayın, koyulmuş vernik; damar x boyunca
        float da = tbHc(vec3(q.x*0.030, q.y + 1.5*lo*8.0, q.z)/26.0, lb-4.7).r, li = tbHc(vec3(q.x*0.045, q.y, q.z)/6.0, lb-2.6).b; vec3 w = mix(vec3(0.150,0.070,0.028), vec3(0.300,0.158,0.066), clamp(0.5 + 1.1*da + 0.5*(li-0.5), 0.0, 1.0));
        vec3 ee = vec3(${A},${B},9.8) - abs(q - vec3(0,0,11.2)); float ke = min(min(ee.x+ee.y, ee.y+ee.z), ee.x+ee.z), as = smoothstep(5.5, 0.5, ke + 5.0*n1.r + 2.0*(n2.b-0.5)); as = max(as, 0.55*smoothstep(0.14, 0.42, n1.r + 0.5*lo)*smoothstep(12.0, 20.0, q.z)); alb = mix(w, vec3(0.42,0.295,0.175)*(0.72+0.56*li), as);
        // un: bütün sırta sinmiş ince film, damarların içinde daha ak; parmakların değdiği yanlarda silik izler, oluklarda birikinti
        float film = 0.10 + 0.34*smoothstep(-0.35, 0.45, tbHc(vec3(q.x*0.6, q.y, q.z)/88.0+0.6, lb-6.46).r + 0.30*n1.r) + 0.30*(li-0.45) + 0.22*(n2.b-0.5), par = smoothstep(0.10, 0.34, tbHc(vec3(q.x, q.y*0.55, q.z*0.55)/47.0+0.1, lb-5.55).r + 0.12*n2.r)*smoothstep(13.0, 24.0, abs(q.y) + 0.5*max(0.0, 14.0-q.z)), oy = exp(-pow((abs(q.y)-25.2)/2.4,2.0))*exp(-pow((q.z-9.0)/6.0,2.0));
        float toz = clamp(film + 0.34*par*(0.6+0.8*(n2.b-0.2)) + 0.55*oy*(0.5+n2.b*0.7) + 0.30*(1.0-ao) + 0.40*smoothstep(5.0,0.5,q.z + 2.0*n1.r), 0.0, 0.92); alb = mix(alb, vec3(0.70,0.69,0.655), toz*0.74); pz = mix(0.36, 0.85, max(toz, as*0.8)); sp = (1.0-toz)*(1.0-0.6*as);
      } else { // keçe: koyu yünün içine işlemiş ak toz; ağzı bembeyaz, yanları lekeli
        float alt = smoothstep(-4.0, -20.5, q.z + 5.0*n1.r + 2.5*n2.r), li = tbHc(q/3.4, lb-1.8).b; vec3 y = vec3(0.085,0.088,0.080)*(0.6+0.8*li); float doy = clamp(alt*1.10*sDol + 0.30*n1.r + 0.25*(li-0.5) + 0.12, 0.0, 1.0); alb = mix(y, vec3(0.76,0.75,0.71)*(0.80+0.30*li), smoothstep(0.02, 0.85, doy)); alb *= 0.55 + 0.45*ao; pz = 0.98; sp = 0.0; }
      float nl = dot(N,l), nv = max(dot(N,v),1e-3), up = 0.5 + 0.5*dot(N, sYN); up = mix(up, 1.0, 0.12); vec3 S = tbGun(wp + N*0.004);
      float sk = dot(l,v) - nl*nv; vec3 L = alb*S*max(nl,0.0)*go*(0.76 + 0.30*max(sk,0.0)/max(max(nl,nv),1e-3))*1.04 + alb*tbCevre(wp,N)*ao*up + alb*S*0.018*up;
      if(sp > 0.0){ vec3 H = normalize(l+v); float nh = max(dot(N,H),0.0); L += S*3.14159*D_ggx(nh,pz*pz)*V_smith(nv,max(nl,1e-3),pz*pz)*max(nl,0.0)*go*(0.04+0.96*pow(1.0-max(dot(v,H),0.0),5.0))*sp; vec3 r = reflect(-v,N); L += sp*ao*tbCevre(wp, r)*(0.035 + 0.5*pow(1.0-nv,5.0)); }
      float zg = (viewMatrix*vec4(wp,1.0)).z; gl_FragDepth = clamp((zP.x*zg + zP.y)/(-zg)*0.5 + 0.5, 0.0, 1.0); o = vec4(min(max(L,0.0),400.0), kap); }` });
  const o = new THREE.Mesh(KUTU, m); o.frustumCulled = false; o.renderOrder = 18;
  // gölge: tahtaya (z) ya da oluğa (y) serilen örtü
  const gm = (N) => { const gu = { ...b.isik.U, ...isk, sR: u.sR, sP: u.sP, dK: { value: new THREE.Vector4() }, dN: { value: N }, guc: { value: 1 } }, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0], 3)); const yatay = N.y > 0.5;
    const s = new THREE.Mesh(g, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: gu, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: `uniform vec4 dK; out vec3 wp; void main(){ vec2 k = mix(dK.xy, dK.zw, position.xy); wp = ${yatay ? `vec3(k.x, ${(OLUK.y + 0.0001).toFixed(4)}, k.y)` : `vec3(k, ${(TAHTA.z + 0.0001).toFixed(4)})`}; gl_Position = projectionMatrix*viewMatrix*vec4(wp,1.0); }`,
      fragmentShader: `precision highp float; precision highp int; in vec3 wp; out vec4 o; uniform vec3 dN; ${isikliGLSL(b)} ${sdf} void main(){ vec3 l = tbYon(), p = (wp - sP)*sR*1000.0, d = l*sR, nq = dN*sR; float gol = 1.0, res = 1.0, t = 0.6;
        for(int i=0;i<22;i++){ float h = tbSilgi(p + d*t); res = min(res, h/(t*0.0055 + 0.12)); if(res < -1.0) break; t += clamp(h, 0.6, 30.0); if(t > 260.0) break; } res = clamp(res,-1.0,1.0); gol = 0.25*(1.0+res)*(1.0+res)*(2.0-res);
        float ao = 0.0, w = 0.45; for(int i=0;i<4;i++){ float h = i==0?2.0:i==1?7.0:i==2?18.0:40.0; ao += w*clamp(1.0 - tbSilgi(p + nq*h)/h, 0.0, 1.0); w *= 0.75; } ao = 1.0 - clamp(ao*0.85, 0.0, 0.94);
        vec3 S = tbGun(wp)*max(dot(dN,l),0.0), A = tbCevre(wp,dN) + 0.004; o = vec4((A*ao + S*gol)/(A+S), 1.0); }` })); s.frustumCulled = false; s.renderOrder = 9; return { s, gu }; };
  const gT = gm(new THREE.Vector3(0, 0, 1)), gO = gm(new THREE.Vector3(0, 1, 0)), R = new THREE.Matrix4();
  return { L: [gT.s, gO.s, o], u, guncelle(g, kam) {
    const e = kam.projectionMatrix.elements; u.zP.value.set(e[10], e[14]); u.sP.value.copy(g.p); u.sR.value.setFromMatrix4(R.makeRotationFromQuaternion(g.q)); u.sTem.value = g.temas; const f = g.p.z - TAHTA.z, l = b.isik.U.gYon.value; u.sYN.value.set(0, 0, 1).lerp(new THREE.Vector3(0, 1, 0), g.p.y < OLUK.y + 0.06 ? 1 : 0);
    // tahtaya düşen gölgenin kapsadığı dikdörtgen
    const k = Math.max(0, f) + 0.03, sx = -l.x / l.z * k, sy = -l.y / l.z * k, r = 0.10; gT.gu.dK.value.set(Math.max(TAHTA.x0, g.p.x - r + Math.min(0, sx)), Math.max(TAHTA.y0, g.p.y - r + Math.min(0, sy)), Math.min(TAHTA.x1, g.p.x + r + Math.max(0, sx)), Math.min(TAHTA.y1, g.p.y + r + Math.max(0, sy))); gT.s.visible = f < 0.45 && gT.gu.dK.value.w > gT.gu.dK.value.y;
    gO.s.visible = g.p.y < OLUK.y + 0.25; gO.gu.dK.value.set(g.p.x - 0.12, 0.063, g.p.x + 0.34, 0.1215);
  } };
}
