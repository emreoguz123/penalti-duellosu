const $ = (id) => document.getElementById(id);
const EKRANLAR = { tombala: tombalaEkran, bilgi: bilgiEkran, arttirma: arttirmaEkran, ipucu: ipucuEkran, kasa: kasaEkran };
let kod = '', adres = '', acikOyun = null, oncekiSes = null;

function uyar(metin) {
  $('uyari').textContent = metin || '';
  $('uyari').hidden = !metin;
}

const hat = baglan({
  acildi() { uyar(''); hat.gonder({ t: 'ekran', anahtar: sessionStorage.getItem('ekranAnahtari') }); },
  koptu() { uyar('Sunucu bağlantısı koptu, yeniden deneniyor…'); },
  bitti() { uyar('Bu oda başka bir sekmede açıldı. Buradan devam etmek için sayfayı yenile.'); },
  mesaj(m) {
    if (m.t === 'durum') ciz(m);
    if (m.t === 'yanSon') parlat(m.id);
    if (m.t === 'hata') uyar(m.mesaj);
  },
});

function parlat(id) {
  susuParlat(id);
  const li = document.querySelector(`[data-id="${CSS.escape(id)}"]`);
  if (!li) return;
  li.classList.remove('parla');
  void li.offsetWidth; // Animasyonu baştan başlatır.
  li.classList.add('parla');
}

$('ip').addEventListener('animationend', (e) => e.target.closest('li')?.classList.remove('parla'));

function ciz(d) {
  sessionStorage.setItem('ekranAnahtari', d.anahtar);
  if (d.kod !== kod || d.adres !== adres) {
    ({ kod, adres } = d);
    $('kod').textContent = kod;
    $('qr').src = `/qr.svg?kod=${kod}&a=${encodeURIComponent(adres)}`; // Adres değişince QR yeniden istenir.
  }
  $('adres').textContent = d.adres.replace(/^https?:\/\//, '').replace(/\?.*/, '');
  // İnternetten yayındayken aynı ağda olmak gerekmez.
  $('davetNot').textContent = `QR kodu okut ve adını yaz.${d.adres.startsWith('https:') ? '' : ' Telefonun bu ekranla aynı Wi\u2011Fi ağında olmalı.'}`;
  oyunculariCiz(d.oyuncular);
  oyunlariCiz(d);
  $('lobi').hidden = Boolean(d.aktif);
  $('oyunAlani').hidden = !d.aktif;
  const oyun = d.aktif ? EKRANLAR[d.aktif.tur] : null;
  if (acikOyun !== oyun) {
    acikOyun?.sifirla();
    acikOyun = oyun;
    // Bazı oyunlar sessiz başlar; çıkınca sesin önceki ayarı geri gelir.
    if (oncekiSes !== null) ses.ayarla(oncekiSes);
    oncekiSes = oyun?.sessizBaslar ? ses.acik : null;
    if (oyun?.sessizBaslar) ses.ayarla(false);
  }
  oyun?.ciz(d);
  document.body.classList.toggle('sorulu', Boolean(document.querySelector('.b-govde')));
}

// Ücretsiz sunucu, istek gelmeyince uyur ve oda silinir; ekran açıkken uyanık tutulur.
setInterval(() => fetch('/katil', { cache: 'no-store' }).catch(() => {}), 5 * 60 * 1000);

$('baslat').onclick = () => hat.gonder({ t: 'baslat' });

function oyunculariCiz(oyuncular) {
  agaciSusle(oyuncular);
  const ip = $('ip');
  ip.classList.toggle('kalabalik', oyuncular.length > 10);
  ip.querySelector('.bos')?.remove();
  const kalan = new Set(oyuncular.map((o) => o.id));
  for (const li of [...ip.children]) if (!kalan.has(li.dataset.id)) li.remove();

  const eskiYer = new Map([...ip.children].map((li) => [li, li.getBoundingClientRect()]));

  oyuncular.forEach((o, sira) => {
    let li = [...ip.children].find((x) => x.dataset.id === o.id);
    if (!li) {
      li = el('li', 'parla');
      li.dataset.id = o.id;
      li.style.setProperty('--renk', o.renk);
      const cikar = el('button', 'cikar', 'Odadan çıkar');
      cikar.setAttribute('aria-label', `${o.ad} adlı oyuncuyu odadan çıkar`);
      cikar.onclick = () => {
        if (confirm(`${o.ad} odadan çıkarılsın mı?`)) hat.gonder({ t: 'cikar', id: o.id });
      };
      li.append(el('span', 'ampul'), el('div', 'ad', o.ad), el('div', 'puan'), el('small'), cikar);
    }
    // Liste puana göre sıralı gelir; yalnızca yeri değişeni taşı.
    if (ip.children[sira] !== li) ip.insertBefore(li, ip.children[sira] ?? null);
    li.querySelector('.puan').textContent = `${o.puan} puan`;
    li.classList.toggle('sonuk', !o.bagli);
    li.classList.toggle('tacli', o.tac);
    li.querySelector('small').textContent = o.bagli ? '' : 'bağlantısı koptu';
  });
  yerineKaydir(eskiYer);
  if (!oyuncular.length) ip.append(el('li', 'bos', 'İpte henüz ışık yok. İlk katılan yakar.'));
}

// Sırası değişen ampul yeni yerine kayarak gider.
function yerineKaydir(eskiYer) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const [li, eski] of eskiYer) {
    if (!li.isConnected) continue;
    const yeni = li.getBoundingClientRect();
    const [x, y] = [eski.left - yeni.left, eski.top - yeni.top];
    if (x || y) li.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: 700, easing: 'ease-in-out' });
  }
}

function oyunlariCiz({ oyunlar, oyun, oyuncular }) {
  const secili = oyunlar.find((o) => o.id === oyun && o.hazir);
  $('baslat').hidden = !secili;
  $('baslat').disabled = !oyuncular.length;
  $('baslat').textContent = oyuncular.length ? `${secili?.ad} oyununu aç` : 'Önce bir oyuncu katılmalı';
  const kutu = $('oyunlar');
  if (!kutu.children.length) {
    for (const o of oyunlar) {
      const b = el('button');
      b.dataset.oyun = o.id;
      b.append(el('strong', '', o.ad), el('span', '', o.tanim), el('em', '', o.hazir ? '' : 'Yakında'));
      b.onclick = () => hat.gonder({ t: 'oyunSec', id: o.id });
      kutu.append(b);
    }
  }
  for (const b of kutu.children) b.setAttribute('aria-pressed', b.dataset.oyun === oyun);
}
