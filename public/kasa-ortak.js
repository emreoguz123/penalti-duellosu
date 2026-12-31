// Kasa oyununun iki ekranda da kullanılan parçaları.
const PIYON_NS = 'http://www.w3.org/2000/svg';
// Yılbaşı şapkalı piyon: gövde oyuncunun renginde, göğsünde adının ilk iki harfi.
function piyon(renk, ad) {
  const svg = document.createElementNS(PIYON_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 40 58');
  svg.setAttribute('class', 'piyon');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `
    <ellipse cx="20" cy="54" rx="17" ry="3.6" fill="#0006"/>
    <g stroke="#171226" stroke-width="2" stroke-linejoin="round">
      <path class="govde" d="M13 27 Q15 38 6 47 V51 Q20 57 34 51 V47 Q25 38 27 27Z"/>
      <circle class="govde" cx="20" cy="20" r="9.5"/>
      <path fill="#e3261b" d="M10.5 15 Q14 3 27 4.5 Q33 6 32 12 Q28 8.5 29.5 15Z"/>
      <rect x="8.5" y="13" width="23" height="4.6" rx="2.3" fill="#fff"/>
      <circle cx="32.5" cy="12.5" r="3" fill="#fff"/>
      <circle cx="20" cy="42" r="9.5" fill="#fff6e0"/>
    </g>
    <text x="20" y="46.4" text-anchor="middle" font-size="12.5" font-weight="700" fill="#171226"></text>`;
  svg.style.setProperty('--renk', renk);
  svg.querySelector('text').textContent = [...ad].slice(0, 2).join('').toLocaleUpperCase('tr');
  return svg;
}

// Zar yüzü: 9 gözlü ızgarada noktalar.
const ZAR_NOKTA = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function zarYuzu(sayi) {
  const z = el('span', 'k-zar');
  z.setAttribute('role', 'img');
  z.setAttribute('aria-label', `Zar: ${sayi}`);
  for (let i = 0; i < 9; i++) z.append(el('i', ZAR_NOKTA[sayi].includes(i) ? 'dolu' : ''));
  return z;
}

const paraYaz = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)} TL`;
const KASA_ICI = { buyuk: ['💰', 'Yarısı'], kucuk: ['👛', '5 TL'], alarm: ['🚨', 'Alarm'] };

// Kart: büyük ekranda ortada, telefonda küçük hâliyle görünür.
function kasaKarti(k, { ozet = false } = {}) {
  const kart = el('div', `k-kart ${k.ton ?? 'notr'}`);
  if (k.zarlar) {
    const z = el('div', 'k-zarlar');
    k.zarlar.forEach((s, i) => {
      const kutu = el('div');
      kutu.append(zarYuzu(s));
      if (k.isimler) kutu.append(el('b', '', k.isimler[i]));
      z.append(kutu);
    });
    kart.append(z);
  } else if (k.kasalar && !ozet) {
    const s = el('div', 'k-kasalar');
    k.kasalar.forEach((ic, i) => {
      const kutu = el('div', i === k.secilen ? 'secilen' : '');
      kutu.append(el('span', '', ic ? KASA_ICI[ic][0] : '🔒'), el('b', '', ic ? KASA_ICI[ic][1] : `${i + 1}. kasa`));
      s.append(kutu);
    });
    kart.append(s);
  } else if (k.resim && !(k.liste && !ozet)) kart.append(el('div', 'k-resim', k.resim));
  kart.append(el('h2', '', k.ad), el('p', '', k.metin));
  if (k.tutar) kart.append(el('strong', 'k-tutar', paraYaz(k.tutar)));
  return kart;
}
