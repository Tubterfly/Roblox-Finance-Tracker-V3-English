import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

const api = {}

const robloxAPI = {
  sendNativeNotification: async ({ title, body }: { title: string; body: string }) => {
    try {
      return await ipcRenderer.invoke('send-native-notification', { title, body })
    } catch (error) {
      console.error('sendNativeNotification IPC error:', error)
      return false
    }
  },

  getSales: async (groupId: string, cookie: string) => {
    try {
      return await ipcRenderer.invoke('get-roblox-sales', { groupId, cookie })
    } catch (error) {
      console.error('getSales IPC error:', error)
      return { success: false, error: 'IPC communication error', data: null }
    }
  },

  getTransactions: async (groupId: string, cookie: string, cursor?: string) => {
    try {
      return await ipcRenderer.invoke('get-roblox-transactions', { groupId, cookie, cursor })
    } catch (error) {
      console.error('getTransactions IPC error:', error)
      return { success: false, error: 'IPC communication error', data: null }
    }
  },

  getStats: async (groupId: string, cookie: string) => {
    try {
      return await ipcRenderer.invoke('get-roblox-stats', { groupId, cookie })
    } catch (error) {
      console.error('getStats IPC error:', error)
      return { success: false, error: 'IPC communication error', data: null }
    }
  },

  getThumbnails: async (
    endpoint: 'assets' | 'game-passes' | 'developer-products',
    ids: number[]
    ) => {
    try {
      return await ipcRenderer.invoke('get-roblox-thumbnails', { endpoint, ids })
    } catch (error) {
      console.error('getThumbnails IPC error:', error)
      return { success: false, error: 'IPC communication error', data: [] }
    }
  },

  setStore: async (key: string, value: any) => {
    try {
      return await ipcRenderer.invoke('set-store', { key, value })
    } catch (error) {
      console.error('setStore IPC error:', error)
      return false
    }
  },

  getStore: async (key: string) => {
    try {
      return await ipcRenderer.invoke('get-store', key)
    } catch (error) {
      console.error('getStore IPC error:', error)
      return null
    }
  },

  deleteStore: async (key: string) => {
    try {
      return await ipcRenderer.invoke('delete-store', key)
    } catch (error) {
      console.error('deleteStore IPC error:', error)
      return false
    }
  }
}

const agentAPI = {
  onAgentUpdate: (callback: (data: any) => void) => {
    const subscription = (_event: any, data: any) => callback(data)
    ipcRenderer.on('on-agent-update', subscription)

    return () => {
      ipcRenderer.removeListener('on-agent-update', subscription)
    }
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
    contextBridge.exposeInMainWorld('robloxAPI', robloxAPI)
    contextBridge.exposeInMainWorld('agentAPI', agentAPI)
  } catch (error) {
    console.error('ContextBridge error:', error)
  }
} else {
  // @ts-ignore
  window.electron = electronAPI
  // @ts-ignore
  window.api = api
  // @ts-ignore
  window.robloxAPI = robloxAPI
  // @ts-ignore
  window.agentAPI = agentAPI
}
