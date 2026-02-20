import { ElectronAPI } from '@electron-toolkit/preload'

declare global {
  interface Window {
    electron: ElectronAPI
    api: unknown
    robloxAPI: {
      getSales: (groupId: string, cookie: string) => Promise<any>
      getTransactions: (groupId: string, cookie: string, cursor?: string) => Promise<any>
      getStats: (groupId: string, cookie: string) => Promise<any>
      setStore: (key: string, value: any) => Promise<boolean>
      getStore: (key: string) => Promise<any>
      deleteStore: (key: string) => Promise<boolean>
    }
  }
}