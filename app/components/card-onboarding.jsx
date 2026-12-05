'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Plus,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  Tag,
  Upload,
  X,
} from 'lucide-react';
import { ThinkingOrb } from 'thinking-orbs';
import { cardArtworkPath } from '../../src/card-artwork.js';
import './card-onboarding.css';

const BYOK_STORAGE = 'smart-dining.byok.v1';

function readByokHeaders() {
  if (typeof window === 'undefined') return {};
  try {
    const stored = JSON.parse(sessionStorage.getItem(BYOK_STORAGE) ?? '{}');
    const headers = {};
    if (stored.apiKey?.trim()) headers['x-byok-api-key'] = stored.apiKey.trim();
    if (stored.baseUrl?.trim()) headers['x-byok-base-url'] = stored.baseUrl.trim();
    if (stored.model?.trim()) headers['x-byok-model'] = stored.model.trim();
    return headers;
  } catch {
    return {};
  }
}

function compressCardPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format. Choose a JPG, PNG, or WebP photo.'));
      img.onload = () => {
        const maxDim = 1400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ previewUrl: dataUrl, mediaType: file.type || 'image/jpeg', imageBase64: dataUrl });
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.84);
        resolve({
          previewUrl: compressed,
          mediaType: 'image/jpeg',
          imageBase64: compressed,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export default function CardOnboarding({
  cards = [],
  savedCardIds = [],
  mode = 'page',
  onCardsSaved,
  onComplete,
  onClose,
}) {
  const [stage, setStage] = useState('upload');
  const [dragging, setDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [detected, setDetected] = useState([]);
  const [unmatched, setUnmatched] = useState([]);
  const [selectedIds, setSelectedIds] = useState(savedCardIds);
  const [savedToAccount, setSavedToAccount] = useState(false);
  const [saving, setSaving] = useState(false);
  const [manualQuery, setManualQuery] = useState('');

  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const persistProfileCards = useCallback(
    async (nextIds) => {
      const uniqueIds = [...new Set(nextIds)];
      setSelectedIds(uniqueIds);
      onCardsSaved?.(uniqueIds);
      setSaving(true);
      try {
        const response = await fetch('/api/profile/cards', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cardIds: uniqueIds, merge: false }),
        });
        if (response.ok) {
          const data = await response.json();
          if (data?.savedToAccount) setSavedToAccount(true);
        }
      } catch {
        // Local device profile remains synced.
      } finally {
        setSaving(false);
      }
    },
    [onCardsSaved],
  );

  const processFile = useCallback(
    async (file) => {
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        setError('Choose a photo in JPG, PNG, or WebP format.');
        return;
      }

      setError('');
      setStage('scanning');

      try {
        const { previewUrl: preview, mediaType, imageBase64 } = await compressCardPhoto(file);
        setPreviewUrl(preview);

        const response = await fetch('/api/onboarding/detect-cards', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...readByokHeaders(),
          },
          body: JSON.stringify({
            imageBase64,
            mediaType,
            autoSave: true,
          }),
        });

        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          setError(payload?.error || 'Could not analyze this photo right now. Retry or search your cards below.');
          setStage('upload');
          return;
        }

        const matchedList = Array.isArray(payload.matched) ? payload.matched : [];
        const unmatchedList = Array.isArray(payload.unmatched) ? payload.unmatched : [];
        setDetected(matchedList);
        setUnmatched(unmatchedList);
        setSavedToAccount(Boolean(payload.savedToAccount));

        if (matchedList.length > 0) {
          const merged = [...new Set([...savedCardIds, ...matchedList.map((item) => item.cardId)])];
          setSelectedIds(merged);
          onCardsSaved?.(merged);
        }
        setStage('review');
      } catch (err) {
        setError(err?.message || 'Upload failed. Try another photo of your cards.');
        setStage('upload');
      }
    },
    [savedCardIds, onCardsSaved],
  );

  function handleFileChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) processFile(file);
  }

  function handleDrop(event) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) processFile(file);
  }

  function toggleCard(cardId) {
    const next = selectedIds.includes(cardId)
      ? selectedIds.filter((id) => id !== cardId)
      : [...selectedIds, cardId];
    persistProfileCards(next);
  }

  const manualMatches = useMemo(() => {
    const q = manualQuery.trim().toLowerCase();
    if (!q) return [];
    const words = q.split(/\s+/);
    return cards
      .filter((card) => words.every((word) => `${card.bank} ${card.name}`.toLowerCase().includes(word)))
      .slice(0, 8);
  }, [cards, manualQuery]);

  const cardById = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const activeStep = stage === 'upload' ? 1 : stage === 'scanning' ? 2 : 3;

  const content = (
    <div className={`sd-onboard ${mode === 'page' ? 'sd-onboard--page' : ''}`}>
      <header className="sd-onboard-hero">
        <div className="sd-onboard-hero-top">
          <span className="sd-onboard-hero-badge">Card scanner</span>
          {onClose && (
            <button
              type="button"
              className="sd-onboard-close"
              aria-label="Close card scanner"
              onClick={onClose}
            >
              <X size={18} strokeWidth={2} />
            </button>
          )}
        </div>

        <div className="sd-onboard-hero-copy">
          <h2>Match your bank cards</h2>
          <p>Snap one photo of your cards and we automatically rank your highest Karachi dining discounts.</p>
        </div>

        <div className="sd-stepper" aria-label="Onboarding steps">
          <div className={`sd-step ${activeStep === 1 ? 'sd-step--active' : ''}`}>
            <span className="sd-step-circle" aria-hidden="true">
              <Camera size={20} strokeWidth={1.9} />
            </span>
            <span>Snap card photo</span>
          </div>
          <ChevronRight size={16} strokeWidth={2.2} className="sd-step-arrow" aria-hidden="true" />
          <div className={`sd-step ${activeStep === 2 ? 'sd-step--active' : ''}`}>
            <span className="sd-step-circle" aria-hidden="true">
              <ScanLine size={20} strokeWidth={1.9} />
            </span>
            <span>Detect card tier</span>
          </div>
          <ChevronRight size={16} strokeWidth={2.2} className="sd-step-arrow" aria-hidden="true" />
          <div className={`sd-step ${activeStep === 3 ? 'sd-step--active' : ''}`}>
            <span className="sd-step-circle" aria-hidden="true">
              <Tag size={20} strokeWidth={1.9} />
            </span>
            <span>See nearby deals</span>
          </div>
        </div>
      </header>

      <div className="sd-onboard-body">
        {error && (
          <p className="sd-onboard-error" role="alert">
            {error}
          </p>
        )}

        {stage === 'upload' && (
          <>
            <h3 className="sd-onboard-section-title">Upload or capture a photo</h3>
            <div
              className={`sd-dropzone ${dragging ? 'sd-dropzone--dragging' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
            >
              <div className="sd-dropzone-icon" aria-hidden="true">
                <Camera size={24} strokeWidth={1.8} />
              </div>
              <div className="sd-dropzone-title">Add your debit or credit cards</div>
              <p className="sd-dropzone-sub">
                Place one or several cards side by side in bright light. You may cover card numbers.
              </p>
              <div className="sd-dropzone-actions">
                <button
                  type="button"
                  className="button"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={16} strokeWidth={1.9} aria-hidden="true" />
                  <span>Choose photo</span>
                </button>
                <button
                  type="button"
                  className="button dark"
                  onClick={() => cameraInputRef.current?.click()}
                >
                  <Camera size={16} strokeWidth={1.9} aria-hidden="true" />
                  <span>Take photo</span>
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={handleFileChange}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                hidden
                onChange={handleFileChange}
              />
            </div>

            <div className="sd-privacy-note">
              <ShieldCheck size={16} strokeWidth={1.9} aria-hidden="true" />
              <span>
                Only the bank and card product name are saved to your profile. Card numbers, expiry dates, and photos are never stored.
              </span>
            </div>
          </>
        )}

        {stage === 'scanning' && (
          <div className="sd-scan-stage" role="status" aria-live="polite">
            {previewUrl && (
              <img className="sd-scan-preview" src={previewUrl} alt="Uploaded card photo preview" />
            )}
            <div className="sd-scan-status">
              <ThinkingOrb state="shaping" size={64} theme="light" />
              <strong>Detecting your cards</strong>
              <span>Reading bank names and card tiers to match Karachi offers.</span>
            </div>
          </div>
        )}

        {stage === 'review' && (
          <>
            <h3 className="sd-onboard-section-title">Choose the cards to keep</h3>

            {detected.length > 0 ? (
              <div className="sd-detected-banner" role="status">
                <span className="sd-detected-banner-left">
                  <CheckCircle2 size={18} strokeWidth={1.9} aria-hidden="true" />
                  <span>
                    {detected.length === 1
                      ? '1 card detected and saved'
                      : `${detected.length} cards detected and saved`}
                  </span>
                </span>
                {savedToAccount && <span className="subtle">Account synced</span>}
              </div>
            ) : (
              <p className="sd-onboard-error">
                No matching Pakistani bank cards were recognized in that photo. Try a clearer photo or search by bank name below.
              </p>
            )}

            {detected.length > 0 && (
              <div className="sd-detected-list">
                {detected.map((item) => {
                  const isSelected = selectedIds.includes(item.cardId);
                  const artPath = cardArtworkPath(item.cardId);
                  return (
                    <button
                      key={item.cardId}
                      type="button"
                      className="sd-detected-ticket"
                      aria-pressed={isSelected}
                      onClick={() => toggleCard(item.cardId)}
                    >
                      <span className="sd-detected-stub" aria-hidden="true">
                        <span>{Math.round((item.confidence ?? 0.9) * 100)}%</span>
                      </span>
                      <span className="sd-detected-main">
                        <span className="sd-detected-thumb" aria-hidden="true">
                          {artPath ? (
                            <img
                              src={artPath}
                              alt=""
                              onError={(e) => {
                                e.currentTarget.hidden = true;
                              }}
                            />
                          ) : (
                            <CreditCard size={18} />
                          )}
                        </span>
                        <span className="sd-detected-meta">
                          <span className="sd-detected-bank">{item.bank}</span>
                          <span className="sd-detected-name">{item.name}</span>
                        </span>
                      </span>
                      <span className="sd-detected-radio-wrap">
                        <span
                          className={`sd-detected-radio ${isSelected ? 'sd-detected-radio--active' : ''}`}
                        >
                          {isSelected && <Check size={14} strokeWidth={2.5} aria-hidden="true" />}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {unmatched.length > 0 && (
              <div className="sd-unmatched-box">
                <strong>Seen in photo without an exact catalog match</strong>
                <span>
                  {unmatched
                    .map((item) => [item.bank, item.productName || item.rawLabel].filter(Boolean).join(' '))
                    .join(', ')}
                </span>
              </div>
            )}
          </>
        )}

        <div className="sd-manual-add">
          <label htmlFor="sd-manual-card-search">Or add a card by name</label>
          <input
            id="sd-manual-card-search"
            type="search"
            placeholder="Search Meezan, HabibMetro, UBL, Askari, BankIslami"
            value={manualQuery}
            onChange={(e) => setManualQuery(e.target.value)}
          />
          {manualMatches.length > 0 && (
            <div className="sd-manual-results">
              {manualMatches.map((card) => {
                const added = selectedIds.includes(card.id);
                return (
                  <button
                    key={card.id}
                    type="button"
                    className="sd-manual-row"
                    aria-pressed={added}
                    onClick={() => toggleCard(card.id)}
                  >
                    <span>
                      <strong>{card.bank}</strong> {card.name}
                    </span>
                    {added ? (
                      <Check size={16} strokeWidth={2.2} aria-hidden="true" />
                    ) : (
                      <Plus size={16} strokeWidth={2} aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <footer className="sd-onboard-footer">
          <div className="sd-onboard-footer-meta">
            <span className="subtle tabular">
              {saving
                ? 'Saving profile'
                : `${selectedIds.filter((id) => cardById.has(id) || selectedIds.includes(id)).length} ${selectedIds.length === 1 ? 'card' : 'cards'} in profile`}
            </span>
            {stage === 'review' && (
              <button
                type="button"
                className="button outline small"
                onClick={() => {
                  setStage('upload');
                  setError('');
                }}
              >
                <RefreshCw size={14} strokeWidth={1.8} aria-hidden="true" />
                <span>Scan another</span>
              </button>
            )}
          </div>

          <button
            type="button"
            className={`sd-onboard-cta ${selectedIds.length > 0 ? '' : 'sd-onboard-cta--muted'}`}
            onClick={() => {
              onComplete?.(selectedIds);
              onClose?.();
            }}
          >
            {selectedIds.length > 0 ? 'Lock my cards and see offers' : 'Browse Karachi offers'}
          </button>
        </footer>
      </div>
    </div>
  );

  if (mode === 'modal') {
    return (
      <div
        className="sd-onboard-sheet-backdrop"
        role="dialog"
        aria-modal="true"
        aria-label="Scan your bank cards"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose?.();
        }}
      >
        <div className="sd-onboard-sheet">{content}</div>
      </div>
    );
  }

  return content;
}
