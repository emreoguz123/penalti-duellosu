const crypto = require('node:crypto');
const { Tombala } = require('./tombala');
const { BilgiYarismasi } = require('./bilgi');
const { AcikArttirma } = require('./arttirma');
const { OnIpucu } = require('./ipucu');
const { Kasa } = require('./kasa');

// Karışan harfler (I/İ, O, Q, W, X) yok.
const HARFLER = 'ABCDEFGHJKLMNPRSTUVYZ';
// Her renk bir odada tek kişide olabilir; sayı en az EN_COK_OYUNCU kadar olmalı.
const RENKLER = [
  ['Kırmızı', '#ff3b30'], ['Turuncu', '#ff8a1f'], ['Sarı', '#ffd60a'], ['Limon', '#c6f432'], ['Yeşil', '#34c759'],
  ['Zümrüt', '#00a37a'], ['Nane', '#8ff0c0'], ['Turkuaz', '#19d3d3'], ['Gök mavisi', '#6cc8ff'], ['Mavi', '#2f7bff'],
  ['Lacivert', '#3a45c9'], ['Lila', '#c3a6ff'], ['Mor', '#8e44ff'], ['Eflatun', '#e05cff'], ['Fuşya', '#ff2d9b'],
  ['Pembe', '#ffa3cf'], ['Bordo', '#a3173f'], ['Şeftali', '#ffc09a'], ['Kahverengi', '#a8683a'], ['Beyaz', '#ffffff'],
].map(([ad, renk]) => ({ ad, renk }));
const EN_COK_OYUNCU = 20;
const EN_COK_ODA = 200;
const BOS_ODA_OMRU = 30 * 60 * 1000;

// "hazir: true" olan oyunlar başlatılabilir. Her adımda biri açılacak.
const OYUNLAR = [
  { id: 'tombala', ad: 'Tombala', tanim: 'Kartın telefonunda, sayılar ekranda.', hazir: true },
  { id: 'bilgi', ad: 'Bilgi Yarışması', tanim: '2026’da neler oldu? Hızlı ve doğru cevaplayan kazanır.', hazir: true },
  { id: 'arttirma', ad: 'Açık Arttırma', tanim: 'İkişer ikişer: 25 para, 16 şarkı, en iyi 8’i kapan kazanır.', hazir: true },
  { id: 'ipucu', ad: '10 İpucu', tanim: 'Ne kadar erken bilirsen o kadar çok puan.', hazir: true },
  { id: 'kasa', ad: 'Kasa', tanim: 'Zarı at, ilerle: ödül, ceza, çekiliş ve parti görevleri.', hazir: true },
];

const OYUN_SINIFLARI = { tombala: Tombala, bilgi: BilgiYarismasi, arttirma: AcikArttirma, ipucu: OnIpucu, kasa: Kasa };

// 4000 üstü kodlarda telefon kendiliğinden yeniden bağlanmaz.
const KAPAT = { BASKA_SEKME: 4001, CIKARILDI: 4002, AYRILDI: 4003 };

const yeniAnahtar = () => crypto.randomBytes(16).toString('hex');
const gonder = (ws, m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
const kucuk = (s) => s.toLocaleLowerCase('tr');

function temizAd(ad) {
  if (typeof ad !== 'string') return '';
  const duz = ad.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim();
  return [...duz].slice(0, 14).join('').trim();
}

class Odalar {
  constructor() { this.odalar = new Map(); }

  ekranBagla(ws, anahtar) {
    if (ws.oda) return null;
    let oda = typeof anahtar === 'string'
      ? [...this.odalar.values()].find((o) => o.anahtar === anahtar) : null;
    if (!oda) {
      if (this.odalar.size >= EN_COK_ODA) {
        gonder(ws, { t: 'hata', mesaj: 'Şu an yeni oda açılamıyor.' });
        return null;
      }
      oda = {
        kod: this.yeniKod(), anahtar: yeniAnahtar(), ekran: null, adres: '',
        oyun: null, aktif: null, oyuncular: new Map(), bakanlar: new Set(), sonHareket: Date.now(),
      };
      this.odalar.set(oda.kod, oda);
    }
    const eski = oda.ekran;
    oda.ekran = ws;
    ws.oda = oda;
    ws.rol = 'ekran';
    eski?.close(KAPAT.BASKA_SEKME);
    return oda;
  }

  yeniKod() {
    let kod;
    do {
      kod = Array.from({ length: 4 }, () => HARFLER[crypto.randomInt(HARFLER.length)]).join('');
    } while (this.odalar.has(kod));
    return kod;
  }

  mesaj(ws, m) {
    if (m.t === 'katil') return this.katil(ws, m);
    if (m.t === 'odaBak') return this.odaBak(ws, m);
    const { oda } = ws;
    if (!oda) return;
    oda.sonHareket = Date.now();

    if (ws.rol === 'ekran') {
      if (m.t === 'oyunSec' && !oda.aktif && OYUNLAR.some((o) => o.id === m.id)) {
        oda.oyun = m.id;
        this.yayinla(oda);
      } else if (m.t === 'baslat') {
        const Oyun = OYUN_SINIFLARI[oda.oyun];
        if (!Oyun || oda.aktif || !oda.oyuncular.size) return;
        oda.aktif = new Oyun(oda, {
          yayinla: () => this.yayinla(oda),
          puanEkle: (id, puan) => this.puanEkle(oda, id, puan),
          oyuncuyaGonder: (o) => this.oyuncuyaGonder(oda, o),
        });
        this.yayinla(oda);
      } else if (m.t === 'lobi' && oda.aktif) {
        oda.aktif.kapat();
        oda.aktif = null;
        this.yayinla(oda);
      } else if (m.t === 'oyun') {
        oda.aktif?.ekranMesaj(m);
      } else if (m.t === 'cikar') {
        this.sil(oda, oda.oyuncular.get(m.id), KAPAT.CIKARILDI);
      }
      return;
    }
    if (m.t === 'oyun') {
      oda.aktif?.oyuncuMesaj(ws.oyuncu, m);
    } else if (m.t === 'yanSon') {
      const simdi = Date.now();
      if (simdi - (ws.sonIsik || 0) < 250) return;
      ws.sonIsik = simdi;
      gonder(oda.ekran, { t: 'yanSon', id: ws.oyuncu.id });
    } else if (m.t === 'ayril') {
      this.sil(oda, ws.oyuncu, KAPAT.AYRILDI);
    }
  }

  bul(kod) { return this.odalar.get(String(kod || '').trim().toUpperCase()); }

  // Katılma formundaki telefon, dolu renkleri canlı izler.
  odaBak(ws, m) {
    if (ws.oda) return;
    ws.bakilan?.bakanlar.delete(ws);
    ws.bakilan = this.bul(m.kod);
    ws.bakilan?.bakanlar.add(ws);
    gonder(ws, { t: 'renkler', renkler: ws.bakilan ? this.renkDurumu(ws.bakilan) : null });
  }

  renkDurumu(oda) {
    const dolu = new Set([...oda.oyuncular.values()].map((o) => o.renk));
    return RENKLER.map((r) => ({ ...r, dolu: dolu.has(r.renk) }));
  }

  // Oyunlar puanı buradan ekler; puan oda kapanana kadar birikir.
  puanEkle(oda, id, puan) {
    const oyuncu = oda.oyuncular.get(id);
    if (!oyuncu) return;
    oyuncu.puan += puan;
    this.yayinla(oda);
  }

  katil(ws, m) {
    if (ws.oda) return;
    const hata = (alan, mesaj) => gonder(ws, { t: 'katilHata', alan, mesaj });
    const oda = this.bul(m.kod);
    if (!oda) return hata('kod', 'Bu kodla açık bir oda yok. Ekrandaki koda tekrar bak.');

    let oyuncu = typeof m.anahtar === 'string'
      ? [...oda.oyuncular.values()].find((o) => o.anahtar === m.anahtar) : null;
    if (!oyuncu) {
      const ad = temizAd(m.ad);
      if (!ad) return hata('ad', 'Adını yaz.');
      if ([...oda.oyuncular.values()].some((o) => kucuk(o.ad) === kucuk(ad))) {
        return hata('ad', 'Bu ad alınmış. Başka bir ad yaz.');
      }
      if (oda.oyuncular.size >= EN_COK_OYUNCU) return hata('kod', `Oda dolu (${EN_COK_OYUNCU} kişi).`);
      const renk = this.renkDurumu(oda).find((r) => r.renk === m.renk);
      if (!renk) return hata('renk', 'Bir renk seç.');
      if (renk.dolu) return hata('renk', `${renk.ad} az önce alındı. Başka bir renk seç.`);
      oyuncu = {
        id: crypto.randomUUID(), anahtar: yeniAnahtar(), ad, renk: renk.renk, puan: 0, ws: null,
      };
      oda.oyuncular.set(oyuncu.id, oyuncu);
    }
    ws.bakilan?.bakanlar.delete(ws);
    const eski = oyuncu.ws;
    oyuncu.ws = ws;
    ws.oda = oda;
    ws.oyuncu = oyuncu;
    ws.rol = 'oyuncu';
    eski?.close(KAPAT.BASKA_SEKME);
    oda.sonHareket = Date.now();
    gonder(ws, { t: 'katildin', kod: oda.kod, anahtar: oyuncu.anahtar });
    this.yayinla(oda);
  }

  sil(oda, oyuncu, neden) {
    if (!oyuncu) return;
    oda.oyuncular.delete(oyuncu.id);
    oda.aktif?.oyuncuSilindi(oyuncu.id);
    oyuncu.ws?.close(neden);
    this.yayinla(oda);
  }

  koptu(ws) {
    ws.bakilan?.bakanlar.delete(ws);
    const { oda } = ws;
    if (!oda) return;
    oda.sonHareket = Date.now();
    if (oda.ekran === ws) oda.ekran = null;
    else if (ws.oyuncu?.ws === ws) ws.oyuncu.ws = null;
    else return; // Yerine yeni bağlantı gelmiş.
    this.yayinla(oda);
  }

  // Anahtarlar sadece sahibine gider; listede asla yer almaz.
  ortakDurum(oda) {
    const oyuncular = [...oda.oyuncular.values()].map((o) => ({
      id: o.id, ad: o.ad, renk: o.renk, puan: o.puan, bagli: Boolean(o.ws), tac: oda.tacli === o.id,
    })).sort((a, b) => b.puan - a.puan); // Eşitlikte önce katılan önde kalır.
    return { t: 'durum', kod: oda.kod, oyun: oda.oyun, oyunlar: OYUNLAR, oyuncular };
  }

  oyuncuyaGonder(oda, o, ortak = this.ortakDurum(oda)) {
    gonder(o.ws, {
      ...ortak, benId: o.id, ekranBagli: Boolean(oda.ekran), aktif: oda.aktif?.oyuncuDurumu(o.id) ?? null,
    });
  }

  yayinla(oda) {
    const ortak = this.ortakDurum(oda);
    gonder(oda.ekran, {
      ...ortak, anahtar: oda.anahtar, adres: oda.adres, aktif: oda.aktif?.ekranDurumu() ?? null,
    });
    for (const o of oda.oyuncular.values()) {
      this.oyuncuyaGonder(oda, o, ortak);
    }
    const renkler = this.renkDurumu(oda);
    for (const ws of oda.bakanlar) gonder(ws, { t: 'renkler', renkler });
  }

  temizle(simdi = Date.now()) {
    for (const oda of this.odalar.values()) {
      const bos = !oda.ekran && [...oda.oyuncular.values()].every((o) => !o.ws);
      if (bos && simdi - oda.sonHareket > BOS_ODA_OMRU) {
        oda.aktif?.kapat();
        this.odalar.delete(oda.kod);
      }
    }
  }
}

module.exports = { Odalar, OYUNLAR, RENKLER, KAPAT, BOS_ODA_OMRU };
