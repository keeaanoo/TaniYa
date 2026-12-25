import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

const suggestions = [
  'Bagaimana cara memulai kebun sayur dari nol di halaman rumah?',
  'Tanaman apa yang cocok ditanam di balkon yang terkena sinar matahari penuh?',
  'Sayuran apa yang paling mudah dirawat untuk pemula?',
]

const CHAT_HISTORY_STORAGE_KEY = 'taniya-chat-history-v1'
const EMPTY_MESSAGES = []

function createChatId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function getCurrentTimestamp() {
  return Date.now()
}

function isSavedChat(chat) {
  return chat
    && typeof chat.id === 'string'
    && typeof chat.title === 'string'
    && typeof chat.updatedAt === 'number'
    && Array.isArray(chat.messages)
    && chat.messages.every((message) => (
      message
      && (message.role === 'user' || message.role === 'assistant')
      && typeof message.content === 'string'
      && (
        message.sources === undefined
        || (Array.isArray(message.sources) && message.sources.every((source) => typeof source === 'string'))
      )
    ))
}

function readChatHistory() {
  try {
    const savedHistory = window.localStorage.getItem(CHAT_HISTORY_STORAGE_KEY)
    if (!savedHistory) return { chats: [], error: '' }

    const chats = JSON.parse(savedHistory)
    if (!Array.isArray(chats) || !chats.every(isSavedChat)) {
      throw new Error('Saved chat history has an invalid format.')
    }
    return { chats, error: '' }
  } catch (historyError) {
    console.error('Unable to load saved chat history.', historyError)
    return { chats: [], error: 'Riwayat chat sebelumnya tidak dapat dibaca.' }
  }
}

function getChatTitle(messages) {
  const firstUserMessage = messages.find((message) => message.role === 'user')
  if (!firstUserMessage) return 'Obrolan baru'

  const title = firstUserMessage.content.replace(/\s+/g, ' ').trim()
  return title.length > 48 ? `${title.slice(0, 45)}...` : title
}

function App() {
  const [initialHistory] = useState(readChatHistory)
  const [chats, setChats] = useState(initialHistory.chats)
  const [activeChatId, setActiveChatId] = useState(null)
  const [draft, setDraft] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [historyError, setHistoryError] = useState(initialHistory.error)
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const messagesEndRef = useRef(null)
  const textareaRef = useRef(null)
  const composerScrollRef = useRef(null)
  const chatsRef = useRef(initialHistory.chats)
  const activeChat = chats.find((chat) => chat.id === activeChatId)
  const messages = activeChat ? activeChat.messages : EMPTY_MESSAGES

  useEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return

    textarea.style.height = 'auto'
    textarea.style.height = `${textarea.scrollHeight}px`

    const scrollContainer = composerScrollRef.current
    if (scrollContainer) {
      scrollContainer.scrollTop = scrollContainer.scrollHeight
    }
  }, [draft])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading])

  function saveChatMessages(chatId, nextMessages) {
    const title = getChatTitle(nextMessages)
    setHistoryError('')
    const existingChat = chatsRef.current.find((chat) => chat.id === chatId)
    const nextChat = {
      id: chatId,
      title: existingChat?.title || title,
      messages: nextMessages,
      updatedAt: getCurrentTimestamp(),
    }
    const nextChats = [nextChat, ...chatsRef.current.filter((chat) => chat.id !== chatId)]
    chatsRef.current = nextChats
    setChats(nextChats)

    try {
      window.localStorage.setItem(CHAT_HISTORY_STORAGE_KEY, JSON.stringify(nextChats))
    } catch (storageError) {
      console.error('Unable to save chat history.', storageError)
      setHistoryError('Riwayat chat tidak dapat disimpan di browser ini.')
    }
  }

  async function sendMessage(text) {
    const content = text.trim()
    if (!content || isLoading) return

    const nextMessages = [...messages, { role: 'user', content }]
    const chatId = activeChatId || createChatId()
    setActiveChatId(chatId)
    saveChatMessages(chatId, nextMessages)
    setDraft('')
    setError('')
    setIsLoading(true)

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: nextMessages }),
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'The assistant could not answer. Please try again.')
      }
      if (typeof data.reply !== 'string') {
        throw new Error('The server returned an invalid response.')
      }

      const nextMessagesWithReply = [
        ...nextMessages,
        {
          role: 'assistant',
          content: data.reply,
          sources: Array.isArray(data.sources) ? data.sources : [],
          toolUsed: data.tool_used || null,
          toolResult: data.tool_result || null,
        },
      ]
      saveChatMessages(chatId, nextMessagesWithReply)
    } catch (requestError) {
      setError(requestError.message || 'Could not connect to the chat server.')
    } finally {
      setIsLoading(false)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    void sendMessage(draft)
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void sendMessage(draft)
    }
  }

  function startNewChat() {
    if (isLoading) return
    setActiveChatId(null)
    setDraft('')
    setError('')
    setIsSidebarOpen(false)
  }

  function openChat(chatId) {
    if (isLoading) return
    setActiveChatId(chatId)
    setDraft('')
    setError('')
    setIsSidebarOpen(false)
  }

  function deleteChat(chatId) {
    if (isLoading) return
    const chat = chatsRef.current.find((savedChat) => savedChat.id === chatId)
    if (!chat || !window.confirm(`Hapus obrolan "${chat.title}"?`)) return

    const nextChats = chatsRef.current.filter((savedChat) => savedChat.id !== chatId)
    chatsRef.current = nextChats
    setChats(nextChats)

    if (activeChatId === chatId) {
      setActiveChatId(null)
      setDraft('')
      setError('')
    }

    try {
      window.localStorage.setItem(CHAT_HISTORY_STORAGE_KEY, JSON.stringify(nextChats))
      setHistoryError('')
    } catch (storageError) {
      console.error('Unable to save chat history after deleting a conversation.', storageError)
      setHistoryError('Perubahan riwayat chat tidak dapat disimpan di browser ini.')
    }
  }

  return (
    <main className="minecraft-dirt-bg flex h-dvh overflow-hidden text-sand-text selection:bg-grass-bright selection:text-dirt-card">
      {isSidebarOpen && (
        <button
          aria-label="Tutup menu"
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm md:hidden"
          onClick={() => setIsSidebarOpen(false)}
          type="button"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[280px] shrink-0 flex-col border-r border-dirt-light bg-dirt-card px-3 py-4 shadow-2xl transition-all duration-200 md:static md:translate-x-0 md:overflow-hidden md:shadow-none ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} ${isSidebarCollapsed ? 'md:w-0 md:border-r-0 md:px-0' : 'md:w-[280px]'}`}
      >
        <div className="mb-5 flex items-start justify-between px-2">
          <button
            className="group flex items-center gap-0 rounded-lg text-left focus:outline-none mb-8"
            onClick={startNewChat}
            title="Kembali ke obrolan baru"
            type="button"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-full transition-transform duration-200 group-hover:scale-105">
              <svg className="size-7 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M7 20h10" />
                <path d="M10 20c5.5-2.5.8-6.4 3-10" />
                <path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z" />
                <path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z" />
              </svg>
            </span>
            <span className="text-2xl font-bold tracking-tight text-white">TaniYa</span>
          </button>
          <button
            aria-label="Tutup sidebar"
            className="grid size-8 place-items-start rounded-lg text-sand-muted transition-colors hover:bg-dirt-hover hover:text-white md:hidden"
            onClick={() => setIsSidebarOpen(false)}
            type="button"
          >
            <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
          <button
            aria-label="Lipat sidebar"
            className="hidden size-8 place-items-center rounded-lg text-sand-muted transition-colors hover:bg-dirt-hover hover:text-white md:grid mt-1"
            onClick={() => setIsSidebarCollapsed(true)}
            title="Lipat sidebar"
            type="button"
          >
            <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <line x1="9" y1="4" x2="9" y2="20" />
              <line x1="15" y1="9" x2="18" y2="12" />
              <line x1="15" y1="15" x2="18" y2="12" />
            </svg>
          </button>
        </div>

        <button
          className="mb-6 flex w-full items-center gap-3 rounded-xl border-b-4 border-grass-dark/50 bg-grass-light px-3.5 py-3 text-left text-md font-extrabold text-white transition-all duration-100 hover:border-grass-dark hover:bg-grass-dark/80 active:translate-y-1 active:border-b-0 active:shadow-inner disabled:cursor-not-allowed disabled:opacity-50"
          disabled={isLoading}
          onClick={startNewChat}
          type="button"
        >
          <span className="grid size-7 place-items-center rounded-lg text-white-card">
            <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </span>
          Obrolan baru
        </button>

        <div className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-sand-muted/75">
          Riwayat obrolan
        </div>
        <nav aria-label="Riwayat percakapan" className="chat-scrollbar min-h-0 flex-1 space-y-1 overflow-y-auto">
          {chats.length === 0 ? (
            <p className="px-2 py-3 text-xs leading-relaxed text-sand-muted/75">
              Obrolan yang kamu mulai akan muncul di sini.
            </p>
          ) : (
            chats.map((chat) => (
              <div
                className={`group flex w-full items-center rounded-lg border px-1.5 py-1.5 text-sm transition-colors ${chat.id === activeChatId ? 'border-grass-bright/20 bg-grass-dark/60 text-white' : 'border-transparent text-sand-muted hover:border-dirt-light hover:bg-dirt-hover hover:text-sand-text'}`}
                key={chat.id}
              >
                <button
                  aria-current={chat.id === activeChatId ? 'true' : undefined}
                  className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-1 py-1 text-left disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={isLoading}
                  onClick={() => openChat(chat.id)}
                  title={chat.title}
                  type="button"
                >
                  <svg className="size-4 shrink-0 text-grass-bright/80" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z" />
                  </svg>
                  <span className="min-w-0 flex-1 truncate">{chat.title}</span>
                </button>
                <button
                  aria-label={`Hapus obrolan: ${chat.title}`}
                  className="grid size-8 shrink-0 place-items-center rounded-md text-sand-muted/70 transition-colors hover:bg-red-950/70 hover:text-red-200 focus-visible:text-red-200 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
                  disabled={isLoading}
                  onClick={() => deleteChat(chat.id)}
                  title="Hapus obrolan"
                  type="button"
                >
                  <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 6h18" />
                    <path d="M8 6V4h8v2" />
                    <path d="m19 6-1 14H6L5 6" />
                    <path d="M10 11v5M14 11v5" />
                  </svg>
                </button>
              </div>
            ))
          )}
        </nav>

        <div className="mt-3 px-2 pt-3">
          {historyError ? (
            <p className="m-0 text-xs leading-relaxed text-red-300" role="status">{historyError}</p>
          ) : (
            <p className="m-0 text-[11px] leading-relaxed text-sand-muted/70">

            </p>
          )}
        </div>
      </aside>

      <div className="relative flex min-w-0 flex-1 flex-col">
        {isSidebarCollapsed && (
          <button
            aria-label="Buka sidebar"
            className="absolute left-4 top-4 z-20 hidden size-9 place-items-center rounded-lg border border-dirt-light bg-dirt-card/90 text-sand-muted shadow-md transition-colors hover:bg-dirt-hover hover:text-white md:grid"
            onClick={() => setIsSidebarCollapsed(false)}
            title="Buka sidebar"
            type="button"
          >
            <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <line x1="4" y1="6" x2="20" y2="6" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <line x1="4" y1="18" x2="20" y2="18" />
            </svg>
          </button>
        )}
        {!isSidebarOpen && (
          <button
            aria-expanded={isSidebarOpen}
            aria-label="Buka menu riwayat chat"
            className="absolute left-4 top-4 z-20 grid size-9 place-items-center rounded-lg border border-dirt-light bg-dirt-card/90 text-sand-muted shadow-md transition-colors hover:bg-dirt-hover hover:text-white md:hidden"
            onClick={() => setIsSidebarOpen(true)}
            type="button"
          >
            <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <line x1="4" y1="6" x2="20" y2="6" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <line x1="4" y1="18" x2="20" y2="18" />
            </svg>
          </button>
        )}

      <section className="flex min-h-0 w-full flex-1 flex-col pt-4">
        {messages.length === 0 ? (
          <div className="m-auto w-[min(100%-32px,600px)] animate-fade-up py-5 text-center sm:py-6">
            <h1 className="m-0 text-3xl font-bold leading-[1.15] tracking-tight text-white drop-shadow sm:text-4xl">
              Tanya TaniYa
            </h1>
            <p className="mx-auto mb-8 mt-3 max-w-[470px] text-sm leading-relaxed text-sand-muted sm:mb-10 sm:text-base">
              Tanyakan rencana berkebun praktis sesuai lahan, anggaran, dan pengalamanmu.
            </p>
            <div className="animate-fade-up grid w-full grid-cols-1 gap-3.5 text-left sm:grid-cols-3 sm:gap-4">
              {suggestions.map((suggestion) => (
                <button
                  className="group flex min-h-[115px] cursor-pointer flex-col justify-between rounded-xl border border-dirt-light bg-dirt-card p-4 text-left shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:border-grass-bright/70 hover:bg-dirt-hover hover:shadow-lg sm:p-5"
                  key={suggestion}
                  onClick={() => void sendMessage(suggestion)}
                  type="button"
                >
                  <span className="text-sm font-medium leading-snug text-sand-text transition-colors group-hover:text-white">
                    {suggestion}
                  </span>
                  <span className="mt-3 flex items-center justify-between text-grass-bright transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5">
                    <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <line x1="7" y1="17" x2="17" y2="7" />
                      <polyline points="7 7 17 7 17 17" />
                    </svg>
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="chat-scrollbar min-h-0 w-full flex-1 overflow-y-auto">
            <div className="mx-auto flex w-[min(100%-32px,760px)] flex-col gap-[25px] py-3 pb-7" aria-live="polite">
              {messages.map((message, index) => (
                <article
                  className={`flex items-start gap-[11px] ${message.role === 'user' ? 'justify-end' : ''}`}
                  key={`${index}-${message.role}`}
                >
                  {message.role === 'assistant' && (
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border border-grass-highlight/50 bg-grass-bright text-dirt-card shadow">
                      <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" aria-hidden="true">
                        <path d="M12 20V10M12 14c-4.4 0-7-2.5-7-6.5 4.4 0 7 2.5 7 6.5ZM12 12c0-4 2.6-6.5 7-6.5 0 4-2.6 6.5-7 6.5Z" />
                      </svg>
                    </span>
                  )}
                  <div className="max-w-[88%] sm:max-w-[82%]">
                    <span className={`mb-1.5 block text-xs font-semibold text-sand-muted ${message.role === 'user' ? 'text-right' : ''}`}>
                      {message.role === 'user' ? 'Anda' : 'TaniYa'}
                    </span>
                    <div className={`markdown-content animate-fade-up [overflow-wrap:anywhere] rounded-2xl border px-4 py-3.5 text-sm leading-relaxed shadow-md sm:text-[15px] ${message.role === 'user' ? 'rounded-tr-sm border-grass-light/40 bg-grass text-white' : 'rounded-tl-sm border-dirt-light bg-dirt-card text-sand-text'}`}>
                      {message.role === 'assistant' ? (
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {message.content}
                        </ReactMarkdown>
                      ) : (
                        <p className="m-0 whitespace-pre-wrap">{message.content}</p>
                      )}
                      {message.role === 'assistant' && message.toolUsed && (
                        <section
                          aria-label="Hasil tool"
                          className="mt-4 overflow-hidden rounded-xl border border-grass-bright/50 bg-[#1d2917] shadow-inner"
                        >
                          <div className="flex items-center justify-between gap-3 border-b border-grass-bright/20 bg-grass-dark/50 px-3.5 py-2.5">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-grass-bright/30 bg-grass-bright/10 text-grass-bright">
                                <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                  <rect x="4" y="3" width="16" height="18" rx="2" />
                                  <line x1="8" y1="7" x2="16" y2="7" />
                                  <line x1="8" y1="11" x2="8.01" y2="11" />
                                  <line x1="12" y1="11" x2="12.01" y2="11" />
                                  <line x1="16" y1="11" x2="16.01" y2="11" />
                                  <line x1="8" y1="15" x2="8.01" y2="15" />
                                  <line x1="12" y1="15" x2="12.01" y2="15" />
                                  <line x1="16" y1="15" x2="16.01" y2="15" />
                                  <line x1="8" y1="19" x2="8.01" y2="19" />
                                  <line x1="12" y1="19" x2="12.01" y2="19" />
                                  <line x1="16" y1="19" x2="16.01" y2="19" />
                                </svg>
                              </span>
                              <div className="min-w-0">
                                <p className="m-0 truncate text-xs font-bold text-white">
                                  {message.toolUsed === 'planting_plan' ? 'Kalkulator rencana tanam' : 'Alat bantu TaniYa'}
                                </p>
                                <p className="m-0 mt-0.5 text-[11px] text-sand-muted">Hasil perhitungan</p>
                              </div>
                            </div>
                            <span className="shrink-0 rounded-full border border-grass-bright/30 bg-grass-bright/10 px-2 py-1 text-[10px] font-semibold text-grass-highlight">
                              Selesai
                            </span>
                          </div>
                          {message.toolResult && (
                            <dl className="m-0 grid grid-cols-2 gap-px bg-grass-bright/10 text-xs sm:grid-cols-3">
                              {typeof message.toolResult.crop === 'string' && (
                                <div className="bg-[#1d2917] px-3.5 py-2.5">
                                  <dt className="text-[10px] text-sand-muted">Tanaman</dt>
                                  <dd className="m-0 mt-1 font-semibold capitalize text-sand-text">{message.toolResult.crop}</dd>
                                </div>
                              )}
                              {typeof message.toolResult.method === 'string' && (
                                <div className="bg-[#1d2917] px-3.5 py-2.5">
                                  <dt className="text-[10px] text-sand-muted">Metode</dt>
                                  <dd className="m-0 mt-1 font-semibold capitalize text-sand-text">{message.toolResult.method}</dd>
                                </div>
                              )}
                              {typeof message.toolResult.area_m2 === 'number' && (
                                <div className="bg-[#1d2917] px-3.5 py-2.5">
                                  <dt className="text-[10px] text-sand-muted">Luas lahan</dt>
                                  <dd className="m-0 mt-1 font-semibold text-sand-text">{message.toolResult.area_m2} m²</dd>
                                </div>
                              )}
                              {typeof message.toolResult.estimated_plants === 'number' && (
                                <div className="bg-[#1d2917] px-3.5 py-2.5">
                                  <dt className="text-[10px] text-sand-muted">Perkiraan tanaman</dt>
                                  <dd className="m-0 mt-1 font-semibold text-sand-text">±{message.toolResult.estimated_plants} tanaman</dd>
                                </div>
                              )}
                              {typeof message.toolResult.recommended_spacing_cm === 'number' && (
                                <div className="bg-[#1d2917] px-3.5 py-2.5">
                                  <dt className="text-[10px] text-sand-muted">Jarak tanam</dt>
                                  <dd className="m-0 mt-1 font-semibold text-sand-text">{message.toolResult.recommended_spacing_cm} cm</dd>
                                </div>
                              )}
                              {typeof message.toolResult.next_check === 'string' && (
                                <div className="bg-[#1d2917] px-3.5 py-2.5">
                                  <dt className="text-[10px] text-sand-muted">Pemeriksaan berikutnya</dt>
                                  <dd className="m-0 mt-1 font-semibold text-sand-text">{message.toolResult.next_check}</dd>
                                </div>
                              )}
                            </dl>
                          )}
                        </section>
                      )}
                      {message.role === 'assistant' && message.sources?.length > 0 && (
                        <details className="mt-3 flex items-end gap-2">
                          <summary
                            aria-label="Tampilkan sumber pengetahuan lokal"
                            className="order-2 ml-auto grid size-7 shrink-0 cursor-pointer list-none place-items-center rounded-full border border-dirt-light bg-dirt-input text-xs font-semibold text-sand-muted transition-colors hover:border-grass-bright hover:text-grass-highlight focus-visible:outline-2 focus-visible:outline-grass-bright"
                            title="Tampilkan sumber pengetahuan lokal"
                          >
                            <span aria-hidden="true">i</span>
                          </summary>
                          <div className="order-1 min-w-0 flex-1 text-left text-xs text-sand-muted">
                            <p className="mb-1 text-left font-semibold">Sumber pengetahuan lokal:</p>
                            <ul className="m-0 list-disc space-y-1 pl-4 text-left [overflow-wrap:anywhere]">
                              {message.sources.map((source) => (
                                <li className="leading-relaxed" key={source}>{source}</li>
                              ))}
                            </ul>
                          </div>
                        </details>
                      )}
                    </div>
                  </div>
                </article>
              ))}
              {isLoading && (
                <article className="flex items-start gap-[11px]">
                  <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border border-grass-highlight/50 bg-grass-bright text-dirt-card shadow">
                    <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" aria-hidden="true">
                      <path d="M12 20V10M12 14c-4.4 0-7-2.5-7-6.5 4.4 0 7 2.5 7 6.5ZM12 12c0-4 2.6-6.5 7-6.5 0 4-2.6 6.5-7 6.5Z" />
                    </svg>
                  </span>
                  <div>
                    <span className="mb-1.5 block text-xs font-semibold text-sand-muted">TaniYa</span>
                    <p className="m-0 flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-dirt-light bg-dirt-card px-4 py-3.5 shadow-md" aria-label="Asisten sedang mengetik">
                      <span className="size-2 animate-bounce-dot rounded-full bg-grass-bright" />
                      <span className="size-2 animate-bounce-dot rounded-full bg-grass-bright [animation-delay:200ms]" />
                      <span className="size-2 animate-bounce-dot rounded-full bg-grass-bright [animation-delay:400ms]" />
                    </p>
                  </div>
                </article>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>
        )}

        {error && (
          <p className="mx-auto mb-3 w-[min(100%-32px,672px)] rounded-lg border border-red-800 bg-red-950 px-3.5 py-[11px] text-[13px] text-red-200" role="alert">
            {error}
          </p>
        )}

<form
  className="mx-auto w-full max-w-2xl shrink-0 px-4 pb-5 pt-2 sm:px-0 sm:pb-7 drop-shadow-lg"
  onSubmit={handleSubmit}
>
  <label className="sr-only" htmlFor="chat-input">
    Message TaniYa
  </label>
  <div className="relative rounded-2xl border border-dirt-light bg-dirt-input shadow-xl transition-all duration-200 focus-within:border-grass-bright focus-within:ring-2 focus-within:ring-grass-bright/20">
    <div
      ref={composerScrollRef}
      className="chat-scrollbar max-h-[140px] min-h-[112px] w-full overflow-y-auto rounded-2xl"
      dir="rtl"
    >
      <textarea
        ref={textareaRef}
        className="min-h-[112px] w-full resize-none rounded-2xl bg-transparent px-4 pb-12 pt-3.5 text-sm leading-relaxed text-sand-text outline-none placeholder:text-sand-muted/60 sm:text-base [direction:ltr]"
        id="chat-input"
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Tanyakan seputar kebunmu..."
        rows={2}
        value={draft}
      />
    </div>
    <div className="absolute bottom-2.5 left-4 right-2.5 flex items-center justify-between">
      <span className="hidden text-[11px] text-sand-muted/60 sm:inline">
        Tekan <kbd className="rounded border border-dirt-light bg-dirt-card px-1.5 py-0.5 font-mono text-[10px] text-sand-muted">Enter</kbd> untuk mengirim
      </span>
      <button
        aria-label="Kirim pesan"
        className="flex size-9 items-center justify-center rounded-lg bg-grass-light text-dirt-card shadow-md transition-all duration-150 hover:bg-grass-bright active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
        disabled={!draft.trim() || isLoading}
        title="Kirim Pesan"
        type="submit"
      >
        <svg className="size-4 stroke-[2.5]" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
          <line x1="5" y1="12" x2="19" y2="12" />
          <polyline points="12 5 19 12 12 19" />
        </svg>
      </button>
    </div>
  </div>
</form>
      </section>
      </div>
    </main>
  )
}

export default App
