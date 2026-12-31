const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Odalar, RENKLER } = require('../odalar');
const I = require('../ipucu');
const KELIMELER = require('../kelimeler');

const sahte = () => ({ readyState: 1, send(m) { this.son = JSON.parse(m); }, close() {} });

function kur(t, kisi) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const o = new Odalar();
  const ekran = sahte();
  const oda = o.ekranBagla(ekran);
  const tel = Array.from({ length: kisi }, (_, i) => {
    const ws = sahte();
    o.mesaj(ws, { t: 'katil', kod: oda.kod, ad: `Kişi${i}`, renk: RENKLER[i].renk });
    return ws;
  });
  o.mesaj(ekran, { t: 'oyunSec', id: 'ipucu' });
  o.mesaj(ekran, { t: 'baslat' });
  const oyna = (ws, e, ek) => o.mesaj(ws, { t: 'oyun', e, ...ek });
  const oyun = oda.aktif;
  return {
    o, oda, ekran, tel, oyun, oyna,
    tahmin: (i, metin) => oyna(tel[i], 'tahmin', { metin }),
    bil: (i) => oyna(tel[i], 'tahmin', { metin: oyun.kelime.cevap }),
    puan: (i) => oda.oyuncular.get(tel[i].oyuncu.id).puan,
    ilerle: (ms) => t.mock.timers.tick(ms),
  };
}

test('kelimeler eksiksiz, ipucu cevabı söylemez, cevaplar birbirine karışmaz', () => {
  assert.equal(new Set(KELIMELER.map((k) => k.cevap)).size, KELIMELER.length);
  const kucuk = (s) => s.toLocaleLowerCase('tr');
  for (const k of KELIMELER) {
    assert.equal(k.ipuclari.length, 10, k.cevap);
    assert.ok(k.kategori, k.cevap);
    assert.ok(k.ipuclari.every(Boolean), k.cevap);
    for (const kabul of k.kabul) {
      assert.ok(I.dogruMu(k, kabul), kabul);
      assert.ok(!k.ipuclari.some((i) => kucuk(i).includes(kucuk(kabul))), `${k.cevap}: ${kabul}`);
      for (const diger of KELIMELER) if (diger !== k) assert.ok(!I.dogruMu(diger, kabul), `${kabul} / ${diger.cevap}`);
    }
  }
});

test('küçük yazım hatası kabul edilir, başka kelime edilmez', () => {
  const k = (ad) => KELIMELER.find((x) => x.cevap === ad);
  for (const [ad, yazi] of [['Şemsiye', 'SEMSIYE'], ['Penguen', 'pengen'], ['Kıvanç Tatlıtuğ', 'kivanc tatlitug'], ['Albert Einstein', 'einstayn'], ['Eyfel Kulesi', 'eyfel'], ['Buzdolabı', 'buz dolabı']]) {
    assert.ok(I.dogruMu(k(ad), yazi), yazi);
  }
  for (const [ad, yazi] of [['Kız Kulesi', 'Galata Kulesi'], ['Simit', 'ekmek'], ['Penguen', 'p'], ['Zehra Güneş', 'Ebrar']]) {
    assert.ok(!I.dogruMu(k(ad), yazi), yazi);
  }
});

test('erken bilen çok puan alır, her ipucunda tek tahmin hakkı var', (t) => {
  const k = kur(t, 3);
  k.oyna(k.tel[0], 'basla'); // Telefon başlatamaz.
  assert.equal(k.oyun.evre, 'hazir');
  k.oyna(k.ekran, 'basla');
  k.bil(0);
  k.tahmin(1, 'qqqq');
  assert.equal(k.tel[1].son.aktif.bekle, true);
  k.bil(1); // Aynı ipucunda ikinci tahmin sayılmaz.
  assert.equal(k.oyun.bilenler.size, 1);
  assert.match(k.tel[2].son.aktif.kalip, /^[_ ]+$/);
  k.ilerle(I.IPUCU_MS);
  assert.equal(k.tel[1].son.aktif.bekle, false);
  k.bil(1);
  for (let i = 0; i < 8; i++) k.ilerle(I.IPUCU_MS);
  assert.equal(k.tel[2].son.aktif.puan, 2);
  assert.equal(k.tel[2].son.aktif.kalip[0], k.oyun.kelime.cevap[0]);
  k.ilerle(I.SON_IPUCU_MS);
  assert.equal(k.oyun.evre, 'cevap');
  assert.deepEqual([0, 1, 2].map(k.puan), [20, 18, 0]);
});

test('cevap ve açılmamış ipuçları gönderilmez', (t) => {
  const k = kur(t, 2);
  k.oyna(k.ekran, 'basla');
  k.bil(0);
  for (const ws of [k.ekran, k.tel[1]]) {
    const metin = JSON.stringify(ws.son);
    assert.ok(!metin.includes(k.oyun.kelime.cevap));
    assert.equal(ws.son.aktif.ipuclari.length, 1);
  }
});

test('herkes bilince 2 saniyede, bilmeyen çıkınca da cevap açılır', (t) => {
  const k = kur(t, 3);
  k.oyna(k.ekran, 'basla');
  k.bil(0);
  k.bil(1);
  k.ilerle(I.HERKES_MS);
  assert.equal(k.oyun.evre, 'ipucu');
  k.o.mesaj(k.ekran, { t: 'cikar', id: k.tel[2].oyuncu.id });
  k.ilerle(I.HERKES_MS);
  assert.equal(k.oyun.evre, 'cevap');
});

test('8 kelime sonunda sıralama gelir, yeni turda kelimeler tekrar etmez', (t) => {
  const k = kur(t, 2);
  const gelen = [];
  for (let tur = 0; tur < 3; tur++) {
    k.oyna(k.ekran, 'basla');
    for (let i = 0; i < I.TUR_KELIME; i++) {
      gelen.push(k.oyun.kelime.cevap);
      k.bil(0);
      k.ilerle(I.IPUCU_MS);
      k.bil(1);
      k.ilerle(I.HERKES_MS);
      k.ilerle(I.CEVAP_MS);
    }
    assert.equal(k.oyun.evre, 'bitti');
    assert.deepEqual(k.ekran.son.aktif.siralama.map((s) => [s.yer, s.puan, s.dogru]), [[1, 160, 8], [2, 144, 8]]);
    k.oyna(k.ekran, 'yeniTur');
  }
  assert.equal(new Set(gelen).size, 24);
  assert.equal(k.puan(0), 480);
});
