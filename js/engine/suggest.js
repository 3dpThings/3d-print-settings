/* Suggestions
   Ideal filament for a printer and print type, ideal nozzle size and type,
   and the nozzle type for the support tool. */
'use strict';

/* Filament brand that matches a printer brand (printers of brands without
   their own filament get the generic filaments). */
const PRINTER_FIL_BRAND = {'Prusa Research':'Prusament'};
const filBrandFor = p => PRINTER_FIL_BRAND[p.brand] || (FILAMENTS.some(f => f.brand === p.brand) ? p.brand : GEN);

/* Can this printer print this filament without special hardware? */
function filamentFits(p, f){
  const c = CLASSES[f.cls];
  if (f.nozzle[0] > p.maxNozzle || f.bed[0] > p.maxBed) return false;
  if (c.needsEncl && p.chamber === 'open') return false;
  if ((c.cf || c.abr) && !anyHardened(p)) return false;
  if (c.fam === 'TPU' && c.soft && p.drive === 'bowden') return false;
  return true;
}
/* Ideal filament: the first material class of the print type that the printer can
   print, from the preferred brand (the one the user chose, if any), then the
   printer's own brand, then the generic filaments, then any brand. */
function idealFilament(p, t, prefBrand){
  const brands = [...new Set([prefBrand, filBrandFor(p), GEN].filter(Boolean))];
  const fits = f => filamentFits(p, f);
  for (const cls of t.fil || []){
    for (const b of brands){ const f = FILAMENTS.find(x => x.brand === b && x.cls === cls && fits(x)); if (f) return f; }
  }
  for (const cls of t.fil || []){ const f = FILAMENTS.find(x => x.cls === cls && fits(x)); if (f) return f; }
  return FILAMENTS.find(fits) || FILAMENTS[0];
}

function idealType(p, f, t, n){
  const c = CLASSES[f.cls], avail = typesAt(p, n);
  if (!avail.length) return p.nstock;
  const fast = t && (t.id==='draft' || t.id==='big') && c.fam!=='TPU' && n >= 0.4;
  let order;
  if (c.cf || c.abr) order = fast ? ['hfhard','hard'] : ['hard','hfhard'];
  else if (fast) order = ['hf','hfhard', p.nstock, 'hard','std'];
  else if (c.fam==='TPU') order = [p.nstock==='hf' ? 'std' : p.nstock, p.nstock==='hfhard' ? 'hard' : p.nstock, 'std','hard','hf','hfhard'];
  else order = [p.nstock, 'std','hard','hf','hfhard'];
  return order.find(k => avail.includes(k)) || avail[0];
}
function idealSupType(p, n, mainType, s){
  if (p.sameType) return mainType;
  const avail = typesAt(p, n);
  const sc = s && s.fil ? CLASSES[s.fil.cls] : null;
  if (sc && (sc.cf || sc.cfMild || sc.abr)){ const h = ['hard','hfhard'].find(k => avail.includes(k)); if (h) return h; }
  const order = [p.nstock==='hfhard' ? 'hard' : p.nstock==='hf' ? 'std' : p.nstock, 'std','hard','hf','hfhard'];
  return order.find(k => avail.includes(k)) || avail[0] || mainType;
}
function idealNozzle(p, f, t){
  const c = CLASSES[f.cls];
  let want = 0.4;
  if (t.id==='mini') want = 0.2;
  if (t.id==='draft' || t.id==='big') want = 0.6;
  if (c.cf || c.cfMild) want = t.id==='mini' ? 0.4 : 0.6;
  if ((c.fam==='TPU' || c.part || c.foam) && want < 0.4) want = 0.4;
  const ok = p.nozzles.filter(n => !((c.cf || c.cfMild || c.part) && n <= 0.25));
  const pool = ok.length ? ok : p.nozzles;
  return pool.reduce((best, n) => Math.abs(n - want) < Math.abs(best - want) - 1e-9 ? n : best, pool[0]);
}
