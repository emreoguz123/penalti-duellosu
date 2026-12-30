// Açık arttırma kategorileri. Her maça bir kategori gelir, 16 ürünün hepsi karışık sırayla çıkar.
// soru: maç sonunda izleyenlere sorulur. Ürün: [resim, ad] ya da [resim, ad, sanatçı, Deezer şarkı numarası].
const LISTE = 'Kimin çalma listesi daha iyi?';
const KATEGORILER = [
  { id: 's2020', ad: '2020 sonrası şarkılar', resim: '🎧', soru: LISTE, urunler: [
    ['🃏', 'Hileli', 'manifest & Ajda Pekkan', 3995001921], ['💔', 'Sebebi Yar', 'BLOK3', 4046076601], ['🙌', 'Eller Üzer', 'Serkan Nişancı', 3784524242], ['☯️', 'Yin Yang', 'Motive', 3836787111],
    ['⏳', 'Zamansızdık', 'manifest', 3210164341], ['💊', 'Antidepresan', 'Mabel Matiz & Mert Demir', 1987377507], ['🔥', 'Ateşe Düştüm', 'Mert Demir', 2455401785], ['😌', 'Pişman Değilim', 'Semicenk', 2295164715],
    ['🤷', 'Bilmem Mi?', 'Sefo', 2773064381], ['🕊️', 'Martılar', 'Edis', 1271967402], ['😈', 'Uslanmıyor Bu', 'Zeynep Bastık', 837574842], ['🌃', 'Krvn', 'UZI', 1257129982],
    ['🤔', 'Belki', 'Dedublüman', 1834594557], ['🐎', 'Ali Cabbar', 'Emir Can İğrek', 2296460255], ['👋', 'Geççek', 'Tarkan', 1640528652], ['🫂', 'Bi’ Tek Ben Anlarım', 'KÖFN', 1665420882],
  ] },
  { id: 's2010', ad: '2010-2020 şarkıları', resim: '📱', soru: LISTE, urunler: [
    ['📢', 'Bangır Bangır', 'Gülşen', 99111914], ['📨', 'Yolla', 'Tarkan', 377898981], ['🏔️', 'Yankı', 'Simge', 118116196], ['🕴️', 'Janti', 'Murat Boz', 121789384],
    ['👸', 'Prenses', 'Hadise', 82089912], ['👤', 'Yabancı', 'Sıla', 74684371], ['🍃', 'Öyle Kolaysa', 'Mabel Matiz', 3580157681], ['💍', 'Benim Ol', 'Edis', 1620975822],
    ['📵', 'Cevapsız Çınlama', 'Emrah Karaduman & Aleyna Tilki', 129734002], ['🌙', 'Geceler', 'Ezhel', 425605932], ['👁️', 'Ela', 'Reynmen', 709423212], ['👗', 'Eteği Belinde', 'Manuş Baba', 355502461],
    ['🙏', 'İstersen', 'Buray', 104060910], ['🤫', 'Suspus', 'Ceza', 144314816], ['🤝', 'Değmesin Ellerimiz', 'Model', 66134272], ['🏠', 'Mekanın Sahibi', 'Norm Ender', 714236882],
  ] },
  { id: 's2000', ad: '2000-2010 şarkıları', resim: '💿', soru: LISTE, urunler: [
    ['🐑', 'Kuzu Kuzu', 'Tarkan', 16412320], ['💋', 'Dudu', 'Tarkan', 113218880], ['🌹', 'Senden Daha Güzel', 'Duman', 7511204], ['🏆', 'Every Way That I Can', 'Sertab Erener', 617431],
    ['🎨', 'Bir Kadın Çizeceksin', 'maNga', 74585223], ['😔', 'Bir Derdim Var', 'Mor ve Ötesi', 77595996], ['✨', 'Çakkıdı', 'Kenan Doğulu', 1545240732], ['🔴', 'Kırmızı', 'Hande Yener', 79246919],
    ['😮‍💨', 'Of Of', 'Gülşen', 121386570], ['💃', 'Dansöz', 'Serdar Ortaç', 66156296], ['🧩', 'Paramparça', 'Teoman', 531230911], ['🚶', 'Afili Yalnızlık', 'Emre Aydın', 568065],
    ['🎤', 'Holocaust', 'Ceza', 98910182], ['🗡️', 'Zalim', 'Yalın', 3346430621], ['🔄', 'Sil Baştan', 'Şebnem Ferah', 68054845], ['🥁', 'Düm Tek Tek', 'Hadise', 3170530],
  ] },
  { id: 's1980', ad: '1980-2000 şarkıları', resim: '📼', soru: LISTE, urunler: [
    ['🌸', 'Gülpembe', 'Barış Manço', 66133750], ['🫏', 'Arkadaşım Eşek', 'Barış Manço', 66191765], ['💎', 'Firuze', 'Sezen Aksu', 3518891051], ['👏', 'Hadi Bakalım', 'Sezen Aksu', 3518914281],
    ['😘', 'Şımarık', 'Tarkan', 16412330], ['💝', 'Hepsi Senin mi', 'Tarkan', 16412306], ['🧍', 'Ele Güne Karşı', 'MFÖ', 64366726], ['🌧️', 'Islak Islak', 'Cem Karaca', 66134861],
    ['🚗', 'Araba', 'Mustafa Sandal', 77573300], ['🧸', 'Benimle Oynama', 'Burak Kut', 68934169], ['📞', 'Abone', 'Yonca Evcimik', 2366873035], ['😎', 'Yaparım Bilirsin', 'Kenan Doğulu', 2086564127],
    ['💌', 'Özledim', 'İzel, Çelik, Ercan', 3292932491], ['💙', 'Mavi Mavi', 'İbrahim Tatlıses', 3299498141], ['🌍', 'Vazgeçtim Dünyadan', 'Şebnem Ferah', 68055347], ['🌊', 'Med Cezir', 'Levent Yüksel', 66134967],
  ] },
  { id: 'karma', ad: 'Mega karma', resim: '🪩', soru: LISTE, urunler: [
    ['🧘', 'Sakin Ol', 'Sertab Erener', 66157562], ['😍', 'Kıl Oldum', 'Tarkan', 7170100], ['🌜', 'Her Gece', 'Mirkelam', 64318981], ['🌶️', 'Karabiberim', 'Serdar Ortaç', 66157441],
    ['🌫️', 'Depresyondayım', 'Göksel', 76238634], ['🙇', 'Afedersin', 'Demet Akalın', 3279067521], ['💨', 'Püf', 'Murat Boz', 3292974361], ['🌎', 'Böyle Kahpedir Dünya', 'Gripin', 858473012],
    ['❤️', 'Kalbimin Tek Sahibine', 'İrem Derici', 77934243], ['🚫', 'Sıfır Tolerans', 'Hadise', 375998081], ['💘', 'Aşkın Olayım', 'Simge', 502960552], ['👑', 'Demet Akalın', 'Ben Fero', 626596292],
    ['🍭', 'Lolipop', 'Gülşen', 1677455997], ['🙃', 'Kusura Bakma', 'BLOK3', 3674591422], ['🩷', 'Toz Pembe', 'manifest', 4117122961], ['🍳', 'COOOK PARDON', 'Lvbel C5 & AKDO', 3552721611],
  ] },
];

module.exports = KATEGORILER.map((k) => ({
  ...k, urunler: k.urunler.map(([resim, ad, kim = '', sarki = null]) => ({ resim, ad, kim, sarki })),
}));
