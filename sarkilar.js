// Şarkının kapağını ve resmi tanıtım kaydını Deezer'dan sorar. Ses dosyası indirilmez,
// ekran doğrudan Deezer'dan çalar. Bağlantı yaklaşık 15 dakika geçerli olduğu için saklanmaz.
async function sarkiGetir(id) {
  try {
    const yanit = await fetch(`https://api.deezer.com/track/${id}`, { signal: AbortSignal.timeout(5000) });
    const s = await yanit.json();
    const guvenli = (u) => (typeof u === 'string' && /^https:\/\/[\w.-]+\.dzcdn\.net\//.test(u) ? u : null);
    return { kapak: guvenli(s.album?.cover_big), ses: guvenli(s.preview) };
  } catch { return null; } // İnternet yoksa oyun resim ve isimle sürer.
}

module.exports = { sarkiGetir };
