// src/components/ProductCard.tsx
import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Shirt, Image as ImageIcon, DollarSign, TrendingUp, Clock } from 'lucide-react';
import { ProductStat } from '../hooks/useProductStats'; 

interface ProductCardProps {
  product: ProductStat;
  thumbnail?: string;
  assetType?: number;
  viewMode: 'grid' | 'list';
  onClick: () => void;
}

const ProductCard: React.FC<ProductCardProps> = ({ product, thumbnail, assetType, viewMode, onClick }) => {
  const isList = viewMode === 'list';
  
  // Track when the image has fully loaded in the browser
  const [imgLoaded, setImgLoaded] = useState(false);

  // Keyboard accessibility
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <motion.div
      layout
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      // Entrance and exit animations
      initial={{ opacity: 0, scale: 0.9, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9, y: -20 }}
      // Interaction animations
      whileHover={{ 
        y: -8, 
        scale: 1.02,
        backgroundColor: 'rgba(255,255,255,0.06)', 
        boxShadow: '0 30px 60px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.1)',
        zIndex: 1
      }}
      whileTap={{ scale: 0.95 }}
      // Spring-based animation tuning
      transition={{ 
        type: "spring", 
        stiffness: 400, 
        damping: 30, 
        mass: 0.8 
      }}
      className="glass"
      style={{
        padding: isList ? '16px' : '20px', 
        borderRadius: '24px', 
        display: 'flex', 
        flexDirection: isList ? 'row' : 'column', 
        alignItems: isList ? 'center' : 'stretch',
        gap: '16px',
        border: '1px solid rgba(255,255,255,0.06)', 
        background: 'rgba(255,255,255,0.02)',
        cursor: 'pointer', 
        overflow: 'hidden',
        // GPU acceleration
        willChange: 'transform, opacity, box-shadow, background-color',
        transform: 'translateZ(0)',
        position: 'relative',
        outline: 'none'
      }}
      // Mirror hover styling on keyboard focus
      onFocus={(e) => {
        e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.06)';
        e.currentTarget.style.boxShadow = '0 0 0 2px #6366f1, 0 30px 60px rgba(0,0,0,0.5)';
      }}
      onBlur={(e) => {
        e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.02)';
        e.currentTarget.style.boxShadow = 'none';
      }}
    >
      {/* Keep the image stable during grid/list transitions */}
      <motion.div 
        layout="position"
        style={{ 
          width: isList ? '90px' : '100%', 
          minWidth: isList ? '90px' : 'auto',
          aspectRatio: '1/1', 
          borderRadius: '16px', 
          background: imgLoaded ? 'transparent' : 'rgba(0,0,0,0.4)',
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center', 
          overflow: 'hidden',
          boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.2)', 
          position: 'relative',
          transform: 'translateZ(0)',
          flexShrink: 0
        }}
      >
        {thumbnail ? (
          <motion.img 
            initial={{ opacity: 0, filter: 'blur(15px)', scale: 1.2 }} 
            // Remove blur only after the image has fully loaded
            animate={{ 
              opacity: imgLoaded ? 1 : 0, 
              filter: imgLoaded ? 'blur(0px)' : 'blur(15px)', 
              scale: imgLoaded ? 1 : 1.2 
            }} 
            transition={{ duration: 0.5, ease: "easeOut" }}
            onLoad={() => setImgLoaded(true)}
            src={thumbnail} 
            alt={product.name} 
            loading="lazy" 
            style={{ width: '100%', height: '100%', objectFit: 'cover', willChange: 'opacity, filter, transform' }} 
          />
        ) : (
          <ImageIcon size={isList ? 32 : 48} style={{ opacity: 0.15 }} />
        )}
        
        {assetType !== undefined && [2, 11, 64, 65, 67, 68].includes(assetType) && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 500, damping: 25, delay: 0.1 }}
            style={{ position: 'absolute', top: 6, right: 6, background: '#a855f7', color: 'white', padding: '2px 6px', borderRadius: '6px', fontSize: '10px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '2px', boxShadow: '0 4px 12px rgba(168, 85, 247, 0.4)' }}
          >
            {!isList && <Shirt size={10} />} Top
          </motion.div>
        )}
        {assetType !== undefined && [12, 66, 69].includes(assetType) && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: "spring", stiffness: 500, damping: 25, delay: 0.1 }}
            style={{ position: 'absolute', top: 6, right: 6, background: '#6366f1', color: 'white', padding: '2px 6px', borderRadius: '6px', fontSize: '10px', fontWeight: 'bold', boxShadow: '0 4px 12px rgba(99, 102, 241, 0.4)' }}
          >
            Bottom
          </motion.div>
        )}
      </motion.div>

      {/* Keep text stable during grid/list transitions */}
      <motion.div layout="position" style={{ flex: 1, display: 'flex', flexDirection: isList ? 'row' : 'column', justifyContent: 'space-between', alignItems: isList ? 'center' : 'stretch', gap: '16px', overflow: 'hidden' }}>
        <div style={{ flex: isList ? 1 : 'none', minWidth: 0, overflow: 'hidden' }}>
          <h3 style={{ margin: isList ? '0 0 8px 0' : '0 0 14px 0', fontSize: '16px', fontWeight: '700', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', letterSpacing: '-0.3px', color: '#fff' }}>
            {product.name}
          </h3>
          
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'rgba(255,255,255,0.5)', fontSize: '13px', fontWeight: '600' }}>
              <Clock size={14} color="#818cf8" />
              Today: <span style={{ color: '#fff' }}>{product.todaySales} sales</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'rgba(255,255,255,0.5)', fontSize: '13px', fontWeight: '600' }}>
              <span style={{ color: '#fff' }}>+{product.todayRevenue} R$</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', background: 'rgba(0,0,0,0.2)', padding: '10px 14px', borderRadius: '14px', minWidth: isList ? '180px' : 'auto', justifyContent: 'space-between', border: '1px solid rgba(255,255,255,0.03)', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#10b981' }}>
            <TrendingUp size={16} />
            <span style={{ fontSize: '15px', fontWeight: '800' }}>{product.salesCount}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#fbbf24' }}>
            <DollarSign size={16} />
            <span style={{ fontSize: '15px', fontWeight: '800' }}>{product.totalRevenue}</span>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

// Wrapped with React.memo to reduce unnecessary re-renders.
export default React.memo(ProductCard);
