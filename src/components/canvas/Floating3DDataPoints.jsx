import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, Html } from '@react-three/drei';
import { useFinCrew } from '../../context/FinCrewContext';
import { TrendingUp, ShieldCheck, Activity, DollarSign } from 'lucide-react';

export const Floating3DDataPoints = () => {
  const { tickerData, confidenceScore } = useFinCrew();
  const groupRef = useRef();

  useFrame((state, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.04;
    }
  });

  const currencySymbol = tickerData.price.includes('₹') ? '₹' : '$';

  return (
    <group ref={groupRef}>
      
      {/* Floating Price HUD in 3D */}
      <Float speed={1.8} floatIntensity={0.5} position={[-2.2, 2.2, 1.8]}>
        <Html center distanceFactor={14}>
          <div className="px-3 py-1.5 rounded-xl bg-black/85 backdrop-blur-xl flex items-center gap-2 border border-amber-500/30 shadow-[0_0_20px_rgba(212,175,55,0.25)] pointer-events-none">
            <span className="text-amber-400 font-bold font-mono">{currencySymbol}</span>
            <div>
              <span className="text-[10px] text-zinc-400 block font-mono">Live Price</span>
              <span className="text-xs font-bold font-mono text-amber-200">{tickerData.price}</span>
            </div>
          </div>
        </Html>
      </Float>

      {/* Floating Sentiment Gauge in 3D */}
      <Float speed={2.0} floatIntensity={0.6} position={[2.5, 2.4, -1.2]}>
        <Html center distanceFactor={14}>
          <div className="px-3 py-1.5 rounded-xl bg-black/85 backdrop-blur-xl flex items-center gap-2 border border-emerald-500/30 shadow-[0_0_20px_rgba(16,185,129,0.25)] pointer-events-none">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
            <div>
              <span className="text-[10px] text-zinc-400 block font-mono">Market Sentiment</span>
              <span className="text-xs font-bold font-mono text-emerald-300">{tickerData.sentiment}% Positive</span>
            </div>
          </div>
        </Html>
      </Float>

      {/* Floating RSI Metric in 3D */}
      <Float speed={1.5} floatIntensity={0.4} position={[-2.8, -0.6, -1.5]}>
        <Html center distanceFactor={14}>
          <div className="px-3 py-1.5 rounded-xl bg-black/85 backdrop-blur-xl flex items-center gap-2 border border-zinc-700 shadow-[0_0_20px_rgba(255,255,255,0.1)] pointer-events-none">
            <Activity className="w-3.5 h-3.5 text-zinc-300" />
            <div>
              <span className="text-[10px] text-zinc-400 block font-mono">RSI Momentum</span>
              <span className="text-xs font-bold font-mono text-zinc-200">{tickerData.rsi} / 100</span>
            </div>
          </div>
        </Html>
      </Float>

      {/* Floating Verification Rating in 3D */}
      <Float speed={2.2} floatIntensity={0.7} position={[2.8, -2.0, 1.2]}>
        <Html center distanceFactor={14}>
          <div className="px-3 py-1.5 rounded-xl bg-black/85 backdrop-blur-xl flex items-center gap-2 border border-amber-500/30 shadow-[0_0_20px_rgba(245,158,11,0.25)] pointer-events-none">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
            <div>
              <span className="text-[10px] text-zinc-400 block font-mono">Fact-Check Veracity</span>
              <span className="text-xs font-bold font-mono text-amber-300">{confidenceScore}% Grounded</span>
            </div>
          </div>
        </Html>
      </Float>

    </group>
  );
};
