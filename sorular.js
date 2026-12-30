// 2026 bilgi yarışması soruları. siklar[0] her zaman doğru cevaptır; oyunda karıştırılır.
// grup: aynı gruptakiler yarışmada buradaki sırayla gelir (sonrakinin açıklaması öncekinin cevabını verebilir).
// gorselSonra: fotoğraf cevabı ele verdiği için ancak cevapla birlikte açılır.
// Fotoğraf: public/gorsel/<id>.jpg veya .png varsa kendiliğinden kullanılır, künyesi kunye.json'dadır.
const fs = require('node:fs');
const path = require('node:path');

const SORULAR = [
  {
    id: 'dk-sampiyon', soru: '2026 Dünya Kupası’nı hangi ülke kazandı?', gorselSonra: true,
    siklar: ['İspanya', 'Arjantin', 'Fransa', 'İngiltere'],
    bilgi: 'İspanya, finalde Arjantin’i uzatmada Ferran Torres’in golüyle 1-0 yendi.',
    kaynak: 'https://www.aljazeera.com/sports/2026/7/20/mbappe-takes-home-second-golden-boot-spain-sweeps-world-cup-awards',
  },
  {
    id: 'dk-abd', soru: '2026 Dünya Kupası’ndaki tek galibiyetimizi hangi takıma karşı aldık?', gorselSonra: true,
    siklar: ['ABD', 'Avustralya', 'Paraguay', 'Meksika'],
    bilgi: 'Ev sahibi ABD’yi, Kaan Ayhan’ın 90+8’de attığı golle 3-2 yendik.',
    kaynak: 'https://tr.euronews.com/2026/06/26/a-milli-takim-abdyi-3-2-maglup-ederek-dunya-kupasina-galibiyetle-veda-etti',
  },
  {
    id: 'voleybol-final', grup: 'voleybol', soru: 'Filenin Sultanları, 2026 Avrupa Şampiyonası finalinde hangi ülkeyi yendi?',
    siklar: ['İtalya', 'Sırbistan', 'Polonya', 'Hollanda'],
    bilgi: 'İstanbul’daki finali 3-2 kazandık ve üst üste ikinci kez Avrupa şampiyonu olduk.',
    kaynak: 'https://tr.euronews.com/2026/09/06/filenin-sultanlari-ust-uste-ikinci-kez-avrupa-sampiyonu-turkiye-italyayi-3-2-ile-gecti',
  },
  {
    id: 'voleybol-mvp', grup: 'voleybol', soru: '2026 Kadınlar Avrupa Voleybol Şampiyonası’nın en değerli oyuncusu kim seçildi?', gorselSonra: true,
    siklar: ['Melissa Vargas', 'Ebrar Karakurt', 'Eda Erdem', 'Zehra Güneş'],
    bilgi: 'Vargas, İtalya’yı 3-2 yendiğimiz finalde 28 sayı attı.',
    kaynak: 'https://www.ntv.com.tr/sporskor/filenin-sultanlari-ust-uste-ikinci-kez-sampiyon-1740669',
  },
  {
    id: 'sampiyonlar-ligi', soru: 'Budapeşte’deki finalle 2026 UEFA Şampiyonlar Ligi’ni kim kazandı?',
    siklar: ['Paris Saint-Germain', 'Arsenal', 'Real Madrid', 'Bayern Münih'],
    bilgi: 'PSG, 1-1 biten finalde Arsenal’i penaltılarla geçti ve kupayı üst üste ikinci kez aldı.',
    kaynak: 'https://www.uefa.com/uefachampionsleague/news/02a5-20c02e59f219-15e92acdc717-1000--paris-retain-champions-league-holders-edge-arsenal-on-penalties/',
  },
  {
    id: 'ballon-dor', soru: '2026 Ballon d’Or (Altın Top) ödülünü erkeklerde kim kazandı?', gorselSonra: true,
    siklar: ['Harry Kane', 'Kylian Mbappé', 'Lamine Yamal', 'Rodri'],
    bilgi: 'Kane, 2001’deki Michael Owen’dan sonra ödülü alan ilk İngiliz futbolcu oldu.',
    kaynak: 'https://www.uefa.com/uefachampionsleague/news/02aa-21ec47378e70-b29defb43769-1000--harry-kane-wins-2026-men-s-ballon-d-or/',
  },
  {
    id: 'emre-sakci', soru: 'Aralık 2026’da dünya şampiyonu olan Emre Sakçı hangi sporu yapıyor?', gorselSonra: true,
    siklar: ['Yüzme', 'Güreş', 'Okçuluk', 'Halter'],
    bilgi: 'Pekin’deki Kısa Kulvar Dünya Şampiyonası’nda 50 metre kurbağalamada altın madalya kazandı.',
    kaynak: 'https://www.ntv.com.tr/sporskor/milli-yuzucu-emre-sakci-dunya-sampiyonu-oldu-1754208',
  },
  {
    id: 'eurovision', grup: 'bulgaristan', soru: '2026 Eurovision Şarkı Yarışması’nı hangi ülke kazandı?', gorselSonra: true,
    siklar: ['Bulgaristan', 'Romanya', 'Avusturya', 'İsveç'],
    bilgi: 'DARA, “Bangaranga” şarkısıyla ülkesine ilk Eurovision birinciliğini getirdi.',
    kaynak: 'https://www.npr.org/2026/05/16/nx-s1-5824393/eurovision-winner-dara-bangaranga-bulgaria-vienna-austria',
  },
  {
    id: 'euro', grup: 'bulgaristan', soru: '1 Ocak 2026’da hangi komşumuz avro kullanmaya başladı?', gorselSonra: true,
    siklar: ['Bulgaristan', 'Gürcistan', 'Yunanistan', 'Ermenistan'],
    bilgi: 'Bulgaristan levayı bıraktı ve avro bölgesinin 21. üyesi oldu.',
    kaynak: 'https://trade.ec.europa.eu/access-to-markets/en/news/bulgaria-adopts-euro-1-january-2026',
  },
  {
    id: 'nato', soru: 'Temmuz 2026’daki NATO Liderler Zirvesi hangi şehirde yapıldı?', gorselSonra: true,
    siklar: ['Ankara', 'Antalya', 'İstanbul', 'İzmir'],
    bilgi: 'Zirve 7-8 Temmuz’da Beştepe’de yapıldı. Türkiye en son 2004’te İstanbul’da ev sahibi olmuştu.',
    kaynak: 'https://www.ntv.com.tr/turkiye/tarihi-nato-zirvesinde-ikinci-gun-liderler-zirve-icin-bestepede-1731896',
  },
  {
    id: 'cop31', soru: 'Birleşmiş Milletler iklim zirvesi COP31, Kasım 2026’da hangi şehirde toplandı?', gorselSonra: true,
    siklar: ['Antalya', 'İzmir', 'İstanbul', 'Bursa'],
    bilgi: 'Dünyanın en büyük iklim toplantısı ilk kez Türkiye’de yapıldı.',
    kaynak: 'https://en.wikipedia.org/wiki/2026_United_Nations_Climate_Change_Conference',
  },
  {
    id: 'bad-bunny', grup: 'badbunny', soru: '2026’da hem Yılın Albümü Grammy’sini alan hem Super Bowl devre arasında sahneye çıkan kim?', gorselSonra: true,
    siklar: ['Bad Bunny', 'The Weeknd', 'Bruno Mars', 'Kendrick Lamar'],
    bilgi: 'Bad Bunny’nin albümü, bu ödülü alan ilk tamamı İspanyolca albüm oldu.',
    kaynak: 'https://www.guinnessworldrecords.com/news/2026/2/bad-bunnys-record-breaking-week-spreading-love-from-the-grammys-to-the-super-bowl',
  },
  {
    id: 'gta', soru: '19 Kasım 2026’da çıkıp ilk gününde satış rekoru kıran video oyunu hangisi?',
    siklar: ['GTA VI', 'The Elder Scrolls VI', 'EA Sports FC 27', 'Half-Life 3'],
    bilgi: 'Yapımcısına göre oyun ilk gününde 3,79 milyar dolarlık sattı.',
    kaynak: 'https://www.washingtonpost.com/entertainment/video-games/2026/11/20/grand-theft-auto-vi-makes-379b-day-biggest-media-launch-ever/',
  },
  {
    id: 'sarki', soru: '2026’da Spotify’da Türkiye’nin en çok dinlenen şarkısı hangisi oldu?', gorselSonra: true,
    siklar: ['Hileli', 'Kusura Bakma', 'Yin Yang', 'Sebebi Yar'],
    bilgi: 'manifest ile Ajda Pekkan’ın düeti hem yazın hem de yılın en çok dinlenen şarkısı oldu.',
    kaynak: 'https://www.diken.com.tr/spotify-2026-karnesi-turkiyede-en-cok-dinlenen-sarkilar-ve-sanatcilar/',
  },
  {
    id: 'yt-kanal', soru: 'Toplam izlenmeye göre Türkiye’nin en çok izlenen YouTube kanalı hangisi?',
    siklar: ['netd müzik', 'Enes Batur', 'Çok Güzel Hareketler', 'CZN Burak'],
    bilgi: 'Şubat 2026’da netd müzik’in toplam izlenmesi yaklaşık 50 milyardı. İkinci sıradaki Sevimli Dostlar 17 milyarda kaldı.',
    kaynak: 'https://www.tamindir.com/haber/youtube-en-cok-izlenen-turk-kanallari-subat-2026_106093/',
  },
  {
    id: 'yt-video', soru: '2026’da Türkiye’de YouTube’da en çok izlenen müzik videosu hangi şarkınındı?',
    siklar: ['Sebebi Yar', 'Hileli', 'Kusura Bakma', 'Eller Üzer'],
    bilgi: 'BLOK3’ün canlı performans kaydı 245 milyon kez izlendi.',
    kaynak: 'https://muzikonair.com/turkiye-muzik-raporu-2026-aciklandi-spotify-ve-youtube-listelerinde-dikkat-ceken-degisim/',
  },
  {
    id: 'orkun', soru: 'Orkun Işıtmak, Temmuz 2026’da İspanya’da hangi yarışmayı tamamladı?',
    siklar: ['Ironman', 'Spartan Race', 'Hyrox', 'Ultra maraton'],
    bilgi: '30 günlük hazırlıkla 3,8 km yüzdü, 180 km pedal çevirdi ve 42 km koştu. Yaklaşık 13 buçuk saat sürdü.',
    kaynak: 'https://www.haberturk.com/magazin/orkun-isitmak-ironman-vitoria-gasteiz-i-13-saat-30-dakikada-tamamladi-3898362',
  },
  {
    id: 'dizi', soru: 'Reyting ortalamasına göre 2026’nın en çok izlenen dizisi hangisi oldu?', gorselSonra: true,
    siklar: ['Taşacak Bu Deniz', 'Uzak Şehir', 'Yeraltı', 'Sevdiğim Sensin'],
    bilgi: 'Başrollerinde Ulaş Tuna Astepe ve Deniz Baysal var. İkinci sırada Uzak Şehir yer aldı.',
    kaynak: 'https://ekranom.com/2026-en-cok-izlenen-diziler/',
  },
  {
    // Tüm filmlerde Örümcek-Adam az farkla öndeydi ve sıra değişebilirdi; bu yüzden "yerli" soruluyor.
    id: 'film', soru: '2026’da sinemada en çok izlenen yerli film hangisi oldu?', gorselSonra: true,
    siklar: ['2 Aile Arasında', 'D.I.S.C.O.', 'Gupi ve Gülmeyen Kral', 'Çakallarla Dans 8'],
    bilgi: 'Engin Günaydın ve Demet Evgar’ın filmi 4 Aralık’ta çıktı, üç haftadan kısa sürede 2,6 milyon seyirciyi geçti.',
    kaynak: 'https://www.milliirade.com/2026da-turkiyenin-en-cok-izlenen-10-filmi-zirveye-hangi-yapim-yerlesti',
  },
  {
    id: 'covid', soru: '2026’nın sonunda vakaları yeniden artan COVID-19’un ilk ortaya çıkışının üzerinden kaç yıl geçti?',
    siklar: ['7 yıl', '4 yıl', '5 yıl', '9 yıl'],
    bilgi: 'İlk vakalar Aralık 2019’da Çin’in Wuhan kentinde görüldü. Türkiye’deki ilk vaka Mart 2020’de açıklandı.',
    kaynak: 'https://www.sozcu.com.tr/covid-19-yeni-varyantiyla-hortladi-turkiye-de-vakalar-artiyor-uzmanlardan-yas-uyarisi-geldi-p389581',
  },
  {
    id: 'rapci', soru: '2026’da Spotify’da Türkiye’nin en çok dinlenen yerli rapçisi kim oldu?',
    siklar: ['Motive', 'UZI', 'BLOK3', 'Lvbel C5'],
    bilgi: 'Motive tüm sanatçılar arasında da birinci oldu. Geçen yılın lideri BLOK3 üçüncü sıraya indi.',
    kaynak: 'https://www.diken.com.tr/spotify-2026-karnesi-turkiyede-en-cok-dinlenen-sarkilar-ve-sanatcilar/',
  },
  {
    id: 'kadin-sanatci', soru: '2026’da Spotify’da Türkiye’nin en çok dinlenen solo kadın sanatçısı kim oldu?', gorselSonra: true,
    siklar: ['Sezen Aksu', 'Ebru Gündeş', 'Gülşen', 'Ajda Pekkan'],
    bilgi: 'Sezen Aksu bu unvanı 2017’den beri kimseye bırakmadı.',
    kaynak: 'https://www.birgun.net/haber/spotify-wrapped-2026-yayinlandi-en-cok-hangi-isimler-dinlendi-749927',
  },
  {
    id: 'eller-uzer', soru: 'Yılın en çok dinlenen 5 şarkısından biri olan “Eller Üzer”i kim söylüyor?',
    siklar: ['Serkan Nişancı', 'Kahraman Deniz', 'Can Ozan', 'Batuhan Kordel'],
    bilgi: 'Şarkı, Spotify Türkiye’nin 2026 listesinde beşinci sırada yer aldı.',
    kaynak: 'https://www.diken.com.tr/spotify-2026-karnesi-turkiyede-en-cok-dinlenen-sarkilar-ve-sanatcilar/',
  },
  {
    id: 'sarki-sozu', soru: 'Google’ın 2026 Türkiye arama trendlerinde hangi şarkının sözleri ilk sıradaydı?',
    siklar: ['Ha Leylim', 'Training Season', 'Perperişan', 'Toz Pembe'],
    bilgi: 'Google’ın 2026 arama trendlerinde “Ha Leylim” şarkı sözlerinde ilk sırada yer aldı.',
    kaynak: 'https://www.ntv.com.tr/turkiye/galeri-google-2026-yilinin-arama-trendlerini-duyurdu-turkiyede-bu-yil-en-cok-neler-arandi-1754693',
  },
  {
    id: 'dunya-sanatci', grup: 'badbunny', soru: '2026’da Spotify’da dünyanın en çok dinlenen sanatçısı kim oldu?', gorselSonra: true,
    siklar: ['Bad Bunny', 'Drake', 'Taylor Swift', 'The Weeknd'],
    bilgi: 'Bad Bunny’yi Drake ve Taylor Swift izledi.',
    kaynak: 'https://www.diken.com.tr/spotify-2026-karnesi-turkiyede-en-cok-dinlenen-sarkilar-ve-sanatcilar/',
  },
  {
    id: 'istanbul-konseri', soru: 'Mayıs 2026’da Atatürk Olimpiyat Stadyumu’nda 118 bin kişiye konser veren rapçi kim?', gorselSonra: true,
    siklar: ['Kanye West', 'Travis Scott', 'Eminem', 'Drake'],
    bilgi: 'Ye adıyla sahneye çıktı. Organizasyon, bunun en kalabalık stadyum konseri olduğunu duyurdu.',
    kaynak: 'https://ankahaber.net/haber/detay/dunya_rekoru_istanbulda_kanye_westle_kirildiataturk_olimpiyat_stadyumundaki_konsere_118_bin_kisi_katildi_314168',
  },
  {
    id: 'internet-dizi', soru: 'JustWatch’a göre 2026’nın ilk yarısında Türkiye’nin en çok izlenen internet dizisi hangisi?',
    siklar: ['Prens', 'Masumiyet Müzesi', 'FROM', 'House of the Dragon'],
    bilgi: 'Yerli komedi Prens, FROM’u kıl payı geçti. Masumiyet Müzesi üçüncü oldu.',
    kaynak: 'https://episodedergi.com/justwatch-turkiyenin-dijitaldeki-sampiyonlari/',
  },
  {
    id: 'survivor', soru: 'Survivor 2026’nın şampiyonu kim oldu?', gorselSonra: true,
    siklar: ['Mert Nobre', 'Nagihan Karadere', 'Ramazan Sarı', 'Sercan Yıldırım'],
    bilgi: 'Eski futbolcu Mert Nobre, finalde Nagihan Karadere’yi geçti.',
    kaynak: 'https://www.ntv.com.tr/yasam/galeri-survivor-2026-sampiyonu-belli-oldu-1729284',
  },
  {
    id: 'google', soru: 'Google’ın 2026 Türkiye arama trendlerinde ilk sırada ne vardı?',
    siklar: ['Dünya Kupası', 'Gemini', 'Galatasaray Juventus', 'Galatasaray Fenerbahçe'],
    bilgi: 'Dünya Kupası’nı yapay zekâ asistanı Gemini izledi.',
    kaynak: 'https://www.ntv.com.tr/turkiye/galeri-google-2026-yilinin-arama-trendlerini-duyurdu-turkiyede-bu-yil-en-cok-neler-arandi-1754693',
  },
  {
    id: 'penguen', soru: '2026’da sürüsünden ayrılıp tek başına dağlara yürüyen hangi hayvanın görüntüsü viral oldu?', gorselSonra: true,
    siklar: ['Penguen', 'Kutup ayısı', 'Fok', 'Ren geyiği'],
    bilgi: 'Görüntü aslında eskiydi: Werner Herzog’un 2007 tarihli belgeselinden alınmıştı.',
    kaynak: 'https://www.yenicaggazetesi.com/2026nin-viral-olaylari-bir-penguen-bir-maymun-milyonlarca-izlenme-1100005h.htm',
  },
  {
    id: 'karakoy', soru: 'Videoları viral olunca turistlerin kuyruğa girdiği Karaköy’deki seyyar satıcı ne satıyor?', gorselSonra: true,
    siklar: ['Mısır ve kestane', 'Simit', 'Midye dolma', 'Balık ekmek'],
    bilgi: 'Alper Temel’in tezgâhı İstanbul turlarının durağı oldu.',
    kaynak: 'https://www.yenicaggazetesi.com/2026nin-viral-olaylari-bir-penguen-bir-maymun-milyonlarca-izlenme-1100005h.htm',
  },
];

const GORSEL = path.join(__dirname, 'public', 'gorsel');
module.exports = SORULAR.map((s) => ({
  ...s, gorsel: [`${s.id}.jpg`, `${s.id}.png`].find((d) => fs.existsSync(path.join(GORSEL, d))) ?? null,
}));
