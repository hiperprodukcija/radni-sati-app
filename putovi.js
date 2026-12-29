/* ---------- putovi i dnevnice ---------- */
// Radnik upiše polazak, svaki prelazak granice i povratak, a baza izračuna dnevnice po propisu (_izracunaj_put). Računaju se kad administrator odobri put.
const vrijPut=t=>t?datDan(t.slice(0,10))+' '+t.slice(11,16):'';
const brKol=k=>String(+k).replace('.',',');
const iznosP=q=>q.eur==null?String((+q.iznos).toFixed(2)).replace('.',',')+' USD':eur(q.eur);
const stavkaOpis=q=>'dnevnica '+zemlja(q.zemlja)+' ('+(+q.kol===1?'puna':'pola')+(q.obroci?', '+(q.obroci>1?'2 obroka':'1 obrok'):'')+')';
const zbirP=l=>{const m=new Map();for(const q of l)m.set(q.zemlja,(m.get(q.zemlja)||0)+ +q.kol);return[...m].map(([z,k])=>zemlja(z)+' '+brKol(k)).join(', ')};
const ukupnoP=d=>d.stavke.some(q=>q.eur==null)?'čeka tečaj':eur(d.stavke.reduce((a,q)=>a+Math.round(q.eur*100),0)/100);
const putaDana=(l,k)=>(l||[]).filter(t=>t.polazak.slice(0,10)<=k&&t.povratak.slice(0,10)>=k);
const rutaHtml=t=>`<div class="ruta"><span>Polazak</span><span>${vrijPut(t.polazak)}</span>${t.granice.map(g=>`<span>${esc(zemlja(g.zemlja))}</span><span>${vrijPut(g.vrijeme)}</span>`).join('')}<span>Povratak</span><span>${vrijPut(t.povratak)}</span></div>`;
const bezD='<p class="dim">Put traje do 8 sati, pa nema dnevnice.</p>';
const provjeriHtml=d=>d.provjeri.length?`<p class="upoz">Provjeri s računovodstvom: ${esc(d.provjeri.map(zemlja).join(', '))}, boravak dulji od 12 sati, a dnevnica je pripala drugoj državi.</p>`:'';
const stavkeHtml=d=>(d.stavke.length?d.stavke.map(q=>`<div class="gl tanko"><span>${dat(q.datum)} ${esc(stavkaOpis(q))}</span><span>${iznosP(q)}</span></div>`).join(''):bezD)+provjeriHtml(d);
// admin: smije odobriti ili poništiti; moj: radnik smije urediti ili povući svoj neodobren put.
const putHtml=(t,{admin,moj}={})=>`<div class="kart" data-put="${t.id}"><div class="gl"><span>${esc(t.opis)}</span><span>${ukupnoP(t.dnevnice)}</span></div><p class="dim${t.status==='odbijen'?' upoz':''}">${ST[t.status]}</p>${rutaHtml(t)}${stavkeHtml(t.dnevnice)}${t.tecaj?`<p class="dim">Tečaj: 1 € = ${String(+t.tecaj).replace('.',',')} USD</p>`:''}<div class="gumbi">${admin&&t.status==='ceka'?'<button class="da" data-p="da">Odobri</button><button data-p="ne">Odbij</button>':''}${admin&&t.status==='odobren'?'<button class="opasno" data-p="ne">Poništi odobrenje</button>':''}${(moj||admin)&&t.status!=='odobren'?'<button data-p="uredi">Uredi</button>':''}${moj&&t.status!=='odobren'?'<button data-p="povuci">Povuci</button>':''}</div></div>`;

// Vraća true ako je put spremljen. Kod greške se prozor vraća s istim podacima.
async function urediPut(t,radnik){
  const kr=x=>(x||'').slice(0,16),v=t?{opis:t.opis,polazak:kr(t.polazak),povratak:kr(t.povratak),granice:t.granice.map(g=>({zemlja:g.zemlja,vrijeme:kr(g.vrijeme)})),obroci:[...t.obroci]}:{opis:'',polazak:'',povratak:'',granice:[],obroci:[]};
  const id=t?t.id:noviId();let potpis=null,br=0;
  for(;;){
    const vr=(i,x,n)=>`<input class="txt" type="datetime-local" ${i} value="${esc(x)}" max="${danas}T23:59" aria-label="${n}" required>`;
    const c=pitaj(t?'Uredi put':'Novi put',`<label class="lab" for="pu-o">Kamo i zašto</label><input class="txt" id="pu-o" maxlength="300" value="${esc(v.opis)}" required>
      <span class="lab">Polazak</span>${vr('id="pu-a"',v.polazak,'Polazak')}
      <span class="lab">Prelasci granice</span><p class="dim">Upiši svaku državu u koju se ulazi, redom, i Hrvatsku na povratku. Avionom: polazak zadnjeg leta iz Hrvatske i slijetanje u Hrvatsku. Sva vremena su po hrvatskom satu.</p><div id="pu-g"></div><div class="gumbi"><button type="button" id="pu-d">+ Dodaj prelazak</button></div>
      <span class="lab">Povratak</span>${vr('id="pu-b"',v.povratak,'Povratak')}
      <h3>Dnevnice</h3><div id="pu-r" aria-live="polite"></div>`,'Pošalji');
    const racun=async()=>{
      const b=++br,e=$('pu-r');if(!v.polazak||!v.povratak||v.granice.some(g=>!g.zemlja||!g.vrijeme)){e.innerHTML='<p class="dim">Izračunat će se kad upišeš sva vremena.</p>';return}
      try{
        const d=await rpc('izracunaj_put',{p_put:v});if(b!==br||!$('pu-r'))return;
        // Kad se put promijeni, dnevnice više nisu iste, pa se obroci biraju ponovno.
        const p=JSON.stringify(d.stavke.map(q=>[q.datum,q.zemlja,q.kol]));if(potpis!==null&&p!==potpis&&v.obroci.some(Boolean)){potpis=p;v.obroci=[];return racun()}potpis=p;
        $('pu-r').innerHTML=(d.stavke.length?`<p class="dim">Uz svaku dnevnicu odaberi koliko je ručkova i večera platila firma. Jedan umanjuje dnevnicu za 30 %, dva za 60 %.</p>`:'')+d.stavke.map((q,i)=>`<div class="stavka"><span><b>${esc(zemlja(q.zemlja))}, ${+q.kol===1?'puna':'pola'}</b><small>${datDan(q.datum)}, ${iznosP(q)}</small></span><select class="txt" data-ob="${i}" aria-label="Osigurani obroci">${OBROCI.map((n,j)=>`<option value="${j}"${j===q.obroci?' selected':''}>${n} obrok${j===2?'a':''}</option>`).join('')}</select></div>`).join('')+(d.stavke.length?'':bezD)+provjeriHtml(d)+(d.stavke.length?`<div class="gl veliko"><span>Ukupno</span><span>${ukupnoP(d)}</span></div>`:'');
      }catch(x){if(b===br&&$('pu-r'))$('pu-r').innerHTML=`<p class="upoz">${esc(x.message)}</p>`}
    };
    let cek;const kasnije=()=>{clearTimeout(cek);cek=setTimeout(racun,350)};
    const crtaj=()=>{$('pu-g').innerHTML=v.granice.map((g,i)=>`<div class="granica" data-i="${i}"><select class="txt" data-z aria-label="Ulazak u državu" required><option value="">Ulazak u...</option>${zemljeOpt()}</select>${vr('data-v',g.vrijeme,'Vrijeme prelaska')}<button type="button" data-x aria-label="Ukloni prelazak">✕</button></div>`).join('')||'<p class="dim">Put samo po Hrvatskoj nema prelazaka.</p>';for(const r of $('pu-g').querySelectorAll('.granica'))r.querySelector('[data-z]').value=v.granice[r.dataset.i].zemlja};
    crtaj();racun();
    $('pu-o').oninput=()=>v.opis=$('pu-o').value;$('pu-a').onchange=()=>{v.polazak=$('pu-a').value;kasnije()};$('pu-b').onchange=()=>{v.povratak=$('pu-b').value;kasnije()};
    $('pu-g').onchange=e=>{const r=e.target.closest('.granica');v.granice[r.dataset.i]={zemlja:r.querySelector('[data-z]').value,vrijeme:r.querySelector('[data-v]').value};kasnije()};
    $('pu-g').onclick=e=>{const b=e.target.closest('[data-x]');if(b){v.granice.splice(b.closest('.granica').dataset.i,1);crtaj();kasnije()}};
    $('pu-d').onclick=()=>{const z=v.granice[v.granice.length-1];v.granice.push({zemlja:'',vrijeme:z?z.vrijeme:v.polazak});crtaj();kasnije();$('pu-g').lastElementChild.querySelector('select').focus()};
    $('pu-r').onchange=e=>{const i=e.target.dataset.ob;if(i===undefined)return;while(v.obroci.length<=i)v.obroci.push(0);v.obroci[i]=+e.target.value;racun()};
    const f=await c;clearTimeout(cek);br++;if(!f)return false;
    try{await rpc('spremi_put',{p_id:id,p_put:v,...(radnik&&{p_radnik:radnik})});toast('Put je poslan na odobrenje.');return true}
    catch(e){if(e instanceof Odjavljen)throw e;toast(e.message)}
  }
}
// Radnja s gumba na kartici puta. Vraća true ako treba osvježiti prikaz.
async function radnjaPuta(b,l,radnik){
  const t=l.find(x=>x.id===b.closest('[data-put]').dataset.put),r=b.dataset.p;if(!t)return false;
  if(r==='uredi')return urediPut(t,radnik);
  if(r==='povuci'){if(!await pitaj('Povući put?',`<p>${esc(t.opis)}</p>`,'Povuci'))return false;await rpc('povuci_put',{p_id:t.id});toast('Put je povučen.');return true}
  let tecaj=null;
  if(r==='da'&&t.dnevnice.fali_tecaj){
    const f=await pitaj('Tečaj za dolar',`<p>Dnevnica za ovu državu propisana je u američkim dolarima. Upiši srednji tečaj HNB-a na dan obračuna.</p><label class="lab" for="q-tec">1 € = USD</label><input class="txt" id="q-tec" name="t" inputmode="decimal" autocomplete="off" required>`,'Odobri');
    if(!f)return false;tecaj=+f.t.trim().replace(',','.');if(!(tecaj>0)){toast('Tečaj nije ispravan.');return false}
  }
  if(r==='ne'&&t.status==='odobren'&&!await pitaj('Poništiti odobrenje?','<p>Dnevnice s ovog puta više se neće računati u zaradu.</p>','Poništi'))return false;
  await rpc('rijesi_put',{p_id:t.id,p_odobri:r==='da',p_poslano:t.poslano,p_tecaj:tecaj});
  toast(r==='da'?'Put je odobren.':t.status==='odobren'?'Odobrenje je poništeno.':'Put je odbijen.');return true;
}
function putoviDana(){
  const l=putaDana(mjPod(dan).putovi,dan);
  $('pu-k').textContent=l.length?l.map(t=>zbirP(t.dnevnice.stavke)||'bez dnevnice').join('; '):'upiši put';
  $('pu-lista').innerHTML=l.map(t=>putHtml(t,{moj:true})).join('');
}
const osvjeziPut=async()=>{for(const m of Object.keys(mojiMj))if(m!==dan.slice(0,7))delete mojiMj[m];await ucitajMj(dan.slice(0,7))};
const poslijePuta=async ja=>{if(ja)await osvjeziPut();await ucitajProfil()};
$('pu-novi').onclick=()=>radi($('pu-novi'),async()=>{if(await urediPut())await osvjeziPut()});
$('pu-lista').onclick=e=>{const b=e.target.closest('[data-p]');if(b)radi(b,async()=>{if(await radnjaPuta(b,mjPod(dan).putovi||[]))await osvjeziPut()})};
