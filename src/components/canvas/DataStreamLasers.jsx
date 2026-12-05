import React from 'react';
import { Line } from '@react-three/drei';
import { useFinCrew } from '../../context/FinCrewContext';

export const DataStreamLasers = () => {
  const { currentPhase, activeAgent, retryLoopActive } = useFinCrew();

  const pCore = [0, 0, 0];
  const pResearcher = [-3.8, 1.2, 0.4];
  const pAnalyst = [-3.2, -1.6, 0.8];
  const pFactChecker = [-0.8, 2.6, 0.2];
  const pBull = [3.2, 1.4, 0.6];
  const pBear = [3.6, -1.2, 0.6];
  const pWatcher = [0, -2.5, 0.4];

  return (
    <group>
      {/* 1. Researcher -> Fact-Checker Gold Beam */}
      <Line
        points={[pResearcher, pFactChecker]}
        color="#E6C36A"
        lineWidth={activeAgent === 'researcher' ? 2.5 : 1}
        transparent
        opacity={activeAgent === 'researcher' || currentPhase === 1 ? 0.75 : 0.2}
      />

      {/* 2. Analyst -> Fact-Checker Amber Beam */}
      <Line
        points={[pAnalyst, pFactChecker]}
        color="#F59E0B"
        lineWidth={activeAgent === 'analyst' ? 2.5 : 1}
        transparent
        opacity={activeAgent === 'analyst' || currentPhase === 1 ? 0.75 : 0.2}
      />

      {/* 3. Fact-Checker -> Core Gold Stream */}
      <Line
        points={[pFactChecker, pCore]}
        color="#D4AF37"
        lineWidth={activeAgent === 'factchecker' ? 3 : 1.2}
        transparent
        opacity={activeAgent === 'factchecker' || currentPhase === 1 ? 0.85 : 0.25}
      />

      {/* 4. Retry Loop Laser (Fact-Checker -> Researcher/Analyst) */}
      {retryLoopActive && (
        <Line
          points={[pFactChecker, pResearcher]}
          color="#EF4444"
          lineWidth={3.5}
          dashed
          dashScale={2}
          dashSize={0.4}
          dashOffset={0}
        />
      )}

      {/* 5. Bull vs Bear Tension Energy Tether (Phase 2) */}
      <Line
        points={[pBull, pBear]}
        color={activeAgent === 'bull' ? '#10B981' : activeAgent === 'bear' ? '#F43F5E' : '#E6C36A'}
        lineWidth={currentPhase === 2 ? 3 : 0.8}
        transparent
        opacity={currentPhase === 2 ? 0.9 : 0.15}
      />

      {/* 6. Bull -> Core & Bear -> Core */}
      <Line
        points={[pBull, pCore]}
        color="#10B981"
        lineWidth={activeAgent === 'bull' ? 2.5 : 0.8}
        transparent
        opacity={currentPhase === 2 ? 0.7 : 0.15}
      />
      <Line
        points={[pBear, pCore]}
        color="#F43F5E"
        lineWidth={activeAgent === 'bear' ? 2.5 : 0.8}
        transparent
        opacity={currentPhase === 2 ? 0.7 : 0.15}
      />

      {/* 7. Watcher -> Core Stream (Phase 3) */}
      <Line
        points={[pWatcher, pCore]}
        color="#E6C36A"
        lineWidth={activeAgent === 'watcher' || currentPhase === 3 ? 2.5 : 1}
        transparent
        opacity={currentPhase === 3 ? 0.8 : 0.2}
      />
    </group>
  );
};
