// Tombala'nın büyük ekran görünümü. $, el, hat: ortak.js ve ekran.js
const tombalaEkran = (() => {
  const HIZ_ADI = ['Hızlı', 'Normal', 'Yavaş'];
  const oyna = (e, ek) => hat.gonder({ t: 'oyun', e, ...ek });
  let kuruluEl = null, sonSayi = null, kontrolAnahtari = '', eskiEvre = '', eskiHedef = 0;
  let hafiza = tombalaYorum.yeniHafiza(), eskiSahip = new Map();

  function kur() {
    const alan = $('oyunAlani');
    alan.innerHTML = `
      <div class="t-secim">
        <h1>Uğurlu kartını seç!</h1>
        <p class="alt" id="tSecimBilgi" role="status"></p>
        <ol class="t-kartlar" id="tKartlar"></ol>
        <div class="t-dugmeler"><button class="ana" id="tBasla">Çekilişi başlat</button><button class="ikincil" data-lobi>Lobiye dön</button></div>
      </div>
      <div class="t-oyun">
        <div class="t-sol">
          <p class="t-tas" id="tTas" role="status"></p>
          <ol class="t-son" id="tSon" aria-label="Önceki sayılar"></ol>
          <p class="t-yorum" id="tYorum" role="status"></p>
          <ul class="t-hedefler" id="tHedefler"></ul>
          <div class="t-dugmeler">
            <button class="ikincil" id="tDuraklat"></button>
            <button class="ikincil" id="tSes"></button>
            <span class="t-hiz" id="tHiz" role="group" aria-label="Çekiliş hızı"></span>
            <button class="ikincil" data-lobi>Bitir</button>
          </div>
        </div>
        <ol class="t-tablo" id="tTablo" aria-label="Çekilen sayılar"></ol>
      </div>
      <div class="t-kontrol" id="tKontrol" role="status"></div>
      <div class="t-bitti">
        <h1 id="tKazanan"></h1>
        <ul class="t-hedefler" id="tOzet"></ul>
        <div class="t-dugmeler"><button class="ana" id="tYeniEl">Yeni el</button><button class="ikincil" data-lobi>Lobiye dön</button></div>
      </div>`;
    for (let i = 1; i <= 90; i++) $('tTablo').append(el('li', '', i));
    $('tBasla').onclick = () => oyna('basla');
    $('tDuraklat').onclick = () => oyna('duraklat');
    $('tYeniEl').onclick = () => oyna('yeniEl');
    $('tSes').onclick = () => { ses.degistir(); sesDugmesi(); };
    for (const b of alan.querySelectorAll('[data-lobi]')) {
      b.onclick = () => {
        const suruyor = alan.dataset.evre === 'oyun' || alan.dataset.evre === 'kontrol';
        if (!suruyor || confirm('Bu el bitsin mi? Kazanılan puanlar kalır.')) hat.gonder({ t: 'lobi' });
      };
    }
    sesDugmesi();
  }

  function sesDugmesi() { $('tSes').textContent = ses.acik ? 'Sesi kapat' : 'Sesi aç'; }

  // Yorum hem ekrana yazılır hem okunur; boş metin ekrandakini siler.
  function yorumla(metin, secenek) {
    const p = $('tYorum');
    p.textContent = metin || '';
    if (!metin) return;
    p.classList.remove('yeni');
    void p.offsetWidth;
    p.classList.add('yeni');
    ses.oku(metin, secenek);
  }

  function hedefleriCiz(ul, a) {
    ul.replaceChildren(...a.hedefler.map((h, i) => {
      const li = el('li', i === a.hedef && a.evre !== 'bitti' ? 'simdi' : '');
      const kazanan = el('span', 'kim');
      for (const k of a.kazananlar.filter((x) => x.hedef === i)) {
        const ad = el('b', '', k.ad);
        ad.style.setProperty('--renk', k.renk);
        kazanan.append(ad);
      }
      li.append(el('strong', '', h.ad), kazanan, el('em', '', `${h.puan} puan`));
      return li;
    }));
  }

  function secimiCiz(d, a) {
    const kisi = new Map(d.oyuncular.map((o) => [o.id, o]));
    const secen = a.kartlar.filter((k) => k.sahip).length;
    const secmeyen = d.oyuncular.filter((o) => o.bagli && !a.kartlar.some((k) => k.sahip === o.id));
    $('tSecimBilgi').textContent = `${secen} kişi kartını seçti. ` + (secmeyen.length
      ? `Beklenen: ${secmeyen.map((o) => o.ad).join(', ')}. Seçmeyene rastgele kart verilir.` : 'Herkes hazır.');
    // Sayfa ilk açıldığında zaten seçilmiş kartlar için ses çıkmaz.
    const yeniSecilen = a.kartlar.filter((k) => k.sahip && eskiSahip.size && eskiSahip.get(k.no) !== k.sahip);
    if (yeniSecilen.length) ses.efekt('sec');
    eskiSahip = new Map(a.kartlar.map((k) => [k.no, k.sahip]));
    $('tKartlar').replaceChildren(...a.kartlar.map((k) => {
      const o = kisi.get(k.sahip);
      const li = el('li', o ? 'dolu' : '');
      if (yeniSecilen.includes(k)) li.classList.add('yeni');
      kartRengi(li, k.no);
      if (o) li.style.setProperty('--renk', o.renk);
      li.append(kartAdi(k.no), el('span', 'kim', o ? o.ad : ''));
      return li;
    }));
    $('tBasla').disabled = !secen && !secmeyen.length;
  }

  function cekilisiCiz(a) {
    const son = a.cekilen[a.cekilen.length - 1] ?? null;
    const tas = $('tTas');
    if (son !== sonSayi) {
      tas.textContent = son ?? '';
      if (son) {
        tas.classList.remove('yeni');
        void tas.offsetWidth;
        tas.classList.add('yeni');
        // Sayfa yenilendiğinde eski sayı tekrar okunmaz.
        if (sonSayi !== null || a.cekilen.length === 1) {
          ses.efekt('tas');
          ses.oku(`${a.cekilen.length === 1 ? 'İlk sayı, ' : ''}${son}!`);
          yorumla(tombalaYorum.sayiYorumu(a, hafiza), { cosku: 2, ekle: true });
        }
      }
      sonSayi = son;
    }
    if (!son) tas.textContent = '…';
    $('tSon').replaceChildren(...a.cekilen.slice(-6, -1).reverse().map((n) => el('li', '', n)));
    const cikan = new Set(a.cekilen);
    [...$('tTablo').children].forEach((li, i) => {
      li.classList.toggle('cikti', cikan.has(i + 1));
      li.classList.toggle('son', i + 1 === son);
    });
    hedefleriCiz($('tHedefler'), a);
    $('tDuraklat').textContent = a.durdu ? 'Devam et' : 'Duraklat';
    $('tHiz').replaceChildren(...a.hizlar.map((ms, i) => {
      const b = el('button', '', HIZ_ADI[i]);
      b.setAttribute('aria-pressed', ms === a.hiz);
      b.onclick = () => oyna('hiz', { ms });
      return b;
    }));
  }

  function kontroluCiz(a) {
    const k = a.kontrol;
    const kutu = $('tKontrol');
    const { ad: hedefAdi, satir } = a.hedefler[Math.min(a.hedef, 2)];
    if (!k) { kontrolAnahtari = ''; return; }
    const anahtar = `${a.el}/${a.hedef}/${k.id}/${a.cekilen.length}`;
    if (anahtar !== kontrolAnahtari) {
      kontrolAnahtari = anahtar;
      kutu.style.setProperty('--renk', k.renk);
      const kart = kartKur(k.satirlar, k.no);
      for (const n of k.isaretler) kart.hucre.get(n).classList.add('isaretli');
      const baslik = el('h1');
      baslik.append(el('b', '', k.ad), ` ${hedefAdi} dedi!`);
      kutu.replaceChildren(baslik, kart.kutu, el('p', 't-sonuc'));
      kutu.kart = kart;
      ses.efekt('bagirdi');
      ses.oku(`${k.ad}, ${satir === 3 ? 'tombala' : 'çinko'} dedi! Bakalım doğru mu?`, { cosku: 2 });
      kutu.adim = 0;
    }
    k.sira.forEach((s, i) => {
      kutu.kart.hucre.get(s.sayi).classList.add(s.dogru ? 'dogru' : 'yanlis');
      if (i >= kutu.adim) ses.efekt(s.dogru ? 'dogru' : 'yanlis', i);
    });
    kutu.adim = k.sira.length;
    const sonuc = kutu.querySelector('.t-sonuc');
    const metin = !k.sonuc ? `${KART_KIMLIGI[k.no - 1][1]} kartı kontrol ediliyor…`
      : k.sonuc.dogru ? `Doğru! ${k.ad} ${k.sonuc.puan} puan kazandı.`
        : `Olmadı! ${k.sonuc.yanlis} henüz çekilmedi. ${k.sonuc.ceza ? `${k.ad} ${k.sonuc.ceza} sayı boş geçecek.` : 'Bu seferlik ceza yok.'}`;
    if (sonuc.textContent !== metin) {
      sonuc.textContent = metin;
      sonuc.className = `t-sonuc${k.sonuc ? (k.sonuc.dogru ? ' dogru' : ' yanlis') : ''}`;
      if (k.sonuc) {
        if (k.sonuc.dogru) ses.efekt('kazandi');
        ses.oku(metin, { cosku: 2 });
      }
    }
    kutu.querySelector('.t-bekleyen')?.remove();
    if (a.bekleyen.length) kutu.append(el('p', 't-bekleyen', `Sırada: ${a.bekleyen.join(', ')}`));
  }

  return {
    ciz(d) {
      const a = d.aktif;
      if (!$('tTablo')) kur();
      if (a.el !== kuruluEl) {
        kuruluEl = a.el; sonSayi = null; eskiEvre = ''; eskiHedef = a.hedef;
        hafiza = tombalaYorum.yeniHafiza(); eskiSahip = new Map();
        $('tYorum').textContent = '';
      }
      $('oyunAlani').dataset.evre = a.evre;
      if (a.evre === 'kart') secimiCiz(d, a);
      else cekilisiCiz(a);
      kontroluCiz(a);
      if (a.evre === 'oyun' && eskiEvre === 'kart') yorumla(tombalaYorum.BASLANGIC, { cosku: 2 });
      else if (a.evre === 'oyun' && eskiEvre === 'kontrol') {
        yorumla(a.hedef !== eskiHedef ? tombalaYorum.hedefYorumu(a.hedef) : 'Oyun devam ediyor.', { cosku: 2 });
      }
      eskiEvre = a.evre;
      eskiHedef = a.hedef;
      if (a.evre === 'bitti') {
        const adlar = a.kazananlar.filter((k) => k.hedef === 2).map((k) => k.ad);
        $('tKazanan').textContent = `Tombala: ${adlar.join(', ')}`;
        hedefleriCiz($('tOzet'), a);
      }
    },
    sifirla() { kuruluEl = null; sonSayi = null; kontrolAnahtari = ''; ses.sus(); },
  };
})();
