// src/renderer/src/types.ts

// ==========================================
// 1. ROBLOX API DATA MODELS
// ==========================================

// A single transaction record returned by the API
export interface Transaction {
  id: number;
  idHash: string; // Stable fallback identity when Roblox resets transaction IDs
  created: string; // ISO date format, for example: 2024-02-14T15:30:00Z
  isPending: boolean;
  agent: {
    id: number;
    type: 'User' | 'Group' | string; // Buyer entity type
    name: string; // Buyer name
  };
  details: {
    id: number;
    name: string; // Product name
    type: 'Asset' | 'GamePass' | 'DeveloperProduct' | string; // Product type
  };
  currency?: { // Optional to guard against incomplete API responses
    amount?: number; // Sale amount
    type?: 'Robux' | string;
  };
}

// Group-level balance statistics from the API
export interface Stats {
  robux: number; // Current balance
  pendingRobux: number; // Pending balance
}

// ==========================================
// 2. FRONTEND APP MODELS
// ==========================================

// Processed transaction shape used by the dashboard UI
export interface ProcessedTransaction extends Transaction {
  timestamp: number; // Millisecond timestamp used for sorting
  dateStr: string; // Formatted date label shown in the UI
  timeStr: string; // Formatted time label shown in the UI
}

// Chart data point structure
export interface ChartDataPoint {
  name: string; // X-axis label (hour or day)
  robux: number; // Y-axis value (total sales)
  sortTime: number; // Timestamp used to keep chart ordering stable
}

// Supported filter options
export type FilterType = 'today' | 'yesterday' | 'this_month' | '7' | '30' | 'all';

// ==========================================
// 3. ELECTRON BRIDGE TYPES
// ==========================================

// Shape of window.robloxAPI exposed by preload
export interface IElectronAPI {
  // Native Windows notification bridge
  sendNativeNotification: (params: { title: string; body: string }) => Promise<boolean>;

  // Fetch transaction history
  getTransactions: (
    groupId: string, 
    cookie: string, 
    cursor?: string
  ) => Promise<{ 
    success: boolean; 
    data?: {
      data: Transaction[]; // Transaction list
      nextPageCursor: string | null; // Cursor for the next page
    }; 
    error?: string; 
    status?: number; 
  }>;

  // Fetch group balance statistics
  getStats: (
    groupId: string, 
    cookie: string
  ) => Promise<{ 
    success: boolean; 
    data?: Stats; 
    error?: string 
  }>;

  getThumbnails: (
    endpoint: 'assets' | 'game-passes' | 'developer-products',
    ids: number[]
  ) => Promise<{
    success: boolean;
    data?: Array<{ targetId: number; imageUrl?: string | null }>;
    error?: string;
  }>;

  // Persist data to Electron Store
  setStore: (key: string, value: any) => Promise<boolean>;
  
  // Read data from Electron Store
  getStore: (key: string) => Promise<any>;
  
  // Delete data from Electron Store
  deleteStore: (key: string) => Promise<boolean>;
}
