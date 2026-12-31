const { randomInt } = require('node:crypto');
const { KUTULAR, PARTI, SURPRIZ } = require('./kasa-icerik');

// Para yoktan var olmaz: ödül Kasadan çıkar, ceza Kasaya girer, kalan oyuncular arasında döner.
// Kasadaki para bitince ödül, kalan para kadardır. Finalde Kasada kalan da dağıtılır.
const BASLANGIC = 50;
const KASA_PAYI = 30; // Kasa, oyuncu başına bu kadarla açılır.
const GECIS = 10; // Başlangıçtan her geçişte.
const CIFT = 5; // Çift zar ödülü.
const PARTI_BEDEL = 10;
const BILET = 5;
const KATKI = 10; // Kasanın çekiliş ödülüne eklediği.
const EN_BUYUK = 100; // Çekilişte sayı 1–100.
const KASA_TAVAN = 75; // Büyük kasadan en çok bu kadar çıkar.
const GEC_KATILIM = 2; // Bu tura kadar oyuna sonradan girilebilir.

const SIRA_MS = 20000, KOPUK_MS = 2500; // Zar atmayanın yerine kendiliğinden atılır.
const ZAR_MS = 1900, ADIM_MS = 280, VARIS_MS = 450;
const KART_MS = 4200, KISA_MS = 2200;
const KARAR_MS = 25000, PARTI_MS = 75000, CEKILIS_MS = 30000, SONUC_MS = 8000;
const BAS_MS = 4000;

const zar = () => 1 + randomInt(6);
const sec = (dizi) => dizi[randomInt(dizi.length)];
function karistir(dizi) {
  for (let i = dizi.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [dizi[i], dizi[j]] = [dizi[j], dizi[i]];
  }
  return dizi;
}
const turSayisi = (n) => (n <= 4 ? 10 : n <= 6 ? 8 : n <= 9 ? 6 : n <= 14 ? 5 : 4);
// Kalabalıkta "herkesten al" tek seferde oyunu bitirmesin diye kişi başı azalır.
const kisiBasi = (n) => (n <= 6 ? 5 : n <= 12 ? 3 : 2);
const tl = (n) => `${n} TL`;

class Kasa {
  constructor(oda, { yayinla }) {
    this.oda = oda;
    this.yayinla = yayinla;
    this.yeniOyun();
  }

  yeniOyun() {
    clearTimeout(this.zamanlayici);
    // hazir → (sira → zar → yuru → kart | karar | cekilis | refleks …) × sıra → final → bitti
    this.evre = 'hazir';
    this.kisiler = new Map(); // id → { id, ad, renk, para, konum, kalkan, bekle }
    this.sira = []; // Oynama sırası (id).
    this.siraNo = -1;
    this.raunt = 1;
    this.toplamRaunt = 0;
    this.kasa = 0;
    this.no = 0; // Her yeni adımda artar; ekranlar neyin yeni olduğunu bundan anlar.
    this.desteler = {};
    this.turTemizle();
  }

  turTemizle() {
    this.zarlar = null;
    this.yol = null;
    this.kart = null;
    this.notlar = [];
    this.farklar = new Map(); // id → bu sırada kazandığı ya da kaybettiği
    this.secim = null;
    this.cekilis = null;
    this.refleks = null;
    this.tekrar = false;
  }

  kapat() { clearTimeout(this.zamanlayici); this.evre = 'kapali'; }

  sonra(ms, is) {
    clearTimeout(this.zamanlayici);
    this.sure = ms;
    this.bitis = Date.now() + ms;
    this.siradakiIs = is;
    const calistir = () => {
      // Büyük ekran koptuysa dönene kadar bekle.
      if (!this.oda.ekran) { this.zamanlayici = setTimeout(calistir, 1000); return; }
      is();
      this.yayinla();
    };
    this.zamanlayici = setTimeout(calistir, ms);
  }

  adim(evre, ms, is) {
    this.evre = evre;
    this.no++;
    this.sonra(ms, is);
  }

  get aktif() { return this.kisiler.get(this.sira[this.siraNo]); }
  bagli(id) { return Boolean(this.oda.oyuncular.get(id)?.ws); }
  digerleri() { return [...this.kisiler.values()].filter((k) => k !== this.aktif); }

  // --- Para ---
  fark(k, miktar) { k.para += miktar; this.farklar.set(k.id, (this.farklar.get(k.id) ?? 0) + miktar); }
  kasadanAl(k, istenen) {
    const miktar = Math.min(istenen, this.kasa);
    this.kasa -= miktar;
    this.fark(k, miktar);
    return miktar;
  }
  kasayaOde(k, istenen) {
    const miktar = Math.min(istenen, k.para);
    this.kasa += miktar;
    this.fark(k, -miktar);
    return miktar;
  }
  aktar(kimden, kime, istenen) {
    const miktar = Math.min(istenen, kimden.para);
    this.fark(kimden, -miktar);
    this.fark(kime, miktar);
    return miktar;
  }
  // Nazar boncuğu para cezasını bir kez engeller.
  korundu(k) {
    if (!k.kalkan) return false;
    k.kalkan = false;
    this.notlar.push(`🧿 ${k.ad} nazar boncuğuyla korundu!`);
    return true;
  }

  // --- Mesajlar ---
  ekranMesaj(m) {
    if (m.e === 'basla' && this.evre === 'hazir') { if (!this.basla()) return; }
    else if (m.e === 'yeniOyun' && this.evre === 'bitti') this.yeniOyun();
    else if (m.e === 'gec' && m.no === this.no && !['hazir', 'bitti', 'zar', 'yuru'].includes(this.evre)) {
      clearTimeout(this.zamanlayici);
      this.siradakiIs();
    } else if (m.e === 'final' && !['hazir', 'bitti', 'final', 'finalSonuc'].includes(this.evre)) {
      this.cekilisIade();
      this.finalAc();
    } else return;
    this.yayinla();
  }

  oyuncuMesaj(oyuncu, m) {
    const k = this.kisiler.get(oyuncu.id);
    if (!k) return;
    if (m.e === 'zar') {
      if (this.evre !== 'sira' || k !== this.aktif) return;
      this.zarAt();
    } else if (m.e === 'sec') {
      if (this.evre !== 'karar' || k !== this.aktif || m.no !== this.no) return;
      const s = this.secim.secenekler.find((x) => x.id === m.secim && !x.kapali);
      if (!s) return;
      this.karariIsle(s.id);
    } else if (m.e === 'cekilis') {
      if (!this.cekilisCevabi(k, m)) return;
    } else if (m.e === 'bas') {
      if (this.evre !== 'refleks' || this.refleks.erken.has(k.id) || this.refleks.basan.has(k.id)) return;
      if (this.refleks.basla) this.refleks.basan.set(k.id, Date.now() - this.refleks.basla);
      else this.refleks.erken.add(k.id);
      this.refleksBittiMi();
    } else return;
    this.yayinla();
  }

  oyuncuSilindi(id) {
    const k = this.kisiler.get(id);
    if (!k || this.evre === 'bitti') return;
    const sirasiydi = this.aktif === k;
    this.kasa += k.para; // Giden, parasını Kasaya bırakır.
    const yer = this.sira.indexOf(id);
    this.kisiler.delete(id);
    this.sira.splice(yer, 1);
    if (yer <= this.siraNo) this.siraNo--;
    this.cekilis?.cevaplar.delete(id);
    this.refleks?.basan.delete(id);
    this.refleks?.erken.delete(id);
    if (this.secim) this.secim.secenekler = this.secim.secenekler.filter((s) => s.id !== id);
    if (this.kisiler.size < 2) {
      if (!this.kisiler.size) return this.yeniOyun();
      if (!['final', 'finalSonuc'].includes(this.evre)) { this.cekilisIade(); return this.finalAc(); }
    }
    if (this.evre === 'cekilis' || this.evre === 'final') this.cekilisBittiMi();
    else if (this.evre === 'refleks') this.refleksBittiMi();
    else if (sirasiydi && this.evre !== 'finalSonuc') this.siradaki();
    else if (this.evre === 'karar' && !this.secim.secenekler.length) this.siradaki();
  }

  // --- Sıra ---
  basla() {
    if (this.oda.oyuncular.size < 2) return false;
    this.toplamRaunt = turSayisi(this.oda.oyuncular.size);
    for (const o of karistir([...this.oda.oyuncular.values()])) this.ekle(o);
    this.siradaki();
    return true;
  }

  ekle(o) {
    this.kisiler.set(o.id, { id: o.id, ad: o.ad, renk: o.renk, para: BASLANGIC, konum: 0, kalkan: false, bekle: false });
    this.sira.push(o.id);
    this.kasa += KASA_PAYI;
  }

  siradaki() {
    this.turTemizle();
    if (this.raunt <= GEC_KATILIM) {
      for (const o of this.oda.oyuncular.values()) if (!this.kisiler.has(o.id)) this.ekle(o);
    }
    if (++this.siraNo >= this.sira.length) { this.siraNo = 0; this.raunt++; }
    if (this.raunt > this.toplamRaunt) return this.finalAc();
    const k = this.aktif;
    if (k.bekle) {
      k.bekle = false;
      return this.kartGoster({ resim: '⛄', ad: 'Karda bekliyor', metin: `${k.ad} bu tur zar atamıyor.`, ton: 'notr' }, KISA_MS);
    }
    this.zarBekle();
  }

  zarBekle() { this.adim('sira', this.bagli(this.aktif.id) ? SIRA_MS : KOPUK_MS, () => this.zarAt()); }

  zarAt() {
    this.zarlar = [zar(), zar()];
    this.adim('zar', ZAR_MS, () => {
      const [a, b] = this.zarlar;
      if (a === b) {
        const m = this.kasadanAl(this.aktif, CIFT);
        if (m) this.notlar.push(`Çift attı: +${tl(m)}`);
      }
      this.yuru(a + b);
    });
  }

  yuru(adim, isinlan = false) {
    const k = this.aktif;
    const N = KUTULAR.length;
    const yon = Math.sign(adim);
    this.yol = isinlan ? [0] : Array.from({ length: Math.abs(adim) }, (_, i) => (((k.konum + yon * (i + 1)) % N) + N) % N);
    const gecti = yon > 0 && this.yol.includes(0);
    k.konum = this.yol[this.yol.length - 1];
    this.kart = null;
    this.adim('yuru', this.yol.length * ADIM_MS + VARIS_MS, () => {
      if (gecti) {
        const m = this.kasadanAl(k, GECIS);
        if (m) this.notlar.push(`Başlangıçtan geçti: +${tl(m)}`);
      }
      this.kutuyaGel();
    });
  }

  kartGoster(kart, ms = KART_MS, is = () => this.sonrakineGec()) {
    this.kart = kart;
    this.secim = null;
    this.adim('kart', ms, is);
  }

  sonrakineGec() {
    if (!this.tekrar) return this.siradaki();
    this.turTemizle();
    this.zarBekle();
  }

  // Karar yalnızca sırası gelenin telefonunda çıkar. Süre dolarsa varsayılan seçilir.
  karar(kart, secenekler, varsayilan, isle, ms = KARAR_MS) {
    this.kart = kart;
    this.secim = { secenekler, varsayilan, isle };
    this.adim('karar', this.bagli(this.aktif.id) ? ms : KOPUK_MS, () => {
      const v = typeof varsayilan === 'function' ? varsayilan() : varsayilan;
      this.karariIsle(v);
    });
  }
  karariIsle(id) {
    clearTimeout(this.zamanlayici);
    const { isle } = this.secim;
    this.secim = null;
    isle(id);
  }

  // --- Kutular ---
  kutuyaGel() {
    const k = this.aktif;
    const kutu = KUTULAR[k.konum];
    const { resim, ad } = kutu;
    const n = this.kisiler.size;
    const pay = kisiBasi(n);
    switch (kutu.tip) {
      case 'basla':
        return this.kartGoster({ resim, ad: 'Başlangıç', metin: 'Burası güvenli. Bir şey olmadı.', ton: 'iyi' }, KISA_MS);
      case 'para': return this.paraKarti(k, kutu.miktar, { resim, ad });
      case 'adim':
        return this.kartGoster({ resim, ad, metin: kutu.adim > 0 ? `${kutu.adim} kutu ileri kayıyorsun!` : `${-kutu.adim} kutu geri kaydın!`, ton: 'notr' }, KISA_MS, () => this.yuru(kutu.adim));
      case 'bekle':
        k.bekle = true;
        return this.kartGoster({ resim, ad, metin: 'Bir sonraki turda zar atamazsın.', ton: 'kotu' });
      case 'herkesten': {
        let toplam = 0;
        for (const d of this.digerleri()) toplam += this.aktar(d, k, pay);
        return this.kartGoster({ resim, ad, metin: `Herkesten ${tl(pay)} aldın.`, tutar: toplam, ton: 'iyi' });
      }
      case 'herkese': {
        const kisi = Math.min(pay, Math.floor(k.para / (n - 1)));
        for (const d of this.digerleri()) this.aktar(k, d, kisi);
        return this.kartGoster({ resim, ad, metin: kisi ? `Bu tur senden: herkese ${tl(kisi)} verdin.` : 'Ismarlayacak paran yok, bu seferlik geç.', tutar: -kisi * (n - 1), ton: 'kotu' });
      }
      case 'parti': return this.partiGorevi(resim, true);
      case 'surpriz': return this.surpriz();
      case 'kasa': return this.kasaSec({ resim, ad });
      case 'bahis': return this.bahis({ resim, ad });
      case 'soygun': return this.soygun({ resim, ad });
      case 'duello': return this.duello({ resim, ad });
      case 'cekilis': return this.cekilisAc();
      case 'refleks': return this.refleksAc();
      default: throw new Error(`Bilinmeyen kutu: ${kutu.tip}`);
    }
  }

  paraKarti(k, miktar, kart) {
    if (miktar > 0) {
      const m = this.kasadanAl(k, miktar);
      const metin = m === miktar ? kart.metin ?? 'Kasadan sana!' : m ? `Kasada ancak ${tl(m)} vardı, hepsi senin.` : 'Kasa bomboş! Bir şey alamadın.';
      return this.kartGoster({ ...kart, metin, tutar: m, ton: 'iyi' });
    }
    if (this.korundu(k)) return this.kartGoster({ ...kart, metin: 'Ama ödemedin!', tutar: 0, ton: 'iyi' });
    const m = this.kasayaOde(k, -miktar);
    const metin = m === -miktar ? kart.metin ?? 'Kasaya ödedin.' : m ? `Cebinde ${tl(m)} vardı, hepsi gitti.` : 'Cebin boş, ödeyecek bir şey yok.';
    return this.kartGoster({ ...kart, metin, tutar: -m, ton: 'kotu' });
  }

  deste(ad, kartlar) {
    if (!this.desteler[ad]?.length) this.desteler[ad] = karistir([...kartlar]);
    return this.desteler[ad].pop();
  }

  partiGorevi(resim, degisir) {
    const k = this.aktif;
    const gorev = this.deste('parti', PARTI);
    const secenekler = [{ id: 'yaptim', ad: 'Yaptım!', ton: 'iyi' }];
    if (degisir) secenekler.push({ id: 'baska', ad: 'Başka görev ver (1 hak)' });
    secenekler.push({ id: 'ode', ad: `Yapmam, ${tl(PARTI_BEDEL)} öderim`, kapali: k.para < PARTI_BEDEL });
    this.karar({ resim, ad: 'Parti görevi', metin: gorev, ton: 'parti' }, secenekler, 'yaptim', (id) => {
      if (id === 'baska') return this.partiGorevi(resim, false);
      if (id === 'yaptim') return this.kartGoster({ resim: '👏', ad: 'Helal olsun!', metin: `${k.ad} görevi yaptı.`, ton: 'iyi' }, KISA_MS);
      const m = this.kasayaOde(k, PARTI_BEDEL);
      return this.kartGoster({ resim: '🙈', ad: 'Kaçtı!', metin: `${k.ad} yapmadı, Kasaya ödedi.`, tutar: -m, ton: 'kotu' }, KISA_MS);
    }, PARTI_MS);
  }

  surpriz() {
    const k = this.aktif;
    const s = this.deste('surpriz', SURPRIZ);
    const { resim, ad, metin } = s;
    const kart = { resim, ad, metin, ton: 'notr' };
    const hepsi = [...this.kisiler.values()];
    switch (s.is) {
      case 'para': return this.paraKarti(k, s.miktar, { resim, ad, metin });
      case 'robin': {
        const sirali = hepsi.sort((a, b) => b.para - a.para);
        const [zengin, fakir] = [sirali[0], sirali[sirali.length - 1]];
        if (zengin.para === fakir.para) return this.kartGoster({ ...kart, metin: 'Herkes eşit, Robin Hood eli boş döndü.' });
        const m = this.aktar(zengin, fakir, 10);
        return this.kartGoster({ ...kart, metin: `En zengin ${zengin.ad}, en fakir ${fakir.ad}. ${tl(m)} el değiştirdi.` });
      }
      case 'zam': for (const x of hepsi) this.kasayaOde(x, 3); return this.kartGoster({ ...kart, ton: 'kotu' });
      case 'dagit': {
        const kisi = Math.min(3, Math.floor(this.kasa / hepsi.length));
        for (const x of hepsi) this.kasadanAl(x, kisi);
        return this.kartGoster({ ...kart, metin: kisi ? `Kasa herkese ${tl(kisi)} dağıttı.` : 'Kasada dağıtacak para yok!', ton: 'iyi' });
      }
      case 'adim': return this.kartGoster(kart, KART_MS, () => this.yuru(s.adim));
      case 'basla': return this.kartGoster(kart, KART_MS, () => this.yuru(1, true));
      case 'kalkan': k.kalkan = true; return this.kartGoster({ ...kart, ton: 'iyi' });
      case 'tekrar': this.tekrar = true; return this.kartGoster({ ...kart, ton: 'iyi' }, KISA_MS);
      default: throw new Error(`Bilinmeyen sürpriz: ${s.is}`);
    }
  }

  kasaSec({ resim, ad }) {
    const k = this.aktif;
    const buyuk = Math.min(KASA_TAVAN, Math.ceil(this.kasa / 2));
    const icler = karistir(['buyuk', 'kucuk', 'alarm']);
    const metin = `Birinde Kasanın yarısı (${tl(buyuk)}), birinde ${tl(5)}, birinde alarm var: ${tl(10)} ceza!`;
    this.karar({ resim, ad, metin, ton: 'kasa', kasalar: [null, null, null] },
      [0, 1, 2].map((i) => ({ id: String(i), ad: `${i + 1}. kasa` })), () => String(randomInt(3)), (id) => {
        const cikan = icler[Number(id)];
        const kart = { resim, ton: cikan === 'alarm' ? 'kotu' : 'iyi', kasalar: icler, secilen: Number(id) };
        if (cikan === 'alarm') {
          const m = this.korundu(k) ? 0 : this.kasayaOde(k, 10);
          return this.kartGoster({ ...kart, ad: 'ALARM!', metin: `${id * 1 + 1}. kasada alarm vardı.`, tutar: -m });
        }
        const m = this.kasadanAl(k, cikan === 'buyuk' ? buyuk : 5);
        return this.kartGoster({ ...kart, ad: cikan === 'buyuk' ? 'KASAYI KIRDIN!' : 'Bozuk para', metin: cikan === 'buyuk' ? 'Paranın yarısı senin!' : 'Küçük kasa çıktı.', tutar: m });
      });
  }

  bahis({ resim, ad }) {
    const k = this.aktif;
    const bahis = Math.min(10, k.para, this.kasa);
    if (!bahis) return this.kartGoster({ resim, ad, metin: k.para ? 'Kasada para yok, bahis kapalı.' : 'Bahis için paran yok.', ton: 'notr' }, KISA_MS);
    this.karar({ resim, ad, metin: `${tl(bahis)} koy, bir zar atılsın. Bilirsen ${tl(bahis)} kazanır, bilemezsen kaybedersin.`, ton: 'notr' },
      [{ id: 'tek', ad: 'Tek (1, 3, 5)' }, { id: 'cift', ad: 'Çift (2, 4, 6)' }, { id: 'yok', ad: 'Oynamam' }], 'yok', (id) => {
        if (id === 'yok') return this.kartGoster({ resim, ad, metin: `${k.ad} riske girmedi.`, ton: 'notr' }, KISA_MS);
        const z = zar();
        const bildi = (z % 2 ? 'tek' : 'cift') === id;
        const m = bildi ? this.kasadanAl(k, bahis) : -this.kasayaOde(k, bahis);
        return this.kartGoster({ ad: bildi ? 'Bildin!' : 'Bilemedin!', metin: `${id === 'tek' ? 'Tek' : 'Çift'} dedin, ${z} geldi.`, zarlar: [z], tutar: m, ton: bildi ? 'iyi' : 'kotu' });
      });
  }

  // Rakip seçme listesi: en zengin üstte.
  rakipSecenekleri(uygun) {
    return this.digerleri().filter(uygun).sort((a, b) => b.para - a.para)
      .map((d) => ({ id: d.id, ad: d.ad, alt: tl(d.para), renk: d.renk }));
  }
  rastgeleRakip = () => sec(this.secim.secenekler).id;

  soygun({ resim, ad }) {
    const k = this.aktif;
    const secenekler = this.rakipSecenekleri((d) => d.para > 0);
    if (!secenekler.length) return this.kartGoster({ resim, ad, metin: 'Kimsede çalınacak para yok!', ton: 'notr' }, KISA_MS);
    this.karar({ resim, ad, metin: 'Kimden 10 TL çalacaksın?', ton: 'notr' }, secenekler, this.rastgeleRakip, (id) => {
      const kurban = this.kisiler.get(id);
      if (this.korundu(kurban)) return this.kartGoster({ resim, ad: 'Eli boş döndü', metin: `${kurban.ad} korunuyordu.`, ton: 'kotu' });
      const m = this.aktar(kurban, k, 10);
      return this.kartGoster({ resim, ad: 'Soygun!', metin: `${k.ad} ${tl(m)} çaldı. Kurban: ${kurban.ad}`, tutar: m, ton: 'iyi' });
    });
  }

  duello({ resim, ad }) {
    const k = this.aktif;
    const secenekler = this.rakipSecenekleri(() => true);
    this.karar({ resim, ad, metin: 'Rakibini seç. Büyük atan küçük atandan 10 TL alır.', ton: 'notr' }, secenekler, this.rastgeleRakip, (id) => {
      const rakip = this.kisiler.get(id);
      let a, b;
      do { a = zar(); b = zar(); } while (a === b);
      const [kazanan, kaybeden] = a > b ? [k, rakip] : [rakip, k];
      const m = this.aktar(kaybeden, kazanan, 10);
      return this.kartGoster({
        ad: `${kazanan.ad} kazandı!`, metin: m ? `${kaybeden.ad} ${tl(m)} verdi.` : `${kaybeden.ad} parasız, bir şey veremedi.`,
        zarlar: [a, b], isimler: [k.ad, rakip.ad], ton: kazanan === k ? 'iyi' : 'kotu',
      }, KART_MS + 1500);
    });
  }

  // --- Çekiliş: Kasa 1–100 arası bir sayı tutar, en yakın tahmin kazanır. Tutulan sayı bitene kadar gönderilmez. ---
  cekilisAc() {
    const katki = Math.min(KATKI, this.kasa);
    this.kasa -= katki;
    this.cekilis = { sayi: 1 + randomInt(EN_BUYUK), odul: katki, katki, cevaplar: new Map(), bedel: BILET };
    this.kart = { resim: '🎟️', ad: 'Çekiliş!', metin: `Kasa 1 ile ${EN_BUYUK} arasında bir sayı tuttu. En yakın tahmin ödülü alır.`, ton: 'parti' };
    this.adim('cekilis', CEKILIS_MS, () => this.cekilisSonuc());
    this.cekilisBittiMi();
  }

  finalAc() {
    this.turTemizle();
    this.cekilis = { sayi: 1 + randomInt(EN_BUYUK), odul: this.kasa, katki: 0, cevaplar: new Map(), bedel: 0 };
    this.kart = { resim: '🔐', ad: 'SON KASA', metin: `Kasada kalan para dağılıyor! 1 ile ${EN_BUYUK} arasında tuttuğum sayıya en yakın olanlar paylaşır.`, ton: 'parti' };
    this.adim('final', CEKILIS_MS, () => this.finalSonuc());
  }

  katilabilir(k) { return k.para >= this.cekilis.bedel; }

  cekilisCevabi(k, m) {
    if (!['cekilis', 'final'].includes(this.evre) || this.cekilis.cevaplar.has(k.id) || m.no !== this.no) return false;
    if (m.sayi === null && this.evre === 'cekilis') this.cekilis.cevaplar.set(k.id, null);
    else {
      if (!Number.isInteger(m.sayi) || m.sayi < 1 || m.sayi > EN_BUYUK || !this.katilabilir(k)) return false;
      this.fark(k, -this.cekilis.bedel);
      this.cekilis.odul += this.cekilis.bedel;
      this.cekilis.cevaplar.set(k.id, m.sayi);
    }
    this.cekilisBittiMi();
    return true;
  }

  cekilisBittiMi() {
    const bekleyen = [...this.kisiler.values()].some((k) => this.bagli(k.id) && this.katilabilir(k) && !this.cekilis.cevaplar.has(k.id));
    if (!bekleyen) this.sonra(700, () => (this.evre === 'final' ? this.finalSonuc() : this.cekilisSonuc()));
  }

  // Oyun yarıda finale geçerse açık çekilişin parası geri döner.
  cekilisIade() {
    if (this.evre !== 'cekilis') return;
    for (const [id, sayi] of this.cekilis.cevaplar) if (sayi !== null) { this.fark(this.kisiler.get(id), BILET); this.cekilis.odul -= BILET; }
    this.kasa += this.cekilis.odul;
    this.cekilis = null;
  }

  // Tahminler sayıya yakınlığa göre; eşit uzaklıktakiler aynı grupta.
  yakinlik() {
    const { sayi, cevaplar } = this.cekilis;
    const liste = [...cevaplar].filter(([, t]) => t !== null)
      .map(([id, t]) => ({ id, tahmin: t, uzak: Math.abs(t - sayi), kazanc: 0 })).sort((a, b) => a.uzak - b.uzak);
    return liste;
  }

  cekilisSonuc() {
    const c = this.cekilis;
    const liste = this.yakinlik();
    const kazananlar = liste.filter((x) => x.uzak === liste[0].uzak);
    let metin = 'Kimse katılmadı, ödül Kasada kaldı.';
    if (kazananlar.length) {
      const kisi = Math.floor(c.odul / kazananlar.length);
      for (const x of kazananlar) { x.kazanc = kisi; this.fark(this.kisiler.get(x.id), kisi); }
      this.kasa += c.odul - kisi * kazananlar.length;
      metin = kazananlar.length > 1 ? `Eşit yakınlıkta ${kazananlar.length} kişi ödülü bölüştü.` : 'En yakın tahmin ödülü aldı!';
    } else this.kasa += c.odul;
    this.kartGoster({ resim: '🎟️', ad: `Tuttuğum sayı: ${c.sayi}`, metin, ton: 'iyi', liste: this.adlandir(liste) }, liste.length ? SONUC_MS : KART_MS);
    this.cekilis = null;
  }

  adlandir(liste) {
    return liste.map(({ id, ...x }) => ({ ...x, ad: this.kisiler.get(id).ad, renk: this.kisiler.get(id).renk }));
  }

  finalSonuc() {
    const c = this.cekilis;
    const liste = this.yakinlik();
    const n = this.kisiler.size;
    const paylar = n <= 3 ? [100] : n <= 6 ? [60, 40] : [50, 30, 20];
    let kalan = this.kasa;
    if (!liste.length) {
      const kisiler = [...this.kisiler.values()];
      const kisi = Math.floor(kalan / kisiler.length);
      for (const k of kisiler) kalan -= this.kasadanAl(k, kisi);
      this.kasadanAl(kisiler[0], kalan);
    } else {
      // Eşit uzaklıktakiler, tuttukları sıraların paylarını toplayıp bölüşür.
      for (let i = 0; i < liste.length && i < paylar.length;) {
        const grup = liste.filter((x) => x.uzak === liste[i].uzak);
        const yuzde = paylar.slice(i, i + grup.length).reduce((t, p) => t + p, 0);
        for (const x of grup) x.kazanc = Math.floor((this.kasa * yuzde) / 100 / grup.length);
        i += grup.length;
      }
      liste[0].kazanc += kalan - liste.reduce((t, x) => t + x.kazanc, 0); // Küsurat birinciye.
      for (const x of liste) this.kasadanAl(this.kisiler.get(x.id), x.kazanc);
    }
    this.kart = {
      resim: '🔐', ad: `Tuttuğum sayı: ${c.sayi}`, ton: 'iyi', liste: this.adlandir(liste),
      metin: liste.length ? `Son kasadaki ${tl(c.odul)} dağıtıldı.` : `Kimse sayı yazmadı, ${tl(c.odul)} herkese bölündü.`,
    };
    this.cekilis = null;
    this.adim('finalSonuc', SONUC_MS, () => this.bitir());
  }

  // Elde kalan her TL bir puandır.
  bitir() {
    this.evre = 'bitti';
    this.no++;
    for (const k of this.kisiler.values()) {
      const o = this.oda.oyuncular.get(k.id);
      if (o) o.puan += k.para;
    }
  }

  // --- Hızlı parmak ---
  refleksAc() {
    this.refleks = { basla: 0, basan: new Map(), erken: new Set() };
    this.kart = { resim: '⚡', ad: 'Hızlı parmak', metin: 'Telefonlar hazır! Düğme YEŞİL olunca bas. Erken basan yanar, en geç kalan en hızlıya 10 TL verir.', ton: 'parti' };
    this.adim('refleks', 5000 + randomInt(4000), () => {
      this.refleks.basla = Date.now();
      this.no++;
      this.sonra(BAS_MS, () => this.refleksSonuc());
      this.refleksBittiMi();
    });
  }

  refleksBittiMi() {
    const { basan, erken, basla } = this.refleks;
    const bekleyen = [...this.kisiler.values()].some((k) => this.bagli(k.id) && !basan.has(k.id) && !erken.has(k.id));
    if (!bekleyen) this.sonra(basla ? 600 : 1200, () => this.refleksSonuc());
  }

  refleksSonuc() {
    const { basan, erken } = this.refleks;
    const sirali = [...basan].sort((a, b) => a[1] - b[1]);
    const birinci = this.kisiler.get(sirali[0]?.[0]);
    if (!birinci) {
      this.kartGoster({ resim: '⚡', ad: 'Kazanan yok', metin: erken.size ? 'Herkes erken bastı!' : 'Kimse basmadı!', ton: 'notr' });
      return;
    }
    const basmayan = [...this.kisiler.values()].filter((k) => this.bagli(k.id) && !basan.has(k.id) && !erken.has(k.id));
    const sonuncu = basmayan.length ? sec(basmayan) : sirali.length > 1 ? this.kisiler.get(sirali[sirali.length - 1][0]) : null;
    let toplam = 0;
    const parca = [];
    if (sonuncu) { toplam += this.aktar(sonuncu, birinci, 10); parca.push(`En geç kalan: ${sonuncu.ad}.`); }
    const yananlar = [...erken].map((id) => this.kisiler.get(id));
    for (const k of yananlar) toplam += this.aktar(k, birinci, 5);
    if (yananlar.length) parca.push(`Erken basan: ${yananlar.map((k) => k.ad).join(', ')} (5 TL).`);
    this.kartGoster({ resim: '⚡', ad: `${birinci.ad} en hızlı!`, metin: `${(sirali[0][1] / 1000).toFixed(2).replace('.', ',')} saniye. ${parca.join(' ')}`, tutar: toplam, ton: 'iyi' }, KART_MS + 1500);
  }

  // --- Durum ---
  siralama() {
    const sirali = [...this.kisiler.values()].sort((a, b) => b.para - a.para);
    return sirali.map((k) => ({ id: k.id, ad: k.ad, renk: k.renk, para: k.para, yer: 1 + sirali.findIndex((x) => x.para === k.para) }));
  }

  ortakDurum() {
    const kalan = Math.max(0, (this.bitis ?? 0) - Date.now());
    const c = this.cekilis;
    return {
      tur: 'kasa', evre: this.evre, no: this.no, raunt: this.raunt, toplamRaunt: this.toplamRaunt, kasa: this.kasa,
      aktif: this.aktif?.id ?? null, kart: this.kart, notlar: this.notlar, sure: this.sure ?? 0, kalan,
      cekilis: c && { odul: c.odul, bedel: c.bedel, enBuyuk: EN_BUYUK, katilan: [...c.cevaplar.values()].filter((s) => s !== null).length, cevaplayan: c.cevaplar.size },
      refleks: this.refleks && { bas: Boolean(this.refleks.basla) },
      baslangic: BASLANGIC,
    };
  }

  ekranDurumu() {
    const pay = kisiBasi(this.kisiler.size || this.oda.oyuncular.size);
    return {
      ...this.ortakDurum(),
      kutular: KUTULAR.map(({ tip, resim, ad, alt, miktar }) => ({
        tip, resim, ad, miktar, alt: alt ?? (tip === 'herkesten' ? `Herkesten ${pay} al` : tip === 'herkese' ? `Herkese ${pay} ver` : tip === 'parti' ? 'Yap ya da öde' : tip === 'refleks' ? 'Herkes oynar' : tip === 'cekilis' ? 'Bilet 5 TL' : tip === 'surpriz' ? 'Kart çek' : tip === 'bahis' ? 'Bahis oyna' : ''),
      })),
      kisiler: this.sira.map((id) => {
        const { ad, renk, para, konum, kalkan, bekle } = this.kisiler.get(id);
        return { id, ad, renk, para, konum, kalkan, bekle, bagli: this.bagli(id), fark: this.farklar.get(id) ?? 0, cevapladi: Boolean(this.cekilis?.cevaplar.has(id) || this.refleks?.basan.has(id)), yandi: Boolean(this.refleks?.erken.has(id)) };
      }),
      zarlar: this.zarlar, yol: this.evre === 'yuru' ? this.yol : null, adimMs: ADIM_MS,
      secenekler: this.secim?.secenekler.length <= 3 ? this.secim.secenekler.map((s) => s.ad) : null,
      siralama: this.evre === 'bitti' ? this.siralama() : null,
    };
  }

  oyuncuDurumu(id) {
    const k = this.kisiler.get(id);
    const sirasi = k && this.aktif === k;
    const n = this.sira.length;
    const c = this.cekilis;
    return {
      ...this.ortakDurum(),
      aktifAd: this.aktif?.ad ?? null,
      ben: k ? {
        para: k.para, kalkan: k.kalkan, bekle: k.bekle, fark: this.farklar.get(id) ?? 0, kutu: KUTULAR[k.konum].ad,
        sirada: (this.sira.indexOf(id) - this.siraNo + n) % n,
      } : null,
      sirasi: Boolean(sirasi),
      secenekler: sirasi && this.secim ? this.secim.secenekler : null,
      tahminim: c?.cevaplar.has(id) ? { sayi: c.cevaplar.get(id) } : null,
      bastim: this.refleks ? (this.refleks.erken.has(id) ? 'erken' : this.refleks.basan.has(id) ? 'bastim' : null) : null,
      sonuc: this.evre === 'bitti' && k ? this.siralama().find((s) => s.id === id) : null,
    };
  }
}

module.exports = {
  Kasa, KUTULAR, PARTI, SURPRIZ, BASLANGIC, KASA_PAYI, turSayisi, kisiBasi,
  SIRA_MS, ZAR_MS, ADIM_MS, VARIS_MS, KART_MS, KISA_MS, KARAR_MS, PARTI_MS, CEKILIS_MS, SONUC_MS, BAS_MS,
};
