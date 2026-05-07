import { useMemo, useState, useEffect, useCallback } from 'react';
import { Transaction } from '../types';

export interface HistoryPoint {
  date: string;
  amount: number;
  sales: number;
  timestamp: number;
}

export interface ProductStat {
  id: number;
  name: string;
  type: string;
  salesCount: number;
  totalRevenue: number;
  todaySales: number;
  todayRevenue: number;
  history: HistoryPoint[];
}

export interface WeeklySummary {
  thisWeekTotal: number;
  lastWeekTotal: number;
  growthPercent: number;
  top10All: ProductStat[];
  top5Sweet: ProductStat[];
  top5Pants: ProductStat[];
  totalSweetSales: number;
  totalPantsSales: number;
  sweetPercent: number;
  pantsPercent: number;
}

export interface CategoryPeakTime {
  day: string;
  hour: string;
  count: number;
}

export interface ActionableProduct extends ProductStat {
  status: 'Trending' | 'Dying' | 'Dead';
  metricValue: number; 
  advice: string;      
}

export interface AdvancedInsights {
  trendingProducts: ActionableProduct[];
  dyingProducts: ActionableProduct[];
  deadStock: ActionableProduct[];
  peakTime: {
    global: CategoryPeakTime;
    sweet: CategoryPeakTime;
    pants: CategoryPeakTime;
  };
  heatmap: Record<number, Record<number, number>>;
}

const getProductCategoryStr = (name: string, aType?: number) => {
  const nameLower = name.toLowerCase();
  let isSweet = false;
  let isPants = false;

  if (aType !== undefined && aType !== 0) {
    isSweet = [2, 11, 64, 65, 67, 68].includes(aType);
    isPants = [12, 66, 69].includes(aType);
  } else {
    const sweetKeywords = ['shirt', 'tshirt', 't-shirt', 'gömlek', 'üst', 'hoodie', 'jacket', 'ceket', 'sweat', 'kazak', 'top', 'suit', 'crop', 'polo', 'hırka', 'sweet'];
    const pantsKeywords = ['pant', 'pants', 'pantolon', 'jean', 'jeans', 'alt', 'short', 'shorts', 'şort', 'skirt', 'etek', 'eşofman', 'cargo', 'kargo', 'bottom', 'trousers', 'tayt'];
    isSweet = sweetKeywords.some(kw => nameLower.includes(kw));
    isPants = pantsKeywords.some(kw => nameLower.includes(kw));
  }
  return { isSweet, isPants };
};

export const useProductStats = (transactions: Transaction[] | null) => {
  const [assetTypes, setAssetTypes] = useState<Record<number, number>>({});

  useEffect(() => {
    const cachedTypesStr = localStorage.getItem('roblox_asset_types_cache');
    if (cachedTypesStr) {
      try {
        setAssetTypes(JSON.parse(cachedTypesStr));
      } catch (e) {
        console.error("Cache read error", e);
      }
    }
  }, []);

  const handleManualClassify = useCallback((id: number, typeId: number) => {
    setAssetTypes(prev => {
      const updated = { ...prev, [id]: typeId };
      localStorage.setItem('roblox_asset_types_cache', JSON.stringify(updated));
      return updated;
    });
  }, []);

  const clearCache = useCallback(() => {
    setAssetTypes({});
    localStorage.removeItem('roblox_asset_types_cache');
  }, []);

  // 1. Base product statistics
  const productStats = useMemo(() => {
    if (!transactions) return [];
    const map = new Map<number, ProductStat>();
    
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    for (const t of transactions) {
      const id = t.details?.id;
      if (!id || id === 0) continue;
      
      let item = map.get(id);
      if (!item) {
        item = {
          id,
          name: t.details.name || 'Unnamed Product',
          type: t.details.type || 'Asset',
          salesCount: 0,
          totalRevenue: 0,
          todaySales: 0,
          todayRevenue: 0,
          history: []
        };
        map.set(id, item);
      }
      
      const amount = t.currency?.amount || 0;
      item.salesCount += 1;
      item.totalRevenue += amount;
      
      if (t.created) {
        const dateObj = new Date(t.created);
        const dayTimestamp = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()).getTime();
        
        if (dayTimestamp === startOfToday) {
            item.todaySales += 1;
            item.todayRevenue += amount;
        }

        item.history.push({
          date: '', 
          amount: amount,
          sales: 1,
          timestamp: dayTimestamp
        });
      }
    }

    map.forEach(item => {
      if (item.history.length === 0) return;

      const dailyMap = new Map<number, { amount: number; sales: number }>();
      
      for (const h of item.history) {
        const existing = dailyMap.get(h.timestamp) || { amount: 0, sales: 0 };
        dailyMap.set(h.timestamp, {
          amount: existing.amount + h.amount,
          sales: existing.sales + h.sales
        });
      }

      const sortedTimestamps = Array.from(dailyMap.keys()).sort((a, b) => a - b);
      const minDate = sortedTimestamps[0];
      const maxDate = sortedTimestamps[sortedTimestamps.length - 1];
      
      const filledHistory: HistoryPoint[] = [];

      for (let d = minDate; d <= maxDate; d += 24 * 60 * 60 * 1000) {
        const data = dailyMap.get(d) || { amount: 0, sales: 0 };
        const dateLabel = new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' });
        
        filledHistory.push({
          date: dateLabel,
          amount: data.amount,
          sales: data.sales,
          timestamp: d
        });
      }

      item.history = filledHistory;
    });
    
    return Array.from(map.values()).sort((a, b) => b.totalRevenue - a.totalRevenue);
  }, [transactions]);

  // 2. Weekly summary
  const weeklySummary = useMemo((): WeeklySummary => {
    let thisWeekTotal = 0;
    let lastWeekTotal = 0;
    let totalSweetSales = 0;
    let totalPantsSales = 0;

    const now = Date.now();
    const oneWeekMs = 7 * 24 * 60 * 60 * 1000;

    const statsWithWeeklySales = productStats.map(p => {
      let currentWeekSales = 0;
      
      const { isSweet, isPants } = getProductCategoryStr(p.name || '', assetTypes[p.id]);

      p.history.forEach(h => {
        if (now - h.timestamp <= oneWeekMs) {
          thisWeekTotal += h.amount;
          currentWeekSales += h.sales;
          
          if (isSweet) totalSweetSales += h.sales;
          if (isPants) totalPantsSales += h.sales;
        } else if (now - h.timestamp <= oneWeekMs * 2) {
          lastWeekTotal += h.amount;
        }
      });
      
      return { ...p, currentWeekSales, isSweet, isPants };
    });

    let growthPercent = 0;
    if (lastWeekTotal > 0) {
      growthPercent = ((thisWeekTotal - lastWeekTotal) / lastWeekTotal) * 100;
    } else if (thisWeekTotal > 0) {
      growthPercent = 100;
    }

    const activeSellers = statsWithWeeklySales
      .filter(p => p.currentWeekSales > 0)
      .sort((a, b) => b.currentWeekSales - a.currentWeekSales);

    const top10All = activeSellers.slice(0, 10);
    const top5Sweet = activeSellers.filter(p => p.isSweet).slice(0, 5);
    const top5Pants = activeSellers.filter(p => p.isPants).slice(0, 5);

    const totalVersus = totalSweetSales + totalPantsSales;
    const sweetPercent = totalVersus > 0 ? (totalSweetSales / totalVersus) * 100 : 50;
    const pantsPercent = totalVersus > 0 ? (totalPantsSales / totalVersus) * 100 : 50;

    return { 
      thisWeekTotal, lastWeekTotal, growthPercent, 
      top10All, top5Sweet, top5Pants, totalSweetSales, totalPantsSales, sweetPercent, pantsPercent
    };
  }, [productStats, assetTypes]);

  // ==========================================
  // 3. Advanced insights and recommendation engine
  // ==========================================
  const advancedInsights = useMemo((): AdvancedInsights => {
    // A. Category heatmaps
    const heatmap: Record<number, Record<number, number>> = {};
    const sweetHeatmap: Record<number, Record<number, number>> = {};
    const pantsHeatmap: Record<number, Record<number, number>> = {};

    for (let i = 0; i < 7; i++) {
      heatmap[i] = {}; sweetHeatmap[i] = {}; pantsHeatmap[i] = {};
      for (let j = 0; j < 24; j++) {
        heatmap[i][j] = 0; sweetHeatmap[i][j] = 0; pantsHeatmap[i][j] = 0;
      }
    }

    if (transactions) {
      transactions.forEach(t => {
        if (t.created && t.currency?.amount) {
          const d = new Date(t.created);
          const day = d.getDay();
          const hour = d.getHours();
          heatmap[day][hour] += 1;

          if (t.details?.id) {
            const { isSweet, isPants } = getProductCategoryStr(t.details.name || '', assetTypes[t.details.id]);
            if (isSweet) sweetHeatmap[day][hour] += 1;
            if (isPants) pantsHeatmap[day][hour] += 1;
          }
        }
      });
    }

    const findPeak = (map: Record<number, Record<number, number>>): CategoryPeakTime => {
      let maxCount = 0; let peakDay = 0; let peakHour = 0;
      for (let d = 0; d < 7; d++) {
        for (let h = 0; h < 24; h++) {
          if (map[d][h] > maxCount) {
            maxCount = map[d][h]; peakDay = d; peakHour = h;
          }
        }
      }
      const daysTr = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      return { 
        day: daysTr[peakDay], 
        hour: `${peakHour.toString().padStart(2, '0')}:00 - ${(peakHour + 1).toString().padStart(2, '0')}:00`, 
        count: maxCount 
      };
    };

    const peakTime = {
      global: findPeak(heatmap),
      sweet: findPeak(sweetHeatmap),
      pants: findPeak(pantsHeatmap)
    };

    // B. Actionable product lifecycle analysis
    const now = Date.now();
    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

    const trending: ActionableProduct[] = [];
    const dying: ActionableProduct[] = [];
    const dead: ActionableProduct[] = [];

    productStats.forEach(p => {
      let last3DaysSales = 0;
      let day4to30Sales = 0;
      let last7DaysSales = 0;
      let day8to30Sales = 0;
      let last30DaysSales = 0;

      p.history.forEach(h => {
        const diff = now - h.timestamp;
        if (diff <= thirtyDaysMs) {
          last30DaysSales += h.sales;
          
          if (diff <= threeDaysMs) last3DaysSales += h.sales;
          else day4to30Sales += h.sales;

          if (diff <= sevenDaysMs) last7DaysSales += h.sales;
          else day8to30Sales += h.sales;
        }
      });

      // 1. Dead stock
      if (last30DaysSales === 0 && p.salesCount > 0) {
        dead.push({
          ...p,
          status: 'Dead',
          metricValue: 0,
          advice: "Dead Stock"
        });
      } else {
        const recent3Avg = last3DaysSales / 3;
        const past27Avg = day4to30Sales / 27;

        // 2. Rising stars (Trending)
        if (last3DaysSales >= 3 && (past27Avg === 0 || recent3Avg > past27Avg * 1.5)) {
          let growthPct = past27Avg === 0 ? 100 : Math.round(((recent3Avg - past27Avg) / past27Avg) * 100);
          let adviceText = past27Avg === 0 ? "Sales started suddenly. New trend detected." : `Sales velocity is up by ${growthPct}%.`;
          
          trending.push({
            ...p,
            status: 'Trending',
            metricValue: growthPct,
            advice: adviceText
          });
        } else {
          // 3. Declining products (Dying - 60% drop rule)
          const recent7Avg = last7DaysSales / 7;
          const past23Avg = day8to30Sales / 23;
          
          if (past23Avg > 0.5 && recent7Avg < past23Avg * 0.4) {
            const dropPct = Math.round((1 - (recent7Avg / past23Avg)) * 100);
            dying.push({
              ...p,
              status: 'Dying',
              metricValue: dropPct,
              advice: `Average sales volume is down by ${dropPct}%.`
            });
          }
        }
      }
    });

    // Sort the most important and most concerning products first
    dead.sort((a, b) => b.totalRevenue - a.totalRevenue);
    trending.sort((a, b) => b.metricValue - a.metricValue);
    dying.sort((a, b) => b.metricValue - a.metricValue); // Highest drop percentage first

    return {
      heatmap,
      peakTime,
      trendingProducts: trending.slice(0, 5),
      dyingProducts: dying.slice(0, 5),
      deadStock: dead.slice(0, 5)
    };
  }, [transactions, productStats, assetTypes]);

  return { productStats, assetTypes, handleManualClassify, clearCache, weeklySummary, advancedInsights };
};
