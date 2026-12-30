// Açık arttırmanın iki ekranda da kullanılan parçaları. el: ortak.js
const arttirmaOrtak = {
  // Kalan süre çubuğu; sunucudan gelen süreye göre kendi kendine kısalır.
  sureCubugu(a) {
    const kutu = el('div', 'ar-sure');
    const i = el('i');
    i.style.setProperty('animation', `ar-kisal ${a.sure}ms linear ${a.kalan - a.sure}ms both`, 'important');
    kutu.append(i);
    return kutu;
  },
  resim(resim, sinif = 'ar-resim') {
    const r = el('span', sinif, resim);
    r.setAttribute('aria-hidden', 'true');
    return r;
  },
  // Şarkının kapağı; yoksa ya da yüklenemezse resmi (emoji).
  gorsel(u, sinif) {
    const kutu = arttirmaOrtak.resim(u.resim, sinif);
    if (u.kapak) {
      const img = el('img');
      img.src = u.kapak;
      img.alt = '';
      img.onerror = () => kutu.replaceChildren(u.resim);
      kutu.replaceChildren(img);
    }
    return kutu;
  },
  // Yeni durum öncekinden farklı mı? Kalan süre tek başına değişiklik sayılmaz.
  anahtar: (a, ...ek) => JSON.stringify([{ ...a, kalan: null, sure: null, ses: null }, ...ek]),
  turAdi: (macSayisi) => ({ 1: 'Final', 2: 'Yarı final', 4: 'Çeyrek final' }[macSayisi] ?? `Son ${macSayisi * 2}`),
  // Sözler oyunda gösterilmez (telifli); arama sayfası ayrı sekmede açılır.
  sozler(u) {
    const a = el('a', 'ar-sozler', 'Sözlerini aç');
    a.href = `https://www.google.com/search?q=${encodeURIComponent(`${u.kim} ${u.ad} şarkı sözleri`)}`;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  },
  fiyat: (n) => (n ? `${n} para` : 'bedava'),
};
