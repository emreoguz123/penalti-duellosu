const { randomInt } = require('node:crypto');
const SORULAR = require('./sorular');

const SURE_MS = 30000; // Soru ve şıklar birlikte gelir, en geç bu süre sonunda cevap açılır.
const HERKES_MS = 2000; // Herkes cevaplayınca cevabın açılmasına kalan süre.
const CEVAP_MS = 5000;
const DOGRU_PUAN = 5; // Üstüne hıza göre en çok 5 puan daha eklenir.
const HIZ_PUANI = 5;

function karistir(dizi) {
  for (let i = dizi.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [dizi[i], dizi[j]] = [dizi[j], dizi[i]];
  }
  return dizi;
}

// Bütün soruları karıştırır. Gruptakiler kendi aralarında sorular.js'teki sırayla gelir;
// sonraki sorunun açıklaması öncekinin cevabını verebilir.
function soruSirala() {
  const sirali = karistir([...SORULAR]);
  const grupta = new Map();
  for (const s of SORULAR) if (s.grup) grupta.set(s.grup, [...(grupta.get(s.grup) ?? []), s]);
  return sirali.map((s) => (s.grup ? grupta.get(s.grup).shift() : s));
}

class BilgiYarismasi {
  constructor(oda, { yayinla }) {
    this.oda = oda;
    this.yayinla = yayinla;
    this.yeniTur();
  }

  yeniTur() {
    clearTimeout(this.zamanlayici);
    this.evre = 'hazir'; // hazir → (soru → cevap) × soru sayısı → bitti
    this.sorular = [];
    this.sira = -1;
    this.bekletildi = false;
    this.skor = new Map(); // id → { ad, renk, puan, dogru }
    this.cevaplar = new Map(); // id → { secim, ms, puan }
  }

  kapat() { clearTimeout(this.zamanlayici); this.evre = 'kapali'; }
  sonra(ms, is) { clearTimeout(this.zamanlayici); this.zamanlayici = setTimeout(is, ms); }
  get soru() { return this.sorular[this.sira]; }

  ekranMesaj(m) {
    if (m.e === 'basla' && this.evre === 'hazir') {
      this.sorular = soruSirala()
        .map((s) => ({ ...s, siklar: karistir(s.siklar.map((metin, i) => ({ metin, dogru: i === 0 }))) }));
      this.siradaki();
      return;
    } else if (m.e === 'sonraki' && this.evre === 'cevap') { this.siradaki(); return; }
    else if (m.e === 'beklet' && this.evre === 'cevap') {
      this.bekletildi = !this.bekletildi;
      if (this.bekletildi) clearTimeout(this.zamanlayici);
      else this.sonra(3000, () => this.siradaki());
    } else if (m.e === 'yeniTur' && this.evre === 'bitti') this.yeniTur();
    else return;
    this.yayinla();
  }

  siradaki() {
    this.sira++;
    this.bekletildi = false;
    this.cevaplar = new Map();
    if (this.sira >= this.sorular.length) {
      clearTimeout(this.zamanlayici);
      this.evre = 'bitti';
    } else {
      this.evre = 'soru';
      this.acilis = Date.now();
      this.sonra(SURE_MS, () => this.cevabiGoster());
    }
    this.yayinla();
  }

  oyuncuMesaj(oyuncu, m) {
    if (m.e !== 'cevap' || this.evre !== 'soru' || this.cevaplar.has(oyuncu.id)) return;
    if (!Number.isInteger(m.secim) || !this.soru.siklar[m.secim]) return;
    this.cevaplar.set(oyuncu.id, { secim: m.secim, ms: Date.now() - this.acilis, puan: 0 });
    this.herkesCevapladiMi();
    this.yayinla();
  }

  herkesCevapladiMi() {
    if (this.evre !== 'soru') return;
    const bagli = [...this.oda.oyuncular.values()].filter((o) => o.ws);
    if (bagli.length && bagli.every((o) => this.cevaplar.has(o.id))) {
      const kalan = Math.max(0, SURE_MS - (Date.now() - this.acilis));
      this.sonra(Math.min(HERKES_MS, kalan), () => this.cevabiGoster());
    }
  }

  oyuncuSilindi(id) {
    this.cevaplar.delete(id);
    this.herkesCevapladiMi();
  }

  cevabiGoster() {
    this.evre = 'cevap';
    for (const [id, c] of this.cevaplar) {
      const o = this.oda.oyuncular.get(id);
      if (!o) continue;
      const s = this.skor.get(id) || { ad: o.ad, renk: o.renk, puan: 0, dogru: 0 };
      if (this.soru.siklar[c.secim].dogru) {
        c.puan = DOGRU_PUAN + Math.round(HIZ_PUANI * Math.max(0, 1 - c.ms / SURE_MS));
        s.puan += c.puan;
        s.dogru++;
        o.puan += c.puan;
      }
      this.skor.set(id, s);
    }
    this.sonra(CEVAP_MS, () => this.kendiligindenGec());
    this.yayinla();
  }

  kendiligindenGec() {
    if (this.oda.ekran) this.siradaki();
    else this.sonra(1000, () => this.kendiligindenGec()); // Büyük ekran dönene kadar bekle.
  }

  // Doğru şık, resmi ve açıklaması cevap açılana kadar kimseye gönderilmez.
  ortakDurum() {
    const { soru } = this;
    const acik = this.evre === 'cevap';
    return {
      tur: 'bilgi', evre: this.evre, sira: this.sira, toplam: this.sorular.length || SORULAR.length,
      soru: soru && this.evre !== 'bitti' ? {
        metin: soru.soru,
        siklar: soru.siklar.map((s) => s.metin),
        dogru: acik ? soru.siklar.findIndex((s) => s.dogru) : null,
        bilgi: acik ? soru.bilgi : null,
        gorsel: soru.gorsel && (acik || !soru.gorselSonra) ? soru.gorsel : null,
        gorselGizli: Boolean(soru.gorsel && soru.gorselSonra && !acik),
      } : null,
      sure: SURE_MS,
      kalan: this.evre === 'soru' ? Math.max(0, SURE_MS - (Date.now() - this.acilis)) : null,
    };
  }

  siralama() {
    const fark = (a, b) => b.puan - a.puan || b.dogru - a.dogru;
    const sirali = [...this.skor].map(([id, s]) => ({ id, ...s })).sort(fark);
    // Tam eşit olanlar aynı sırayı paylaşır.
    return sirali.map((s) => ({ ...s, yer: 1 + sirali.findIndex((x) => !fark(x, s)) }));
  }

  ekranDurumu() {
    return {
      ...this.ortakDurum(), bekletildi: this.bekletildi,
      cevaplayan: [...this.cevaplar.keys()],
      cevaplar: this.evre === 'cevap' ? [...this.cevaplar].map(([id, c]) => ({ id, secim: c.secim, puan: c.puan })) : null,
      siralama: this.evre === 'bitti' ? this.siralama() : null,
    };
  }

  oyuncuDurumu(id) {
    const c = this.cevaplar.get(id);
    const sonuc = this.evre === 'bitti' ? this.siralama().find((s) => s.id === id) : null;
    return {
      ...this.ortakDurum(),
      secim: c ? c.secim : null,
      kazanilan: this.evre === 'cevap' && c ? c.puan : 0,
      sonuc: sonuc ? { yer: sonuc.yer, puan: sonuc.puan, dogru: sonuc.dogru } : null,
    };
  }
}

module.exports = { BilgiYarismasi, soruSirala, SURE_MS, HERKES_MS, CEVAP_MS };
