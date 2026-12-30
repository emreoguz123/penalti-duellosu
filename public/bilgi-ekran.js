// Bilgi Yarışması'nın büyük ekran görünümü. $, el, hat, ses: diğer dosyalardan.
const bilgiEkran = (() => {
  const oyna = (e, ek) => hat.gonder({ t: 'oyun', e, ...ek });
  const HARF = ['A', 'B', 'C', 'D'];
  let anahtar = '', bitis = 0, sayac = null, kunye = {};
  fetch('/gorsel/kunye.json').then((r) => r.json()).then((k) => { kunye = k; }).catch(() => {});

  function dugme(metin, is, sinif = 'ikincil') {
    const b = el('button', sinif, metin);
    b.onclick = is;
    return b;
  }
  const lobiDugmesi = (metin, sor) => dugme(metin, () => {
    if (!sor || confirm('Yarışma bitsin mi? Kazanılan puanlar kalır.')) hat.gonder({ t: 'lobi' });
  });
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

  function hazirCiz(alan, a) {
    alan.append(
      el('h1', '', '2026’yı ne kadar takip ettin?'),
      el('p', 'alt', `Türkiye’den ve dünyadan ${a.toplam} soru. Şıklar telefonunda açılır; doğru cevap 5 puan, hızlı olana en çok 5 puan daha.`),
      dugmeler(dugme('Yarışmayı başlat', () => oyna('basla'), 'ana'), lobiDugmesi('Lobiye dön')),
    );
  }

  function soruKur(alan, a) {
    alan.innerHTML = `
      <div class="b-ust"><span id="bSira"></span><span id="bCevaplayan" role="status"></span><div class="t-dugmeler" id="bDugmeler"></div></div>
      <div class="b-govde"><figure class="b-gorsel" id="bGorsel"></figure><div><h1 id="bSoru"></h1><p id="bBilgi" role="status"></p></div></div>
      <div class="b-sure"><i id="bSure"></i></div>
      <ol class="b-siklar" id="bSiklar"></ol>`;
    $('bSira').textContent = `Soru ${a.sira + 1} / ${a.toplam}`;
    $('bSoru').textContent = a.soru.metin;
  }

  function gorselCiz(s) {
    const kutu = $('bGorsel');
    const ad = s.gorsel || (s.gorselGizli ? 'gizli' : '');
    kutu.hidden = !ad;
    kutu.parentElement.classList.toggle('gorselsiz', !ad);
    if (kutu.dataset.ad === ad) return;
    kutu.dataset.ad = ad;
    if (!s.gorsel) {
      kutu.replaceChildren(el('span', 'b-gizli', '🎁'), el('figcaption', '', 'Fotoğraf cevapla açılacak'));
      return;
    }
    const img = el('img');
    img.src = `/gorsel/${s.gorsel}`;
    img.alt = '';
    // Çerçeve fotoğrafın oranına uyar; çok dar veya çok geniş olanlar biraz kırpılır.
    img.onload = () => { kutu.style.aspectRatio = Math.min(1.6, Math.max(0.8, img.naturalWidth / img.naturalHeight)); };
    kutu.replaceChildren(img, el('figcaption', '', kunye[s.gorsel] || 'Wikimedia Commons'));
  }

  function siklariCiz(d, a) {
    const { siklar, dogru } = a.soru;
    const kisi = new Map(d.oyuncular.map((o) => [o.id, o]));
    $('bSiklar').replaceChildren(...HARF.map((h, i) => {
      const li = el('li', `sik-${i}${dogru === null ? '' : i === dogru ? ' dogru' : ' soluk'}`);
      li.append(el('b', '', h), el('span', '', siklar[i]));
      const secenler = el('div', 'b-secenler');
      for (const c of (a.cevaplar || []).filter((x) => x.secim === i)) {
        const o = kisi.get(c.id);
        if (!o) continue;
        const e = el('em', '', c.puan ? `${o.ad} +${c.puan}` : o.ad);
        e.style.setProperty('--renk', o.renk);
        secenler.append(e);
      }
      li.append(secenler);
      return li;
    }));
  }

  function sureyiBaslat(a) {
    bitis = performance.now() + a.kalan;
    clearInterval(sayac);
    let onceki = Infinity;
    const guncelle = () => {
      const kalan = Math.max(0, bitis - performance.now());
      if ($('bSure')) $('bSure').style.width = `${(kalan / a.sure) * 100}%`;
      const sn = Math.ceil(kalan / 1000);
      if (sn < onceki && sn <= 5 && sn > 0) ses.efekt('tik');
      onceki = sn;
      if (!kalan) clearInterval(sayac);
    };
    guncelle();
    sayac = setInterval(guncelle, 100);
  }

  function yorum(d, a) {
    const bilen = a.cevaplar.filter((c) => c.puan);
    const cevap = a.soru.siklar[a.soru.dogru];
    const bas = `Doğru cevap: ${cevap}.`;
    if (!bilen.length) return `${bas} Kimse bilemedi!`;
    if (bilen.length === 1 && a.cevaplar.length > 1) {
      return `${bas} Sadece ${d.oyuncular.find((o) => o.id === bilen[0].id)?.ad ?? 'bir kişi'} bildi!`;
    }
    if (bilen.length === a.cevaplar.length && bilen.length > 1) return `${bas} Cevaplayan herkes bildi!`;
    return bas;
  }

  function bittiCiz(alan, a) {
    const birinciler = a.siralama.filter((s) => s.yer === 1 && s.puan > 0).map((s) => s.ad);
    const kazandi = birinciler.length > 0;
    const liste = el('ol', 'b-siralama');
    liste.append(...a.siralama.slice(0, 8).map((s) => {
      const li = el('li');
      li.style.setProperty('--renk', s.renk);
      li.append(el('i', '', `${s.yer}.`), el('b', '', s.ad), el('span', '', `${s.dogru} doğru`), el('em', '', `${s.puan} puan`));
      return li;
    }));
    alan.append(
      el('h1', 'b-kazanan', kazandi ? `Birinci: ${birinciler.join(', ')}` : 'Yarışma bitti'),
      liste,
      dugmeler(dugme('Yeni yarışma', () => oyna('yeniTur'), 'ana'), lobiDugmesi('Lobiye dön')),
    );
    if (kazandi) {
      ses.efekt('kazandi');
      ses.oku(`Yarışmanın birincisi, ${birinciler.join(' ve ')}! Tebrikler!`, { cosku: 2 });
    }
  }

  return {
    sessizBaslar: true,
    ciz(d) {
      const a = d.aktif;
      let alan = document.querySelector('.b-alan');
      if (!alan) {
        alan = el('div', 'b-alan');
        $('oyunAlani').replaceChildren(alan);
        anahtar = '';
      }
      alan.dataset.b = a.evre;
      const soruda = a.evre !== 'hazir' && a.evre !== 'bitti';
      const yeni = soruda ? `soru${a.sira}` : a.evre === 'hazir' ? 'hazir' : 'bitti';
      const [eskiSoru, eskiEvre] = anahtar.split('/');
      if (yeni !== eskiSoru) {
        clearInterval(sayac);
        alan.replaceChildren();
        if (a.evre === 'hazir') hazirCiz(alan, a);
        else if (a.evre === 'bitti') bittiCiz(alan, a);
        else soruKur(alan, a);
      }
      const evreDegisti = yeni !== eskiSoru || a.evre !== eskiEvre;
      anahtar = `${yeni}/${a.evre}`;
      if (!soruda) return;

      const bagli = d.oyuncular.filter((o) => o.bagli).length;
      $('bCevaplayan').textContent = `${a.cevaplayan.length} / ${bagli} kişi cevapladı`;
      if (!evreDegisti) {
        if (a.evre === 'cevap') $('bBeklet').textContent = a.bekletildi ? 'Devam et' : 'Beklet';
        return;
      }
      gorselCiz(a.soru);
      siklariCiz(d, a);
      if (a.evre !== 'cevap') $('bDugmeler').replaceChildren(sesDugmesi(), lobiDugmesi('Bitir', true));
      if (a.evre === 'soru') {
        ses.efekt('sec');
        ses.oku(a.soru.metin);
        sureyiBaslat(a);
      } else {
        clearInterval(sayac);
        $('bSure').style.width = '0';
        $('bBilgi').textContent = a.soru.bilgi;
        const beklet = dugme(a.bekletildi ? 'Devam et' : 'Beklet', () => oyna('beklet'));
        beklet.id = 'bBeklet';
        $('bDugmeler').replaceChildren(dugme('Sonraki', () => oyna('sonraki'), 'ana'), beklet, sesDugmesi(), lobiDugmesi('Bitir', true));
        ses.efekt(a.cevaplar.some((c) => c.puan) ? 'kazandi' : 'yanlis');
        ses.oku(yorum(d, a), { cosku: 2 });
      }
    },
    sifirla() {
      clearInterval(sayac);
      anahtar = '';
      ses.sus();
    },
  };
})();
