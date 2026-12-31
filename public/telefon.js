const $ = (id) => document.getElementById(id);
// Oyun türü → ekrandaki bölüm, durum satırı ve çizen dosya.
const OYUN_BOLUMU = {
  tombala: { bolum: 'tombala', durum: 'tkDurum', ciz: (d) => tombalaTelefon.ciz(d) },
  bilgi: { bolum: 'yarisma', durum: 'byDurum', ciz: (d) => bilgiTelefon.ciz(d) },
  arttirma: { bolum: 'arttirma', durum: 'arDurum', ciz: (d) => arttirmaTelefon.ciz(d) },
  ipucu: { bolum: 'ipucu', durum: 'ipDurum', ciz: (d) => ipucuTelefon.ciz(d) },
  kasa: { bolum: 'kasa', durum: 'kaDurum', ciz: (d) => kasaTelefon.ciz(d) },
};
function bolumGoster(tur) {
  for (const [t, o] of Object.entries(OYUN_BOLUMU)) $(o.bolum).hidden = t !== tur;
}
function oyunDurumuYaz(metin) {
  for (const o of Object.values(OYUN_BOLUMU)) $(o.durum).textContent = metin;
}
const qrKodu = (new URLSearchParams(location.search).get('kod') || '').toUpperCase();

const oku = () => { try { return JSON.parse(localStorage.getItem('oturum')); } catch { return null; } };
let oturum = oku();
// Yeni bir odanın QR'ı okutulduysa eski oda geçersizdir.
if (oturum && qrKodu && oturum.kod !== qrKodu) oturum = null;

$('kod').value = qrKodu;
$('ad').value = localStorage.getItem('ad') || '';

$('tkBagir').onclick = () => hat.gonder({ t: 'oyun', e: 'bagir' });

function formuGoster(alan, mesaj) {
  $('salon').hidden = true;
  bolumGoster(null);
  $('form').hidden = false;
  $('katil').disabled = false;
  hataYaz(alan, mesaj);
  odayaBak();
}

// Kod tamamsa odadaki boş renkleri ister; sunucu değişiklikleri kendisi bildirir.
function odayaBak() {
  const kod = $('kod').value.trim();
  if (kod.length === 4) hat.gonder({ t: 'odaBak', kod });
  else $('renk').hidden = true;
}

const seciliRenk = () => document.querySelector('[name="renk"]:checked');

function renkleriCiz(renkler) {
  $('renk').hidden = !renkler;
  if (!renkler) {
    if (!$('kodHata').textContent) hataYaz('kod', 'Bu kodla açık bir oda yok. Ekrandaki koda tekrar bak.');
    return;
  }
  const kutu = $('renkler');
  if (!kutu.children.length) {
    for (const r of renkler) {
      const etiket = el('label');
      const secim = el('input');
      secim.type = 'radio'; secim.name = 'renk'; secim.value = r.renk;
      secim.setAttribute('aria-label', r.ad);
      secim.onchange = () => { $('renkAdi').textContent = `: ${r.ad}`; $('renkHata').textContent = ''; };
      etiket.style.setProperty('--renk', r.renk);
      etiket.append(secim, el('span', 'ampul'));
      kutu.append(etiket);
    }
  }
  renkler.forEach((r, i) => {
    const secim = kutu.children[i].firstChild;
    secim.disabled = r.dolu;
    if (r.dolu && secim.checked) {
      secim.checked = false;
      $('renkAdi').textContent = '';
      $('renkHata').textContent = `${r.ad} az önce alındı. Başka bir renk seç.`;
    }
  });
}

function hataYaz(alan, mesaj) {
  for (const a of ['kod', 'ad', 'renk']) {
    $(`${a}Hata`).textContent = a === alan ? mesaj : '';
    $(a).setAttribute('aria-invalid', a === alan);
  }
  if (alan) $(alan).focus();
}

function oturumuSil() { oturum = null; localStorage.removeItem('oturum'); }

const hat = baglan({
  acildi() {
    if (oturum) hat.gonder({ t: 'katil', ...oturum });
    else if ($('form').hidden) formuGoster();
    else { $('katil').disabled = false; hataYaz(); odayaBak(); }
  },
  koptu() {
    $('isik').classList.add('sonuk');
    $('bilgi').textContent = 'Bağlantı koptu, yeniden bağlanılıyor…';
    oyunDurumuYaz('Bağlantı koptu, yeniden bağlanılıyor…');
    if ($('salon').hidden && Object.values(OYUN_BOLUMU).every((o) => $(o.bolum).hidden)) formuGoster('kod', 'Sunucuya ulaşılamıyor. İnternet bağlantını kontrol et.');
  },
  bitti(neden) {
    if (neden === 4001) {
      $('isik').classList.add('sonuk');
      const metin = 'Oyun başka bir sekmede açıldı. Buradan devam etmek için sayfayı yenile.';
      $('bilgi').textContent = metin;
      oyunDurumuYaz(metin);
      return;
    }
    oturumuSil();
    formuGoster(neden === 4002 ? 'kod' : null, 'Odadan çıkarıldın.');
    hat.yenidenBasla();
  },
  mesaj(m) {
    if (m.t === 'katildin') {
      oturum = { kod: m.kod, anahtar: m.anahtar };
      localStorage.setItem('oturum', JSON.stringify(oturum));
    } else if (m.t === 'katilHata') {
      const eskiOturum = Boolean(oturum);
      oturumuSil();
      // Kayıtlı oturum düştüyse kişi hata yapmadı; sadece formu göster.
      if (eskiOturum && m.alan === 'ad') formuGoster();
      else if (eskiOturum) formuGoster('kod', 'Önceki oda kapanmış. Yeni kodu yaz.');
      else formuGoster(m.alan, m.mesaj);
    } else if (m.t === 'renkler') renkleriCiz(m.renkler);
    else if (m.t === 'durum') ciz(m);
  },
});

$('form').onsubmit = (e) => {
  e.preventDefault();
  const kod = $('kod').value.trim().toUpperCase();
  const ad = $('ad').value.trim();
  if (kod.length !== 4) return hataYaz('kod', 'Kod 4 harfli olmalı.');
  if (!ad) return hataYaz('ad', 'Adını yaz.');
  const renk = seciliRenk()?.value;
  if (!renk) return hataYaz('renk', 'Bir renk seç.');
  hataYaz();
  localStorage.setItem('ad', ad);
  $('katil').disabled = true;
  hat.gonder({ t: 'katil', kod, ad, renk });
};

$('kod').oninput = () => { $('kodHata').textContent = ''; $('kod').setAttribute('aria-invalid', false); odayaBak(); };

$('isik').onclick = () => {
  hat.gonder({ t: 'yanSon' });
  $('isik').classList.remove('parla');
  void $('isik').offsetWidth;
  $('isik').classList.add('parla');
  navigator.vibrate?.(30);
};

$('cik').onclick = () => { if (confirm('Odadan çıkmak istiyor musun?')) hat.gonder({ t: 'ayril' }); };

function ciz(d) {
  const ben = d.oyuncular.find((o) => o.id === d.benId);
  if (!ben) return;
  if (!$('form').hidden) document.activeElement?.blur();
  $('form').hidden = true;
  $('salon').hidden = Boolean(d.aktif);
  bolumGoster(d.aktif?.tur);
  if (d.aktif) return OYUN_BOLUMU[d.aktif.tur].ciz(d);
  $('isik').classList.remove('sonuk');
  $('isik').style.setProperty('--renk', ben.renk);
  $('adim').textContent = ben.ad;
  const sira = d.oyuncular.filter((o) => o.puan > ben.puan).length + 1;
  const basladi = d.oyuncular.some((o) => o.puan > 0);
  $('puan').textContent = `${ben.puan} puan${basladi ? `, ${sira}. sıradasın` : ''}`;
  $('oda').textContent = `Oda ${d.kod}, ${d.oyuncular.length} kişi`;
  const oyun = d.oyunlar.find((o) => o.id === d.oyun);
  $('bilgi').textContent = !d.ekranBagli ? 'Büyük ekranın bağlantısı koptu, bekleniyor…'
    : oyun ? `Sıradaki oyun: ${oyun.ad}` : 'Oyunun seçilmesi bekleniyor.';
}
