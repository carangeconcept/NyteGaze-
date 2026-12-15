(() => {
  const out = [];
  const parse = (bs) => { if (!bs || bs === 'none') return 0; let m = 0;
    // split shadows at commas not inside parens
    const parts = []; let d = 0, cur = '';
    for (const ch of bs) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { parts.push(cur); cur = ''; } else cur += ch; }
    parts.push(cur);
    for (const p of parts) { if (/inset/.test(p)) continue; const nums = (p.replace(/rgba?\([^)]*\)/g, '').match(/-?[\d.]+px/g) || []).map(parseFloat);
      const [x = 0, y = 0, b = 0, s = 0] = nums; m = Math.max(m, Math.max(Math.abs(x), Math.abs(y)) + b * 0.6 + s); }
    return m; };
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect(); if (r.width < 8 || r.height < 8) continue;
    let ext = parse(cs.boxShadow);
    const ow = parseFloat(cs.outlineWidth) || 0; if (cs.outlineStyle !== 'none' && ow) ext = Math.max(ext, ow + Math.max(0, parseFloat(cs.outlineOffset) || 0));
    if (ext < 6) continue;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const ac = getComputedStyle(a);
      if (a.id === 'main' || a.id === 'app' || a.tagName === 'HTML') break;
      const clips = ac.overflowX !== 'visible' || ac.overflowY !== 'visible' || (ac.clipPath && ac.clipPath !== 'none');
      if (!clips) continue;
      const ar = a.getBoundingClientRect();
      // only sides where the element itself is inside the container (a tile scrolled half out of a row is not a clipped glow)
      const sides = [];
      if (r.top >= ar.top - 1) sides.push(ar.top - (r.top - ext));
      if (r.left >= ar.left - 1) sides.push(ar.left - (r.left - ext));
      if (r.right <= ar.right + 1) sides.push((r.right + ext) - ar.right);
      if (r.bottom <= ar.bottom + 1) sides.push((r.bottom + ext) - ar.bottom);
      const cut = sides.length ? Math.max(...sides) : 0;
      // element must be within the container (not scrolled away)
      const inside = r.bottom > ar.top && r.top < ar.bottom && r.right > ar.left && r.left < ar.right;
      if (inside && cut > 4) out.push({ el: (el.id ? '#' + el.id : '') + '.' + [...el.classList].slice(0, 3).join('.'), by: (a.id ? '#' + a.id : '') + '.' + [...a.classList].slice(0, 2).join('.'), glow: Math.round(ext), cut: Math.round(cut) });
      break;
    }
  }
  const seen = new Set(); return out.filter(o => { const k = o.el + '|' + o.by; if (seen.has(k)) return false; seen.add(k); return true; });
})()
