// Açık Arttırma'nın telefon görünümü. $, el, hat: ortak.js ve telefon.js
const arttirmaTelefon = (() => {
  const { sureCubugu, resim, gorsel, sozler, anahtar: anahtarla, fiyat } = arttirmaOrtak;
  let anahtar = '', miktar = 0;
  const oyna = (e, ek) => { navigator.vibrate?.(30); hat.gonder({ t: 'oyun', e, ...ek }); };

  function dugme(metin, is, sinif = 'ana') {
    const b = el('button', sinif, metin);
    b.onclick = is;
    return b;
  }

  function durumMetni(a, ben, rakip) {
    const ad = (id) => a.taraflar.find((t) => t.id === id)?.ad;
    const [x, y] = a.taraflar ?? [];
    switch (a.evre) {
      case 'bekleme': return 'Bekleme odasındasın. Birazdan kura çekilecek.';
      case 'fikstur':
        if (ben) return a.hazirim ? `Hazırsın. Rakibin ${rakip.ad}, maç birazdan başlıyor.` : `Sıra sende! Rakibin ${rakip.ad}.`;
        return `Sıradaki maç: ${x.ad} ile ${y.ad}.`;
      case 'tanitim': return `Kategori: ${a.kategori.ad}`;
      case 'teklif':
        if (!ben) return `Sıra ${ad(a.siradaki)} adlı yarışmacıda.`;
        if (a.siradaki !== ben.id) return ben.para ? `${rakip.ad} düşünüyor…` : `Paran bitti, ${rakip.ad} seçiyor.`;
        return a.teklif.eden ? `${rakip.ad} ${a.teklif.miktar} para verdi. Artırıyor musun?` : a.secenek.birakabilir ? 'Sıra sende. Alıyor musun, bırakıyor musun?' : 'Şarkıyı sen açıyorsun, en az 1 para ver.';
      case 'satildi': return `${ben?.id === a.satis.kim ? 'Senin oldu' : `${ad(a.satis.kim)} aldı`}: ${fiyat(a.satis.fiyat)}.`;
      case 'oylama': return ben ? 'İzleyenler oy veriyor…' : a.oyum ? 'Oyun alındı.' : a.kategori.soru;
      case 'sonuc': return !ben ? `Kazanan: ${ad(a.sonuc.kazanan)}` : a.sonuc.kazanan === ben.id ? 'Kazandın!' : 'Bu sefer olmadı.';
      case 'konser': return `${a.sampiyon.ad} konseri başladı, hep birlikte!`;
      default: return a.sampiyon ? `Şampiyon: ${a.sampiyon.ad}` : 'Turnuva bitti.';
    }
  }

  // Teklif sırasında yalnızca resimler görünür; düğmeler ekrana sığsın.
  function tarafCiz(t, baslik, kisa) {
    const k = el('section', 'ar-kisi');
    k.style.setProperty('--renk', t.renk);
    const bas = el('p');
    bas.append(el('b', '', baslik), el('span', '', `${t.para} para`));
    const liste = el('ul', kisa ? 'kisa' : '');
    liste.append(...t.urunler.map((u) => { const li = el('li'); li.append(gorsel(u, ''), el('span', '', ` ${u.ad}`)); return li; }));
    k.append(bas, liste);
    return k;
  }

  function teklifDugmeleri(a, rakip) {
    const { enAz, enCok, birakabilir } = a.secenek;
    const urun = a.urun.no;
    miktar = enAz;
    const ver = dugme('', () => oyna('teklif', { miktar, urun }));
    const birak = dugme(`Bırak, ${rakip.ad} ${a.teklif.miktar ? `${a.teklif.miktar} paraya` : 'bedava'} alsın`, () => oyna('birak', { urun }), 'ar-birak');
    if (enAz === enCok) {
      ver.textContent = enAz ? `Al: ${enAz} para` : 'Al: bedava';
      return birakabilir ? [ver, birak] : [ver];
    }
    const ayar = el('div', 'ar-ayar');
    const sayi = el('output');
    const yaz = () => {
      sayi.textContent = miktar;
      ver.textContent = `${miktar} para ver`;
      for (const b of ayar.querySelectorAll('button')) b.disabled = b.fark < 0 ? miktar <= enAz : miktar >= enCok;
    };
    const oynat = (fark, metin, aciklama) => {
      const b = dugme(metin, () => { miktar = Math.max(enAz, Math.min(enCok, miktar + fark)); yaz(); }, '');
      b.fark = fark;
      b.setAttribute('aria-label', aciklama);
      return b;
    };
    ayar.append(oynat(-1, '−', '1 azalt'), sayi, oynat(1, '+', '1 artır'), oynat(5, '+5', '5 artır'));
    yaz();
    return birakabilir ? [ayar, ver, birak] : [ayar, ver];
  }

  function oyDugmesi(a, t) {
    const b = dugme('', () => oyna('oy', { kime: t.id }), `ar-oy${a.oyum === t.id ? ' secili' : ''}`);
    b.style.setProperty('--renk', t.renk);
    b.disabled = Boolean(a.oyum);
    b.append(el('b', '', t.ad), el('span', '', t.urunler.map((u) => `${u.resim} ${u.ad}`).join(', ')));
    return b;
  }

  return {
    ciz(d) {
      const a = d.aktif;
      const oyuncu = d.oyuncular.find((o) => o.id === d.benId);
      const ben = a.taraflar?.find((t) => t.id === d.benId);
      const rakip = ben && a.taraflar.find((t) => t !== ben);
      const sirada = a.evre === 'teklif' && a.siradaki === d.benId;
      $('arBen').textContent = `${oyuncu.tac ? '👑 ' : ''}${oyuncu.ad}, ${oyuncu.puan} puan`;
      $('arDurum').textContent = d.ekranBagli ? durumMetni(a, ben, rakip) : 'Büyük ekranın bağlantısı koptu, bekleniyor…';
      $('arDurum').className = sirada || (a.evre === 'fikstur' && ben && !a.hazirim) || (a.evre === 'sonuc' && a.sonuc.kazanan === d.benId) ? 'vurgu' : '';

      const yeni = anahtarla(a);
      if (yeni === anahtar && $('arGovde').children.length) return;
      if (sirada && anahtar !== yeni) navigator.vibrate?.([60, 40, 60]);
      anahtar = yeni;
      const govde = [], alt = [];
      if (a.evre === 'tanitim') govde.push(resim(a.kategori.resim));
      if (a.urun) {
        govde.push(gorsel(a.urun, 'ar-resim'), el('h2', '', a.urun.ad), el('p', 'ar-kacinci', `${a.urun.kim ? `${a.urun.kim}, ` : ''}${a.urun.no + 1}. şarkı / ${a.urun.toplam}`));
        if (a.evre === 'konser') govde.push(sozler(a.urun));
        if (a.evre === 'teklif') govde.push(sureCubugu(a));
      }
      if (['teklif', 'satildi', 'sonuc'].includes(a.evre) || (a.evre === 'oylama' && ben)) {
        const kisiler = el('div', 'ar-kisiler');
        kisiler.append(...(ben ? [ben, rakip] : a.taraflar).map((t) => tarafCiz(t, t === ben ? 'Sen' : t.ad, Boolean(a.urun))));
        govde.push(kisiler);
      }
      if (a.evre === 'fikstur' && ben && !a.hazirim) alt.push(dugme('Hazırım', () => oyna('hazir')));
      if (sirada) alt.push(...teklifDugmeleri(a, rakip));
      if (a.evre === 'oylama' && !ben) govde.push(sureCubugu(a), ...a.taraflar.map((t) => oyDugmesi(a, t)));
      if (a.evre === 'bitti') govde.push(resim('🏆'));
      $('arGovde').replaceChildren(...govde);
      $('arDugmeler').replaceChildren(...alt);
    },
  };
})();
