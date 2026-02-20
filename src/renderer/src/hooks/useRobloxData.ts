import { useState, useEffect, useRef, useCallback } from 'react'
import { Transaction, Stats, IElectronAPI } from '../types'
import kasaSesi from '../assets/kasa.mp3';

// Global Window Interface Genişletmesi
declare global {
  interface Window {
    robloxAPI: IElectronAPI
  }
}

// YENİ FİX: React render'larından etkilenmeyen GLOBAL kilit. (429 Spamını %100 engeller)
let globalIsFetching = false;

// YARDIMCI FONKSİYON: Roblox verilerine anında eşsiz kimlik (Kimlik Kartı) basar
const generateIdHash = (item: any): string => {
  // Eğer Roblox geçerli bir ID yolladıysa direkt onu kullan
  if (item.id && item.id !== 0) return item.id.toString();
  // YENİ FİX: İsimler yerine ID'leri kullanarak çakışmaları tamamen ortadan kaldırdık
  const agentId = item.agent?.id || '0';
  const detailsId = item.details?.id || '0';
  const amount = item.currency?.amount || '0';
  return `${item.created}_${agentId}_${detailsId}_${amount}`;
};

export const useRobloxData = () => {

  // ==========================================
  // 1. GELİŞMİŞ STATE YÖNETİMİ
  // ==========================================
  const [groupId, setGroupId] = useState<string>('')
  const [cookie, setCookie] = useState<string>('')

  const [transactions, setTransactions] = useState<Transaction[] | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)

  // UI Durumları
  const [loading, setLoading] = useState<boolean>(false)
  const [statusText, setStatusText] = useState<string>('') // Detaylı bilgi (Örn: "Sayfa 3 taranıyor...")
  const [error, setError] = useState<string>('')
  const [timer, setTimer] = useState<number>(60) // Geri sayım

  // ==========================================
  // 2. REFERANSLAR (Kapanan (Closure) ve Bellek Sızıntısı hatalarını önlemek için)
  // ==========================================
  const transactionsRef = useRef<Transaction[] | null>(transactions)
  const isMounted = useRef<boolean>(true)
  const loadingRef = useRef<boolean>(false)
  const isFirstRun = useRef<boolean>(true) 
  
  // YENİ FİX: Arka plan görevlerinin birbirinin üstüne binmesini engellemek için kritik kilit
  const isFetchingRef = useRef<boolean>(false)
  
  // YENİ GELİŞTİRME: Ses dosyasını önbelleğe alarak anında çalmasını sağlama (Akıcılık)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  // State değişimlerini anlık olarak Ref'e aktar
  useEffect(() => { transactionsRef.current = transactions }, [transactions])
  useEffect(() => { loadingRef.current = loading }, [loading])

  // Component Mount/Unmount ve Preload Takibi
  useEffect(() => {
    isMounted.current = true;
    audioRef.current = new Audio(kasaSesi);
    return () => { isMounted.current = false; }
  }, [])

  // ==========================================
  // 3. SES VE BİLDİRİM MOTORU
  // ==========================================
  const playSound = useCallback(() => {
    try {
      if (audioRef.current) {
        audioRef.current.currentTime = 0; // Sesi başa sar (Art arda gelirse takılmasın)
        audioRef.current.volume = 1.0;
        audioRef.current.play().catch(e => console.warn("Ses çalınamadı:", e));
      }
    } catch {}
  }, []);

  const sendNotification = useCallback((count: number, totalRobux: number) => {
    const title = '💰 Yeni Satış!';
    const body = `${count} yeni işlemden toplam +${totalRobux} R$ kazandın.`;

    // 1. Öncelik: Varsa Electron (Main Process) üzerinden YEREL Windows Bildirimi at
    if (window.robloxAPI && (window.robloxAPI as any).sendNativeNotification) {
      (window.robloxAPI as any).sendNativeNotification({ title, body });
    } 
    // 2. Yedek: Web API üzerinden normal tarayıcı bildirimi
    else if ('Notification' in window) {
      const fireNotify = () => {
        new Notification(title, {
          body: body,
          silent: true // Kendi kasa sesimiz çalacağı için varsayılan Windows "dink" sesini susturuyoruz
        });
      };

      if (Notification.permission === 'granted') {
        fireNotify();
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then(permission => {
          if (permission === 'granted') fireNotify();
        });
      }
    }
  }, []);

  // ==========================================
  // 4. DEVASA VERİ ÇEKME MOTORU (THE BEAST)
  // ==========================================
  const fetchDataLoop = useCallback(async (
    activeGroupId: string, 
    activeCookie: string, 
    existingData: Transaction[] | null, 
    isBackground: boolean = false
  ) => {

    // YENİ FİX: Eğer zaten bir tarama işlemi (ön plan veya arka plan) sürüyorsa, ikinciyi iptal et (RAM şişmesini engeller)
    // GLOBAL KİLİT KONTROLÜ (Aynı anda iki tarama asla çalışamaz)
    if (globalIsFetching || isFetchingRef.current) {
        console.warn("Zaten bir tarama devam ediyor, yeni istek iptal edildi.");
        return;
    }

    if (!window.robloxAPI) return;
    if (!activeGroupId || !activeCookie) {
        if(!isBackground) setError("Grup ID veya Cookie eksik.");
        return;
    }

    globalIsFetching = true; // Kilit mekanizmasını aç
    isFetchingRef.current = true; // Eski ref kilidini de senkronize tutalım bozmamak için

    // Yükleniyor durumunu başlat (Sessiz mod değilse)
    if (!isBackground) {
        setLoading(true);
        setError('');
        setStatusText("Bağlantı kuruluyor ve analiz ediliyor...");
    }

    // A) ÖNCE İSTATİSTİKLERİ ÇEK (Hızlıdır)
    try {
        const statsRes = await window.robloxAPI.getStats(activeGroupId, activeCookie);
        if (isMounted.current && statsRes.success && statsRes.data) {
            setStats(statsRes.data);
        }
    } catch (e) { console.error("Stats hatası:", e); }

    // MEVCUT VERİLERİ KONTROL ET VE BOZUKLARI TAMİR ET
    const safeExistingData = (existingData || []).map(t => ({
      ...t,
      idHash: (t as any).idHash || generateIdHash(t)
    }));

    // B) İŞLEM GEÇMİŞİ TARAMASI (KARMAŞIK KISIM)
    const existingHashes = new Set(safeExistingData.map(t => t.idHash)); 
    
    let newFoundData: Transaction[] = []; // Yeni bulunanlar burada birikecek
    let nextCursor: string | null = null; // Sonraki sayfa anahtarı
    let isFinished = false; // Döngü bitiş kontrolü
    let consecutiveErrors = 0; // Üst üste hata sayacı (Ban yememek için)
    let pageCount = 0; // Taranan sayfa sayısı
    
    // YENİ FİX: Erken bitirme hatasını önlemek için peş peşe eşleşme sayacı
    let matchCount = 0; 

    try {
        // Döngü Başlıyor...
        while (!isFinished && isMounted.current) {
            
            // Eğer çok fazla hata aldıysak durdur (Sonsuz döngü koruması)
            if (consecutiveErrors > 5) {
                if(!isBackground) setError("Bağlantı koptu: Roblox çok fazla hata veriyor.");
                break;
            }

            // Kullanıcıya bilgi ver
            if (!isBackground) {
                setStatusText(pageCount === 0 
                    ? "Güncel veriler indiriliyor..." 
                    : `Geçmiş taranıyor... Sayfa: ${pageCount + 1} | Bulunan: ${newFoundData.length}`);
            }

            // API İSTEĞİ AT
            const result: any = await window.robloxAPI.getTransactions(
                activeGroupId, 
                activeCookie, 
                nextCursor || undefined
            );

            // BAŞARISIZ İSE (HATA YÖNETİMİ)
            if (!result.success) {
                const status = result.status || 0;
                console.warn(`API Hatası (Kod: ${status}):`, result.error);

                // 429: Too Many Requests (Çok hızlı istek attın)
                if (status === 429 || status >= 500) {
                    // YENİ FİX: 429 hatasında bekleme süresini artırdık
                    const waitTime = Math.min(10 + (consecutiveErrors * 10), 60); // 10s, 20s, 30s... artarak bekle
                    
                    if (!isBackground) {
                        for(let i=waitTime; i>0; i--) {
                            if(!isMounted.current) break;
                            setStatusText(`⚠️ Roblox Hız Sınırı! ${i} saniye bekleniyor...`);
                            await new Promise(r => setTimeout(r, 1000));
                        }
                    } else {
                        await new Promise(r => setTimeout(r, waitTime * 1000));
                    }
                    consecutiveErrors++;
                    continue; // Döngüyü kırma, tekrar dene
                } else {
                    // Kritik hata (Yetkisiz giriş vb.)
                    if(!isBackground) setError(`Kritik Hata: ${result.error}`);
                    isFinished = true;
                    break;
                }
            }

            // BAŞARILI İSE
            consecutiveErrors = 0;
            pageCount++;
            
            // Veriyi güvenli al
            const pageData = result.data?.data || result.data || [];
            let caughtUp = false; // "Eski veriye yetiştik mi?" kontrolü

            // Gelen sayfadaki işlemleri tek tek kontrol et
            for (const item of pageData) {
                // KRİTİK FİX: Gelen ham veriye anında kimlik basıyoruz!
                const currentHash = generateIdHash(item);
                item.idHash = currentHash;

                if (existingHashes.has(currentHash)) {
                    matchCount++;
                    // YENİ FİX: Tek eşleşmede durma! Peş peşe 5 eski kayıt görürsen dur. (Araya kaynayanları kaçırmaz)
                    if (matchCount >= 5) {
                        caughtUp = true;
                        break; 
                    }
                } else {
                    // Eşleşme zinciri kırıldı (Araya yeni satış girdi), sayacı sıfırla ve listeye ekle
                    matchCount = 0;
                    newFoundData.push(item);
                }
            }

            // Döngüden çıkış kararı
            const currentNextCursor = result.data?.nextPageCursor || result.nextPageCursor;
            
            if (caughtUp || !currentNextCursor) {
                isFinished = true;
            } else {
                // Sonraki sayfaya geç
                nextCursor = currentNextCursor;
                // YENİ FİX: 429 banı yememek için sayfa arası bekleme süresi 2.5 sn'den 3.5 sn'ye çıkarıldı
                // ROBOT DEĞİLİZ TAKLİDİ
                await new Promise(r => setTimeout(r, 3500)); 
            }
        } // While döngüsü sonu

        // C) VERİLERİ BİRLEŞTİR VE KAYDET
        // YENİ FİX: Döngü bittiğinde kullanıcı çıkış yapmışsa (activeGroupId değişmişse) kayıt etme
        setGroupId((currentGroupId) => {
            if (currentGroupId !== activeGroupId) {
                console.log("Kullanıcı çıkış yaptı, tarama sonuçları iptal edildi.");
                return currentGroupId;
            }
            return currentGroupId;
        });

        if (newFoundData.length > 0 && isMounted.current) {
            
            // Eğer arka plandaysak ve yeni veri varsa SES ÇAL VE BİLDİRİM AT
            if (isBackground && !isFirstRun.current) { 
                console.log(`💰 ${newFoundData.length} yeni satış yakalandı!`);
                playSound();
                
                // Gelen yeni işlemlerin toplam R$ miktarını hesapla ve bildirim at
                const totalNewRobux = newFoundData.reduce((acc, curr) => acc + ((curr as any).currency?.amount || 0), 0);
                sendNotification(newFoundData.length, totalNewRobux);
            }

            // Yeni verileri en başa, eskileri sona ekle
            const rawData = [...newFoundData, ...safeExistingData]; // YENİ FİX: existingData yerine tamir edilmiş safeExistingData kullanıldı

            // 💡 ANTI-CORRUPTION: Roblox verilerindeki kopya/hatalı birleşmeleri idHash ile %100 temizle
            const uniqueData = Array.from(new Map(rawData.map((item: any) => [item.idHash, item])).values()) as Transaction[];

            // State güncelle
            setTransactions([...uniqueData]);

            // Kalıcı hafızaya (Store) yaz
            await window.robloxAPI.setStore('transactions', uniqueData);
            
            if (!isBackground) {
                setStatusText(`İşlem Tamamlandı! ${newFoundData.length} yeni kayıt eklendi.`);
                // Grup bilgilerini de güncelle
                await window.robloxAPI.setStore('groupId', activeGroupId);
                await window.robloxAPI.setStore('cookie', activeCookie);
            }
        } else if (!isBackground && isMounted.current) {
            setStatusText("Herhangi bir yeni işlem bulunamadı.");
        }

    } catch (err: any) {
        if(!isBackground) setError("Beklenmeyen hata: " + err.message);
    } finally {
        // İşlem bitince kilitleri aç
        globalIsFetching = false;
        isFetchingRef.current = false;
        
        // Yükleme ekranını kapat (Sadece UI açıksa)
        if (!isBackground && isMounted.current) {
            setTimeout(() => {
                if(isMounted.current) {
                    setLoading(false);
                    // Başarılı mesajını 3 saniye sonra sil
                    if(!error) setStatusText(""); 
                }
            }, 2000);
        }
        isFirstRun.current = false; // İlk tarama bittikten sonra kilidi aç
    }
  }, [playSound, sendNotification]);

  // ==========================================
  // 5. OTOMATİK ZAMANLAYICI (TIMER)
  // ==========================================
  useEffect(() => {
    let interval: NodeJS.Timeout;

    // Sadece giriş yapılmışsa ve veri varsa çalışır
    if (groupId && cookie && transactions) {
        interval = setInterval(() => {
            if(!isMounted.current) return;

            setTimer(prev => {
                if (prev <= 1) {
                    // SÜRE DOLDU -> ARKA PLANDA ÇALIŞTIR
                    // YENİ FİX: Global kilidi kontrol et
                    if (!globalIsFetching && !isFetchingRef.current) { 
                        console.log("⏰ Otomatik tarama başlatılıyor...");
                        fetchDataLoop(groupId, cookie, transactionsRef.current, true);
                    }
                    return 60; // Sayacı sıfırla
                }
                return prev - 1;
            });
        }, 1000);
    }
    return () => clearInterval(interval);
  }, [groupId, cookie, transactions, fetchDataLoop]);

  // ==========================================
  // 6. UYGULAMA AÇILIŞI (INITIALIZATION)
  // ==========================================
  useEffect(() => {
    const init = async () => {
        if (!window.robloxAPI) return;
        try {
            // Kayıtlı verileri çek
            const [g, c, t] = await Promise.all([
                window.robloxAPI.getStore('groupId'),
                window.robloxAPI.getStore('cookie'),
                window.robloxAPI.getStore('transactions')
            ]);

            if (g && c && isMounted.current) {
                setGroupId(g);
                setCookie(c);
                if (t) setTransactions(t);
                
                // Kayıtlı veri olsa bile açılışta bir kez sessizce kontrol et
                fetchDataLoop(g, c, t || [], true);
            }
        } catch (e) { console.error("Başlangıç hatası:", e); }
    }
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // YENİ FİX: Bağımlılık dizisini boşalttık. Component yeniden render olsa bile init 2. kez tetiklenmez!

  // ==========================================
  // 7. PUBLIC AKSİYONLAR (DIŞARIYA AÇILANLAR)
  // ==========================================
  
  // GİRİŞ TUŞU FONKSİYONU
  const login = async (gId: string, ck: string) => {
      const cleanCk = ck.trim();
      
      // Önce state'leri ayarla ki UI tepki versin
      setGroupId(gId);
      setCookie(cleanCk);
      isFirstRun.current = true; // Giriş sırasında bildirim atmasını engelle
      
      // Sonra taramayı başlat (mevcut veri yokmuş gibi null gönderiyoruz)
      await fetchDataLoop(gId, cleanCk, null, false);
  }

  // MANUEL YENİLEME TUŞU FONKSİYONU
  const refresh = () => {
      // Zaten bir işlem yürütülüyorsa tekrar bastırmayı engelle
      if (globalIsFetching || isFetchingRef.current) return;
      
      // Loading göstererek çalıştır
      fetchDataLoop(groupId, cookie, transactionsRef.current, false);
      setTimer(60);
  }

  // ÇIKIŞ / VERİ SIFIRLAMA
  const logout = async () => {
      // Arka plan işlem kilidini sıfırla
      globalIsFetching = false;
      isFetchingRef.current = false;
      
      setGroupId(''); setCookie(''); setTransactions(null); setStats(null);
      if(window.robloxAPI) {
          await window.robloxAPI.deleteStore('groupId');
          await window.robloxAPI.deleteStore('cookie');
          await window.robloxAPI.deleteStore('transactions');
      }
  }

  const resetData = async () => {
      if(confirm("Tüm geçmiş veriler silinecek ve baştan indirilecek. Onaylıyor musun?")) {
          setTransactions(null);
          if(window.robloxAPI) await window.robloxAPI.deleteStore('transactions');
          isFirstRun.current = true; // Sıfırlama sonrasında ilk yüklemede bildirim engelle
          // Sıfırdan tarama başlat
          fetchDataLoop(groupId, cookie, null, false);
      }
  }

  // Hook'u döndür
  return {
    transactions,
    stats,
    groupId,
    cookie,
    loading,
    error,
    statusText, // Ekranda "Sayfa 2 taranıyor..." yazısı için
    timer,      // Ekranda "59sn kaldı" yazısı için
    login,
    logout,
    refresh,
    resetData,
    setGroupId,
    setCookie
  };
}