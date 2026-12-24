// Tahtanın çerçevesi ve tebeşir oluğu: köşeleri 45 derece birleşen, verniği yıllarca ellenmiş ahşap; olukta ve alt pervazda biriken toz.
import * as THREE from 'three';
import * as G from '../../cekirdek/glsl.js';
import { TAHTA as T, OLUK } from '../../cekirdek/dunya.js';
import { AR } from '../../cekirdek/dil.js';

/** Kesiti (u: dışa doğru, z: duvardan) dört kenar boyunca döndürür; her nokta kendi dikdörtgenini çizer, köşeler kendiliğinden gönyeli olur. */
function cerceveGeo() {
  const w = T.cerceve, z = T.cerceveZ, K = []; const yay = (cu, cz, r, a0, a1, n) => { for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; K.push([cu + r * Math.cos(a), cz + r * Math.sin(a)]); } };
  K.push([0, 0.034]); yay(0.0028, z - 0.0028, 0.0028, 180, 90, 5); yay(w - 0.0060, z - 0.0060, 0.0060, 90, 0, 7); K.push([w, 0.0]);
  const P = [], N = [], A = [], B = [], I = [], cx = (T.x0 + T.x1) / 2, cy = (T.y0 + T.y1) / 2, yx = (T.x1 - T.x0) / 2, yy = (T.y1 - T.y0) / 2, ar = [0]; for (let i = 1; i < K.length; i++) ar.push(ar[i - 1] + Math.hypot(K[i][0] - K[i - 1][0], K[i][1] - K[i - 1][1]));
  const kenar = [[1, 0, 0, 1, yx, yy], [1, 0, 0, -1, yx, yy], [0, 1, -1, 0, yy, yx], [0, 1, 1, 0, yy, yx]];     // boyuna yön, dışa yön, yarı boy, merkezden uzaklık
  kenar.forEach(([ax, ay, ox, oy, yb, uz], id) => { const ns = 36, b0 = P.length / 3; K.forEach(([u, zz], i) => { const p = K[Math.max(0, i - 1)], q = K[Math.min(K.length - 1, i + 1)], du = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(du, dz) || 1, nu = -dz / L, nz = du / L;
      for (let j = 0; j <= ns; j++) { const s = (j / ns * 2 - 1) * (yb + u), eg = 0.0007 * Math.sin(s * 2.1 + id * 2) * Math.min(1, (yb - Math.abs(s)) * 4 + 0.0); P.push(cx + ax * s + ox * (uz + u), cy + ay * s + oy * (uz + u), Math.max(0, zz + (zz > 0.05 ? eg * 0.4 : 0))); N.push(ox * nu, oy * nu, nz); A.push(s, u, ar[i], id); B.push(yb + u - Math.abs(s)); } });
    for (let i = 0; i < K.length - 1; i++) for (let j = 0; j < ns; j++) { const a = b0 + i * (ns + 1) + j, c = a + ns + 1; I.push(a, c, a + 1, a + 1, c, c + 1); } });
  // oluk: x boyunca uzayan kesit (z, y)
  const yo = OLUK.y, X0 = T.x0 - w + 0.004, X1 = T.x1 + w - 0.004, O = [[0.0, yo - 0.0005], [0.1215, yo - 0.0005]]; const kav = (cz, cy2, r, a0, a1, n) => { for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; O.push([cz + r * Math.cos(a), cy2 + r * Math.sin(a)]); } };
  O.push([0.1235, yo + 0.0010]); O.push([0.1250, yo + 0.0060]); kav(0.1282, yo + 0.0070, 0.0030, 160, 90, 3); kav(0.1352, yo + 0.0052, 0.0048, 90, 0, 5); kav(0.1360, yo - 0.0190, 0.0040, 0, -90, 4); O.push([0.0, yo - 0.0230]);
  const ao = [0]; for (let i = 1; i < O.length; i++) ao.push(ao[i - 1] + Math.hypot(O[i][0] - O[i - 1][0], O[i][1] - O[i - 1][1])); { const ns = 60, b0 = P.length / 3; O.forEach(([zz, y], i) => { const p = O[Math.max(0, i - 1)], q = O[Math.min(O.length - 1, i + 1)], dz = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dz, dy) || 1; for (let j = 0; j <= ns; j++) { const x = X0 + (X1 - X0) * j / ns; P.push(x, y + 0.0006 * Math.sin(x * 1.7 + 1), zz); N.push(0, dz / L, -dy / L); A.push(x, zz, ao[i], 4); B.push(1); } });
    for (let i = 0; i < O.length - 1; i++) for (let j = 0; j < ns; j++) { const a = b0 + i * (ns + 1) + j, c = a + ns + 1; I.push(a, a + 1, c, a + 1, c + 1, c); }
    for (const [x, nx] of [[X0, -1], [X1, 1]]) { const b1 = P.length / 3; P.push(x, yo - 0.012, 0.07); N.push(nx, 0, 0); A.push(0, 0.07, 0, 5); B.push(1); O.forEach(([zz, y]) => { P.push(x, y, zz); N.push(nx, 0, 0); A.push(y, zz, 0, 5); B.push(1); }); for (let i = 0; i < O.length - 1; i++) I.push(b1, b1 + 1 + i, b1 + 2 + i); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('ka', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('gonye', new THREE.Float32BufferAttribute(B, 1)); g.setIndex(I); return g;
}

export function cerceveKur(b, U) {
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { ...b.isik.U, uKam: b.U.uKam, uYeni: U.uYeni },
    vertexShader: `in vec4 ka; in float gonye; out vec3 wp, nn; out vec4 k; out float gn; void main(){ wp = position; nn = normal; k = ka; gn = gonye; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }`,
    fragmentShader: `precision highp float; precision highp int; in vec3 wp, nn; in vec4 k; in float gn; out vec4 o; uniform vec3 uKam; uniform float uYeni; ${b.isikGLSL} ${G.gurultu} ${G.isik}
    float px;
    float gor(float dalga){ return 1.0 - smoothstep(0.25, 0.8, px/dalga); }                                  // bu dalga boyu pikselde görünür mü
    vec4 ahsap(vec2 q, float id, float yip){ // q: boyuna, enine (m). rgb renk, a: pürüz
      float s = id*13.7; vec2 e = vec2(q.x*0.9 + s, q.y*11.0 + s*0.7); float eg = 0.010*(dg2(vec2(q.x*0.8 + s, 1.0)) - 0.5) + 0.0045*(dg2(vec2(q.x*3.1 + s, 4.0)) - 0.5);
      float en = q.y + eg, yil = en*(id < 3.5 ? 92.0 : 70.0) + 2.6*dg2(vec2(en*34.0 + s, q.x*0.30 + s)) + 1.3*dg2(vec2(en*105.0 + s, q.x*0.9)) + 0.5*dg2(vec2(q.x*2.4 + s, en*50.0)) + s*3.0, h = fract(yil), hal = smoothstep(0.05, 0.70, h)*(1.0 - smoothstep(0.80, 1.0, h)); hal = mix(0.45, hal, 0.35 + 0.65*dg2(vec2(yil*0.37 + s, q.x*0.7)));   // yıl halkası: aralığı ve koyuluğu düzensiz
      float lif = mix(0.5, dg2(vec2(q.x*21.0 + s, q.y*2600.0)), gor(0.0004)), lif2 = mix(0.5, dg2(vec2(q.x*7.0 + s, q.y*760.0)), gor(0.0014)), goz = smoothstep(0.72, 0.90, dg2(vec2(q.x*95.0 + s, q.y*2900.0)))*gor(0.0004)*(0.4+0.6*hal);
      vec3 c = mix(vec3(0.102,0.049,0.022), vec3(0.186,0.098,0.045), 0.25 + 0.60*hal*0.75 + 0.35*(lif2-0.5)); c *= 0.80 + 0.42*lif; c *= 1.0 - 0.55*goz; c *= 0.78 + 0.5*(fbm2(e*vec2(1.0,0.5), 3)*0.5+0.5);
      vec3 cig = mix(vec3(0.205,0.140,0.086), vec3(0.300,0.215,0.138), 0.5*lif2 + 0.4*hal)*(0.75+0.45*lif); c = mix(c, cig, yip); return vec4(c, mix(0.36, 0.80, yip) + 0.10*lif); }
    void main(){ vec3 n = normalize(nn), v = normalize(uKam - wp), nG = n; px = max(length(dFdx(wp)), length(dFdy(wp))); float id = k.w; bool oluk = id > 3.5; vec2 q = vec2(k.x, k.z);
      // aşınma: köşeler, elin değdiği yerler
      float kenar = oluk ? smoothstep(0.0035, 0.0, abs(k.y - 0.1295))*step(0.0, wp.y - ${OLUK.y.toFixed(3)}) + smoothstep(0.006, 0.0, abs(wp.y - ${(OLUK.y + 0.006).toFixed(4)}))*step(0.137, k.y) : smoothstep(0.0055, 0.0, min(k.y, 0.0) + max(0.0, k.y))*0.8 + smoothstep(0.0085, 0.0010, ${T.cerceve.toFixed(3)} - k.y);
      float kir = fbm2(vec2(k.x*7.0 + id*5.0, k.z*60.0), 4)*0.5 + 0.5, kir2 = dg2(vec2(k.x*48.0 + id*3.0, k.z*170.0)), alttaki = (id > 0.5 && id < 1.5) || oluk ? 1.0 : 0.0;
      float el = id > 2.5 && id < 3.5 ? 0.75*exp(-pow((wp.y-1.28)/0.20, 2.0)) : id > 1.5 && id < 2.5 ? 0.5*exp(-pow((wp.y-1.20)/0.16, 2.0)) : 0.0; el += alttaki*(0.35*exp(-pow((wp.x-0.95)/0.55,2.0)) + 0.18);
      float yip = clamp(smoothstep(0.62, 0.30, kir*0.65 + kir2*0.35 + 0.22 - kenar*(0.40 + 0.25*alttaki) - el*0.22), 0.0, 1.0); yip = max(yip, kenar*smoothstep(0.35, 0.75, kir2 + 0.35*alttaki)*0.9);
      vec4 w = ahsap(q, id, yip*0.85);
      // vurukları ve lifi kabartı olarak ver
      vec3 tb = (id > 1.5 && id < 3.5) ? vec3(0,1,0) : vec3(1,0,0), bt = cross(n, tb); float g1 = dg2(vec2(k.x*5.0+id, k.z*900.0)) - dg2(vec2(k.x*5.0+id, k.z*900.0 + 0.6)); n = normalize(n + bt*g1*0.22*gor(0.0011) + (tb*(dg2(q*vec2(60.0,220.0)+id)-0.5) + bt*(dg2(q*vec2(50.0,240.0)+7.0+id)-0.5))*0.10);
      if(!oluk){ float d = gn; float ay = 0.00045 + 0.0004*dg2(vec2(k.y*300.0, id*3.0)); w.rgb *= 1.0 - 0.86*smoothstep(ay + max(px,0.0002), ay*0.3, d); w.rgb *= 1.0 - 0.25*exp(-d/0.004); }                       // gönye aralığı
      // çerçeveyi duvara tutan vidalar
      if(!oluk && k.y > 0.006){ float ar = 0.68, s = k.x + 0.03 + id*0.07, i = floor(s/ar + 0.5); vec2 d = vec2(s - i*ar, k.y - 0.031 - 0.004*sin(i*7.0 + id)); float r = length(d); if(r < 0.0062){ float a = i*2.3 + id*1.7, y = abs(d.x*sin(a) - d.y*cos(a)); float bas = smoothstep(0.0043 + px*0.5, 0.0043 - px*0.5, r); vec3 me = vec3(0.20,0.155,0.095)*(0.55 + 0.7*dg2(d*2200.0)); me *= 1.0 - 0.80*smoothstep(0.0005 + px*0.5, 0.0004, y)*step(r, 0.0038); w.rgb = mix(w.rgb*mix(0.30, 1.0, smoothstep(0.0043, 0.0062, r)), me, bas); w.a = mix(w.a, 0.42, bas); } }
      // toz: yukarı bakan her yerde, en çok oluğun dibinde ve alt pervazın iç kenarında
      float yk = smoothstep(0.25, 0.85, n.y), top = fbm2(vec2(wp.x*9.0, k.z*60.0 + id), 5)*0.5 + 0.5, inc = dg2(vec2(wp.x*310.0, k.z*420.0))*0.5 + dg2(vec2(wp.x*900.0, k.z*1100.0))*0.5, toz = 0.0;
      if(oluk){ float dip = exp(-max(k.y - 0.062, 0.0)/0.011) + 0.55*smoothstep(0.012, 0.0, 0.1215 - k.y)*step(k.y, 0.1235); toz = yk*(0.18 + 0.95*dip + 1.25*(top - 0.42) + 0.30*uYeni*(0.6+top)); toz *= 1.0 - 0.75*smoothstep(0.55, 0.75, dg2(vec2(wp.x*3.3 + 5.0, k.y*20.0)))*smoothstep(0.070,0.078,k.y)*(1.0 - 0.7*uYeni); toz += (1.0-yk)*0.10*smoothstep(0.45,0.8,top)*step(0.7, n.z); }
      else { float ic = smoothstep(0.004, 0.0, k.y); toz = yk*(id > 0.5 && id < 1.5 ? 0.95*ic : 0.35)*(0.5 + 0.9*top); toz += 0.10*smoothstep(0.50, 0.85, top)*(id > 0.5 && id < 1.5 ? 1.0 : 0.30) + 0.05*exp(-gn/0.010); }
      toz = clamp(toz, 0.0, 1.0); toz = mix(smoothstep(inc - 0.22, inc + 0.22, toz), toz, smoothstep(0.0006, 0.0025, px)); vec3 ct = vec3(0.74,0.725,0.67)*(0.86 + 0.22*inc);
      vec3 c = mix(w.rgb, ct, toz); float pu = mix(w.a, 0.95, toz); ${AR ? 'toz = 0.0; c = vec3(0.50,0.505,0.51)*(0.92 + 0.10*dg2(vec2(k.x*3.0 + id, k.z*900.0))); pu = 0.42; n = normalize(nn); if(!oluk) c *= 1.0 - 0.6*smoothstep(0.0008, 0.0, gn);' : ''}
      // ışık
      float ao = 1.0; if(oluk){ if(n.y > 0.4) ao = 0.45 + 0.55*smoothstep(0.058, 0.105, k.y); if(n.y < -0.4) ao = 0.35; } else ao = mix(1.0, 0.55, smoothstep(0.052, 0.036, wp.z)*step(k.y, 0.004));
      float gg = gunesGorurN(wp, nG, fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))); vec3 gi = gRenk*gGun*gg, L = c*(ortam(wp, n)*ao + gi*max(dot(n,gYon),0.0)*0.3183); L += pbr(n, v, gYon, vec3(0.0), 0.0, pu, gi)*(1.0-toz)*0.9;
      { vec3 r = reflect(-v, n); float f = 0.04 + 0.35*pow(1.0 - max(dot(n,v),0.0), 5.0); L += (1.0-toz)*f*ao*(pencereYansi(wp, r, pu + 0.1)*0.20 + ortam(wp, r)*0.30); }
      o = vec4(L, 1.0); }` });
  const g = cerceveGeo(), a = new THREE.Mesh(g, m); a.frustumCulled = false; b.isik.golgeVer?.(a);
  // duvarda temas kararması
  const w = T.cerceve, pay = 0.20, X0 = T.x0 - w, X1 = T.x1 + w, Y1 = T.y1 + w, Y0 = OLUK.y - 0.022, pl = new THREE.PlaneGeometry(X1 - X0 + 2 * pay, Y1 - Y0 + 2 * pay); pl.translate((X0 + X1) / 2, (Y0 + Y1) / 2, 0.0016);
  const gm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, uniforms: { ...b.isik.U }, vertexShader: `out vec3 wp; void main(){ wp = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }`,
    fragmentShader: `precision highp float; precision highp int; in vec3 wp; out vec4 o; ${b.isikGLSL} void main(){ vec2 d = max(vec2(${X0.toFixed(4)}, ${Y0.toFixed(4)}) - wp.xy, wp.xy - vec2(${X1.toFixed(4)}, ${Y1.toFixed(4)})); float r = length(max(d, 0.0)); if(max(d.x,d.y) < -0.002) discard; float alt = smoothstep(0.0, -0.02, wp.y - ${(Y0 + 0.02).toFixed(4)}), en = mix(0.020, 0.060, alt); float k = (0.42 + 0.20*alt)*exp(-r/en) + 0.10*exp(-r/(en*2.6)); k *= 1.0 - smoothstep(${(pay * 0.75).toFixed(3)}, ${pay.toFixed(3)}, r); k *= 1.0 - 0.75*gGun*gunesGorur(wp); o = vec4(vec3(1.0 - k), 1.0); }` });
  const golge = new THREE.Mesh(pl, gm); golge.frustumCulled = false; golge.renderOrder = 1; return [a, golge];
}
