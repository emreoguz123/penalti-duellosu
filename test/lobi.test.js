const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const http = require('node:http');
const WebSocket = require('ws');
const { sunucuOlustur } = require('../server');
const { Odalar, RENKLER, BOS_ODA_OMRU } = require('../odalar');

let sunucu, port;
before(async () => {
  sunucu = sunucuOlustur();
  sunucu.listen(0, '127.0.0.1');
  await once(sunucu, 'listening');
  port = sunucu.address().port;
});
after(() => { for (const c of sunucu.wss.clients) c.terminate(); sunucu.close(); });

let renkSira = 0;
async function istemci(ilk) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  const gelen = [];
  const bekleyen = new Set();
  ws.on('message', (h) => { gelen.push(JSON.parse(h)); for (const b of bekleyen) b(); });
  const kapandi = once(ws, 'close').then(([kod]) => kod);
  await once(ws, 'open');
  const c = {
    ws, kapandi,
    // Renk belirtilmezse sıradaki renk verilir.
    gonder: (m) => ws.send(JSON.stringify(m.ad ? { renk: RENKLER[renkSira++ % RENKLER.length].renk, ...m } : m)),
    // Koşula uyan ilk mesajı bekler ve öncekilerle birlikte kuyruktan alır.
    bekle: (kosul) => new Promise((tamam, ret) => {
      const sure = setTimeout(() => { bekleyen.delete(bak); ret(new Error('Mesaj gelmedi: ' + JSON.stringify(gelen))); }, 2000);
      const bak = () => {
        const i = gelen.findIndex(kosul);
        if (i < 0) return;
        clearTimeout(sure); bekleyen.delete(bak);
        tamam(gelen.splice(0, i + 1).at(-1));
      };
      bekleyen.add(bak); bak();
    }),
  };
  if (ilk) c.gonder(ilk);
  return c;
}
const durum = (kosul = () => true) => (m) => m.t === 'durum' && kosul(m);
async function odaAc() {
  const ekran = await istemci({ t: 'ekran' });
  return { ekran, ...(await ekran.bekle(durum())) };
}

test('telefon katılınca iki tarafta da görünür, anahtar sızmaz', async () => {
  const { ekran, kod } = await odaAc();
  const tel = await istemci({ t: 'katil', kod: kod.toLowerCase(), ad: '  Ayşe   Nur ' });
  const { anahtar } = await tel.bekle((m) => m.t === 'katildin');
  const d = await ekran.bekle(durum((m) => m.oyuncular.length === 1));
  assert.equal(d.oyuncular[0].ad, 'Ayşe Nur');
  assert.equal(d.oyuncular[0].bagli, true);
  const t = await tel.bekle(durum());
  assert.equal(t.benId, d.oyuncular[0].id);
  assert.ok(!JSON.stringify([d.oyuncular, t]).includes(anahtar));
  assert.equal(t.anahtar, undefined);
});

test('hatalı kod, boş ad ve aynı ad reddedilir', async () => {
  const { kod } = await odaAc();
  const a = await istemci({ t: 'katil', kod: 'OOOO', ad: 'Can' });
  assert.equal((await a.bekle((m) => m.t === 'katilHata')).alan, 'kod');
  a.gonder({ t: 'katil', kod, ad: '   ' });
  assert.equal((await a.bekle((m) => m.t === 'katilHata')).alan, 'ad');
  a.gonder({ t: 'katil', kod, ad: 'Işıl' });
  await a.bekle((m) => m.t === 'katildin');
  const b = await istemci({ t: 'katil', kod, ad: 'IŞIL' });
  assert.equal((await b.bekle((m) => m.t === 'katilHata')).alan, 'ad');
});

test('kopan telefon aynı kişi olarak geri döner', async () => {
  const { ekran, kod } = await odaAc();
  const tel = await istemci({ t: 'katil', kod, ad: 'Can' });
  const { anahtar } = await tel.bekle((m) => m.t === 'katildin');
  const { id } = (await ekran.bekle(durum((m) => m.oyuncular.length))).oyuncular[0];
  tel.ws.terminate();
  await ekran.bekle(durum((m) => m.oyuncular[0]?.bagli === false));
  await istemci({ t: 'katil', kod, anahtar });
  const d = await ekran.bekle(durum((m) => m.oyuncular[0]?.bagli));
  assert.deepEqual(d.oyuncular.map((o) => o.id), [id]);
});

test('ikinci sekme ilkini kapatır, oyuncu bağlı kalır', async () => {
  const { ekran, kod } = await odaAc();
  const bir = await istemci({ t: 'katil', kod, ad: 'Can' });
  const { anahtar } = await bir.bekle((m) => m.t === 'katildin');
  const iki = await istemci({ t: 'katil', kod, anahtar });
  assert.equal(await bir.kapandi, 4001);
  iki.gonder({ t: 'yanSon' });
  await ekran.bekle((m) => m.t === 'yanSon');
  ekran.gonder({ t: 'oyunSec', id: 'tombala' });
  assert.equal((await ekran.bekle(durum((m) => m.oyun))).oyuncular[0].bagli, true);
});

test('ekran yenilenince aynı oda sürer', async () => {
  const { ekran, kod, anahtar } = await odaAc();
  ekran.ws.close();
  await ekran.kapandi;
  const yeni = await istemci({ t: 'ekran', anahtar });
  assert.equal((await yeni.bekle(durum())).kod, kod);
});

test('oyun seçimi telefona gider; telefon ekran yetkisi kullanamaz', async () => {
  const { ekran, kod } = await odaAc();
  const tel = await istemci({ t: 'katil', kod, ad: 'Can' });
  const { benId } = await tel.bekle(durum());
  tel.gonder({ t: 'oyunSec', id: 'ipucu' });
  tel.gonder({ t: 'cikar', id: benId });
  tel.gonder({ t: 'yanSon' });
  await ekran.bekle((m) => m.t === 'yanSon');
  ekran.gonder({ t: 'oyunSec', id: 'bilgi' });
  assert.equal((await tel.bekle(durum((m) => m.oyun))).oyun, 'bilgi');
  ekran.gonder({ t: 'cikar', id: benId });
  assert.equal(await tel.kapandi, 4002);
  await ekran.bekle(durum((m) => m.oyuncular.length === 0));
});

test('21. kişi giremez, bozuk mesaj sunucuyu düşürmez', async () => {
  const { kod } = await odaAc();
  await Promise.all(Array.from({ length: 20 }, async (_, i) => {
    const t = await istemci({ t: 'katil', kod, ad: `Kişi ${i}`, renk: RENKLER[i].renk });
    await t.bekle((m) => m.t === 'katildin');
  }));
  const son = await istemci();
  son.ws.send('{bozuk'); son.ws.send('null');
  son.gonder({ t: 'katil', kod, ad: 'Fazla' });
  assert.match((await son.bekle((m) => m.t === 'katilHata')).mesaj, /dolu/);
});

test('alınan renk ikinci kişiye verilmez, form canlı güncellenir', async () => {
  const { ekran, kod } = await odaAc();
  const [kirmizi, mavi] = [RENKLER[0].renk, RENKLER[9].renk];
  const b = await istemci({ t: 'odaBak', kod });
  assert.ok((await b.bekle((m) => m.t === 'renkler')).renkler.every((r) => !r.dolu));
  await istemci({ t: 'katil', kod, ad: 'Ali', renk: kirmizi });
  const { renkler } = await b.bekle((m) => m.t === 'renkler' && m.renkler.some((r) => r.dolu));
  assert.deepEqual(renkler.filter((r) => r.dolu).map((r) => r.renk), [kirmizi]);
  for (const renk of [kirmizi, '#123456', null]) {
    b.gonder({ t: 'katil', kod, ad: 'Veli', renk });
    assert.equal((await b.bekle((m) => m.t === 'katilHata')).alan, 'renk');
  }
  b.gonder({ t: 'katil', kod, ad: 'Veli', renk: mavi });
  await b.bekle((m) => m.t === 'katildin');
  const d = await ekran.bekle(durum((m) => m.oyuncular.length === 2));
  assert.deepEqual(d.oyuncular.map((o) => o.renk), [kirmizi, mavi]);
  // Çıkarılan kişinin rengi boşa çıkar.
  ekran.gonder({ t: 'cikar', id: d.oyuncular[0].id });
  const c = await istemci({ t: 'katil', kod, ad: 'Ece', renk: kirmizi });
  await c.bekle((m) => m.t === 'katildin');
});

test('puanı çok olan başa geçer, eşitlikte önce katılan önde', () => {
  const o = new Odalar();
  const sahte = () => ({ readyState: 1, send(m) { this.son = JSON.parse(m); }, close() {} });
  const ekran = sahte();
  const oda = o.ekranBagla(ekran);
  ['Ali', 'Veli', 'Can'].forEach((ad, i) => o.katil(sahte(), { kod: oda.kod, ad, renk: RENKLER[i].renk }));
  const idler = [...oda.oyuncular.keys()];
  o.puanEkle(oda, idler[2], 50);
  assert.deepEqual(ekran.son.oyuncular.map((x) => x.ad), ['Can', 'Ali', 'Veli']);
  o.puanEkle(oda, idler[1], 50);
  o.puanEkle(oda, idler[1], 10);
  assert.deepEqual(ekran.son.oyuncular.map((x) => [x.ad, x.puan]), [['Veli', 60], ['Can', 50], ['Ali', 0]]);
});

test('sayfalar açılır, proje dosyaları dışarı verilmez', async () => {
  const al = (yol) => new Promise((tamam, ret) => {
    http.get({ host: '127.0.0.1', port, path: yol }, (r) => { r.resume(); tamam(r.statusCode); }).on('error', ret);
  });
  for (const yol of ['/', '/katil?kod=ABCD', '/stil.css', '/ortak.js', '/qr.svg?kod=ABCD']) assert.equal(await al(yol), 200, yol);
  for (const yol of ['/../server.js', '/..%2fserver.js', '/..\\server.js', '/server.js']) assert.equal(await al(yol), 404, yol);
  assert.equal(await al('/qr.svg?kod=x'), 400);
});

test('boş oda süresi dolunca silinir', () => {
  const o = new Odalar();
  const ws = { readyState: 1, send() {}, close() {} };
  o.ekranBagla(ws);
  o.temizle(Date.now() + BOS_ODA_OMRU + 1000);
  assert.equal(o.odalar.size, 1);
  o.koptu(ws);
  o.temizle(Date.now() + BOS_ODA_OMRU + 1000);
  assert.equal(o.odalar.size, 0);
});
