// 10 İpucu'nun telefon görünümü. $, el, hat: ortak.js ve telefon.js
const ipucuTelefon = (() => {
  let sira = null;

  function durumMetni(a) {
    if (a.evre === 'hazir') return 'Oyun birazdan başlıyor. Hazır ol!';
    if (a.evre === 'ipucu') {
      if (a.kazanilan) return `Bildin! +${a.kazanilan} puan. Sakın söyleme!`;
      if (a.bekle) return `“${a.tahminim}” değil. ${a.sonIpucu ? 'Hakkın bitti.' : 'Sonraki ipucunu bekle.'}`;
      return `Şimdi bilirsen ${a.puan} puan.`;
    }
    if (a.evre === 'cevap') return a.kazanilan ? `Bildin! +${a.kazanilan} puan` : 'Bu sefer olmadı.';
    return a.sonuc ? `Oyun bitti. ${a.sonuc.yer}. oldun: ${a.sonuc.dogru} kelime, ${a.sonuc.puan} puan.` : 'Oyun bitti.';
  }

  // Alan hiç yeniden kurulmaz: yeni ipucu gelince yazılan yazı ve klavye kaybolmaz.
  function gonder(e) {
    e.preventDefault();
    const metin = $('ipTahmin').value.trim();
    if (!metin || $('ipGonder').disabled) return;
    navigator.vibrate?.(30);
    hat.gonder({ t: 'oyun', e: 'tahmin', metin });
    $('ipTahmin').value = '';
  }

  return {
    ciz(d) {
      const a = d.aktif;
      const ben = d.oyuncular.find((o) => o.id === d.benId);
      $('ipForm').onsubmit = gonder; // $ telefon.js'ten gelir, dosya yüklenirken henüz yoktur.
      if (sira !== a.sira) { sira = a.sira; $('ipTahmin').value = ''; }
      $('ipBen').textContent = `${ben.ad}, ${ben.puan} puan`;
      $('ipDurum').textContent = d.ekranBagli ? durumMetni(a) : 'Büyük ekranın bağlantısı koptu, bekleniyor…';
      $('ipDurum').className = a.kazanilan ? 'dogru' : a.bekle ? 'yanlis' : '';
      $('ipForm').hidden = a.evre !== 'ipucu' || Boolean(a.kazanilan);
      $('ipGonder').disabled = Boolean(a.bekle);
      $('ipTur').textContent = a.kategori ?? '';
      $('ipKalip').replaceChildren(...(a.kalip ? [harfKutulari(a.kalip)] : []));
      $('ipCevap').textContent = a.cevap ?? '';
      // En yeni ipucu üstte: klavye açıkken de görünür.
      $('ipListe').replaceChildren(...a.ipuclari.map((m, i) => {
        const li = el('li');
        li.append(el('b', '', (10 - i) * a.ipucuPuan), el('span', '', m));
        return li;
      }).reverse());
    },
  };
})();
