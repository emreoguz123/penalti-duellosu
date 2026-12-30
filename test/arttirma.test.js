const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Odalar, RENKLER } = require('../odalar');
const A = require('../arttirma');
const KATEGORILER = require('../urunler');

A.AcikArttirma.sarkiGetir = async (id) => ({ kapak: `kapak${id}`, ses: `ses${id}` });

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
  o.mesaj(ekran, { t: 'oyunSec', id: 'arttirma' });
  o.mesaj(ekran, { t: 'baslat' });
  const oyun = oda.aktif;
  const oyna = (ws, e, ek) => o.mesaj(ws, { t: 'oyun', e, ...ek });
  const bul = (id) => tel.find((ws) => ws.oyuncu.id === id);
  const k = {
    o, oda, ekran, tel, oyun, oyna, bul, katil,
    ilerle: (ms) => t.mock.timers.tick(ms),
    sira: () => bul(oyun.siradaki),
    teklif: (miktar) => oyna(k.sira(), 'teklif', { miktar, urun: oyun.urunNo }),
    birak: () => oyna(k.sira(), 'birak', { urun: oyun.urunNo }),
    macAc(id = 'karma') { oyna(ekran, 'kategori', { id }); oyna(ekran, 'macBaslat'); k.ilerle(A.TANITIM_MS); },
    // Sırası gelen hep en az parayla alır.
    urunleriBitir() {
      while (['teklif', 'satildi'].includes(oyun.evre)) {
        if (oyun.evre === 'teklif') k.teklif(oyun.enCok());
        else k.ilerle(A.SATILDI_MS);
      }
    },
  };
  return k;
}

test('kategoriler eksiksiz', () => {
  assert.equal(new Set(KATEGORILER.map((k) => k.id)).size, KATEGORILER.length);
  for (const k of KATEGORILER) {
    assert.ok(k.ad && k.resim && k.soru.endsWith('?'), k.id);
    assert.equal(k.urunler.length, A.URUN_SAYISI, k.id);
    assert.equal(new Set(k.urunler.map((u) => u.ad)).size, k.urunler.length, k.id);
    for (const u of k.urunler) assert.ok(u.resim && u.ad, k.id);
  }
});

test('fikstür 2-20 kişide herkesi bir kez alır, boş maç olmaz', () => {
  for (let n = 2; n <= 20; n++) {
    const turlar = A.fiksturKur(Array.from({ length: n }, (_, i) => `k${i}`));
    const idler = turlar[0].flatMap((m) => [m.a, m.b]).filter(Boolean);
    assert.equal(new Set(idler).size, n);
    assert.equal(idler.length, n);
    assert.ok(turlar[0].every((m) => m.a), `${n} kişi`);
    assert.equal(turlar.at(-1).length, 1);
  }
});

test('kura tek kişiyle çekilmez, bekleme sırasında gelen katılır', (t) => {
  const k = kur(t, 1);
  k.oyna(k.ekran, 'kura');
  assert.equal(k.oyun.evre, 'bekleme');
  k.tel.push(k.katil(1));
  k.oyna(k.tel[0], 'kura'); // Telefon kura çekemez.
  assert.equal(k.oyun.evre, 'bekleme');
  k.oyna(k.ekran, 'kura');
  assert.equal(k.oyun.evre, 'fikstur');
});

test('iki yarışmacı da hazır olunca maç başlar', (t) => {
  const k = kur(t, 3);
  k.oyna(k.ekran, 'kura');
  const [a, b] = k.oyun.taraflar.map((x) => k.bul(x.id));
  k.oyna(k.tel.find((ws) => ws !== a && ws !== b), 'hazir');
  k.oyna(a, 'hazir');
  k.oyna(a, 'hazir');
  assert.equal(k.oyun.evre, 'fikstur');
  k.oyna(k.ekran, 'kategori', { id: 'karma' });
  k.oyna(b, 'hazir');
  assert.equal(k.oyun.evre, 'tanitim');
});

test('teklif sırayla yükselir, geçersiz teklif sayılmaz, bırakınca rakip öder', (t) => {
  const k = kur(t, 2);
  k.oyna(k.ekran, 'kura');
  k.macAc();
  const ilk = k.sira();
  const diger = k.tel.find((ws) => ws !== ilk);
  k.oyna(diger, 'teklif', { miktar: 3, urun: 0 });
  for (const miktar of [0, -1, 1.5, 26, '3', null]) k.teklif(miktar);
  k.oyna(ilk, 'teklif', { miktar: 3, urun: 1 });
  k.birak(); // Ürünü açan pas geçemez.
  assert.deepEqual([k.oyun.teklif, k.oyun.evre, ilk.son.aktif.secenek.birakabilir], [0, 'teklif', false]);
  k.teklif(3);
  assert.equal(k.sira(), diger);
  k.teklif(3); // Aynı miktar yetmez.
  assert.equal(k.oyun.teklif, 3);
  k.teklif(7);
  assert.equal(k.sira(), ilk);
  k.birak();
  assert.equal(k.oyun.evre, 'satildi');
  assert.deepEqual([k.oyun.taraf(diger.oyuncu.id).para, k.oyun.taraf(diger.oyuncu.id).urunler.length], [18, 1]);
  assert.equal(k.oyun.taraf(ilk.oyuncu.id).para, 25);
  k.ilerle(A.SATILDI_MS);
  assert.equal(k.sira(), diger); // Sonraki ürüne diğer taraf başlar.
});

test('süre dolarsa açan 1 para vermiş, rakibi bırakmış sayılır', (t) => {
  const k = kur(t, 2);
  k.oyna(k.ekran, 'kura');
  k.macAc();
  const ilk = k.sira().oyuncu.id;
  k.ilerle(A.SIRA_MS);
  assert.deepEqual([k.oyun.evre, k.oyun.teklif], ['teklif', 1]);
  k.ilerle(A.SIRA_MS);
  assert.deepEqual(k.oyun.satis, { kim: ilk, fiyat: 1 });
});

test('parası biten teklif veremez; parası olan 1 paraya alır ya da rakibe bırakır', (t) => {
  const k = kur(t, 2);
  k.oyna(k.ekran, 'kura');
  k.macAc();
  const fakir = k.sira().oyuncu.id;
  k.teklif(25); // Rakip de 25 paralı olduğu için üstüne çıkamaz.
  assert.equal(k.oyun.evre, 'satildi');
  assert.equal(k.oyun.taraf(fakir).para, 0);
  const zengin = k.oyun.rakip(fakir).id;
  for (let i = 0; i < 4; i++) {
    k.ilerle(A.SATILDI_MS);
    assert.equal(k.oyun.siradaki, zengin);
    assert.deepEqual([k.oyun.enAz(), k.oyun.enCok()], [1, 1]);
    if (i % 2) k.birak(); else k.teklif(1);
    assert.equal(k.oyun.evre, 'satildi');
  }
  assert.deepEqual([k.oyun.taraf(fakir).urunler.length, k.oyun.taraf(zengin).urunler.length, k.oyun.taraf(zengin).para], [3, 2, 23]);
});

test('ikisinin de parası biterse sırayla bedava seçerler', (t) => {
  const k = kur(t, 2);
  k.oyna(k.ekran, 'kura');
  k.macAc();
  k.oyun.taraflar.forEach((x) => { x.para = 0; });
  k.birak();
  k.ilerle(A.SATILDI_MS);
  const id = k.oyun.siradaki;
  assert.deepEqual([k.oyun.enAz(), k.oyun.enCok()], [0, 0]);
  k.teklif(0);
  assert.deepEqual(k.oyun.satis, { kim: id, fiyat: 0 });
  assert.equal(k.oyun.taraf(id).para, 0);
});

test('rastgele oynanan maçlarda herkes tam 8 ürün alır, para eksiye düşmez', (t) => {
  const k = kur(t, 2);
  for (let i = 0; i < 150; i++) {
    k.oyna(k.ekran, 'kura');
    k.macAc();
    while (['teklif', 'satildi'].includes(k.oyun.evre)) {
      if (k.oyun.evre === 'satildi') k.ilerle(A.SATILDI_MS);
      else if (Math.random() < 0.3) k.birak();
      else {
        const [az, cok] = [k.oyun.enAz(), k.oyun.enCok()];
        assert.ok(az <= cok);
        k.teklif(az + Math.floor(Math.random() * (Math.min(cok, az + 4) - az + 1)));
      }
      for (const x of k.oyun.taraflar) assert.ok(x.para >= 0 && x.urunler.length <= 8);
    }
    assert.deepEqual(k.oyun.taraflar.map((x) => x.urunler.length), [8, 8]);
    for (const x of k.oyun.taraflar) assert.equal(x.para, 25 - x.urunler.reduce((s, u) => s + u.fiyat, 0));
    assert.equal(k.oyun.evre, 'sonuc'); // Oy verecek kimse yok.
    k.oyna(k.ekran, 'devam');
    assert.equal(k.oyun.evre, 'bitti');
    k.oyna(k.ekran, 'yeniTurnuva');
  }
});

test('gelecek ürünler kimseye gönderilmez', (t) => {
  const k = kur(t, 3);
  k.oyna(k.ekran, 'kura');
  k.macAc();
  k.teklif(2);
  k.birak();
  for (const ws of [k.ekran, ...k.tel]) {
    const metin = JSON.stringify(ws.son.aktif);
    for (const u of k.oyun.urunler.slice(1)) assert.ok(!metin.includes(`"${u.ad}"`), u.ad);
  }
});

test('kategoriyi büyük ekran seçer, seçilmeden maç başlamaz', (t) => {
  const k = kur(t, 2);
  k.oyna(k.ekran, 'kura');
  k.oyna(k.ekran, 'macBaslat');
  k.oyna(k.tel[0], 'kategori', { id: 's1980' }); // Telefon seçemez.
  k.oyna(k.ekran, 'kategori', { id: 'yok' });
  k.tel.forEach((ws) => k.oyna(ws, 'hazir'));
  assert.equal(k.oyun.evre, 'fikstur');
  assert.ok(k.ekran.son.aktif.kategoriler.every((x) => !x.secili));
  k.oyna(k.ekran, 'kategori', { id: 's1980' }); // İkisi de hazır: seçilince başlar.
  assert.deepEqual([k.oyun.evre, k.tel[0].son.aktif.kategori.ad], ['tanitim', '1980-2000 şarkıları']);
});

test('şampiyon taç takar, isteğe bağlı konserde kendi listesi çalar', async (t) => {
  const k = kur(t, 2);
  k.oyna(k.ekran, 'kura');
  k.macAc();
  k.urunleriBitir();
  const { kazanan } = k.oyun.sonuc;
  const liste = k.oyun.taraf(kazanan).urunler;
  k.oyna(k.ekran, 'devam');
  assert.deepEqual(k.ekran.son.oyuncular.filter((o) => o.tac).map((o) => o.id), [kazanan]);
  k.oyna(k.tel[0], 'konser'); // Telefon başlatamaz.
  assert.equal(k.oyun.evre, 'bitti');
  k.oyna(k.ekran, 'konser');
  await new Promise(setImmediate);
  assert.deepEqual([k.oyun.evre, k.ekran.son.aktif.ses, k.tel[0].son.aktif.urun.ad], ['konser', `ses${liste[0].sarki}`, liste[0].ad]);
  k.ilerle(A.SARKI_MS);
  await new Promise(setImmediate);
  assert.equal(k.tel[0].son.aktif.urun.ad, liste[1].ad);
  k.oyna(k.ekran, 'gec', { urun: 0 }); // Geç kalan dokunuş sayılmaz.
  assert.equal(k.oyun.konserNo, 1);
  for (let i = 1; i < liste.length; i++) k.oyna(k.ekran, 'gec', { urun: i });
  assert.equal(k.oyun.evre, 'bitti');
  assert.equal(k.oda.oyuncular.get(kazanan).puan, A.MAC_PUANI + A.SAMPIYON_PUANI);
  k.oyna(k.ekran, 'konser');
  k.oyna(k.ekran, 'konserBitir');
  await new Promise(setImmediate);
  assert.equal(k.oyun.evre, 'bitti');
});

test('satılan şarkı bitmeden sıradakine geçilmez, büyük ekran geçebilir', async (t) => {
  const k = kur(t, 2);
  k.oyna(k.ekran, 'kura');
  k.macAc();
  await new Promise(setImmediate);
  const [a] = k.oyun.taraflar;
  a.urunler = Array(A.EN_COK_URUN).fill({ ad: 'x' }); // Kalanlar kendiliğinden rakibe gider.
  k.ilerle(4000);
  k.teklif(1);
  k.birak();
  k.ilerle(A.SARKI_MS - 4001);
  assert.deepEqual([k.oyun.evre, k.oyun.urunNo], ['satildi', 0]);
  k.ilerle(1);
  await new Promise(setImmediate);
  // Bedava giden şarkı da çalar.
  assert.deepEqual([k.oyun.evre, k.oyun.urunNo, k.ekran.son.aktif.ses], ['satildi', 1, `ses${k.oyun.urunler[1].sarki}`]);
  k.ilerle(A.SARKI_MS - 1);
  assert.equal(k.oyun.urunNo, 1);
  k.oyna(k.tel[0], 'gec', { urun: 1 }); // Telefon geçemez.
  k.oyna(k.ekran, 'gec', { urun: 0 }); // Geç kalan dokunuş sayılmaz.
  assert.equal(k.oyun.urunNo, 1);
  k.oyna(k.ekran, 'gec', { urun: 1 });
  assert.equal(k.oyun.urunNo, 2);
});

test('şarkının kapağı herkese, sesi yalnızca büyük ekrana gider', async (t) => {
  const k = kur(t, 2);
  k.oyna(k.ekran, 'kura');
  k.macAc();
  await new Promise(setImmediate);
  k.teklif(1);
  const { sarki } = k.oyun.urunler[0];
  assert.deepEqual([k.ekran.son.aktif.urun.kapak, k.ekran.son.aktif.ses], [`kapak${sarki}`, `ses${sarki}`]);
  assert.equal(k.tel[0].son.aktif.urun.kapak, `kapak${sarki}`);
  assert.ok(!JSON.stringify(k.tel[0].son).includes(`ses${sarki}`));
});

test('izleyenler oylar; yarışmacı oy veremez, oy değişmez, eşitlikte kalan para belirler', (t) => {
  const k = kur(t, 4);
  k.oyna(k.ekran, 'kura');
  k.macAc();
  k.urunleriBitir();
  assert.equal(k.oyun.evre, 'oylama');
  const [a, b] = k.oyun.taraflar;
  const [x, y] = k.tel.filter((ws) => !k.oyun.taraf(ws.oyuncu.id));
  k.oyna(k.bul(a.id), 'oy', { kime: a.id });
  k.oyna(x, 'oy', { kime: x.oyuncu.id });
  assert.equal(k.oyun.oylar.size, 0);
  k.oyna(x, 'oy', { kime: a.id });
  k.oyna(x, 'oy', { kime: b.id });
  assert.equal(k.oyun.oylar.get(x.oyuncu.id), a.id);
  assert.equal(k.ekran.son.aktif.oySayisi.veren, 1);
  a.para = 1;
  b.para = 5;
  k.oyna(y, 'oy', { kime: b.id });
  k.ilerle(1000);
  assert.deepEqual([k.oyun.evre, k.oyun.sonuc.kazanan, k.oyun.sonuc.olcut], ['sonuc', b.id, 'para']);
  assert.equal(k.oda.oyuncular.get(b.id).puan, A.MAC_PUANI);
});

test('turnuva 2-20 kişide şampiyonla biter; kişi sayısının bir eksiği kadar maç oynanır', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  t.mock.timers.reset();
  for (const n of [2, 3, 5, 8, 13, 20]) {
    const k = kur(t, n);
    k.oyna(k.ekran, 'kura');
    let mac = 0;
    while (k.oyun.evre !== 'bitti') {
      assert.ok(++mac < 25);
      k.macAc();
      k.urunleriBitir();
      if (k.oyun.evre === 'oylama') k.ilerle(A.OY_MS);
      k.ilerle(A.SONUC_MS);
    }
    assert.equal(mac, n - 1);
    const toplam = [...k.oda.oyuncular.values()].reduce((s, o) => s + o.puan, 0);
    assert.equal(toplam, (n - 1) * A.MAC_PUANI + A.SAMPIYON_PUANI);
    assert.ok(k.ekran.son.aktif.sampiyon.ad);
    t.mock.timers.reset();
  }
});

test('maçtan çıkan hükmen kaybeder, bekleyen rakip çıkarsa üst tura geçilir', (t) => {
  const k = kur(t, 4);
  k.oyna(k.ekran, 'kura');
  k.macAc();
  const [a, b] = k.oyun.taraflar.map((x) => x.id);
  k.o.mesaj(k.ekran, { t: 'cikar', id: a });
  assert.deepEqual([k.oyun.evre, k.oyun.sonuc.kazanan, k.oyun.sonuc.olcut], ['sonuc', b, 'hukmen']);
  k.oyna(k.ekran, 'devam');
  const [c, d] = k.oyun.taraflar.map((x) => x.id);
  k.o.mesaj(k.ekran, { t: 'cikar', id: c });
  assert.deepEqual(k.oyun.taraflar.map((x) => x.id).sort(), [b, d].sort()); // Final
  k.o.mesaj(k.ekran, { t: 'cikar', id: d });
  assert.deepEqual([k.oyun.evre, k.oyun.sampiyon], ['bitti', b]);
});
