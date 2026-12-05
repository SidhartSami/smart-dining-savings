'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import {
  ArrowRight,
  ArrowUp,
  CreditCard,
  MapPin,
  Mic,
  Navigation,
  RotateCcw,
  SlidersHorizontal,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ThinkingOrb } from 'thinking-orbs';
import { brandName } from '../../src/dealicious-brand.js';
import { photoForPlace } from '../../src/karachi-photos.js';
import { CardArtwork } from '../karachi/card-artwork.jsx';
import { PhotoCredit, VenuePhoto } from '../karachi/venue-photo.jsx';
import { useSpeech } from './use-speech.js';
import './dining-chatbot.css';

const BYOK_STORAGE = 'smart-dining.byok.v1';

const STATUS_COPY = {
  breathing: 'Ready for Karachi dining questions',
  listening: 'Listening to your request',
  searching: 'Checking nearby Karachi offers',
  solving: 'Comparing card discounts',
  composing: 'Writing recommendations',
  weaving: 'Reading reply aloud',
};

function loadStoredByok() {
  if (typeof window === 'undefined') return { apiKey: '', baseUrl: '', model: '' };
  try {
    const parsed = JSON.parse(sessionStorage.getItem(BYOK_STORAGE) ?? '{}');
    return {
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : '',
      model: typeof parsed.model === 'string' ? parsed.model : '',
    };
  } catch {
    return { apiKey: '', baseUrl: '', model: '' };
  }
}

function parseSseBuffer(buffer, onEvent) {
  const blocks = buffer.split('\n\n');
  const remainder = blocks.pop() ?? '';
  for (const block of blocks) {
    let eventName = 'message';
    const dataLines = [];
    for (const rawLine of block.split('\n')) {
      const line = rawLine.trimEnd();
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }
    if (!dataLines.length) continue;
    try {
      onEvent(eventName, JSON.parse(dataLines.join('\n')));
    } catch {
      // Ignore malformed SSE fragment.
    }
  }
  return remainder;
}

export default function DiningChatbot({
  savedCardIds = [],
  cards = [],
  location = null,
  date,
  inShell = false,
  initialPrompt = '',
  onConsumeInitialPrompt,
  autoStartVoice = false,
  onConsumeAutoStartVoice,
  onOpenPlace,
  onOpenCards,
}) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [phase, setPhase] = useState('idle');
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [byokOpen, setByokOpen] = useState(false);
  const [byok, setByok] = useState({ apiKey: '', baseUrl: '', model: '' });
  const [draftByok, setDraftByok] = useState({ apiKey: '', baseUrl: '', model: '' });

  const abortRef = useRef(null);
  const streamEndRef = useRef(null);
  const textareaRef = useRef(null);
  const autoSpeakNextRef = useRef(false);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const speech = useSpeech();

  useEffect(() => {
    const stored = loadStoredByok();
    setByok(stored);
    setDraftByok(stored);
  }, []);

  useEffect(() => {
    streamEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, phase]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const orbState = useMemo(() => {
    if (speech.listening) return 'listening';
    if (phase === 'searching') return 'searching';
    if (phase === 'solving') return 'solving';
    if (phase === 'composing') return 'composing';
    if (speech.isSpeaking) return 'weaving';
    return 'breathing';
  }, [speech.listening, speech.isSpeaking, phase]);

  const cardsById = useMemo(() => new Map(cards.map((card) => [card.id, card])), [cards]);
  const savedCards = useMemo(() => new Set(savedCardIds), [savedCardIds]);
  const savedCardSummary = useMemo(() => {
    if (!savedCardIds.length) return 'No cards saved yet';
    const names = savedCardIds
      .map((id) => cardsById.get(id))
      .filter(Boolean)
      .slice(0, 2)
      .map((c) => `${c.bank} ${c.name}`);
    if (!names.length) return `${savedCardIds.length} cards saved`;
    const extra = savedCardIds.length - names.length;
    return extra > 0 ? `${names.join(', ')} and ${extra} more` : names.join(', ');
  }, [savedCardIds, cardsById]);

  const quickPrompts = useMemo(() => {
    if (savedCardIds.length > 0) {
      return [
        'Best dining discounts near me for my saved cards',
        'Cafes in Clifton or DHA with card offers today',
        'Dinner spots offering 30% off or more nearby',
      ];
    }
    return [
      'Top Karachi restaurants with 30% off or more nearby',
      'Cafes in Clifton or DHA with bank card discounts',
      'Best dinner deals in Boat Basin or PECHS tonight',
    ];
  }, [savedCardIds.length]);

  const sendMessage = useCallback(
    async (rawText, { fromVoice = false } = {}) => {
      const text = String(rawText ?? '').trim();
      if (!text || phase !== 'idle') return;

      speech.stopSpeaking();
      speech.clearSpeechError();
      autoSpeakNextRef.current = fromVoice || autoSpeak;

      const userMsg = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: text,
      };
      const assistantId = `a-${Date.now() + 1}`;
      const assistantPlaceholder = {
        id: assistantId,
        role: 'assistant',
        content: '',
        recommendations: [],
        notice: null,
        pending: true,
      };

      const historyPayload = [...messagesRef.current, userMsg]
        .slice(-16)
        .map(({ role, content }) => ({ role, content }));

      setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);
      setInput('');
      setPhase('searching');

      const controller = new AbortController();
      abortRef.current = controller;

      const headers = { 'Content-Type': 'application/json' };
      if (byok.apiKey.trim()) headers['x-byok-api-key'] = byok.apiKey.trim();
      if (byok.baseUrl.trim()) headers['x-byok-base-url'] = byok.baseUrl.trim();
      if (byok.model.trim()) headers['x-byok-model'] = byok.model.trim();

      let finalReply = '';

      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers,
          signal: controller.signal,
          body: JSON.stringify({
            messages: historyPayload,
            savedCardIds,
            ...(location ? { location: { lat: location.lat, lon: location.lon } } : {}),
            ...(date ? { date } : {}),
            stream: true,
          }),
        });

        if (!response.ok || !response.body) {
          let errText = 'Could not reach the dining assistant right now.';
          try {
            const errJson = await response.json();
            if (errJson?.error) errText = errJson.error;
          } catch {}
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, content: errText, pending: false, notice: 'Try again in a moment.' }
                : m,
            ),
          );
          setPhase('idle');
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          buffer = parseSseBuffer(buffer, (eventName, payload) => {
            if (eventName === 'meta' && Array.isArray(payload?.recommendations)) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, recommendations: payload.recommendations } : m,
                ),
              );
            } else if (eventName === 'state' && payload?.phase) {
              setPhase(payload.phase === 'solving' ? 'solving' : 'composing');
            } else if (eventName === 'delta' && typeof payload?.text === 'string') {
              finalReply += payload.text;
              setPhase('composing');
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, content: `${m.content}${payload.text}` } : m,
                ),
              );
            } else if (eventName === 'done') {
              finalReply = typeof payload?.reply === 'string' && payload.reply ? payload.reply : finalReply;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        content: finalReply || m.content,
                        recommendations: Array.isArray(payload?.recommendations)
                          ? payload.recommendations
                          : m.recommendations,
                        notice: payload?.notice ?? null,
                        pending: false,
                      }
                    : m,
                ),
              );
            }
          });
        }

        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, pending: false } : m)),
        );

        if (autoSpeakNextRef.current && finalReply.trim() && speech.ttsSupported) {
          speech.speak(finalReply, assistantId);
        }
      } catch (error) {
        if (error?.name === 'AbortError') {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: m.content || 'Response stopped.',
                    pending: false,
                  }
                : m,
            ),
          );
        } else {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: 'Connection interrupted while checking offers. Try sending your request again.',
                    pending: false,
                  }
                : m,
            ),
          );
        }
      } finally {
        abortRef.current = null;
        setPhase('idle');
      }
    },
    [phase, autoSpeak, byok, savedCardIds, location, date, speech],
  );

  useEffect(() => {
    const prompt = String(initialPrompt ?? '').trim();
    if (!prompt || phase !== 'idle') return;
    onConsumeInitialPrompt?.();
    sendMessage(prompt);
  }, [initialPrompt, phase, onConsumeInitialPrompt, sendMessage]);

  useEffect(() => {
    if (!autoStartVoice || phase !== 'idle' || speech.listening) return;
    onConsumeAutoStartVoice?.();
    if (speech.sttSupported) {
      speech.startListening({
        onTranscript: (text) => setInput(text),
        onFinal: (finalText) => {
          setInput(finalText);
          sendMessage(finalText, { fromVoice: true });
        },
      });
    } else {
      textareaRef.current?.focus();
    }
  }, [autoStartVoice, phase, speech, onConsumeAutoStartVoice, sendMessage]);

  function handleStopStream() {
    abortRef.current?.abort();
  }

  function handleMicToggle() {
    if (speech.listening) {
      speech.stopListening();
      return;
    }
    speech.startListening({
      onTranscript: (text) => setInput(text),
      onFinal: (finalText) => {
        setInput(finalText);
        sendMessage(finalText, { fromVoice: true });
      },
    });
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (phase !== 'idle') {
      handleStopStream();
      return;
    }
    sendMessage(input);
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (phase === 'idle' && input.trim()) {
        sendMessage(input);
      }
    }
  }

  function handleReset() {
    abortRef.current?.abort();
    speech.stopSpeaking();
    speech.stopListening();
    setMessages([]);
    setInput('');
    setPhase('idle');
  }

  function handleSaveByok(event) {
    event.preventDefault();
    const cleaned = {
      apiKey: draftByok.apiKey.trim(),
      baseUrl: draftByok.baseUrl.trim(),
      model: draftByok.model.trim(),
    };
    setByok(cleaned);
    try {
      sessionStorage.setItem(BYOK_STORAGE, JSON.stringify(cleaned));
    } catch {}
    setByokOpen(false);
  }

  function handleClearByok() {
    const empty = { apiKey: '', baseUrl: '', model: '' };
    setByok(empty);
    setDraftByok(empty);
    try {
      sessionStorage.removeItem(BYOK_STORAGE);
    } catch {}
    setByokOpen(false);
  }

  const busy = phase !== 'idle';
  const hasCustomByok = Boolean(byok.apiKey || byok.baseUrl || byok.model);

  return (
    <section
      className={`sd-chat ${inShell ? 'sd-chat--in-shell' : 'sd-chat--standalone'}`}
      aria-label="Dining assistant"
    >
      <header className="sd-chat-header">
        <div className="sd-chat-status">
          <div className="sd-chat-orb-badge" aria-hidden="true">
            <ThinkingOrb state={orbState} size={20} theme="light" />
          </div>
          <div className="sd-chat-status-copy">
            <span className="sd-chat-title">Dining concierge</span>
            <span className="sd-chat-state-label" role="status" aria-live="polite">
              {STATUS_COPY[orbState]}
            </span>
          </div>
        </div>

        <div className="sd-chat-toolbar">
          {speech.ttsSupported && (
            <button
              type="button"
              className="sd-icon-btn"
              aria-pressed={autoSpeak}
              aria-label={autoSpeak ? 'Turn off spoken replies' : 'Turn on spoken replies'}
              onClick={() => {
                if (autoSpeak) speech.stopSpeaking();
                setAutoSpeak((v) => !v);
              }}
            >
              {autoSpeak ? <Volume2 size={16} strokeWidth={1.65} /> : <VolumeX size={16} strokeWidth={1.65} />}
              <span>Voice</span>
            </button>
          )}

          <button
            type="button"
            className="sd-icon-btn"
            aria-pressed={byokOpen || hasCustomByok}
            aria-label="Model provider settings"
            onClick={() => setByokOpen((v) => !v)}
          >
            <SlidersHorizontal size={16} strokeWidth={1.65} />
          </button>

          {messages.length > 0 && (
            <button
              type="button"
              className="sd-icon-btn"
              aria-label="Start a new conversation"
              onClick={handleReset}
            >
              <RotateCcw size={16} strokeWidth={1.65} />
            </button>
          )}
        </div>

        {byokOpen && (
          <form className="sd-byok-popover" onSubmit={handleSaveByok}>
            <div className="sd-byok-head">
              <h3>Model settings</h3>
              <button
                type="button"
                className="sd-icon-btn"
                aria-label="Close model settings"
                onClick={() => setByokOpen(false)}
              >
                <X size={16} strokeWidth={1.65} />
              </button>
            </div>
            <p className="sd-byok-note">
              Leave blank to use the configured MiMo Flash provider. Overrides stay in this browser tab only.
            </p>
            <label className="sd-byok-field">
              Base URL
              <input
                type="url"
                placeholder="https://token-plan-sgp.xiaomimimo.com/anthropic"
                value={draftByok.baseUrl}
                onChange={(e) => setDraftByok((d) => ({ ...d, baseUrl: e.target.value }))}
              />
            </label>
            <label className="sd-byok-field">
              Model name
              <input
                type="text"
                placeholder="mimo-v2.6-flash"
                value={draftByok.model}
                onChange={(e) => setDraftByok((d) => ({ ...d, model: e.target.value }))}
              />
            </label>
            <label className="sd-byok-field">
              API key
              <input
                type="password"
                autoComplete="off"
                placeholder="Optional custom Anthropic compatible key"
                value={draftByok.apiKey}
                onChange={(e) => setDraftByok((d) => ({ ...d, apiKey: e.target.value }))}
              />
            </label>
            <div className="sd-byok-actions">
              {hasCustomByok && (
                <button type="button" className="button outline small" onClick={handleClearByok}>
                  Reset
                </button>
              )}
              <button type="submit" className="button small">
                Save
              </button>
            </div>
          </form>
        )}
      </header>

      <div className="sd-chat-stream">
        {messages.length === 0 ? (
          <div className="sd-chat-empty">
            <div className="sd-chat-empty-orb">
              <ThinkingOrb state={orbState} size={64} theme="light" />
            </div>
            <h2>Ask about Karachi dining offers</h2>
            <p>
              Speak or type what you feel like eating. Replies use verified Karachi bank deals matched to your cards and nearby distance.
            </p>
            <div className="sd-chat-prompts">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="sd-prompt-chip"
                  onClick={() => sendMessage(prompt)}
                >
                  <span>{prompt}</span>
                  <ArrowRight size={16} strokeWidth={1.65} aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="sd-msg-list">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isThisSpeaking = speech.speakingId === msg.id;
              return (
                <article
                  key={msg.id}
                  className={`sd-msg ${isUser ? 'sd-msg--user' : 'sd-msg--assistant'}`}
                >
                  {!isUser && (
                    <div className="sd-msg-head">
                      <span className="sd-msg-author">
                        {msg.pending && (
                          <ThinkingOrb
                            state={phase === 'solving' ? 'solving' : phase === 'composing' ? 'composing' : 'searching'}
                            size={20}
                            theme="light"
                          />
                        )}
                        <span>
                          {msg.pending
                            ? phase === 'solving'
                              ? 'Comparing offers'
                              : phase === 'composing'
                                ? 'Replying'
                                : 'Searching Karachi deals'
                            : brandName}
                        </span>
                      </span>

                      {!msg.pending && msg.content && speech.ttsSupported && (
                        <div className="sd-msg-actions">
                          <button
                            type="button"
                            className="sd-speak-btn"
                            aria-pressed={isThisSpeaking}
                            onClick={() => speech.speak(msg.content, msg.id)}
                          >
                            {isThisSpeaking ? (
                              <>
                                <Square size={12} strokeWidth={1.75} aria-hidden="true" />
                                <span>Stop</span>
                              </>
                            ) : (
                              <>
                                <Volume2 size={14} strokeWidth={1.65} aria-hidden="true" />
                                <span>Listen</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {(msg.content || !msg.pending) && (
                    <div className="sd-msg-bubble">
                      {isUser ? msg.content : (
                        <Markdown skipHtml disallowedElements={['img']}>
                          {msg.content || 'Checking verified offers.'}
                        </Markdown>
                      )}
                    </div>
                  )}

                  {msg.notice && <p className="sd-msg-notice">{msg.notice}</p>}

                  {!isUser && msg.recommendations?.length > 0 && (
                    <div className="sd-rec-grid">
                      {msg.recommendations.slice(0, 4).map((rec) => {
                        const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${rec.lat},${rec.lon}`;
                        const photo = photoForPlace(rec);
                        const eligibleCards = rec.bestOfferCardIds ?? [];
                        const featuredCard = cardsById.get(eligibleCards.find((id) => savedCards.has(id)) ?? eligibleCards[0]);
                        const cardMatches = featuredCard && savedCards.has(featuredCard.id);
                        return (
                          <div className="sd-rec-card" key={rec.id}>
                            <VenuePhoto photo={photo} className="sd-rec-thumb" sizes="76px" />
                            <div className="sd-rec-content">
                              <div className="sd-rec-top">
                                <span className="sd-rec-name">{rec.name}</span>
                                {rec.bestDiscount ? (
                                  <span className="sd-rec-rate">{rec.bestDiscount}% off</span>
                                ) : null}
                              </div>
                              <div className="sd-rec-meta">
                                {Number(rec.distance).toFixed(1)} km
                                {rec.area ? ` · ${rec.area}` : ''}
                                {rec.bestOfferCap ? ` · Cap Rs. ${Number(rec.bestOfferCap).toLocaleString('en-PK')}` : ''}
                              </div>
                              {featuredCard ? (
                                <span className={`sd-rec-eligible-card${cardMatches ? ' sd-rec-card-match' : ''}`}>
                                  <CardArtwork card={featuredCard} />
                                  <span>{cardMatches ? 'Matches ' : ''}{featuredCard.bank} · {featuredCard.name}</span>
                                </span>
                              ) : rec.bestOfferIssuer ? (
                                <div className="sd-rec-meta">{rec.bestOfferIssuer}</div>
                              ) : null}
                              <div className="sd-rec-links">
                                {onOpenPlace && (
                                  <button
                                    type="button"
                                    className="sd-rec-action"
                                    onClick={() => onOpenPlace(rec.id)}
                                  >
                                    <MapPin size={13} strokeWidth={1.8} aria-hidden="true" />
                                    <span>Details</span>
                                  </button>
                                )}
                                <a
                                  className="sd-rec-action"
                                  href={directionsUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <Navigation size={13} strokeWidth={1.8} aria-hidden="true" />
                                  <span>Directions</span>
                                </a>
                              </div>
                            </div>
                            <div className="sd-rec-photo-credit"><PhotoCredit photo={photo} /></div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}
            <div ref={streamEndRef} />
          </div>
        )}
      </div>

      <div className="sd-chat-composer-wrap">
        <div className="sd-chat-composer-inner">
          {speech.speechError && (
            <div className="sd-speech-alert" role="alert">
              <span>{speech.speechError}</span>
              <button
                type="button"
                className="sd-icon-btn"
                aria-label="Dismiss voice error"
                onClick={speech.clearSpeechError}
              >
                <X size={14} strokeWidth={1.65} />
              </button>
            </div>
          )}

          {speech.listening && (
            <div className="sd-speech-live" role="status" aria-live="polite">
              <ThinkingOrb state="listening" size={20} theme="light" />
              <span>{speech.interim || 'Listening now. Speak your dining request.'}</span>
            </div>
          )}

          <form className="sd-composer" onSubmit={handleSubmit}>
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask for deals nearby, cuisines, or card discounts"
              aria-label="Dining assistant message"
              enterKeyHint="send"
              disabled={busy}
            />

            {speech.sttSupported && (
              <button
                type="button"
                className={`sd-composer-btn ${speech.listening ? 'sd-composer-btn--mic-active' : ''}`}
                aria-label={speech.listening ? 'Stop voice input' : 'Speak your request'}
                aria-pressed={speech.listening}
                disabled={busy}
                onClick={handleMicToggle}
              >
                {speech.listening ? <Square size={16} strokeWidth={1.75} /> : <Mic size={18} strokeWidth={1.65} />}
              </button>
            )}

            <button
              type="submit"
              className="sd-composer-btn sd-composer-btn--send"
              aria-label={busy ? 'Stop response' : 'Send message'}
              disabled={!busy && !input.trim()}
            >
              {busy ? <Square size={15} strokeWidth={1.8} /> : <ArrowUp size={18} strokeWidth={1.75} />}
            </button>
          </form>

          <div className="sd-chat-context-bar">
            <span>{savedCardSummary}</span>
            {onOpenCards && (
              <button type="button" onClick={onOpenCards}>
                {savedCardIds.length ? 'Edit cards' : 'Add cards'}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
