/* ---------- moj raspored iz Rentmana ---------- */
// S.gaze.r = [{id,gaza,n,u?,od,do,ods?,dos?}]: samo redovi prijavljene osobe, od danas nadalje. Spremljen je i za rad bez interneta.
const mojRaspored=()=>(S.gaze&&S.gaze.r||[]).filter(r=>r.do>=danas);
const rasDani=r=>r.od===r.do?datDan(r.od):datDan(r.od)+' - '+datDan(r.do);
const rasSati=r=>r.ods&&r.dos?r.ods+' - '+r.dos:r.ods?'od '+r.ods:r.dos?'do '+r.dos:'';
function crtajRaspored(){
  const l=mojRaspored(),s=l[0],g=S.gaze,b=$('d-raspored');
  b.hidden=!s;b.innerHTML=s?`<span class="dim">${s.od<=danas?'Danas si na gaži':'Sljedeća gaža'}</span><b>${esc(s.n)}</b><span class="dim">${[rasDani(s),rasSati(s),s.u].filter(Boolean).map(esc).join(', ')}</span>`:'';
  $('ra-stanje').textContent=!g?'Učitavam raspored...':g.uspjelo?'Osvježeno '+vrijeme(g.uspjelo)+'.':'Raspored još nije učitan iz Rentmana.';
  $('ra-lista').innerHTML=!g||!g.uspjelo?'':!g.povezan?'<p class="prazno">Tvoj račun nije povezan s Rentmanom. Javi administratoru da u Rentman upiše isti e-mail s kojim se prijavljuješ ovdje.</p>':!l.length?'<p class="prazno">Trenutačno nisi na rasporedu.</p>'
    :l.map(r=>`<div class="kart ras-d"><p class="dim">${esc(rasDani(r))}</p><b>${esc(r.n)}</b><p class="dim">${[rasSati(r)||'vrijeme nije upisano',r.u].filter(Boolean).map(esc).join(', ')}</p></div>`).join('');
}
function otvoriRaspored(){crtajRaspored();ucitajGaze(false)}
$('moj-ras').onclick=$('d-raspored').onclick=()=>pokazi('raspored');
$('ra-osvjezi').onclick=()=>radi($('ra-osvjezi'),async()=>{if(gazeRad)await gazeRad;await ucitajGaze(true)});
