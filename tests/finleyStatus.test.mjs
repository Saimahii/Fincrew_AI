import test from 'node:test';
import assert from 'node:assert/strict';

import { deriveFinleyStatus, deriveFallbackBanner } from '../src/utils/finleyStatus.js';

test('deriveFinleyStatus produces explicit listening, thinking, speaking, and ready states', () => {
  assert.deepEqual(deriveFinleyStatus({ isListening: true, isThinking: false, isSpeaking: false }), {
    state: 'listening',
    label: 'Listening',
    tone: 'rose',
  });
  assert.deepEqual(deriveFinleyStatus({ isListening: false, isThinking: true, isSpeaking: false }), {
    state: 'thinking',
    label: 'Thinking',
    tone: 'cyan',
  });
  assert.deepEqual(deriveFinleyStatus({ isListening: false, isThinking: false, isSpeaking: true }), {
    state: 'speaking',
    label: 'Speaking',
    tone: 'amber',
  });
  assert.deepEqual(deriveFinleyStatus({ isListening: false, isThinking: false, isSpeaking: false }), {
    state: 'ready',
    label: 'Ready',
    tone: 'emerald',
  });
});

test('deriveFallbackBanner shows banner when offline, missing key, or Gemini fallback triggered, and hides when Gemini is active', () => {
  // Offline backend
  const offline = deriveFallbackBanner({
    isLiveConnected: false,
    hasGeminiKey: true,
    hasLocalApiKey: false,
    lastFallbackState: null,
    geminiModel: 'gemini-3.6-flash',
  });
  assert.equal(offline.visible, true);
  assert.match(offline.title, /Fallback Active/i);
  assert.match(offline.reason, /offline/i);

  // Live backend but no GEMINI_API_KEY configured
  const noKey = deriveFallbackBanner({
    isLiveConnected: true,
    hasGeminiKey: false,
    hasLocalApiKey: false,
    lastFallbackState: null,
    geminiModel: 'gemini-3.6-flash',
  });
  assert.equal(noKey.visible, true);
  assert.equal(noKey.needsKey, true);
  assert.match(noKey.reason, /gemini-3\.6-flash/i);

  // Live backend + key present, but Gemini hit 429 quota limit -> fallback banner MUST show
  const quota429 = deriveFallbackBanner({
    isLiveConnected: true,
    hasGeminiKey: true,
    hasLocalApiKey: false,
    lastFallbackState: { active: true, reason: 'Gemini API rate/quota limit reached (HTTP 429)' },
    geminiModel: 'gemini-3.6-flash',
  });
  assert.equal(quota429.visible, true);
  assert.match(quota429.reason, /429/);

  // Live backend + key configured + Gemini succeeded -> banner hides and displays live model from /api/health
  const liveGemini = deriveFallbackBanner({
    isLiveConnected: true,
    hasGeminiKey: true,
    hasLocalApiKey: false,
    lastFallbackState: { active: false, reason: null },
    geminiModel: 'gemini-3.6-pro',
  });
  assert.equal(liveGemini.visible, false);
  assert.match(liveGemini.title, /gemini-3\.6-pro/);
});
