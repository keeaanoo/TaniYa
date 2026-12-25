import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

const suggestions = [
  'Bagaimana cara memulai kebun sayur dari nol di halaman rumah?',
  'Tanaman apa yang cocok ditanam di balkon yang terkena sinar matahari penuh?',
  'Sayuran apa yang paling mudah dirawat untuk pemula?',
]

function App() {
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const messagesEndRef = useRef(null)
  const textareaRef = useRef(null)
  const composerScrollRef = useRef(null)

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

  async function sendMessage(text) {
    const content = text.trim()
    if (!content || isLoading) return

    const nextMessages = [...messages, { role: 'user', content }]
    setMessages(nextMessages)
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

      setMessages([
        ...nextMessages,
        {
          role: 'assistant',
          content: data.reply,
          sources: Array.isArray(data.sources) ? data.sources : [],
          toolUsed: data.tool_used || null,
        },
      ])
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
    setMessages([])
    setDraft('')
    setError('')
  }

  return (
    <main className="minecraft-dirt-bg flex h-dvh flex-col overflow-hidden text-sand-text selection:bg-grass-bright selection:text-dirt-card">
      <header className="relative z-20 shrink-0 select-none">
        <div className="flex h-16 items-center justify-between border-grass-dark bg-grass px-5 shadow-md sm:px-8">
          <button
            className="group flex items-center gap-3 focus:outline-none"
            onClick={startNewChat}
            title="Kembali ke Beranda TaniYa"
            type="button"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-fulltext-dirt-card shadow-inner transition-transform duration-200 group-hover:scale-105">
              <svg className="size-8 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M7 20h10" />
                <path d="M10 20c5.5-2.5.8-6.4 3-10" />
                <path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z" />
                <path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z" />
              </svg>
            </span>
            <span className="flex items-center gap-2">
              <span className="text-3xl font-bold tracking-tight text-white drop-shadow-sm">TaniYa</span>
              {/* <span className="hidden rounded border border-grass-light/30 bg-grass-dark/80 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-grass-highlight sm:inline-block">
                Kebun AI
              </span> */}
            </span>
          </button>
        {messages.length > 0 && (
          <button
            className="flex items-center gap-2 rounded-lg border border-grass-light/30 bg-grass-dark/80 px-3.5 py-2 text-xs font-medium text-white transition-all duration-150 hover:bg-grass-dark active:scale-95 sm:text-sm"
            onClick={startNewChat}
            title="Mulai Obrolan Baru"
            type="button"
          >
            <svg className="size-4 text-grass-bright" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            <span className='font-bold'>Obrolan Baru</span>
          </button>
        )}
        </div>
        <div className="grass-edge-overlay drop-shadow-sm" aria-hidden="true" />
      </header>

      <section className="flex min-h-0 w-full flex-1 flex-col pt-6">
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
                      {message.role === 'assistant' && (message.sources?.length > 0 || message.toolUsed) && (
                        <div className="mt-3 border-t border-dirt-light/70 pt-3 text-xs text-sand-muted">
                          {message.toolUsed && (
                            <p className="mb-1 font-semibold text-grass-bright">Tool digunakan: Kalkulator rencana tanam</p>
                          )}
                          {message.sources?.length > 0 && (
                            <>
                              <p className="mb-1 font-semibold">Sumber pengetahuan lokal:</p>
                              <ul className="m-0 list-disc pl-4">
                                {message.sources.map((source) => (
                                  <li key={source}>{source}</li>
                                ))}
                              </ul>
                            </>
                          )}
                        </div>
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
    </main>
  )
}

export default App
