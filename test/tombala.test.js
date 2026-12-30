const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Odalar, RENKLER } = require('../odalar');
const { kartUret, KART_SAYISI } = require('../tombala');

const sahte = () => ({ readyState: 1, send(m) { this.son = JSON.parse(m); }, close() {} });

function kur(t, adlar) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const o = new Odalar();
  const ekran = sahte();
  const oda = o.ekranBagla(ekran);
  const tel = adlar.map((ad, i) => {
    const ws = sahte();
    o.mesaj(ws, { t: 'katil', kod: oda.kod, ad, renk: RENKLER[i].renk });
    return ws;
  });
  o.mesaj(ekran, { t: 'oyunSec', id: 'tombala' });
  o.mesaj(ekran, { t: 'baslat' });
  const oyna = (ws, e, ek) => o.mesaj(ws, { t: 'oyun', e, ...ek });
  const isaretle = (ws, sayilar) => sayilar.forEach((sayi) => oyna(ws, 'isaret', { sayi, acik: true }));
  return { o, oda, ekran, tel, oyna, isaretle, oyun: oda.aktif, ilerle: (ms) => t.mock.timers.tick(ms) };
}
const dolu = (satir) => satir.filter(Boolean);
// Verilen sayıların önce çekilmesini sağlar (torba sondan çekilir).
function onceCek(oyun, sayilar) {
  oyun.torba = [...oyun.torba.filter((n) => !sayilar.includes(n)), ...[...sayilar].reverse()];
}
function cektir(k, kac) { k.ilerle(4500); for (let i = 1; i < kac; i++) k.ilerle(7000); }
// setTimeout zinciri olduğu için adım adım ilerletilir.
function kontrolBitsin(k) { for (let i = 0; i < 40 && k.oyun.evre === 'kontrol'; i++) k.ilerle(4000); }

test('kartlar standart tombala düzenindedir', () => {
  for (let i = 0; i < 300; i++) {
    const kart = kartUret();
    for (const satir of kart) assert.equal(dolu(satir).length, 5);
    for (let s = 0; s < 9; s++) {
      const sutun = kart.map((r) => r[s]).filter(Boolean);
      assert.ok(sutun.length >= 1);
      assert.deepEqual(sutun, [...sutun].sort((a, b) => a - b));
      for (const n of sutun) assert.equal(Math.min(8, Math.floor(n / 10)), s);
    }
    assert.equal(new Set(kart.flat().filter(Boolean)).size, 15);
  }
});

test('kart seçimi: başkasının kartı alınamaz, değiştirilebilir, seçmeyene verilir', (t) => {
  const k = kur(t, ['Ali', 'Veli', 'Can']);
  const [a, b, c] = k.tel;
  assert.equal(a.son.aktif.kartlar.length, KART_SAYISI);
  k.oyna(a, 'kartSec', { no: 3 });
  k.oyna(b, 'kartSec', { no: 3 });
  assert.equal(b.son.aktif.kart, null);
  k.oyna(a, 'kartSec', { no: 5 });
  k.oyna(b, 'kartSec', { no: 3 });
  assert.deepEqual([a, b].map((x) => x.son.aktif.kart.no), [5, 3]);
  k.oyna(k.ekran, 'basla');
  assert.ok(c.son.aktif.kart);
  assert.equal(new Set([a, b, c].map((x) => x.son.aktif.kart.no)).size, 3);
  k.oyna(a, 'kartSec', { no: 9 });
  assert.equal(a.son.aktif.kart.no, 5);
});

test('90 sayı tekrarsız çekilir, duraklatma ve ekran kopması çekilişi bekletir', (t) => {
  const k = kur(t, ['Ali']);
  k.oyna(k.ekran, 'basla');
  cektir(k, 3);
  assert.equal(k.oyun.cekilen.length, 3);
  k.oyna(k.ekran, 'duraklat');
  k.ilerle(60000);
  assert.equal(k.oyun.cekilen.length, 3);
  k.oyna(k.ekran, 'duraklat');
  k.ilerle(1000);
  assert.equal(k.oyun.cekilen.length, 4);
  const ekran = k.oda.ekran;
  k.oda.ekran = null;
  for (let i = 0; i < 5; i++) k.ilerle(7000);
  assert.equal(k.oyun.cekilen.length, 4);
  k.oda.ekran = ekran;
  for (let i = 0; i < 100; i++) k.ilerle(7000);
  assert.deepEqual([...k.oyun.cekilen].sort((x, y) => x - y), Array.from({ length: 90 }, (_, i) => i + 1));
});

test('doğru el: çinko, ikinci çinko, tombala; puanlar birikir', (t) => {
  const k = kur(t, ['Ali', 'Veli']);
  const [a] = k.tel;
  k.oyna(a, 'kartSec', { no: 1 });
  const satirlar = k.oyun.kartlar[0].satirlar.map(dolu);
  onceCek(k.oyun, satirlar.flat());
  k.oyna(k.ekran, 'basla');
  cektir(k, 5);

  k.oyna(a, 'bagir'); // Henüz işaretlemedi.
  assert.equal(k.oyun.evre, 'oyun');
  k.isaretle(a, satirlar[0]);
  assert.equal(a.son.aktif.bagirabilir, true);
  k.oyna(a, 'bagir');
  assert.equal(k.ekran.son.aktif.evre, 'kontrol');
  assert.deepEqual(k.ekran.son.aktif.kontrol.sira, []);
  k.ilerle(1300);
  assert.deepEqual(k.ekran.son.aktif.kontrol.sira, [{ sayi: satirlar[0][0], dogru: true }]);
  k.ilerle(650);
  assert.equal(k.ekran.son.aktif.kontrol.sira.length, 2);
  assert.equal(k.ekran.son.aktif.kontrol.sonuc, null);
  assert.equal(k.oyun.cekilen.length, 5);
  kontrolBitsin(k);
  assert.equal(k.oyun.hedef, 1);
  assert.equal(k.ekran.son.oyuncular[0].puan, 10);

  k.oyna(a, 'bagir'); // Tek sıra ikinci çinkoya yetmez.
  assert.equal(k.oyun.evre, 'oyun');
  for (let i = 0; i < 5; i++) k.ilerle(7000);
  k.isaretle(a, satirlar[1]);
  k.oyna(a, 'bagir');
  kontrolBitsin(k);
  assert.equal(k.ekran.son.oyuncular[0].puan, 30);
  for (let i = 0; i < 5; i++) k.ilerle(7000);
  k.isaretle(a, satirlar[2]);
  k.oyna(a, 'bagir');
  kontrolBitsin(k);
  assert.equal(k.oyun.evre, 'bitti');
  assert.equal(k.ekran.son.oyuncular[0].puan, 80);

  k.oyna(k.ekran, 'yeniEl');
  assert.equal(k.ekran.son.aktif.evre, 'kart');
  assert.equal(a.son.aktif.kart, null);
  k.o.mesaj(k.ekran, { t: 'lobi' });
  assert.equal(k.ekran.son.aktif, null);
  assert.equal(k.ekran.son.oyuncular[0].puan, 80);
});

test('yanlış çinko: ilki affedilir, ikincisinde 2 sayı boş geçilir', (t) => {
  const k = kur(t, ['Ali']);
  const [a] = k.tel;
  k.oyna(a, 'kartSec', { no: 1 });
  const satir = dolu(k.oyun.kartlar[0].satirlar[0]);
  onceCek(k.oyun, [satir[0], satir[1], satir[3], satir[4]]);
  k.oyun.torba = [satir[2], ...k.oyun.torba.filter((n) => n !== satir[2])]; // En son çıkacak.
  k.oyna(k.ekran, 'basla');
  cektir(k, 4);
  k.isaretle(a, satir);
  k.oyna(a, 'bagir');
  k.ilerle(1300); k.ilerle(650); k.ilerle(650);
  assert.deepEqual(k.ekran.son.aktif.kontrol.sira.map((s) => s.dogru), [true, true, false]);
  k.ilerle(650);
  assert.equal(k.ekran.son.aktif.kontrol.sonuc.yanlis, satir[2]);
  k.ilerle(4000);
  assert.equal(k.oyun.evre, 'oyun');
  assert.equal(k.oyun.hedef, 0);
  assert.equal(k.ekran.son.oyuncular[0].puan, 0);
  assert.equal(a.son.aktif.kilit, 0);
  assert.equal(a.son.aktif.bagirabilir, true);

  k.oyna(a, 'bagir');
  kontrolBitsin(k);
  assert.equal(a.son.aktif.kilit, 2);
  k.oyna(a, 'bagir');
  assert.equal(k.oyun.evre, 'oyun');
  k.oyna(a, 'isaret', { sayi: satir[0], acik: false }); // Kilitliyken kart değişmez.
  assert.equal(k.oyun.isaretler.get(a.oyuncu.id).size, 5);
  k.ilerle(7000);
  assert.equal(a.son.aktif.kilit, 1);
  k.ilerle(7000);
  assert.equal(a.son.aktif.kilit, 0);
  assert.equal(a.son.aktif.bagirabilir, true);
});

test('aynı sayıda bağıranlar sırayla kontrol edilir, ikisi de puan alır', (t) => {
  const k = kur(t, ['Ali', 'Veli']);
  const [a, b] = k.tel;
  k.oyna(a, 'kartSec', { no: 1 });
  k.oyna(b, 'kartSec', { no: 2 });
  const [sa, sb] = [0, 1].map((i) => dolu(k.oyun.kartlar[i].satirlar[0]));
  const hepsi = [...new Set([...sa, ...sb])];
  onceCek(k.oyun, hepsi);
  k.oyna(k.ekran, 'basla');
  cektir(k, hepsi.length);
  k.isaretle(a, sa);
  k.isaretle(b, sb);
  k.oyna(a, 'bagir');
  k.oyna(a, 'bagir');
  k.oyna(b, 'bagir');
  assert.deepEqual(k.ekran.son.aktif.bekleyen, ['Veli']);
  kontrolBitsin(k);
  assert.deepEqual(k.ekran.son.oyuncular.map((o) => o.puan), [10, 10]);
  assert.equal(k.oyun.hedef, 1);
});

test('yorumlar: onluk bitince, tek sayı kalınca, en çok bir tane', (t) => {
  const { sayiYorumu, yeniHafiza } = require('../public/tombala-yorum');
  const h = yeniHafiza();
  const aralik = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  assert.equal(sayiYorumu({ cekilen: aralik(20, 29), hedef: 0, tekKalan: 1 }, h), 'Yirmiler bitti!');
  assert.equal(sayiYorumu({ cekilen: [...aralik(20, 29), 5], hedef: 0, tekKalan: 1 }, h), 'Birinin çinkoya tek sayısı kaldı!');
  assert.equal(sayiYorumu({ cekilen: [...aralik(20, 29), 5, 40], hedef: 0, tekKalan: 1 }, h), null);
  assert.equal(sayiYorumu({ cekilen: aralik(80, 90), hedef: 0, tekKalan: 0 }, yeniHafiza()), 'Seksenler bitti!');
  assert.match(sayiYorumu({ cekilen: aralik(1, 90), hedef: 2, tekKalan: 0 }, h), /Bütün sayılar/);

  const k = kur(t, ['Ali']);
  k.oyna(k.tel[0], 'kartSec', { no: 1 });
  onceCek(k.oyun, dolu(k.oyun.kartlar[0].satirlar[0]));
  k.oyna(k.ekran, 'basla');
  cektir(k, 3);
  assert.equal(k.ekran.son.aktif.tekKalan, 0);
  k.ilerle(7000);
  assert.equal(k.ekran.son.aktif.tekKalan, 1);
});

test('oyuncu ekran yetkisi kullanamaz; ayrılan veya geç gelen oyunu bozmaz', (t) => {
  const k = kur(t, ['Ali', 'Veli']);
  const [a, b] = k.tel;
  k.oyna(a, 'basla');
  k.o.mesaj(a, { t: 'lobi' });
  assert.equal(k.oyun.evre, 'kart');
  k.oyna(k.ekran, 'basla');
  k.ilerle(4500);
  k.oyna(a, 'isaret', { sayi: 0, acik: true });
  k.oyna(a, 'isaret', { sayi: 999, acik: true });
  assert.deepEqual(a.son.aktif.isaretler, []);
  k.o.mesaj(b, { t: 'ayril' });
  const gec = sahte();
  k.o.mesaj(gec, { t: 'katil', kod: k.oda.kod, ad: 'Geç', renk: RENKLER[5].renk });
  assert.equal(gec.son.aktif.kart, null);
  k.oyna(gec, 'isaret', { sayi: 5, acik: true });
  k.oyna(gec, 'bagir');
  k.ilerle(7000);
  assert.equal(k.oyun.cekilen.length, 2);
});
