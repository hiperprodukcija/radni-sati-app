// Automatski prikaz: pomiče „prst” po pravoj aplikaciji i dodiruje gumbe. Naredbe dolaze iz roditeljske stranice.
{
  window.spremiDatoteku=async(ime,b)=>{parent.postMessage({sim:'datoteka',ime,b},'*');return true};
  const st=document.createElement('style');st.textContent='.prst{position:fixed;inset:auto;margin:0;padding:0;border:3px solid #fff;width:38px;height:38px;border-radius:50%;background:#ffc247b0;box-shadow:0 0 0 6px #0006;pointer-events:none;transition:left .55s,top .55s,transform .15s;z-index:9}.prst.dod{transform:scale(.65)}';document.head.append(st);
  let prst=null,br=0;const cekaj=t=>new Promise(r=>setTimeout(r,t));
  const makni=()=>{if(prst)prst.remove();prst=null};
  const nadi=async(q,moj)=>{const [s,t]=q.split('::');for(let i=0;i<50;i++){if(moj!==br)throw Error('stop');const l=[...document.querySelectorAll(s)].filter(x=>x.getClientRects().length&&!x.disabled&&(!t||x.textContent.includes(t)));if(l.length)return l[l.length-1];await cekaj(120)}throw Error('Nije pronađeno: '+q)};
  const dodirni=async(q,moj,klik=true)=>{
    let e=await nadi(q,moj);e.scrollIntoView({block:'center',behavior:'smooth'});await cekaj(550);e=await nadi(q,moj);
    const d=document.querySelector('dialog[open]')||document.body,r=e.getBoundingClientRect();
    if(!prst||prst.parentNode!==d){makni();prst=document.createElement('div');prst.className='prst';prst.style.left='50%';prst.style.top='70%';d.append(prst);prst.getBoundingClientRect()}
    prst.style.left=r.left+Math.min(r.width/2,170)-19+'px';prst.style.top=r.top+Math.min(r.height/2,40)-19+'px';await cekaj(700);if(moj!==br)throw Error('stop');
    if(klik){prst.classList.add('dod');await cekaj(170);if(prst)prst.classList.remove('dod');e.click()}
    return e;
  };
  const vrijeme=async(q,v,moj)=>{
    await dodirni(q,moj);await cekaj(1250);const k=await nadi('.kot-s',moj);
    for(const c of v.replace(':',''))k.dispatchEvent(new KeyboardEvent('keydown',{key:c,bubbles:true,cancelable:true}));await cekaj(650);
  };
  addEventListener('message',async e=>{
    const d=e.data;if(e.source!==parent||!d)return;
    if(d.sim==='osvjezi')return void osvjezi();
    if(d.sim==='stani'){br++;makni();return}
    if(d.sim!=='korak')return;
    const moj=++br;let greska='';
    try{
      for(const [vrsta,a,b] of d.radnje){
        if(vrsta==='dodir')await dodirni(a,moj);
        if(vrsta==='pokazi')await dodirni(a,moj,false);
        if(vrsta==='vrijeme')await vrijeme(a,b,moj);
        if(vrsta==='odaberi'){const s=await dodirni(a,moj,false),o=[...s.options].find(x=>x.textContent.includes(b));if(o){s.value=o.value;s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}))}}
        if(vrsta==='cekaj')await cekaj(a);
        if(moj!==br)throw Error('stop');
      }
    }catch(x){greska=x.message}
    if(greska!=='stop')parent.postMessage({sim:'gotovo',br:d.br,greska},'*');
    if(d.zadnji)makni();
  });
}
