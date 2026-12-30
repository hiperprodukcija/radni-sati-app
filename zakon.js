/* ---------- Zakon o radu: ugovor po osobi, odsutnosti, evidencija radnog vremena i upozorenja ---------- */
// ZOR = Zakon o radu (NN 93/14, 127/17, 98/19, 151/22, 64/23). Pravilnik = NN 55/24, evidencija o radnicima.
const VRSTA_U={zaposlen:'Zaposlen',student:'Student',honorar:'Honorarac',obrt:'Obrt ili tvrtka'};
const DODACI=[['d_prek','Prekovremeni'],['d_noc','Noćni, 22 do 6 h'],['d_ned','Nedjelja'],['d_blag','Praznik']];
const ODSUT={godisnji:'Godišnji odmor',bolovanje:'Bolovanje',placeni:'Plaćeni dopust',neplaceni:'Neplaćeni dopust',roditeljski:'Očinski ili roditeljski dopust',skrb:'Dopust za osobnu skrb',zahtjev:'Odsutan na svoj zahtjev',krivnja:'Neopravdano odsutan',vojna:'Vojna obveza',strajk:'Štrajk',iskljucenje:'Isključenje s rada',pripravnost:'Pripravnost',zastoj:'Zastoj bez krivnje radnika'};
const NIJE_ODSUT=['pripravnost','zastoj'];
const rbDana=k=>Date.UTC(...k.split('-').map((x,i)=>+x-(i===1?1:0)))/864e5;
const izRb=n=>new Date(n*864e5).toISOString().slice(0,10);
const danT=n=>(n+4)%7; // 0 nedjelja; 1. 1. 1970. bio je četvrtak
const ponedjeljak=n=>n-(danT(n)+6)%7;
// Neradni dani: Zakon o blagdanima, NN 110/19 i 72/25. Uskrs po gregorijanskom računu.
const blagdani=new Map();
function jeBlagdan(n){
  const g=+izRb(n).slice(0,4);
  if(!blagdani.has(g)){
    const a=g%19,b=Math.floor(g/100),c=g%100,h=(19*a+b-Math.floor(b/4)-Math.floor((b-Math.floor((b+8)/25)+1)/3)+15)%30,l=(32+2*(b%4)+2*Math.floor(c/4)-h-c%4)%7,m=Math.floor((a+11*h+22*l)/451),x=h+l-7*m+114;
    const u=Date.UTC(g,Math.floor(x/31)-1,x%31+1)/864e5;
    blagdani.set(g,new Set([u,u+1,u+60,...['01-01','01-06','05-01','05-30','06-22','08-05','08-15','11-01','11-18','12-25','12-26'].map(d=>rbDana(g+'-'+d))]));
  }
  return blagdani.get(g).has(n);
}
const uvjetiZa=(l,id,k)=>l.filter(u=>u.radnik===id&&u.od<=k).sort((a,b)=>a.od<b.od?1:-1)[0];
// Sati jednog upisa po vrstama. Rad iza ponoći pripada sljedećem datumu, pa se noć, nedjelja i praznik gledaju po četvrtinama sata.
function vrsteSati(x,placeno){
  const n=rbDana(x.datum),l=odbijPauzu(KAT.flatMap(([k])=>popisT(x[k+'_vr']).map(v=>({k,v,r:racunVr(v)}))).filter(t=>!t.r.e),placeno),uk=sati(x);
  const o={ukupno:uk,teren:+x.g,noc:0,ned:0,blag:0,pauza:l.reduce((a,t)=>a+t.r.pauza/60,0),od:null,doo:null,puno:satiDana(l)>=PAUZA_OD,bezVremena:!l.length};
  if(!l.length){if(danT(n)===0)o.ned=uk;if(jeBlagdan(n))o.blag=uk;return o}
  o.od=n*96+Math.min(...l.map(t=>t.r.a));o.doo=n*96+Math.max(...l.map(t=>t.r.b));o.intervali=l.map(t=>[n*96+t.r.a,n*96+t.r.b]);
  let slob=o.puno?placeno/15:0;const rad=[];
  for(const t of l){
    const s=new Set(t.r.slotovi),svi=[];
    for(let q=t.r.a;q<t.r.b;q++)if(s.has(q))svi.push(q);else if(slob>0){slob--;svi.push(q)}
    // Pauza bez točnog vremena: neplaćeni dio skida se sa sati bez dodatka, u korist radnika.
    let bez=t.v.p.reduce((a,p)=>a+(p.min||0),0)/15;const pl=Math.min(bez,slob);slob-=pl;bez-=pl;
    const znak=q=>{const d=n+Math.floor(q/96),h=q%96;return[+(h>=88||h<24),+(danT(d)===0),+jeBlagdan(d)]};
    rad.push(...svi.map(znak).sort((a,b)=>a[0]+a[1]+a[2]-b[0]-b[1]-b[2]).slice(bez));
  }
  for(const[a,b,c]of rad){o.noc+=a/4;o.ned+=b/4;o.blag+=c/4}
  return o;
}
const rasponDohvata=(od,doo)=>{const a=ponedjeljak(rbDana(od)),b=rbDana(od.slice(0,4)+'-01-01');return[izRb(Math.min(a,ponedjeljak(b))-7),izRb(ponedjeljak(rbDana(doo))+13)]};
// Evidencija jedne osobe. e = odgovor baze za širi raspon (cijela godina), jer tjedni i godišnji zbroj ne staju u jedan mjesec.
function evidOsobe(e,id,od,doo,doDanas=danas){
  const dani=new Map(e.dani.filter(x=>x.radnik===id).map(x=>[rbDana(x.datum),{x,...vrsteSati(x,(uvjetiZa(e.uvjeti,id,x.datum)||{pauza_min:PAUZA_PLACENO}).pauza_min)}]));
  const ods=new Map();for(const q of e.nenazocnosti)if(q.radnik===id){const n=rbDana(q.datum);if(!ods.has(n))ods.set(n,[]);ods.get(n).push(q)}
  const a=rbDana(od),b=rbDana(doo),u=uvjetiZa(e.uvjeti,id,doo)||null,up=[],javi=(n,t)=>{if(n>=a&&n<=b)up.push({n,datum:izRb(n),t})};
  const zak=n=>{const w=uvjetiZa(e.uvjeti,id,izRb(n));return w&&w.vrsta==='zaposlen'?w:null},odsutan=n=>(ods.get(n)||[]).some(q=>!NIJE_ODSUT.includes(q.vrsta)&&+q.sati>=(uvjetiZa(e.uvjeti,id,izRb(n))||{tjedno:40}).tjedno/5);
  // Prekovremeni: preko ugovorenih tjednih sati. Praznik i cijeli dan odsutnosti smanjuju tjednu normu za petinu. Student: preko 40 h. Isto računa baza (_prekovremeni).
  const prek=new Map(),kraj=ponedjeljak(b)+6;let godisnje=0;const god=doo.slice(0,4);
  const svi=[...dani.values()].filter(d=>d.od!==null).flatMap(d=>d.intervali).sort((x,y)=>x[0]-y[0]);
  for(let p=ponedjeljak(rbDana(god+'-01-01'));p<=kraj;p+=7){
    const w=zak(p+6),st=!w&&(uvjetiZa(e.uvjeti,id,izRb(p+6))||{}).vrsta==='student';let zbroj=0,norma=w?+w.tjedno:40;if(!w&&!st)continue;
    if(w)for(let i=0;i<5;i++)if(jeBlagdan(p+i)||odsutan(p+i))norma-=w.tjedno/5;
    for(let i=0;i<7;i++){const d=dani.get(p+i);if(!d)continue;const v=Math.max(0,Math.min(d.ukupno,zbroj+d.ukupno-norma));zbroj+=d.ukupno;if(v>0){prek.set(p+i,v);if(w&&izRb(p+i).startsWith(god)&&p+i<=b)godisnje+=v}}
    if(!w)continue;const zad=Math.min(p+6,b);
    if(zbroj>50)javi(zad,`U tjednu od ${dat(izRb(p))} upisano je ${br(zbroj)} h. Najviše je 50 h tjedno (ZOR čl. 65.).`);
    if(p+6<rbDana(doDanas)&&zbroj>0){
      let naj=0,z=(p-7)*96; // odmor koji počne u tjednu vrijedi cijeli, i kad završi u ponedjeljak
      for(const[s,t]of [...svi,[(p+14)*96,0]]){if(s>z&&z<(p+7)*96)naj=Math.max(naj,s-Math.max(z,p*96));z=Math.max(z,t)}
      if(naj<144)javi(zad,`U tjednu od ${dat(izRb(p))} najdulji odmor bio je ${br(naj/4)} h. Tjedni i dnevni odmor zajedno su 36 h, inače treba zamjenski odmor (ZOR čl. 75.).`);
    }
  }
  let pr=null;
  for(const[n,d]of[...dani].sort((x,y)=>x[0]-y[0])){
    const w=uvjetiZa(e.uvjeti,id,izRb(n)),zap=w&&w.vrsta==='zaposlen';
    if(zap&&d.od!==null){
      const g=pr===null?999:(d.od-pr)/4,sp=(d.doo-d.od)/4;
      if(g<12)javi(n,`Između dva radna dana bilo je ${br(Math.max(0,g))} h odmora, a treba 12 h${g<10?'. I uz iznimku iz čl. 89. najmanje je 10 h':''} (ZOR čl. 74.).`);
      if(sp>12)javi(n,`Od početka do kraja rada prošlo je ${br(sp)} h, pa u 24 sata nije ostalo 12 h odmora (ZOR čl. 74.).`);
    }
    if(d.doo!==null)pr=d.doo;
    if(w&&['zaposlen','student'].includes(w.vrsta)&&d.puno&&d.pauza<.5)javi(n,`Dan od 6 ili više sati ima ${d.pauza?'samo '+br(d.pauza*60)+' min':'0 min'} pauze, a treba najmanje 30 min (${zap?'ZOR čl. 73.':'Zakon o studentskim poslovima čl. 13.'}).`);
    if(zap&&d.bezVremena)javi(n,'Upis nema početak i kraj, pa se noćni rad i odmor ne mogu provjeriti.');
    if(odsutan(n))javi(n,'Isti dan ima i radne sate i cijeli dan odsutnosti.');
    if(!w)javi(n,'Vrsta ugovora za ovaj dan nije upisana.');
    if(zap)for(const[k,ime]of DODACI)if(w[k]===null&&k!=='d_ned'&&({d_prek:prek.get(n),d_noc:d.noc,d_ned:d.ned,d_blag:d.blag})[k]>0)javi(n,`Dodatak nije upisan, pa nije ni uračunat: ${ime.toLowerCase()} (ZOR čl. 94.).`);
  }
  if(godisnje>180)javi(b,`Ove godine ima ${br(godisnje)} prekovremenih sati. Najviše je 180, osim ako kolektivni ugovor dopušta 250 (ZOR čl. 65.).`);
  const redovi=[],rok=rbDana(doDanas)-7;let bezUpisa=0,prviBez=0;
  for(let n=a;n<=b;n++){
    const d=dani.get(n),q=ods.get(n)||[],bl=jeBlagdan(n),r=danT(n)%6!==0;
    if(!d&&!q.length&&!bl&&r&&n<rok&&zak(n)){if(!bezUpisa++)prviBez=n}
    redovi.push({n,datum:izRb(n),d,bl,r,prek:prek.get(n)||0,ods:q});
  }
  if(bezUpisa)javi(prviBez,`Radnih dana bez sati i bez razloga odsutnosti: ${bezUpisa}, prvi je ${dat(izRb(prviBez))} Rok za upis je 7 dana (Pravilnik čl. 15.).`);
  const zb=f=>redovi.reduce((s,r)=>s+(f(r)||0),0),vr=v=>zb(r=>r.ods.filter(q=>q.vrsta===v).reduce((s,q)=>s+ +q.sati,0));
  return{id,u,redovi,godisnje,upozorenja:up.sort((x,y)=>x.n-y.n),
    zbroj:{ukupno:zb(r=>r.d&&r.d.ukupno),teren:zb(r=>r.d&&r.d.teren),prek:zb(r=>r.prek),noc:zb(r=>r.d&&r.d.noc),ned:zb(r=>r.d&&r.d.ned),blag:zb(r=>r.d&&r.d.blag),pripravnost:vr('pripravnost'),zastoj:vr('zastoj'),godisnji:vr('godisnji'),bolovanje:vr('bolovanje')}};
}
async function evidencija(od,doo,id){
  const[a,b]=rasponDohvata(od,doo),e=await rpc('evidencija',{p_od:a,p_do:b,p_radnik:id||null});
  return e.ljudi.map(p=>({ime:p.ime,...evidOsobe(e,p.id,od,doo)}));
}
/* ---------- Excel za evidenciju ---------- */
const zadnjaKv=(q,n)=>q===null?'':kvT(((q%96)+96)%96)+(q>=(n+1)*96?' (sljedeći dan)':'');
const danOpis=r=>[...(r.bl?[r.d?'rad na praznik':'praznik']:[]),...r.ods.filter(q=>!NIJE_ODSUT.includes(q.vrsta)).map(q=>ODSUT[q.vrsta]),...(!r.d&&!r.bl&&!r.ods.length&&!r.r?['vikend']:[])].join(', ');
const vremena=r=>r.d?popisT(r.d.x.g_vr).concat(popisT(r.d.x.s_vr)).sort((x,y)=>uKv(x.od)-uKv(y.od)).map(vrOpis).join('; '):'';
function listOsobe(p,imena){
  let ime=p.ime.replace(/[\\/?*[\]:']/g,' ').slice(0,27).trim()||'Radnik',i=2;const o=ime;while(imena.has(ime.toLowerCase()))ime=o+' '+i++;imena.add(ime.toLowerCase());
  const nen=r=>r.ods.filter(q=>!NIJE_ODSUT.includes(q.vrsta)).reduce((s,q)=>s+ +q.sati,0),po=(r,v)=>r.ods.filter(q=>q.vrsta===v).reduce((s,q)=>s+ +q.sati,0);
  return{ime,zbroj:true,stupci:[['Datum',14,'d'],['Dan',12,'t'],['Ime i prezime',22,'t'],['Početak',10,'t'],['Kraj',20,'t'],['Termini i pauze',34,'t'],['Ukupno h',10,'h'],['Od toga gaža (teren) h',12,'h'],['Prekovremeni h',13,'h'],['Noćni h',10,'h'],['Nedjelja h',10,'h'],['Praznik h',10,'h'],['Pripravnost h',12,'h'],['Zastoj h',10,'h'],['Nenazočnost h',13,'h'],['Nenazočnost, razlog',28,'t']],
    redovi:p.redovi.map(r=>[r.datum,DANI[danT(r.n)],p.ime,r.d?zadnjaKv(r.d.od,r.n):'',r.d?zadnjaKv(r.d.doo,r.n):'',vremena(r),...(r.d?[r.d.ukupno,r.d.teren,r.prek,r.d.noc,r.d.ned,r.d.blag]:Array(6).fill('')),po(r,'pripravnost')||'',po(r,'zastoj')||'',nen(r)||'',danOpis(r)])};
}
async function excelEvidencije(l,od,doo){
  // Zakonska evidencija vodi se za zaposlene i studente (Pravilnik čl. 13. i 22.). Honorarci i obrti ostaju u običnom izvještaju.
  const z=l.filter(p=>p.u&&['zaposlen','student'].includes(p.u.vrsta)),imena=new Set(['zbroj','upozorenja']),pc=v=>v===null||v===undefined?'nije upisano':br(v)+' %';
  const b=xlsx([{ime:'Zbroj',zbroj:true,stupci:[['Ime i prezime',22,'t'],['Vrsta',14,'t'],['Ukupno h',11,'h'],['Prekovremeni h',13,'h'],['Noćni h',10,'h'],['Nedjelja h',10,'h'],['Praznik h',10,'h'],['Pripravnost h',12,'h'],['Godišnji h',11,'h'],['Bolovanje h',11,'h'],['Dodatak prekovremeni',14,'t'],['Dodatak noćni',14,'t'],['Dodatak nedjelja',14,'t'],['Dodatak praznik',14,'t']],
      redovi:z.map(p=>[p.ime,VRSTA_U[p.u.vrsta],p.zbroj.ukupno,p.zbroj.prek,p.zbroj.noc,p.zbroj.ned,p.zbroj.blag,p.zbroj.pripravnost,p.zbroj.godisnji,p.zbroj.bolovanje,...DODACI.map(([k])=>pc(p.u[k]))])},
    ...z.map(p=>listOsobe(p,imena)),
    {ime:'Upozorenja',stupci:[['Datum',14,'d'],['Ime i prezime',22,'t'],['Upozorenje',90,'t']],redovi:l.flatMap(p=>p.upozorenja.map(u=>[u.datum,p.ime,u.t]))}]);
  if(await spremiDatoteku(`HIPER evidencija radnog vremena ${od} do ${doo}.xlsx`,b))toast('Excel je spremljen.');
}
// Sažetak upozorenja s gumbom za Excel. id postoji kad radnik gleda svoju evidenciju.
async function pokaziEvidenciju(od,doo,id){
  const l=(await evidencija(od,doo,id)).filter(p=>p.upozorenja.length||p.zbroj.ukupno||p.redovi.some(r=>r.ods.length)),bez=l.filter(p=>!p.u);
  const z=p=>[['Ukupno',p.zbroj.ukupno],['Prekovremeni',p.zbroj.prek],['Noćni',p.zbroj.noc],['Nedjelja',p.zbroj.ned],['Praznik',p.zbroj.blag],['Pripravnost',p.zbroj.pripravnost],['Godišnji',p.zbroj.godisnji],['Bolovanje',p.zbroj.bolovanje]].filter(([n,h],i)=>!i||h).map(([n,h])=>`<div class="gl tanko"><span>${n}</span><span>${br(h)} h</span></div>`).join('');
  const f=await pitaj('Evidencija radnog vremena',`<p class="dim">${dat(od)} do ${dat(doo)} Vodi se za zaposlene i studente.</p>${bez.length&&!id?`<p class="upoz">Bez vrste ugovora: ${esc(bez.map(p=>p.ime).join(', '))}. Upiši je pod Ekipa, „Ugovor i dodaci”.</p>`:''}${l.length?l.map(p=>`<div class="kart"><div class="gl"><span>${esc(p.ime)}</span><span class="dim">${p.u?VRSTA_U[p.u.vrsta]:''}</span></div>${z(p)}${p.u&&p.upozorenja.length?`<details${id||l.length===1?' open':''}><summary class="upoz">Upozorenja (${p.upozorenja.length})</summary>${p.upozorenja.map(u=>`<p><b>${datDan(u.datum)}</b><br>${esc(u.t)}</p>`).join('')}</details>`:''}</div>`).join(''):'<p class="prazno">Nema upisa u ovom razdoblju.</p>'}`,'Preuzmi Excel');
  if(f)await excelEvidencije(l,od,doo);
}
/* ---------- ugovor i dodaci ---------- */
const uvjetiOpis=u=>u?`${VRSTA_U[u.vrsta]}${u.vrsta==='zaposlen'?', '+br(u.tjedno)+' h tjedno':''}, plaća se ${u.pauza_min} min pauze`:'';
const uvjetiHtml=id=>{const u=uvjetiZa(ek.uvjeti||[],id,danas);return u?`<p class="dim">${uvjetiOpis(u)}</p>`:'<p class="upoz">Vrsta ugovora nije upisana.</p>'};
const osvjeziPravila=async()=>{const j=await rpc('ja');S.ja=j;zapamti()};
async function urediUvjete(id,ime){
  const l=(ek.uvjeti||[]).filter(u=>u.radnik===id),u=uvjetiZa(l,id,danas)||l[0],t=x=>x===null||x===undefined?'':br(x);
  let v=u?{vrsta:u.vrsta,od:danas,tjedno:t(u.tjedno),pauza:String(u.pauza_min),...Object.fromEntries(DODACI.map(([k])=>[k,t(u[k])]))}:{vrsta:'',od:prviMj(danas),tjedno:'40',pauza:'30',d_ned:''};
  for(;;){
    const c=pitaj('Ugovor i dodaci: '+ime,`<label class="lab" for="q-vr">Vrsta ugovora</label><select class="txt" id="q-vr" name="vrsta" required><option value="">Odaberi...</option>${Object.entries(VRSTA_U).map(([k,n])=>`<option value="${k}"${v.vrsta===k?' selected':''}>${n}</option>`).join('')}</select><p class="dim" id="q-min"></p>
      <div id="q-tj-b"><label class="lab" for="q-tj">Ugovoreni sati tjedno, najviše 40</label><input class="txt" id="q-tj" name="tjedno" inputmode="decimal" value="${esc(v.tjedno)}"></div>
      <label class="lab" for="q-pz">Plaćena pauza u danu od 6 ili više sati</label><select class="txt" id="q-pz" name="pauza">${[0,15,30,45,60].map(m=>`<option value="${m}"${String(m)===v.pauza?' selected':''}>${m?m+' min':'Ne plaća se'}</option>`).join('')}</select>
      <div id="q-do-b"><span class="lab">Dodaci na satnicu, u postocima</span>${DODACI.map(([k,n])=>`<div class="unos"><label for="q-${k}">${n}</label><input class="txt" id="q-${k}" name="${k}" inputmode="decimal" autocomplete="off" placeholder="nije dogovoreno" value="${esc(v[k]||'')}"></div>`).join('')}<p class="dim">Dodaci se računaju na satnicu i pribrajaju iznosu „Za isplatu”. Prazno polje se ne pretpostavlja: uz takav dan piše upozorenje, osim gdje zakon jamči 50 %.</p></div>
      <label class="lab" for="q-uod">Vrijedi od</label><input class="txt" id="q-uod" name="od" type="date" value="${esc(v.od)}" required>${l.length?`<details><summary>Dosadašnji uvjeti (${l.length})</summary>${l.map(x=>`<div class="gl tanko"><span>od ${dat(x.od)}<br><span class="dim">${uvjetiOpis(x)}</span></span><button class="link" value="bris_${x.od}" formnovalidate>Obriši</button></div>`).join('')}</details>`:''}`);
    const prik=()=>{const k=$('q-vr').value;$('q-tj-b').hidden=k!=='zaposlen';$('q-do-b').hidden=!['zaposlen','student'].includes(k);
      $('q-min').textContent=k==='zaposlen'?'Zakonski minimum: 30 min plaćene pauze i 50 % za nedjelju. Ostale dodatke radnik mora imati, a visinu dogovarate ugovorom ili pravilnikom.':k==='student'?'Zakonski minimum: 30 min plaćene pauze i 50 % za nedjelju, noć, praznik i prekovremeni rad.':k?'Sve se slobodno dogovara. Ako stvarno radi kao zaposlenik, zakon takav odnos smatra radnim odnosom (ZOR čl. 10.).':'';
      for(const o of $('q-pz').options)o.disabled=['zaposlen','student'].includes(k)&&+o.value<30;if($('q-pz').selectedOptions[0].disabled)$('q-pz').value='30';
      if(['zaposlen','student'].includes(k)&&!$('q-d_ned').value)$('q-d_ned').value='50';
      if(k==='student')for(const[d]of DODACI)if(!$('q-'+d).value)$('q-'+d).value='50'};
    prik();$('q-vr').onchange=prik;
    const f=await c,ak=$('dlg').returnValue;
    if(!f&&ak.startsWith('bris_')){await rpc('admin_obrisi_uvjete',{p_radnik:id,p_od:ak.slice(5)});await osvjeziPravila();toast('Uvjeti su obrisani.');return true}
    if(!f)return false;v=f;
    const br0=t=>{t=(t||'').trim().replace('%','').trim();return t?novac(t):null},zap=f.vrsta==='zaposlen',imaD=zap||f.vrsta==='student',d=DODACI.map(([k])=>imaD?br0(f[k]):null),tj=zap?br0(f.tjedno):40;
    if(d.some(x=>x!==null&&isNaN(x))){toast('Dodatak upiši kao broj, npr. 50.');continue}
    if(!(tj>0&&tj<=40)){toast('Ugovoreni sati su od 1 do 40 tjedno.');continue}
    try{await rpc('admin_uvjeti',{p_radnik:id,p_od:f.od,p_vrsta:f.vrsta,p_tjedno:tj,p_pauza:+f.pauza,p_prek:d[0],p_noc:d[1],p_ned:d[2],p_blag:d[3]});await osvjeziPravila();toast('Spremljeno.');return true}
    catch(e){if(e instanceof Odjavljen)throw e;toast(e.message)}
  }
}
/* ---------- odsutnosti ---------- */
async function urediOdsutnosti(id,ime){
  let v={vrsta:'godisnji',od:danas,doo:danas,sati:'8'};
  for(;;){
    const od=pomak(danas,-120),e=await rpc('evidencija',{p_od:od,p_do:pomak(danas,366),p_radnik:id}),gr=[];
    for(const q of e.nenazocnosti){const g=gr.find(x=>x.vrsta===q.vrsta&&x.sati===q.sati&&rbDana(q.datum)-rbDana(x.doo)<=3);if(g){g.doo=q.datum;g.dani.push(q.datum)}else gr.push({...q,od:q.datum,doo:q.datum,dani:[q.datum]})}
    gr.reverse();
    const f=await pitaj('Odsutnosti: '+ime,`<label class="lab" for="q-ov">Razlog</label><select class="txt" id="q-ov" name="vrsta">${Object.entries(ODSUT).map(([k,n])=>`<option value="${k}"${v.vrsta===k?' selected':''}>${n}</option>`).join('')}</select><div class="dva"><div><label class="lab" for="q-oa">Od</label><input class="txt" id="q-oa" name="od" type="date" value="${esc(v.od)}" required></div><div><label class="lab" for="q-ob2">Do</label><input class="txt" id="q-ob2" name="doo" type="date" value="${esc(v.doo)}" required></div></div><label class="lab" for="q-os">Sati po danu</label><input class="txt" id="q-os" name="sati" inputmode="decimal" value="${esc(v.sati)}" required><p class="dim">Za više dana preskaču se vikendi i praznici. Dijagnozu nemoj nigdje upisivati.</p>${gr.length?`<span class="lab">Upisano</span>${gr.map((g,i)=>`<div class="gl tanko"><span>${ODSUT[g.vrsta]}<br><span class="dim">${dat(g.od)}${g.doo!==g.od?' do '+dat(g.doo):''}, ${br(g.sati)} h na dan</span></span><button class="link" value="br_${i}" formnovalidate>Obriši</button></div>`).join('')}`:''}`,'Upiši');
    const ak=$('dlg').returnValue;
    try{
      if(!f&&ak.startsWith('br_')){const g=gr[+ak.slice(3)];if(await pitaj('Obrisati odsutnost?',`<p>${ODSUT[g.vrsta]}, ${dat(g.od)}${g.doo!==g.od?' do '+dat(g.doo):''}</p>`,'Obriši'))await rpc('admin_nenazocnost',{p_radnik:id,p_dani:g.dani,p_vrsta:g.vrsta,p_sati:0});continue}
      if(!f)return;v=f;const s=novac(f.sati),a=rbDana(f.od),b=rbDana(f.doo),dani=[];
      if(!(s>0&&s<=24)){toast('Upiši sate po danu, npr. 8.');continue}
      if(b<a||b-a>366){toast('Datum „do” mora biti nakon datuma „od”.');continue}
      for(let n=a;n<=b;n++)if(a===b||danT(n)%6&&!jeBlagdan(n))dani.push(izRb(n));
      if(!dani.length){toast('U tom razdoblju nema radnih dana.');continue}
      await rpc('admin_nenazocnost',{p_radnik:id,p_dani:dani,p_vrsta:f.vrsta,p_sati:s});toast('Upisano dana: '+dani.length+'.');
    }catch(e){if(e instanceof Odjavljen)throw e;toast(e.message)}
  }
}
async function mojaEvidencija(id){
  const f=await pitaj('Evidencija radnog vremena',`<div class="dva"><div><label class="lab" for="q-ea">Od</label><input class="txt" id="q-ea" name="od" type="date" value="${prviMj(danas)}" required></div><div><label class="lab" for="q-eb">Do</label><input class="txt" id="q-eb" name="doo" type="date" value="${danas}" required></div></div>`,'Prikaži');
  if(!f)return;if(f.doo<f.od)return toast('Datum „do” mora biti nakon datuma „od”.');
  await pokaziEvidenciju(f.od,f.doo,id);
}
$('e-sadrzaj').addEventListener('click',e=>{
  const b=e.target.closest('[data-zakon]');if(!b)return;const o=ek.ljudi.find(p=>p.id===b.dataset.id);
  radi(b,async()=>{if(b.dataset.zakon==='uvjeti'){if(await urediUvjete(o.id,o.ime))await ucitajEkipu()}else await urediOdsutnosti(o.id,o.ime)});
});
