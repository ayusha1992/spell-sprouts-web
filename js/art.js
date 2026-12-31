/* Spell Sprouts — reward art (hand-built SVG): crown, diamond, treasure chest, points coin.
 * Returned as strings so they can be inlined in HTML or drawn onto the certificate canvas
 * (file:// images would taint the canvas in the Android WebView; inline data never does). */
window.SS_ART = (function () {
  let uid = 0;
  const NS = 'xmlns="http://www.w3.org/2000/svg"';

  function crown(cls = '') {
    const g = 'cr' + (++uid);
    return `<svg ${NS} class="art crown ${cls}" viewBox="-6 -8 132 104" role="img" aria-label="Crown">
      <defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF09A"/><stop offset=".5" stop-color="#FFC233"/><stop offset="1" stop-color="#E08A00"/></linearGradient></defs>
      <path d="M12 76 L4 22 L34 48 L60 8 L86 48 L116 22 L108 76 Z" fill="url(#${g})" stroke="#B86E00" stroke-width="4" stroke-linejoin="round"/>
      <rect x="8" y="72" width="104" height="18" rx="7" fill="url(#${g})" stroke="#B86E00" stroke-width="4"/>
      <circle cx="4" cy="20" r="7" fill="#FF4D6D" stroke="#B86E00" stroke-width="3"/>
      <circle cx="60" cy="5" r="8" fill="#5BE0FF" stroke="#B86E00" stroke-width="3"/>
      <circle cx="116" cy="20" r="7" fill="#2BB673" stroke="#B86E00" stroke-width="3"/>
      <path d="M60 36 L70 50 L60 64 L50 50 Z" fill="#8E5CF7" stroke="#B86E00" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="32" cy="81" r="5" fill="#FF4D6D"/><circle cx="60" cy="81" r="5" fill="#5BE0FF"/><circle cx="88" cy="81" r="5" fill="#2BB673"/>
      <path d="M20 66 L15 32 L30 46" fill="none" stroke="#FFFBE0" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/>
    </svg>`;
  }

  function gem(cls = '') {
    return `<svg ${NS} class="art gem ${cls}" viewBox="0 0 64 58" role="img" aria-label="Diamond">
      <path d="M14 4 H50 L62 20 L32 54 L2 20 Z" fill="#5BE0FF"/>
      <path d="M14 4 L22 20 H2 Z" fill="#C4F6FF"/><path d="M32 4 L22 20 H42 Z" fill="#9BEEFF"/><path d="M50 4 L42 20 H62 Z" fill="#7FE7FF"/>
      <path d="M2 20 H22 L32 54 Z" fill="#3CC8F0"/><path d="M42 20 H62 L32 54 Z" fill="#27AEDB"/>
      <path d="M14 4 H50 L62 20 L32 54 L2 20 Z M2 20 H62 M14 4 L22 20 L32 54 L42 20 L50 4 M22 20 L32 4 L42 20" fill="none" stroke="#1C8FC0" stroke-width="3" stroke-linejoin="round"/>
      <path d="M12 16 L16 9" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
    </svg>`;
  }

  function coin(cls = '') {
    const g = 'co' + (++uid);
    return `<svg ${NS} class="art coin ${cls}" viewBox="0 0 64 64" role="img" aria-label="Points">
      <defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE45C"/><stop offset="1" stop-color="#FFA800"/></linearGradient></defs>
      <circle cx="32" cy="32" r="29" fill="url(#${g})" stroke="#D98A00" stroke-width="4"/>
      <circle cx="32" cy="32" r="21" fill="none" stroke="#FFF3B0" stroke-width="3" opacity=".8"/>
      <path d="M36 11 L18 36 H30 L26 54 L46 27 H34 Z" fill="#fff" stroke="#D98A00" stroke-width="3" stroke-linejoin="round"/>
    </svg>`;
  }

  function chest(open, cls = '') {
    const wood = '#C8782A', dark = '#6B3A10', gold = '#FFC233', goldD = '#B86E00';
    const lid = open
      ? `<path d="M20 64 L32 14 Q80 2 128 14 L140 64 Z" fill="#7A3E12" stroke="${dark}" stroke-width="5" stroke-linejoin="round"/>
         <ellipse cx="80" cy="58" rx="58" ry="22" fill="#FFE27A" opacity=".9"/>
         <g transform="translate(40 30) scale(.55)">${gemPath()}</g><g transform="translate(66 18) scale(.7)">${gemPath()}</g><g transform="translate(96 32) scale(.5)">${gemPath()}</g>`
      : `<path d="M14 68 V48 Q14 18 80 18 Q146 18 146 48 V68 Z" fill="${wood}" stroke="${dark}" stroke-width="5" stroke-linejoin="round"/>
         <path d="M24 44 Q30 28 80 27" fill="none" stroke="#E8A05A" stroke-width="5" stroke-linecap="round"/>
         <rect x="36" y="20" width="14" height="48" fill="${gold}" stroke="${goldD}" stroke-width="3"/><rect x="110" y="20" width="14" height="48" fill="${gold}" stroke="${goldD}" stroke-width="3"/>`;
    return `<svg ${NS} class="art chest ${open ? 'open' : 'closed'} ${cls}" viewBox="0 0 160 136" role="img" aria-label="${open ? 'Open treasure chest' : 'Treasure chest'}">
      <ellipse cx="80" cy="128" rx="66" ry="7" fill="#0000001f"/>
      ${lid}
      <rect x="14" y="64" width="132" height="60" rx="10" fill="${wood}" stroke="${dark}" stroke-width="5"/>
      <path d="M18 88 H142 M18 106 H142" stroke="#A5601F" stroke-width="3"/>
      <rect x="36" y="64" width="14" height="60" fill="${gold}" stroke="${goldD}" stroke-width="3"/><rect x="110" y="64" width="14" height="60" fill="${gold}" stroke="${goldD}" stroke-width="3"/>
      <rect x="67" y="${open ? 64 : 56}" width="26" height="30" rx="6" fill="${gold}" stroke="${goldD}" stroke-width="3"/>
      <circle cx="80" cy="${open ? 76 : 68}" r="4" fill="${dark}"/><rect x="78.5" y="${open ? 76 : 68}" width="3" height="10" fill="${dark}"/>
    </svg>`;
  }
  function gemPath() {
    return '<path d="M14 4 H50 L62 20 L32 54 L2 20 Z" fill="#5BE0FF" stroke="#1C8FC0" stroke-width="4" stroke-linejoin="round"/><path d="M2 20 H62 M22 20 L32 54 L42 20" fill="none" stroke="#1C8FC0" stroke-width="3"/>';
  }

  /** data: URL for drawing an SVG string onto a canvas at a given size */
  function dataUrl(svg, w, h) {
    const s = svg.replace(/<svg /, `<svg width="${w}" height="${h}" `);
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  }

  return { crown, gem, coin, chest, dataUrl };
})();
