// src/hooks/useAgentData.ts
import { useState, useEffect } from 'react';

export interface AgentPayload {
  machine_name: string;
  pc_name: string;
  status: string;
  uptime: string;
  cpu_temp: number;
  gpu_temp: number;
  cpu_usage: number;
  ram_usage: string;
  other_temps: Record<string, number>;
  fans: Record<string, number>;
  macro_status: string;
  current_game: string;
}

export interface AgentState extends AgentPayload {
  lastSeen: number;
  isOffline: boolean;
}

export const useAgentData = () => {
  const [agentsMap, setAgentsMap] = useState<Record<string, AgentState>>({});

  // 1. Live data listener (IPC bridge)
  useEffect(() => {
    // Abort if preload is unavailable or the bridge is not exposed
    if (!window.agentAPI) return;

    const unsubscribe = window.agentAPI.onAgentUpdate((data: AgentPayload) => {
      setAgentsMap((prev) => ({
        ...prev,
        [data.machine_name]: {
          ...data,
          lastSeen: Date.now(),
          isOffline: false,
        },
      }));
    });

    // Cleanup to prevent memory leaks
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  // 2. Watchdog timer that marks silent agents as offline
  useEffect(() => {
    const watchdogInterval = setInterval(() => {
      const now = Date.now();
      
      setAgentsMap((prev) => {
        let hasChanges = false;
        const nextMap = { ...prev };

        for (const [key, agent] of Object.entries(nextMap)) {
          // Mark the agent offline if nothing has been received for 15+ seconds
          if (!agent.isOffline && now - agent.lastSeen > 15000) {
            nextMap[key] = { ...agent, isOffline: true, status: 'Offline' };
            hasChanges = true;
          }
        }

        return hasChanges ? nextMap : prev;
      });
    }, 5000); // Check every 5 seconds

    return () => clearInterval(watchdogInterval);
  }, []);

  // Return an array to make UI mapping easier, sorted alphabetically by machine name
  const agentsArray = Object.values(agentsMap).sort((a, b) => 
    a.machine_name.localeCompare(b.machine_name)
  );

  return {
    agents: agentsArray,
    activeCount: agentsArray.filter(a => !a.isOffline).length,
    totalCount: agentsArray.length
  };
};
