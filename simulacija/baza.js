// Prava baza aplikacije (isti SQL kao na poslužitelju), ali u memoriji ove stranice i s izmišljenim ljudima.
import {PGlite} from './pglite.js';
const uid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
export const LJUDI={ana:uid(1),marko:uid(2),iva:uid(3),luka:uid(4)};
export async function otvoriBazu(opcije,sqlOkvir,sqlBaza){
  const db=await PGlite.create(opcije);await db.exec(sqlOkvir);await db.exec(sqlBaza);
  const fje=(await db.query("select p.proname n,p.proargnames a,p.prorettype::regtype::text r,array(select format_type(t,null) from unnest(p.proargtypes) with ordinality x(t,o) order by o) t from pg_proc p where pronamespace='public'::regnamespace")).rows;
  async function rpc(ime,b,ja){
    const k=Object.keys(b||{}),f=fje.find(x=>x.n===ime&&k.every(y=>(x.a||[]).includes(y)));
    if(!f)return{status:404,j:{message:'Nema funkcije '+ime}};
    const tip=y=>f.t[f.a.indexOf(y)];
    try{
      const x=await db.transaction(async t=>{
        await t.query("select set_config('request.uid',$1,true)",[ja||'']);await t.exec('set local role '+(ja?'authenticated':'anon'));
        // Sve se šalje kao tekst, pa ga baza sama pretvori u pravi tip.
        const v=k.map(y=>{const q=b[y],tp=tip(y);return q===null||q===undefined?null:tp==='jsonb'?JSON.stringify(q):tp.endsWith('[]')?'{'+q.map(z=>'"'+z+'"').join()+'}':String(q)});
        const poziv=`public.${ime}(${k.map((y,i)=>`${y} => ($${i+1}::text)::${tip(y)}`)})`;
        return(await t.query(f.r==='void'?`select ${poziv}::text x`:`select to_jsonb(${poziv})::text x`,v)).rows[0].x;
      });
      return f.r==='void'?{status:204}:{status:200,j:x===null?null:JSON.parse(x)};
    }catch(e){return{status:e.code==='42501'?403:400,j:{message:e.message,code:e.code}}}
  }
  const ses=id=>({status:200,j:{access_token:'t:'+id,refresh_token:'r:'+id,expires_in:86400,user:{id}}});
  async function zahtjev(put,b,token){
    const u=new URL(put,'http://x'),ja=token.replace('Bearer t:','');
    if(u.pathname==='/auth/v1/token'){
      const r=u.searchParams.get('grant_type')==='password'?await db.query('select id from auth.users where email=lower($1) and encrypted_password=md5($2)',[b.email,b.password]):await db.query('select id from auth.users where id::text=$1',[b.refresh_token.slice(2)]);
      return r.rows.length?ses(r.rows[0].id):{status:400,j:{error_code:'invalid_credentials'}};
    }
    if(u.pathname==='/auth/v1/signup'){
      if((await db.query('select 1 from auth.users where email=lower($1)',[b.email])).rows.length)return{status:422,j:{error_code:'user_already_exists'}};
      try{return ses((await db.query('insert into auth.users(email,encrypted_password,raw_user_meta_data) values(lower($1),md5($2),$3::text::jsonb) returning id',[b.email,b.password,JSON.stringify(b.data||{})])).rows[0].id)}
      catch(e){return{status:400,j:{message:e.message}}}
    }
    if(u.pathname==='/auth/v1/user'){await db.query('update auth.users set encrypted_password=md5($1) where id::text=$2',[b.password,ja]);return{status:200,j:{id:ja}}}
    if(u.pathname==='/auth/v1/logout')return{status:204};
    const m=u.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);return m?rpc(m[1],b,ja):{status:404,j:{message:'?'}};
  }
  // ---- izmišljeni ljudi, gaže i upisi, uvijek u odnosu na današnji dan ----
  const mora=async(ime,b,ja=LJUDI.ana)=>{const r=await rpc(ime,b,ja);if(r.status>299)throw new Error(ime+': '+r.j.message);return r.j};
  const novi=(id,mail,ime)=>db.query("insert into auth.users(id,email,encrypted_password,raw_user_meta_data) values($1,$2,md5('demo1234'),jsonb_build_object('ime',$3::text))",[id,mail,ime]);
  await novi(LJUDI.ana,'ana@primjer.hr','Ana Uredić');
  for(const[k,ime]of[['marko','Marko Primjer'],['iva','Iva Probić'],['luka','Luka Uzorak']]){await mora('admin_pozovi',{p_email:k+'@primjer.hr',p_ime:ime,p_sam:true});await novi(LJUDI[k],k+'@primjer.hr',ime);await mora('admin_uredi_osobu',{p_id:LJUDI[k],p_aktivan:true,p_uloga:'radnik'})}
  const danas=(await mora('ja',{})).danas,D=n=>new Date(Date.parse(danas)+n*864e5).toISOString().slice(0,10),OD=D(-60);
  for(const[r,g,s]of[['marko',12,9],['iva',11,8],['luka',18,12]])for(const[k,i]of[['g',g],['s',s]])await mora('admin_cijena',{p_radnik:LJUDI[r],p_kategorija:k,p_zemlja:'',p_od:OD,p_iznos:i});
  const uv={p_od:OD,p_vrsta:'zaposlen',p_tjedno:40,p_pauza:30,p_prek:50,p_noc:30,p_ned:50,p_blag:100};
  await mora('admin_uvjeti',{...uv,p_radnik:LJUDI.marko});await mora('admin_uvjeti',{...uv,p_radnik:LJUDI.iva,p_vrsta:'student',p_tjedno:null,p_noc:50,p_blag:50});await mora('admin_uvjeti',{...uv,p_radnik:LJUDI.luka,p_vrsta:'honorar',p_tjedno:null,p_pauza:0,p_prek:null,p_noc:null,p_ned:null,p_blag:null});
  const gaze=[['Festival Primjer',0,2],['Konferencija Uzorak',6,6],['Koncert Proba',10,11],['Kazalište Demo, prijenos',-9,-8],['Sajam Primjer',-20,-17],['Utakmica Uzorak, prijenos',-4,-4],['Snimanje Graz',-6,-6]];
  const G=[];for(const[i,[n,a,b]]of gaze.entries())G.push((await db.query('insert into public.gaze(uid,naziv,od,do_dana) values($1,$2,$3,$4) returning id',['rentman:'+(i+1),n,D(a),D(b)])).rows[0].id);
  let r=0;for(const[i,k]of['marko','iva','luka'].entries())await db.query('insert into public.rentman_veze values($1,$2)',[LJUDI[k],i+1]);
  const ras=(k,g,uloga,a,b)=>db.query('insert into public.raspored select $1,$2,$3,$4,$5,$6,$7,$8',[++r,LJUDI[k],G[g],uloga,D(gaze[g][1]),D(gaze[g][2]),a,b]);
  await ras('marko',0,'Kamera','08:00','18:00');await ras('luka',0,'Video miks','08:00','18:00');await ras('marko',1,'Video miks','09:00','17:00');await ras('iva',1,'Tehnika','07:00','17:00');await ras('marko',2,'Tehnika',null,null);await ras('iva',2,'Kamera',null,null);
  await db.exec("update public.kalendar_stanje set uspjelo=now(),trazeno=now()+interval '1 day'");
  const dan=(k,n,g,s,nap='')=>mora('admin_uredi_dan',{p_radnik:LJUDI[k],p_datum:D(n),p_g:0,p_s:0,p_dt:'',p_dz:'',p_obroci:0,p_napomena:nap,p_g_vr:g,p_s_vr:s});
  const P=(od,doo)=>[{od,do:doo}],t=(od,doo,p,gaza)=>[{od,do:doo,p,...(gaza!==undefined&&{gaza:G[gaza]})}];
  for(let n=-24;n<0;n++){
    const w=new Date(Date.parse(D(n))).getUTCDay(),i=gaze.findIndex(([,a,b],q)=>q>2&&n>=a&&n<=b);
    if(i>2){await dan('marko',n,t('08:00',n%2?'19:00':'17:00',P('13:00','13:30'),i),null);await dan('luka',n,t('09:00','23:30',P('14:00','15:00'),i),null);if(i!==6&&n%2===0)await dan('iva',n,t('10:00','18:00',P('13:00','13:30'),i),null)}
    else if(w>0&&w<6){if(n!==-1)await dan('marko',n,null,t('08:00','16:00',P('12:00','12:30')));if(n%3===0&&n<-3)await dan('iva',n,null,t('09:00','14:00',[]))}
  }
  await mora('zatrazi_unos',{p_datum:D(-2),p_g:0,p_s:6,p_dt:'',p_dz:'',p_napomena:'',p_razlog:'Zaboravila sam upisati skladište',p_obroci:0,p_g_vr:null,p_s_vr:t('09:00','15:00',P('12:00','12:30'))},LJUDI.iva);
  await mora('dodaj_trosak',{p_id:uid(901),p_datum:danas,p_iznos:24.5,p_opis:'Cestarina, platio sam svojom karticom',p_razlog:''},LJUDI.luka);
  await mora('spremi_put',{p_id:uid(902),p_put:{opis:'Graz, snimanje',polazak:D(-6)+'T06:00',povratak:D(-6)+'T21:30',granice:[['SI','06:30'],['AT','08:30'],['SI','19:30'],['HR','21:00']].map(([z,v])=>({zemlja:z,vrijeme:D(-6)+'T'+v})),obroci:[]}},LJUDI.marko);
  await mora('admin_posalji_poruku',{p_id:uid(903),p_primatelji:[LJUDI.marko],p_tekst:'Bok Marko, danas si na Festivalu Primjer od 8. Ne zaboravi upisati pauzu.'});
  await mora('admin_isplata',{p_id:uid(904),p_radnik:LJUDI.marko,p_datum:D(-10),p_iznos:500,p_napomena:'Akontacija'});
  return{zahtjev,db};
}
