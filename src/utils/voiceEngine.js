/**
 * FinCrew AI — Continuous Multi-Persona Web Speech Engine
 * Fixes Chrome/Edge SpeechSynthesis silent cutoffs by chunking long paragraphs
 * into natural sentences, maintaining a resume heartbeat, and returning a real
 * Promise that resolves strictly when speech completes or is cancelled.
 */

const PERSONA_PROFILES = {
  finley: { rate: 1.01, pitch: 1.04, preferredNames: ['Natural', 'Google US English', 'Samantha', 'Zira', 'Aria'] },
  bull: { rate: 1.05, pitch: 1.12, preferredNames: ['Google UK English Male', 'David', 'Guy', 'Mark', 'Daniel'] },
  bear: { rate: 0.94, pitch: 0.84, preferredNames: ['Google UK English Female', 'Hazel', 'George', 'Alex', 'Susan'] },
};

let activeSessionId = 0;
let activeKeepAlive = null;
let activeUtterance = null; // Prevent Chrome GC from silently killing in-flight SpeechSynthesisUtterance

/**
 * Splits long text into natural sentence chunks (<= 175 chars) so Chromium's
 * 15-second SpeechSynthesis bug never cuts off continuous narration.
 */
export const splitIntoSpeechChunks = (text) => {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  const rawSentences = cleaned.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [cleaned];
  const chunks = [];

  for (const sentence of rawSentences) {
    const s = sentence.trim();
    if (!s) continue;
    if (s.length <= 175) {
      chunks.push(s);
    } else {
      // Further split very long sentences on commas/semicolons
      const subParts = s.split(/(?<=[,;:])\s+/);
      let buffer = '';
      for (const part of subParts) {
        if ((buffer + ' ' + part).trim().length <= 175) {
          buffer = (buffer + ' ' + part).trim();
        } else {
          if (buffer) chunks.push(buffer);
          buffer = part.trim();
        }
      }
      if (buffer) chunks.push(buffer);
    }
  }

  return chunks;
};

const pickVoiceForPersona = (persona, voicesList) => {
  const voices = (voicesList && voicesList.length > 0)
    ? voicesList
    : (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis.getVoices() : []);

  const englishVoices = voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith('en'));
  if (englishVoices.length === 0) return voices[0] || null;

  const profile = PERSONA_PROFILES[persona] || PERSONA_PROFILES.finley;
  for (const hint of profile.preferredNames) {
    const match = englishVoices.find((v) => v.name.toLowerCase().includes(hint.toLowerCase()));
    if (match) return match;
  }

  // Spread personas across available English voices if multiple exist
  if (persona === 'bull' && englishVoices.length > 1) return englishVoices[1];
  if (persona === 'bear' && englishVoices.length > 2) return englishVoices[2];
  return englishVoices[0];
};

export const stopAllSpeech = () => {
  activeSessionId += 1;
  activeUtterance = null;
  if (activeKeepAlive) {
    clearInterval(activeKeepAlive);
    activeKeepAlive = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch (e) {}
  }
};

/**
 * Speaks `text` continuously chunk-by-chunk with the specified persona ('finley' | 'bull' | 'bear').
 * Resolves with `{ completed: true }` when finished, or `{ completed: false, aborted: true }` if stopped.
 */
export const speakPersonaAsync = (
  text,
  {
    persona = 'finley',
    muted = false,
    voices = [],
    onStart = null,
    onEnd = null,
  } = {}
) => {
  const chunks = splitIntoSpeechChunks(text);
  const mySessionId = ++activeSessionId;

  if (activeKeepAlive) {
    clearInterval(activeKeepAlive);
    activeKeepAlive = null;
  }

  // If muted or browser has no SpeechSynthesis, simulate natural reading cadence so UI still flows smoothly
  if (muted || typeof window === 'undefined' || !('speechSynthesis' in window) || chunks.length === 0) {
    return new Promise((resolve) => {
      if (onStart) onStart();
      const approxMs = chunks.length === 0 ? 100 : Math.min(5500, Math.max(1500, String(text).length * 28));
      setTimeout(() => {
        if (onEnd) onEnd();
        resolve({ completed: activeSessionId === mySessionId, aborted: activeSessionId !== mySessionId });
      }, approxMs);
    });
  }

  return new Promise((resolve) => {
    try {
      window.speechSynthesis.cancel();
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    } catch (e) {}

    const profile = PERSONA_PROFILES[persona] || PERSONA_PROFILES.finley;
    const selectedVoice = pickVoiceForPersona(persona, voices);
    let chunkIdx = 0;
    let finished = false;

    const cleanupAndResolve = (completed) => {
      if (finished) return;
      finished = true;
      if (activeKeepAlive) {
        clearInterval(activeKeepAlive);
        activeKeepAlive = null;
      }
      if (onEnd) onEnd();
      resolve({ completed, aborted: !completed });
    };

    if (onStart) onStart();

    // Chrome/Windows keep-alive heartbeat preventing silent hangs during multi-minute debates
    activeKeepAlive = setInterval(() => {
      if (activeSessionId !== mySessionId) {
        cleanupAndResolve(false);
        return;
      }
      if (window.speechSynthesis.paused) {
        try { window.speechSynthesis.resume(); } catch (e) {}
      }
    }, 400);

    const speakNextChunk = () => {
      if (activeSessionId !== mySessionId) {
        cleanupAndResolve(false);
        return;
      }
      if (chunkIdx >= chunks.length) {
        cleanupAndResolve(true);
        return;
      }

      const chunkText = chunks[chunkIdx++];
      const utterance = new SpeechSynthesisUtterance(chunkText);
      activeUtterance = utterance;
      utterance.rate = profile.rate;
      utterance.pitch = profile.pitch;
      if (selectedVoice) utterance.voice = selectedVoice;

      // Generous watchdog timer per chunk so slower natural voices are never cut off mid-sentence
      const maxChunkMs = Math.max(15000, chunkText.length * 165);
      let chunkSettled = false;
      const watchdog = setTimeout(() => {
        if (!chunkSettled) {
          chunkSettled = true;
          activeUtterance = null;
          speakNextChunk();
        }
      }, maxChunkMs);

      utterance.onend = () => {
        clearTimeout(watchdog);
        if (!chunkSettled) {
          chunkSettled = true;
          activeUtterance = null;
          setTimeout(speakNextChunk, 120);
        }
      };

      utterance.onerror = () => {
        clearTimeout(watchdog);
        if (!chunkSettled) {
          chunkSettled = true;
          activeUtterance = null;
          if (activeSessionId !== mySessionId) {
            cleanupAndResolve(false);
          } else {
            setTimeout(speakNextChunk, 120);
          }
        }
      };

      try {
        window.speechSynthesis.speak(utterance);
      } catch (e) {
        clearTimeout(watchdog);
        cleanupAndResolve(false);
      }
    };

    // Tiny delay after cancel() prevents Chrome from swallowing the first utterance
    setTimeout(speakNextChunk, 60);
  });
};
