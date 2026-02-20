import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Boş api objesi (ileride ekleme yapabilirsin)
const api = {}

// ===============================
// ROBLOX API KÖPRÜSÜ
// ===============================

const robloxAPI = {
  // --- YENİ EKLENDİ: Windows Yerel Bildirim Köprüsü ---
  sendNativeNotification: async ({ title, body }: { title: string; body: string }) => {
    try {
      return await ipcRenderer.invoke('send-native-notification', { title, body })
    } catch (error) {
      console.error('sendNativeNotification IPC hatası:', error)
      return false
    }
  },

  // --- Satış Özeti ---
  getSales: async (groupId: string, cookie: string) => {
    try {
      return await ipcRenderer.invoke('get-roblox-sales', { groupId, cookie })
    } catch (error) {
      console.error('getSales IPC hatası:', error)
      return { success: false, error: 'IPC iletişim hatası', data: null }
    }
  },

  // --- İşlem Geçmişi (cursor destekli) ---
  getTransactions: async (groupId: string, cookie: string, cursor?: string) => {
    try {
      return await ipcRenderer.invoke('get-roblox-transactions', { groupId, cookie, cursor })
    } catch (error) {
      console.error('getTransactions IPC hatası:', error)
      return { success: false, error: 'IPC iletişim hatası', data: null }
    }
  },

  // --- GRUP BAKİYESİ VE BEKLEYEN PARA ---
  getStats: async (groupId: string, cookie: string) => {
    try {
      return await ipcRenderer.invoke('get-roblox-stats', { groupId, cookie })
    } catch (error) {
      console.error('getStats IPC hatası:', error)
      return { success: false, error: 'IPC iletişim hatası', data: null }
    }
  },

  // --- STORE İŞLEMLERİ ---
  setStore: async (key: string, value: any) => {
    try {
      return await ipcRenderer.invoke('set-store', { key, value })
    } catch (error) {
      console.error('setStore IPC hatası:', error)
      return false
    }
  },

  getStore: async (key: string) => {
    try {
      return await ipcRenderer.invoke('get-store', key)
    } catch (error) {
      console.error('getStore IPC hatası:', error)
      return null
    }
  },

  deleteStore: async (key: string) => {
    try {
      return await ipcRenderer.invoke('delete-store', key)
    } catch (error) {
      console.error('deleteStore IPC hatası:', error)
      return false
    }
  }
}

// ===============================
// CONTEXT ISOLATION
// ===============================

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
    contextBridge.exposeInMainWorld('robloxAPI', robloxAPI)
  } catch (error) {
    console.error('ContextBridge hatası:', error)
  }
} else {
  // @ts-ignore
  window.electron = electronAPI
  // @ts-ignore
  window.api = api
  // @ts-ignore
  window.robloxAPI = robloxAPI
}