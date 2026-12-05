import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { sound } from '../utils/soundEffects';
import { ENV } from '../config/env';
import { buildDebateRoundsForDuration, buildLocalUserSynthesis } from '../utils/debateFallback';

/**
 * FinCrew AI — Continuous 2–5 Minute Live Debate & User-Input Gate Hook
 * Orchestrates uninterrupted multi-persona speech (Finley, Bull, Bear) across 3–5 rounds,
 * pauses for the user to think & submit points (voice or text), and then produces
 * Bull/Bear reactions + Finley's Final Verified Output.
 */
export const useLiveDebate = ({
  activeTicker,
  tickerData,
  confidenceScore,
  userBias,
  setUserBias,
  setBullScore,
  setBearScore,
  speakPersona,
  stopSpeech,
  setActiveAgent,
  setCameraFocus,
  addEvent,
  debateAutoStartSignal,
}) => {
  const [durationMode, setDurationMode] = useState('standard'); // 'short' | 'standard' | 'deep'
  const [debateStatus, setDebateStatus] = useState('idle'); // 'idle' | 'debating' | 'paused' | 'awaiting_user_input' | 'synthesizing' | 'completed'
  const [currentTurnIdx, setCurrentTurnIdx] = useState(-1);
  const [activeSpeaker, setActiveSpeaker] = useState(null); // 'finley' | 'bull' | 'bear' | null
  const [transcript, setTranscript] = useState([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Interactive User Input Gate state
  const [userInputText, setUserInputText] = useState('');
  const [isRecordingUserPoint, setIsRecordingUserPoint] = useState(false);
  const [finalSynthesis, setFinalSynthesis] = useState(null);

  const runIdRef = useRef(0);
  const pausedAtIdxRef = useRef(0);
  const lastAutoSignalRef = useRef(debateAutoStartSignal);

  // Build duration-matched rounds & flattened turn queue
  const rounds = useMemo(
    () => buildDebateRoundsForDuration(tickerData, confidenceScore, durationMode),
    [tickerData, confidenceScore, durationMode]
  );

  const flatTurns = useMemo(() => {
    const list = [];
    rounds.forEach((r) => {
      (r.turns || []).forEach((t, idx) => {
        list.push({
          ...t,
          round: r.displayRound,
          topic: r.topic,
          turnInRound: idx + 1,
        });
      });
    });
    return list;
  }, [rounds]);

  // Reset cleanly when switching ticker or changing duration while idle
  useEffect(() => {
    runIdRef.current += 1;
    stopSpeech();
    setDebateStatus('idle');
    setCurrentTurnIdx(-1);
    setActiveSpeaker(null);
    setTranscript([]);
    setElapsedSeconds(0);
    setFinalSynthesis(null);
    setUserInputText('');
    pausedAtIdxRef.current = 0;
  }, [activeTicker]);

  // Live elapsed timer during active debate or synthesis
  useEffect(() => {
    if (debateStatus !== 'debating' && debateStatus !== 'synthesizing') return;
    const timer = setInterval(() => {
      setElapsedSeconds((sec) => sec + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [debateStatus]);

  // Stop speech cleanly on component unmount
  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      stopSpeech();
    };
  }, []);

  // Core continuous playback loop starting from `startIndex`
  const playFromIndex = useCallback(
    async (startIndex) => {
      const myRunId = ++runIdRef.current;
      setDebateStatus('debating');

      for (let i = startIndex; i < flatTurns.length; i++) {
        if (runIdRef.current !== myRunId) return;

        const turn = flatTurns[i];
        pausedAtIdxRef.current = i;
        setCurrentTurnIdx(i);
        setActiveSpeaker(turn.speaker);

        // Sync 3D stage agent highlight & Event Bus
        if (turn.speaker === 'bull') {
          setActiveAgent('bull');
          setCameraFocus('debate');
          addEvent(2, `Bull Agent (R${turn.round})`, turn.text, 'bull');
        } else if (turn.speaker === 'bear') {
          setActiveAgent('bear');
          setCameraFocus('debate');
          addEvent(2, `Bear Agent (R${turn.round})`, turn.text, 'bear');
        } else {
          setActiveAgent('finley');
          setCameraFocus('core');
          addEvent(2, `Finley Moderator (R${turn.round})`, turn.text, 'agent');
        }

        setTranscript((prev) => {
          const entryId = `turn-${i}-${turn.round}-${turn.turnInRound}`;
          if (prev.some((p) => p.id === entryId)) return prev;
          return [
            ...prev,
            {
              id: entryId,
              round: turn.round,
              topic: turn.topic,
              speaker: turn.speaker,
              role: turn.role,
              text: turn.text,
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            },
          ];
        });

        // Await full continuous speech completion before advancing
        const res = await speakPersona(turn.text, turn.speaker);
        if (runIdRef.current !== myRunId || res?.aborted) return;

        // Natural conversational breath pause between turns (850ms) so user can absorb & think
        await new Promise((r) => setTimeout(r, 850));
        if (runIdRef.current !== myRunId) return;
      }

      // All rounds finished -> Open the interactive floor to the user!
      if (runIdRef.current === myRunId) {
        setActiveSpeaker(null);
        setDebateStatus('awaiting_user_input');
        sound.playWakeChime();
        addEvent(
          2,
          'Finley Moderator',
          `Floor is open! Waiting for your thoughts or questions on ${activeTicker} before generating the Final Verdict.`,
          'voice'
        );
      }
    },
    [flatTurns, speakPersona, setActiveAgent, setCameraFocus, addEvent, activeTicker]
  );

  const startLiveDebate = useCallback(() => {
    sound.playSuccess();
    setTranscript([]);
    setFinalSynthesis(null);
    setElapsedSeconds(0);
    pausedAtIdxRef.current = 0;
    playFromIndex(0);
  }, [playFromIndex]);

  // Auto-start when triggered via voice command ("Hey Finley, start live debate")
  useEffect(() => {
    if (debateAutoStartSignal > lastAutoSignalRef.current) {
      lastAutoSignalRef.current = debateAutoStartSignal;
      startLiveDebate();
    }
  }, [debateAutoStartSignal, startLiveDebate]);

  const pauseDebate = useCallback(() => {
    runIdRef.current += 1;
    stopSpeech();
    setActiveSpeaker(null);
    setDebateStatus('paused');
    sound.playWhoosh();
  }, [stopSpeech]);

  const resumeDebate = useCallback(() => {
    sound.playBeep(780);
    const nextIdx = Math.min(pausedAtIdxRef.current, Math.max(0, flatTurns.length - 1));
    playFromIndex(nextIdx);
  }, [playFromIndex, flatTurns.length]);

  const skipToNextTurn = useCallback(() => {
    sound.playBeep(880);
    runIdRef.current += 1;
    stopSpeech();
    const nextIdx = pausedAtIdxRef.current + 1;
    if (nextIdx >= flatTurns.length) {
      setActiveSpeaker(null);
      setDebateStatus('awaiting_user_input');
      sound.playWakeChime();
    } else {
      playFromIndex(nextIdx);
    }
  }, [stopSpeech, flatTurns.length, playFromIndex]);

  const openUserFloorNow = useCallback(() => {
    runIdRef.current += 1;
    stopSpeech();
    setActiveSpeaker(null);
    setDebateStatus('awaiting_user_input');
    sound.playWakeChime();
    speakPersona(
      `I am pausing the debate so you can share your thoughts on ${tickerData?.symbol || activeTicker}. Type or speak your points below, and both Bull and Bear will respond before we deliver the final output!`,
      'finley'
    );
  }, [stopSpeech, speakPersona, tickerData, activeTicker]);

  const stopAndResetDebate = useCallback(() => {
    runIdRef.current += 1;
    stopSpeech();
    setDebateStatus('idle');
    setCurrentTurnIdx(-1);
    setActiveSpeaker(null);
    setTranscript([]);
    setElapsedSeconds(0);
    setFinalSynthesis(null);
    pausedAtIdxRef.current = 0;
    sound.playWhoosh();
  }, [stopSpeech]);

  // Voice capture specifically for the user's debate points
  const startUserVoiceInput = useCallback(() => {
    if (typeof window === 'undefined' || (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window))) {
      sound.playAlert();
      return;
    }
    stopSpeech();
    sound.playWakeChime();
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRecognition();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = 'en-US';

    setIsRecordingUserPoint(true);

    rec.onresult = (event) => {
      const spoken = event.results[0][0].transcript;
      setUserInputText((prev) => (prev ? `${prev.trim()} ${spoken}` : spoken));
      setIsRecordingUserPoint(false);
    };

    rec.onerror = () => setIsRecordingUserPoint(false);
    rec.onend = () => setIsRecordingUserPoint(false);

    try {
      rec.start();
    } catch (e) {
      setIsRecordingUserPoint(false);
    }
  }, [stopSpeech]);

  // Submit user's points (or skip with empty string) -> Bull & Bear respond -> Final Verdict
  const submitUserInputAndFinalize = useCallback(
    async (overrideInput = null) => {
      const myRunId = ++runIdRef.current;
      const submittedText = (overrideInput !== null ? overrideInput : userInputText).trim();
      setDebateStatus('synthesizing');
      sound.playSuccess();

      if (submittedText) {
        setTranscript((prev) => [
          ...prev,
          {
            id: `user-${Date.now()}`,
            round: 'User',
            topic: 'Your Input & Constraints',
            speaker: 'user',
            role: 'Investor Input',
            text: submittedText,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          },
        ]);
        addEvent(2, 'Investor Input', `"${submittedText}"`, 'voice');
      }

      // Call backend /api/debate/synthesize with automatic offline fallback
      let result = null;
      try {
        const res = await fetch(`${ENV.API_BASE_URL}/api/debate/synthesize`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            symbol: activeTicker,
            userInput: submittedText,
            bullBias: userBias,
            apiKey: localStorage.getItem('fincrew_gemini_key') || ENV.GEMINI_API_KEY || null,
          }),
        });
        if (res.ok) {
          result = await res.json();
        }
      } catch (e) {}

      if (!result) {
        result = buildLocalUserSynthesis(tickerData, confidenceScore, submittedText, userBias);
      }

      if (runIdRef.current !== myRunId) return;

      // Sync adjusted bias globally
      if (typeof result.adjustedBullBias === 'number') {
        setUserBias(result.adjustedBullBias);
        setBullScore(result.adjustedBullBias);
        setBearScore(result.adjustedBearBias);
      }

      // 1. Bull Agent speaks response to User
      setActiveSpeaker('bull');
      setActiveAgent('bull');
      setTranscript((prev) => [
        ...prev,
        {
          id: `final-bull-${Date.now()}`,
          round: 'Final',
          topic: 'Direct Response to Your Input',
          speaker: 'bull',
          role: 'Bull Closing Response',
          text: result.bullResponse,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        },
      ]);
      const bullDone = await speakPersona(result.bullResponse, 'bull');
      if (runIdRef.current !== myRunId || bullDone?.aborted) return;

      await new Promise((r) => setTimeout(r, 600));
      if (runIdRef.current !== myRunId) return;

      // 2. Bear Agent speaks response to User
      setActiveSpeaker('bear');
      setActiveAgent('bear');
      setTranscript((prev) => [
        ...prev,
        {
          id: `final-bear-${Date.now()}`,
          round: 'Final',
          topic: 'Direct Response to Your Input',
          speaker: 'bear',
          role: 'Bear Closing Risk Check',
          text: result.bearResponse,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        },
      ]);
      const bearDone = await speakPersona(result.bearResponse, 'bear');
      if (runIdRef.current !== myRunId || bearDone?.aborted) return;

      await new Promise((r) => setTimeout(r, 600));
      if (runIdRef.current !== myRunId) return;

      // 3. Finley delivers the Final Verified Output
      setActiveSpeaker('finley');
      setActiveAgent('writer');
      setCameraFocus('core');
      setFinalSynthesis(result);
      setTranscript((prev) => [
        ...prev,
        {
          id: `final-verdict-${Date.now()}`,
          round: 'Verdict',
          topic: 'Final Synthesized Investment Output',
          speaker: 'finley',
          role: 'Finley Final Verdict',
          text: result.finalVerdict,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        },
      ]);
      addEvent(2, 'Final Verdict', `${result.verdictBadge} — ${result.finalVerdict}`, 'success');

      await speakPersona(result.finalVerdict, 'finley');
      if (runIdRef.current !== myRunId) return;

      setActiveSpeaker(null);
      setDebateStatus('completed');
    },
    [
      userInputText,
      activeTicker,
      userBias,
      tickerData,
      confidenceScore,
      setUserBias,
      setBullScore,
      setBearScore,
      speakPersona,
      setActiveAgent,
      setCameraFocus,
      addEvent,
    ]
  );

  const activeTurn = currentTurnIdx >= 0 && currentTurnIdx < flatTurns.length ? flatTurns[currentTurnIdx] : null;
  const progressPct =
    debateStatus === 'completed'
      ? 100
      : debateStatus === 'awaiting_user_input' || debateStatus === 'synthesizing'
        ? 92
        : flatTurns.length > 0 && currentTurnIdx >= 0
          ? Math.round(((currentTurnIdx + 1) / flatTurns.length) * 90)
          : 0;

  return {
    durationMode,
    setDurationMode,
    rounds,
    flatTurns,
    debateStatus,
    currentTurnIdx,
    activeTurn,
    activeSpeaker,
    transcript,
    elapsedSeconds,
    progressPct,
    userInputText,
    setUserInputText,
    isRecordingUserPoint,
    finalSynthesis,
    startLiveDebate,
    pauseDebate,
    resumeDebate,
    skipToNextTurn,
    openUserFloorNow,
    stopAndResetDebate,
    startUserVoiceInput,
    submitUserInputAndFinalize,
  };
};
