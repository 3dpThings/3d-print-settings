/* Suggestions
   Ideal nozzle size and type, and the nozzle type for the support tool. */
'use strict';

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
