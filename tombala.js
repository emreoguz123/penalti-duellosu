const { randomInt } = require('node:crypto');

const HEDEFLER = [
  { ad: '1. çinko', satir: 1, puan: 10 },
  { ad: '2. çinko', satir: 2, puan: 20 },
  { ad: 'Tombala', satir: 3, puan: 50 },
];
const KART_SAYISI = 24; // Oda kapasitesinden (20) fazla, son kişiye de seçenek kalsın.
const HIZLAR = [4000, 7000, 11000];
const ILK_CEKIM_MS = 4500; // Açılış anonsuna yer bırakır.
const KONTROL_GIRIS_MS = 1300;
const KONTROL_ADIM_MS = 650;
const SONUC_MS = 4000;
const CEZA = 2; // İlk yanlış affedilir; sonraki her yanlışta bu kadar sayı boş geçilir.

function karistir(dizi) {
  for (let i = dizi.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [dizi[i], dizi[j]] = [dizi[j], dizi[i]];
  }
  return dizi;
}
const aralik = (bas, son) => Array.from({ length: son - bas + 1 }, (_, i) => bas + i);

// Standart kart: 3 sıra, 9 sütun, sırada 5 sayı; her sütunda en az bir sayı.
// Sütunlar 1-9, 10-19, … 80-90; sayılar sütunda aşağı doğru artar. 0 = boş hücre.
function kartUret() {
  let dolu;
  do {
    dolu = [0, 1, 2].map(() => new Set(karistir(aralik(0, 8)).slice(0, 5)));
  } while (!aralik(0, 8).every((s) => dolu.some((satir) => satir.has(s))));
  const satirlar = [0, 1, 2].map(() => Array(9).fill(0));
  for (let s = 0; s < 9; s++) {
    const yerler = [0, 1, 2].filter((r) => dolu[r].has(s));
    const sayilar = karistir(aralik(s ? s * 10 : 1, s === 8 ? 90 : s * 10 + 9))
      .slice(0, yerler.length).sort((a, b) => a - b);
    yerler.forEach((r, i) => { satirlar[r][s] = sayilar[i]; });
  }
  return satirlar;
}
const sayilari = (satir) => satir.filter(Boolean);

class Tombala {
  constructor(oda, { yayinla, puanEkle, oyuncuyaGonder }) {
    Object.assign(this, { oda, yayinla, puanEkle, oyuncuyaGonder });
    this.el = 0;
    this.hiz = HIZLAR[1];
    this.yeniEl();
  }

  yeniEl() {
    clearTimeout(this.zamanlayici);
    this.el++;
    this.evre = 'kart'; // kart → oyun ⇄ kontrol → bitti
    this.kartlar = aralik(1, KART_SAYISI).map((no) => ({ no, satirlar: kartUret(), sahip: null }));
    this.isaretler = new Map();
    this.torba = karistir(aralik(1, 90));
    this.cekilen = [];
    this.hedef = 0;
    this.kazananlar = [];
    this.kilit = new Map();
    this.yanlisSayisi = new Map();
    this.kuyruk = [];
    this.kontrol = null;
    this.durdu = false;
  }

  kapat() { clearTimeout(this.zamanlayici); this.evre = 'kapali'; }
  sonra(ms, is) { clearTimeout(this.zamanlayici); this.zamanlayici = setTimeout(is, ms); }
  karti(id) { return this.kartlar.find((k) => k.sahip === id); }

  ekranMesaj(m) {
    if (m.e === 'basla' && this.evre === 'kart') this.basla();
    else if (m.e === 'duraklat' && this.evre === 'oyun') {
      this.durdu = !this.durdu;
      this.cekimiPlanla(1000);
    } else if (m.e === 'hiz' && HIZLAR.includes(m.ms)) {
      this.hiz = m.ms;
      if (this.evre === 'oyun') this.cekimiPlanla();
    } else if (m.e === 'yeniEl' && this.evre === 'bitti') this.yeniEl();
    else return;
    this.yayinla();
  }

  oyuncuMesaj(oyuncu, m) {
    if (m.e === 'kartSec' && this.evre === 'kart') {
      const kart = this.kartlar.find((k) => k.no === m.no);
      if (!kart || kart.sahip) return;
      const eski = this.karti(oyuncu.id);
      if (eski) eski.sahip = null;
      kart.sahip = oyuncu.id;
      this.yayinla();
    } else if (m.e === 'isaret' && (this.evre === 'oyun' || this.evre === 'kontrol')) {
      const kart = this.karti(oyuncu.id);
      if (!kart || this.kilitKalan(oyuncu.id) || !m.sayi || !kart.satirlar.flat().includes(m.sayi)) return;
      const isaret = this.isaretler.get(oyuncu.id);
      if (m.acik) isaret.add(m.sayi); else isaret.delete(m.sayi);
      this.oyuncuyaGonder(oyuncu);
    } else if (m.e === 'bagir') this.bagir(oyuncu);
  }

  oyuncuSilindi(id) {
    const kart = this.karti(id);
    if (kart) kart.sahip = null;
    this.kuyruk = this.kuyruk.filter((k) => k.id !== id);
  }

  basla() {
    const bos = karistir(this.kartlar.filter((k) => !k.sahip));
    for (const o of this.oda.oyuncular.values()) {
      if (o.ws && !this.karti(o.id)) bos.pop().sahip = o.id;
    }
    const oynayan = this.kartlar.filter((k) => k.sahip);
    if (!oynayan.length) return;
    for (const k of oynayan) this.isaretler.set(k.sahip, new Set());
    this.evre = 'oyun';
    this.cekimiPlanla(ILK_CEKIM_MS);
  }

  cekimiPlanla(ms = this.hiz) {
    clearTimeout(this.zamanlayici);
    if (this.evre === 'oyun' && !this.durdu && this.torba.length) this.sonra(ms, () => this.cek());
  }

  cek() {
    // Büyük ekran kapalıyken sayı çekilmez, kimse sayı kaçırmaz.
    if (this.oda.ekran) {
      this.cekilen.push(this.torba.pop());
      this.yayinla();
    }
    this.cekimiPlanla();
  }

  // Hedefe tek sayısı kalan kaç kart var? Kim olduğu söylenmez.
  tekKalan() {
    const hedef = HEDEFLER[this.hedef];
    if (!hedef) return 0;
    return this.kartlar.filter((k) => this.isaretler.has(k.sahip) && k.satirlar
      .map((s) => sayilari(s).filter((n) => !this.cekilen.includes(n)).length)
      .sort((a, b) => a - b).slice(0, hedef.satir)
      .reduce((a, b) => a + b) === 1).length;
  }

  doluSatirlar(id) {
    const isaret = this.isaretler.get(id);
    return this.karti(id).satirlar.filter((s) => sayilari(s).every((n) => isaret.has(n)));
  }

  kilitKalan(id) {
    if (!this.torba.length) return 0;
    return Math.max(0, (this.kilit.get(id) || 0) - this.cekilen.length);
  }

  bagirabilir(id) {
    return (this.evre === 'oyun' || this.evre === 'kontrol')
      && this.isaretler.has(id) && Boolean(this.karti(id))
      && !this.kilitKalan(id)
      && !this.kuyruk.some((k) => k.id === id)
      && !(this.kontrol?.id === id)
      && !this.kazananlar.some((k) => k.id === id && k.hedef === this.hedef)
      && this.doluSatirlar(id).length >= HEDEFLER[this.hedef].satir;
  }

  bagir({ id, ad, renk }) {
    if (!this.bagirabilir(id)) return;
    const { no, satirlar } = this.karti(id);
    const yanlisSayisi = (s) => sayilari(s).filter((n) => !this.cekilen.includes(n)).length;
    // İhtiyaçtan fazla dolu sıra varsa oyuncunun lehine olanlara bakılır.
    const bakilacak = this.doluSatirlar(id)
      .sort((a, b) => yanlisSayisi(a) - yanlisSayisi(b))
      .slice(0, HEDEFLER[this.hedef].satir)
      .sort((a, b) => satirlar.indexOf(a) - satirlar.indexOf(b));
    const sira = bakilacak.flatMap(sayilari).map((sayi) => ({ sayi, dogru: this.cekilen.includes(sayi) }));
    const ilkYanlis = sira.findIndex((s) => !s.dogru);
    this.kuyruk.push({
      id, ad, renk, no, satirlar, isaretler: [...this.isaretler.get(id)],
      sira: ilkYanlis < 0 ? sira : sira.slice(0, ilkYanlis + 1),
      dogru: ilkYanlis < 0, adim: 0, sonuc: null,
    });
    if (this.evre === 'oyun') this.siradaki();
    else this.yayinla();
  }

  siradaki() {
    this.kontrol = this.kuyruk.shift() || null;
    if (this.kontrol) {
      this.evre = 'kontrol';
      this.sonra(KONTROL_GIRIS_MS, () => this.kontrolAdimi());
    } else {
      // Aynı sayıda bağıran herkes kontrol edildi; biri bile kazandıysa sıradaki hedefe geç.
      if (this.kazananlar.some((k) => k.hedef === this.hedef)) this.hedef++;
      this.evre = this.hedef === HEDEFLER.length ? 'bitti' : 'oyun';
      this.cekimiPlanla();
    }
    this.yayinla();
  }

  kontrolAdimi() {
    const k = this.kontrol;
    if (k.adim < k.sira.length) {
      k.adim++;
      this.sonra(KONTROL_ADIM_MS, () => this.kontrolAdimi());
      this.yayinla();
      return;
    }
    const { puan } = HEDEFLER[this.hedef];
    const kacinci = k.dogru ? 0 : (this.yanlisSayisi.get(k.id) || 0) + 1;
    k.sonuc = {
      dogru: k.dogru, puan: k.dogru ? puan : 0, yanlis: k.dogru ? null : k.sira.at(-1).sayi,
      ceza: kacinci > 1 && this.torba.length ? CEZA : 0,
    };
    this.sonra(SONUC_MS, () => this.siradaki());
    if (k.dogru) {
      this.kazananlar.push({ hedef: this.hedef, id: k.id, ad: k.ad, renk: k.renk });
      this.puanEkle(k.id, puan);
    } else {
      this.yanlisSayisi.set(k.id, kacinci);
      if (kacinci > 1) this.kilit.set(k.id, this.cekilen.length + CEZA);
    }
    this.yayinla();
  }

  ortakDurum() {
    return {
      tur: 'tombala', el: this.el, evre: this.evre, hedef: this.hedef, hedefler: HEDEFLER, kazananlar: this.kazananlar,
    };
  }

  // Kontrolün sonucu önceden belli olsa da ekrana adım adım gider.
  kontrolDurumu() {
    const k = this.kontrol;
    return k && { id: k.id, ad: k.ad, renk: k.renk, sira: k.sira.slice(0, k.adim), sonuc: k.sonuc };
  }

  ekranDurumu() {
    const k = this.kontrol;
    return {
      ...this.ortakDurum(), cekilen: this.cekilen, hiz: this.hiz, hizlar: HIZLAR, durdu: this.durdu, tekKalan: this.tekKalan(),
      kartlar: this.evre === 'kart' ? this.kartlar.map(({ no, sahip }) => ({ no, sahip })) : null,
      kontrol: k && { ...this.kontrolDurumu(), no: k.no, satirlar: k.satirlar, isaretler: k.isaretler },
      bekleyen: this.kuyruk.map((b) => b.ad),
    };
  }

  oyuncuDurumu(id) {
    const kart = this.karti(id);
    return {
      ...this.ortakDurum(),
      kartlar: this.evre === 'kart' ? this.kartlar : null,
      kart: kart ? { no: kart.no, satirlar: kart.satirlar } : null,
      isaretler: [...(this.isaretler.get(id) || [])],
      sonSayi: this.cekilen.at(-1) ?? null,
      durdu: this.durdu,
      kontrol: this.kontrolDurumu(),
      sirada: this.kuyruk.some((k) => k.id === id),
      kilit: this.kilitKalan(id),
      bagirabilir: this.bagirabilir(id),
    };
  }
}

module.exports = { Tombala, HEDEFLER, KART_SAYISI, kartUret };
