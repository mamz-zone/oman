/* SaaSFlow panel - original line icons (24x24, stroke = currentColor) */
(function () {
  'use strict';
  var SF = (window.SF = window.SF || {});
  var P = {
    // tools
    textAnim: '<path d="M4 18l5-12 5 12M5.8 14h6.4"/><path d="M18 18V9M15.5 11.5L18 9l2.5 2.5"/>',
    typing: '<path d="M4 7h8M4 12h5M4 17h7"/><path d="M16 5v14M14 5h4M14 19h4"/>',
    exploder: '<path d="M5 18l4-10 4 10M6.6 14.5h4.8"/><path d="M16.5 7.5l2-2M18 11h2.6M16.5 14.5l2 2M14 4.5V2.5"/>',
    counter: '<path d="M4.5 9L6.5 7v10"/><path d="M9.5 9.2a2.1 2.1 0 1 1 3.4 1.7L9.5 17h4.2"/><path d="M16 7.5h3.6l-2.2 3.1a2.3 2.3 0 1 1-1.9 3.6"/>',
    uiSequence: '<rect x="4" y="4" width="16" height="4" rx="1.5"/><rect x="4" y="10" width="12" height="4" rx="1.5" opacity=".7"/><rect x="4" y="16" width="7" height="4" rx="1.5" opacity=".4"/>',
    bounce: '<path d="M3 20h18"/><circle cx="12" cy="6" r="2.6"/><path d="M5 17.5c1.2-3.5 2.6-5.2 4.2-5.6M19 17.5c-1.2-3.5-2.6-5.2-4.2-5.6" opacity=".6"/><path d="M10 20c.6-1 1.2-1.4 2-1.4s1.4.4 2 1.4"/>',
    carousel: '<rect x="8.5" y="6" width="7" height="12" rx="1.6"/><path d="M5.5 8v8M18.5 8v8"/><path d="M2.8 10v4M21.2 10v4" opacity=".55"/>',
    autoInOut: '<path d="M2.5 12H9M6 8.5L9.5 12 6 15.5"/><rect x="11.5" y="5" width="9.5" height="14" rx="2"/><path d="M14.5 9.5h3.5M14.5 12.5h2.5" opacity=".6"/>',
    float: '<rect x="6" y="3.5" width="12" height="9" rx="2"/><path d="M3.5 18c2-1.6 4-1.6 6 0s4 1.6 6 0 3.5-1.6 5 0"/><path d="M9 21h6" opacity=".5"/>',
    shake: '<rect x="7.5" y="5" width="9" height="14" rx="2"/><path d="M4.5 8.5v7M19.5 8.5v7"/><path d="M2 10.5v3M22 10.5v3" opacity=".5"/>',
    wipeReveal: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M12.5 5H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h6.5z" fill="currentColor" stroke="none" opacity=".35"/><path d="M12.5 3.5v17"/>',
    gradientReveal: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8.5 5v14" opacity=".9"/><path d="M11.5 5v14" opacity=".55"/><path d="M14.5 5v14" opacity=".25"/>',
    pixelWipe: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 5h6v3.5h2.5V12H15v3.5h2.5V19H4z" fill="currentColor" stroke="none" opacity=".35"/>',
    cursor: '<path d="M6 3.5l11.5 6.8-5.2 1.4-2.4 4.9z"/><path d="M12.6 12.2l4.4 5.6"/><circle cx="18.5" cy="19.5" r="1.6" opacity=".55"/>',
    hover: '<circle cx="12" cy="12" r="8.5" opacity=".35"/><circle cx="12" cy="12" r="5" opacity=".6"/><path d="M10.5 8.5l6 3.4-2.7.8-1.3 2.6z"/>',
    smartZoom: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5M10.5 8v5M8 10.5h5"/>',
    spotlight: '<path d="M4 8.5V5.5a1.5 1.5 0 0 1 1.5-1.5h3M15.5 4h3A1.5 1.5 0 0 1 20 5.5v3M20 15.5v3a1.5 1.5 0 0 1-1.5 1.5h-3M8.5 20h-3A1.5 1.5 0 0 1 4 18.5v-3"/><rect x="8.5" y="9" width="7" height="6" rx="1.5"/>',
    glass: '<rect x="3" y="7" width="13" height="12" rx="2.5" opacity=".4"/><rect x="7.5" y="4" width="13.5" height="12" rx="2.5"/><path d="M10.5 8h6M10.5 11h4" opacity=".7"/>',
    gradient: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none" opacity=".35"/><path d="M12 4v16" opacity=".6"/>',
    shadow: '<rect x="4" y="4" width="12" height="12" rx="2.5"/><path d="M8.5 20h9a2.5 2.5 0 0 0 2.5-2.5v-9" opacity=".55"/>',
    smartEase: '<path d="M4 19.5C11 19.5 13 4.5 20 4.5"/><path d="M4 19.5h5.5M20 4.5h-5.5" opacity=".5"/><circle cx="9.5" cy="19.5" r="1.4" fill="currentColor"/><circle cx="14.5" cy="4.5" r="1.4" fill="currentColor"/>',
    loop: '<path d="M7 8.8a3.2 3.2 0 1 0 0 6.4c2.6 0 4.4-6.4 7-6.4a3.2 3.2 0 1 1 0 6.4c-2.6 0-4.4-6.4-7-6.4z"/>',
    anchor: '<rect x="5" y="5" width="14" height="14" rx="2" opacity=".45"/><circle cx="12" cy="12" r="2.4"/><path d="M12 2.5v7M12 14.5v7M2.5 12h7M14.5 12h7"/>',
    pathDraw: '<path d="M3.5 17.5c2-4.2 4.6-5.8 7.4-3.6"/><path d="M10.9 13.9c2.4 1.9 5 1.1 8.6-4.6" stroke-dasharray="1.4 2.6" opacity=".55"/><circle cx="10.9" cy="13.9" r="1.7" fill="currentColor" stroke="none"/><path d="M15.5 4.5l3 3" opacity=".55"/>',
    followPath: '<path d="M3 18c3.6 0 4.6-11.5 9-11.5S17.4 18 21 18" stroke-dasharray="1.5 2.5" opacity=".55"/><circle cx="9.2" cy="10.2" r="2.4" fill="currentColor" stroke="none"/><path d="M13.2 6.2l2.6-.9-.6 2.7"/>',
    shapeReveal: '<rect x="3.5" y="5" width="17" height="14" rx="2" opacity=".45"/><circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" opacity=".6"/>',
    pixelate: '<rect x="4" y="4" width="7" height="7" rx="1.2"/><rect x="13" y="4" width="7" height="7" rx="1.2" opacity=".55"/><rect x="4" y="13" width="7" height="7" rx="1.2" opacity=".55"/><rect x="13" y="13" width="3" height="3" rx=".6" fill="currentColor" stroke="none"/><rect x="17" y="17" width="3" height="3" rx=".6" fill="currentColor" stroke="none" opacity=".6"/>',
    pulse: '<path d="M2.5 12.5h4l2.2-5 3.4 10 2.6-7 1.6 2h5.2"/>',
    swing: '<path d="M12 3.2v2.6"/><circle cx="12" cy="3.2" r="1" fill="currentColor" stroke="none"/><path d="M12 5.8l-6.2 4.4M12 5.8l6.2 4.4" opacity=".5"/><rect x="5" y="10" width="14" height="8.5" rx="2" transform="rotate(-9 12 14)"/><path d="M3 19.5c.8 1 1.8 1.5 3 1.5M21 19.5c-.8 1-1.8 1.5-3 1.5" opacity=".5"/>',
    spin: '<path d="M5 9.5a7.5 7.5 0 0 1 13.4-2.8M19 14.5a7.5 7.5 0 0 1-13.4 2.8"/><path d="M18.8 3.4v3.8H15M5.2 20.6v-3.8H9"/>',
    blink: '<rect x="6" y="6" width="12" height="12" rx="3" opacity=".45"/><rect x="9.2" y="9.2" width="5.6" height="5.6" rx="1.4" fill="currentColor" stroke="none"/><path d="M3 4.5l2.2 1.6M21 4.5l-2.2 1.6M3 19.5l2.2-1.6M21 19.5l-2.2-1.6"/>',
    jelly: '<path d="M3.5 19h17"/><path d="M5.5 19c0-5.2 2.8-9 6.5-9s6.5 3.8 6.5 9"/><path d="M8.6 6.2c1-.9 2.1-1.3 3.4-1.3s2.4.4 3.4 1.3" opacity=".55"/>',
    glitch: '<path d="M4 6h10M7 10h13M3 14h9M9 18h11"/><path d="M15.5 14h4.5M17 6h3" opacity=".5"/>',
    neon: '<rect x="3" y="6" width="18" height="12" rx="6" opacity=".3"/><rect x="6" y="8.8" width="12" height="6.4" rx="3.2"/><path d="M12 2.5v1.6M12 19.9v1.6" opacity=".5"/>',
    shine: '<rect x="3.5" y="6.5" width="17" height="11" rx="3"/><path d="M10.5 6.5l-3.4 11M14.6 6.5l-3.4 11" opacity=".55"/><path d="M19.5 1.8l.6 1.5 1.5.6-1.5.6-.6 1.5-.6-1.5-1.5-.6 1.5-.6z" fill="currentColor" stroke="none"/>',
    // interface
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>',
    moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
    play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
    pause: '<path d="M7 5v14M17 5v14" stroke-width="3.2"/>',
    restart: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/>',
    trash: '<path d="M4.5 6.5h15M9.5 6.5V4.5h5v2M6.5 6.5l1 13h9l1-13"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    alert: '<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5M12 17.2v.3"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8v.3"/>',
    sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 5.6A9.7 9.7 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.9 3.7M6.3 6.4C3.9 8.1 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1"/>',
    diamond: '<path d="M12 4.5l7.5 7.5-7.5 7.5L4.5 12z"/>',
    kprev: '<path d="M15 6l-6 6 6 6"/>',
    knext: '<path d="M9 6l6 6-6 6"/>',
    reset: '<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3.5 4v4.5H8"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/><path d="M4 12h5M13 12h7" opacity=".55"/>',
    bolt: '<path d="M13.4 2.5L5 13.6h6.2l-1 7.9 8.4-11.2h-6.3z" fill="currentColor" stroke="none"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>',
    shuffle: '<path d="M3.5 7h3.2c4.6 0 6 10 10.6 10h3.2M3.5 17h3.2c1.6 0 2.7-1.2 3.6-2.8M13.7 9.8c.9-1.6 2-2.8 3.6-2.8h3.2"/><path d="M18 4.5L20.5 7 18 9.5M18 14.5l2.5 2.5-2.5 2.5"/>',
    swap: '<path d="M4 8.5h15M15.5 5L19 8.5 15.5 12"/><path d="M20 15.5H5M8.5 12L5 15.5 8.5 19"/>'
  };
  function icon(name, extra) {
    var body = P[name] || P.sparkle;
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' +
      (extra ? ' ' + extra : '') + '>' + body + '</svg>';
  }
  var LOGO = '<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="sfLogoG" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ddd6fe"/></linearGradient></defs>' +
    '<rect x="1" y="1" width="30" height="30" rx="9" fill="rgba(255,255,255,.16)" stroke="rgba(255,255,255,.38)"/>' +
    '<path d="M21.6 10.4c-1.2-1.6-3.2-2.6-5.6-2.6-3.3 0-5.5 1.8-5.5 4.3 0 5.4 11 3.1 11 8.5 0 2.6-2.4 4.2-5.6 4.2-2.6 0-4.7-1-6-2.9" fill="none" stroke="url(#sfLogoG)" stroke-width="2.7" stroke-linecap="round"/>' +
    '<circle cx="23.7" cy="8.3" r="1.7" fill="#fff"/></svg>';
  SF.icons = { icon: icon, logo: LOGO, names: P };
})();
