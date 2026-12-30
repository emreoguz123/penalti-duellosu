// Çekiliş sırasında sunucunun yaptığı kısa yorumlar. Aynı anda en çok bir yorum döner.
const tombalaYorum = (() => {
  const ONLUK = ['Birler', 'Onlar', 'Yirmiler', 'Otuzlar', 'Kırklar', 'Elliler', 'Altmışlar', 'Yetmişler', 'Seksenler'];
  const ONLUKTAN = ['birlerden', 'onlardan', 'yirmilerden', 'otuzlardan', 'kırklardan', 'ellilerden', 'altmışlardan', 'yetmişlerden', 'seksenlerden'];
  const IKIZ = { 11: 'Çifte birler!', 22: 'Çifte ikiler!', 33: 'Çifte üçler!', 44: 'Çifte dörtler!', 55: 'Çifte beşler!', 66: 'Çifte altılar!', 77: 'Çifte yediler!', 88: 'Çifte sekizler!' };
  const ARA = [
    'Torbayı iyice karıştırdım, merak etmeyin.',
    'Kartlara iyi bakın, sayı kaçmasın!',
    'Çaylar tazelensin, devam ediyoruz.',
    'Gözler ekranda!',
    'Heyecan artıyor!',
    'Kimden ses çıkacak bakalım?',
  ];
  const onluk = (n) => Math.min(8, Math.floor(n / 10));
  const onlukBoyu = (o) => (o === 0 ? 9 : o === 8 ? 11 : 10);
  const yeniHafiza = () => ({ son: 0, tekHedef: -1, ara: 0 });

  // a: { cekilen, hedef, tekKalan }. hafiza her elde yeniHafiza() ile başlar.
  function sayiYorumu({ cekilen, hedef, tekKalan }, hafiza) {
    const kac = cekilen.length;
    const n = cekilen[kac - 1];
    const o = onluk(n);
    const ayniOnluk = (sayi) => onluk(sayi) === o;
    const ara = kac - hafiza.son;

    const sec = () => {
      if (kac === 90) return 'Bütün sayılar çekildi! Kartını kontrol et, tombala sende olabilir.';
      if (cekilen.filter(ayniOnluk).length === onlukBoyu(o)) return `${ONLUK[o]} bitti!`;
      if (kac === 85) return 'Torbada son beş sayı!';
      if (tekKalan && hafiza.tekHedef !== hedef) {
        hafiza.tekHedef = hedef;
        return hedef === 2 ? 'Dikkat! Birinin tombalaya tek sayısı kaldı!' : 'Birinin çinkoya tek sayısı kaldı!';
      }
      if (kac === 45) return 'Torbanın yarısı bitti!';
      if (ara < 3) return null;
      if (IKIZ[n]) return IKIZ[n];
      if (kac > 1 && Math.abs(n - cekilen[kac - 2]) === 1) return 'Komşu sayılar art arda geldi!';
      if (kac > 2 && cekilen.slice(-3).every(ayniOnluk)) return `Yine ${ONLUKTAN[o]}!`;
      if (ara >= 8) return ARA[hafiza.ara++ % ARA.length];
      return null;
    };
    const yorum = sec();
    if (yorum) hafiza.son = kac;
    return yorum;
  }

  const hedefYorumu = (hedef) => (hedef === 2 ? 'Tombalaya gidiyoruz!' : 'Şimdi sırada ikinci çinko var!');

  return { sayiYorumu, hedefYorumu, yeniHafiza, BASLANGIC: 'Herkese bol şans! Çekiliş başlıyor.' };
})();

if (typeof module !== 'undefined') module.exports = tombalaYorum;
