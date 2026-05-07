import {
  app,
  shell,
  BrowserWindow,
  ipcMain,
  powerSaveBlocker,
  Notification,
  safeStorage
} from 'electron'
import { join } from 'path'
import { randomBytes } from 'crypto'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import axios from 'axios'
import * as http from 'http'

type ThumbnailEndpoint = 'assets' | 'game-passes' | 'developer-products'

interface AgentPayload {
  machine_name: string
  pc_name: string
  status: string
  uptime: string
  cpu_temp: number
  gpu_temp: number
  cpu_usage: number
  ram_usage: string
  other_temps: Record<string, number>
  fans: Record<string, number>
  macro_status: string
  current_game: string
}

let globalStore: any = null
const SECURE_COOKIE_KEY = '__secure_cookie'
const AGENT_SECRET_KEY = 'agentSecret'
const MAX_AGENT_BODY_SIZE = 64 * 1024
const ALLOWED_STORE_KEYS = new Set(['groupId', 'transactions', 'usdRate'])

async function initStore() {
  if (!globalStore) {
    const { default: Store } = await import('electron-store')
    globalStore = new Store()
  }
  return globalStore
}

async function getAgentSecret() {
  const store = await initStore()
  const envSecret = process.env.FARM_AGENT_SECRET?.trim()

  if (envSecret) {
    store.set(AGENT_SECRET_KEY, envSecret)
    return envSecret
  }

  let secret = store.get(AGENT_SECRET_KEY)
  if (typeof secret !== 'string' || secret.length < 24) {
    secret = randomBytes(24).toString('hex')
    store.set(AGENT_SECRET_KEY, secret)
    console.log('[AGENT] Generated a new agent secret.')
  }

  return secret
}

async function setSecureCookie(cookie: string) {
  const store = await initStore()
  if (!cookie) {
    store.delete(SECURE_COOKIE_KEY)
    return true
  }

  if (!safeStorage.isEncryptionAvailable()) {
    console.warn('[STORE] safeStorage is unavailable. Cookie was not written to disk.')
    return false
  }

  const encrypted = safeStorage.encryptString(cookie).toString('base64')
  store.set(SECURE_COOKIE_KEY, encrypted)
  return true
}

async function getSecureCookie() {
  const store = await initStore()
  const encrypted = store.get(SECURE_COOKIE_KEY)

  if (typeof encrypted !== 'string' || encrypted.length === 0) {
    return null
  }

  if (!safeStorage.isEncryptionAvailable()) {
    console.warn('[STORE] safeStorage is unavailable. Cookie could not be read.')
    return null
  }

  try {
    return safeStorage.decryptString(Buffer.from(encrypted, 'base64'))
  } catch (error) {
    console.error('[STORE] Failed to decrypt cookie:', error)
    return null
  }
}

async function deleteSecureCookie() {
  const store = await initStore()
  store.delete(SECURE_COOKIE_KEY)
  return true
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function sanitizeNumericRecord(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([key, recordValue]) => key.length > 0 && isFiniteNumber(recordValue))
    .slice(0, 32)

  return Object.fromEntries(entries as [string, number][])
}

function validateAgentPayload(payload: unknown): payload is AgentPayload {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return false
  const data = payload as Record<string, unknown>

  const stringFields = [
    'machine_name',
    'pc_name',
    'status',
    'uptime',
    'ram_usage',
    'macro_status',
    'current_game'
  ]

  const hasValidStrings = stringFields.every((field) => {
    const value = data[field]
    return typeof value === 'string' && value.trim().length > 0 && value.length <= 120
  })

  if (!hasValidStrings) return false

  return (
    isFiniteNumber(data.cpu_temp) &&
    isFiniteNumber(data.gpu_temp) &&
    isFiniteNumber(data.cpu_usage)
  )
}

function normalizeAgentPayload(payload: AgentPayload): AgentPayload {
  return {
    machine_name: payload.machine_name.trim(),
    pc_name: payload.pc_name.trim(),
    status: payload.status.trim(),
    uptime: payload.uptime.trim(),
    cpu_temp: Math.max(0, Math.min(150, payload.cpu_temp)),
    gpu_temp: Math.max(0, Math.min(150, payload.gpu_temp)),
    cpu_usage: Math.max(0, Math.min(100, payload.cpu_usage)),
    ram_usage: payload.ram_usage.trim(),
    other_temps: sanitizeNumericRecord(payload.other_temps),
    fans: sanitizeNumericRecord(payload.fans),
    macro_status: payload.macro_status.trim(),
    current_game: payload.current_game.trim()
  }
}

let blockerId: number | null = null

function enablePowerSaveBlocker() {
  if (blockerId === null || !powerSaveBlocker.isStarted(blockerId)) {
    blockerId = powerSaveBlocker.start('prevent-app-suspension')
    console.log(`Power Save Blocker enabled (ID: ${blockerId}).`)
  }
}

let mainWindowInstance: BrowserWindow | null = null

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1000,
    height: 700,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#1e1e2e',
      symbolColor: '#ffffff',
      height: 30
    },
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      backgroundThrottling: false
    }
  })

  mainWindowInstance = mainWindow

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    try {
      const parsedUrl = new URL(details.url)
      if (parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:') {
        shell.openExternal(details.url)
      }
    } catch (error) {
      console.error('Blocked invalid external link:', error)
    }
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

let agentServer: http.Server | null = null

function startAgentServer() {
  agentServer = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')

    if (req.method === 'OPTIONS') {
      res.writeHead(204)
      res.end()
      return
    }

    if (req.method === 'POST' && req.url === '/api/farm-update') {
      const expectedSecret = `Bearer ${process.env.FARM_AGENT_SECRET?.trim() || ''}`
      const storedSecret = `Bearer ${globalStore?.get?.(AGENT_SECRET_KEY) || ''}`
      const authHeader = req.headers['authorization']

      if (authHeader !== expectedSecret && authHeader !== storedSecret) {
        res.writeHead(401, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Unauthorized: Invalid secret' }))
        return
      }

      let body = ''
      let payloadTooLarge = false

      req.on('data', (chunk) => {
        if (payloadTooLarge) return
        body += chunk.toString()
        if (body.length > MAX_AGENT_BODY_SIZE) {
          payloadTooLarge = true
          res.writeHead(413, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Payload Too Large' }))
          req.destroy()
        }
      })

      req.on('end', () => {
        if (payloadTooLarge) return

        try {
          const payload = JSON.parse(body)
          if (!validateAgentPayload(payload)) {
            res.writeHead(422, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Invalid agent payload' }))
            return
          }

          const normalizedPayload = normalizeAgentPayload(payload)
          console.log(
            `[PORT] Data received: ${normalizedPayload.machine_name} (${normalizedPayload.pc_name})`
          )

          if (mainWindowInstance && !mainWindowInstance.isDestroyed()) {
            mainWindowInstance.webContents.send('on-agent-update', normalizedPayload)
          }

          res.writeHead(200, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ success: true, message: 'Data forwarded to dashboard.' }))
        } catch (error) {
          console.error('[PORT] JSON parse error:', error)
          res.writeHead(400, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'Bad Request: Invalid JSON' }))
        }
      })
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain' })
      res.end('Not Found')
    }
  })

  agentServer
    .listen(3000, '0.0.0.0', () => {
      console.log('Agent data port is listening on 3000.')
    })
    .on('error', (err: any) => {
      console.error('Failed to open port:', err.message)
    })
}

app.setAppUserModelId('com.roblox.tracker')

app.whenReady().then(async () => {
  electronApp.setAppUserModelId('com.roblox.tracker')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  await initStore()
  await getAgentSecret()
  enablePowerSaveBlocker()
  createWindow()
  startAgentServer()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (blockerId !== null && powerSaveBlocker.isStarted(blockerId)) {
    powerSaveBlocker.stop(blockerId)
  }

  if (agentServer) {
    agentServer.close()
  }

  if (process.platform !== 'darwin') {
    app.quit()
  }
})

ipcMain.handle('send-native-notification', (_, { title, body }) => {
  try {
    if (Notification.isSupported()) {
      const notification = new Notification({
        title: title || 'Roblox Tracker',
        body,
        icon: join(__dirname, '../../resources/icon.png'),
        silent: true
      })
      notification.show()
      return true
    }
    return false
  } catch (error) {
    console.error('Native notification error:', error)
    return false
  }
})

ipcMain.handle('get-roblox-sales', async (_, { groupId, cookie }) => {
  try {
    const url = `https://economy.roblox.com/v1/groups/${groupId}/revenue/summary/day?_t=${Date.now()}`
    const response = await axios.get(url, {
      timeout: 15000,
      headers: {
        Cookie: `.ROBLOSECURITY=${cookie}`,
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    })

    return { success: true, data: response.data }
  } catch (error: any) {
    const status = error.response ? error.response.status : 0
    return {
      success: false,
      error: error.message,
      status
    }
  }
})

ipcMain.handle('get-roblox-transactions', async (_, { groupId, cookie, cursor }) => {
  try {
    const url = `https://economy.roblox.com/v2/groups/${groupId}/transactions?_t=${Date.now()}`
    const response = await axios.get(url, {
      timeout: 15000,
      params: {
        transactionType: 'Sale',
        limit: 100,
        cursor: cursor || undefined
      },
      headers: {
        Cookie: `.ROBLOSECURITY=${cookie}`,
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    })

    return { success: true, data: response.data }
  } catch (error: any) {
    const status = error.response ? error.response.status : 0
    return {
      success: false,
      error: error.message,
      status
    }
  }
})

ipcMain.handle('get-roblox-stats', async (_, { groupId, cookie }) => {
  try {
    const currencyUrl = `https://economy.roblox.com/v1/groups/${groupId}/currency?_t=${Date.now()}`
    const revenueUrl = `https://economy.roblox.com/v1/groups/${groupId}/revenue/summary/day?_t=${Date.now()}`

    const [currencyRes, revenueRes] = await Promise.all([
      axios.get(currencyUrl, {
        timeout: 15000,
        headers: { Cookie: `.ROBLOSECURITY=${cookie}` }
      }),
      axios.get(revenueUrl, {
        timeout: 15000,
        headers: { Cookie: `.ROBLOSECURITY=${cookie}` }
      })
    ])

    return {
      success: true,
      data: {
        robux: currencyRes.data.robux,
        pendingRobux: revenueRes.data.pendingRobux
      }
    }
  } catch (error: any) {
    console.error('Stats API error:', error.message)
    return { success: false, error: error.message }
  }
})

ipcMain.handle('get-roblox-thumbnails', async (_, { endpoint, ids }) => {
  const allowedEndpoints: ThumbnailEndpoint[] = ['assets', 'game-passes', 'developer-products']
  if (!allowedEndpoints.includes(endpoint)) {
    return { success: false, error: 'Invalid endpoint', data: [] }
  }

  const safeIds = Array.isArray(ids)
    ? ids.filter((id) => Number.isInteger(id) && id > 0).slice(0, 50)
    : []

  if (safeIds.length === 0) {
    return { success: true, data: [] }
  }

  const queryParam =
    endpoint === 'assets'
      ? 'assetIds'
      : endpoint === 'game-passes'
        ? 'gamePassIds'
        : 'developerProductIds'

  try {
    const response = await axios.get(`https://thumbnails.roblox.com/v1/${endpoint}`, {
      timeout: 15000,
      params: {
        [queryParam]: safeIds.join(','),
        size: '150x150',
        format: 'Png',
        isCircular: false
      }
    })

    return { success: true, data: response.data?.data || [] }
  } catch (error: any) {
    console.error('Thumbnail API error:', error.message)
    return { success: false, error: error.message, data: [] }
  }
})

ipcMain.handle('set-store', async (_, { key, value }) => {
  if (key === 'cookie') {
    return setSecureCookie(typeof value === 'string' ? value : '')
  }

  if (!ALLOWED_STORE_KEYS.has(key)) {
    console.warn(`[STORE] Blocked set attempt: ${key}`)
    return false
  }

  const store = await initStore()
  store.set(key, value)
  return true
})

ipcMain.handle('get-store', async (_, key) => {
  if (key === 'cookie') {
    return getSecureCookie()
  }

  if (!ALLOWED_STORE_KEYS.has(key)) {
    console.warn(`[STORE] Blocked get attempt: ${key}`)
    return null
  }

  const store = await initStore()
  return store.get(key)
})

ipcMain.handle('delete-store', async (_, key) => {
  if (key === 'cookie') {
    return deleteSecureCookie()
  }

  if (!ALLOWED_STORE_KEYS.has(key)) {
    console.warn(`[STORE] Blocked delete attempt: ${key}`)
    return false
  }

  const store = await initStore()
  store.delete(key)
  return true
})
