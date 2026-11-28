/* LINEUP WORLD TV ayarları — boş bırakılan özellikler kapalı kalır */
window.LWTV_CONFIG = {
  // Güvensiz (http) ve erişime kapalı yayınlar için aktarıcı adresi (proxy/worker.js). Örn: 'https://proxy.lineupworldtv.com'
  proxy: '',
  // Yayın akışı (XMLTV) adresi: .xml veya .xml.gz. Kanal kimlikleri iptv-org ile aynı olmalı (ör. iptv-org/epg çıktısı).
  epg: '',
  // "Kanal çalışmıyor" bildirimlerinin POST edileceği adres (ör. Formspree, kendi sunucun). Boşsa bildirim yalnızca bu cihazda tutulur.
  reportUrl: '',
  // reportUrl boşsa bildirim bu adrese e-posta taslağı olarak açılır (ziyaretçinin kendi e-posta uygulamasında)
  reportEmail: 'info@lineupworldtv.com',
  // Listeden kaldırılacak kanalların kimlikleri (kaldırma talepleri için). Örn: ['KanalAdi.tr', 'BaskaKanal.us']
  hide: [
    // aile dostu liste: riskli / yetişkin temalı kanallar
    'MusicBoxSexy.cz', 'AdultSwim.us', 'PlutoTVAdultAnimation.de', 'x:US:WBTVLoveDesire', 'StingrayPopAdult.ca',
    // şifreli (paralı) spor kanalları — telif riski
    '5Max.il', '5Plus.il', '5Sport.il', '5Sport4K.il', 'ArenaSport1.sk', 'ArenaSport1Premium.si',
    'ArenaSport2.sk', 'ArenaSportPremiumM1.mk', 'ArenaSportPremiumM2.mk', 'ArenaSportPremiumM3.mk',
    'beINSports1Turk.tr', 'beINSportsUSA.us', 'BicolorPlus.pe', 'BicolorPlusPremium.pe',
    'BicolorPlusPremium2.pe', 'BicolorPlusPremium3.pe', 'CanalPlusSport.fr', 'CanalPlusSport2SK.sk',
    'CanalPlusSport3SK.sk', 'CanalPlusSport4SK.sk', 'CanalPlusSport5SK.sk', 'CanalPlusSport6SK.sk',
    'CanalPlusSport7SK.sk', 'CanalPlusSport8SK.sk', 'CanalPlusSportSK.sk', 'DAZN1.uk', 'DAZN2.uk',
    'DAZN3.uk', 'DAZNCombat.uk', 'DAZNF1.uk', 'x:CA:DAZNTV', 'DigiSport1.ro', 'DigiSport2.ro',
    'DigiSport3.ro', 'DigiSport4.ro', 'ESPN.br', 'ESPN.nl', 'ESPN.us', 'ESPN2.nl', 'ESPN2.us',
    'ESPN2LatinAmerica.us', 'ESPN3.br', 'ESPN3.nl', 'ESPN3LatinAmerica.us', 'ESPN4.br', 'ESPN4.nl',
    'ESPN4LatinAmerica.us', 'ESPN5LatinAmerica.us', 'ESPN6LatinAmerica.us', 'ESPN7LatinAmerica.us',
    'ESPNDeportes.us', 'ESPNLatinAmerica.us', 'ESPNPremium.ar', 'ESPNU.us', 'Eurosport.fr', 'Eurosport1.fr',
    'Eurosport1Polska.pl', 'Eurosport2.fr', 'Eurosport2Polska.pl', 'Eurosport3Polska.pl',
    'Eurosport4Polska.pl', 'Eurosport4KCzechia.cz', 'FoxSports.ar', 'x:US:FOXSports', 'FoxSports1.us',
    'FoxSports2.us', 'FoxSportsNews.au', 'GolfPlus.fr', 'L1Max.pe', 'MatchArena.ru', 'MatchBoets.ru',
    'MatchIgra.ru', 'MatchPlaneta.ru', 'MatchPremier.ru', 'MatchStrana.ru', 'MatchUltra.ru', 'MaxSport1.bg',
    'MaxSport2.bg', 'MaxSport3.bg', 'MaxSport4.bg', 'MovistarDeportes.pe', 'MovistarPlus.pe',
    'PolsatSport1.pl', 'PolsatSport2.pl', 'PolsatSport3.pl', 'PolsatSportFight.pl', 'PolsatSportPremium1.pl',
    'PolsatSportPremium2.pl', 'PremierSports.ph', 'PremierSports2.ph', 'PrimaPPV3.ro', 'PrimaSportPPV1.ro',
    'PrimaSportPPV2.ro', 'SSport2.tr', 'SetantaSports.uk', 'SetantaSports1Eurasia.ie',
    'SetantaSports2Eurasia.ie', 'SetantaSports3.ge', 'SetantaSportsPlusGeorgia.ge',
    'SetantaSportsPlusUkraine.ua', 'SkySport1.nz', 'SkySport2.nz', 'SkySport3.nz', 'SkySport4.nz',
    'SkySport7.nz', 'SkySport8.nz', 'SkySport9.nz', 'SkySportF1.de', 'SkySportF1.it', 'SkySportGolf.de',
    'SkySportMix.de', 'SkySportSelect.nz', 'SkySportTennis.de', 'SkySportTopEvent.de', 'SkySports1.mx',
    'SkySports2.mx', 'SkySportsF1.uk', 'SkySportsNews.uk', 'SkySportsNFL.uk', 'SportTVPlus.pt',
    'SportTV1.pt', 'SportTV2.pt', 'SportTV5.pt', 'SportTV6.pt', 'SportTV7.pt', 'TigoSports.bo',
    'TigoSports.hn', 'TigoSports.sv', 'TigoSportsPlus.py', 'TNTSports.ar', 'TNTSports.cl', 'TNTSports1.uk',
    'TNTSports2.uk', 'TNTSports3.uk', 'TNTSports4.uk', 'TNTSportsPremium.cl', 'vijuPlusSport.ru',
    'WinPlusFutbol.co'
  ]
};
