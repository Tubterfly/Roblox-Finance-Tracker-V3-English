import { useState, useEffect, useRef, useCallback } from 'react'
import { Transaction, Stats, IElectronAPI } from '../types'
import kasaSesi from '../assets/kasa.mp3'

declare global {
  interface Window {
    robloxAPI: IElectronAPI
  }
}

let globalIsFetching = false

const generateIdHash = (item: any): string => {
  if (item.id && item.id !== 0) return item.id.toString()
  const agentId = item.agent?.id || '0'
  const detailsId = item.details?.id || '0'
  const amount = item.currency?.amount || '0'
  return `${item.created}_${agentId}_${detailsId}_${amount}`
}

export const useRobloxData = () => {
  const [groupId, setGroupId] = useState<string>('')
  const [cookie, setCookie] = useState<string>('')
  const [transactions, setTransactions] = useState<Transaction[] | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState<boolean>(false)
  const [statusText, setStatusText] = useState<string>('')
  const [error, setError] = useState<string>('')
  const [timer, setTimer] = useState<number>(60)

  const transactionsRef = useRef<Transaction[] | null>(transactions)
  const isMounted = useRef<boolean>(true)
  const isFirstRun = useRef<boolean>(true)
  const isFetchingRef = useRef<boolean>(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const sessionIdRef = useRef<number>(0)

  useEffect(() => {
    transactionsRef.current = transactions
  }, [transactions])

  useEffect(() => {
    isMounted.current = true
    audioRef.current = new Audio(kasaSesi)
    return () => {
      isMounted.current = false
    }
  }, [])

  const playSound = useCallback(() => {
    try {
      if (audioRef.current) {
        audioRef.current.currentTime = 0
        audioRef.current.volume = 1.0
        audioRef.current.play().catch((e) => console.warn('Sound could not be played:', e))
      }
    } catch {}
  }, [])

  const sendNotification = useCallback((count: number, totalRobux: number) => {
    const title = 'New Sale!'
    const body = `You earned +${totalRobux} R$ from ${count} new transaction(s).`

    if (window.robloxAPI && (window.robloxAPI as any).sendNativeNotification) {
      ;(window.robloxAPI as any).sendNativeNotification({ title, body })
    } else if ('Notification' in window) {
      const fireNotify = () => {
        new Notification(title, {
          body,
          silent: true
        })
      }

      if (Notification.permission === 'granted') {
        fireNotify()
      } else if (Notification.permission !== 'denied') {
        Notification.requestPermission().then((permission) => {
          if (permission === 'granted') fireNotify()
        })
      }
    }
  }, [])

  const fetchDataLoop = useCallback(
    async (
      activeGroupId: string,
      activeCookie: string,
      existingData: Transaction[] | null,
      isBackground: boolean = false
    ) => {
      const sessionId = sessionIdRef.current

      if (globalIsFetching || isFetchingRef.current) {
        console.warn('A scan is already in progress, skipping the new request.')
        return
      }

      if (!window.robloxAPI) return
      if (!activeGroupId || !activeCookie) {
        if (!isBackground) setError('Group ID or cookie is missing.')
        return
      }

      globalIsFetching = true
      isFetchingRef.current = true

      if (!isBackground) {
        setLoading(true)
        setError('')
        setStatusText('Connecting and analyzing data...')
      }

      try {
        const statsRes = await window.robloxAPI.getStats(activeGroupId, activeCookie)
        if (
          isMounted.current &&
          sessionId === sessionIdRef.current &&
          statsRes.success &&
          statsRes.data
        ) {
          setStats(statsRes.data)
        }
      } catch (e) {
        console.error('Stats error:', e)
      }

      const safeExistingData = (existingData || []).map((t) => ({
        ...t,
        idHash: (t as any).idHash || generateIdHash(t)
      }))

      const existingHashes = new Set(safeExistingData.map((t) => t.idHash))
      const newFoundData: Transaction[] = []

      let nextCursor: string | null = null
      let isFinished = false
      let consecutiveErrors = 0
      let pageCount = 0
      let matchCount = 0

      try {
        while (!isFinished && isMounted.current && sessionId === sessionIdRef.current) {
          if (consecutiveErrors > 5) {
            if (!isBackground) setError('Connection lost: Roblox is returning too many errors.')
            break
          }

          if (!isBackground) {
            setStatusText(
              pageCount === 0
                ? 'Downloading latest data...'
                : `Scanning history... Page: ${pageCount + 1} | Found: ${newFoundData.length}`
            )
          }

          const result: any = await window.robloxAPI.getTransactions(
            activeGroupId,
            activeCookie,
            nextCursor || undefined
          )

          if (!result.success) {
            const status = result.status || 0
            console.warn(`API error (code: ${status}):`, result.error)

            if (status === 429 || status >= 500) {
              const waitTime = Math.min(10 + consecutiveErrors * 10, 60)

              if (!isBackground) {
                for (let i = waitTime; i > 0; i--) {
                  if (!isMounted.current || sessionId !== sessionIdRef.current) break
                  setStatusText(`Roblox rate limit hit. Waiting ${i}s...`)
                  await new Promise((r) => setTimeout(r, 1000))
                }
              } else {
                await new Promise((r) => setTimeout(r, waitTime * 1000))
              }

              consecutiveErrors++
              continue
            }

            if (!isBackground) setError(`Critical error: ${result.error}`)
            isFinished = true
            break
          }

          consecutiveErrors = 0
          pageCount++

          const pageData = result.data?.data || result.data || []
          let caughtUp = false

          for (const item of pageData) {
            const currentHash = generateIdHash(item)
            item.idHash = currentHash

            if (existingHashes.has(currentHash)) {
              matchCount++
              if (matchCount >= 5) {
                caughtUp = true
                break
              }
            } else {
              matchCount = 0
              newFoundData.push(item)
            }
          }

          const currentNextCursor = result.data?.nextPageCursor || result.nextPageCursor

          if (caughtUp || !currentNextCursor) {
            isFinished = true
          } else {
            nextCursor = currentNextCursor
            await new Promise((r) => setTimeout(r, 3500))
          }
        }

        if (sessionId !== sessionIdRef.current) {
          console.log('Session changed, scan results were discarded.')
          return
        }

        const rawData = [...newFoundData, ...safeExistingData]
        const uniqueData = Array.from(
          new Map(rawData.map((item: any) => [item.idHash, item])).values()
        ) as Transaction[]

        if (isMounted.current) {
          setTransactions(uniqueData)
          await window.robloxAPI.setStore('transactions', uniqueData)

          if (newFoundData.length > 0 && isBackground && !isFirstRun.current) {
            const totalNewRobux = newFoundData.reduce(
              (acc, curr) => acc + ((curr as any).currency?.amount || 0),
              0
            )
            playSound()
            sendNotification(newFoundData.length, totalNewRobux)
          }

          if (!isBackground) {
            setStatusText(
              newFoundData.length > 0
                ? `Done! Added ${newFoundData.length} new record(s).`
                : 'Done! Data is up to date.'
            )
            await window.robloxAPI.setStore('groupId', activeGroupId)
            await window.robloxAPI.setStore('cookie', activeCookie)
          }
        }
      } catch (err: any) {
        if (!isBackground && sessionId === sessionIdRef.current) {
          setError('Unexpected error: ' + err.message)
        }
      } finally {
        globalIsFetching = false
        isFetchingRef.current = false

        if (!isBackground && isMounted.current && sessionId === sessionIdRef.current) {
          setTimeout(() => {
            if (isMounted.current && sessionId === sessionIdRef.current) {
              setLoading(false)
              setStatusText((current) =>
                current.startsWith('Critical error') || current.startsWith('Roblox rate limit') ? current : ''
              )
            }
          }, 2000)
        }

        isFirstRun.current = false
      }
    },
    [playSound, sendNotification]
  )

  useEffect(() => {
    let interval: NodeJS.Timeout

    if (groupId && cookie && transactions) {
      interval = setInterval(() => {
        if (!isMounted.current) return

        setTimer((prev) => {
          if (prev <= 1) {
            if (!globalIsFetching && !isFetchingRef.current) {
              fetchDataLoop(groupId, cookie, transactionsRef.current, true)
            }
            return 60
          }
          return prev - 1
        })
      }, 1000)
    }

    return () => clearInterval(interval)
  }, [groupId, cookie, transactions, fetchDataLoop])

  useEffect(() => {
    const init = async () => {
      if (!window.robloxAPI) return
      try {
        const [g, c, t] = await Promise.all([
          window.robloxAPI.getStore('groupId'),
          window.robloxAPI.getStore('cookie'),
          window.robloxAPI.getStore('transactions')
        ])

        if (g && c && isMounted.current) {
          sessionIdRef.current += 1
          setGroupId(g)
          setCookie(c)
          if (t) setTransactions(t)
          fetchDataLoop(g, c, t || [], true)
        }
      } catch (e) {
        console.error('Startup error:', e)
      }
    }

    init()
  }, [fetchDataLoop])

  const login = async (gId: string, ck: string) => {
    const cleanCk = ck.trim()
    sessionIdRef.current += 1
    setGroupId(gId)
    setCookie(cleanCk)
    isFirstRun.current = true
    await fetchDataLoop(gId, cleanCk, null, false)
  }

  const refresh = () => {
    if (globalIsFetching || isFetchingRef.current) return
    fetchDataLoop(groupId, cookie, transactionsRef.current, false)
    setTimer(60)
  }

  const logout = async () => {
    globalIsFetching = false
    isFetchingRef.current = false
    sessionIdRef.current += 1

    setGroupId('')
    setCookie('')
    setTransactions(null)
    setStats(null)

    if (window.robloxAPI) {
      await window.robloxAPI.deleteStore('groupId')
      await window.robloxAPI.deleteStore('cookie')
      await window.robloxAPI.deleteStore('transactions')
    }
  }

  const resetData = async () => {
    if (
      confirm('All history will be deleted and downloaded again from scratch. Do you want to continue?')
    ) {
      sessionIdRef.current += 1
      setTransactions(null)
      if (window.robloxAPI) await window.robloxAPI.deleteStore('transactions')
      isFirstRun.current = true
      fetchDataLoop(groupId, cookie, null, false)
    }
  }

  return {
    transactions,
    stats,
    groupId,
    cookie,
    loading,
    error,
    statusText,
    timer,
    login,
    logout,
    refresh,
    resetData,
    setGroupId,
    setCookie
  }
}
