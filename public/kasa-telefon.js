// Kasa oyununun telefonu: zar atma, kararlar, çekiliş ve hızlı parmak. $, el, hat: ortak.js ve telefon.js
const kasaTelefon = (() => {
  let anahtar = '', benimSiram = false;
  const oyna = (e, ek) => { navigator.vibrate?.(30); hat.gonder({ t: 'oyun', e, ...ek }); };

  function dugme(metin, is, sinif) {
    const b = el('button', sinif, metin);
    b.type = 'button';
    // İkinci dokunuş gitmesin: sunucudan yeni durum gelince düğmeler yeniden çizilir.
    b.onclick = () => { is(); };
    return b;
  }

  function durumMetni(a) {
    if (a.evre === 'hazir') return 'Oyun birazdan başlıyor. Hazır ol!';
    if (!a.ben) return a.evre === 'bitti' ? 'Oyun bitti.' : 'Bu oyuna geç kaldın. Ekrandan izle, sonrakinde varsın!';
    if (a.evre === 'bitti') return `Oyun bitti! ${a.sonuc.yer}. oldun, ${a.sonuc.para} puan kazandın.`;
    if (a.evre === 'cekilis' || a.evre === 'final') {
      if (a.tahminim) return a.tahminim.sayi === null ? 'Bu çekilişte yoksun.' : `Sayın ${a.tahminim.sayi}. Bol şans!`;
      if (a.ben.para < a.cekilis.bedel) return `Bilet ${a.cekilis.bedel} TL, paran yetmiyor.`;
      return a.evre === 'final' ? 'Son Kasa! Bedava, bir sayı yaz.' : `Çekiliş var! Ödül şimdilik ${a.cekilis.odul} TL.`;
    }
    if (a.evre === 'refleks') return a.bastim === 'erken' ? 'Erken bastın, yandın!' : a.bastim ? 'Bastın! Sonuç geliyor.' : 'Düğme yeşil olunca bas!';
    if (a.sirasi) {
      if (a.evre === 'sira') return 'Sıra sende!';
      if (a.evre === 'karar') return 'Karar senin!';
      return a.evre === 'zar' || a.evre === 'yuru' ? 'Ekrana bak!' : 'Senin kartın';
    }
    const s = a.ben.sirada;
    return `Sıra: ${a.aktifAd}. ${s === 1 ? 'Sonraki sensin!' : `Sana ${s} kişi var.`}`;
  }

  function sayiFormu(a) {
    const f = el('form', 'k-form');
    f.noValidate = true;
    const giris = el('input');
    giris.type = 'text'; giris.inputMode = 'numeric'; giris.maxLength = 3; giris.autocomplete = 'off';
    giris.placeholder = `1 – ${a.cekilis.enBuyuk}`;
    giris.setAttribute('aria-label', `1 ile ${a.cekilis.enBuyuk} arasında bir sayı`);
    const hata = el('p', 'hata');
    hata.setAttribute('role', 'alert');
    const gonder = el('button', 'ana', a.cekilis.bedel ? `Katıl, ${a.cekilis.bedel} TL` : 'Sayımı gönder');
    f.onsubmit = (e) => {
      e.preventDefault();
      const sayi = Number(giris.value.trim());
      if (!Number.isInteger(sayi) || sayi < 1 || sayi > a.cekilis.enBuyuk) { hata.textContent = `1 ile ${a.cekilis.enBuyuk} arasında bir sayı yaz.`; giris.focus(); return; }
      giris.blur();
      oyna('cekilis', { sayi, no: a.no });
    };
    f.append(giris, hata, gonder);
    if (a.evre === 'cekilis') f.append(dugme('Katılmıyorum', () => oyna('cekilis', { sayi: null, no: a.no }), 'ikincil'));
    return f;
  }

  function govde(a) {
    if (!a.ben || a.evre === 'hazir') return [];
    if (a.evre === 'bitti') return [];
    if (a.evre === 'cekilis' || a.evre === 'final') return a.tahminim || a.ben.para < a.cekilis.bedel ? [kasaKarti(a.kart, { ozet: true })] : [el('p', 'k-aciklama', a.kart.metin), sayiFormu(a)];
    if (a.evre === 'refleks') {
      const b = el('button', `k-bas${a.refleks.bas ? ' yesil' : ''}`, a.bastim === 'erken' ? '🔥 Yandın' : a.bastim ? 'Tamam!' : a.refleks.bas ? 'BAS!' : 'Bekle…');
      b.type = 'button';
      b.disabled = Boolean(a.bastim);
      b.onpointerdown = () => oyna('bas');
      b.onclick = (e) => { if (e.detail === 0) oyna('bas'); }; // Klavyeyle basış.
      return [b];
    }
    if (a.evre === 'sira' && a.sirasi) {
      const b = dugme('', () => oyna('zar'), 'k-at');
      b.append(el('span', '', '🎲'), el('strong', '', 'ZAR AT'));
      return [b];
    }
    if (a.evre === 'karar' && a.sirasi) {
      const kutu = el('div', `k-kararlar${a.secenekler.length > 6 ? ' cok' : ''}`);
      kutu.append(...a.secenekler.map((s) => {
        const b = dugme(s.ad, () => oyna('sec', { secim: s.id, no: a.no }), s.ton === 'iyi' ? 'ana' : 'ikincil');
        b.disabled = Boolean(s.kapali);
        if (s.alt) b.append(el('small', '', s.alt));
        if (s.renk) { b.classList.add('kisi'); b.style.setProperty('--renk', s.renk); }
        return b;
      }));
      return [kasaKarti(a.kart, { ozet: true }), kutu];
    }
    if (a.kart && !['zar', 'yuru', 'sira'].includes(a.evre)) return [kasaKarti(a.kart, { ozet: true })];
    return [el('div', 'k-bekle', a.evre === 'zar' ? '🎲' : a.evre === 'yuru' ? '👀' : '⏳')];
  }

  return {
    ciz(d) {
      const a = d.aktif;
      const ben = d.oyuncular.find((o) => o.id === d.benId);
      $('kaPiyon').replaceChildren(piyon(ben.renk, ben.ad));
      $('kaAd').textContent = ben.ad;
      $('kaPara').textContent = a.ben ? `${a.ben.para} TL` : '';
      const fark = a.ben?.fark && !['zar', 'yuru'].includes(a.evre) ? a.ben.fark : 0;
      $('kaFark').textContent = fark ? paraYaz(fark) : '';
      $('kaFark').className = fark > 0 ? 'arti' : 'eksi';
      const ek = [a.toplamRaunt ? `Tur ${Math.min(a.raunt, a.toplamRaunt)}/${a.toplamRaunt}` : '', a.toplamRaunt ? `Kasa ${a.kasa} TL` : '', a.ben?.kalkan ? '🧿 Korunuyorsun' : ''];
      $('kaBilgi').textContent = a.evre === 'bitti' ? `Toplam ${ben.puan} puan` : ek.filter(Boolean).join(' • ');
      $('kaDurum').textContent = d.ekranBagli ? durumMetni(a) : 'Büyük ekranın bağlantısı koptu, bekleniyor…';
      const siram = Boolean(a.sirasi) && a.evre === 'sira';
      $('kasa').classList.toggle('siram', Boolean(a.sirasi) && ['sira', 'karar'].includes(a.evre));
      if (siram && !benimSiram) navigator.vibrate?.([120, 80, 120]);
      benimSiram = siram;
      // Yazılan sayı silinmesin diye gövde yalnızca gerçekten değişince çizilir.
      const yeni = [a.evre, a.no, a.sirasi, Boolean(a.tahminim), a.bastim, Boolean(a.ben), a.secenekler?.length].join('/');
      if (yeni === anahtar) return;
      anahtar = yeni;
      $('kaGovde').replaceChildren(...govde(a));
    },
  };
})();
