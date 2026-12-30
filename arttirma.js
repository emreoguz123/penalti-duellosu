const { randomInt } = require('node:crypto');
const KATEGORILER = require('./urunler');
const { sarkiGetir } = require('./sarkilar');

const PARA = 25;
const URUN_SAYISI = 16;
const EN_COK_URUN = 8; // Kişi başı. İki kişi × 8 = 16, yani her ürün birine gider.
const TANITIM_MS = 5000;
const SIRA_MS = 20000; // Süresi dolan ürünü bırakmış, açılışta ise 1 para vermiş sayılır.
const SATILDI_MS = 2500;
const SARKI_MS = 30000; // Tanıtım kaydının uzunluğu. Satılan şarkı bitmeden sıradakine geçilmez.
const OY_MS = 25000;
const SONUC_MS = 12000;
const MAC_PUANI = 50;
const SAMPIYON_PUANI = 50;

function karistir(dizi) {
  for (let i = dizi.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [dizi[i], dizi[j]] = [dizi[j], dizi[i]];
  }
  return dizi;
}

// Eleme fikstürü: kazanan üst tura çıkar. Sayı 2, 4, 8, 16… değilse bazıları ilk turu maçsız geçer.
function fiksturKur(idler) {
  const sirali = karistir([...idler]);
  let macSayisi = 1;
  while (macSayisi * 2 < sirali.length) macSayisi *= 2;
  const turlar = [Array.from({ length: macSayisi }, (_, i) => ({ a: sirali[i], b: sirali[macSayisi + i] ?? null, kazanan: null, bitti: false }))];
  while (turlar.at(-1).length > 1) {
    turlar.push(Array.from({ length: turlar.at(-1).length / 2 }, () => ({ a: null, b: null, kazanan: null, bitti: false })));
  }
  return turlar;
}

class AcikArttirma {
  static sarkiGetir = sarkiGetir; // Testler internete çıkmasın diye değiştirilebilir.

  constructor(oda, { yayinla }) {
    this.oda = oda;
    this.yayinla = yayinla;
    oda.gecenKategoriler ??= new Set();
    this.yeniTurnuva();
  }

  yeniTurnuva() {
    clearTimeout(this.zamanlayici);
    // bekleme → fikstur → tanitim → (teklif → satildi) × 16 → oylama → sonuc → fikstur … → bitti (→ konser → bitti)
    this.evre = 'bekleme';
    this.turlar = [];
    this.mac = null; // Oynanan maç
    this.kisiler = new Map(); // id → { ad, renk }: odadan çıkan da fikstürde görünür.
    this.sampiyon = null;
    this.sonListe = []; // Son maçı kazananın şarkıları; konserde bunlar çalar.
  }

  kapat() { clearTimeout(this.zamanlayici); this.evre = 'kapali'; }
  sonra(ms, is) {
    clearTimeout(this.zamanlayici);
    this.sure = ms;
    this.bitis = Date.now() + ms;
    this.zamanlayici = setTimeout(is, ms);
  }
  var(id) { return id !== null && this.oda.oyuncular.has(id); }

  ekranMesaj(m) {
    if (m.e === 'kura' && this.evre === 'bekleme' && this.oda.oyuncular.size >= 2) this.kuraCek();
    else if (m.e === 'kategori' && this.evre === 'fikstur' && KATEGORILER.some((k) => k.id === m.id)) {
      this.kategori = KATEGORILER.find((k) => k.id === m.id);
      this.hazirsaBaslat();
    } else if (m.e === 'macBaslat' && this.evre === 'fikstur' && this.kategori) this.maciBaslat();
    else if (m.e === 'gec' && this.evre === 'satildi' && m.urun === this.urunNo) this.sonrakiUrun();
    else if (m.e === 'devam' && this.evre === 'sonuc') this.fikstureDon();
    else if (m.e === 'konser' && this.evre === 'bitti' && this.sampiyon && this.sonListe.length) this.konserSarkisi(0);
    else if (m.e === 'gec' && this.evre === 'konser' && m.urun === this.konserNo) this.konserSarkisi(this.konserNo + 1);
    else if (m.e === 'konserBitir' && this.evre === 'konser') this.konseriBitir();
    else if (m.e === 'yeniTurnuva' && this.evre === 'bitti') this.yeniTurnuva();
    else return;
    this.yayinla();
  }

  oyuncuMesaj(oyuncu, m) {
    const { id } = oyuncu;
    if (m.e === 'hazir' && this.evre === 'fikstur' && this.taraf(id)) {
      this.hazirlar.add(id);
      this.hazirsaBaslat();
    } else if (m.e === 'teklif' && this.evre === 'teklif' && this.siradaki === id) {
      // urun: geç gelen dokunuş sonraki ürüne sayılmasın.
      if (m.urun !== this.urunNo || !Number.isInteger(m.miktar) || m.miktar < this.enAz() || m.miktar > this.enCok()) return;
      this.teklifVer(m.miktar);
    } else if (m.e === 'birak' && this.evre === 'teklif' && this.siradaki === id && m.urun === this.urunNo && !this.acilisZorunlu()) {
      this.birak();
    } else if (m.e === 'oy' && this.evre === 'oylama' && !this.taraf(id) && !this.oylar.has(id) && this.taraf(m.kime)) {
      this.oylar.set(id, m.kime);
      this.oylarTamamMi();
    } else return;
    this.yayinla();
  }

  // İki yarışmacı da hazırsa ve kategori seçildiyse maç kendiliğinden başlar.
  hazirsaBaslat() { if (this.kategori && this.hazirlar.size === 2) this.maciBaslat(); }

  // --- Fikstür ---

  kuraCek() {
    for (const o of this.oda.oyuncular.values()) this.kisiler.set(o.id, { ad: o.ad, renk: o.renk });
    this.turlar = fiksturKur(this.kisiler.keys());
    // İlk turda rakibi olmayanlar hemen üst tura yazılır.
    this.turlar[0].forEach((m, i) => { if (m.b === null) this.maciBitir(0, i, m.a); });
    this.siradakiMac();
  }

  // Rakipsiz kalanları üst tura taşır, oynanacak ilk maçta durur.
  siradakiMac() {
    clearTimeout(this.zamanlayici);
    this.taraflar = null;
    this.kategori = null; // Her maçtan önce büyük ekrandan seçilir.
    this.hazirlar = new Set();
    for (const [t, tur] of this.turlar.entries()) {
      for (const [i, mac] of tur.entries()) {
        if (mac.bitti) continue;
        if (this.var(mac.a) && this.var(mac.b)) {
          this.mac = mac;
          this.evre = 'fikstur';
          this.taraflar = [mac.a, mac.b].map((id) => ({ id, para: PARA, urunler: [] }));
          return;
        }
        this.maciBitir(t, i, [mac.a, mac.b].find((id) => this.var(id)) ?? null);
      }
    }
    this.mac = null;
    this.sampiyon = this.turlar.at(-1)[0].kazanan;
    this.puanVer(this.sampiyon, SAMPIYON_PUANI);
    if (this.sampiyon) this.oda.tacli = this.sampiyon; // Taç, yeni şampiyona kadar kalır.
    this.evre = 'bitti';
  }

  maciBitir(t, i, kazanan) {
    Object.assign(this.turlar[t][i], { kazanan, bitti: true });
    const ust = this.turlar[t + 1]?.[i >> 1];
    if (ust) ust[i % 2 ? 'b' : 'a'] = kazanan;
  }

  puanVer(id, puan) {
    const o = this.oda.oyuncular.get(id);
    if (o) o.puan += puan;
  }

  taraf(id) { return this.taraflar?.find((t) => t.id === id); }
  rakip(id) { return this.taraflar.find((t) => t.id !== id); }

  // --- Maç ---

  maciBaslat() {
    const { gecenKategoriler } = this.oda;
    if (gecenKategoriler.size >= KATEGORILER.length) gecenKategoriler.clear(); // Yalnızca “oynandı” işareti için.
    gecenKategoriler.add(this.kategori.id);
    this.urunler = karistir(this.kategori.urunler.map((u) => ({ ...u }))).slice(0, URUN_SAYISI);
    this.sarkiyiHazirla(0);
    this.urunNo = -1;
    this.baslayan = randomInt(2);
    this.oylar = new Map();
    this.sonuc = null;
    this.evre = 'tanitim';
    this.sonra(TANITIM_MS, () => { this.sonrakiUrun(); this.yayinla(); });
  }

  // Şarkı, sırası gelmeden bir ürün önce sorulur; geç gelirse ekrandaki ürüne sonradan eklenir.
  async sarkiyiHazirla(no) {
    const urun = this.urunler[no];
    if (!urun?.sarki) return;
    Object.assign(urun, await AcikArttirma.sarkiGetir(urun.sarki));
    if (!['teklif', 'satildi'].includes(this.evre) || this.urunler[this.urunNo] !== urun) return;
    this.sarkiBasladi();
    if (this.evre === 'satildi') this.satildiBekle();
    this.yayinla();
  }

  sarkiBasladi() { this.sarkiBitis = this.urunler[this.urunNo]?.ses ? Date.now() + SARKI_MS : 0; }

  satildiBekle() {
    this.sonra(Math.max(SATILDI_MS, this.sarkiBitis - Date.now()), () => { this.sonrakiUrun(); this.yayinla(); });
  }

  sonrakiUrun() {
    this.urunNo++;
    this.sarkiyiHazirla(this.urunNo + 1);
    if (this.urunNo >= URUN_SAYISI) { this.oylamayiBaslat(); return; }
    this.sarkiBasladi();
    this.teklif = 0;
    this.teklifEden = null;
    this.satis = null;
    const [a, b] = this.taraflar;
    // Bir taraf 8 ürünü doldurduysa kalanlar bedava diğerine gider.
    if (a.urunler.length >= EN_COK_URUN || b.urunler.length >= EN_COK_URUN) {
      this.sat(a.urunler.length >= EN_COK_URUN ? b : a, 0);
      return;
    }
    // Her üründe diğer taraf başlar; parası biten başlayamaz, seçim parası olanındır.
    let ilk = this.taraflar[(this.baslayan + this.urunNo) % 2];
    if (!ilk.para && this.rakip(ilk.id).para) ilk = this.rakip(ilk.id);
    this.evre = 'teklif';
    this.sirayiVer(ilk.id);
  }

  sirayiVer(id) {
    this.siradaki = id;
    this.sonra(SIRA_MS, () => {
      if (this.acilisZorunlu()) this.teklifVer(this.enAz());
      else this.birak();
      this.yayinla();
    });
  }

  // Ürünü açan en az 1 para vermek zorunda, pas geçemez. Rakibin parası bittiyse zorunluluk kalkar:
  // parası olan her ürünü alır ya da bırakır.
  acilisZorunlu() { return this.teklifEden === null && this.taraflar.every((t) => t.para); }

  // İkisinin de parası bittiyse sırası gelen, ürünü 0'a alır ya da bırakır.
  enAz() { return this.taraflar.some((t) => t.para) ? this.teklif + 1 : 0; }
  // Rakibin parasının bir fazlası her zaman yeter.
  enCok() { return Math.min(this.taraf(this.siradaki).para, this.rakip(this.siradaki).para + 1); }

  teklifVer(miktar) {
    const rakip = this.rakip(this.siradaki);
    this.teklif = miktar;
    this.teklifEden = this.siradaki;
    if (rakip.para > miktar) this.sirayiVer(rakip.id);
    else this.sat(this.taraf(this.siradaki), miktar);
  }

  // Bırakılan ürün, rakibin son teklifiyle (teklif yoksa bedava) rakibe gider.
  birak() { this.sat(this.rakip(this.siradaki), this.teklif); }

  sat(alan, fiyat) {
    alan.para -= fiyat;
    const { resim, ad, kim, kapak, sarki } = this.urunler[this.urunNo];
    alan.urunler.push({ resim, ad, kim, kapak, sarki, fiyat });
    this.satis = { kim: alan.id, fiyat };
    this.siradaki = null;
    this.evre = 'satildi';
    this.satildiBekle();
  }

  // --- Oylama ---

  secmenler() { return [...this.oda.oyuncular.values()].filter((o) => o.ws && !this.taraf(o.id)); }

  oylamayiBaslat() {
    if (!this.secmenler().length) { this.sonucuAcikla(); return; }
    this.evre = 'oylama';
    this.sonra(OY_MS, () => { this.sonucuAcikla(); this.yayinla(); });
  }

  oylarTamamMi() {
    if (this.evre === 'oylama' && this.secmenler().every((o) => this.oylar.has(o.id))) {
      clearTimeout(this.zamanlayici);
      const kalan = Math.max(0, this.bitis - Date.now());
      this.zamanlayici = setTimeout(() => { this.sonucuAcikla(); this.yayinla(); }, Math.min(1000, kalan));
    }
  }

  // Önce oylar; eşitse (veya oy yoksa) kalan para, en son kura.
  sonucuAcikla(hukmen = null) {
    const ozet = this.taraflar.map((t) => ({
      id: t.id, para: t.para,
      oy: [...this.oylar.values()].filter((k) => k === t.id).length,
    }));
    const [x, y] = ozet;
    const olcut = hukmen ? 'hukmen' : ['oy', 'para'].find((o) => x[o] !== y[o]) ?? 'kura';
    let kazanan = hukmen;
    if (!hukmen) kazanan = olcut === 'kura' ? ozet[randomInt(2)].id : (x[olcut] > y[olcut] ? x : y).id;
    this.sonuc = { kazanan, olcut, ozet };
    this.puanVer(kazanan, MAC_PUANI);
    this.evre = 'sonuc';
    this.siradaki = null;
    this.sonra(SONUC_MS, () => { this.fikstureDon(); this.yayinla(); });
  }

  fikstureDon() {
    const t = this.turlar.findIndex((tur) => tur.includes(this.mac));
    this.maciBitir(t, this.turlar[t].indexOf(this.mac), this.sonuc.kazanan);
    this.sonListe = this.taraf(this.sonuc.kazanan).urunler;
    this.siradakiMac();
  }

  // --- Kazananın konseri (isteğe bağlı) ---

  // Ses bağlantıları eskidiği için her şarkı çalmadan hemen önce yeniden sorulur.
  async konserSarkisi(no) {
    if (no >= this.sonListe.length) { this.konseriBitir(); return; }
    const sarki = { ...this.sonListe[no], ses: null };
    this.evre = 'konser';
    this.konserNo = no;
    this.konserdeki = sarki;
    const sonraki = (ms) => this.sonra(ms, () => { this.konserSarkisi(no + 1); this.yayinla(); });
    sonraki(SARKI_MS);
    const bilgi = await AcikArttirma.sarkiGetir(sarki.sarki);
    if (this.evre !== 'konser' || this.konserdeki !== sarki) return;
    Object.assign(sarki, bilgi);
    sonraki(sarki.ses ? SARKI_MS : SATILDI_MS);
    this.yayinla();
  }

  konseriBitir() { clearTimeout(this.zamanlayici); this.evre = 'bitti'; }

  oyuncuSilindi(id) {
    if (this.evre === 'fikstur' && this.taraf(id)) this.siradakiMac();
    else if (['tanitim', 'teklif', 'satildi', 'oylama'].includes(this.evre)) {
      if (this.taraf(id)) this.sonucuAcikla(this.rakip(id).id);
      else { this.oylar.delete(id); this.oylarTamamMi(); }
    }
  }

  // --- Durum ---

  // Sıradaki ürünler kimseye gönderilmez.
  ortakDurum() {
    const { evre } = this;
    const konserde = evre === 'konser';
    const { resim, ad, kim, kapak } = (konserde ? this.konserdeki : this.urunler?.[this.urunNo]) ?? {};
    const macta = !['bekleme', 'fikstur', 'bitti', 'konser'].includes(evre);
    const kisi = (id) => ({ id, ...this.kisiler.get(id) });
    return {
      tur: 'arttirma', evre, kural: { para: PARA, urun: URUN_SAYISI, enCok: EN_COK_URUN },
      taraflar: this.taraflar?.map((t) => ({
        ...kisi(t.id), para: t.para,
        urunler: t.urunler,
      })) ?? null,
      kategori: macta ? { ad: this.kategori.ad, resim: this.kategori.resim, soru: this.kategori.soru } : null,
      urun: konserde || evre === 'teklif' || evre === 'satildi' ? {
        no: konserde ? this.konserNo : this.urunNo, toplam: konserde ? this.sonListe.length : URUN_SAYISI, resim, ad, kim, kapak,
      } : null,
      teklif: evre === 'teklif' ? { miktar: this.teklif, eden: this.teklifEden } : null,
      siradaki: evre === 'teklif' ? this.siradaki : null,
      satis: evre === 'satildi' ? this.satis : null,
      sonuc: evre === 'sonuc' ? this.sonuc : null,
      sampiyon: (evre === 'bitti' || konserde) && this.sampiyon ? kisi(this.sampiyon) : null,
      sure: this.sure ?? null,
      kalan: ['teklif', 'oylama'].includes(evre) ? Math.max(0, this.bitis - Date.now()) : null,
    };
  }

  ekranDurumu() {
    return {
      ...this.ortakDurum(),
      konserVar: this.evre === 'bitti' && this.sonListe.length > 0,
      ses: this.evre === 'konser' ? this.konserdeki.ses : ['teklif', 'satildi'].includes(this.evre) ? this.urunler[this.urunNo].ses ?? null : null,
      hazirlar: this.evre === 'fikstur' ? [...this.hazirlar] : [],
      kategoriler: this.evre === 'fikstur' ? KATEGORILER.map(({ id, ad, resim }) => ({
        id, ad, resim, secili: this.kategori?.id === id, oynandi: this.oda.gecenKategoriler.has(id),
      })) : null,
      oySayisi: this.evre === 'oylama' ? { veren: this.oylar.size, toplam: this.secmenler().length } : null,
      turlar: this.turlar.map((tur) => tur.map((m) => ({
        a: m.a && this.kisiler.get(m.a), b: m.b && this.kisiler.get(m.b),
        kazanan: m.kazanan === null ? null : m.kazanan === m.a ? 'a' : 'b', bitti: m.bitti, oynanan: m === this.mac,
      }))),
    };
  }

  oyuncuDurumu(id) {
    const sirada = this.evre === 'teklif' && this.siradaki === id;
    return {
      ...this.ortakDurum(),
      hazirim: this.evre === 'fikstur' && this.hazirlar.has(id),
      secenek: sirada ? { enAz: this.enAz(), enCok: this.enCok(), birakabilir: !this.acilisZorunlu() } : null,
      oyum: this.evre === 'oylama' ? this.oylar.get(id) ?? null : null,
    };
  }
}

module.exports = {
  AcikArttirma, fiksturKur, PARA, URUN_SAYISI, EN_COK_URUN, TANITIM_MS, SIRA_MS, SATILDI_MS, SARKI_MS, OY_MS, SONUC_MS, MAC_PUANI, SAMPIYON_PUANI,
};
