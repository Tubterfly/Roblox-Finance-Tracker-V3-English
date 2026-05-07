// src/renderer/src/utils.ts

// Date formatter
export const formatDate = (dateInput: string | number | Date): string => {
  try {
    const date = new Date(dateInput);
    // Guard against invalid date input
    if (isNaN(date.getTime())) return '-';
    
    return new Intl.DateTimeFormat('en-US', { 
      timeZone: 'Europe/Istanbul', 
      month: 'short', 
      day: 'numeric' 
    }).format(date);
  } catch (error) {
    return '-';
  }
};

// Time formatter
export const formatTime = (dateInput: string | number | Date): string => {
  try {
    const date = new Date(dateInput);
    // Guard against invalid time input
    if (isNaN(date.getTime())) return '-';

    return new Intl.DateTimeFormat('en-GB', { 
      timeZone: 'Europe/Istanbul', 
      hour: '2-digit', 
      minute: '2-digit', 
      hour12: false 
    }).format(date);
  } catch (error) {
    return '-';
  }
};

// Currency number formatter
export const formatCurrency = (amount: number): string => {
  try {
    // Prevent crashes on undefined or NaN values
    const safeAmount = Number(amount) || 0;
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(safeAmount);
  } catch (error) {
    return '0';
  }
};

// TRY conversion and formatter
export const formatTRY = (robux: number, rate: number): string => {
  try {
    // Prevent NaN output when either input is invalid
    const safeRobux = Number(robux) || 0;
    const safeRate = Number(rate) || 0;
    const value = safeRobux * safeRate;
    
    return new Intl.NumberFormat('en-US', { 
      style: 'currency', 
      currency: 'TRY',
      minimumFractionDigits: 2
    }).format(value);
  } catch (error) {
    return 'TRY 0.00';
  }
};
