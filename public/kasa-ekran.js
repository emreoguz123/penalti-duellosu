// Kasa oyununun büyük ekranı: tahta, piyonlar, ortada zar ve kartlar. $, el, hat, ses: diğer dosyalardan.
const kasaEkran = (() => {
  const oyna = (e, ek) => hat.gonder({ t: 'oyun', e, ...ek });
  const EN = 9.8, BOY = 9; // Bir kutunun boyu (--u biriminde); kasa.css ile aynı olmalı.
  let anahtar = '', kuruldu = '', yer = new Map(), yururken = false, saatler = [], son = null;

  function dugme(metin, is, sinif = 'ikincil') {
    const b = el('button', sinif, metin);
    b.onclick = is;
    return b;
  }
  function sesDugmesi() {
    const ad = () => (ses.acik ? 'Sesi kapat' : 'Sesi aç');
    const b = dugme(ad(), () => { ses.degistir(); b.textContent = ad(); });
    return b;
  }
  function dugmeler(...liste) {
    const d = el('div', 't-dugmeler');
    d.append(...liste);
    return d;
  }
  const lobi = (metin, sor) => dugme(metin, () => {
    if (!sor || confirm('Oyun yarıda kalsın mı? Kimseye puan eklenmez. Puanlar eklensin istiyorsan “Finale geç”i kullan.')) hat.gonder({ t: 'lobi' });
  });

  const hucre = (i) => (i <= 9 ? [i, 0] : i <= 13 ? [9, i - 9] : i <= 23 ? [23 - i, 5] : [0, 28 - i]);
  const zamanla = (is, ms) => saatler.push(setTimeout(is, ms));
  function saatleriDurdur() { saatler.forEach(clearTimeout); saatler = []; }

  // --- Kurulum ---
  function hazirKur(d, a) {
    const alan = el('div', 'i-alan');
    alan.dataset.i = 'hazir';
    const kurallar = el('ul', 'i-kurallar');
    kurallar.append(...[
      `Herkes ${a.baslangic} TL ile başlar. Sırası gelen telefonundan zarı atar, piyonu ekranda yürür.`,
      'Ödüller Kasadan çıkar, cezalar Kasaya girer. Bedava para yok, para hep aranızda döner!',
      'Parti görevini ya yaparsın ya 10 TL ödersin. Çekilişe katılmak 5 TL.',
      'Finalde Kasada kalan da dağıtılır. Elinde kalan her TL 1 puan olur.',
    ].map((m) => el('li', '', m)));
    const n = d.oyuncular.length;
    const basla = dugme(n < 2 ? 'En az 2 kişi gerekli' : 'Oyunu başlat', () => oyna('basla'), 'ana');
    basla.disabled = n < 2;
    alan.append(el('h1', '', 'Kasa'), kurallar, dugmeler(basla, sesDugmesi(), lobi('Lobiye dön')));
    $('oyunAlani').replaceChildren(alan);
  }

  function tahtaKur(a) {
    const tahta = el('div', 'k-tahta');
    a.kutular.forEach((k, i) => {
      const [x, y] = hucre(i);
      const ton = k.tip === 'para' ? (k.miktar > 0 ? 'odul' : 'ceza') : k.tip;
      const kutu = el('div', `k-kutu t-${ton}`);
      kutu.style.gridColumn = x + 1;
      kutu.style.gridRow = y + 1;
      kutu.append(el('span', 'k-simge', k.resim), el('b', '', k.ad), el('small', '', k.miktar ? paraYaz(k.miktar) : k.alt));
      tahta.append(kutu);
    });
    const orta = el('div', 'k-orta');
    const ust = el('div', 'k-ust');
    const kasa = el('div', 'k-kasa');
    kasa.append(el('span', '', '🔐'), el('b', '', ''));
    kasa.lastChild.id = 'kKasa';
    const tur = el('span', 'k-tur');
    tur.id = 'kTur';
    ust.append(kasa, tur, dugmeler(
      dugme('Geç', () => oyna('gec', { no: son.aktif.no })), sesDugmesi(),
      dugme('Finale geç', () => { if (confirm('Oyun şimdi finale geçsin mi?')) oyna('final'); }), lobi('Bitir', true),
    ));
    const sahne = el('div', 'k-sahne');
    sahne.id = 'kSahne';
    const liste = el('ol', 'k-liste');
    liste.id = 'kListe';
    orta.append(ust, sahne, liste);
    const piyonlar = el('div', 'k-piyonlar');
    piyonlar.id = 'kPiyonlar';
    tahta.append(orta, piyonlar);
    $('oyunAlani').replaceChildren(tahta);
  }

  // --- Piyonlar ---
  function piyonlariCiz(a) {
    const katman = $('kPiyonlar');
    const kalan = new Set(a.kisiler.map((k) => k.id));
    for (const p of [...katman.children]) if (!kalan.has(p.dataset.id)) p.remove();
    const kutudaki = new Map();
    for (const k of a.kisiler) {
      const i = yer.get(k.id) ?? k.konum;
      if (!kutudaki.has(i)) kutudaki.set(i, []);
      kutudaki.get(i).push(k);
    }
    for (const [i, liste] of kutudaki) {
      const [x, y] = hucre(i);
      const sutun = Math.min(5, liste.length);
      const ara = Math.min(2.1, 7.2 / sutun);
      liste.forEach((k, j) => {
        let p = [...katman.children].find((e) => e.dataset.id === k.id);
        if (!p) {
          p = el('div', 'k-piyon');
          p.dataset.id = k.id;
          p.append(piyon(k.renk, k.ad));
          katman.append(p);
        }
        const satir = Math.floor(j / 5);
        const satirdaki = Math.min(sutun, liste.length - satir * 5);
        const sol = x * EN + EN / 2 - 1.1 + ((j % 5) - (satirdaki - 1) / 2) * ara;
        const ust = y * BOY + BOY - 3.45 - satir * 1.4;
        p.style.left = `calc(${sol.toFixed(2)} * var(--u))`;
        p.style.top = `calc(${ust.toFixed(2)} * var(--u))`;
        p.style.zIndex = k.id === a.aktif ? 50 : 20 - satir;
        p.classList.toggle('aktif', k.id === a.aktif);
        p.classList.toggle('sonuk', !k.bagli);
      });
    }
    const burada = a.kisiler.find((k) => k.id === a.aktif);
    const konum = burada && (yer.get(burada.id) ?? burada.konum);
    document.querySelectorAll('.k-kutu').forEach((k, i) => k.classList.toggle('burada', i === konum));
  }

  function yurut(a) {
    yururken = true;
    a.yol.forEach((konum, i) => zamanla(() => {
      yer.set(a.aktif, konum);
      piyonlariCiz(son.aktif);
      ses.efekt('tik');
      if (i === a.yol.length - 1) yururken = false;
    }, (i + 0.3) * a.adimMs));
  }

  // --- Orta sahne ---
  function sureCubugu(a) {
    const c = el('div', 'i-sure');
    const i = el('i');
    i.style.setProperty('animation', `i-kisal ${a.sure}ms linear ${a.kalan - a.sure}ms both`, 'important');
    c.append(i);
    return c;
  }

  function sahneCiz(a) {
    const sahne = $('kSahne');
    const kisi = a.kisiler.find((k) => k.id === a.aktif);
    const parca = [];
    const baslik = () => {
      const b = el('div', 'k-kim');
      b.append(piyon(kisi.renk, kisi.ad), el('b', '', kisi.ad));
      return b;
    };
    const herkes = ['cekilis', 'final', 'refleks', 'finalSonuc'].includes(a.evre);
    if (kisi && !herkes) parca.push(baslik());
    if (a.evre === 'sira') parca.push(el('h2', 'k-buyuk', 'Zar sende!'), el('p', 'k-not', 'Telefonundan zarı at.'), sureCubugu(a));
    else if (a.evre === 'zar' || a.evre === 'yuru') {
      const z = el('div', 'k-zarlar buyuk');
      const toplam = el('strong', 'k-toplam', '');
      const goster = () => {
        z.replaceChildren(...a.zarlar.map(zarYuzu));
        const [x, y] = a.zarlar;
        toplam.textContent = x === y ? `${x + y}, çift!` : x + y;
      };
      if (a.evre === 'yuru') goster();
      else {
        const at = () => z.replaceChildren(...a.zarlar.map(() => zarYuzu(1 + Math.floor(Math.random() * 6))));
        z.classList.add('atiliyor');
        at();
        for (let i = 1; i < 11; i++) zamanla(() => { at(); if (i % 2) ses.efekt('tik'); }, i * 100);
        zamanla(() => { z.classList.remove('atiliyor'); goster(); ses.efekt('tas'); }, 1150);
      }
      parca.push(z, toplam);
    } else if (a.kart) {
      const kart = kasaKarti(a.kart);
      if (a.kart.liste) {
        const l = el('ol', 'k-tahminler');
        l.append(...a.kart.liste.slice(0, 6).map((x) => {
          const li = el('li', x.kazanc ? 'kazandi' : '');
          li.style.setProperty('--renk', x.renk);
          li.append(el('b', '', x.ad), el('span', '', x.tahmin), el('em', '', x.kazanc ? paraYaz(x.kazanc) : ''));
          return li;
        }));
        kart.append(l);
      }
      parca.push(kart);
      if (a.secenekler) {
        const s = el('div', 'k-secenekler');
        s.append(...a.secenekler.map((x) => el('span', '', x)));
        parca.push(s);
      }
      if (a.evre === 'refleks') parca.push(el('div', `k-isik${a.refleks.bas ? ' yesil' : ''}`, a.refleks.bas ? 'BAS!' : 'Bekle…'));
      if (a.evre === 'cekilis' || a.evre === 'final') {
        const o = el('p', 'k-odul');
        o.id = 'kOdul';
        parca.push(o);
      }
      if (['karar', 'cekilis', 'final'].includes(a.evre)) parca.push(sureCubugu(a));
    }
    if (a.notlar.length && a.evre !== 'sira') parca.push(el('p', 'k-not', a.notlar.join(' • ')));
    sahne.replaceChildren(...parca);
    sahne.dataset.evre = a.evre;
  }

  function sesVer(a) {
    const kisi = a.kisiler.find((k) => k.id === a.aktif);
    if (a.evre === 'sira') { ses.efekt('sec'); ses.oku(`Sıra sende, ${kisi.ad}!`); }
    else if (a.evre === 'refleks' && a.refleks.bas) ses.efekt('kazandi');
    else if (a.kart && !['zar', 'yuru'].includes(a.evre)) {
      ses.efekt(a.kart.tutar > 0 ? 'kazandi' : a.kart.ton === 'kotu' ? 'yanlis' : 'sec');
      ses.oku(`${a.kart.ad}. ${a.kart.metin}`);
    }
  }

  function listeCiz(a) {
    const liste = $('kListe');
    const sirali = [...a.kisiler].sort((x, y) => y.para - x.para);
    liste.classList.toggle('cift', sirali.length > 10);
    const herkes = ['cekilis', 'final', 'refleks'].includes(a.evre);
    liste.replaceChildren(...sirali.map((k) => {
      const li = el('li', `${k.id === a.aktif ? 'aktif' : ''}${k.bagli ? '' : ' sonuk'}`);
      li.style.setProperty('--renk', k.renk);
      const fark = el('em', k.fark > 0 ? 'arti' : 'eksi', k.fark && !yururken ? `${k.fark > 0 ? '+' : '−'}${Math.abs(k.fark)}` : '');
      const isaret = herkes ? (k.yandi ? '🔥' : k.cevapladi ? '✅' : '') : `${k.kalkan ? '🧿' : ''}${k.bekle ? '⛄' : ''}`;
      li.append(el('span', '', `${k.ad} ${isaret}`), fark, el('b', '', k.para));
      return li;
    }));
  }

  function bittiKur(a) {
    const alan = el('div', 'b-alan');
    alan.dataset.b = 'bitti';
    const birinciler = a.siralama.filter((s) => s.yer === 1).map((s) => s.ad);
    const liste = el('ol', `b-siralama k-son${a.siralama.length > 8 ? ' cift' : ''}`);
    liste.append(...a.siralama.map((s) => {
      const li = el('li');
      li.style.setProperty('--renk', s.renk);
      li.append(el('i', '', `${s.yer}.`), el('b', '', s.ad), el('em', '', `${s.para} TL`));
      return li;
    }));
    alan.append(el('h1', 'b-kazanan', `En zengin: ${birinciler.join(', ')}`), el('p', 'alt', 'Eldeki her TL 1 puan olarak eklendi.'), liste,
      dugmeler(dugme('Yeni oyun', () => oyna('yeniOyun'), 'ana'), lobi('Lobiye dön')));
    $('oyunAlani').replaceChildren(alan);
    ses.efekt('kazandi');
    ses.oku(`En zengin ${birinciler.join(' ve ')}! Tebrikler!`, { cosku: 2 });
  }

  return {
    sessizBaslar: true,
    ciz(d) {
      const a = d.aktif;
      son = d;
      const oyunda = a.evre !== 'hazir' && a.evre !== 'bitti';
      document.body.classList.toggle('kasada', oyunda);
      document.documentElement.classList.toggle('kasa-dik', oyunda);
      const kur = oyunda ? 'tahta' : `${a.evre}/${d.oyuncular.length > 1}`;
      if (kur !== kuruldu) {
        kuruldu = kur;
        saatleriDurdur();
        yer.clear();
        if (oyunda) tahtaKur(a);
        else if (a.evre === 'hazir') hazirKur(d, a);
        else bittiKur(a);
      }
      if (!oyunda) { anahtar = ''; return; }
      $('kKasa').textContent = `${a.kasa} TL`;
      $('kTur').textContent = a.evre.startsWith('final') ? 'Final' : `Tur ${a.raunt} / ${a.toplamRaunt}`;
      const yeni = `${a.evre}/${a.no}`;
      if (yeni !== anahtar) {
        anahtar = yeni;
        saatleriDurdur();
        yururken = false;
        if (a.evre === 'yuru' && a.kalan > a.sure / 2) yurut(a);
        else yer = new Map(a.kisiler.map((k) => [k.id, k.konum]));
        sahneCiz(a);
        sesVer(a);
      }
      piyonlariCiz(a);
      listeCiz(a);
      if ($('kOdul')) $('kOdul').textContent = `Ödül ${a.evre === 'final' ? a.kasa : a.cekilis.odul} TL, ${a.cekilis.katilan} kişi katıldı`;
    },
    sifirla() {
      anahtar = ''; kuruldu = ''; yer.clear(); saatleriDurdur(); yururken = false;
      document.body.classList.remove('kasada');
      document.documentElement.classList.remove('kasa-dik');
      $('oyunAlani').replaceChildren();
      ses.sus();
    },
  };
})();
