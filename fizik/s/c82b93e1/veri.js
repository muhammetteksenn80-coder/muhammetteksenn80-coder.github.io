/* Sınıflar, üniteler ve sahneler. m: bölümleri olan sahnelerin bölüm kodları, g: görev sayısı */
const s = (id, ad, d, alt, g, m) => ({ id, ad, d, alt, g, m });
export const UNITELER = [
  { id: '9-1', sinif: 9, no: 1, ad: 'Fizik Bilimi ve Kariyer Keşfi', kapak: 'fizik-kampusu', sahneler: [
    s('fizik-kampusu', 'Fizik kampüsü', 'Kampüste gez: fiziğin alt dalları, bilim insanları ve kurumlar.', 'Adadaki fizik kampüsü ve gözlemevi', 3, ['dal', 'insan', 'kurum'])] },
  { id: '9-2', sinif: 9, no: 2, ad: 'Kuvvet ve Hareket', kapak: 'vektor', sahneler: [
    s('nicelik', 'Fiziksel nicelikler', 'Kutuları doğru banda gönder: temel mi, türetilmiş mi?', 'Nicelik kutularını ayıran fabrika bandı', 4, ['temel', 'skaler']),
    s('vektor', 'Vektörler', 'Vektörleri uç uca ekleyerek gemiyi hazineye götür.', 'Izgaralı denizde vektörlerle ilerleyen gemi', 5, ['topla', 'bilesen']),
    s('bileske', 'Bileşke bulma', 'Penguenler kızağı çekiyor. Bileşkeyi sen çiz.', 'Buzda kızağı farklı yönlere çeken penguenler', 4, ['bul', 'denge']),
    s('temel-kuvvet', 'Temel kuvvetler', 'Güneş Sistemi’nden çekirdeğe in, kuvvetleri tek tek kapat.', 'Güneş’in çevresinde dönen gezegenler', 2),
    s('konum', 'Konum, yol ve yer değiştirme', 'Kaşifi adada yürüt, yol ile yer değiştirmeyi karşılaştır.', 'Adada iz bırakarak yürüyen kaşif', 3),
    s('surat-hiz-ivme', 'Sürat, hız ve ivme', 'Kuryeyi ve uçağı izle; sürati, hızı ve ivmeyi hesapla.', 'Şehirde pizza götüren kurye penguen', 8, ['surat', 'ivme', 'soru']),
    s('hareket-turu', 'Hareket türleri', 'Oyuncakları izle: öteleme mi, dönme mi, titreşim mi?', 'Dönen, giden ve titreşen oyuncaklar', 2)] },
  { id: '9-3', sinif: 9, no: 3, ad: 'Akışkanlar', kapak: 'sivi-basinci', sahneler: [
    s('basinc', 'Basınç', 'Ayakkabıyı büyüt, penguen kara saplanmadan yürüsün.', 'Karda ağırlığıyla iz bırakan penguen', 3),
    s('sivi-basinci', 'Sıvı basıncı', 'Denizaltıyı derine indir, basıncın nasıl arttığını gör.', 'Mercanların arasında denizaltı', 3),
    s('acik-hava', 'Açık hava basıncı', 'Cıvalı barometreyi deniz kıyısından dağın tepesine taşı.', 'Dağ yamacında cıvalı barometre', 3),
    s('kaldirma', 'Kaldırma kuvveti', 'Hangi cisim yüzer, hangisi batar? Taşan suyu tart.', 'Taşırma kabında yüzen sandık', 4),
    s('bernoulli', 'Bernoulli ilkesi', 'Boruyu daralt, akışkanın süratini ve basıncını izle.', 'Daralan cam boruda akan su', 3)] },
  { id: '9-4', sinif: 9, no: 4, ad: 'Enerji', kapak: 'isi-aktarimi', sahneler: [
    s('ic-enerji', 'İç enerji, ısı ve sıcaklık', 'Tanecikleri ısıt. Sıcaklık ile iç enerji aynı şey mi?', 'Cam kapta hareket eden tanecikler', 3),
    s('oz-isi', 'Öz ısı ve ısı sığası', 'Aynı ocakta suyu ve kumu ısıt, hangisi önce ısınır?', 'Sahilde iki ocak ve iki kap', 3),
    s('hal-degisimi', 'Hâl değişimi', 'Buzu buhara kadar ısıt, grafiğin düz yerlerini keşfet.', 'Kamp ateşinde eriyen buz', 3),
    s('isil-denge', 'Isıl denge', 'Kızgın demiri suya at, son sıcaklığı tahmin et.', 'Demirci atölyesinde suya giren kızgın demir', 3),
    s('isi-aktarimi', 'Isı aktarımı', 'Isı nasıl yayılır? Karlı evi en iyi nasıl yalıtırsın?', 'Karlı gecede içi görünen ev', 5, ['yol', 'yalitim'])] },
  { id: '10-1', sinif: 10, no: 1, ad: 'Kuvvet ve Hareket', kapak: 'sabit-hiz', sahneler: [
    s('sabit-hiz', 'Sabit hızlı hareket', 'İki treni sür, nerede karşılaşacaklarını grafikten bul.', 'Vadide giden iki renkli tren', 3),
    s('ivme', 'İvme', 'Arabayı hızlandır, yavaşlat. İvme hangi yönde?', 'Sahil yolunda hızlanan araba', 3),
    s('trafik', 'Sabit ivmeli hareket', 'Gaza ve frene bas, kırmızı ışıkta çizgide dur.', 'Şehirde trafik ışığına yaklaşan araba', 3)] },
  { id: '10-2', sinif: 10, no: 2, ad: 'Enerji', kapak: 'mekanik-enerji', sahneler: [
    s('is', 'İş', 'Maden vagonunu it, yapılan işi grafiğin altında gör.', 'Kristalli madende itilen vagon', 4),
    s('guc', 'Güç', 'Aynı yükü iki vinç kaldırıyor. Hangisi daha güçlü?', 'İnşaatta yarışan iki vinç', 4, ['vinc', 'ev']),
    s('enerji-donusum', 'Enerji biçimleri', 'Kaynağı ve aracı seç, enerjinin dönüşümünü izle.', 'Enerji dönüşüm atölyesi', 3),
    s('mekanik-enerji', 'Mekanik enerji', 'Hız treninde kinetik ve potansiyel enerjiyi izle.', 'Denizin üstünde hız treni', 3),
    s('enerji-kaynak', 'Enerji kaynakları', 'Adaya elektrik sağla: güneş, rüzgâr, su mu, kömür mü?', 'Rüzgâr türbinleri ve güneş panelleri olan ada', 3)] },
  { id: '10-3', sinif: 10, no: 3, ad: 'Elektrik', kapak: 'direnc', sahneler: [
    s('ohm', 'Akım ve Ohm Yasası', 'Devreyi su tesisatıyla karşılaştır, sonra akımı ölç.', 'Pil, lamba ve su borusu', 5, ['su', 'ohm']),
    s('direnc', 'Dirençlerin bağlanması', 'Lambaları seri ve paralel bağla, hangisi parlak yanar?', 'Gece kampında seri ve paralel lambalar', 3),
    s('uretec', 'Üreteçlerin bağlanması', 'Pilleri seri ve paralel bağla, arabayı yarıştır.', 'Pilli oyuncak araba pisti', 3),
    s('topraklama', 'Elektrik güvenliği ve topraklama', 'Kaçak akım nereye gider? Evi güvenli hâle getir.', 'İçi görünen evde çamaşır makinesi ve toprak hattı', 4)] },
  { id: '10-4', sinif: 10, no: 4, ad: 'Dalgalar', kapak: 'su-dalgasi', sahneler: [
    s('periyot', 'Periyodik hareketler', 'Sarkacı uzat, yaya yük tak. Periyot neye bağlı?', 'Ağaçta sallanan salıncak ve yaylı ağırlık', 4, ['sarkac', 'yay']),
    s('dalga', 'Dalgalar', 'Dalga boyunu, frekansı ve genliği değiştir.', 'Deniz üstünde ilerleyen ip dalgası', 5, ['enine', 'boyuna']),
    s('dalga-surati', 'Dalgaların yayılma sürati', 'Aynı sesi havada, suda ve çelikte yarıştır.', 'Üç farklı ortamda yarışan dalgalar', 3),
    s('su-dalgasi', 'Su dalgalarında yansıma ve kırılma', 'Limanın duvarını çevir, dalgaların yönünü izle.', 'Limanda duvardan yansıyan su dalgaları', 4, ['yansima', 'kirilma']),
    s('deprem', 'Rezonans ve deprem', 'Yerin titreşimini değiştir, hangi bina rezonansa giriyor?', 'Sarsılan maket şehir', 4, ['rezonans', 'deprem'])] },
  { id: '11-1', sinif: 11, no: 1, ad: 'Kuvvet ve Hareket', kapak: 'iki-boyut', sahneler: [
    s('serbest-dusme', 'Serbest düşme', 'Kuleden iki top bırak. Dünya’da, Ay’da ve Mars’ta dene.', 'Taş kuleden düşen iki top', 3),
    s('iki-boyut', 'İki boyutta hareket', 'Topu fırlat, denizdeki hedefi vur.', 'Adadan denizdeki şamandıraya fırlatılan top', 3),
    s('newton', 'Newton’ın hareket yasaları', 'Buzda kızağı it, kuvveti ve kütleyi değiştir.', 'Kutup gecesinde kızak süren penguen', 7, ['y1', 'y2', 'y3']),
    s('surtunme', 'Sürtünme kuvveti', 'Robot kasayı itiyor. Ne zaman kayacağını bul.', 'Limanda ahşap zeminde kasa iten robot', 3),
    s('limit-hiz', 'Limit hız', 'Paraşütçüyle atla, hızın nerede durduğunu gör.', 'Peribacalarının üzerinde düşen paraşütçü', 5, ['p', 'd']),
    s('cembersel', 'Düzgün çembersel hareket', 'Dönme dolabı döndür, virajı savrulmadan al.', 'Gün batımında ışıklı dönme dolap', 6, ['dolap', 'viraj']),
    s('silindir', 'Silindirde motosiklet', 'Dik duvarda dön. Hangi süratin altında aşağı kayarsın?', 'Ahşap silindirin duvarında dönen motosikletli penguen', 5, ['dene', 'tahmin']),
    s('cay-tepsisi', 'Çay tepsisi', 'Askılı tepsiyi baş aşağı çevir. Bardaklar ne zaman düşer?', 'Çay bahçesinde askılı tepsiyi çeviren penguen', 5, ['dene', 'tahmin'])] },
  { id: '11-2', sinif: 11, no: 2, ad: 'Elektrik ve Manyetizma', kapak: 'faraday', sahneler: [
    s('coulomb', 'Elektriksel kuvvet', 'İki yüklü küreyi yaklaştır, kuvvet kaç katına çıkıyor?', 'Fırtına kulesinde iki yüklü küre', 3),
    s('elektrik-alan', 'Elektrik alan', 'Yükleri yerleştir, yüzlerce okun alanı göstermesini izle.', 'Yüklerin çevresinde dönen oklar', 3),
    s('faraday', 'Faraday kafesi', 'Arabaya yıldırım düşür. İçerisi neden güvenli?', 'Fırtınada yıldırım düşen araba', 3),
    s('miknatis', 'Mıknatıslar', 'Mıknatısı çevir, alan çizgilerini ve Dünya’nın alanını gör.', 'Alan çizgileriyle iki mıknatıs', 4, ['iki', 'dunya']),
    s('akim-alan', 'Akımın manyetik alanı', 'Telden akım geçir, pusulaların nasıl döndüğünü izle.', 'Akım taşıyan telin çevresinde pusulalar', 5, ['tel', 'makara']),
    s('elektromiknatis', 'Elektromıknatıs', 'Hurdalıkta elektromıknatıslı vinçle arabaları taşı.', 'Hurda araba kaldıran elektromıknatıslı vinç', 3),
    s('motor', 'Manyetik kuvvet ve motor', 'Akım taşıyan tele etki eden kuvvetle motoru döndür.', 'Mıknatıs kutupları arasında dönen çerçeve', 5, ['tel', 'motor']),
    s('induksiyon', 'Akı ve indüksiyon', 'Mıknatısı bobine sok, lambayı yak. Sonra barajı çalıştır.', 'Bobine giren mıknatıs ve yanan lamba', 7, ['aki', 'bobin', 'jen']),
    s('transformator', 'Transformatör', 'Sarımları seç, elektriği şehre en az kayıpla ulaştır.', 'Barajdan şehre uzanan yüksek gerilim hattı', 3)] },
  { id: '11-3', sinif: 11, no: 3, ad: 'Optik', kapak: 'prizma', sahneler: [
    s('aydinlanma', 'Aydınlanma', 'Sahne ışığını yaklaştır, uzaklaştır, aydınlanmayı ölç.', 'Gece sahnesini aydınlatan ışık', 3),
    s('duz-ayna', 'Düzlem ayna', 'Aynaları döndür, ışını hedefe ulaştır.', 'Aynalardan yansıyan ışın', 4, ['lazer', 'goruntu']),
    s('kuresel-ayna', 'Küresel aynalar', 'Cismi çukur aynaya yaklaştır, görüntüsü nasıl değişiyor?', 'Çukur ayna önünde mum ve ışınlar', 4, ['cukur', 'tumsek']),
    s('kirilma', 'Kırılma ve tam yansıma', 'Işını sudan havaya gönder, sınır açısını bul.', 'Su yüzeyinde kırılan ışın', 3),
    s('gorunur-derinlik', 'Görünür derinlik', 'Balık sandığın yerde mi? Suya yukarıdan bak.', 'Havuzda balık ve onun görünen yeri', 3),
    s('fiber', 'Fiber optik', 'Işığı kıvrımlı kablodan karşı kıyıya ulaştır.', 'Deniz altındaki cam lifte ilerleyen ışık', 3),
    s('prizma', 'Prizmalar', 'Prizmaları döndür, ışının yolunu tahmin et.', 'Cam prizmadan geçen ışın', 4, ['tek', 'sistem']),
    s('mercek', 'Mercekler', 'Yakınsak ve ıraksak mercekle görüntü oluştur.', 'Mercek, mum ve perdedeki görüntü', 4, ['yakinsak', 'iraksak'])] }
];
export const GELECEK = [{ sinif: 12, adlar: ['Kuvvet ve Hareket', 'Enerji', 'Dalgalar', 'Madde ve Doğası'] }];
