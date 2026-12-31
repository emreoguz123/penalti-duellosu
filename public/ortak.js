// Eski TV tarayıcıları (Chromium 85 ve öncesi) bunu bilmiyor.
if (!Element.prototype.replaceChildren) {
  Element.prototype.replaceChildren = function (...yeni) { this.textContent = ''; this.append(...yeni); };
}

// Sunucuya bağlanır, koparsa kendiliğinden yeniden dener.
function baglan({ acildi, mesaj, koptu, bitti }) {
  let ws, zamanlayici, deneme = 0, durdu = false;

  function dene() {
    clearTimeout(zamanlayici);
    if (durdu || (ws && ws.readyState <= 1)) return;
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(`${proto}://${location.host}/ws`);
    ws.onopen = () => { deneme = 0; acildi(); };
    ws.onmessage = (e) => mesaj(JSON.parse(e.data));
    ws.onclose = (e) => {
      if (e.code >= 4000) { durdu = true; bitti(e.code); return; }
      koptu();
      zamanlayici = setTimeout(dene, Math.min(5000, 500 * 2 ** deneme++));
    };
  }
  // Telefon kilidi açılınca beklemeden bağlan.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) dene(); });
  window.addEventListener('online', dene);
  dene();

  return {
    gonder(m) { if (ws.readyState === 1) ws.send(JSON.stringify(m)); },
    yenidenBasla() { durdu = false; dene(); },
  };
}

// 10 İpucu'nun harf kutuları: "S____ A___" → iki kelime, harf harf kutu.
function harfKutulari(kalip) {
  const kutu = el('div', 'i-kalip');
  const kelimeler = kalip.split(' ');
  kutu.setAttribute('role', 'img');
  kutu.setAttribute('aria-label', `${kelimeler.map((k) => k.length).join(' ve ')} harfli`);
  kutu.append(...kelimeler.map((k) => {
    const s = el('span');
    s.append(...[...k].map((h) => el('i', '', h === '_' ? '' : h)));
    return s;
  }));
  return kutu;
}

// Tombala kartlarının adı ve resmi (kart 1, 2, …)
const KART_KIMLIGI = [
  ['🎄', 'Çam'], ['⛄', 'Kardan Adam'], ['🎁', 'Hediye'], ['🔔', 'Çan'], ['⭐', 'Yıldız'], ['🦌', 'Geyik'],
  ['❄️', 'Kar Tanesi'], ['🍬', 'Şeker'], ['🎅', 'Noel Baba'], ['🤶', 'Noel Anne'], ['🕯️', 'Mum'], ['🧣', 'Atkı'],
  ['🧤', 'Eldiven'], ['🍪', 'Kurabiye'], ['🛷', 'Kızak'], ['🎿', 'Kayak'], ['🧦', 'Çorap'], ['🌲', 'Orman'],
  ['🍊', 'Mandalina'], ['🌰', 'Kestane'], ['🎆', 'Havai Fişek'], ['🎉', 'Konfeti'], ['🐧', 'Penguen'], ['🦉', 'Baykuş'],
];
// [çerçeve, boş hücre]
const KART_RENKLERI = [
  ['#1a9850', '#a5e0b8'], ['#2166d1', '#aecdf7'], ['#d92b3a', '#f9b4b4'], ['#e07a00', '#ffd296'],
  ['#8a3fd1', '#dcc3f7'], ['#c2571a', '#f3c5a5'], ['#0893a6', '#a3e4ea'], ['#d6307f', '#fbb9d6'],
];
function kartRengi(e, no) {
  const [cerceve, bos] = KART_RENKLERI[(no - 1) % KART_RENKLERI.length];
  e.style.setProperty('--cerceve', cerceve);
  e.style.setProperty('--bos', bos);
}
function kartAdi(no) {
  const [resim, ad] = KART_KIMLIGI[no - 1];
  const e = el('span', 'kart-adi');
  const r = el('span', 'resim', resim);
  r.setAttribute('aria-hidden', 'true');
  e.append(r, el('strong', '', ad), el('small', '', `Kart ${no}`));
  return e;
}

// Tombala kartı: hücrelere sayıyla ulaşmak için bir Map ile döner.
function kartKur(satirlar, no, etiket = 'span') {
  const kutu = el('div', 'tkart');
  kartRengi(kutu, no);
  const hucre = new Map();
  for (const sayi of satirlar.flat()) {
    const h = el(sayi ? etiket : 'span', sayi ? '' : 'bosluk');
    if (sayi) {
      h.append(el('span', 'sayi', sayi)); // Ayrı öğe: pulun üstünde kalır.
      hucre.set(sayi, h);
    }
    kutu.append(h);
  }
  return { kutu, hucre };
}

function el(etiket, sinif, metin) {
  const e = document.createElement(etiket);
  if (sinif) e.className = sinif;
  if (metin != null) e.textContent = metin;
  return e;
}
