/* LINEUP WORLD TV — elle eklenen kanallar
   Bu dosya gece güncellemesinde değişmez. Yeni kanal eklemek için aşağıdaki örneği kopyala.

   streams içine şunlardan biri ya da birkaçı yazılabilir (sırayla denenir):
   - Doğrudan yayın: 'https://.../playlist.m3u8'
   - YouTube kanalının canlı yayını (önerilir, video kimliği değişse de çalışır): 'https://www.youtube.com/channel/UC.../live'
   - Belirli bir YouTube canlı videosu: 'https://www.youtube.com/watch?v=VIDEO_ID'
   cats: general, news, sports, movies, music, kids, entertainment, documentary, series, religious, education, business...
   langs: ISO 639-3 dil kodu (tur, eng, ara, zho...)
   Aynı id katalogda zaten varsa, buradaki yayınlar o kanala ek kaynak olarak eklenir. */
window.WC_CUSTOM = [
  {
    id: 'KozaTV.tr',
    name: 'Koza TV',
    country: 'TR',
    cats: ['news', 'general'],
    langs: ['tur'],
    logo: 'https://i.imgur.com/jeFTUGp.png',
    website: 'https://www.kozatv.com.tr/',
    streams: [
      'https://www.youtube.com/channel/UC4Ohyy56H4EZAy0Pagsv3iA/live',
      'https://www.youtube.com/watch?v=nZQk3nYkzZw'
    ]
  }
];
