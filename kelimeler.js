// 10 İpucu kelimeleri: [cevap, kabul edilen diğer yazımlar, ipuçları (genelden özele 10 tane)].
// Büyük/küçük harf, Türkçe harf ve küçük yazım farkları zaten kabul edilir (ipucu.js).
const KELIMELER = [
  ['Sezen Aksu', ['Sezen', 'Minik Serçe'], 'Canlı|İnsan|Kadın|Türkiye’den|Sanatçı|Çocukluğu İzmir’de geçti|Hem söyler hem yazar|Sertab Erener ve Levent Yüksel onun yanında yetişti|Lakabı bir kuş adı|“Firuze” ve “Gülümse”nin sesi'],
  ['Sabiha Gökçen', ['Sabiha', 'Gökçen'], 'İnsan|Artık hayatta değil|Kadın|Türkiye’den|Bursa doğumlu|Asker üniforması giydi|Bir ilki başardı|Atatürk’ün manevi kızı|İşini gökyüzünde yaptı|İstanbul’da adını taşıyan havalimanı var'],
  ['Marie Curie', ['Curie', 'Madam Curie', 'Mari Küri', 'Küri'], 'İnsan|Artık hayatta değil|Kadın|Avrupalı|Varşova doğumlu|Bilim insanı|Eşiyle birlikte çalıştı|İki kez Nobel aldı|Bir elemente ülkesinin adını verdi|Radyumu keşfetti'],
  ['Adile Naşit', ['Adile', 'Naşit'], 'İnsan|Artık hayatta değil|Kadın|Türkiye’den|İstanbul doğumlu|Oyuncu|Tiyatrocu bir aileden|Televizyonda çocuklara masal anlattı|Kahkahasıyla ünlü|Hababam Sınıfı’nın Hafize Ana’sı'],
  ['Hadise', ['Hadise Açıkgöz'], 'İnsan|Hayatta|Kadın|Ailesi Sivaslı|Belçika’da doğdu|Şarkıcı|Televizyonda jürilik yaptı|“Prenses” onun şarkısı|Eurovision’da Türkiye’yi temsil etti|“Düm Tek Tek”in sesi'],
  ['Zehra Güneş', ['Zehra'], 'İnsan|Hayatta|Kadın|Türkiye’den|İstanbul doğumlu|1999’da doğdu|Çok uzun boylu|Sporcu|Filenin Sultanları’ndan, orta oyuncu|Soyadı gökyüzünde parlar'],
  ['Serenay Sarıkaya', ['Serenay'], 'İnsan|Hayatta|Kadın|Türkiye’den|Ankara doğumlu|Oyuncu|“Alice” müzikalinde başroldeydi|“Şahmaran” dizisinde oynadı|“Fi” dizisinin Duru’su|“Medcezir”in Mira’sı'],
  ['Barış Manço', ['Manço', 'Barış Abi'], 'İnsan|Artık hayatta değil|Erkek|Türkiye’den|Belçika’da okudu|Müzisyen|Televizyon programıyla dünyayı gezdi|Evi Moda’da müze oldu|Uzun saçı, bıyığı ve yüzükleriyle tanınır|“Gülpembe”nin sesi'],
  ['Kemal Sunal', ['Sunal', 'Şaban', 'İnek Şaban'], 'İnsan|Artık hayatta değil|Erkek|Türkiye’den|İstanbul doğumlu|Tiyatroyla başladı|Üniversiteyi yıllar sonra bitirdi|Filmleri hâlâ televizyonda döner|Gülüşüyle ünlü bir komedi oyuncusu|Hababam Sınıfı’nın İnek’i'],
  ['Albert Einstein', ['Einstein', 'Einstayn', 'Aynştayn', 'Ayştayn', 'Albert Aynştayn'], 'İnsan|Artık hayatta değil|Erkek|Almanya doğumlu|Keman çalardı|Nobel aldı|Sonradan Amerika’ya yerleşti|Dağınık beyaz saçlı|Dil çıkardığı fotoğrafı çok ünlü|E=mc²'],
  ['Lionel Messi', ['Messi', 'Leo Messi'], 'İnsan|Hayatta|Erkek|Güney Amerikalı|Çocukken büyüme hormonu tedavisi gördü|Sporcu|Solak|Yıllarca Barcelona’da oynadı|2022’de Dünya Kupası’nı kaldırdı|Arjantin’in 10 numarası'],
  ['Arda Güler', ['Arda'], 'İnsan|Hayatta|Erkek|Türkiye’den|Ankara doğumlu|2005’te doğdu|Sporcu|Solak|Fenerbahçe’den yurt dışına gitti|Real Madrid’e transfer olan genç yıldız'],
  ['Acun Ilıcalı', ['Acun', 'Ilıcalı'], 'İnsan|Hayatta|Erkek|Türkiye’den|Edirne doğumlu|İşe spor muhabiri olarak başladı|Gezi programıyla ünlendi|İngiltere’de futbol kulübü satın aldı|Bir televizyon kanalının sahibi|Survivor’ın patronu'],
  ['Kıvanç Tatlıtuğ', ['Kıvanç', 'Tatlıtuğ'], 'İnsan|Hayatta|Erkek|Türkiye’den|Adana doğumlu|Gençliğinde basketbol oynadı|Mankenlik yarışması kazandı|Oyuncu|Sarışın ve renkli gözlü|Aşk-ı Memnu’nun Behlül’ü'],
  ['Kız Kulesi', [], 'Canlı değil|Bir yer|Türkiye’de|Büyük bir şehirde|İnsan yapımı|Bir James Bond filminde göründü|Fener olarak da kullanıldı|Etrafı suyla çevrili|Yılanlı sepet efsanesi anlatılır|Üsküdar açıklarında'],
  ['Kapadokya', ['Göreme', 'Ürgüp', 'Nevşehir'], 'Canlı değil|Bir yer|Türkiye’de|Denize kıyısı yok|UNESCO listesinde|Oluşumunda yanardağların payı var|Yer altında şehirleri var|Kayaya oyulmuş otellerde kalınır|Peribacalarıyla ünlü|Gün doğarken balonlar havalanır'],
  ['Eyfel Kulesi', ['Eyfel', 'Eiffel', 'Eiffel Kulesi', 'Paris Kulesi'], 'Canlı değil|İnsan yapımı|Türkiye’de değil|Avrupa’da|1889’da açıldı|Aslında geçici olarak yapılmıştı|Yazın birkaç santim uzar|Demirden|Adını mühendisinden alır|Paris’in simgesi'],
  ['Mısır Piramitleri', ['Piramit', 'Piramitler', 'Keops', 'Keops Piramidi', 'Gize Piramitleri', 'Mısır Piramidi'], 'Canlı değil|İnsan yapımı|Türkiye’de değil|Binlerce yıllık|Taştan|Afrika’da|Aslında mezar|Dünyanın Yedi Harikası’ndan ayakta kalan burada|Yanlarında Sfenks var|Firavunlar için yapıldı'],
  ['Penguen', [], 'Canlı|Hayvan|Omurgalı|Yumurtlar|Çok iyi yüzer|Kuş ama uçamaz|Bazı türlerinde yumurtayı baba ısıtır|Kalabalık koloniler hâlinde yaşar|Paytak yürür|Smokin giymiş gibi görünür'],
  ['Ahtapot', [], 'Canlı|Hayvan|Etçil|Çok zeki|Kemiği yok|Denizde yaşar|Renk değiştirir|Üç kalbi, mavi kanı var|Tehlikede mürekkep püskürtür|Sekiz kollu'],
  ['Buzdolabı', ['Dolap'], 'Canlı değil|Eşya|Hemen her evde var|Elektrikle çalışır|Gece gündüz çalışır|Büyük ve ağır|Üstüne mıknatıs yapıştırılır|Mutfakta durur|Kapısını açınca ışığı yanar|Yiyecekleri soğuk tutar'],
  ['Şemsiye', [], 'Canlı değil|Eşya|Elde taşınır|Çantaya sığanı var|Elektriksiz çalışır|Açılıp kapanır|Evde açmak uğursuz sayılır|Rüzgârda ters döner|Otobüste çok unutulur|Yağmurda açılır'],
  ['Türk kahvesi', ['Kahve'], 'Canlı değil|Tüketilir|Sıcak|Misafire ikram edilir|Rengi koyu|UNESCO listesinde|Yanında su ve lokum gelir|Kız istemede tuzlusu yapılır|Köpüklü olanı makbul|İçince fal bakılır'],
  ['Simit', [], 'Canlı değil|Yenir|Fırında pişer|Ucuz|Hamur işi|Sokakta satılır|Çayla çok iyi gider|Vapurda martılarla paylaşılır|Susamlı|Ortası delik'],
  ['Harry Potter', ['Harry', 'Potter', 'Heri Potır', 'Hari Potter'], 'Gerçek değil|Bir karakter|Erkek|İngiliz|Yetim büyüdü|Merdiven altında bir odada yaşadı|Gözlüklü|Baykuşu var|Alnında şimşek izi var|Hogwarts’ın en ünlü öğrencisi'],
];

module.exports = KELIMELER.map(([cevap, kabul, ipuclari]) => ({ cevap, kabul: [cevap, ...kabul], ipuclari: ipuclari.split('|') }));
