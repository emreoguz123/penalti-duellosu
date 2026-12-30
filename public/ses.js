// Konuşma ve ses efektleri. Efektler tarayıcıda üretilir, ses dosyası gerekmez.
const ses = (() => {
  let acik = true;
  let ctx = null;

  // Tarayıcı, sayfaya bir kez tıklanmadan ses çıkarmaya izin vermez.
  addEventListener('pointerdown', () => {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
  });

  // Edge'deki "Natural" sesler çok daha canlı; varsa onlar seçilir.
  function turkce() {
    const puan = (s) => (/natural/i.test(s.name) ? 2 : 0) + (s.localService ? 0 : 1);
    return (window.speechSynthesis?.getVoices() ?? [])
      .filter((s) => s.lang.toLowerCase().startsWith('tr'))
      .sort((a, b) => puan(b) - puan(a))[0];
  }

  // cosku: 0 sakin, 1 coşkulu, 2 çok coşkulu. ekle: önceki cümle bitince söyle.
  function oku(metin, { cosku = 1, ekle = false } = {}) {
    const s = acik && turkce();
    if (!s) return;
    if (!ekle) speechSynthesis.cancel();
    const soz = new SpeechSynthesisUtterance(metin);
    soz.voice = s;
    soz.lang = s.lang;
    soz.pitch = [1, 1.2, 1.4][cosku];
    soz.rate = [1, 1.08, 1.15][cosku];
    speechSynthesis.speak(soz);
  }

  function nota(frekans, bas, sure, { tip = 'triangle', guc = 0.18, bitis = frekans } = {}) {
    const t = ctx.currentTime + bas;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = tip;
    o.frequency.setValueAtTime(frekans, t);
    o.frequency.exponentialRampToValueAtTime(bitis, t + sure);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(guc, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + sure);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + sure + 0.02);
  }

  const EFEKT = {
    tik: () => nota(880, 0, 0.07, { tip: 'square', guc: 0.05 }),
    sec: () => { nota(660, 0, 0.12); nota(990, 0.07, 0.16); },
    // Torbadan düşen tahta taş.
    tas: () => [0, 0.09, 0.16, 0.21].forEach((b, i) => nota(420 - i * 45, b, 0.06, { tip: 'square', guc: 0.07 })),
    bagirdi: () => { for (let i = 0; i < 12; i++) nota(130 + i * 5, i * 0.07, 0.08, { tip: 'sawtooth', guc: 0.05 + i * 0.008 }); },
    // Her doğru sayıda ses biraz daha tizleşir.
    dogru: (kacinci) => nota(440 * 2 ** (Math.min(kacinci, 15) / 12), 0, 0.25),
    yanlis: () => { nota(220, 0, 0.35, { tip: 'sawtooth', bitis: 110 }); nota(165, 0.3, 0.6, { tip: 'sawtooth', bitis: 70 }); },
    kazandi: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => nota(f, i * 0.13, i === 5 ? 0.8 : 0.2, { guc: 0.22 })),
  };
  function efekt(ad, ...ek) { if (acik && ctx?.state === 'running') EFEKT[ad](...ek); }

  return {
    oku, efekt,
    get acik() { return acik; },
    ayarla(yeni) { acik = yeni; if (!acik) this.sus(); },
    degistir() { this.ayarla(!acik); },
    sus() { window.speechSynthesis?.cancel(); },
  };
})();
