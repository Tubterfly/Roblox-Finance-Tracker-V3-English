// src/renderer/src/utils.ts

// Tarih Formatlayıcı (TR)
export const formatDate = (dateInput: string | number | Date): string => {
  try {
    const date = new Date(dateInput);
    // YENİ FİX: Geçersiz tarih koruması (Invalid Date Crash Fix)
    if (isNaN(date.getTime())) return '-';
    
    return new Intl.DateTimeFormat('tr-TR', { 
      timeZone: 'Europe/Istanbul', 
      month: 'short', 
      day: 'numeric' 
    }).format(date);
  } catch (error) {
    return '-';
  }
};

// Saat Formatlayıcı (TR)
export const formatTime = (dateInput: string | number | Date): string => {
  try {
    const date = new Date(dateInput);
    // YENİ FİX: Geçersiz saat koruması (Invalid Date Crash Fix)
    if (isNaN(date.getTime())) return '-';

    return new Intl.DateTimeFormat('tr-TR', { 
      timeZone: 'Europe/Istanbul', 
      hour: '2-digit', 
      minute: '2-digit', 
      hour12: false 
    }).format(date);
  } catch (error) {
    return '-';
  }
};

// Para Formatlayıcı (Binlik ayraçlı)
export const formatCurrency = (amount: number): string => {
  try {
    // YENİ FİX: amount undefined/NaN ise çökmeyi önle
    const safeAmount = Number(amount) || 0;
    return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(safeAmount);
  } catch (error) {
    return '0';
  }
};

// TL Dönüştürücü ve Formatlayıcı
export const formatTRY = (robux: number, rate: number): string => {
  try {
    // YENİ FİX: robux veya rate bozuksa NaN dönmesini ve çökmeyi önle
    const safeRobux = Number(robux) || 0;
    const safeRate = Number(rate) || 0;
    const value = safeRobux * safeRate;
    
    return new Intl.NumberFormat('tr-TR', { 
      style: 'currency', 
      currency: 'TRY',
      minimumFractionDigits: 2
    }).format(value);
  } catch (error) {
    return '₺0,00';
  }
};