const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const net = require('node:net');
const dgram = require('node:dgram');
const { exec } = require('node:child_process');
const { WebSocketServer } = require('ws');
const QRCode = require('qrcode');
const { Odalar, OYUNLAR } = require('./odalar');

const PUBLIC = path.join(__dirname, 'public');
const SAYFALAR = { '/': 'ekran.html', '/katil': 'telefon.html' };
const TURLER = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
};

// Varsayılan ağ geçidine giden kartın adresi. UDP "connect" ağa paket göndermez,
// sadece işletim sistemine hangi kartı kullanacağını sordurur (sanal kartları eler).
function yerelAdres() {
  const yedek = () =>
    Object.values(os.networkInterfaces()).flat()
      .find((a) => a.family === 'IPv4' && !a.internal)?.address ?? 'localhost';
  return new Promise((bitti) => {
    const s = dgram.createSocket('udp4');
    s.once('error', () => { s.close(); bitti(yedek()); });
    s.connect(53, '8.8.8.8', () => {
      const { address } = s.address();
      s.close();
      bitti(address);
    });
  });
}

// Ekran bu bilgisayarda açıldıysa (localhost ya da kendi IP'si) telefonlar için güncel ağ adresi kullanılır;
// kablodan Wi-Fi'a geçince eski IP bu bilgisayarda açılmaya devam eder ama telefonlar ona ulaşamaz.
async function katilAdresi(req, kod) {
  const host = req.headers.host || 'localhost';
  const { hostname, port } = new URL(`http://${host}`);
  const { remoteAddress, localAddress } = req.socket;
  const yerel = ['localhost', '127.0.0.1', '[::1]'].includes(hostname)
    || (net.isIP(hostname) > 0 && remoteAddress === localAddress);
  const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
  const kok = yerel ? `http://${await yerelAdres()}:${port || 80}` : `${proto}://${host}`;
  return `${kok}/katil?kod=${kod}`;
}

async function istek(req, res) {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/healthz') return res.writeHead(200).end('ok'); // Render sağlık kontrolü
  if (url.pathname === '/qr.svg') {
    const kod = url.searchParams.get('kod') || '';
    if (!/^[A-Z]{4}$/.test(kod)) return res.writeHead(400).end();
    const svg = await QRCode.toString(await katilAdresi(req, kod), {
      type: 'svg', margin: 2, color: { dark: '#10231c', light: '#fff6e0' },
    });
    return res.writeHead(200, { 'Content-Type': TURLER['.svg'], 'Cache-Control': 'no-store' }).end(svg);
  }
  const dosya = path.join(PUBLIC, SAYFALAR[url.pathname] || path.normalize(url.pathname));
  const tur = TURLER[path.extname(dosya)];
  if (!dosya.startsWith(PUBLIC + path.sep) || !tur) return res.writeHead(404).end('Bulunamadı');
  fs.readFile(dosya, (hata, veri) => {
    if (hata) return res.writeHead(404).end('Bulunamadı');
    res.writeHead(200, { 'Content-Type': tur, 'Cache-Control': 'no-cache' }).end(veri);
  });
}

function sunucuOlustur({ nabizMs = 10000 } = {}) {
  const odalar = new Odalar();
  const sunucu = http.createServer((req, res) => {
    istek(req, res).catch(() => { if (!res.headersSent) res.writeHead(400); res.end(); });
  });
  const wss = new WebSocketServer({
    server: sunucu,
    path: '/ws',
    maxPayload: 4096,
    // Başka bir web sitesinin odaya bağlanmasını engeller.
    verifyClient: ({ origin, req }) => {
      if (!origin) return true;
      try { return new URL(origin).host === req.headers.host; } catch { return false; }
    },
  });
  wss.on('error', () => {}); // Dinleme hataları http sunucusunda ele alınıyor.

  wss.on('connection', (ws, req) => {
    ws.canli = true;
    ws.on('pong', () => { ws.canli = true; });
    ws.on('error', () => {});
    ws.on('close', () => odalar.koptu(ws));
    ws.on('message', async (ham) => {
      let m;
      try { m = JSON.parse(ham); } catch { return; }
      if (!m || typeof m !== 'object') return;
      try {
        if (m.t === 'ekran') {
          const oda = odalar.ekranBagla(ws, m.anahtar);
          if (oda) {
            ws.istek = req;
            oda.adres = await katilAdresi(req, oda.kod);
            odalar.yayinla(oda);
          }
        } else odalar.mesaj(ws, m);
      } catch (hata) { console.error('Mesaj işlenemedi:', hata); }
    });
  });

  // Bilgisayarın ağı oyun açıkken değişirse ekrandaki adres ve QR yenilenir.
  async function adresleriTazele() {
    for (const { oda, istek: req } of wss.clients) {
      if (!req || !oda) continue;
      const adres = await katilAdresi(req, oda.kod);
      if (adres !== oda.adres) { oda.adres = adres; odalar.yayinla(oda); }
    }
  }

  // Kilitlenen veya Wi-Fi'dan düşen telefonlar kapanış bildirmez; nabızla yakalanır.
  const nabiz = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.canli) { ws.terminate(); continue; }
      ws.canli = false;
      ws.ping();
    }
    odalar.temizle();
    adresleriTazele().catch(() => {});
  }, nabizMs);
  sunucu.on('close', () => clearInterval(nabiz));
  sunucu.wss = wss;
  return sunucu;
}

module.exports = { sunucuOlustur, OYUNLAR };

if (require.main === module) {
  const port = Number(process.env.PORT) || 2027;
  const sunucu = sunucuOlustur();
  const ekran = `http://localhost:${port}`;
  // Edge'de doğal Türkçe sesler var; bulunamazsa varsayılan tarayıcı açılır.
  const ac = () => { if (process.env.AC) exec(`start "" msedge "${ekran}" || start "" "${ekran}"`); };
  sunucu.on('error', (hata) => {
    if (hata.code !== 'EADDRINUSE') throw hata;
    console.error(`${port} numaralı kapı kullanımda. Oyun zaten açık olabilir: ${ekran}`);
    process.exitCode = 1;
  });
  sunucu.listen(port, '0.0.0.0', async () => {
    console.log(`Büyük ekran : ${ekran}`);
    console.log(`Telefonlar  : http://${await yerelAdres()}:${port}/katil`);
    console.log('Kapatmak için bu pencereyi kapat.');
    ac();
  });
}
