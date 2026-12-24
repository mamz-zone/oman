// Sunum kabuğu: tuşlar, sunanın eli (tebeşir ve silgi), kendi kendine oynatma, tam ekran, çözünürlük uyarlaması.
import * as THREE from 'three';
import { uygulama } from './uygulama.js';
import * as plan from './cekirdek/plan.js';
import { TAHTA } from './cekirdek/dunya.js';
import { YAZILAR } from './cekirdek/yazilar.js';
const { ADIMLAR, ADIM, Z, kis } = plan;

export async function sunum(moduller, { Ses = null, sesler = null, hafif = false, ilerle = null } = {}) {
  const tuval = document.getElementById('tuval'), perde = document.getElementById('perde'), ipucu = document.getElementById('ipucu');
  const oran = 16 / 9, enBuyuk = hafif ? 960 : 1920; let olcek = 1;
  const boyutla = () => { const w = innerWidth, h = innerHeight, en = Math.min(w, h * oran), dpr = hafif ? 1 : Math.min(devicePixelRatio || 1, 2), hedef = Math.min(enBuyuk, en * dpr) * olcek; const W = Math.round(hedef / 16) * 16, H = Math.round(W / oran); tuval.style.width = en + 'px'; tuval.style.height = en / oran + 'px'; return [W, H]; };
  const [w0, h0] = boyutla(), u = await uygulama(moduller, { tuval, en: w0, boy: h0, msaa: hafif ? 0 : 4, kalite: hafif ? 0.5 : 1, ilerle }), { b, motor, kam } = u, ses = Ses && sesler ? new Ses(sesler) : null; ses?.hazirla?.();
  const ayarla = () => { const [w, h] = boyutla(); if (w !== motor.w || h !== motor.h) { motor.boyut(w, h); b.U.uEkran.value.set(w, h); } }; addEventListener('resize', ayarla);

  // ---- zaman ----
  // durum: 'durak' (T donuk) | 'ileri' | 'geri'. ix: ulaşılan ya da ulaşılacak durağın sırası.
  let T = 0, ta = 0, ix = 0, durum = 'durak', hiz = 1, otomatik = false, durakta = 0, sonKare = performance.now();
  const git = i => { ix = kis(i, 0, ADIMLAR.length - 1); T = ADIMLAR[ix].T1; durum = 'durak'; durakta = 0; ses?.dur?.(ADIMLAR[ix].ad); };
  const ileri = () => {
    if (durum === 'ileri') { if (hiz < 2) { hiz = 4; ses?.hizlan?.(); } else { git(ix); ileri(); } return; }
    if (durum === 'geri') { durum = 'ileri'; hiz = 1; ses?.adim?.(ADIMLAR[ix].ad, T - ADIMLAR[ix].T0, 1); return; }
    if (ix >= ADIMLAR.length - 1) return; ix++; if (ADIMLAR[ix].ad === 'sil' && elSildi) { b.elSildi = true; ix++; T = ADIMLAR[ix].T0; } durum = 'ileri'; hiz = 1; ses?.adim?.(ADIMLAR[ix].ad, 0, 1);
  };
  const geri = () => { otomatik = false; if (durum === 'durak') { if (ix === 0) return; durum = 'geri'; } else durum = 'geri'; hiz = Math.max(2.5, ADIMLAR[ix].sure / 2.2); ses?.geri?.(); };
  const tamEkran = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return; ses?.uyandir?.(); ipucu.classList.add('gizli'); const k = e.key;
    if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(k)) { otomatik = false; ileri(); } else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(k)) geri(); else if (k === 'f' || k === 'F') tamEkran();
    else if (k === 'a' || k === 'A') { otomatik = !otomatik; if (otomatik && durum === 'durak') ileri(); } else if (k === 'Home') { otomatik = false; elIz.length = 0; elSildi = b.elSildi = false; git(0); } else if (k === 'End') { otomatik = false; git(ADIMLAR.length - 1); }
    else if (k === 's' || k === 'S') elde = elde === 'silgi' ? 'tebesir' : 'silgi'; else if (k === 'm' || k === 'M') ses?.sus?.(); else return; e.preventDefault();
  });

  // ---- sunanın eli ----
  const el = { x: 0, y: 1.45, bas: false, silgi: false, aci: 0.2, w: 0 }, hedefEl = { x: 0, y: 1.45 }, isin = new THREE.Raycaster(), duzlem = new THREE.Plane(new THREE.Vector3(0, 0, 1), -TAHTA.z), nk = new THREE.Vector3(), nd = new THREE.Vector2(); let elde = 'silgi', elIz = [], elSildi = false, cizilen = null, fare = -1e9, basili = false; b.elIz = []; b.elSurum = 0;
  // elin geçerli olduğu yer: baştan 'varmis' durağına kadar tebeşir, 'silgi' durağından 'sil' sonuna kadar silgi (S ile tebeşir)
  const elAcik = () => durum === 'durak' && (ix <= ADIM.varmis.i ? 'tebesir' : ix === ADIM.silgi.i || ix === ADIM.sil.i ? elde : null);
  const nokta = e => { const k = tuval.getBoundingClientRect(); nd.set((e.clientX - k.left) / k.width * 2 - 1, 1 - (e.clientY - k.top) / k.height * 2); isin.setFromCamera(nd, kam); if (isin.ray.intersectPlane(duzlem, nk)) { hedefEl.x = nk.x; hedefEl.y = nk.y; } fare = performance.now(); };
  tuval.addEventListener('pointermove', e => { nokta(e); document.body.classList.add('fareli'); clearTimeout(tuval._z); tuval._z = setTimeout(() => document.body.classList.remove('fareli'), 900); });
  tuval.addEventListener('pointerdown', e => { ses?.uyandir?.(); ipucu.classList.add('gizli'); nokta(e); if (elAcik()) { basili = true; tuval.setPointerCapture(e.pointerId); el.x = hedefEl.x; el.y = hedefEl.y; } }); const kaldir = () => { basili = false; cizilen = null; ses?.kaldir?.(); }; tuval.addEventListener('pointerup', kaldir); tuval.addEventListener('pointercancel', kaldir);
  const icinde = (x, y) => x > TAHTA.x0 + 0.01 && x < TAHTA.x1 - 0.01 && y > TAHTA.y0 + 0.01 && y < TAHTA.y1 - 0.01;
  function elGuncelle(dt) {
    const ne = elAcik(), v = ne && performance.now() - fare < 6000 ? 1 : basili && ne ? 1 : 0; el.w += (v - el.w) * (1 - Math.exp(-dt * 9)); el.silgi = ne === 'silgi'; if (!ne) { basili = false; cizilen = null; }
    const px = el.x, py = el.y, k = 1 - Math.exp(-dt * (basili ? 38 : 22)); el.x += (hedefEl.x - el.x) * k; el.y += (hedefEl.y - el.y) * k; const d = Math.hypot(el.x - px, el.y - py), hz = d / Math.max(dt, 1e-3); el.bas = basili && icinde(el.x, el.y); el.hiz = hz;
    if (el.silgi) el.aci += ((d > 1e-4 ? kis((el.x - px) / d * 0.25 + (el.y - py) / d * 0.5, -0.6, 0.6) : el.aci) - el.aci) * Math.min(1, dt * 6);
    if (el.bas) { const p = el.silgi ? 1 : kis(1.05 - hz * 0.16, 0.45, 1); if (!cizilen || cizilen.tur !== (el.silgi ? 'sil' : 'ciz')) { cizilen = { tur: el.silgi ? 'sil' : 'ciz', n: [[el.x, el.y, p]], T, aci: el.aci }; elIz.push(cizilen); b.elSurum++; if (!el.silgi) ses?.ciz?.(1, 0, true); } else { const s = cizilen.n[cizilen.n.length - 1]; if (Math.hypot(el.x - s[0], el.y - s[1]) > (el.silgi ? 0.006 : 0.0022)) { cizilen.n.push([el.x, el.y, p]); b.elSurum++; if (el.silgi) elSildi = true; } } if (el.silgi) ses?.sil?.(hz); else ses?.ciz?.(p, hz); } else if (cizilen) { cizilen = null; ses?.kaldir?.(); }
    // çizimler kendi bölümünde yaşar: baştakiler taşkında dökülür, sondakiler dönüşten sonra
    const son = T > Z('donus', 0), g = elIz.filter(i => i.T > Z('donus', 0) === son && (son || (T >= i.T - 1e-6 && T < Z('arpa', 1.6)))); if (g.length !== b.elIz.length || g[0] !== b.elIz[0]) b.elSurum++; b.elIz = g;
    b.el = el.w > 0.002 && ne ? el : null;
  }

  // ---- döngü ----
  const surel = [], enAz = hafif ? 0.35 : 0.4; let kotu = 0, toplam = 0, gizli = false; document.addEventListener('visibilitychange', () => { gizli = true; });
  function tik(simdi) {
    const dt = Math.min(0.05, (simdi - sonKare) / 1000), ham = simdi - sonKare; sonKare = simdi; ta += dt;
    if (durum === 'ileri') { T += dt * hiz; if (T >= ADIMLAR[ix].T1) { T = ADIMLAR[ix].T1; durum = 'durak'; durakta = 0; hiz = 1; ses?.dur?.(ADIMLAR[ix].ad); } }
    else if (durum === 'geri') { T -= dt * hiz; if (T <= ADIMLAR[ix].T0) { ix--; if (ADIMLAR[ix].ad === 'sil' && b.elSildi) { ix--; } T = ADIMLAR[ix].T1; durum = 'durak'; durakta = 0; hiz = 1; ses?.dur?.(ADIMLAR[ix].ad); } }
    else { durakta += dt; if (otomatik && durakta >= Math.max(0.05, ADIMLAR[ix].bekle)) { if (ix < ADIMLAR.length - 1) ileri(); else otomatik = false; } }
    elGuncelle(dt); u.kare({ T, ta, adim: ix, bekleme: durum === 'durak' ? durakta : 0 }, { ornek: 1, tohum: (ta * 60) | 0 });
    // çözünürlük: kare süresi uzuyorsa küçült, uzun süre rahatsa büyüt
    if (gizli || ta < 1.2) { gizli = false; surel.length = toplam = 0; } else { surel.push(ham); toplam += ham; if (surel.length > 45 || (toplam > 1500 && surel.length > 4)) { surel.sort((a, c) => a - c); const o = surel[surel.length >> 1]; surel.length = toplam = 0; if (o > 19.5 && olcek > enAz) { olcek = Math.max(enAz, olcek * (o > 60 ? 0.6 : o > 33 ? 0.75 : 0.88)); kotu++; ayarla(); } else if (o < (olcek < 0.8 ? 17.5 : 12.5) && olcek < 1 && kotu < 4) { olcek = Math.min(1, olcek * (olcek < 0.8 ? 1.15 : 1.06)); ayarla(); } } }
    requestAnimationFrame(tik);
  }
  git(0); u.kare({ T: 0, ta: 0, adim: 0, bekleme: 0 }, {}); perde.classList.add('acik'); setTimeout(() => ipucu.classList.add('gizli'), 9000); requestAnimationFrame(t => { sonKare = t; tik(t); });
  return Object.assign(u, { ileri, geri, git, durumVer: () => ({ T, ta, ix, durum, otomatik, olcek, w: motor.w, h: motor.h, el: { ...el }, iz: elIz.length }), otomatikAc: () => { ses?.uyandir?.(); otomatik = true; if (durum === 'durak') ileri(); }, ses, YAZILAR });
}
