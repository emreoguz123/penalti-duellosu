const { randomInt } = require('node:crypto');
const KELIMELER = require('./kelimeler');

const TUR_KELIME = 8;
const IPUCU_PUAN = 2; // Kalan her ipucu 2 puan: ilk ipucunda 20, sonuncuda 2.
const ILK_HARF = 5; // 6. ipucundan itibaren kelimelerin ilk harfi açılır.
const IPUCU_MS = 10000;
const SON_IPUCU_MS = 15000; // Son ipucundan sonra yazmaya biraz daha süre.
const HERKES_MS = 2000; // Herkes bilince cevabın açılmasına kalan süre.
const CEVAP_MS = 7000;
const EN_UZUN_TAHMIN = 40;

function karistir(dizi) {
  for (let i = dizi.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [dizi[i], dizi[j]] = [dizi[j], dizi[i]];
  }
  return dizi;
}

const HARF = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
const duz = (s) => s.toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, (h) => HARF[h]).replace(/[^a-z0-9]/g, '');

// İki yazım arasındaki harf farkı (Levenshtein).
function fark(a, b) {
  let onceki = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const satir = [i];
    for (let j = 1; j <= b.length; j++) {
      satir[j] = Math.min(onceki[j] + 1, satir[j - 1] + 1, onceki[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    onceki = satir;
  }
  return onceki[b.length];
}

// Kısa kelimede hata kabul edilmez, 5 harften itibaren 1, 9 harften itibaren 2 harf hata olabilir.
function dogruMu(kelime, tahmin) {
  const t = duz(tahmin);
  return kelime.kabul.map(duz).some((k) => fark(t, k) <= (k.length >= 9 ? 2 : k.length >= 5 ? 1 : 0));
}

class OnIpucu {
  constructor(oda, { yayinla }) {
    this.oda = oda;
    this.yayinla = yayinla;
    oda.gecenKelimeler ??= new Set(); // Yeni turda aynı kelimeler gelmesin.
    this.yeniTur();
  }

  yeniTur() {
    clearTimeout(this.zamanlayici);
    this.evre = 'hazir'; // hazir → (ipucu → cevap) × kelime sayısı → bitti
    this.kelimeler = [];
    this.sira = -1;
    this.skor = new Map(); // id → { ad, renk, puan, dogru }
    this.sifirla();
  }

  sifirla() {
    this.ipucuNo = 0;
    this.bilenler = new Map(); // id → puan
    this.tahminler = new Map(); // id → { metin, ipucuNo }: her ipucunda tek tahmin
  }

  kapat() { clearTimeout(this.zamanlayici); this.evre = 'kapali'; }
  sonra(ms, is) {
    clearTimeout(this.zamanlayici);
    this.bitis = Date.now() + ms;
    this.zamanlayici = setTimeout(() => { is(); this.yayinla(); }, ms);
  }
  get kelime() { return this.kelimeler[this.sira]; }
  get sonIpucu() { return this.ipucuNo >= this.kelime.ipuclari.length - 1; }
  get puan() { return (this.kelime.ipuclari.length - this.ipucuNo) * IPUCU_PUAN; }
  // Harf kutuları: "_____ ____", sonradan "S____ A___".
  get kalip() {
    return this.kelime.cevap.split(' ').map((k) => (this.ipucuNo >= ILK_HARF ? k[0] : '_') + '_'.repeat(k.length - 1)).join(' ');
  }

  ekranMesaj(m) {
    if (m.e === 'basla' && this.evre === 'hazir') { this.kelimeleriSec(); this.siradaki(); }
    else if (m.e === 'sonraki' && this.evre === 'cevap') this.siradaki();
    else if (m.e === 'yeniTur' && this.evre === 'bitti') this.yeniTur();
    else return;
    this.yayinla();
  }

  kelimeleriSec() {
    const { gecenKelimeler } = this.oda;
    if (KELIMELER.length - gecenKelimeler.size < TUR_KELIME) gecenKelimeler.clear();
    this.kelimeler = karistir(KELIMELER.filter((k) => !gecenKelimeler.has(k.cevap))).slice(0, TUR_KELIME);
  }

  siradaki() {
    clearTimeout(this.zamanlayici);
    this.sira++;
    this.sifirla();
    if (!this.kelime) { this.evre = 'bitti'; return; }
    this.oda.gecenKelimeler.add(this.kelime.cevap);
    this.evre = 'ipucu';
    this.ipucuSuresi();
  }

  ipucuSuresi() {
    this.sure = this.sonIpucu ? SON_IPUCU_MS : IPUCU_MS;
    this.sonra(this.sure, () => {
      if (!this.sonIpucu) { this.ipucuNo++; this.ipucuSuresi(); }
      else this.cevabiGoster();
    });
  }

  oyuncuMesaj(oyuncu, m) {
    const { id } = oyuncu;
    if (m.e !== 'tahmin' || this.evre !== 'ipucu' || typeof m.metin !== 'string' || this.bilenler.has(id)) return;
    const metin = m.metin.trim().slice(0, EN_UZUN_TAHMIN);
    if (!duz(metin) || this.tahminler.get(id)?.ipucuNo === this.ipucuNo) return;
    this.tahminler.set(id, { metin, ipucuNo: this.ipucuNo });
    if (dogruMu(this.kelime, metin)) {
      this.bilenler.set(id, this.puan);
      this.herkesBildiMi();
    }
    this.yayinla();
  }

  herkesBildiMi() {
    if (this.evre !== 'ipucu') return;
    const bagli = [...this.oda.oyuncular.values()].filter((o) => o.ws);
    if (bagli.length && bagli.every((o) => this.bilenler.has(o.id))) {
      this.sonra(Math.min(HERKES_MS, Math.max(0, this.bitis - Date.now())), () => this.cevabiGoster());
    }
  }

  oyuncuSilindi(id) {
    this.bilenler.delete(id);
    this.tahminler.delete(id);
    this.herkesBildiMi();
  }

  // Puanlar cevap açılınca eklenir.
  cevabiGoster() {
    this.evre = 'cevap';
    for (const [id, puan] of this.bilenler) {
      const o = this.oda.oyuncular.get(id);
      if (!o) continue;
      const s = this.skor.get(id) ?? { ad: o.ad, renk: o.renk, puan: 0, dogru: 0 };
      s.puan += puan;
      s.dogru++;
      o.puan += puan;
      this.skor.set(id, s);
    }
    this.sonra(CEVAP_MS, () => this.kendiligindenGec());
  }

  kendiligindenGec() {
    if (this.oda.ekran) this.siradaki();
    else this.sonra(1000, () => this.kendiligindenGec()); // Büyük ekran dönene kadar bekle.
  }

  // Cevap ve açılmamış ipuçları kimseye gönderilmez.
  ortakDurum() {
    const { evre, kelime } = this;
    const oyunda = evre === 'ipucu' || evre === 'cevap';
    return {
      tur: 'ipucu', evre, sira: this.sira, toplam: TUR_KELIME,
      ipuclari: oyunda ? kelime.ipuclari.slice(0, evre === 'cevap' ? undefined : this.ipucuNo + 1) : [],
      kategori: oyunda ? kelime.kategori : null, kalip: evre === 'ipucu' ? this.kalip : null,
      ipucuPuan: IPUCU_PUAN, puan: evre === 'ipucu' ? this.puan : null, sonIpucu: evre === 'ipucu' && this.sonIpucu,
      cevap: evre === 'cevap' ? kelime.cevap : null,
      sure: this.sure ?? null,
      kalan: evre === 'ipucu' ? Math.max(0, this.bitis - Date.now()) : null,
    };
  }

  siralama() {
    const sirala = (a, b) => b.puan - a.puan || b.dogru - a.dogru;
    const sirali = [...this.skor].map(([id, s]) => ({ id, ...s })).sort(sirala);
    // Tam eşit olanlar aynı sırayı paylaşır.
    return sirali.map((s) => ({ ...s, yer: 1 + sirali.findIndex((x) => !sirala(x, s)) }));
  }

  ekranDurumu() {
    return {
      ...this.ortakDurum(),
      bilenler: [...this.bilenler].map(([id, puan]) => ({ id, puan })),
      siralama: this.evre === 'bitti' ? this.siralama() : null,
    };
  }

  oyuncuDurumu(id) {
    const t = this.tahminler.get(id);
    const sonuc = this.evre === 'bitti' ? this.siralama().find((s) => s.id === id) : null;
    return {
      ...this.ortakDurum(),
      kazanilan: this.bilenler.get(id) ?? 0,
      tahminim: t?.metin ?? null,
      bekle: this.evre === 'ipucu' && t?.ipucuNo === this.ipucuNo,
      sonuc: sonuc ? { yer: sonuc.yer, puan: sonuc.puan, dogru: sonuc.dogru } : null,
    };
  }
}

module.exports = { OnIpucu, dogruMu, TUR_KELIME, IPUCU_PUAN, IPUCU_MS, SON_IPUCU_MS, HERKES_MS, CEVAP_MS };
