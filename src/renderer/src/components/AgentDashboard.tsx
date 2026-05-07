// src/components/AgentDashboard.tsx
import React, { memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Server, Activity, Gamepad2, AlertTriangle, MonitorPlay, WifiOff, Clock, Flame } from 'lucide-react';
import { useAgentData, AgentState } from '../hooks/useAgentData';

// ==========================================
// HELPER COMPONENTS AND FUNCTIONS
// ==========================================

const getTempColor = (temp: number) => {
  if (temp < 65) return '#10b981';
  if (temp < 80) return '#f59e0b';
  return '#ef4444';
};

const translateMacroStatus = (status: string) => {
  if (!status) return 'Unknown';
  if (status === 'Aktif Calisiyor') return 'Active';
  if (status === 'Pasif') return 'Inactive';
  return status;
};

const ProgressBar = memo(({ label, value, max = 100, unit = '%', isTemp = false }: { label: string, value: number, max?: number, unit?: string, isTemp?: boolean }) => {
  const color = isTemp ? getTempColor(value) : '#6366f1';
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));
  const isCritical = isTemp && value >= 80;

  return (
    <div style={{ marginBottom: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: '600', marginBottom: '6px', color: 'rgba(255,255,255,0.7)' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          {isCritical && <Flame size={12} color="#ef4444" />} {label}
        </span>
        <motion.span 
          animate={isCritical ? { scale: [1, 1.1, 1], color: ['#ef4444', '#f87171', '#ef4444'] } : {}}
          transition={{ repeat: isCritical ? Infinity : 0, duration: 1 }}
          style={{ color: isCritical ? '#ef4444' : '#fff', fontVariantNumeric: 'tabular-nums' }}
        >
          {value}{unit}
        </motion.span>
      </div>
      <div style={{ height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px', overflow: 'hidden', transform: 'translateZ(0)' }}>
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%`, backgroundColor: color }}
          transition={{ duration: 1, ease: 'easeOut' }}
          style={{ height: '100%', borderRadius: '4px', willChange: 'width, background-color' }}
        />
      </div>
    </div>
  );
});

// ==========================================
// INDIVIDUAL AGENT CARD
// ==========================================
const AgentCard = memo(({ agent }: { agent: AgentState }) => {
  const { isOffline, machine_name, pc_name, uptime, cpu_temp, gpu_temp, cpu_usage, ram_usage, macro_status, current_game } = agent;
  
  const isOverheating = !isOffline && ((cpu_temp >= 80) || (gpu_temp >= 80));

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9, y: -20 }}
      whileHover={{ y: -6, boxShadow: '0 20px 40px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1)', borderColor: isOffline ? 'rgba(239, 68, 68, 0.3)' : 'rgba(99, 102, 241, 0.3)' }}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      className="glass"
      style={{
        padding: '24px',
        borderRadius: '24px',
        background: isOffline ? 'linear-gradient(145deg, rgba(239, 68, 68, 0.05) 0%, rgba(0,0,0,0.4) 100%)' : 'rgba(255,255,255,0.02)',
        border: `1px solid ${isOffline ? 'rgba(239, 68, 68, 0.1)' : 'rgba(255,255,255,0.06)'}`,
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        willChange: 'transform, box-shadow, border-color',
        transform: 'translateZ(0)',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      {/* Critical background alert pulse */}
      {isOverheating && (
        <motion.div 
          animate={{ opacity: [0, 0.1, 0] }}
          transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
          style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at top right, #ef4444, transparent 70%)', pointerEvents: 'none' }}
        />
      )}

      {/* Card header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ padding: '10px', borderRadius: '14px', background: isOffline ? 'rgba(239, 68, 68, 0.15)' : 'rgba(99, 102, 241, 0.15)', color: isOffline ? '#ef4444' : '#818cf8' }}>
            <Server size={24} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '800', color: '#fff', letterSpacing: '-0.5px' }}>{machine_name}</h3>
            <span style={{ fontSize: '12px', color: 'rgba(255,255,255,0.4)', fontWeight: '500', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <MonitorPlay size={10} /> {pc_name}
            </span>
          </div>
        </div>

        {/* Status badge */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: isOffline ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)', padding: '6px 12px', borderRadius: '20px', border: `1px solid ${isOffline ? 'rgba(239, 68, 68, 0.2)' : 'rgba(16, 185, 129, 0.2)'}` }}>
          <motion.div 
            animate={isOffline ? {} : { scale: [1, 1.5, 1], opacity: [1, 0.5, 1] }}
            transition={{ repeat: Infinity, duration: 2 }}
            style={{ width: '8px', height: '8px', borderRadius: '50%', background: isOffline ? '#ef4444' : '#10b981' }}
          />
          <span style={{ fontSize: '12px', fontWeight: '700', color: isOffline ? '#ef4444' : '#10b981' }}>
            {isOffline ? 'Disconnected' : 'Active'}
          </span>
        </div>
      </div>

      <div style={{ width: '100%', height: '1px', background: 'rgba(255,255,255,0.05)', margin: '4px 0' }} />

      {/* Sensors */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', opacity: isOffline ? 0.4 : 1, filter: isOffline ? 'grayscale(100%)' : 'none', transition: 'all 0.3s' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <div>
            <ProgressBar label="CPU Temperature" value={cpu_temp || 0} isTemp={true} unit="°C" />
            <ProgressBar label="CPU Usage" value={cpu_usage || 0} unit="%" />
          </div>
          <div>
            <ProgressBar label="GPU Temperature" value={gpu_temp || 0} isTemp={true} unit="°C" />
            <ProgressBar label="RAM Usage" value={parseFloat(ram_usage) || 0} unit=" GB" max={32} />
          </div>
        </div>
      </div>

      {/* Footer status details */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: 'auto', opacity: isOffline ? 0.4 : 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(0,0,0,0.2)', padding: '10px', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.03)' }}>
          <Gamepad2 size={16} color="#a855f7" />
          <span style={{ fontSize: '13px', fontWeight: '600', color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {current_game || "Unknown"}
          </span>
        </div>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '600', color: translateMacroStatus(macro_status) === 'Active' ? '#10b981' : '#f59e0b' }}>
            <Activity size={14} /> Macro: {translateMacroStatus(macro_status)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'rgba(255,255,255,0.5)', fontFamily: 'JetBrains Mono, monospace' }}>
            <Clock size={12} /> {uptime || "00:00:00"}
          </div>
        </div>
      </div>
    </motion.div>
  );
});

// ==========================================
// MAIN DASHBOARD COMPONENT
// ==========================================
const AgentDashboard: React.FC = () => {
  const { agents, activeCount, totalCount } = useAgentData();

  // Find problematic PCs (offline or overheating)
  const alertPCs = agents.filter(a => a.isOffline || a.cpu_temp >= 80 || a.gpu_temp >= 80);

  return (
    <motion.div 
      initial={{ opacity: 0 }} 
      animate={{ opacity: 1 }} 
      transition={{ duration: 0.4, ease: "easeOut" }}
      style={{ padding: '40px', maxWidth: '1600px', margin: '0 auto', fontFamily: "'Inter', -apple-system, sans-serif", height: '100%', display: 'flex', flexDirection: 'column' }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '30px', flexWrap: 'wrap', gap: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <motion.div 
            whileHover={{ scale: 1.05, rotate: 5 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
            style={{ width: '56px', height: '56px', borderRadius: '18px', background: 'linear-gradient(135deg, #3b82f6, #6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 10px 20px rgba(99, 102, 241, 0.3)', willChange: 'transform' }}
          >
            <Server size={28} color="white" />
          </motion.div>
          <div>
            <h1 style={{ fontSize: '32px', fontWeight: '800', margin: 0, letterSpacing: '-0.5px', color: '#fff' }}>Farm Status</h1>
            <p style={{ color: 'rgba(255,255,255,0.5)', margin: '4px 0 0 0', fontSize: '15px', fontWeight: '500' }}>
              Managing {totalCount} devices, with {activeCount} currently active.
            </p>
          </div>
        </div>

        {/* Live connection indicator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'rgba(255,255,255,0.05)', padding: '10px 20px', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.05)' }}>
          <motion.div animate={{ opacity: [1, 0.4, 1] }} transition={{ repeat: Infinity, duration: 1.5 }} style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#38bdf8', boxShadow: '0 0 10px #38bdf8' }} />
          <span style={{ fontSize: '14px', fontWeight: '600', color: '#38bdf8', letterSpacing: '0.5px' }}>LIVE NETWORK CONNECTION</span>
        </div>
      </div>

      {/* Alert banner when any device has an issue */}
      <AnimatePresence>
        {alertPCs.length > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0, scale: 0.95 }}
            animate={{ opacity: 1, height: 'auto', scale: 1 }}
            exit={{ opacity: 0, height: 0, scale: 0.95 }}
            style={{ marginBottom: '30px', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', padding: '16px 20px', borderRadius: '16px', display: 'flex', alignItems: 'center', gap: '15px', color: '#fca5a5' }}
          >
            <AlertTriangle size={24} color="#ef4444" />
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '15px', fontWeight: '700', color: '#ef4444' }}>Critical Alert Detected!</span>
              <span style={{ fontSize: '13px', fontWeight: '500' }}>
                {alertPCs.length} device(s) have a connection issue or critical overheating (80°C+).
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Grid content */}
      {agents.length === 0 ? (
        <motion.div 
          initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.4)' }}
        >
          <motion.div animate={{ rotate: [0, 10, -10, 0] }} transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}>
            <WifiOff size={64} style={{ marginBottom: '20px', opacity: 0.3 }} />
          </motion.div>
          <h2 style={{ fontSize: '24px', fontWeight: '700', marginBottom: '8px', color: 'rgba(255,255,255,0.6)' }}>No Data Yet</h2>
          <p style={{ fontSize: '15px' }}>Waiting for network data from agents (PCs)...</p>
        </motion.div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '24px', paddingBottom: '40px' }}>
          <AnimatePresence mode="popLayout">
            {agents.map((agent, index) => (
              <motion.div
                key={agent.machine_name}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ type: "spring", stiffness: 400, damping: 30, delay: Math.min(index * 0.05, 0.3) }}
                style={{ willChange: 'transform, opacity' }}
              >
                <AgentCard agent={agent} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
};

export default memo(AgentDashboard);
