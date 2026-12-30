// Tombala'nın telefon görünümü. $, el, hat: ortak.js ve telefon.js
const tombalaTelefon = (() => {
  const oyna = (e, ek) => hat.gonder({ t: 'oyun', e, ...ek });
  let listeEl = null, liste = [], kartAnahtari = '', kart = null;

  function secimiCiz(d, a) {
    const kisi = new Map(d.oyuncular.map((o) => [o.id, o]));
    if (listeEl !== a.el) {
      listeEl = a.el;
      liste = a.kartlar.map((k) => {
        const b = el('button', 'tk-sec');
        kartRengi(b, k.no);
        const ust = el('span', 'tk-ust');
        ust.append(kartAdi(k.no), el('span', 'tk-kim'));
        b.append(ust, kartKur(k.satirlar, k.no).kutu);
        b.onclick = () => { navigator.vibrate?.(30); oyna('kartSec', { no: k.no }); };
        return b;
      });
      $('tkListe').replaceChildren(...liste);
    }
    a.kartlar.forEach((k, i) => {
      const benim = k.sahip === d.benId;
      const sahip = kisi.get(k.sahip);
      liste[i].disabled = Boolean(sahip) && !benim;
      liste[i].setAttribute('aria-pressed', benim);
      liste[i].querySelector('.tk-kim').textContent = benim ? '✓ Senin' : sahip ? `${sahip.ad} aldı` : '';
    });
    $('tkDurum').textContent = a.kart
      ? `${KART_KIMLIGI[a.kart.no - 1][1]} kartı senin. Çekiliş başlayana kadar değiştirebilirsin.` : 'Uğurlu kartını seç!';
  }

  function kartiCiz(d, a) {
    const anahtar = `${a.el}/${a.kart.no}`;
    if (anahtar !== kartAnahtari) {
      kartAnahtari = anahtar;
      kart = kartKur(a.kart.satirlar, a.kart.no, 'button');
      for (const [sayi, h] of kart.hucre) {
        h.onclick = () => {
          if (kart.kutu.classList.contains('kilitli')) return;
          const acik = !h.classList.contains('isaretli');
          isaretle(h, acik);
          navigator.vibrate?.(15);
          oyna('isaret', { sayi, acik });
        };
      }
      $('tkKart').replaceChildren(kartAdi(a.kart.no), kart.kutu);
    }
    kart.kutu.classList.toggle('kilitli', a.kilit > 0);
    const isaretli = new Set(a.isaretler);
    const kontrol = a.kontrol?.id === d.benId ? new Map(a.kontrol.sira.map((s) => [s.sayi, s.dogru])) : new Map();
    for (const [sayi, h] of kart.hucre) {
      isaretle(h, isaretli.has(sayi));
      h.classList.toggle('dogru', kontrol.get(sayi) === true);
      h.classList.toggle('yanlis', kontrol.get(sayi) === false);
    }
  }
  function isaretle(h, acik) {
    h.classList.toggle('isaretli', acik);
    h.setAttribute('aria-pressed', acik);
  }

  function durumMetni(d, a) {
    const hedef = a.hedefler[a.hedef];
    const k = a.kontrol;
    if (a.evre === 'bitti') {
      const adlar = a.kazananlar.filter((x) => x.hedef === 2).map((x) => (x.id === d.benId ? 'Sen' : x.ad));
      return `Tombala: ${adlar.join(', ')}. Yeni el bekleniyor.`;
    }
    if (!a.kart) return 'Bu el başladı. Sonraki elde sen de oynayacaksın.';
    if (k?.id === d.benId) {
      if (!k.sonuc) return 'Kartın büyük ekranda kontrol ediliyor…';
      return k.sonuc.dogru ? `Doğru! ${k.sonuc.puan} puan kazandın.` : `${k.sonuc.yanlis} henüz çekilmedi. ${k.sonuc.ceza
        ? `${k.sonuc.ceza} sayı boş geçeceksin.` : 'Bu seferlik ceza yok, tekrarında 2 sayı boş geçersin.'}`;
    }
    if (a.sirada) return 'Sıradasın, birazdan senin kartına bakılacak.';
    if (k) return `${k.ad} adlı oyuncunun kartı kontrol ediliyor.`;
    if (a.kilit) return `Yine yanlış bağırdın. ${a.kilit} sayı boş geçiyorsun, sonra işaretleyebilirsin.`;
    if (a.durdu) return 'Çekiliş duraklatıldı.';
    if (a.bagirabilir) return 'Hazırsın, bağır!';
    return `Sırada ${hedef.ad} var: ${hedef.satir === 3 ? 'bütün kartı' : `${hedef.satir} sırayı`} doldur.`;
  }

  return {
    ciz(d) {
      const a = d.aktif;
      const ben = d.oyuncular.find((o) => o.id === d.benId);
      const kutu = $('tombala');
      kutu.style.setProperty('--renk', ben.renk);
      $('tkBen').textContent = `${ben.ad}, ${ben.puan} puan`;
      const secim = a.evre === 'kart';
      $('tkListe').hidden = !secim;
      $('tkOyun').hidden = secim;
      if (secim) { secimiCiz(d, a); return; }
      $('tkSayi').textContent = a.sonSayi ?? '…';
      $('tkKart').hidden = !a.kart;
      if (a.kart) kartiCiz(d, a);
      $('tkDurum').textContent = d.ekranBagli ? durumMetni(d, a) : 'Büyük ekranın bağlantısı koptu, bekleniyor…';
      $('tkBagir').hidden = !a.kart || a.evre === 'bitti';
      $('tkBagir').disabled = !a.bagirabilir;
      $('tkBagir').textContent = a.hedef >= 2 ? 'Tombala!' : 'Çinko!';
    },
  };
})();
