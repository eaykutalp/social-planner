# Social Planner

Social Planner, Mac’te sosyal medya içeriklerini tasarlamak, planlamak ve yayın durumunu takip etmek için yerel bir çalışma alanı sunar.

![Social Planner tasarım editörü](docs/editor.png)

| Haftalık plan | İçerik Stüdyosu |
| --- | --- |
| ![Ana sayfa](docs/anasayfa.png) | ![İçerik Stüdyosu](docs/studyo.png) |

Görsellerdeki planlar ve tasarımlar örnek verilerle oluşturuldu. Kişisel kasalar uygulamayla dağıtılmaz. Kasa klasörünü proje dizininin dışında tut.

## Kurulum

Apple Silicon için DMG dosyasını aç ve Social Planner’ı Uygulamalar klasörüne sürükle. Bu sürüm yerel olarak imzalandı. Apple noter onayı olmadığı için macOS uyarı gösterebilir. Kaynaktan derleme adımlarını aşağıda bulabilirsin.

## İlk kullanım

Mac’te **Social Planner.app** dosyasını aç. Yeni kasalar için ayrı bir klasör seç. Mevcut kasayı açarken SocialPlanner.sqlite ya da eski Forma.sqlite dosyasını içeren klasörü seç. Sol alt köşeden kasa değiştirebilirsin. Uygulamayı kapattıktan sonra klasörün tamamını taşı veya yedekle.

Son kasa bu Mac’te otomatik açılır. Sol alttaki dişli üzerinden kasa, başlangıç ekranı, hizalama ve macOS bildirimlerini yönetebilirsin. Bildirim iznini açtığında uygulama tüm profillerden en yakın 60 planı macOS’a kaydeder. Liste açılışta ve kayıtlarda yenilenir.

- Takvimde Kanban düğmesine bas. Sütunlar arasında kart sürükle. Paylaşıldı için platform seç ve kaydet.
- Takvimde Planla düğmesinden bir içerik veya fikir ara. Stüdyoda Fikirden oluştur ile henüz bir tasarıma bağlanmamış fikirleri filtrele.
- İçerik Stüdyosu → Bileşenler → Grafik oluştur bölümüne Excel’den etiket ve değer sütunlarını yapıştır. Tek öğeyi sürüklerken kenarlar, merkezler ve iki komşunun ortası için hizalama çizgileri görünür. ⌥ tuşu hizalamayı geçici olarak kapatır.

## Yerel profiller

- Sol alttaki profil kutusundan profil seç veya kalemle profilini düzenle. İlk profil örnek olarak Stüdyo adıyla gelir. Adını, logosunu, takviminde görünen platformlarını değiştirebilirsin. Profil ekle düğmesi yeni, boş bir alan oluşturur.
- Her profilin kendi tasarımları, medya listesi, fikirleri, takvimi, favorileri, paletleri ve marka kiti vardır. Aynı kasayı tekrar açtığında son kullanılan profil yüklenir. Profiller ayrı giriş veya erişim kontrolü sağlamaz.
- Medya, Fontlar ve Ciktilar altında profil oluşturulduğunda adı ve kısa kimliğinden türetilen sabit klasörler kullanılır. Profilin adını değiştirdiğinde dosya yolları korunur. Profil logosu veritabanında küçük PNG olarak tutulur.

## Takvim ve paylaşım takibi

Her içerik tek kart, tek başlık, tek tarih, tek saat ve tek açıklama kullanır. Takvimde veya ana sayfada kartın altındaki platforma tıklamak “Burada paylaştım” demektir. Aynı kutuya tekrar tıklayarak işareti kaldır. En az bir tik varsa kart Paylaşıldı görünür. Son tik kaldırıldığında önceki durum geri gelir. İçerik planı penceresinde yaptığın seçimleri Kaydet ile onayla.

Profilin kalem simgesinden takvimdeki platformları seçebilirsin. Yeni profillerde Instagram, LinkedIn, TikTok ve YouTube görünür. Facebook, X, Threads ve Pinterest de seçilebilir. Gizlenen platformlarda geçmiş tikler korunur. Otomatik yayın yapılmaz. Uygulama açıkken aktif profildeki planlanmış ve henüz işaretlenmemiş içerikler için belirlenen saatten sonraki bir saat içinde hatırlatma gösterilir.

## Brand Assets

Sol menüde Brand Assets sayfasına git. Görsel yükle, sürükle, ⌘V ile yapıştır veya medya arşivinden seç. Logo, görsel, filigran, imza, metin ve renk kaydedebilirsin. Profil logosu varsa burada da görünür. Fontlar düğmesiyle TTF, OTF, WOFF ve WOFF2 dosyaları ekleyebilirsin. Her dosya için sınır 20 MB. Yazı tipleri bu profilin Fontlar klasöründe saklanır ve yalnızca bu profil açıkken uygulamaya yüklenir.

İçerik Stüdyosu → Markam bölümünden öğeyi tuvale sürükle veya üzerine tıkla. Fontu bir metne bırak. Renk seçili bir metin veya şekle uygulanabilir. Seçim yokken renge tıklarsan sayfanın zemini değişir. Marka öğesini listeden kaldırmak tasarımdaki bağımsız kopyayı kaldırmaz.

## Magic Resize

İçerik Stüdyosu üst çubuğundaki Magic Resize düğmesiyle kare, dikey, Story / Reels, yatay, LinkedIn veya 256–4096 piksel arası özel boyut seç. Oklarla sayfaları önizle. Öğeler birbirine göre konumlarını koruyarak ortalanır. Yeni içerik düğmesiyle önce boyut seçip boş bir taslak açabilirsin. Otomatik düzen sonrası uzun metinlerin satır sonlarını kontrol et.

Kopya oluştur yeni boyutta takvime bağlı olmayan bir taslak açar. Tümüne uygula açık projenin tüm sayfalarını günceller. ⌘Z ile geri alabilirsin. PNG tam ölçüde çıkar. H.264 videoda tek sayılı genişlik veya yüksekliğe bir piksel eklenir.

## Kasa uyumluluğu

Mevcut SocialPlanner.sqlite veya Forma.sqlite dosyasını yeniden adlandırma. Önceki birden fazla platform planı tek karta dönüşür. Listede tarihi olan ilk plan kullanılır. Daha eski kayıtların farklı metin ve tarihlerini karttaki Önceki platform planları bölümünde inceleyebilirsin. Paylaşıldı işaretli platformlar tike dönüşür. Platform bilgisi olmayan eski Forma paylaşımları Instagram olarak kabul edilir.

Önceki sürümün veritabanı kaydı aynı SQLite dosyasındaki forma_v1 veya planner_v2 tablosunda korunur. İlk kayıtla kasa sürümü 3 olur. Önceki uygulamalar bu biçimi açamaz. Geriye dönmek istiyorsan değişiklik yapmadan önce kasanın tamamını yedekle. Eski medya doğrudan Medya klasöründen okunur.

## İçerik Stüdyosu

- Her kasa SQLite içinde sürümlü JSON olarak tutulur. Tek kasayı aynı anda iki uygulamada düzenleme.
- Medya içe aktarılan görsellerin yerel PNG kopyalarını saklar. Uzun kenar en fazla 2560 pikseldir. Proje silmek medya dosyalarını silmez.
- Ciktilar her dışa aktarmada yeni bir alt klasöre proje boyutunda PNG sayfalar alır.
- Şablonlar boş sayfaya yerleşir veya yeni sayfa ekler. Sol panelden bir öğeyi tuvale sürükle. Metne çift tıklayıp sağda düzenle. Metnin bir bölümünü seçip renk kutusuna tıkla. Metin başına tek vurgu desteklenir.
- Shift ile çoklu seçim, ⌘G gruplama, ⌘D çoğaltma, ⌘Z geri alma, Shift+⌘Z yineleme, oklar ve Shift+oklar taşıma. Silme tuşu seçili öğeyi kaldırır.
- Kendi güvenilir kasalarını kullan. SQLite şifrelenmez. Büyük arşivlerde aktif profilin görselleri belleğe yüklendiğinden küçük kasalar tercih et.

## Derleme

Apple Silicon, Swift komut satırı araçları ve Node ile npm ci, node logos.cjs, bash build.sh. İnternet yalnızca bağımlılıkların ilk kurulumu için gerekir. Simge kaynak dosyası Icon.swift, hazır simge ui/SocialPlanner.icns. SQLite testi için `"Social Planner.app/Contents/MacOS/Social Planner" --test`. bash native-test.sh geçici test kasası kullanır. node smoke.cjs Chrome gerektirir.

Çizim Konva, arayüz ikonları Lucide, logolar Simple Icons ve SVG Logos (Gil Barbara, Iconify, CC0). Marka adları ve logolar ilgili sahiplerine aittir.

## Paletler ve hareketli kapak

Sağ panelde paleti değiştirmek yalnızca açık sayfayı etkiler. + ile oluşturulan paletler profilde tutulur. Tümüne uygula, sayfa bazlı renk ayarlarını sıfırlar. Sol panelde Şablonlar listesinin üzerindeki seçimden yeni sayfanın renklerini mevcut sayfayı değiştirmeden önizle.

Ciktilar klasörünün altında kapaktaki metinden üretilen isim kullanılır. İsim tekrar ederse sayısal ek alır. En az iki sayfa varsa Dışa aktar penceresinde hareketli kapak seçilebilir. Bu seçenek 5 saniyelik sessiz 01.mp4 ve ikinci sayfadan başlayarak PNG dosyaları üretir. Video için bu Mac'te kurulu /opt/homebrew/bin/ffmpeg ve libx264 kullanılır.

Şablon kartındaki yıldız favoriyi açar veya kapatır. Favoriler profile özgüdür. Özgün renkler seçeneği dört afişin kendi paletlerini kullanır. Sayfa panelinde gren ve afiş çerçevesi düzenlenebilir. Çerçeve açıkken ilerleme çizgisi gizlenir. Unbounded ve Archivo Black uygulamayla birlikte gelir.

Hareketli kapakta ilk sayfa sabittir. İkinci sayfanın sol kenarı üç defa sağdan içeri girer. Önizleme ve video, ui/motion.js dosyasında bulunan 30 fps hızındaki 150 konumu paylaşır.

## Tasarım araçları

İçerik Stüdyosu’nda bir tasarım açıp sağ panelin üstündeki Tasarım araçları düğmesini kullan.

- Tipografi stüdyosunda hazır stilleri dene. Tek kelimeyi düzenlemek için önce Metin kutusunda seç. Ağırlık seçilen fontun desteklediği kadardır. Genişlik yatay ölçeklemeyle ayarlanır. Görsel dolgu için önce Medya sekmesine dosya ekle. Tuvalde görseli seçip Kırp ve maskele ile şeklini değiştir.
- ⌘⌥C ve ⌘⌥V aynı türde öğeler arasında stil taşır. Bileşenler proje içinde paylaşılır. Ana bileşeni değiştirdiğinde bağlı kopyaların konumları korunur. Global stil uygularken hariç tutulan sayfalarla ortak bileşenler seçili sayfalarda bağımsızlaşabilir.
- Renk stüdyosu görselden palet çıkarır. Yerleşim panelinden rehberleri, cetvelleri ve kolonları aç. Eşit dağıtım için en az üç, otomatik dikey dizilim için en az iki öğe seç.
- Varyasyonlar başlık, palet ve tipografi kombinasyonlarından yerel olarak üretilir. Seçtiğin kapak mevcut sayfanın arkasına eklenir.
- Göz simgesi Instagram önizlemesini açar. Çıktı kontrolü uyarı verir. Güvenli alan için her kenarda %5 varsayılır. Kontrast hesabında sayfa zemini kullanılır.

## Social Planner MCP

Social Planner’ı ve kasayı açık tut. Uygulama ayarlarında **MCP bağlantısı** üzerinden erişimi kapatabilir, istemci JSON ayarını kopyalayabilir veya son düzenlemeleri görebilirsin. Bağlantı bu sürümde varsayılan olarak açıktır. Aynı macOS kullanıcısının yerel işlemleri açık kasadaki profillere erişebilir. Her kasa için ayar ayrıdır.

Codex ayarını yerel .codex/config.toml dosyasında tut. Yeni bir Codex oturumunda list_profiles ile başla. Diğer stdio istemcilerine uygulamadan kopyalanan yapılandırmayı gir. Sunucu bu Mac’te /opt/homebrew/bin/node kullanır. Uygulama taşınırsa istemci dosya yolunu güncelle.

- list_profiles ve select_profile ile çalışacağın profili belirle. Sonraki araçlara aktif profileId değerini geçir.
- design_catalog ile palet, tipografi, şablon numarası, örnek metin, logo ve marka öğelerini öğren.
- list_posts ve get_post ile planı ve katman kimliklerini al. create_post, update_post, add_slide, edit_slide ve edit_layer ile düzenle. Sayfalar 1’den başlar. texts dizisi ilgili sayfadaki tüm metinleri sırayla değiştirir. Tek bir metin için edit_layer kullan.
- preview_post PNG önizlemesi döndürür. export_post çıktıyı yeni klasöre kaydeder. MP4 için iki sayfa ve /opt/homebrew/bin/ffmpeg gerekir.
- list_library, save_library_item ve delete_library_item yalnızca fikirleri yönetir. collection değeri ideas olmalıdır. linkedPostId için boş metin göndererek fikrin bağlantısını kaldırabilirsin. Güncellemeden önce güncel sıfır tabanlı index değerini kontrol et.
- shared listesi yalnızca paylaşım işaretlerini günceller. Platformlara içerik gönderilmez. MCP yedek oluşturmaz. Kasa verileri uygulamanın mevcut SQLite kayıt yolundan geçer. Açık form, sürükleme veya kayıt hatası değişiklikleri durdurabilir.

Örnek create_post argümanları

```json
{"profileId":"AKTİF_PROFİL_KİMLİĞİ","name":"Google Ads kontrolü","slides":[{"template":1,"texts":["Google Ads","Kontrol listesi"]},{"template":4,"texts":["Yayından önce","Hedef","Bütçe","Ölçüm"]}]}
```

Geçici macOS kasasında entegrasyon kontrolü için bash mcp-test.sh çalıştır.

### MCP yönetim araçları

Sunucu 67 araç sunar. Güncel parametreler ve zorunlu alanlar için tools/list çağır. Profil gerektiren işlemlerde aktif profil kimliğini kullan. create_profile yeni bir profil oluşturur ve aktif profili değiştirmez.

- delete_profile, delete_post ve delete_library_item çağrılarında confirmName kaydın güncel adıyla eşleşmelidir. Profil silme için editörü kapat. Son profil ve son sayfa korunur. Silmeden önce kimlikleri, sayfa sırasını ve kütüphane indekslerini tekrar oku.
- delete_profile veritabanındaki profil verilerini siler. Dışa aktarılmış dosyalar ve kasa klasöründeki fiziksel medya ve font dosyaları korunur. delete_asset tasarım kopyalarını etkilemez. delete_media ve delete_font yalnızca kullanılmayan kaynakları katalogdan kaldırır.
- unschedule_post tarihi kaldırır, tasarımı ve paylaşım işaretlerini saklar. duplicate_post yeni bir taslak oluşturur. resize_post varsayılan olarak kopya oluşturur.
- navigate ile editör veya bir bölüm açılır. undo ve redo yalnızca açık tasarımın düzenleme geçmişine uygulanır. Silinen profili veya içeriği geri getirmez.
- preview_variations 12 kapağı tek numaralı görselde sunar. add_variation belirtilen sayfanın arkasına seçilen kapağı ekler.
- inspect_post sayfa, kontrast ve çözünürlük uyarılarını döndürür. set_style ile tüm tasarımı veya pages dizisinde seçilen sayfaları değiştir. add_layer ve edit_layer ile grafik, yazı, efekt ve medya katmanlarını düzenle.
- import_media ve import_font dosya içeriğini en fazla 10 MiB ham veriden üretilmiş base64 olarak kabul eder. İstemcinin mesaj boyutu daha küçük olabilir.
- MCP bağlantısını kapatma ve kasa değiştirme uygulamadaki ayarlar üzerinden yapılır. Bu işlemler sunucuya açılmadı.

### MCP ile editör ve medya

- `design_catalog` içindeki `icons` ve `components` dizilerinde yer alan `block` numaralarını `add_layer` ile kullan. Özel SVG için `import_svg` aracına `category` olarak `icon` veya `logo`, ayrıca ad ve SVG kodu gönder. Dönen `vectorId` değerini `kind: "svg"` ile yerleştir.
- `add_layer` ile `kind: "frame"` seçerek boş veya dolu görsel alanı ekle. `edit_layer` içinde `file` medya kimliğidir. Boş metin gönderirsen alan korunur. `layerName` adı, `hidden` görünürlüğü değiştirir. Üçlü Vitrin 18 numaralı şablondur. Slaytta `frameFiles` alanı görselleri sırayla yerleştirir.
- `save_template` bir slaytın bağımsız kopyasını kaydeder. `list_saved_templates` ve `preview_template` ile kontrol et. `savedTemplateId` değerini `create_post`, `add_slide` veya `edit_slide` içindeki slayta geçir. `delete_template` kimlik ve tam adı ister.
- `media_usage` aracına `files` dizisi gönder. Sonuçta proje ve katman kimlikleri, slayt numaraları ve diğer kullanımlar bulunur. `delete_media_batch` aynı diziyi alır. `clearSlides: false` kullanımdaki slaytlar varsa işlemi durdurur. `true` seçimi aktif profildeki tüm bağlı slaytlardan görselleri kaldırır ve alanları boş bırakır. Kayıtlı şablonlar, fikirler, marka öğeleri ve diskteki dosyalar korunur. Birden fazla projeyi etkileyen silmeyi tek geri alma işlemiyle geri çeviremezsin.

### Fikir kutusu ve takvim

Bir fikri Hazırlandı sütununa sürüklemek veya Tasarıma dönüştür düğmesine basmak düzenleyiciyi açar. Hazırlandı, fikrin bir içeriğe bağlandığını gösterir. Takvimdeki taslak ve plan durumları kartta ayrıca görünür. Daha önce oluşturulmuş bir tasarım için fikir menüsünden Mevcut tasarıma bağla seçeneğini kullan.

Paylaşıldı sütununa bıraktığında platformları ve tarihi seçip kaydet. Bu işlem sosyal ağlara gönderi yayımlamaz. Takvimde son platform işaretini kaldırınca kart Hazırlandı sütununa döner. Fikirlere geri taşı işlemi onaylandığında içerik ve takvim kaydı korunur, yalnızca bağlantı kaldırılır.
