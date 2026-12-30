// Bilgi Yarışması'nın telefon görünümü. $, el, hat: ortak.js ve telefon.js
const bilgiTelefon = (() => {
  const HARF = ['A', 'B', 'C', 'D'];
  let anahtar = '';

  function durumMetni(a) {
    if (a.evre === 'hazir') return 'Yarışma birazdan başlıyor. Hazır ol!';
    if (a.evre === 'soru') return a.secim === null ? 'Cevabını seç. Hızlı olan daha çok puan alır!' : 'Cevabın alındı, diğerleri bekleniyor.';
    if (a.evre === 'cevap') {
      if (a.secim === null) return 'Bu soruyu cevaplamadın.';
      return a.kazanilan ? `Doğru! +${a.kazanilan} puan` : 'Bu sefer olmadı.';
    }
    if (!a.sonuc) return 'Yarışma bitti.';
    return `Yarışma bitti. ${a.sonuc.yer}. oldun: ${a.sonuc.dogru} doğru, ${a.sonuc.puan} puan.`;
  }

  return {
    ciz(d) {
      const a = d.aktif;
      const ben = d.oyuncular.find((o) => o.id === d.benId);
      $('byBen').textContent = `${ben.ad}, ${ben.puan} puan`;
      $('byDurum').textContent = d.ekranBagli ? durumMetni(a) : 'Büyük ekranın bağlantısı koptu, bekleniyor…';
      $('byDurum').className = a.evre === 'cevap' ? (a.kazanilan ? 'dogru' : 'yanlis') : '';
      $('bySira').textContent = a.soru ? `Soru ${a.sira + 1} / ${a.toplam}` : '';
      $('bySoru').textContent = a.soru?.metin ?? '';

      const siklar = a.soru?.siklar;
      const kutu = $('bySiklar');
      kutu.hidden = !siklar;
      if (!siklar) { anahtar = ''; return; }
      const yeni = `${a.sira}/${siklar.join('|')}`;
      if (yeni !== anahtar) {
        anahtar = yeni;
        kutu.replaceChildren(...siklar.map((metin, i) => {
          const b = el('button', `sik-${i}`);
          b.append(el('b', '', HARF[i]), el('span', '', metin));
          b.onclick = () => { navigator.vibrate?.(30); hat.gonder({ t: 'oyun', e: 'cevap', secim: i }); };
          return b;
        }));
      }
      [...kutu.children].forEach((b, i) => {
        b.disabled = a.evre !== 'soru' || a.secim !== null;
        b.classList.toggle('secili', a.secim === i);
        b.classList.toggle('dogru', a.soru.dogru === i);
        b.classList.toggle('soluk', a.soru.dogru !== null ? a.soru.dogru !== i : a.secim !== null && a.secim !== i);
      });
    },
  };
})();
