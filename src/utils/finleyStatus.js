/**
 * FinCrew AI — Finley Clear Status & Fallback Banner Helpers (Phase E)
 * Pure helpers used by FinCrewContext, FinleyChatDrawer, and FinleyVoiceHUD
 * so status transitions and fallback banners stay consistent and unit-testable.
 */

export const deriveFinleyStatus = ({
  isListening = false,
  isThinking = false,
  isSpeaking = false,
} = {}) => {
  if (isListening) {
    return {
      state: 'listening',
      label: 'Listening',
      tone: 'rose',
    };
  }
  if (isThinking) {
    return {
      state: 'thinking',
      label: 'Thinking',
      tone: 'cyan',
    };
  }
  if (isSpeaking) {
    return {
      state: 'speaking',
      label: 'Speaking',
      tone: 'amber',
    };
  }
  return {
    state: 'ready',
    label: 'Ready',
    tone: 'emerald',
  };
};

export const deriveFallbackBanner = ({
  isLiveConnected = false,
  hasGeminiKey = false,
  hasLocalApiKey = false,
  lastFallbackState = null,
  geminiModel = 'gemini-3.6-flash',
} = {}) => {
  const modelLabel = geminiModel || 'gemini-3.6-flash';

  if (!isLiveConnected) {
    return {
      visible: true,
      title: 'Rule-Based Fallback Active',
      reason: 'Backend server offline — using local cached data.',
      modelLabel,
      needsKey: false,
    };
  }

  if (lastFallbackState?.active) {
    return {
      visible: true,
      title: 'Rule-Based Fallback Active',
      reason: lastFallbackState.reason || `Gemini (${modelLabel}) unavailable — grounded rule fallback active.`,
      modelLabel,
      needsKey: !hasGeminiKey && !hasLocalApiKey,
    };
  }

  if (!hasGeminiKey && !hasLocalApiKey) {
    return {
      visible: true,
      title: 'Rule-Based Fallback Active',
      reason: `No GEMINI_API_KEY configured (model default: ${modelLabel}).`,
      modelLabel,
      needsKey: true,
    };
  }

  return {
    visible: false,
    title: `Google Gemini (${modelLabel}) Active`,
    reason: null,
    modelLabel,
    needsKey: false,
  };
};
