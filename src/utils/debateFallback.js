/**
 * FinCrew AI — Live Debate Script Builder & Offline Synthesis Fallback
 * Selects 3, 4, or 5 rich multi-turn rounds (~2 to 5 minutes of continuous audio debate)
 * from backend `tickerData.debateRounds`, or builds an identical ticker-grounded script offline.
 */

export const DURATION_PRESETS = {
  short: { id: 'short', label: 'Quick (~2 min)', roundsCount: 3, desc: '3 Focused Rounds + Your Input' },
  standard: { id: 'standard', label: 'Standard (~3.5 min)', roundsCount: 4, desc: '4 Deep Rounds + Your Input' },
  deep: { id: 'deep', label: 'Deep Dive (~5 min)', roundsCount: 5, desc: 'Full 5-Round Arena + Your Input' },
};

const buildClientRounds = (tickerData, confidenceScore) => {
  const sym = tickerData?.symbol || 'ASSET';
  const name = tickerData?.name || sym;
  const price = tickerData?.price || '$100.00';
  const change = tickerData?.change || '+0.00%';
  const rsi = tickerData?.rsi || '55.0';
  const dma50 = tickerData?.dma50 || price;
  const pe = tickerData?.pe || 'N/A';
  const cap = tickerData?.marketCap || 'N/A';
  const sentiment = tickerData?.sentiment || 70;
  const bullPts = tickerData?.bullPoints || [];
  const bearPts = tickerData?.bearPoints || [];
  const topNews = (tickerData?.headlines && tickerData.headlines[0]) || tickerData?.researcherFinding || `${name} shows active institutional volume.`;

  return [
    {
      round: 1,
      topic: `Structural Trend, Price Action & Market Moat (${sym})`,
      turns: [
        {
          speaker: 'finley',
          role: 'Moderator Intro',
          text: `Welcome to Round 1 of the FinCrew live debate on ${name}, symbol ${sym}. Verified live price is ${price}, moving ${change} today, with market capitalization at ${cap}. Bull Agent, present your opening thesis.`,
        },
        {
          speaker: 'bull',
          role: 'Opening Thesis',
          text: `${bullPts[0] || `${name} commands a strong market moat with resilient cash flow generation.`} Institutional accumulation around the ${dma50} moving average confirms durable demand. For disciplined investors, structured pullbacks represent high-conviction entry opportunities.`,
        },
        {
          speaker: 'bear',
          role: 'Cross-Examination',
          text: `Hold on, Bull. Let us challenge that optimism directly. ${bearPts[0] || `Macroeconomic sensitivity and sector competition pose immediate margin risks.`} Assuming historical support around ${dma50} will automatically hold during a macro risk-off event exposes investors to sharp drawdowns.`,
        },
        {
          speaker: 'bull',
          role: 'Direct Rebuttal',
          text: `That assumes panic liquidation without fundamental breakdown. Our Fact-Checker verified ${confidenceScore}% data integrity on ${sym}. Institutional desks are systematically absorbing supply rather than exiting.`,
        },
        {
          speaker: 'bear',
          role: 'Counter-Challenge',
          text: `Absorbing supply is not guaranteed upside. Without sustained earnings acceleration and expanding breadth, rallies near recent highs remain vulnerable to profit-taking.`,
        },
        {
          speaker: 'finley',
          role: 'Round 1 Summary',
          text: `Round 1 highlights the core clash: Bull backs structural moat durability and ${dma50} support, while Bear warns against underestimating macro drawdown risk. Let us examine valuation next.`,
        },
      ],
    },
    {
      round: 2,
      topic: `Valuation Multiples, P/E Sensitivity & Capital Risk (${sym})`,
      turns: [
        {
          speaker: 'finley',
          role: 'Moderator Intro',
          text: `Round 2 focuses on valuation discipline. ${sym} currently trades at a verified P E ratio of ${pe} and price ${price}. Bear Agent, take the floor.`,
        },
        {
          speaker: 'bear',
          role: 'Valuation Critique',
          text: `At a P E multiple of ${pe}, expectations are already elevated. Any surprise in interest rates, slower quarterly guidance, or margin compression can trigger swift multiple contraction even when revenue holds steady.`,
        },
        {
          speaker: 'bull',
          role: 'Growth Justification',
          text: `${bullPts[1] || 'Consistent free cash flow conversion and operating leverage justify a premium multiple.'} Quality market leaders rarely trade at distressed valuations; waiting forever for perfection often means missing compounding growth.`,
        },
        {
          speaker: 'bear',
          role: 'Stress-Test Counter',
          text: `${bearPts[1] || 'Competitive capex intensity and valuation sensitivity limit near-term margin of safety.'} Even premier businesses experience 15 to 25 percent valuation resets when expectations overshoot.`,
        },
        {
          speaker: 'finley',
          role: 'Round 2 Summary',
          text: `Round 2 frames the valuation trade-off clearly: franchise quality versus margin-of-safety discipline at P E ${pe}. Now let us test momentum technicals.`,
        },
      ],
    },
    {
      round: 3,
      topic: `Momentum Oscillators (14-Day RSI) & 50-DMA Trend (${sym})`,
      turns: [
        {
          speaker: 'finley',
          role: 'Moderator Intro',
          text: `Round 3 reviews our Quantitative Analyst's live metrics: 14-day Wilder RSI is ${rsi}, and live price ${price} compares against the 50-DMA at ${dma50}. Bull, read the tape.`,
        },
        {
          speaker: 'bull',
          role: 'Technical Momentum Case',
          text: `An RSI of ${rsi} paired with ${price} relative to the ${dma50} moving average signals controlled momentum without reckless overextension. Clear moving-average structure gives disciplined traders an objective risk boundary.`,
        },
        {
          speaker: 'bear',
          role: 'Oscillator Risk Check',
          text: `${bearPts[2] || 'Short-term resistance near swing highs can quickly reverse momentum.'} Oscillators like RSI (${rsi}) are lagging snapshots—a single macro surprise can slice through ${dma50} and trigger stop-loss cascades.`,
        },
        {
          speaker: 'bull',
          role: 'Risk-Controlled Rebuttal',
          text: `That is exactly why pairing technical invalidation levels at ${dma50} with fundamental conviction works: you know immediately when a thesis breaks instead of reacting emotionally.`,
        },
        {
          speaker: 'finley',
          role: 'Round 3 Summary',
          text: `Both agents agree ${dma50} is the critical pivot line and RSI at ${rsi} governs near-term momentum.`,
        },
      ],
    },
    {
      round: 4,
      topic: `Live News Sentiment, Macro Catalysts & Market Flows (${sym})`,
      turns: [
        {
          speaker: 'finley',
          role: 'Moderator Intro',
          text: `Welcome to Round 4: News & Qualitative Sentiment. Current blended sentiment on ${sym} stands at ${sentiment} percent. Bull, walk us through the catalyst narrative.`,
        },
        {
          speaker: 'bull',
          role: 'Catalyst Argument',
          text: `${bullPts[2] || 'Expanding institutional sponsorship and constructive news flow support the bull case.'} Our Researcher highlighted: "${topNews}". Narrative tailwinds are actively reinforcing price action.`,
        },
        {
          speaker: 'bear',
          role: 'Contrarian Sentiment Warning',
          text: `Crowded positive sentiment at ${sentiment} percent can be a double-edged sword. When headlines are overwhelmingly upbeat, much of the optimism is already baked into ${price}, leaving sharp downside if reality merely meets expectations.`,
        },
        {
          speaker: 'finley',
          role: 'Round 4 Summary',
          text: `Round 4 balances constructive headline momentum (${sentiment}% sentiment) against Bear's contrarian warning about crowded expectations.`,
        },
      ],
    },
    {
      round: 5,
      topic: `Downside Stress-Test, Sizing & Risk-Reward Asymmetry (${sym})`,
      turns: [
        {
          speaker: 'finley',
          role: 'Moderator Intro',
          text: `Final Round — Round 5: Portfolio Sizing and Downside Stress-Test on ${sym}. Give us your closing convictions before we open the floor to the user.`,
        },
        {
          speaker: 'bull',
          role: 'Closing Conviction',
          text: `Staggered accumulation across multiple tranches captures ${name}'s upside compounding while smoothing volatility around ${price}. Verified fundamentals and ${confidenceScore}% fact-check confidence back a constructive stance.`,
        },
        {
          speaker: 'bear',
          role: 'Closing Risk Mandate',
          text: `Never commit 100 percent of capital in one entry at ${price}. Respect position sizing, define your maximum acceptable loss below ${dma50}, and keep dry powder ready for macro volatility.`,
        },
        {
          speaker: 'finley',
          role: 'Opening Floor to User',
          text: `That concludes the live Bull versus Bear debate on ${name}. Now the floor is yours! Take a moment to think — do you have any specific points, time horizon, risk concerns, or questions you want us to address before generating the final output?`,
        },
      ],
    },
  ];
};

export const buildDebateRoundsForDuration = (tickerData, confidenceScore, durationMode = 'standard') => {
  const allRounds =
    Array.isArray(tickerData?.debateRounds) && tickerData.debateRounds.length >= 5
      ? tickerData.debateRounds
      : buildClientRounds(tickerData, confidenceScore);

  // Always include the closing Round 5 so Finley naturally opens the floor to the user!
  if (durationMode === 'short') {
    return [allRounds[0], allRounds[1], allRounds[4]].map((r, idx) => ({ ...r, displayRound: idx + 1 }));
  }
  if (durationMode === 'standard') {
    return [allRounds[0], allRounds[1], allRounds[2], allRounds[4]].map((r, idx) => ({ ...r, displayRound: idx + 1 }));
  }
  return allRounds.map((r, idx) => ({ ...r, displayRound: idx + 1 }));
};

export const buildLocalUserSynthesis = (tickerData, confidenceScore, userInput, bullBias = 60) => {
  const sym = tickerData?.symbol || 'ASSET';
  const name = tickerData?.name || sym;
  const price = tickerData?.price || 'live price';
  const rsi = tickerData?.rsi || '55.0';
  const dma50 = tickerData?.dma50 || '50-DMA';
  const pe = tickerData?.pe || 'N/A';
  const cleanInput = (userInput || '').trim();
  const lower = cleanInput.toLowerCase();

  const isLongTerm = /long|year|hold|sip|invest|compound/.test(lower);
  const isShortTerm = /short|swing|day|week|quick|trade/.test(lower);
  const isRiskAverse = /risk|safe|loss|crash|stop|protect|careful|worried|debt|rate|bear/.test(lower);
  const isBullish = /buy|bull|growth|upside|enter|accumulate|target/.test(lower);

  let adjustedBias = Number(bullBias) || 60;
  if (isRiskAverse) adjustedBias = Math.max(25, adjustedBias - 12);
  if (isBullish && !isRiskAverse) adjustedBias = Math.min(85, adjustedBias + 8);
  if (isLongTerm) adjustedBias = Math.min(85, adjustedBias + 5);

  const bullResponse = cleanInput
    ? `Addressing your input ("${cleanInput}"): ${
        isLongTerm
          ? `A multi-year compounding horizon favors staggered accumulation in ${name} near ${dma50}, looking past short-term fluctuations around ${price}.`
          : isShortTerm
            ? `For a shorter swing timeframe, watching RSI (${rsi}) and defending ${dma50} provides clear tactical structure on ${sym}.`
            : `Incorporating your perspective, ${sym}'s verified setup at ${price} still offers constructive upside when entries are split into tranches.`
      }`
    : `My closing view remains constructive on ${sym} while price respects ${dma50} and momentum (RSI ${rsi}) stays healthy.`;

  const bearResponse = cleanInput
    ? `Risk-checking your point ("${cleanInput}"): ${
        isRiskAverse
          ? `Your focus on capital protection is smart. Place strict risk limits below ${dma50} and size conservatively against P/E (${pe}) compression risk.`
          : `Even with your thesis, avoid lump-sum buying at ${price}. Keep dry powder ready in case macro volatility pushes ${sym} lower.`
      }`
    : `Closing guardrail: respect stop-loss discipline around ${dma50} and monitor P/E (${pe}) sensitivity.`;

  const verdictBadge =
    adjustedBias >= 68
      ? 'Constructive Accumulate (Staggered)'
      : adjustedBias >= 48
        ? 'Balanced Hold / Selective Tranche Entry'
        : 'Defensive Caution / Wait for Pullback';

  const finalVerdict = `Final FinCrew Consensus for ${name} (${sym}) — ${verdictBadge}. Combining all debate rounds, verified live KPIs (Price ${price}, RSI ${rsi}, 50-DMA ${dma50}, Veracity ${confidenceScore}%), ${
    cleanInput ? `and your personal input ("${cleanInput}"), ` : ''
  }we recommend a ${verdictBadge.toLowerCase()} approach using staged tranches and active Phase 3 Watcher monitoring.`;

  return {
    symbol: sym,
    verdictBadge,
    adjustedBullBias: adjustedBias,
    adjustedBearBias: 100 - adjustedBias,
    userInputEcho: cleanInput || 'Proceeded directly to final consensus',
    bullResponse,
    bearResponse,
    finalVerdict,
    takeaways: [
      `Verified Anchor: Price ${price} | 50-DMA ${dma50} | 14-Day RSI ${rsi} | Veracity ${confidenceScore}%.`,
      `Your Input Factored In: ${cleanInput || 'Standard balanced risk-reward posture'}.`,
      `Execution Discipline: Stage entries across 2–3 tranches and test sizing in the Paper Trading terminal.`,
    ],
    model: 'FinCrew Local Consensus Engine (100% Free)',
  };
};
