const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Odalar, RENKLER } = require('../odalar');
const { soruSirala, SURE_MS, HERKES_MS, CEVAP_MS } = require('../bilgi');
const SORULAR = require('../sorular');

const sahte = () => ({ readyState: 1, send(m) { this.son = JSON.parse(m); }, close() {} });

function kur(t, adlar) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const o = new Odalar();
  const ekran = sahte();
  const oda = o.ekranBagla(ekran);
  const tel = adlar.map((ad, i) => {
    const ws = sahte();
    o.mesaj(ws, { t: 'katil', kod: oda.kod, ad, renk: RENKLER[i].renk });
    return ws;
  });
  o.mesaj(ekran, { t: 'oyunSec', id: 'bilgi' });
  o.mesaj(ekran, { t: 'baslat' });
  const oyna = (ws, e, ek) => o.mesaj(ws, { t: 'oyun', e, ...ek });
  const oyun = oda.aktif;
  const dogru = () => oyun.soru.siklar.findIndex((s) => s.dogru);
  return { o, oda, ekran, tel, oyna, oyun, dogru, yanlis: () => (dogru() + 1) % 4, ilerle: (ms) => t.mock.timers.tick(ms) };
}

test('sorular eksiksiz', () => {
  assert.equal(new Set(SORULAR.map((s) => s.id)).size, SORULAR.length);
  for (const s of SORULAR) {
    assert.equal(new Set(s.siklar).size, 4, s.id);
    assert.ok(s.soru && s.bilgi && s.kaynak.startsWith('https://'), s.id);
  }
});

test('her fotoğrafın künyesi var', () => {
  const klasor = path.join(__dirname, '..', 'public', 'gorsel');
  const kunye = JSON.parse(fs.readFileSync(path.join(klasor, 'kunye.json'), 'utf8'));
  for (const s of SORULAR.filter((x) => x.gorsel)) assert.ok(kunye[s.gorsel], s.id);
});

test('bütün sorular bir kez gelir, gruptakiler sırasını korur', () => {
  const grupSirasi = (liste) => Object.groupBy(liste.filter((s) => s.grup).map((s) => ({ grup: s.grup, id: s.id })), (s) => s.grup);
  for (let i = 0; i < 200; i++) {
    const sirali = soruSirala();
    assert.equal(sirali.length, SORULAR.length);
    assert.equal(new Set(sirali.map((s) => s.id)).size, SORULAR.length);
    assert.deepEqual({ ...grupSirasi(sirali) }, { ...grupSirasi(SORULAR) });
  }
});

test('cevap en geç 30 saniyede, herkes cevaplayınca 2 saniyede açılır', (t) => {
  assert.equal(SURE_MS, 30000);
  const k = kur(t, ['Ali', 'Veli']);
  k.oyna(k.ekran, 'basla');
  k.tel.forEach((ws) => k.oyna(ws, 'cevap', { secim: 0 }));
  k.ilerle(1999);
  assert.equal(k.oyun.evre, 'soru');
  k.ilerle(1);
  assert.equal(k.oyun.evre, 'cevap');
  // Son cevap sürenin bitimine 1 saniye kala gelirse 30 saniye aşılmaz.
  k.ilerle(CEVAP_MS);
  assert.equal(k.oyun.sira, 1);
  k.ilerle(SURE_MS - 1000);
  k.tel.forEach((ws) => k.oyna(ws, 'cevap', { secim: 0 }));
  k.ilerle(1000);
  assert.equal(k.oyun.evre, 'cevap');
});

test('doğru cevap açılmadan kimseye gönderilmez', (t) => {
  const k = kur(t, ['Ali', 'Veli']);
  k.oyna(k.ekran, 'basla');
  k.oyun.sorular[0].gorsel = 'x.jpg';
  k.oyun.sorular[0].gorselSonra = true;
  k.oyna(k.tel[0], 'cevap', { secim: k.dogru() });
  for (const ws of [k.ekran, ...k.tel]) {
    const a = ws.son.aktif;
    assert.equal(a.evre, 'soru');
    assert.deepEqual([a.soru.dogru, a.soru.bilgi, a.soru.gorsel], [null, null, null]);
    assert.ok(a.soru.siklar.every((s) => typeof s === 'string'));
  }
  assert.equal(k.ekran.son.aktif.cevaplar, null);
  assert.equal(k.tel[0].son.aktif.kazanilan, 0);
});

test('hızlı doğru daha çok puan alır, yanlış puan almaz, cevap değişmez', (t) => {
  const k = kur(t, ['Ali', 'Veli', 'Can']);
  const [a, b, c] = k.tel;
  k.oyna(k.ekran, 'basla');
  k.oyna(c, 'cevap', { secim: 9 });
  assert.equal(k.oyun.cevaplar.size, 0);
  k.oyna(a, 'cevap', { secim: k.dogru() });
  k.oyna(c, 'cevap', { secim: k.yanlis() });
  k.oyna(c, 'cevap', { secim: k.dogru() });
  k.ilerle(SURE_MS / 2);
  k.oyna(b, 'cevap', { secim: k.dogru() });
  k.ilerle(HERKES_MS);
  assert.equal(k.oyun.evre, 'cevap');
  assert.deepEqual([a, b, c].map((x) => x.son.aktif.kazanilan), [10, 8, 0]);
  assert.deepEqual(k.ekran.son.oyuncular.map((o) => o.puan), [10, 8, 0]);
});

test('süre bitince cevap açılır, beklet durdurur, sonunda sıralama gelir', (t) => {
  const k = kur(t, ['Ali', 'Veli']);
  k.oyna(k.ekran, 'basla');
  for (let i = 0; i < SORULAR.length; i++) {
    k.oyna(k.tel[1], 'cevap', { secim: k.dogru() });
    k.ilerle(SURE_MS);
    assert.equal(k.oyun.evre, 'cevap');
    if (i === 0) {
      k.oyna(k.ekran, 'beklet');
      k.ilerle(60000);
      assert.equal(k.oyun.sira, 0);
      k.oyna(k.ekran, 'sonraki');
    } else k.ilerle(CEVAP_MS);
  }
  const { evre, siralama } = k.ekran.son.aktif;
  assert.equal(evre, 'bitti');
  assert.deepEqual(siralama.map((s) => [s.ad, s.dogru, s.puan]), [['Veli', SORULAR.length, SORULAR.length * 10], ['Ali', 0, 0]].slice(0, siralama.length));
  assert.equal(k.tel[1].son.aktif.sonuc.yer, 1);
  assert.equal(k.tel[0].son.aktif.sonuc, null);
  k.oyna(k.ekran, 'yeniTur');
  assert.equal(k.ekran.son.aktif.evre, 'hazir');
  assert.equal(k.ekran.son.oyuncular[0].puan, SORULAR.length * 10);
});

test('ekran koparsa sonraki soruya geçilmez; son bekleyen çıkarılırsa cevap açılır', (t) => {
  const k = kur(t, ['Ali', 'Veli']);
  k.oyna(k.ekran, 'basla');
  k.oyna(k.tel[0], 'cevap', { secim: k.dogru() });
  k.o.mesaj(k.ekran, { t: 'cikar', id: k.ekran.son.oyuncular.find((o) => o.ad === 'Veli').id });
  k.ilerle(HERKES_MS);
  assert.equal(k.oyun.evre, 'cevap');
  k.o.koptu(k.ekran);
  for (let i = 0; i < 40; i++) k.ilerle(1000);
  assert.equal(k.oyun.sira, 0);
  k.o.ekranBagla(sahte(), k.oda.anahtar);
  k.ilerle(1000);
  assert.equal(k.oyun.sira, 1);
});

test('tam eşit olanlar birinciliği paylaşır', (t) => {
  const k = kur(t, ['Ali', 'Veli', 'Can']);
  k.oyna(k.ekran, 'basla');
  for (let i = 0; i < SORULAR.length; i++) {
    k.tel.forEach((ws, j) => k.oyna(ws, 'cevap', { secim: j < 2 ? k.dogru() : k.yanlis() }));
    k.ilerle(HERKES_MS);
    k.oyna(k.ekran, 'sonraki');
  }
  assert.deepEqual(k.ekran.son.aktif.siralama.map((s) => s.yer), [1, 1, 3]);
  assert.deepEqual(k.tel.map((ws) => ws.son.aktif.sonuc.yer), [1, 1, 3]);
});
