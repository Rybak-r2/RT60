/* Charakter pomiaru kontra deklaracja źródła — test regresyjny silnika.
   Uzasadnienie: docs/MODEL-AKUSTYCZNY.md, 6.8.

   Uruchomienie:  node docs/test-charakter.js    (albo npm test)

   PO CO TO JEST. Ekran „Wybierz źródło dźwięku" jest DEKLARACJĄ, nie
   przełącznikiem wyjścia. Da się zadeklarować głośnik zewnętrzny i mimo to
   zmierzyć telefonem — iOS przy włączonym mikrofonie potrafi sam wrócić
   z Bluetootha na głośnik wbudowany, nie mówiąc o tym ani słowa (zgłoszone
   z iPhone'a, na Androidzie niewidoczne).

   Taki pomiar jest zaniżony o 20–30 % i nie dostaje korekty telefonowej,
   a plik opisywał go jako PEŁNY — moduł doboru liczył z niego konkretną
   liczbę paneli zamiast widełek. Kierunek błędu: za mało paneli, cel
   nieosiągnięty po montażu.

   Rozstrzyga udział pola późnego (ST.pozny, próg POZNE_MIN) — ten sam, który
   od dawna każe pominąć C50/D50/STI. Test pilnuje, żeby ta sama przesłanka
   dawała ten sam skutek w trzech miejscach naraz: w polu charakter_pomiaru,
   w polu nadaje_sie_do_doboru_adaptacji i w zdaniu pod przyciskiem — bo to
   ostatnie przez jakiś czas twierdziło „wynik nadaje się jako podstawa
   doboru" o pomiarze, który plik odrzucał.

   Test wykonuje PRAWDZIWY kod z index.html na atrapie DOM. */
"use strict";
const fs_=require('fs'), path=require('path');
const KAT=path.join(__dirname,'..');

let zle=0;
function sprawdz(w,opis){ if(w)console.log('  ok    '+opis);
  else {zle++;console.log('  BŁĄD  '+opis);} }

/*── atrapa DOM: silnik pomiarowy jest zwykłym skryptem strony ──*/
function klasy(){return{_h:new Set(),add(c){this._h.add(c);},remove(c){this._h.delete(c);},
  toggle(c,v){v?this._h.add(c):this._h.delete(c);},contains(c){return this._h.has(c);}};}
function el(){return{innerHTML:'',textContent:'',value:'',className:'',style:{cssText:''},
  disabled:false,classList:klasy(),addEventListener(){},querySelectorAll:()=>[]};}
const cache={};
function silnik(){
  const doc={getElementById:id=>cache[id]||(cache[id]=el()),
    querySelectorAll:()=>[], querySelector:()=>el(), createElement:()=>el(),
    documentElement:{setAttribute(){}}};
  const win={document:doc, localStorage:{getItem:()=>null,setItem(){}},
    sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}}, scrollTo(){}};
  win.window=win;
  global.window=win; global.document=doc;
  global.localStorage=win.localStorage; global.sessionStorage=win.sessionStorage;
  try{ Object.defineProperty(global,'navigator',{value:{},configurable:true}); }catch(e){}
  ['jezyki.js','jezyk-en.js','jezyk-de.js','paczka.js','karta.js'].forEach(f=>{
    const sc=path.join(KAT,f);
    delete require.cache[require.resolve(sc)];
    require(sc);
  });
  global.Jezyk=win.Jezyk; global.Paczka=win.Paczka;
  const src=fs_.readFileSync(path.join(KAT,'index.html'),'utf8')
    .split('<script>\n')[1].split('</script>')[0];
  return new Function(src+'\n;return {ST:ST, POZNE_MIN:POZNE_MIN,'+
    'charakterPomiaru:charakterPomiaru, budujJSON:budujJSON, pokazDalej:pokazDalej};')();
}
const E=silnik();

/*── pomiar udany, w kształcie, jaki zostawia po sobie wynik ──*/
function stan(src,pozny){
  Object.assign(E.ST,{src:src, pozny:pozny, L:5.2, W:3.0, H:2.55, V:39.78,
    type:'salon', fs:48000, set:{}, pos:[], irs:[], tries:[1,1,1],
    Tmid:0.62, midF:[500,1000], midQ:['dobry','dobry'], D50:55,
    avg:null, bg:-60, peakDb:-20, lat:0.18, srcLo:24, clip:false});
  return E.budujJSON();
}

console.log('\nDeklaracja „głośnik zewnętrzny" wobec zmierzonego pola późnego');

let j=stan('ext',0.50);
sprawdz(j.charakter_pomiaru==='pelny', 'pole późne 0,50 → pomiar pełny');
sprawdz(j.nadaje_sie_do_doboru_adaptacji===true, 'pole późne 0,50 → nadaje się do doboru');
sprawdz(j.charakter_pomiaru_powod===null, 'pomiar pełny nie podaje powodu');

j=stan('ext',0.10);
sprawdz(j.charakter_pomiaru==='pogladowy',
  'pole późne 0,10 mimo deklaracji zewnętrznego → POGLĄDOWY');
sprawdz(j.nadaje_sie_do_doboru_adaptacji===false,
  'pole późne 0,10 → nie nadaje się do doboru');
sprawdz(/mimo deklaracji/.test(j.charakter_pomiaru_powod||''),
  'powód mówi wprost, że deklaracja się nie potwierdziła');

/* Próg należy do obszaru dobrego — tak samo jak przy wskaźnikach mowy. */
j=stan('ext',E.POZNE_MIN);
sprawdz(j.charakter_pomiaru==='pelny', 'dokładnie próg POZNE_MIN → jeszcze pełny');
j=stan('ext',E.POZNE_MIN-0.001);
sprawdz(j.charakter_pomiaru==='pogladowy', 'tuż pod progiem → już poglądowy');

/* Brak liczby to nie to samo co liczba zła: udziału pola późnego nie da się
   wyznaczyć bez D50, a sam brak nie dowodzi, że pomiar robiono telefonem.
   Bramka nie ma prawa wtedy zgadywać — zostaje deklaracja. */
j=stan('ext',null);
sprawdz(j.charakter_pomiaru==='pelny', 'brak udziału pola późnego → zostaje deklaracja');

console.log('\nDeklaracja „głośnik telefonu" jest wiążąca zawsze');
j=stan('phone',0.50);
sprawdz(j.charakter_pomiaru==='pogladowy', 'telefon przy dobrym polu późnym → nadal poglądowy');
sprawdz(j.charakter_pomiaru_powod==='deklaracja: głośnik telefonu',
  'powód wskazuje deklarację, nie pomiar');

console.log('\nEkran mówi to samo, co plik');
stan('ext',0.10); E.pokazDalej();
let opis=cache['dalejOpis'].innerHTML;
sprawdz(/widełki/.test(opis), 'pomiar odrzucony przez bramkę → ekran zapowiada widełki');
sprawdz(!/nadaje się jako podstawa doboru/.test(opis),
  'ekran NIE obiecuje konkretnej liczby paneli');
sprawdz(!cache['bPowtorz'].classList.contains('hide'),
  'przycisk powtórzenia zostaje widoczny');

stan('ext',0.50); E.pokazDalej();
opis=cache['dalejOpis'].innerHTML;
sprawdz(/nadaje się jako podstawa doboru/.test(opis),
  'pomiar pełny → ekran obiecuje konkretną liczbę paneli');

console.log(zle?'\n'+zle+' BŁĘDÓW':'\nwszystko przeszło');
process.exit(zle?1:0);
