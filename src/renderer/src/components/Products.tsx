import React, { useMemo, useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shirt, Loader2, LayoutGrid, List, TrendingUp, TrendingDown, Award, Calendar, PieChart, Crown, Clock, Flame, Skull, AlertTriangle } from 'lucide-react';
import { Transaction } from '../types';

import { useProductStats, ProductStat } from '../hooks/useProductStats';
import ProductCard from './ProductCard';
import ProductDetailModal from './ProductDetailModal';

interface ProductsProps {
  transactions: Transaction[] | null;
}

type TabType = 'All' | 'Sweet' | 'Pants';
type ViewMode = 'grid' | 'list';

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

const getProductCategory = (product: ProductStat, assetType?: number) => {
  const nameLower = (product.name || '').toLowerCase();
  let isSweet = false;
  let isPants = false;

  if (assetType !== undefined && assetType !== 0) {
    isSweet = [2, 11, 64, 65, 67, 68].includes(assetType);
    isPants = [12, 66, 69].includes(assetType);
  } else {
    const sweetKeywords = ['shirt', 'tshirt', 't-shirt', 'gömlek', 'üst', 'hoodie', 'jacket', 'ceket', 'sweat', 'kazak', 'top', 'suit', 'crop', 'polo', 'hırka', 'sweet'];
    const pantsKeywords = ['pant', 'pants', 'pantolon', 'jean', 'jeans', 'alt', 'short', 'shorts', 'şort', 'skirt', 'etek', 'eşofman', 'cargo', 'kargo', 'bottom', 'trousers', 'tayt'];
    
    isSweet = sweetKeywords.some(kw => nameLower.includes(kw));
    isPants = pantsKeywords.some(kw => nameLower.includes(kw));
  }
  return { isSweet, isPants };
};

const Products: React.FC<ProductsProps> = ({ transactions }) => {
  const { productStats, assetTypes, handleManualClassify, weeklySummary: weeklyData, advancedInsights } = useProductStats(transactions);

  const [activeTab, setActiveTab] = useState<TabType>('All');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [selectedProduct, setSelectedProduct] = useState<ProductStat | null>(null);
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({});
  const [isFetchingImages, setIsFetchingImages] = useState(false);
  const [topSellerTab, setTopSellerTab] = useState<TabType>('All');

  // ==========================================
  // 1. Weekly statistics engine
  // ==========================================
  const weeklyDataMemo = useMemo(() => {
    let thisWeekTotal = 0;
    let lastWeekTotal = 0;
    let totalSweetSales = 0;
    let totalPantsSales = 0;

    const productThisWeek: (ProductStat & { currentWeekSales: number, currentWeekRev: number, isSweet: boolean, isPants: boolean })[] = [];

    const now = Date.now();
    const oneWeek = 7 * 24 * 60 * 60 * 1000;

    productStats.forEach(p => {
      let currentWeekSales = 0;
      let currentWeekRev = 0;
      const { isSweet, isPants } = getProductCategory(p, assetTypes[p.id]);

      p.history.forEach(h => {
        if (now - h.timestamp <= oneWeek) {
          thisWeekTotal += h.amount;
          currentWeekSales += h.sales;
          currentWeekRev += h.amount;
          
          if (isSweet) totalSweetSales += h.sales;
          if (isPants) totalPantsSales += h.sales;
        } else if (now - h.timestamp <= oneWeek * 2) {
          lastWeekTotal += h.amount;
        }
      });

      if (currentWeekSales > 0) {
        productThisWeek.push({ ...p, currentWeekSales, currentWeekRev, isSweet, isPants });
      }
    });

    let growthPercent = 0;
    if (lastWeekTotal === 0 && thisWeekTotal > 0) growthPercent = 100;
    else if (lastWeekTotal > 0) growthPercent = ((thisWeekTotal - lastWeekTotal) / lastWeekTotal) * 100;
    
    const sortedBySales = productThisWeek.sort((a, b) => b.currentWeekSales - a.currentWeekSales);
    const top10All = sortedBySales.slice(0, 10);
    const top5Sweet = sortedBySales.filter(p => p.isSweet).slice(0, 5);
    const top5Pants = sortedBySales.filter(p => p.isPants).slice(0, 5);

    const totalVersus = totalSweetSales + totalPantsSales;
    const sweetPercent = totalVersus > 0 ? (totalSweetSales / totalVersus) * 100 : 50;
    const pantsPercent = totalVersus > 0 ? (totalPantsSales / totalVersus) * 100 : 50;

    return { 
      thisWeekTotal, lastWeekTotal, growthPercent, 
      top10All, top5Sweet, top5Pants, 
      totalSweetSales, totalPantsSales, sweetPercent, pantsPercent 
    };
  }, [productStats, assetTypes]);

  // ==========================================
  // 2. Advanced insights engine
  // ==========================================
  const advancedInsightsMemo = useMemo(() => {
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
            const { isSweet, isPants } = getProductCategory({ name: t.details.name } as ProductStat, assetTypes[t.details.id]);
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

      if (last30DaysSales === 0 && p.salesCount > 0) {
        dead.push({
          ...p,
          status: 'Dead',
          metricValue: 0,
          advice: ""
        });
      } else {
        const recent3Avg = last3DaysSales / 3;
        const past27Avg = day4to30Sales / 27;

        if (last3DaysSales >= 3 && (past27Avg === 0 || recent3Avg > past27Avg * 1.5)) {
          let growthPct = past27Avg === 0 ? 100 : Math.round(((recent3Avg - past27Avg) / past27Avg) * 100);
          trending.push({
            ...p,
            status: 'Trending',
            metricValue: growthPct,
            advice: ""
          });
        } else {
          const recent7Avg = last7DaysSales / 7;
          const past23Avg = day8to30Sales / 23;
          
          if (past23Avg > 0.5 && recent7Avg < past23Avg * 0.4) {
            const dropPct = Math.round((1 - (recent7Avg / past23Avg)) * 100);
            dying.push({
              ...p,
              status: 'Dying',
              metricValue: dropPct,
              advice: ""
            });
          }
        }
      }
    });

    dead.sort((a, b) => b.totalRevenue - a.totalRevenue);
    trending.sort((a, b) => b.metricValue - a.metricValue);
    dying.sort((a, b) => b.metricValue - a.metricValue);

    return { 
      heatmap, 
      peakTime, 
      trendingProducts: trending.slice(0, 5), 
      dyingProducts: dying.slice(0, 5),
      deadStock: dead.slice(0, 5) 
    };
  }, [transactions, productStats, assetTypes]);

  // ==========================================
  // Filtering and presentation
  // ==========================================
  const filteredProducts = useMemo(() => {
    return productStats.filter(product => {
      if (activeTab === 'All') return true;
      const { isSweet, isPants } = getProductCategory(product, assetTypes[product.id]);
      if (activeTab === 'Sweet') return isSweet;
      if (activeTab === 'Pants') return isPants;
      return true;
    });
  }, [productStats, activeTab, assetTypes]);

  useEffect(() => {
    const fetchThumbnails = async () => {
      if (productStats.length === 0 || isFetchingImages) return;
      setIsFetchingImages(true);
      
      const newThumbnails: Record<number, string> = {};
      const categorizedIds = {
        'assets': productStats.filter(p => p.type === 'Asset' || !p.type).map(p => p.id),
        'game-passes': productStats.filter(p => p.type === 'GamePass').map(p => p.id),
        'developer-products': productStats.filter(p => p.type === 'DeveloperProduct').map(p => p.id)
      };

      const fetchBatch = async (
        ids: number[],
        endpoint: 'assets' | 'game-passes' | 'developer-products'
      ) => {
        if (ids.length === 0) return;
        
        for (let i = 0; i < ids.length; i += 50) {
          const chunk = ids.slice(i, i + 50);
          try {
            const response = await window.robloxAPI.getThumbnails(endpoint, chunk);
            response?.data?.forEach((item: any) => { 
              if (item.imageUrl) newThumbnails[item.targetId] = item.imageUrl; 
            });
          } catch (err) {}
        }
      };

      try {
        await Promise.all([
          fetchBatch(categorizedIds['assets'], 'assets'),
          fetchBatch(categorizedIds['game-passes'], 'game-passes'),
          fetchBatch(categorizedIds['developer-products'], 'developer-products')
        ]);
        setThumbnails(prev => ({ ...prev, ...newThumbnails }));
      } finally { 
        setIsFetchingImages(false); 
      }
    };
    
    fetchThumbnails();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productStats]);

  // Use hook output, with local memoized fallback
  const safeWeeklyData = weeklyData || weeklyDataMemo;
  const safeInsights = advancedInsights || advancedInsightsMemo;
  const currentTopList = (topSellerTab === 'All' ? safeWeeklyData.top10All : topSellerTab === 'Sweet' ? safeWeeklyData.top5Sweet : safeWeeklyData.top5Pants) as any[];

  if (!safeInsights) return null;

  return (
    <motion.div 
      initial={{ opacity: 0 }} 
      animate={{ opacity: 1 }} 
      transition={{ duration: 0.4, ease: "easeOut" }}
      style={{ padding: '40px', maxWidth: '1300px', margin: '0 auto', fontFamily: "'Inter', -apple-system, sans-serif" }}
    >
      {/* Header and filters */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '30px', flexWrap: 'wrap', gap: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <motion.div 
            whileHover={{ scale: 1.05, rotate: 5 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
            style={{ width: '56px', height: '56px', borderRadius: '18px', background: 'linear-gradient(135deg, #a855f7, #6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 10px 20px rgba(99, 102, 241, 0.3)', willChange: 'transform' }}
          >
            <Shirt size={28} color="white" />
          </motion.div>
          <div>
            <h1 style={{ fontSize: '32px', fontWeight: '800', margin: 0, letterSpacing: '-0.5px', color: '#fff' }}>Product Analytics</h1>
            <p style={{ color: 'rgba(255,255,255,0.5)', margin: '4px 0 0 0', fontSize: '15px', fontWeight: '500' }}>{filteredProducts.length} products listed</p>
          </div>
        </div>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', background: 'rgba(255,255,255,0.05)', padding: '6px', borderRadius: '16px', gap: '6px', willChange: 'transform', transform: 'translateZ(0)' }}>
            {['All', 'Sweet', 'Pants'].map((tab) => (
              <motion.button 
                key={tab} 
                whileHover={{ scale: 1.05 }} 
                whileTap={{ scale: 0.95 }} 
                onClick={() => setActiveTab(tab as TabType)}
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                style={{
                  padding: '10px 16px', borderRadius: '12px', border: 'none', cursor: 'pointer', fontSize: '14px', fontWeight: '600',
                  background: activeTab === tab ? (tab === 'All' ? 'rgba(255,255,255,0.1)' : tab === 'Sweet' ? '#a855f7' : '#6366f1') : 'transparent',
                  color: activeTab === tab ? '#fff' : 'rgba(255,255,255,0.5)',
                  display: 'flex', alignItems: 'center', gap: '6px',
                  boxShadow: activeTab === tab && tab !== 'All' ? `0 4px 12px ${tab === 'Sweet' ? 'rgba(168, 85, 247, 0.3)' : 'rgba(99, 102, 241, 0.3)'}` : 'none',
                  willChange: 'transform, background-color',
                  outline: 'none'
                }}
              >
                {tab === 'All' ? <LayoutGrid size={16} /> : tab === 'Sweet' ? <Shirt size={16} /> : null}
                {tab === 'All' ? 'All' : tab === 'Sweet' ? 'Sweet' : 'Pants'}
              </motion.button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <AnimatePresence>
              {isFetchingImages && (
                <motion.div 
                  initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }}
                  style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(99, 102, 241, 0.1)', padding: '8px 14px', borderRadius: '12px', color: '#818cf8', fontSize: '13px', fontWeight: '600' }}
                >
                  <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: "linear" }}><Loader2 size={16} /></motion.div>
                  <span>Loading...</span>
                </motion.div>
              )}
            </AnimatePresence>
            <div style={{ display: 'flex', background: 'rgba(255,255,255,0.05)', padding: '4px', borderRadius: '12px', gap: '4px', transform: 'translateZ(0)' }}>
              <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.9 }} onClick={() => setViewMode('grid')} style={{ padding: '8px', borderRadius: '10px', border: 'none', cursor: 'pointer', background: viewMode === 'grid' ? 'rgba(255,255,255,0.1)' : 'transparent', color: viewMode === 'grid' ? '#fff' : 'rgba(255,255,255,0.4)', willChange: 'transform', outline: 'none' }}><LayoutGrid size={18} /></motion.button>
              <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.9 }} onClick={() => setViewMode('list')} style={{ padding: '8px', borderRadius: '10px', border: 'none', cursor: 'pointer', background: viewMode === 'list' ? 'rgba(255,255,255,0.1)' : 'transparent', color: viewMode === 'list' ? '#fff' : 'rgba(255,255,255,0.4)', willChange: 'transform', outline: 'none' }}><List size={18} /></motion.button>
            </div>
          </div>
        </div>
      </div>

      {/* Row 1: Overview metrics */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} 
        transition={{ type: "spring", stiffness: 300, damping: 30, mass: 0.8 }} 
        style={{ display: 'flex', gap: '20px', marginBottom: '20px', flexWrap: 'wrap' }}
      >
        
        {/* Growth card */}
        <motion.div 
          className="glass" 
          whileHover={{ y: -4, boxShadow: '0 20px 40px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.1)' }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
          style={{ flex: '1', minWidth: '240px', padding: '24px', borderRadius: '24px', border: '1px solid rgba(255,255,255,0.08)', background: 'linear-gradient(145deg, rgba(255,255,255,0.03) 0%, rgba(0,0,0,0.2) 100%)', willChange: 'transform, opacity, box-shadow', transform: 'translateZ(0)' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'rgba(255,255,255,0.6)', marginBottom: '16px', fontSize: '14px', fontWeight: '600' }}><Calendar size={16} /> Weekly Performance</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '15px' }}>
            <span style={{ fontSize: '32px', fontWeight: '800', lineHeight: '1' }}>{safeWeeklyData.thisWeekTotal} <span style={{ fontSize: '18px', opacity: 0.5 }}>R$</span></span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '6px 12px', borderRadius: '10px', fontWeight: 'bold', fontSize: '14px', background: safeWeeklyData.growthPercent >= 0 ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)', color: safeWeeklyData.growthPercent >= 0 ? '#10b981' : '#ef4444' }}>
              {safeWeeklyData.growthPercent >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
              {safeWeeklyData.growthPercent > 0 ? '+' : ''}{safeWeeklyData.growthPercent.toFixed(1)}%
            </div>
          </div>
          <div style={{ marginTop: '12px', fontSize: '13px', color: 'rgba(255,255,255,0.5)', fontWeight: '500' }}>
            Previous Week: <span style={{ color: '#fff' }}>{safeWeeklyData.lastWeekTotal} R$</span>
          </div>
        </motion.div>

        {/* Competition card */}
        <motion.div 
          className="glass" 
          whileHover={{ y: -4, boxShadow: '0 20px 40px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.1)' }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
          style={{ flex: '1', minWidth: '240px', padding: '24px', borderRadius: '24px', border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)', position: 'relative', overflow: 'hidden', willChange: 'transform, opacity, box-shadow', transform: 'translateZ(0)' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#a855f7', fontSize: '14px', fontWeight: '700' }}><PieChart size={18} /> Competition (Units)</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#fbbf24', fontSize: '12px', fontWeight: '700', background: 'rgba(251, 191, 36, 0.15)', padding: '4px 8px', borderRadius: '8px' }}><Crown size={14} /> Leader: {safeWeeklyData.totalSweetSales >= safeWeeklyData.totalPantsSales ? 'Sweet' : 'Pants'}</div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: '600', marginBottom: '8px' }}>
            <span style={{ color: '#a855f7' }}>Sweet ({safeWeeklyData.totalSweetSales})</span>
            <span style={{ color: '#6366f1' }}>Pants ({safeWeeklyData.totalPantsSales})</span>
          </div>
          <div style={{ width: '100%', height: '12px', borderRadius: '6px', background: 'rgba(255,255,255,0.05)', display: 'flex', overflow: 'hidden', transform: 'translateZ(0)' }}>
            <motion.div initial={{ width: 0 }} animate={{ width: `${safeWeeklyData.sweetPercent}%` }} transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }} style={{ background: '#a855f7', height: '100%', willChange: 'width' }} />
            <motion.div initial={{ width: 0 }} animate={{ width: `${safeWeeklyData.pantsPercent}%` }} transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }} style={{ background: '#6366f1', height: '100%', willChange: 'width' }} />
          </div>
        </motion.div>

        {/* Peak time card */}
        <motion.div 
          className="glass" 
          whileHover={{ y: -4, boxShadow: '0 20px 40px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.1)' }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
          style={{ flex: '1', minWidth: '240px', padding: '24px', borderRadius: '24px', border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)', willChange: 'transform, opacity, box-shadow', transform: 'translateZ(0)' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#38bdf8', marginBottom: '16px', fontSize: '14px', fontWeight: '700' }}>
            <Clock size={18} /> Peak Performance Window
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
             <div>
               <span style={{ fontSize: '20px', fontWeight: '800', color: '#fff' }}>{safeInsights.peakTime.global.day}</span>
               <span style={{ fontSize: '14px', color: 'rgba(255,255,255,0.6)', fontWeight: '600', marginLeft: '8px' }}>Overall: {safeInsights.peakTime.global.hour}</span>
             </div>
             <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: '600', padding: '10px', background: 'rgba(0,0,0,0.2)', borderRadius: '12px' }}>
               <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                 <span style={{ color: '#a855f7' }}>Sweet Peak</span>
                 <span style={{ color: '#fff' }}>{safeInsights.peakTime.sweet.day} • {safeInsights.peakTime.sweet.hour}</span>
               </div>
               <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', textAlign: 'right' }}>
                 <span style={{ color: '#6366f1' }}>Pants Peak</span>
                 <span style={{ color: '#fff' }}>{safeInsights.peakTime.pants.day} • {safeInsights.peakTime.pants.hour}</span>
               </div>
             </div>
          </div>
        </motion.div>

      </motion.div>

      {/* Row 2: Weekly top picks */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} 
        transition={{ type: "spring", stiffness: 300, damping: 30, mass: 0.8, delay: 0.05 }} 
        style={{ display: 'flex', gap: '20px', marginBottom: '20px', flexWrap: 'wrap' }}
      >
        <motion.div 
          className="glass" 
          whileHover={{ boxShadow: '0 20px 40px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.05)' }}
          transition={{ duration: 0.3 }}
          style={{ flex: '1', width: '100%', padding: '24px', borderRadius: '24px', border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)', willChange: 'transform, opacity, box-shadow', transform: 'translateZ(0)' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#fbbf24', fontSize: '14px', fontWeight: '700' }}><Award size={18} /> Top Picks of the Week</div>
            <div style={{ display: 'flex', background: 'rgba(0,0,0,0.3)', borderRadius: '10px', padding: '4px' }}>
              {['All', 'Sweet', 'Pants'].map(tab => (
                 <motion.button 
                   key={tab} 
                   onClick={() => setTopSellerTab(tab as TabType)} 
                   whileHover={{ scale: 1.05 }}
                   whileTap={{ scale: 0.95 }}
                   style={{ padding: '4px 10px', borderRadius: '8px', border: 'none', background: topSellerTab === tab ? 'rgba(255,255,255,0.1)' : 'transparent', color: topSellerTab === tab ? '#fff' : 'rgba(255,255,255,0.5)', cursor: 'pointer', fontSize: '12px', fontWeight: '600', transition: 'all 0.2s', willChange: 'transform', outline: 'none' }}
                 >
                   {tab === 'All' ? 'Top 10' : tab === 'Sweet' ? 'Top 5 Sweet' : 'Top 5 Pants'}
                 </motion.button>
              ))}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '15px', overflowX: 'auto', paddingBottom: '5px', minHeight: '62px', transform: 'translateZ(0)' }}>
            <AnimatePresence mode="popLayout">
              {currentTopList.map((ts, i) => (
                <motion.div 
                  layout 
                  initial={{ opacity: 0, scale: 0.8, x: 20 }} 
                  animate={{ opacity: 1, scale: 1, x: 0 }} 
                  exit={{ opacity: 0, scale: 0.8, x: -20 }} 
                  transition={{ type: 'spring', damping: 25, stiffness: 400, mass: 0.8 }}
                  key={ts.id} 
                  onClick={() => setSelectedProduct(ts)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedProduct(ts);
                    }
                  }}
                  whileHover={{ y: -4, backgroundColor: 'rgba(255,255,255,0.06)', boxShadow: '0 12px 24px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1)' }}
                  style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'rgba(0,0,0,0.3)', padding: '10px 16px', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.04)', cursor: 'pointer', minWidth: '180px', willChange: 'transform, opacity, box-shadow, background-color', transform: 'translateZ(0)', outline: 'none' }} 
                  onFocus={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.06)';
                    e.currentTarget.style.boxShadow = '0 0 0 2px #fbbf24, 0 12px 24px rgba(0,0,0,0.4)';
                  }}
                  onBlur={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.3)';
                    e.currentTarget.style.boxShadow = 'none';
                  }}
                >
                  <div style={{ fontSize: '20px', fontWeight: '900', color: i === 0 ? '#fbbf24' : i === 1 ? '#94a3b8' : i === 2 ? '#b45309' : 'rgba(255,255,255,0.3)', opacity: 0.8 }}>#{i + 1}</div>
                  <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(255,255,255,0.1)', overflow: 'hidden', transform: 'translateZ(0)' }}>
                    {thumbnails[ts.id] && <motion.img initial={{ opacity: 0 }} animate={{ opacity: 1 }} src={thumbnails[ts.id]} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />}
                  </div>
                  <div style={{ overflow: 'hidden' }}>
                    <div style={{ fontSize: '13px', fontWeight: '700', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{ts.name}</div>
                    <div style={{ fontSize: '12px', color: '#10b981', fontWeight: '600' }}>{ts.currentWeekSales} Sales</div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            {currentTopList.length === 0 && <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px', display: 'flex', alignItems: 'center' }}>No sales in this category.</div>}
          </div>
        </motion.div>
      </motion.div>

      {/* Row 3: Insight cards */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} 
        transition={{ type: "spring", stiffness: 300, damping: 30, mass: 0.8, delay: 0.1 }} 
        style={{ display: 'flex', gap: '20px', marginBottom: '40px', flexWrap: 'wrap' }}
      >
        
        {/* Rising stars */}
        <motion.div 
          className="glass" 
          whileHover={{ boxShadow: '0 20px 40px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.05)' }}
          style={{ flex: '1', minWidth: '300px', padding: '24px', borderRadius: '24px', border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)', willChange: 'transform, opacity, box-shadow', transform: 'translateZ(0)' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#f97316', marginBottom: '16px', fontSize: '14px', fontWeight: '700' }}>
            <Flame size={18} /> Rising Stars (Trending)
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {safeInsights.trendingProducts.map(tp => (
               <motion.div 
                 key={`trend-${tp.id}`} 
                 onClick={() => setSelectedProduct(tp)}
                 role="button"
                 tabIndex={0}
                 onKeyDown={(e) => {
                   if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedProduct(tp); }
                 }}
                 whileHover={{ x: 6, backgroundColor: 'rgba(255,255,255,0.08)', boxShadow: '0 8px 16px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.1)' }}
                 transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                 style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'rgba(0,0,0,0.3)', padding: '12px', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.04)', cursor: 'pointer', willChange: 'transform, background-color, box-shadow', outline: 'none' }} 
                 onFocus={(e) => {
                   e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.08)';
                   e.currentTarget.style.boxShadow = '0 0 0 2px #f97316, 0 8px 16px rgba(0,0,0,0.3)';
                 }}
                 onBlur={(e) => {
                   e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.3)';
                   e.currentTarget.style.boxShadow = 'none';
                 }}
               >
                  <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(255,255,255,0.1)', overflow: 'hidden', flexShrink: 0, transform: 'translateZ(0)' }}>
                    {thumbnails[tp.id] && <motion.img initial={{ opacity: 0 }} animate={{ opacity: 1 }} src={thumbnails[tp.id]} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />}
                  </div>
                  <div style={{ overflow: 'hidden', flex: 1 }}>
                    <div style={{ fontSize: '14px', fontWeight: '700', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: '#fff', marginBottom: '4px' }}>{tp.name}</div>
                    <div style={{ fontSize: '13px', color: '#10b981', fontWeight: '600' }}>+{tp.metricValue}% Sales Growth</div>
                  </div>
               </motion.div>
            ))}
            {safeInsights.trendingProducts.length === 0 && <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px', padding: '10px 0' }}>No products are spiking in trend right now.</div>}
          </div>
        </motion.div>

        {/* Declining products */}
        <motion.div 
          className="glass" 
          whileHover={{ boxShadow: '0 20px 40px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.05)' }}
          style={{ flex: '1', minWidth: '300px', padding: '24px', borderRadius: '24px', border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)', willChange: 'transform, opacity, box-shadow', transform: 'translateZ(0)' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#eab308', marginBottom: '16px', fontSize: '14px', fontWeight: '700' }}>
            <AlertTriangle size={18} /> Declining Products
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {safeInsights.dyingProducts.map(dp => (
               <motion.div 
                 key={`dying-${dp.id}`} 
                 onClick={() => setSelectedProduct(dp)} 
                 role="button"
                 tabIndex={0}
                 onKeyDown={(e) => {
                   if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedProduct(dp); }
                 }}
                 whileHover={{ x: 6, backgroundColor: 'rgba(255,255,255,0.08)', boxShadow: '0 8px 16px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.1)' }}
                 transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                 style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'rgba(0,0,0,0.3)', padding: '12px', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.04)', cursor: 'pointer', willChange: 'transform, background-color, box-shadow', outline: 'none' }} 
                 onFocus={(e) => {
                   e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.08)';
                   e.currentTarget.style.boxShadow = '0 0 0 2px #eab308, 0 8px 16px rgba(0,0,0,0.3)';
                 }}
                 onBlur={(e) => {
                   e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.3)';
                   e.currentTarget.style.boxShadow = 'none';
                 }}
               >
                  <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(255,255,255,0.1)', overflow: 'hidden', flexShrink: 0, transform: 'translateZ(0)' }}>
                    {thumbnails[dp.id] && <motion.img initial={{ opacity: 0 }} animate={{ opacity: 1 }} src={thumbnails[dp.id]} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />}
                  </div>
                  <div style={{ overflow: 'hidden', flex: 1 }}>
                    <div style={{ fontSize: '14px', fontWeight: '700', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: '#fff', marginBottom: '4px' }}>{dp.name}</div>
                    <div style={{ fontSize: '13px', color: '#ef4444', fontWeight: '600' }}>-{dp.metricValue}% Sales Decline</div>
                  </div>
               </motion.div>
            ))}
            {safeInsights.dyingProducts.length === 0 && <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px', padding: '10px 0' }}>No products are currently showing a concerning slowdown.</div>}
          </div>
        </motion.div>

        {/* Dead stock */}
        <motion.div 
          className="glass" 
          whileHover={{ boxShadow: '0 20px 40px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.05)' }}
          style={{ flex: '1', minWidth: '300px', padding: '24px', borderRadius: '24px', border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.02)', willChange: 'transform, opacity, box-shadow', transform: 'translateZ(0)' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#94a3b8', marginBottom: '16px', fontSize: '14px', fontWeight: '700' }}>
            <Skull size={18} /> Dead Stock (Last 30 Days)
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {safeInsights.deadStock.map(ds => (
               <motion.div 
                 key={`dead-${ds.id}`} 
                 onClick={() => setSelectedProduct(ds)} 
                 role="button"
                 tabIndex={0}
                 onKeyDown={(e) => {
                   if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedProduct(ds); }
                 }}
                 whileHover={{ x: 6, backgroundColor: 'rgba(255,255,255,0.08)', boxShadow: '0 8px 16px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.1)' }}
                 transition={{ type: 'spring', stiffness: 400, damping: 25 }}
                 style={{ display: 'flex', alignItems: 'center', gap: '12px', background: 'rgba(0,0,0,0.3)', padding: '12px', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.04)', cursor: 'pointer', willChange: 'transform, background-color, box-shadow', outline: 'none' }} 
                 onFocus={(e) => {
                   e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.08)';
                   e.currentTarget.style.boxShadow = '0 0 0 2px #94a3b8, 0 8px 16px rgba(0,0,0,0.3)';
                 }}
                 onBlur={(e) => {
                   e.currentTarget.style.backgroundColor = 'rgba(0,0,0,0.3)';
                   e.currentTarget.style.boxShadow = 'none';
                 }}
               >
                  <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: 'rgba(255,255,255,0.1)', overflow: 'hidden', flexShrink: 0, opacity: 0.5, transform: 'translateZ(0)' }}>
                    {thumbnails[ds.id] && <motion.img initial={{ opacity: 0 }} animate={{ opacity: 1 }} src={thumbnails[ds.id]} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />}
                  </div>
                  <div style={{ overflow: 'hidden', flex: 1, opacity: 0.8 }}>
                    <div style={{ fontSize: '14px', fontWeight: '700', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: '#fff', marginBottom: '4px' }}>{ds.name}</div>
                    <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.6)', fontWeight: '600' }}>No sales in the last 30 days</div>
                  </div>
               </motion.div>
            ))}
            {safeInsights.deadStock.length === 0 && <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '13px', padding: '10px 0' }}>No dead stock found. Great job!</div>}
          </div>
        </motion.div>

      </motion.div>

      {/* All products */}
      <div style={{ display: viewMode === 'grid' ? 'grid' : 'flex', gridTemplateColumns: viewMode === 'grid' ? 'repeat(auto-fill, minmax(290px, 1fr))' : 'none', flexDirection: 'column', gap: '24px', transform: 'translateZ(0)' }}>
        <AnimatePresence mode="popLayout">
          {filteredProducts.map((product, index) => (
            <motion.div 
              key={`product-${product.id}`} 
              layout 
              initial={{ opacity: 0, y: 30, scale: 0.95 }} 
              animate={{ opacity: 1, y: 0, scale: 1 }} 
              exit={{ opacity: 0, scale: 0.9 }} 
              transition={{ type: "spring", stiffness: 400, damping: 30, mass: 0.8, delay: Math.min(index * 0.02, 0.2) }} 
              style={{ willChange: 'transform, opacity', transform: 'translateZ(0)' }}
            >
              <ProductCard product={product} thumbnail={thumbnails[product.id]} assetType={assetTypes[product.id]} viewMode={viewMode} onClick={() => setSelectedProduct(product)} />
            </motion.div>
          ))}
          {filteredProducts.length === 0 && !isFetchingImages && (
            <motion.div 
              key="empty-state" 
              initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ type: "spring", damping: 20, stiffness: 300 }} 
              style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '60px', color: 'rgba(255,255,255,0.4)', fontSize: '16px', fontWeight: '500', transform: 'translateZ(0)' }}
            >
              No products found in this category.
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Detail modal */}
      <AnimatePresence>
        {selectedProduct && (
          <ProductDetailModal product={selectedProduct} thumbnail={thumbnails[selectedProduct.id]} assetType={assetTypes[selectedProduct.id]} onClassify={handleManualClassify} onClose={() => setSelectedProduct(null)} />
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default Products;
