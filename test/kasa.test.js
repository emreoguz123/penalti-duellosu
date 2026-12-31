const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Odalar, RENKLER } = require('../odalar');
const K = require('../kasa');

const sahte = () => ({ readyState: 1, send(m) { this.son = JSON.parse(m); }, close() {} });

function kur(t, kisi) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const o = new Odalar();
  const ekran = sahte();
  const oda = o.ekranBagla(ekran);
  const katil = (i) => {
    const ws = sahte();
    o.mesaj(ws, { t: 'katil', kod: oda.kod, ad: `Kişi${i}`, renk: RENKLER[i].renk });
    return ws;
  };
  const tel = Array.from({ length: kisi }, (_, i) => katil(i));
  o.mesaj(ekran, { t: 'oyunSec', id: 'kasa' });
  o.mesaj(ekran, { t: 'baslat' });
  const oyna = (ws, e, ek) => o.mesaj(ws, { t: 'oyun', e, ...ek });
  const oyun = oda.aktif;
  oyna(ekran, 'basla');
  const toplam = () => oyun.kasa + [...oyun.kisiler.values()].reduce((a, k) => a + k.para, 0) + (oyun.evre === 'cekilis' ? oyun.cekilis.odul : 0);
  return {
    o, oda, ekran, tel, oyun, oyna, katil, toplam,
    siradaki: () => tel.find((w) => w.oyuncu.id === oyun.aktif.id),
    kisi: (i) => oyun.kisiler.get(tel[i].oyuncu.id),
    // Sırası geleni verilen kutuya koyar.
    koy(tip) { oyun.aktif.konum = K.KUTULAR.findIndex((x) => (typeof tip === 'string' ? x.tip === tip : x.miktar === tip)); oyun.kutuyaGel(); oyun.yayinla(); },
    ilerle: (ms) => t.mock.timers.tick(ms),
  };
}

test('tahta 28 kutu, ödül ve cezalar birbirine yakın', () => {
  assert.equal(K.KUTULAR.length, 28);
  const net = K.KUTULAR.reduce((t, k) => t + (k.miktar ?? 0), 0);
  assert.ok(Math.abs(net) <= 15, `net ${net}`);
});

test('oyun kimse dokunmasa da biter; para hiç artmaz, eksilmez, eksiye düşmez', (t) => {
  const k = kur(t, 5);
  const bas = k.toplam();
  assert.equal(bas, 5 * (K.BASLANGIC + K.KASA_PAYI));
  for (let i = 0; i < 20000 && k.oyun.evre !== 'bitti'; i++) {
    k.ilerle(500);
    assert.equal(k.toplam(), bas, k.oyun.evre);
    assert.ok([...k.oyun.kisiler.values()].every((x) => x.para >= 0));
  }
  assert.equal(k.oyun.evre, 'bitti');
  assert.equal(k.oyun.kasa, 0); // Finalde Kasa tamamen dağılır.
  assert.equal([...k.oda.oyuncular.values()].reduce((a, o) => a + o.puan, 0), bas);
});

test('zarı yalnızca sırası gelen atar, piyon zar kadar yürür', (t) => {
  const k = kur(t, 3);
  const w = k.siradaki();
  k.oyna(k.tel.find((x) => x !== w), 'zar');
  assert.equal(k.oyun.evre, 'sira');
  k.oyna(w, 'zar');
  assert.equal(k.oyun.evre, 'zar');
  const adim = k.oyun.zarlar[0] + k.oyun.zarlar[1];
  k.ilerle(K.ZAR_MS);
  assert.equal(k.ekran.son.aktif.yol.length, adim);
  assert.equal(k.oyun.aktif.konum, adim);
});

test('ödül Kasadan çıkar, ceza Kasaya girer, para yetmezse kalan kadar', (t) => {
  const k = kur(t, 3);
  k.oyun.kasa = 30;
  const a = k.oyun.aktif;
  k.koy(50);
  assert.deepEqual([a.para, k.oyun.kasa], [80, 0]);
  a.para = 20;
  k.koy(-50);
  assert.deepEqual([a.para, k.oyun.kasa], [0, 20]);
  a.para = 40; a.kalkan = true;
  k.koy(-25);
  assert.deepEqual([a.para, a.kalkan], [40, false]);
});

test('parti görevi: yapan ödemez, bir kez değiştirilir, parası yetmeyen ödeyemez', (t) => {
  const k = kur(t, 3);
  const a = k.oyun.aktif;
  const w = k.siradaki();
  const sec = (secim) => k.oyna(w, 'sec', { secim, no: k.oyun.no });
  k.koy('parti');
  k.oyna(k.tel.find((x) => x !== w), 'sec', { secim: 'ode', no: k.oyun.no });
  assert.equal(k.oyun.evre, 'karar');
  sec('baska');
  sec('baska'); // İkinci hak yok.
  assert.equal(k.oyun.evre, 'karar');
  sec('ode');
  assert.equal(a.para, 40);
  a.para = 5;
  k.koy('parti');
  sec('ode');
  assert.equal(k.oyun.evre, 'karar');
  sec('yaptim');
  assert.equal(a.para, 5);
});

test('çekiliş: en yakın alır, eşitler bölüşür, sayı önceden sızmaz', (t) => {
  const k = kur(t, 4);
  k.koy('cekilis');
  k.oyun.cekilis.sayi = 50;
  const cevap = (i, sayi) => k.oyna(k.tel[i], 'cekilis', { sayi, no: k.oyun.no });
  cevap(0, 45);
  cevap(0, 50); // İkinci tahmin sayılmaz.
  cevap(1, 55);
  cevap(2, 101); // Aralık dışı.
  cevap(2, 90);
  assert.ok(!('sayi' in k.ekran.son.aktif.cekilis));
  assert.ok(!('sayi' in k.tel[1].son.aktif.cekilis));
  assert.equal(k.tel[3].son.aktif.tahminim, null);
  cevap(3, null);
  k.ilerle(700);
  // 3 bilet + Kasanın 10'u = 25; ikiye bölünür, küsurat Kasaya.
  assert.deepEqual([0, 1, 2, 3].map((i) => k.kisi(i).para), [57, 57, 45, 50]);
  assert.equal(k.toplam(), 4 * (K.BASLANGIC + K.KASA_PAYI));
});

test('hızlı parmak: ilk basan son basandan alır, erken basan yanar', (t) => {
  const k = kur(t, 3);
  k.koy('refleks');
  k.oyna(k.tel[2], 'bas');
  while (!k.oyun.refleks.basla) k.ilerle(100);
  k.oyna(k.tel[0], 'bas');
  k.ilerle(50);
  k.oyna(k.tel[1], 'bas');
  k.ilerle(600);
  assert.deepEqual([0, 1, 2].map((i) => k.kisi(i).para), [65, 40, 45]);
});

test('soygun ve düello seçilen kişiyle olur', (t) => {
  const k = kur(t, 3);
  const w = k.siradaki();
  const kurban = k.oyun.digerleri()[0];
  k.koy('soygun');
  k.oyna(w, 'sec', { secim: kurban.id, no: k.oyun.no });
  assert.deepEqual([k.oyun.aktif.para, kurban.para], [60, 40]);
  k.koy('duello');
  k.oyna(w, 'sec', { secim: kurban.id, no: k.oyun.no });
  assert.deepEqual([k.oyun.aktif.para, kurban.para].sort(), k.oyun.kart.ton === 'iyi' ? [30, 70] : [50, 50]);
});

test('çıkan parasını Kasaya bırakır, geç gelen ilk iki turda girer, tek kişi kalınca oyun biter', (t) => {
  const k = kur(t, 3);
  const w = k.siradaki();
  k.o.mesaj(k.ekran, { t: 'cikar', id: w.oyuncu.id });
  assert.equal(k.oyun.kisiler.size, 2);
  assert.equal(k.oyun.evre, 'sira');
  assert.equal(k.toplam(), 3 * (K.BASLANGIC + K.KASA_PAYI));
  const yeni = k.katil(5);
  assert.equal(yeni.son.aktif.ben, null);
  k.oyun.siradaki();
  k.oyun.yayinla();
  assert.equal(yeni.son.aktif.ben.para, K.BASLANGIC);
  for (const id of [...k.oyun.kisiler.keys()].slice(1)) k.o.mesaj(k.ekran, { t: 'cikar', id });
  assert.equal(k.oyun.evre, 'final');
  k.ilerle(K.CEKILIS_MS);
  k.ilerle(K.SONUC_MS);
  assert.equal(k.oyun.evre, 'bitti');
});

test('finale geçince açık çekilişin parası geri döner', (t) => {
  const k = kur(t, 4);
  k.koy('cekilis');
  k.oyna(k.tel[0], 'cekilis', { sayi: 5, no: k.oyun.no });
  k.oyna(k.ekran, 'final');
  assert.equal(k.oyun.evre, 'final');
  assert.equal(k.kisi(0).para, 50);
  assert.equal(k.toplam(), 4 * (K.BASLANGIC + K.KASA_PAYI));
});
