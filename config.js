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
  hide: []
};
