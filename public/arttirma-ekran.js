// Açık Arttırma'nın büyük ekran görünümü. $, el, hat, ses, kod: diğer dosyalardan.
const arttirmaEkran = (() => {
  const { sureCubugu, resim, gorsel, sozler, anahtar: anahtarla, turAdi, fiyat } = arttirmaOrtak;
  const oyna = (e, ek) => hat.gonder({ t: 'oyun', e, ...ek });
  let anahtar = '', sonOlay = '', muzikAcik = true, calinan = '';
  const MUZIK_SN = 29; // Tanıtım kayıtları 30 saniye.
  const calar = new Audio();
  // Son saniyede kısılarak biter.
  calar.ontimeupdate = () => {
    const kalan = MUZIK_SN - calar.currentTime;
    calar.volume = Math.max(0, Math.min(1, kalan));
    if (kalan <= 0) calar.pause();
  };
  function cal() {
    if (!muzikAcik || !calar.src) return;
    calar.currentTime = 0;
    calar.volume = 1;
    calar.play().catch(() => {}); // Sayfaya hiç tıklanmadıysa tarayıcı izin vermez.
  }
  // Her şarkı bir kez kendiliğinden çalar; satılsa da sonuna kadar sürer.
  function muzik(a) {
    if (!a.urun) { calar.pause(); calinan = ''; return; }
    const urun = `${a.urun.no}/${a.urun.ad}`;
    if (calinan === urun) return;
    calar.pause();
    if (!a.ses) return;
    calinan = urun;
    calar.src = a.ses;
    cal();
  }
  function muzikDugmeleri() {
    const ad = () => (muzikAcik ? 'Müziği kapat' : 'Müziği aç');
    const b = dugme(ad(), () => { muzikAcik = !muzikAcik; if (!muzikAcik) calar.pause(); b.textContent = ad(); });
    return [dugme('Tekrar çal', cal), b];
  }

  function dugme(metin, is, sinif = 'ikincil') {
    const b = el('button', sinif, metin);
    b.onclick = is;
    return b;
  }
  function dugmeler(...liste) {
    const d = el('div', 't-dugmeler');
    d.append(...liste);
    return d;
  }
  const lobi = (metin, sor) => dugme(metin, () => {
    if (!sor || confirm('Turnuva bitsin mi? Kazanılan puanlar kalır.')) hat.gonder({ t: 'lobi' });
  });
  function sesDugmesi() {
    const ad = () => (ses.acik ? 'Sesi kapat' : 'Sesi aç');
    const b = dugme(ad(), () => { ses.degistir(); b.textContent = ad(); });
    return b;
  }

  function beklemeCiz(alan, d) {
    const { para, urun, enCok } = d.aktif.kural;
    const n = d.oyuncular.length;
    const qr = el('img');
    qr.src = `/qr.svg?kod=${d.kod}&a=${encodeURIComponent(d.adres)}`;
    qr.alt = 'Odaya katılmak için QR kod';
    const davet = el('div', 'ar-davet');
    davet.append(qr, el('b', '', d.kod));
    const kurallar = el('ul', 'ar-kurallar');
    kurallar.append(...[
      `Kura herkesi ikişer ikişer eşleştirir, kazanan üst tura çıkar.`,
      `Her yarışmacının ${para} parası var. Sırayla ${urun} şarkı gelir, bir kişi en çok ${enCok} şarkı alır.`,
      `Şarkıyı açan en az 1 para verir. Rakibi teklifi yükseltir ya da bırakır.`,
      `Sonraki şarkının ne olduğunu kimse bilmez. Paran biterse teklif veremezsin.`,
      `Maç sonunda izleyenler en iyi listeyi oylar.`,
    ].map((m) => el('li', '', m)));
    const kura = dugme(n < 2 ? 'En az 2 kişi gerekli' : `${n} kişiyle kura çek`, () => oyna('kura'), 'ana');
    kura.disabled = n < 2;
    const sag = el('div');
    sag.append(el('h1', '', 'Yarışmacılar bekleniyor'), kurallar, dugmeler(kura, sesDugmesi(), lobi('Lobiye dön')));
    alan.append(davet, sag);
  }

  function fiksturTablosu(a) {
    const tablo = el('div', 'ar-fikstur');
    tablo.append(...a.turlar.map((tur) => {
      const s = el('section');
      const liste = el('ol');
      // Maçsız geçenler zaten bir sonraki turda görünür.
      liste.append(...tur.filter((m) => !(m.bitti && !m.b && tur === a.turlar[0])).map((m) => {
        const li = el('li', m.oynanan ? 'oynanan' : '');
        const kisi = (yer) => {
          const o = m[yer];
          const e = el('span', o ? (m.bitti && m.kazanan !== yer ? 'elendi' : m.bitti ? 'gecti' : '') : 'yok', o ? o.ad : m.bitti ? 'çıktı' : '…');
          if (o) e.style.setProperty('--renk', o.renk);
          return e;
        };
        li.append(kisi('a'), kisi('b'));
        return li;
      }));
      s.append(el('h2', '', turAdi(tur.length)), liste);
      return s;
    }));
    return tablo;
  }

  function kategoriSecimi(a) {
    const kutu = el('div', 'ar-kategoriler');
    kutu.append(...a.kategoriler.map((k) => {
      const b = dugme('', () => oyna('kategori', { id: k.id }), k.secili ? 'secili' : '');
      b.setAttribute('aria-pressed', k.secili);
      b.append(el('span', '', k.resim), ` ${k.ad}`);
      if (k.oynandi) b.append(' ', el('small', '', 'oynandı'));
      return b;
    }));
    return kutu;
  }

  function fiksturCiz(alan, a) {
    const secildi = a.kategoriler.some((k) => k.secili);
    const baslat = dugme(secildi ? 'Maçı başlat' : 'Önce kategori seç', () => oyna('macBaslat'), 'ana');
    baslat.disabled = !secildi;
    const yan = el('div', 'ar-siradaki');
    yan.append(el('p', 'alt', 'Sıradaki maç'), ...a.taraflar.flatMap((t, i) => {
      const ad = el('h1', 'ar-ad', t.ad);
      ad.style.setProperty('--renk', t.renk);
      const hazir = el('p', a.hazirlar.includes(t.id) ? 'ar-hazir' : '', a.hazirlar.includes(t.id) ? 'Hazır' : 'Telefonundan “Hazırım”a bassın');
      return i ? [el('p', 'ar-karsi', 'karşısında'), ad, hazir] : [ad, hazir];
    }), el('p', 'alt', 'Kategoriyi seçin'), kategoriSecimi(a), dugmeler(baslat, sesDugmesi(), lobi('Bitir', true)));
    alan.append(fiksturTablosu(a), yan);
  }

  function bittiCiz(alan, a) {
    const yan = el('div', 'ar-siradaki');
    yan.append(
      resim('🏆', 'ar-kupa'), el('p', 'alt', 'Açık arttırma şampiyonu'), el('h1', 'b-kazanan', a.sampiyon?.ad ?? 'Kazanan yok'),
      el('p', 'alt', 'Lambasındaki taç yeni şampiyona kadar onun.'),
      ...(a.konserVar && a.sampiyon ? [dugmeler(dugme('Kazananın konserini başlat', () => oyna('konser')))] : []),
      dugmeler(dugme('Yeni turnuva', () => oyna('yeniTurnuva'), 'ana'), lobi('Lobiye dön')),
    );
    alan.append(fiksturTablosu(a), yan);
  }

  function konserCiz(alan, a) {
    const kutu = el('section', 'ar-orta');
    const son = a.urun.no + 1 === a.urun.toplam;
    kutu.append(
      el('p', 'alt', `${a.sampiyon.ad} konseri, ${a.urun.no + 1}. şarkı / ${a.urun.toplam}`),
      gorsel(a.urun, 'ar-resim'), el('h1', '', a.urun.ad), el('p', 'ar-kim', a.urun.kim), sozler(a.urun),
      dugmeler(...(son ? [] : [dugme('Sonraki şarkı', () => oyna('gec', { urun: a.urun.no }))]), ...muzikDugmeleri(), dugme('Konseri bitir', () => oyna('konserBitir'))),
    );
    alan.append(kutu);
  }

  function adVeKim(u) {
    const s = el('span', '', u.ad);
    if (u.kim) s.append(' ', el('small', '', u.kim));
    return s;
  }

  function tarafCiz(a, t) {
    const s = a.sonuc?.ozet.find((x) => x.id === t.id);
    const kutu = el('section', `ar-taraf${a.siradaki === t.id ? ' sirada' : ''}${a.sonuc ? (a.sonuc.kazanan === t.id ? ' kazandi' : ' kaybetti') : ''}`);
    kutu.style.setProperty('--renk', t.renk);
    const para = el('p', 'ar-para');
    para.append(el('b', '', t.para), ' para');
    const liste = el('ol');
    for (let i = 0; i < a.kural.enCok; i++) {
      const u = t.urunler[i];
      const li = el('li', u ? '' : 'bos');
      if (u) li.append(gorsel(u, ''), adVeKim(u), el('em', '', fiyat(u.fiyat)));
      if (u && a.satis?.kim === t.id && i === t.urunler.length - 1) li.classList.add('yeni');
      liste.append(li);
    }
    kutu.append(el('h2', '', t.ad), para, liste);
    if (s) kutu.append(el('p', 'ar-toplam', `${s.oy} oy`));
    return kutu;
  }

  const adi = (a, id) => a.taraflar.find((t) => t.id === id)?.ad;
  const NEDEN = {
    oy: 'İzleyenlerin oyuyla', para: 'Oylar ayırmadı, elinde daha çok para kaldığı için',
    kura: 'Her şey eşitti, kurayla', hukmen: 'Rakibi oyundan çıktı',
  };

  function ortaCiz(a) {
    const orta = el('section', 'ar-orta');
    if (a.evre === 'tanitim') {
      orta.append(el('p', 'alt', 'Kategori'), resim(a.kategori.resim), el('h1', '', a.kategori.ad), el('p', 'ar-not', `${a.kural.urun} şarkı geliyor, en iyi ${a.kural.enCok} tanesini kap!`));
    } else if (a.evre === 'teklif' || a.evre === 'satildi') {
      orta.append(el('p', 'alt', `${a.kategori.ad}, ${a.urun.no + 1}. şarkı / ${a.kural.urun}`), gorsel(a.urun, 'ar-resim'), el('h1', '', a.urun.ad), el('p', 'ar-kim', a.urun.kim));
      if (a.evre === 'satildi') {
        orta.append(el('p', 'ar-satildi', `${adi(a, a.satis.kim)} aldı: ${fiyat(a.satis.fiyat)}`));
      } else {
        const tek = a.taraflar.some((t) => !t.para);
        orta.append(
          el('p', 'ar-teklif', a.teklif.eden ? `${adi(a, a.teklif.eden)}: ${a.teklif.miktar} para` : tek ? 'Alacak mı, bırakacak mı?' : 'İlk teklif bekleniyor'),
          sureCubugu(a), el('p', 'ar-not', `Sıra ${adi(a, a.siradaki)} adlı yarışmacıda`),
        );
      }
    } else if (a.evre === 'oylama') {
      orta.append(resim(a.kategori.resim), el('h1', '', a.kategori.soru), el('p', 'ar-teklif', `${a.oySayisi.veren} / ${a.oySayisi.toplam} oy`), sureCubugu(a), el('p', 'ar-not', 'İzleyenler telefonundan oy versin'));
    } else {
      orta.append(resim('🎉'), el('h1', 'b-kazanan', adi(a, a.sonuc.kazanan)), el('p', 'ar-not', `${NEDEN[a.sonuc.olcut]} kazandı.`), dugmeler(dugme('Devam', () => oyna('devam'), 'ana')));
    }
    return orta;
  }

  function macCiz(alan, a) {
    const ust = el('div', 'ar-ust');
    if (a.evre === 'satildi') ust.append(dugme('Sonraki şarkı', () => oyna('gec', { urun: a.urun.no })));
    if (a.urun?.kim) ust.append(...muzikDugmeleri());
    ust.append(sesDugmesi(), lobi('Bitir', true));
    alan.append(tarafCiz(a, a.taraflar[0]), ortaCiz(a), tarafCiz(a, a.taraflar[1]), ust);
  }

  // Aynı olay için ses bir kez çıkar.
  function seslendir(a) {
    const olay = `${a.evre}/${a.urun?.no}/${a.teklif?.miktar}/${a.sonuc?.kazanan}`;
    if (olay === sonOlay) return;
    sonOlay = olay;
    if (a.evre === 'tanitim') ses.oku(`Kategori: ${a.kategori.ad}!`, { cosku: 2 });
    else if (a.evre === 'teklif' && !a.teklif.eden) { ses.efekt('sec'); ses.oku(`${a.urun.ad}!`); }
    else if (a.evre === 'teklif') { ses.efekt('tik'); ses.oku(`${a.teklif.miktar}!`); }
    else if (a.evre === 'satildi') { ses.efekt('tas'); ses.oku(`Satıldı! ${adi(a, a.satis.kim)}.`, { cosku: 2 }); }
    else if (a.evre === 'oylama') ses.oku(a.kategori.soru);
    else if (a.evre === 'sonuc') { ses.efekt('kazandi'); ses.oku(`Kazanan, ${adi(a, a.sonuc.kazanan)}!`, { cosku: 2 }); }
    else if (a.evre === 'bitti' && a.sampiyon) { ses.efekt('kazandi'); ses.oku(`Şampiyon, ${a.sampiyon.ad}! Tebrikler!`, { cosku: 2 }); }
  }

  return {
    sessizBaslar: true,
    ciz(d) {
      const a = d.aktif;
      muzik(a);
      const yeni = anahtarla(a, a.evre === 'bekleme' ? `${d.oyuncular.length}/${d.adres}` : 0);
      if (yeni === anahtar) return;
      anahtar = yeni;
      const alan = el('div', 'ar-alan');
      alan.dataset.a = ['bekleme', 'fikstur', 'bitti', 'konser'].includes(a.evre) ? a.evre : 'mac';
      if (a.evre === 'bekleme') beklemeCiz(alan, d);
      else if (a.evre === 'fikstur') fiksturCiz(alan, a);
      else if (a.evre === 'bitti') bittiCiz(alan, a);
      else if (a.evre === 'konser') konserCiz(alan, a);
      else macCiz(alan, a);
      $('oyunAlani').replaceChildren(alan);
      seslendir(a);
    },
    sifirla() { anahtar = ''; sonOlay = ''; calinan = ''; calar.pause(); ses.sus(); },
  };
})();
