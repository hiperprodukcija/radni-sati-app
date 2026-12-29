/* ---------- obavijest o privatnosti ---------- */
// Tekst je Igor potvrdio 29. 12. 2026. Mijenja se samo zajedno s dokumentom o privatnosti.
const PRIVATNOST=`<h2>Obavijest o obradi osobnih podataka u aplikaciji HIPER</h2>
<p><b>Tko obrađuje podatke.</b> Hiperprodukcija d.o.o., Starotrnjanska 10A, 10000 Zagreb, OIB 09056518967. Za sva pitanja o podacima javi se na info@hiperprodukcija.hr.</p>
<p><b>Koje podatke obrađujemo.</b> Ime, e-mail i lozinku za prijavu (lozinka je zaštićena i ne možemo je pročitati). Radne sate, pauze, gaže, dnevnice i troškove. Za službeni put: vrijeme polaska i povratka te države i vrijeme prelaska granice, kako ih upišeš. Cijene rada, zaradu i isplate. Kad se uključi povezivanje s Rentmanom, i tvoj raspored iz njega: oznaku osobe, gažu, ulogu, datume i sate. Napomene, poruke, popis izmjena i oznaku uređaja ako uključiš obavijesti. Sliku profila dodajemo samo ako to želiš. Aplikacija ne prati tvoju lokaciju.</p>
<p><b>Zašto i na temelju čega.</b></p>
<ul><li>Evidenciju radnog vremena zaposlenih vodimo jer to traži zakon.</li><li>Obračun, isplate, dnevnice i troškove vodimo radi ugovora s tobom i zakonskih obveza.</li><li>Raspored, poruke, popis izmjena i obavijesti koristimo radi organizacije posla i točnosti podataka, što je naš legitimni interes.</li></ul>
<p>Podatke o radu i obračunu moramo imati da bismo ti mogli obračunati i isplatiti rad. Obavijesti na mobitelu i slika nisu obavezne.</p>
<p><b>Tko vidi podatke.</b> Ti vidiš svoje, a administratori aplikacije podatke svih radnika. Podatke za obračun dobivaju osoba zadužena za administraciju u tvrtki i vanjski suradnik za obračun plaća, a državna tijela kad to propis traži.</p>
<p><b>Tvrtke koje nam pomažu.</b> Baza je kod tvrtke Supabase, na poslužitelju u Frankfurtu. Njihova podrška može iznimno pristupiti podacima i izvan EU, uz standardne ugovorne klauzule. Kopiju možeš zatražiti od nas. Stranicu aplikacije poslužuje GitHub, koji bilježi IP adresu. Obavijesti dostavljaju Apple, Google ili proizvođač tvog preglednika. Raspored se čita iz Rentmana, programa u kojem planiramo gaže, i u njega se iz aplikacije ništa ne šalje.</p>
<p><b>Koliko dugo čuvamo podatke.</b> Evidenciju radnog vremena najmanje 6 godina od kraja godine u kojoj je nastala. Podatke o isplatama, dnevnicama, putovima i troškovima 11 godina, a evidenciju plaća trajno, jer to traže propisi. Poruke brišemo nakon 30 dana. Raspored iz Rentmana obuhvaća najviše zadnjih 120 dana i godinu dana unaprijed. E-mail, lozinku, sliku i oznaku uređaja brišemo najkasnije 30 dana nakon prestanka suradnje. Ako je pokrenut spor, podatke čuvamo do njegova kraja.</p>
<p><b>Tvoja prava.</b> Možeš tražiti uvid, kopiju, ispravak, brisanje, ograničenje obrade i prijenos podataka. Možeš uložiti prigovor na obradu koju temeljimo na legitimnom interesu. Podatke koje moramo čuvati po zakonu ne možemo obrisati prije roka. Odgovaramo najkasnije u roku od mjesec dana.</p>
<p>Ako misliš da podatke ne obrađujemo ispravno, možeš se obratiti Agenciji za zaštitu osobnih podataka (azop.hr).</p>
<p><b>Automatske odluke.</b> Aplikacija računa iznose prema upisanim satima i cijenama, a provjerava ih administrator. Ne donosi odluke o tebi umjesto ljudi.</p>
<p><b>Molimo te:</b> u napomene i poruke ne upisuj podatke o zdravlju, OIB ni broj računa.</p>
<p>Datum: 30. 12. 2026.</p>`;
$('priv-t').innerHTML=PRIVATNOST;
document.addEventListener('click',e=>{if(e.target.closest('[data-privatnost]')){$('priv').showModal();$('priv').scrollTop=0}});
