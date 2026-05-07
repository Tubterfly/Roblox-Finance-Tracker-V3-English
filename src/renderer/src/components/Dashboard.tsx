import { useState, useMemo, useTransition, memo, useCallback, useEffect } from 'react'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { motion, AnimatePresence, useSpring, useTransform } from 'framer-motion'
import { Wallet, TrendingUp, ArrowUpRight, Calendar, PiggyBank, Hourglass, Activity } from 'lucide-react'

// --- TYPES ---
interface DashboardProps {
  transactions: any[]; 
  stats: { robux: number, pendingRobux: number } | null 
}

type FilterType = 'today' | 'yesterday' | 'this_month' | '7' | '30' | 'all';

// --- FORMATLAYICILAR ---
const EN_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Istanbul', year: 'numeric', month: 'short', day: 'numeric' });
const EN_TIME_FORMATTER = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', hour12: false });

// =================================================================================================
// --- SUBCOMPONENTS ---
// =================================================================================================

// --- COUNT-UP DISPLAY ---
const CountUp = ({ value, prefix = "", suffix = "" }: { value: number, prefix?: string, suffix?: string }) => {
    const spring = useSpring(value, { mass: 0.8, stiffness: 75, damping: 15 });
    const display = useTransform(spring, (current) => 
        `${prefix}${Math.round(current).toLocaleString('en-US')}${suffix}`
    );

    useEffect(() => {
        spring.set(value);
    }, [value, spring]);

    return <motion.span style={{ fontVariantNumeric: 'tabular-nums' }}>{display}</motion.span>;
};

// Empty state component
const EmptyState = memo(({ message }: { message: string }) => (
    <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.7 }}
        transition={{ duration: 1, repeat: Infinity, repeatType: "reverse", ease: "easeInOut" }}
        style={{ 
            flex: 1, 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            justifyContent: 'center', 
            color: 'var(--text-muted)',
            padding: '40px',
            minHeight: '200px',
            willChange: 'opacity'
        }}
    >
        <div style={{ 
            width: '60px', height: '60px', borderRadius: '50%', 
            background: 'rgba(255,255,255,0.03)', 
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            marginBottom: '15px'
        }}>
            <Calendar size={24} color="#71717a" />
        </div>
        <p style={{ margin: 0, fontSize: '14px', fontWeight: 500 }}>{message}</p>
        <p style={{ margin: '5px 0 0 0', fontSize: '12px', opacity: 0.5 }}>No transaction history found.</p>
    </motion.div>
));

// 1. Stats card
const StatCard = memo(({ title, value, sub, icon, color, delay, isCurrency = false }: any) => (
    <motion.div 
        initial={{ opacity: 0, y: 20 }} 
        animate={{ opacity: 1, y: 0 }} 
        whileHover={{ y: -6, boxShadow: `0 20px 40px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1)` }} 
        transition={{ type: "spring", stiffness: 400, damping: 30, delay: delay }}
        className="glass" 
        style={{ padding: '24px', borderRadius: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', position: 'relative', overflow: 'hidden', cursor: 'default', willChange: 'transform, opacity, box-shadow', transform: 'translateZ(0)' }}
    >
        <div style={{ position: 'absolute', top: '-10%', right: '-10%', width: '100px', height: '100px', background: color, filter: 'blur(60px)', opacity: 0.15, transform: 'translateZ(0)' }}></div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: '15px', position: 'relative', zIndex: 2 }}>
            <div style={{ background: 'rgba(255,255,255,0.05)', padding: '10px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.05)' }}>{icon}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#10b981', background: 'rgba(16, 185, 129, 0.1)', padding: '4px 8px', borderRadius: '20px', border: '1px solid rgba(16, 185, 129, 0.2)' }}>
                <ArrowUpRight size={12} /> <span style={{fontWeight: 600}}>Live</span>
            </div>
        </div>
        <div style={{ position: 'relative', zIndex: 2 }}>
            <h3 style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)', fontWeight: 500, letterSpacing: '0.5px' }}>{title}</h3>
            <div style={{ fontSize: '28px', fontWeight: '700', margin: '6px 0', letterSpacing: '-0.5px', color: '#fff', fontVariantNumeric: 'tabular-nums' }}>
                {typeof value === 'number' ? <CountUp value={value} prefix={isCurrency ? "R$ " : ""} /> : value}
            </div>
            <div style={{ fontSize: '13px', color: 'var(--text-muted)', fontWeight: 500 }}>{sub}</div>
        </div>
    </motion.div>
));

// 2. Chart tooltip
const CustomTooltip = memo(({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="glass" style={{ padding: '12px 16px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)', boxShadow: '0 10px 30px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.1)', minWidth: '120px', willChange: 'transform', transform: 'translateZ(0)' }}>
          <p style={{ margin: 0, fontSize: '12px', color: '#9ca3af', marginBottom: '6px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '4px' }}>{label}</p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
             <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Revenue:</span>
             <p style={{ margin: 0, fontSize: '16px', fontWeight: 'bold', color: '#fff' }}>
                {payload[0]?.value || 0} <span style={{color: '#6366f1', fontSize: '12px'}}>R$</span>
             </p>
          </div>
        </div>
      );
    }
    return null;
});

// 3. Filter button
const FilterButton = memo(({ label, value, isActive, onClick }: { label: string, value: FilterType, isActive: boolean, onClick: (val: FilterType) => void }) => (
    <motion.button 
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        transition={{ type: "spring", stiffness: 400, damping: 25 }}
        onClick={() => onClick(value)} 
        className="no-drag"
        style={{ 
            padding: '6px 16px', borderRadius: '8px', border: 'none', fontSize: '12px', fontWeight: 600, cursor: 'pointer',
            background: isActive ? '#27272a' : 'transparent', 
            color: isActive ? '#fff' : '#71717a', 
            boxShadow: isActive ? '0 4px 12px rgba(0,0,0,0.3)' : 'none',
            outline: 'none',
            willChange: 'transform, background-color, box-shadow'
        }}
        onFocus={(e) => {
            e.currentTarget.style.boxShadow = isActive ? '0 4px 12px rgba(0,0,0,0.3), 0 0 0 2px #6366f1' : '0 0 0 2px rgba(255,255,255,0.2)';
        }}
        onBlur={(e) => {
            e.currentTarget.style.boxShadow = isActive ? '0 4px 12px rgba(0,0,0,0.3)' : 'none';
        }}
    >
        {label}
    </motion.button>
));

// =================================================================================================
// Main dashboard component
// =================================================================================================

const Dashboard = ({ transactions, stats }: DashboardProps) => {
  const [usdRate, setUsdRate] = useState(0.01)
  const [filter, setFilter] = useState<FilterType>('today')
  const [, startTransition] = useTransition()

  useEffect(() => {
    const loadUsdRate = async () => {
      if (!window.robloxAPI) return

      try {
        const storedRate = await window.robloxAPI.getStore('usdRate')
        const parsedRate = Number(storedRate)

        if (Number.isFinite(parsedRate) && parsedRate > 0) {
          setUsdRate(parsedRate)
        }
      } catch (error) {
        console.error('Failed to load USD rate:', error)
      }
    }

    loadUsdRate()
  }, [])

  useEffect(() => {
    const persistUsdRate = async () => {
      if (!window.robloxAPI || !Number.isFinite(usdRate) || usdRate <= 0) return

      try {
        await window.robloxAPI.setStore('usdRate', usdRate)
      } catch (error) {
        console.error('Failed to persist USD rate:', error)
      }
    }

    persistUsdRate()
  }, [usdRate])

  // --- 1. DATA PROCESSING ---
  const processedTransactions = useMemo(() => {
    if (!transactions || !Array.isArray(transactions)) return [];

    return transactions.map((t) => {
        let dateObj = new Date(); // Fallback date
        
        // Guard against malformed date values
        try {
            const rawDate = t?.created ? (t.created.endsWith('Z') ? t.created : t.created + 'Z') : new Date().toISOString();
            dateObj = new Date(rawDate);
            if (isNaN(dateObj.getTime())) dateObj = new Date();
        } catch (error) {
            console.warn("Date parsing error:", error);
        }

        return {
            ...t, 
            timestamp: dateObj.getTime(), 
            dateStr: EN_DATE_FORMATTER.format(dateObj), 
            timeStr: EN_TIME_FORMATTER.format(dateObj)
        };
    }).sort((a, b) => b.timestamp - a.timestamp);
  }, [transactions]);

  // --- 2. FILTERING ---
  const filteredData = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.toLocaleDateString('en-US', { timeZone: 'Europe/Istanbul' })).getTime();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

    return processedTransactions.filter(item => {
        const ts = item.timestamp;
        switch (filter) {
            case 'today': return ts >= startOfToday;
            case 'yesterday': return ts >= (startOfToday - 86400000) && ts < startOfToday;
            case 'this_month': return ts >= startOfMonth;
            case '7': return ts >= (startOfToday - 6 * 86400000);
            case '30': return ts >= (startOfToday - 29 * 86400000);
            default: return true;
        }
    });
  }, [processedTransactions, filter]);

  // --- 3. CHART DATA ---
  const chartData = useMemo(() => {
    const grouped: { [key: string]: any } = {}
    const dataForChart = [...filteredData].reverse(); 
    
    dataForChart.forEach((item) => {
      let key, sortTime;
      if (filter === 'today' || filter === 'yesterday') {
          key = item.timeStr.split(':')[0] + ":00"; 
          sortTime = parseInt(key.split(':')[0]);
      } else {
          key = item.dateStr; 
          sortTime = item.timestamp;
      }
      
      if (!grouped[key]) grouped[key] = { name: key, robux: 0, sortTime: sortTime };
      grouped[key].robux += (item.currency?.amount || 0); 
    })
    
    return Object.values(grouped).sort((a: any, b: any) => a.sortTime - b.sortTime);
  }, [filteredData, filter])

  // --- 4. TOTAL CALCULATION ---
  const totalFilteredRobux = useMemo(() => filteredData.reduce((acc, curr) => acc + (curr.currency?.amount || 0), 0), [filteredData])

  const handleFilterChange = useCallback((val: FilterType) => {
      startTransition(() => { setFilter(val); });
  }, []);

  const formatUSD = (amount: number) => {
      return `≈ $${(amount * usdRate).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  // --- RENDER ---
  return (
    <div style={{ padding: '30px', maxWidth: '1800px', margin: '0 auto', height: '100%', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* Top cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '24px', transform: 'translateZ(0)' }}>
         <StatCard 
            title="Available Balance" 
            value={stats ? stats.robux : 0} 
            isCurrency={true}
            sub={stats ? formatUSD(stats.robux) : '...'}
            icon={<PiggyBank size={24} color="#6366f1" />} color="#6366f1" delay={0.1}
         />
         <StatCard 
            title="Pending Balance" 
            value={stats ? stats.pendingRobux : 0} 
            isCurrency={true}
            sub={stats ? formatUSD(stats.pendingRobux) : '...'}
            icon={<Hourglass size={24} color="#f59e0b" />} color="#f59e0b" delay={0.2}
         />
         <StatCard 
             title="Selected Period Sales" 
             value={totalFilteredRobux}
             isCurrency={true}
             sub={formatUSD(totalFilteredRobux)}
             icon={<Wallet size={24} color="#10b981" />} color="#10b981" delay={0.3}
         />
         
         {/* Exchange rate */}
         <motion.div 
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} 
            whileHover={{ y: -6, boxShadow: `0 20px 40px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1)` }}
            transition={{ type: "spring", stiffness: 400, damping: 30, delay: 0.4 }} 
            className="glass" style={{ padding: '24px', borderRadius: '20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', willChange: 'transform, opacity, box-shadow', transform: 'translateZ(0)' }}>
             <div>
                <h3 style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>USD Rate (per R$)</h3>
                <div style={{ display: 'flex', alignItems: 'center', marginTop: '5px' }}>
                    <span style={{ fontSize: '20px', color: 'var(--text-muted)', marginRight: '5px' }}>$</span>
                    <input 
                      type="number" 
                      step="0.01" 
                      value={usdRate} 
                      onChange={(e) => {
                        const nextRate = parseFloat(e.target.value)
                        setUsdRate(Number.isFinite(nextRate) ? nextRate : 0)
                      }} 
                      className="no-drag" 
                      style={{ 
                        background: 'transparent', border: 'none', color: 'white', 
                        fontSize: '28px', fontWeight: 'bold', width: '100px', 
                        outline: 'none', transition: 'text-shadow 0.3s' 
                      }} 
                      onFocus={(e) => e.target.style.textShadow = '0 0 15px rgba(255,255,255,0.4)'}
                      onBlur={(e) => e.target.style.textShadow = 'none'}
                    />
                </div>
             </div>
             <div style={{ background: 'rgba(255,255,255,0.05)', padding: '12px', borderRadius: '50%' }}><TrendingUp size={24} color="#ec4899"/></div>
         </motion.div>
      </div>

      {/* Main content area */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '24px', flex: 1, minHeight: 0, transform: 'translateZ(0)' }}>
         
         {/* Chart */}
         <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5, type: 'spring', stiffness: 300, damping: 30 }} 
            className="glass" style={{ borderRadius: '24px', padding: '24px', display: 'flex', flexDirection: 'column', willChange: 'transform, opacity', transform: 'translateZ(0)' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px', flexWrap: 'wrap', gap: '15px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ padding: '8px', background: 'rgba(99, 102, 241, 0.2)', borderRadius: '8px' }}><Activity size={18} color="#6366f1"/></div>
                    <span style={{ fontWeight: '600', fontSize: '16px' }}>Sales Performance</span>
                </div>
                <div className="no-drag" style={{ background: '#18181b', padding: '4px', borderRadius: '12px', display: 'flex', gap: '4px' }}>
                    <FilterButton label="Today" value="today" isActive={filter === 'today'} onClick={handleFilterChange} />
                    <FilterButton label="Week" value="7" isActive={filter === '7'} onClick={handleFilterChange} />
                    <FilterButton label="Month" value="30" isActive={filter === '30'} onClick={handleFilterChange} />
                    <FilterButton label="All" value="all" isActive={filter === 'all'} onClick={handleFilterChange} />
                </div>
            </div>

            <div style={{ flex: 1, width: '100%', minHeight: 0 }}>
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                        <defs>
                            <linearGradient id="colorGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4}/>
                                <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                        <XAxis dataKey="name" stroke="#52525b" tickLine={false} axisLine={false} dy={10} fontSize={12} minTickGap={30} />
                        <YAxis stroke="#52525b" tickLine={false} axisLine={false} dx={-10} fontSize={12} />
                        <Tooltip content={<CustomTooltip />} cursor={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 1 }} />
                        <Area type="monotone" dataKey="robux" stroke="#6366f1" strokeWidth={3} fill="url(#colorGradient)" animationDuration={800} />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
         </motion.div>

         {/* Liste */}
         <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6, type: 'spring', stiffness: 300, damping: 30 }} 
            className="glass" style={{ borderRadius: '24px', padding: '24px', display: 'flex', flexDirection: 'column', overflow: 'hidden', willChange: 'transform, opacity', transform: 'translateZ(0)' }}>
            
            <h3 style={{ margin: '0 0 20px 0', fontSize: '16px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Calendar size={18} color="#a1a1aa"/> Transaction History
            </h3>

            {/* List container */}
            <div style={{ flex: 1, overflowY: 'auto', paddingRight: '5px', display: 'flex', flexDirection: 'column', transform: 'translateZ(0)' }}>
                <AnimatePresence mode='popLayout'>
                {filteredData.slice(0, 50).map((t, i) => (
                    <motion.div 
                        key={(t as any).idHash || i}
                        initial={{ opacity: 0, y: 10 }} 
                        animate={{ opacity: 1, y: 0 }} 
                        exit={{ opacity: 0, scale: 0.9 }}
                        whileHover={{ x: 6, backgroundColor: 'rgba(255,255,255,0.06)', boxShadow: '0 4px 12px rgba(0,0,0,0.2)' }} 
                        transition={{ type: "spring", stiffness: 400, damping: 30, delay: Math.min(i * 0.02, 0.2) }} 
                        style={{ padding: '16px 10px', borderRadius: '12px', borderBottom: '1px solid rgba(255,255,255,0.03)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0, cursor: 'default', willChange: 'transform, background-color, box-shadow' }}
                    >
                        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                            <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(255,255,255,0.03)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontFamily: 'JetBrains Mono', color: 'var(--text-muted)' }}>{i + 1}</div>
                            <div>
                                <div style={{ fontSize: '13px', fontWeight: 600, color: '#e4e4e7' }}>{t.dateStr}</div>
                                <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontFamily: 'JetBrains Mono' }}>{t.timeStr}</div>
                            </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                            <div style={{ color: '#10b981', fontWeight: '700', fontSize: '14px' }}>+{((t as any).currency?.amount || 0).toLocaleString()} R$</div>
                            <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>Sale</div>
                        </div>
                    </motion.div>
                ))}
                </AnimatePresence>
                
                {/* Empty state */}
                {filteredData.length === 0 && <EmptyState message="No transactions found for this period." />}
            </div>
         </motion.div>
      </div>
    </div>
  )
}

export default memo(Dashboard)
