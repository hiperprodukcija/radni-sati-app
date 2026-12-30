// Zamjenjuje config.js u simulaciji: svi pozivi idu bazi u roditeljskoj stranici, ništa ne ide na internet.
{
  window.CFG={url:'https://simulacija.invalid',kljuc:'demo'};
  const id=window.name.split('|')[1],m=new Map([['radnisati',JSON.stringify({v:5,sesija:{a:'t:'+id,r:'r:'+id,do:Date.now()+36e5*24},ja:null,nacrti:{}})]]);
  Object.defineProperty(window,'localStorage',{value:{getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}});
  // U zaštićenom okviru čitanje navigator.serviceWorker baca grešku; simulacija obavijesti ionako ne koristi.
  try{delete Navigator.prototype.serviceWorker}catch(e){}
  const ceka=new Map();let n=0;
  window.fetch=(u,o={})=>new Promise((ok,ne)=>{
    u=String(u);if(!u.startsWith(CFG.url))return ok(new Response('',{status:404}));
    const br=++n;ceka.set(br,ok);if(o.signal)o.signal.addEventListener('abort',()=>{ceka.delete(br);ne(new Error('prekid'))});
    parent.postMessage({sim:'zahtjev',br,put:u.slice(CFG.url.length),tijelo:o.body?JSON.parse(o.body):{},token:(o.headers||{}).Authorization||''},'*');
  });
  addEventListener('message',e=>{
    if(e.source!==parent||!e.data||e.data.sim!=='odgovor')return;const ok=ceka.get(e.data.br);ceka.delete(e.data.br);
    if(ok)ok(new Response(e.data.status===204?null:JSON.stringify(e.data.j),{status:e.data.status}));
  });
}
