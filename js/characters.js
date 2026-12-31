/* Spell Sprouts — original character art (hand-built SVG, no external assets).
 *  Mira — welcome guide + Market Master (sunflower clip, side braid, teal dress)
 *  Pip  — Sunny Orchard (toddler, knitted sprout beanie, striped orange romper)
 *  Zuri — Veggie Patch (two puffs with pink bobbles, sunshine tee, blue skirt)
 *  Leo  — Berry Hills (round glasses, red cap, purple hoodie with carrot badge)
 */
window.SS_CHARS = (function () {
  let uid = 0;

  const kids = {
    mira: { name: 'Mira', skin: '#C98B62', skinDark: '#A86E4A', hair: '#2B1B17', eye: '#4A2A12',
      hairStyle: 'braid', outfit: 'dress', top: '#1FB5A8', topDark: '#13867C', bottom: '#1FB5A8', shoe: '#FFC233', toddler: false },
    pip: { name: 'Pip', skin: '#F6D2B8', skinDark: '#E3AE8F', hair: '#E07A3C', eye: '#3B6EA8',
      hairStyle: 'beanie', outfit: 'romper', top: '#FF9F1C', topDark: '#E07B00', bottom: '#FF9F1C', shoe: '#5BC0EB', toddler: true },
    zuri: { name: 'Zuri', skin: '#8D5A3B', skinDark: '#6E4229', hair: '#1E1410', eye: '#2E1608',
      hairStyle: 'puffs', outfit: 'teeSkirt', top: '#FFD23F', topDark: '#E6B400', bottom: '#5468FF', shoe: '#FF4D6D', toddler: false },
    leo: { name: 'Leo', skin: '#E8B48F', skinDark: '#CC926B', hair: '#6B3E1F', eye: '#3D5A1E',
      hairStyle: 'cap', outfit: 'hoodie', top: '#8E5CF7', topDark: '#6A3BD6', bottom: '#7A8699', shoe: '#3DD68C', toddler: false },
  };

  function hairBack(k, p) {
    switch (k.hairStyle) {
      case 'braid': {
        let braid = '';
        for (let i = 0; i < 6; i++) braid += `<ellipse cx="${166 + Math.sin(i) * 3}" cy="${150 + i * 17}" rx="${15 - i}" ry="11" fill="${k.hair}" stroke="#00000022" stroke-width="2"/>`;
        return `<ellipse cx="100" cy="98" rx="82" ry="80" fill="${k.hair}"/>${braid}
          <circle cx="${167}" cy="${252}" r="7" fill="#FF6FA8"/>`;
      }
      case 'puffs':
        return `<g fill="${k.hair}"><circle cx="34" cy="44" r="36"/><circle cx="166" cy="44" r="36"/></g>
          <g fill="#ffffff18"><circle cx="24" cy="34" r="6"/><circle cx="42" cy="26" r="5"/><circle cx="156" cy="30" r="6"/><circle cx="174" cy="40" r="5"/></g>
          <circle cx="52" cy="66" r="9" fill="#FF6FA8"/><circle cx="148" cy="66" r="9" fill="#FF6FA8"/>`;
      case 'cap':
        return `<ellipse cx="100" cy="100" rx="78" ry="74" fill="${k.hair}"/>`;
      default:
        return '';
    }
  }

  function hairFront(k, p) {
    switch (k.hairStyle) {
      case 'braid':
        return `<path d="M27 104 Q24 30 100 26 Q176 28 174 100 Q160 58 112 56 Q96 74 58 70 Q38 82 27 104Z" fill="${k.hair}"/>
          <path d="M70 40 Q100 30 140 44" stroke="#ffffff22" stroke-width="5" fill="none" stroke-linecap="round"/>
          <g transform="translate(150 52)">${[0,45,90,135,180,225,270,315].map(a => `<ellipse rx="7" ry="13" transform="rotate(${a}) translate(0 -12)" fill="#FFC233" stroke="#E6A100" stroke-width="1.5"/>`).join('')}
          <circle r="9" fill="#7A4A1D"/><circle r="3" cx="-2" cy="-2" fill="#A06A35"/></g>`;
      case 'beanie':
        return `<path d="M24 102 Q22 20 100 18 Q178 20 176 102Z" fill="url(#${p}bean)"/>
          ${[44,64,84,104,124,144].map(x => `<path d="M${x} 30 L${x+4} 92" stroke="#00000018" stroke-width="5" stroke-linecap="round"/>`).join('')}
          <rect x="20" y="86" width="160" height="24" rx="12" fill="#2BB673"/>
          ${[34,54,74,94,114,134,154].map(x => `<rect x="${x}" y="90" width="6" height="16" rx="3" fill="#ffffff30"/>`).join('')}
          <path d="M100 20 Q98 4 102 -8" stroke="#2BB673" stroke-width="5" fill="none" stroke-linecap="round"/>
          <path d="M101 -2 Q78 -22 70 -2 Q86 6 101 -2Z" fill="#5BD47E"/><path d="M102 -6 Q124 -26 134 -6 Q118 2 102 -6Z" fill="#3FC46A"/>`;
      case 'puffs':
        return `<path d="M30 96 Q30 34 100 32 Q170 34 170 96 Q150 62 100 60 Q50 62 30 96Z" fill="${k.hair}"/>`;
      case 'cap':
        return `<path d="M30 92 Q28 24 100 22 Q172 24 170 92 Q100 70 30 92Z" fill="#E63946"/>
          <path d="M30 90 Q100 66 170 90 L176 100 Q100 78 22 104Z" fill="#B71D2B"/>
          <path d="M22 100 Q-6 104 -4 116 Q40 112 64 92Z" fill="#C8202F"/>
          <circle cx="100" cy="24" r="7" fill="#B71D2B"/>
          <path d="M60 40 Q100 28 140 40" stroke="#ffffff33" stroke-width="5" fill="none" stroke-linecap="round"/>
          <path d="M150 92 Q168 96 170 120 Q160 104 148 100Z" fill="${k.hair}"/>`;
    }
    return '';
  }

  function face(k, p) {
    const glasses = k.hairStyle === 'cap'
      ? `<g fill="none" stroke="#2D2A32" stroke-width="5"><circle cx="72" cy="118" r="24"/><circle cx="128" cy="118" r="24"/><path d="M96 116 Q100 110 104 116"/></g>
         <path d="M56 104 Q64 98 72 100" stroke="#ffffff66" stroke-width="3" fill="none" stroke-linecap="round"/>` : '';
    const eye = (cx) => `<g class="ss-eye" style="transform-origin:${cx}px 118px">
        <ellipse cx="${cx}" cy="118" rx="16" ry="19" fill="#fff"/>
        <circle cx="${cx + 2}" cy="120" r="12" fill="${k.eye}"/>
        <circle cx="${cx + 2}" cy="121" r="6.5" fill="#140A04"/>
        <circle cx="${cx + 6}" cy="114" r="4.2" fill="#fff"/><circle cx="${cx - 2}" cy="126" r="2" fill="#fff"/></g>`;
    return `
      <ellipse cx="60" cy="142" rx="13" ry="8" fill="#FF7B8A" opacity=".45"/>
      <ellipse cx="140" cy="142" rx="13" ry="8" fill="#FF7B8A" opacity=".45"/>
      ${eye(72)}${eye(128)}
      <path d="M56 94 Q72 84 86 92" stroke="${k.hair === '#E07A3C' ? '#C4622A' : k.hair}" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M114 92 Q128 84 144 94" stroke="${k.hair === '#E07A3C' ? '#C4622A' : k.hair}" stroke-width="5" fill="none" stroke-linecap="round"/>
      <ellipse cx="100" cy="138" rx="7" ry="5" fill="${k.skinDark}" opacity=".8"/>
      <g class="ss-mouth">
        <path d="M80 152 Q100 180 120 152 Q100 158 80 152Z" fill="#7A2630"/>
        <path d="M88 168 Q100 176 112 168 Q100 162 88 168Z" fill="#FF7B8A"/>
        <rect x="93" y="153" width="7" height="6" rx="2" fill="#fff"/><rect x="101" y="153" width="7" height="6" rx="2" fill="#fff"/>
      </g>
      ${glasses}`;
  }

  function outfit(k, p) {
    switch (k.outfit) {
      case 'dress':
        return `<path d="M68 176 Q100 168 132 176 L150 262 Q100 274 50 262Z" fill="url(#${p}top)"/>
          <path d="M80 174 Q100 192 120 174 Q100 182 80 174Z" fill="#fff"/>
          <path d="M54 250 Q100 262 146 250" stroke="#ffffff88" stroke-width="4" fill="none" stroke-dasharray="2 8" stroke-linecap="round"/>
          <g transform="translate(118 226)"><rect x="-12" y="-10" width="24" height="20" rx="5" fill="${k.topDark}"/>
          ${[0,72,144,216,288].map(a => `<circle r="3.4" transform="rotate(${a}) translate(0 -5)" fill="#FFC233"/>`).join('')}<circle r="2.6" fill="#7A4A1D"/></g>`;
      case 'romper':
        return `<path d="M64 180 Q100 168 136 180 L140 254 Q100 266 60 254Z" fill="url(#${p}top)"/>
          ${[196,214,232].map(y => `<path d="M62 ${y} Q100 ${y - 6} 138 ${y}" stroke="#FFF3D6" stroke-width="7" fill="none"/>`).join('')}
          <circle cx="100" cy="190" r="4" fill="#fff"/><circle cx="100" cy="206" r="4" fill="#fff"/>`;
      case 'teeSkirt':
        return `<path d="M64 178 Q100 168 136 178 L138 226 Q100 232 62 226Z" fill="url(#${p}top)"/>
          <path d="M62 222 Q100 230 138 222 L152 262 Q100 272 48 262Z" fill="${k.bottom}"/>
          <path d="M60 236 Q100 244 140 236" stroke="#ffffff55" stroke-width="3" fill="none"/>
          <g transform="translate(100 202)"><path d="M0 12 Q-14 0 -10 -8 Q0 -12 10 -8 Q14 0 0 12Z" fill="#FF4D6D"/>
          <path d="M-7 -9 L0 -14 L7 -9 L0 -6Z" fill="#2BB673"/>${[[-4,-2],[4,-2],[0,4]].map(([x,y]) => `<circle cx="${x}" cy="${y}" r="1.2" fill="#FFE27A"/>`).join('')}</g>`;
      case 'hoodie':
        return `<path d="M62 180 Q100 166 138 180 L142 248 Q100 256 58 248Z" fill="url(#${p}top)"/>
          <path d="M78 176 Q100 196 122 176" stroke="${k.topDark}" stroke-width="6" fill="none"/>
          <path d="M92 186 L90 206 M108 186 L110 206" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
          <rect x="76" y="220" width="48" height="22" rx="8" fill="${k.topDark}"/>
          <g transform="translate(118 200) rotate(30)"><path d="M0 -8 L5 8 L-5 8Z" fill="#FF9F1C"/><path d="M0 -8 Q-4 -14 -2 -16 M0 -8 Q4 -14 3 -16" stroke="#2BB673" stroke-width="2.5" fill="none"/></g>`;
    }
  }

  function legs(k) {
    const len = k.toddler ? 26 : 34;
    const top = k.outfit === 'dress' || k.outfit === 'teeSkirt' ? 256 : 246;
    const sock = k.outfit === 'hoodie' ? `<rect x="74" y="${top}" width="22" height="14" rx="4" fill="${k.bottom}"/><rect x="104" y="${top}" width="22" height="14" rx="4" fill="${k.bottom}"/>` : '';
    return `<rect x="76" y="${top}" width="18" height="${len}" rx="8" fill="${k.skin}"/>
      <rect x="106" y="${top}" width="18" height="${len}" rx="8" fill="${k.skin}"/>${sock}
      <g class="ss-feet"><ellipse cx="82" cy="${top + len + 4}" rx="18" ry="10" fill="${k.shoe}"/><ellipse cx="118" cy="${top + len + 4}" rx="18" ry="10" fill="${k.shoe}"/>
      <path d="M68 ${top + len + 8} Q82 ${top + len + 14} 96 ${top + len + 8} M104 ${top + len + 8} Q118 ${top + len + 14} 132 ${top + len + 8}" stroke="#fff" stroke-width="3" fill="none"/></g>`;
  }

  function arms(k, pose) {
    const sleeve = k.top;
    const arm = (side, up) => {
      const sx = side < 0 ? 66 : 134;
      const hx = up ? (side < 0 ? 28 : 172) : (side < 0 ? 40 : 160);
      const hy = up ? 128 : 236;
      const ex = up ? (side < 0 ? 46 : 154) : (side < 0 ? 50 : 150);
      const ey = up ? 160 : 208;
      const cls = up ? (side < 0 ? 'ss-arm-l' : 'ss-arm-r') : '';
      return `<g class="${cls}" style="transform-origin:${sx}px 186px">
        <path d="M${sx} 186 Q${ex} ${ey} ${hx} ${hy}" stroke="${sleeve}" stroke-width="20" fill="none" stroke-linecap="round"/>
        <circle cx="${hx}" cy="${hy}" r="12" fill="${k.skin}"/></g>`;
    };
    const up = pose === 'cheer' ? [true, true] : pose === 'wave' ? [false, true] : [false, false];
    return arm(-1, up[0]) + arm(1, up[1]);
  }

  /** Returns SVG markup for a character. pose: 'wave' | 'cheer' | 'idle' | 'sad' */
  function svg(id, pose = 'wave') {
    const k = kids[id] || kids.mira;
    const p = 'ss' + (++uid) + '_';
    const headY = k.toddler ? 4 : 0;
    const headScale = k.toddler ? 1.06 : 1;
    const sadMouth = pose === 'sad';
    return `<svg class="ss-kid ss-pose-${pose}" viewBox="-10 -30 220 360" role="img" aria-label="${k.name}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="${p}skin" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".5" stop-color="${k.skin}" stop-opacity="0"/><stop offset="1" stop-color="${k.skinDark}" stop-opacity=".55"/></radialGradient>
        <linearGradient id="${p}top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${k.top}"/><stop offset="1" stop-color="${k.topDark}"/></linearGradient>
        <linearGradient id="${p}bean" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF8A5B"/><stop offset="1" stop-color="#E8572A"/></linearGradient>
      </defs>
      <ellipse cx="100" cy="${k.toddler ? 300 : 308}" rx="70" ry="10" fill="#00000022" class="ss-shadow"/>
      <g class="ss-body">
        ${legs(k)}
        ${arms(k, pose)}
        ${outfit(k, p)}
        <g class="ss-head" style="transform-origin:100px 170px" transform="translate(${100 - 100 * headScale} ${headY + 110 - 110 * headScale}) scale(${headScale})">
          ${hairBack(k, p)}
          <circle cx="28" cy="120" r="14" fill="${k.skin}"/><circle cx="172" cy="120" r="14" fill="${k.skin}"/>
          <ellipse cx="100" cy="112" rx="74" ry="72" fill="${k.skin}"/>
          <ellipse cx="100" cy="112" rx="74" ry="72" fill="url(#${p}skin)"/>
          ${face(k, p).replace(sadMouth ? /<g class="ss-mouth">[\s\S]*?<\/g>/ : /$^/, '<path class="ss-mouth" d="M84 162 Q100 150 116 162" stroke="#7A2630" stroke-width="5" fill="none" stroke-linecap="round"/>')}
          ${hairFront(k, p)}
        </g>
      </g>
    </svg>`;
  }

  return { kids, svg };
})();
