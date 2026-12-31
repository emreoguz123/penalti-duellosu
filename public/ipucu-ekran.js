// 10 İpucu'nun büyük ekran görünümü. $, el, hat, ses: diğer dosyalardan.
const ipucuEkran = (() => {
  const oyna = (e) => hat.gonder({ t: 'oyun', e });
  let anahtar = '', bilenSayisi = 0;

  function dugme(metin, is, sinif = 'ikincil') {
    const b = el('button', sinif, metin);
    b.onclick = is;
    return b;
  }
  const lobiDugmesi = (metin, sor) => dugme(metin, () => {
    if (!sor || confirm('Oyun bitsin mi? Kazanılan puanlar kalır.')) hat.gonder({ t: 'lobi' });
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
    const kurallar = el('ul', 'i-kurallar');
    kurallar.append(...[
      `${a.toplam} gizli kelime var. Türü ve kaç harfli olduğu baştan görünür.`,
      `10 ipucu tek tek açılır. İlkinde bilen ${10 * a.ipucuPuan}, sonuncuda bilen ${a.ipucuPuan} puan alır. 6. ipucunda baş harfler de açılır.`,
      'Tahminini telefonuna yaz. Her ipucunda tek hakkın var, yanlışsa sonrakini bekle.',
      'Bildiysen sakın söyleme!',
    ].map((m) => el('li', '', m)));
    alan.append(el('h1', '', '10 ipucu, tek cevap'), kurallar, dugmeler(dugme('Oyunu başlat', () => oyna('basla'), 'ana'), lobiDugmesi('Lobiye dön')));
  }

  function kelimeCiz(alan, a) {
    const acik = a.evre === 'cevap';
    const ust = el('div', 'i-ust');
    ust.append(el('span', '', `Kelime ${a.sira + 1} / ${a.toplam}`), el('strong', 'i-tur', a.kategori), el('span', '', acik ? '' : `Şimdi bilen ${a.puan} puan alır`), dugmeler(...(acik ? [dugme('Sonraki', () => oyna('sonraki'), 'ana')] : []), sesDugmesi(), lobiDugmesi('Bitir', true)));
    const liste = el('ol', 'i-liste');
    for (let i = 0; i < 10; i++) {
      const li = el('li', !a.ipuclari[i] ? 'kapali' : !acik && i === a.ipuclari.length - 1 ? 'yeni' : '');
      li.append(el('b', '', (10 - i) * a.ipucuPuan), el('span', '', a.ipuclari[i] ?? ''));
      liste.append(li);
    }
    const sure = el('div', 'i-sure');
    if (!acik) {
      const i = el('i');
      i.style.setProperty('animation', `i-kisal ${a.sure}ms linear ${a.kalan - a.sure}ms both`, 'important');
      sure.append(i);
    }
    alan.append(ust, acik ? el('h1', 'i-cevap', a.cevap) : harfKutulari(a.kalip), sure, liste, el('div', 'i-bilenler'));
  }

  function bilenleriCiz(d, a) {
    const kutu = document.querySelector('.i-bilenler');
    const kisiler = a.bilenler.map((b) => ({ ...b, ...d.oyuncular.find((o) => o.id === b.id), kazandi: b.puan })).filter((b) => b.ad);
    kutu.replaceChildren(...(kisiler.length ? kisiler.map((b) => {
      const e = el('em', '', `${b.ad} +${b.kazandi}`);
      e.style.setProperty('--renk', b.renk);
      return e;
    }) : [el('p', '', a.evre === 'cevap' ? 'Kimse bilemedi!' : 'Henüz bilen yok')]));
  }

  function bittiCiz(alan, a) {
    const birinciler = a.siralama.filter((s) => s.yer === 1).map((s) => s.ad);
    const liste = el('ol', 'b-siralama');
    liste.append(...a.siralama.slice(0, 8).map((s) => {
      const li = el('li');
      li.style.setProperty('--renk', s.renk);
      li.append(el('i', '', `${s.yer}.`), el('b', '', s.ad), el('span', '', `${s.dogru} kelime`), el('em', '', `${s.puan} puan`));
      return li;
    }));
    alan.append(
      el('h1', 'b-kazanan', birinciler.length ? `Birinci: ${birinciler.join(', ')}` : 'Bu sefer kimse bilemedi'),
      liste, dugmeler(dugme('Yeni oyun', () => oyna('yeniTur'), 'ana'), lobiDugmesi('Lobiye dön')),
    );
    if (birinciler.length) {
      ses.efekt('kazandi');
      ses.oku(`Birinci, ${birinciler.join(' ve ')}! Tebrikler!`, { cosku: 2 });
    }
  }

  return {
    sessizBaslar: true,
    ciz(d) {
      const a = d.aktif;
      const oyunda = a.evre === 'ipucu' || a.evre === 'cevap';
      const yeni = `${a.evre}/${a.sira}/${a.ipuclari.length}`;
      if (yeni !== anahtar) {
        anahtar = yeni;
        const alan = el('div', 'i-alan');
        alan.dataset.i = oyunda ? 'kelime' : a.evre;
        if (a.evre === 'hazir') hazirCiz(alan, a);
        else if (a.evre === 'bitti') bittiCiz(alan, a);
        else kelimeCiz(alan, a);
        $('oyunAlani').replaceChildren(alan);
        if (a.evre === 'ipucu') { ses.efekt('sec'); ses.oku(`${a.ipuclari.length === 1 ? `${a.kategori}. ` : ''}${a.ipuclari[a.ipuclari.length - 1]}`); }
        if (a.evre === 'cevap') { ses.efekt(a.bilenler.length ? 'kazandi' : 'yanlis'); ses.oku(`Cevap: ${a.cevap}!`, { cosku: 2 }); }
      } else if (oyunda && a.bilenler.length > bilenSayisi) ses.efekt('tas');
      bilenSayisi = a.bilenler.length;
      if (oyunda) bilenleriCiz(d, a);
    },
    sifirla() { anahtar = ''; bilenSayisi = 0; $('oyunAlani').replaceChildren(); ses.sus(); },
  };
})();
