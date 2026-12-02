/* Entry point
   Wires up the form events and boots the app. */
'use strict';

$('lang').addEventListener('change', () => setLang($('lang').value, true));
const keepSup = () => $('supField').hidden ? '' : $('sName').value;
const LS_PRINTER = 'p3d.printer';
let touched = false;
/* Filament suggestion: once the user picks a filament or a brand, suggestions stay in that brand. */
let filByUser = false, filIdeal = null;
const curType = () => byId(TYPES, readForm().t);
function showFilament(f){
  $('fBrand').value = f.brand; fillFilaments(f.brand, f.id); filamentSpec(f);
}
/* Best filament of one brand for the printer and print type (for when the user switches brand) */
function bestOfBrand(p, t, brand){
  const own = FILAMENTS.filter(f => f.brand === brand);
  for (const cls of t.fil || []){ const f = own.find(x => x.cls === cls && filamentFits(p, x)); if (f) return f; }
  return own.find(x => filamentFits(p, x)) || own[0];
}
function suggestFilament(){
  const p = curPrinter(), t = curType(); if (!p || !t) return;
  showFilament(idealFilament(p, t, filByUser ? $('fBrand').value : null));
}
function updateFilHint(){
  const p = curPrinter(), t = curType(), f = curFil();
  if (!p || !t || !f){ $('fHintText').textContent = ''; $('fUseSug').hidden = true; return; }
  filIdeal = idealFilament(p, t, filByUser ? f.brand : null);
  $('fHintText').textContent = T('fil.hint', {fil:`${brandName(filIdeal.brand)} ${filIdeal.name}`});
  $('fUseSug').textContent = T('fil.use');
  $('fUseSug').hidden = filIdeal.id === f.id;
}
function setPrinter(id, sv){
  const p = byId(PRINTERS, id); if (!p) return;
  $('pBrand').value = p.brand; fillPrinterModels(p.brand, p.id); printerSpec(p);
  fillSupports(p, curFil(), sv);
}
function savePrinter(){ try { localStorage.setItem(LS_PRINTER, $('pModel').value); } catch(e){} }
function updateNozzles(selectIdeal, keepType){
  const p = curPrinter(), f = curFil(), t = byId(TYPES, readForm().t);
  if (!p || !f || !t) return;
  const q = readForm();
  const ideal = idealNozzle(p, f, t);
  const idealT = idealType(p, f, t, ideal);
  if (selectIdeal) fillNozzles(p, ideal, ideal, idealT, idealT);
  else fillNozzles(p, q.n, ideal, keepType || q.nt, idealT);
  $('nozHint').textContent = T('nz.hint2', {n:fmtNozzle(ideal), t:ntName(idealT).toLocaleLowerCase(LANG.locale)});
}
function updateLayers(selectIdeal, val){
  const f = curFil(), t = byId(TYPES, readForm().t), n = readForm().n;
  if (!f || !t || !n){ $('lhs').innerHTML = ''; return; }
  const ideal = idealLh(n, f, t), opts = lhOptions(n, ideal), [a,b] = lhRange(n);
  const cur = val != null ? val : readForm().lh;
  const v = (!selectIdeal && cur && opts.some(x => Math.abs(x-cur) < 1e-9)) ? opts.find(x => Math.abs(x-cur) < 1e-9) : ideal;
  $('lhs').innerHTML = segHTML('lh', 'lh-', opts, v, ideal, null, x => fmt(x));
  $('lhHint').textContent = T('lh.hint', {v:fmt(ideal), n:fmtNozzle(n), a:fmt(a), b:fmt(b)});
}
function updateSupport(selectIdeal){
  const p = curPrinter(), f = curFil(), t = byId(TYPES, readForm().t);
  if (!p || !f) return;
  const ideal = idealSupport(p, f, t);
  fillSupports(p, f, selectIdeal ? (ideal ? ideal.id : '') : keepSup(), ideal);
}
function updateSupNozzle(selectIdeal, val, valT){
  const p = curPrinter(), f = curFil(), field = $('supNozField');
  const s = (p && f && multiTool(p)) ? getSupport(keepSup(), f) : null;
  if (!s){ field.hidden = true; $('supNozzles').innerHTML = ''; $('supNozTypes').innerHTML = ''; return; }
  field.hidden = false;
  const q = readForm(), n = q.n, mt = q.nt, ideal = n;
  const lock = p.mix === false ? n : null;
  const lockType = p.sameType ? mt : null;
  const idealT = idealSupType(p, n, mt, s);
  const cur = val != null ? val : parseFloat((document.querySelector('input[name="supnozzle"]:checked')||{}).value);
  const curT = valT || (document.querySelector('input[name="supntype"]:checked')||{}).value;
  if (selectIdeal) fillSupNozzles(p, ideal, ideal, lock, idealT, idealT, lockType);
  else fillSupNozzles(p, cur, ideal, lock, curT, idealT, lockType);
  const tl = ntName(idealT).toLocaleLowerCase(LANG.locale);
  let key = 'nz.supHint2';
  if (lock != null && lockType) key = 'nz.supLocked2';
  else if (lock != null) key = 'nz.supLockedSize';
  else if (p.mix === 'exp') key = p.brand==='Bambu Lab' ? 'nz.supExpBbl' : 'nz.supExp2';
  $('supNozHint').textContent = T(key, {model:p.model, n:fmtNozzle(n), t:tl});
}
function refreshSuggestion(selectIdeal){
  const f = curFil(), t = byId(TYPES, readForm().t);
  if (!f || !t) return;
  updateFilHint();
  if (curPrinter()){ updateNozzles(selectIdeal); updateSupport(selectIdeal); updateSupNozzle(selectIdeal); updateLayers(selectIdeal); }
}
/* Live recalculation. A query is saved to history once the selection stays unchanged for a few seconds. */
let liveTimer = null, histTimer = null;
function liveRender(){
  clearTimeout(liveTimer);
  liveTimer = setTimeout(() => {
    const q = readForm();
    if (!q.p || !q.f || !q.t || !q.n) return;
    render(q, {silent:true});
    clearTimeout(histTimer);
    if (touched) histTimer = setTimeout(() => { const k = keyOf(readForm()); if (current && keyOf(current)===k){ addHistory(current); renderHistory(); } }, 2500);
  }, 40);
}
function markStale(){
  touched = true;
  if (histChosen){ histChosen = null; renderHistory(); }
  liveRender();
}
function onPrinterPicked(){
  const p = curPrinter(); if (!p) return;
  printerSpec(p); suggestFilament(); refreshSuggestion(true); savePrinter(); markStale();
}
$('pBrand').addEventListener('change', () => { fillPrinterModels($('pBrand').value); onPrinterPicked(); });
$('pModel').addEventListener('change', onPrinterPicked);
$('fBrand').addEventListener('change', () => {
  filByUser = true;
  const p = curPrinter(), t = curType(), b = $('fBrand').value;
  const f = p && t ? bestOfBrand(p, t, b) : null;
  fillFilaments(b, f ? f.id : undefined); filamentSpec(curFil()); refreshSuggestion(true); markStale();
});
$('fName').addEventListener('change', () => { filByUser = true; filamentSpec(curFil()); refreshSuggestion(true); markStale(); });
$('fUseSug').addEventListener('click', () => { if (!filIdeal) return; showFilament(filIdeal); refreshSuggestion(true); markStale(); });
$('types').addEventListener('change', () => { suggestFilament(); refreshSuggestion(true); markStale(); });
$('nozzles').addEventListener('change', () => { updateSupNozzle(true); updateLayers(true); markStale(); });
$('lhs').addEventListener('change', markStale);
$('nozTypes').addEventListener('change', () => { const p = curPrinter(), q = readForm(); updateNozzles(false, q.nt); updateSupNozzle(true); updateLayers(false); markStale(); });
$('supNozTypes').addEventListener('change', () => { const v = (document.querySelector('input[name="supntype"]:checked')||{}).value; updateSupNozzle(false, null, v); markStale(); });
$('supNozzles').addEventListener('change', markStale);
$('sName').addEventListener('change', () => { supportSpec(curFil()); updateSupNozzle(true); markStale(); });
$('fName').addEventListener('change', syncCombos);
$('sName').addEventListener('change', syncCombos);

$('form').addEventListener('submit', ev => ev.preventDefault());

const EXAMPLE = {p:'bbl-x2d', t:'eng'};
function initForm(){
  let pid = null;
  try { pid = localStorage.getItem(LS_PRINTER); } catch(e){}
  if (!byId(PRINTERS, pid)) pid = EXAMPLE.p;
  showFilament(idealFilament(byId(PRINTERS, pid), byId(TYPES, EXAMPLE.t), null));
  setPrinter(pid, '');
  refreshSuggestion(true);
}

$('theme').addEventListener('change', e => setTheme(e.target.value));
$('style').addEventListener('change', e => setStyle(e.target.value));
$('fonts').addEventListener('change', e => setFonts(e.target.value));
// Close the Display menu with Escape or a click outside it
document.addEventListener('click', e => { const m = $('displayMenu'); if (m.open && !m.contains(e.target)) m.open = false; });
document.addEventListener('keydown', e => { const m = $('displayMenu'); if (e.key === 'Escape' && m.open){ m.open = false; m.querySelector('summary').focus(); } });

/* Start-up: load English (and the user's language) before drawing anything.
   The language is the one chosen in the selector, or, until the user picks one,
   the first of the browser's preferred languages that the app has. */
async function boot(){
  let saved = null;
  try { saved = localStorage.getItem(LS_LANG); } catch(e){}
  if (!LANGS.some(l => l.code===saved)) saved = null;
  const code = saved || detectLang(navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]);
  try { EN = await loadDict('en'); DICT = EN; }
  catch(e){ console.error(e); document.body.classList.add('boot-failed'); $('bootError').hidden = false; return; }
  if (code !== 'en'){
    try { DICT = await loadDict(code); LANG = LANGS.find(l => l.code===code); } catch(e){ console.warn(e); }
  }
  fillSelect($('lang'), LANGS.map(l => [l.code, l.name]), LANG.code);
  fillThemeSelect();
  if (CONFIG.repoUrl){
    const base = CONFIG.repoUrl.replace(/\/+$/, '');
    $('repoLink').href = base; $('repoLink').hidden = false;
    $('issueLink').href = base + '/issues/new/choose'; $('issueLink').hidden = false;
  }
  applyStatic();
  fillSelect($('pBrand'), pBrands.map(b=>[b,b]), 'Bambu Lab');
  fillFilamentBrands('Bambu Lab');
  renderTypes('eng');
  fCombo = makeCombo({
    input: $('fNameInput'), list: $('fList'), select: $('fName'), placeholderKey: 'combo.searchAll',
    items: (q, toks) => {
      const pool = toks.length ? FILAMENTS : FILAMENTS.filter(f => f.brand === $('fBrand').value);
      return pool.filter(f => matchAll(`${brandName(f.brand)} ${f.name} ${clsLabel(f.cls)} ${CLASSES[f.cls].type}`, toks))
        .map(f => ({id:f.id, label: f.name + (filIdeal && f.id === filIdeal.id ? ' · ' + T('sup.ideal') : ''), sub: clsLabel(f.cls), group: toks.length ? brandName(f.brand) : null}));
    },
    onPick: it => {
      const f = byId(FILAMENTS, it.id);
      if ($('fBrand').value !== f.brand){ $('fBrand').value = f.brand; fillFilaments(f.brand, f.id); } else $('fName').value = f.id;
      $('fName').dispatchEvent(new Event('change'));
    }
  });
  sCombo = makeCombo({
    input: $('sNameInput'), list: $('sList'), select: $('sName'), placeholderKey: 'combo.search',
    items: (q, toks) => {
      const f = curFil(); if (!f) return [];
      const mat = CLASSES[f.cls].type;
      const out = [];
      if (!toks.length || matchAll(T('f.support.none'), toks)) out.push({id:'', label:T('f.support.none'), group:null});
      supportOptions(f).forEach(s => {
        const ideal = supIdeal && s.id === supIdeal.id;
        const label = supName(s) + (ideal ? ' · ' + T('sup.ideal') : '');
        const sub = T('supk.'+s.kind) + (s.fil ? ' · ' + clsLabel(s.fil.cls) : '');
        const group = s.tier==='ded' ? T('sup.cat.dedicated') : s.tier==='pair' ? T('sup.cat.filament', {mat}) : T('sup.cat.other');
        if (matchAll(`${label} ${sub} ${s.ftype}`, toks)) out.push({id:s.id, label, sub, group});
      });
      return out;
    },
    onPick: it => { $('sName').value = it.id; $('sName').dispatchEvent(new Event('change')); }
  });
  recent = store.read().filter(validEntry).slice(0,10);
  renderHistory();
  if (recent.length) setForm(recent[0]); else initForm();
  liveRender();
}
boot();
