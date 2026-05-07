import React, { useState, useMemo, useEffect } from 'react';
import { motion, Variants } from 'framer-motion';
import { X, Calendar, BarChart3, TrendingUp, Shirt } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer } from 'recharts';
import { ProductStat } from '../hooks/useProductStats';

interface ProductDetailModalProps {
  product: ProductStat;
  thumbnail?: string;
  assetType?: number;
  onClassify: (id: number, typeId: number) => void;
  onClose: () => void;
}

// Wrapped with React.memo so chart hover does not re-render the entire page.
const CustomTooltip = React.memo(({ active, payload, label }: any) => {
  if (active && payload && payload.length > 0) {
    return (
      <div style={{
        background: 'rgba(26, 26, 46, 0.95)',
        backdropFilter: 'blur(10px)',
        border: '1px solid rgba(255,255,255,0.1)',
        borderRadius: '16px',
        padding: '16px',
        boxShadow: '0 10px 30px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.1)',
        fontFamily: "'Inter', -apple-system, sans-serif",
        // Hardware acceleration for the tooltip
        willChange: 'transform',
        transform: 'translateZ(0)'
      }}>
        <p style={{ margin: '0 0 8px 0', color: 'rgba(255,255,255,0.6)', fontSize: '13px', fontWeight: '500' }}>
          <Calendar size={12} style={{ display: 'inline', marginRight: '5px', verticalAlign: 'middle' }}/>
          {label}
        </p>
        {/* Use tabular numbers to prevent value jitter */}
        <p style={{ margin: '0 0 4px 0', color: '#fff', fontSize: '20px', fontWeight: '800', fontVariantNumeric: 'tabular-nums' }}>
          <span style={{ color: '#6366f1' }}>{payload[0]?.value || 0}</span> R$
        </p>
        <p style={{ margin: 0, color: 'rgba(16, 185, 129, 0.9)', fontSize: '13px', fontWeight: '600', fontVariantNumeric: 'tabular-nums' }}>
          <TrendingUp size={12} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }}/>
          {payload[0]?.payload?.sales || 0} Sales
        </p>
      </div>
    );
  }
  return null;
});

// Staggered entrance animation settings
const modalVariants: Variants = {
  hidden: { scale: 0.95, y: 30, opacity: 0 },
  visible: { 
    scale: 1, 
    y: 0, 
    opacity: 1, 
    transition: { 
      type: 'spring', damping: 30, stiffness: 400, mass: 0.8,
      staggerChildren: 0.08,
      delayChildren: 0.1 
    } 
  },
  exit: { scale: 0.95, y: 20, opacity: 0, transition: { duration: 0.2 } }
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 350, damping: 25 } },
  exit: { opacity: 0, y: 20, transition: { duration: 0.2 } }
};

const ProductDetailModal: React.FC<ProductDetailModalProps> = ({ product, thumbnail, assetType, onClassify, onClose }) => {
  const [timeRange, setTimeRange] = useState<number>(30);
  
  // Track when the image has fully loaded
  const [imgLoaded, setImgLoaded] = useState(false);

  // Allow closing with Escape for keyboard-friendly UX
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const filteredGraphData = useMemo(() => {
    if (!product || !product.history) return [];
    if (timeRange === 0) return product.history;

    const cutoffTimestamp = Date.now() - (timeRange * 24 * 60 * 60 * 1000);
    return product.history.filter(h => h.timestamp >= cutoffTimestamp);
  }, [product, timeRange]);

  if (!product) return null;

  return (
    <motion.div
      // Smooth backdrop blur transition
      initial={{ opacity: 0, backdropFilter: 'blur(0px)' }}
      animate={{ opacity: 1, backdropFilter: 'blur(12px)' }}
      exit={{ opacity: 0, backdropFilter: 'blur(0px)' }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)',
        zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px',
        willChange: 'opacity, backdrop-filter',
        transform: 'translateZ(0)'
      }}
    >
      <motion.div
        // Variant-driven cascade animation
        variants={modalVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
        onClick={(e) => e.stopPropagation()}
        className="glass"
        style={{
          width: '100%', maxWidth: '850px', background: 'linear-gradient(180deg, #131320 0%, #0f0f1a 100%)', borderRadius: '36px',
          padding: '48px', border: '1px solid rgba(255,255,255,0.08)', position: 'relative',
          // Subtle inset glow for the glass effect
          boxShadow: '0 40px 80px rgba(0,0,0,0.8), inset 0 1px 0 rgba(255,255,255,0.1)', 
          fontFamily: "'Inter', -apple-system, sans-serif",
          willChange: 'transform, opacity',
          transform: 'translateZ(0)'
        }}
      >
        <motion.button 
          onClick={onClose}
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1, type: "spring", stiffness: 300, damping: 20 }}
          whileHover={{ scale: 1.1, rotate: 90, backgroundColor: 'rgba(255,255,255,0.12)' }}
          whileTap={{ scale: 0.9 }}
          style={{ 
            position: 'absolute', top: '24px', right: '24px', background: 'rgba(255,255,255,0.06)', 
            border: 'none', borderRadius: '50%', padding: '12px', color: 'rgba(255,255,255,0.8)', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            willChange: 'transform, background-color, box-shadow',
            outline: 'none'
          }}
          // Focus ring for keyboard users
          onFocus={(e) => e.currentTarget.style.boxShadow = '0 0 0 2px #6366f1'}
          onBlur={(e) => e.currentTarget.style.boxShadow = 'none'}
        >
          <X size={20} />
        </motion.button>

        {/* Section 1: Header */}
        <motion.div variants={itemVariants} style={{ display: 'flex', gap: '32px', marginBottom: '48px' }}>
          <motion.div 
            // Pulse skeleton until the image has loaded
            animate={!imgLoaded ? { backgroundColor: ['rgba(0,0,0,0.4)', 'rgba(255,255,255,0.05)', 'rgba(0,0,0,0.4)'] } : { backgroundColor: 'transparent' }}
            transition={{ repeat: !imgLoaded ? Infinity : 0, duration: 1.5, ease: "easeInOut" }}
            style={{ 
              width: '130px', height: '130px', borderRadius: '24px', 
              overflow: 'hidden', boxShadow: '0 8px 24px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1)', 
              border: '1px solid rgba(255,255,255,0.05)', position: 'relative', transform: 'translateZ(0)' 
            }}
          >
            <motion.img 
              initial={{ opacity: 0, filter: 'blur(15px)', scale: 1.2 }}
              animate={{ 
                opacity: imgLoaded ? 1 : 0, 
                filter: imgLoaded ? 'blur(0px)' : 'blur(15px)', 
                scale: imgLoaded ? 1 : 1.2 
              }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              onLoad={() => setImgLoaded(true)}
              src={thumbnail} style={{ width: '100%', height: '100%', objectFit: 'cover', willChange: 'opacity, filter, transform' }} alt={product.name} 
            />
          </motion.div>
          <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: '32px', fontWeight: '800', margin: '0 0 12px 0', letterSpacing: '-0.5px' }}>{product.name}</h2>
            
            <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' }}>
              <div style={{ background: 'rgba(99, 102, 241, 0.15)', color: '#a5b4fc', padding: '6px 14px', borderRadius: '12px', fontSize: '13px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ opacity: 0.6 }}>ID:</span> <span style={{ fontVariantNumeric: 'tabular-nums' }}>{product.id}</span>
              </div>
              <div style={{ background: 'rgba(255, 255, 255, 0.08)', color: 'rgba(255,255,255,0.7)', padding: '6px 14px', borderRadius: '12px', fontSize: '13px', fontWeight: '600' }}>
                {product.type}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', marginBottom: '24px' }}>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                transition={{ type: "spring", stiffness: 400, damping: 25 }}
                onClick={() => onClassify(product.id, 11)}
                style={{
                  padding: '8px 16px', borderRadius: '12px', border: 'none', cursor: 'pointer', fontSize: '13px', fontWeight: '700',
                  background: assetType === 11 ? '#a855f7' : 'rgba(255,255,255,0.08)',
                  color: '#fff', display: 'flex', alignItems: 'center', gap: '6px',
                  boxShadow: assetType === 11 ? '0 4px 12px rgba(168, 85, 247, 0.4)' : 'none',
                  willChange: 'transform, box-shadow',
                  outline: 'none'
                }}
                onFocus={(e) => e.currentTarget.style.boxShadow = assetType === 11 ? '0 4px 12px rgba(168, 85, 247, 0.4), 0 0 0 2px #fff' : '0 0 0 2px rgba(255,255,255,0.4)'}
                onBlur={(e) => e.currentTarget.style.boxShadow = assetType === 11 ? '0 4px 12px rgba(168, 85, 247, 0.4)' : 'none'}
              >
                <Shirt size={14} /> Mark as Top
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                transition={{ type: "spring", stiffness: 400, damping: 25 }}
                onClick={() => onClassify(product.id, 12)}
                style={{
                  padding: '8px 16px', borderRadius: '12px', border: 'none', cursor: 'pointer', fontSize: '13px', fontWeight: '700',
                  background: assetType === 12 ? '#6366f1' : 'rgba(255,255,255,0.08)',
                  color: '#fff',
                  boxShadow: assetType === 12 ? '0 4px 12px rgba(99, 102, 241, 0.4)' : 'none',
                  willChange: 'transform, box-shadow',
                  outline: 'none'
                }}
                onFocus={(e) => e.currentTarget.style.boxShadow = assetType === 12 ? '0 4px 12px rgba(99, 102, 241, 0.4), 0 0 0 2px #fff' : '0 0 0 2px rgba(255,255,255,0.4)'}
                onBlur={(e) => e.currentTarget.style.boxShadow = assetType === 12 ? '0 4px 12px rgba(99, 102, 241, 0.4)' : 'none'}
              >
                Mark as Bottom
              </motion.button>
            </div>
          </div>
        </motion.div>

        {/* Section 2: Stats */}
        <motion.div variants={itemVariants} style={{ display: 'flex', gap: '20px', marginBottom: '48px' }}>
          {/* Hover interaction for stat cards */}
          <motion.div 
            whileHover={{ y: -4, boxShadow: '0 12px 24px rgba(0,0,0,0.3)' }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            tabIndex={0}
            style={{ flex: 1, background: 'linear-gradient(135deg, rgba(16,185,129,0.08) 0%, transparent 100%)', padding: '16px 20px', borderRadius: '20px', border: '1px solid rgba(16, 185, 129, 0.15)', willChange: 'transform, box-shadow', outline: 'none' }}
            onFocus={(e) => e.currentTarget.style.boxShadow = '0 0 0 2px #10b981'}
            onBlur={(e) => e.currentTarget.style.boxShadow = 'none'}
          >
            <span style={{ fontSize: '13px', color: '#10b981', display: 'block', fontWeight: '600', marginBottom: '4px' }}>Total Sales</span>
            {/* Tabular numbers keep values aligned */}
            <span style={{ fontSize: '26px', fontWeight: '800', letterSpacing: '-1px', fontVariantNumeric: 'tabular-nums' }}>{product.salesCount}</span>
          </motion.div>
          <motion.div 
            whileHover={{ y: -4, boxShadow: '0 12px 24px rgba(0,0,0,0.3)' }}
            transition={{ type: "spring", stiffness: 400, damping: 30 }}
            tabIndex={0}
            style={{ flex: 1, background: 'linear-gradient(135deg, rgba(251,191,36,0.08) 0%, transparent 100%)', padding: '16px 20px', borderRadius: '20px', border: '1px solid rgba(251, 191, 36, 0.15)', willChange: 'transform, box-shadow', outline: 'none' }}
            onFocus={(e) => e.currentTarget.style.boxShadow = '0 0 0 2px #fbbf24'}
            onBlur={(e) => e.currentTarget.style.boxShadow = 'none'}
          >
            <span style={{ fontSize: '13px', color: '#fbbf24', display: 'block', fontWeight: '600', marginBottom: '4px' }}>Total Revenue</span>
            {/* Tabular numbers keep values aligned */}
            <span style={{ fontSize: '26px', fontWeight: '800', letterSpacing: '-1px', fontVariantNumeric: 'tabular-nums' }}>{product.totalRevenue} <span style={{ fontSize: '18px', opacity: 0.7 }}>R$</span></span>
          </motion.div>
        </motion.div>

        {/* Section 3: Chart */}
        <motion.div variants={itemVariants} style={{ height: '340px', width: '100%', background: 'rgba(0,0,0,0.3)', padding: '28px', borderRadius: '28px', border: '1px solid rgba(255,255,255,0.04)', boxShadow: 'inset 0 4px 20px rgba(0,0,0,0.2)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
            <h4 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '10px', color: 'rgba(255,255,255,0.8)', fontSize: '16px', fontWeight: '700' }}>
              <BarChart3 size={20} color="#6366f1" /> Daily Sales Trend
            </h4>
            <div style={{ display: 'flex', background: 'rgba(255,255,255,0.06)', padding: '6px', borderRadius: '16px', gap: '6px' }}>
              {[7, 30, 0].map((range) => (
                <motion.button
                  key={range}
                  onClick={() => setTimeRange(range)}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  transition={{ type: "spring", stiffness: 400, damping: 25 }}
                  style={{
                    padding: '8px 16px', 
                    borderRadius: '12px', 
                    border: 'none', 
                    cursor: 'pointer', 
                    fontSize: '13px', 
                    fontWeight: '700',
                    background: 'transparent',
                    color: timeRange === range ? '#fff' : 'rgba(255,255,255,0.5)',
                    position: 'relative',
                    zIndex: 1,
                    willChange: 'transform, box-shadow',
                    outline: 'none'
                  }}
                  // Focus ring for the time-range button
                  onFocus={(e) => e.currentTarget.style.boxShadow = timeRange === range ? '0 0 0 2px #fff' : '0 0 0 2px rgba(255,255,255,0.4)'}
                  onBlur={(e) => e.currentTarget.style.boxShadow = 'none'}
                >
                  {/* Sliding active-tab bubble */}
                  {timeRange === range && (
                    <motion.div
                      layoutId="activeTimeRange"
                      transition={{ type: "spring", stiffness: 500, damping: 30 }}
                      style={{ position: 'absolute', inset: 0, background: '#6366f1', borderRadius: '12px', zIndex: -1, boxShadow: '0 4px 12px rgba(99, 102, 241, 0.4)' }}
                    />
                  )}
                  <span style={{ position: 'relative', zIndex: 2 }}>{range === 0 ? 'All' : `${range} Days`}</span>
                </motion.button>
              ))}
            </div>
          </div>

          <ResponsiveContainer width="100%" height="80%">
            <AreaChart data={filteredGraphData}>
              <defs>
                <linearGradient id="colorArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4}/>
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
              <XAxis 
                dataKey="date" 
                stroke="rgba(255,255,255,0.4)" 
                fontSize={11} 
                fontWeight={500}
                tickLine={false} 
                axisLine={false} 
                minTickGap={30}
              />
              <YAxis 
                stroke="rgba(255,255,255,0.4)" 
                fontSize={11}
                fontWeight={500} 
                tickLine={false} 
                axisLine={false} 
                tickFormatter={(val) => `${val} R$`}
                width={45}
              />
              {/* Optimized tooltip */}
              <RechartsTooltip content={<CustomTooltip />} cursor={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 1, strokeDasharray: '4 4' }} isAnimationActive={false} />
              <Area 
                type="monotone" 
                dataKey="amount" 
                stroke="#818cf8" 
                strokeWidth={4} 
                fillOpacity={1} 
                fill="url(#colorArea)" 
                animationDuration={1200}
                animationEasing="ease-out"
                activeDot={{ r: 6, fill: '#818cf8', stroke: '#1a1a2e', strokeWidth: 3 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </motion.div>
        
      </motion.div>
    </motion.div>
  );
};

export default React.memo(ProductDetailModal);
