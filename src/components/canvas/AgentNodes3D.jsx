import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, Html, Octahedron, TorusKnot, Dodecahedron, Icosahedron, Ring, Sphere } from '@react-three/drei';
import * as THREE from 'three';
import { useFinCrew } from '../../context/FinCrewContext';

export const AgentNodes3D = () => {
  const { 
    activeAgent, 
    setActiveAgent, 
    setCameraFocus, 
    confidenceScore, 
    retryLoopActive
  } = useFinCrew();

  const researcherRef = useRef();
  const analystRef = useRef();
  const factCheckerRef = useRef();
  const bullRef = useRef();
  const bearRef = useRef();
  const watcherRef = useRef();
  const radarWaveRef = useRef();

  useFrame((state, delta) => {
    const time = state.clock.getElapsedTime();

    if (researcherRef.current) {
      researcherRef.current.rotation.y = time * 0.8;
      researcherRef.current.rotation.x = Math.sin(time * 0.5) * 0.2;
    }
    if (analystRef.current) {
      analystRef.current.rotation.x = time * 0.6;
      analystRef.current.rotation.z = time * 0.5;
    }
    if (factCheckerRef.current) {
      factCheckerRef.current.rotation.y = time * 0.5;
      factCheckerRef.current.rotation.z = Math.sin(time * 1.2) * 0.15;
    }
    if (bullRef.current) {
      bullRef.current.rotation.y = time * 0.9;
    }
    if (bearRef.current) {
      bearRef.current.rotation.y = -time * 0.9;
    }
    if (watcherRef.current) {
      watcherRef.current.rotation.y = time * 0.4;
    }
    if (radarWaveRef.current) {
      const scale = 1 + (time % 2.0) * 1.8;
      radarWaveRef.current.scale.set(scale, scale, scale);
      radarWaveRef.current.material.opacity = Math.max(0, 0.7 - (time % 2.0) / 2.0);
    }
  });

  const handleNodeClick = (agentName, cameraTarget) => {
    setActiveAgent(agentName);
    setCameraFocus(cameraTarget);
  };

  return (
    <group>
      {/* 1. MARKET RESEARCHER NODE — Polished Gold Prism */}
      <Float speed={1.8} floatIntensity={0.4} position={[-3.6, 1.1, 0.4]}>
        <group onClick={() => handleNodeClick('researcher', 'researcher')} className="cursor-pointer">
          <Octahedron ref={researcherRef} args={[0.55, 0]}>
            <meshPhysicalMaterial
              color="#E6C36A"
              emissive="#D4AF37"
              emissiveIntensity={activeAgent === 'researcher' ? 2.2 : 0.8}
              roughness={0.06}
              metalness={0.96}
              clearcoat={1.0}
            />
          </Octahedron>
          <pointLight color="#E6C36A" intensity={activeAgent === 'researcher' ? 3.5 : 1} distance={4} />
          
          <Html position={[0, -0.85, 0]} center distanceFactor={12}>
            <div className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono tracking-wider pointer-events-none whitespace-nowrap shadow-lg backdrop-blur-md transition-all ${
              activeAgent === 'researcher' 
                ? 'bg-black/90 border border-amber-400 text-amber-200 shadow-[0_0_15px_rgba(230,195,106,0.6)]' 
                : 'bg-black/70 border border-zinc-800 text-zinc-400'
            }`}>
              🔍 Market Researcher
            </div>
          </Html>
        </group>
      </Float>

      {/* 2. DATA ANALYST NODE — Titanium & Gold Torus */}
      <Float speed={1.9} floatIntensity={0.4} position={[-3.0, -1.5, 0.8]}>
        <group onClick={() => handleNodeClick('analyst', 'analyst')} className="cursor-pointer">
          <TorusKnot ref={analystRef} args={[0.42, 0.1, 64, 16]}>
            <meshPhysicalMaterial
              color="#D4AF37"
              emissive="#E6C36A"
              emissiveIntensity={activeAgent === 'analyst' ? 2.2 : 0.7}
              roughness={0.08}
              metalness={0.94}
              clearcoat={1.0}
            />
          </TorusKnot>
          <pointLight color="#F3E5AB" intensity={activeAgent === 'analyst' ? 3.5 : 1} distance={4} />

          <Html position={[0, -0.85, 0]} center distanceFactor={12}>
            <div className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono tracking-wider pointer-events-none whitespace-nowrap shadow-lg backdrop-blur-md transition-all ${
              activeAgent === 'analyst' 
                ? 'bg-black/90 border border-amber-400 text-amber-200 shadow-[0_0_15px_rgba(230,195,106,0.6)]' 
                : 'bg-black/70 border border-zinc-800 text-zinc-400'
            }`}>
              📊 Data Analyst
            </div>
          </Html>
        </group>
      </Float>

      {/* 3. FACT-CHECKER NODE — Amber-Gold Dodecahedron & Veracity Halo */}
      <Float speed={1.7} floatIntensity={0.5} position={[-0.8, 2.4, 0.2]}>
        <group onClick={() => handleNodeClick('factchecker', 'factchecker')} className="cursor-pointer">
          <Dodecahedron ref={factCheckerRef} args={[0.5, 0]}>
            <meshPhysicalMaterial
              color="#F59E0B"
              emissive="#D4AF37"
              emissiveIntensity={activeAgent === 'factchecker' ? 2.5 : 1.0}
              roughness={0.06}
              metalness={0.95}
              clearcoat={1.0}
            />
          </Dodecahedron>
          
          <Ring args={[0.65, 0.72, 32]}>
            <meshBasicMaterial 
              color={retryLoopActive ? "#EF4444" : "#E6C36A"} 
              transparent 
              opacity={0.8} 
              side={THREE.DoubleSide} 
            />
          </Ring>
          <pointLight color="#E6C36A" intensity={activeAgent === 'factchecker' ? 4 : 1.2} distance={4} />

          <Html position={[0, -0.85, 0]} center distanceFactor={12}>
            <div className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono tracking-wider pointer-events-none whitespace-nowrap shadow-lg backdrop-blur-md transition-all ${
              activeAgent === 'factchecker' 
                ? 'bg-black/90 border border-amber-400 text-amber-200 shadow-[0_0_20px_rgba(245,158,11,0.6)]' 
                : 'bg-black/70 border border-zinc-800 text-zinc-400'
            }`}>
              ⚖️ Fact-Checker ({confidenceScore}%)
            </div>
          </Html>
        </group>
      </Float>

      {/* 4. BULL AGENT NODE — Emerald Crystal */}
      <Float speed={2.0} floatIntensity={0.5} position={[3.0, 1.2, 0.6]}>
        <group onClick={() => handleNodeClick('bull', 'debate')} className="cursor-pointer">
          <Icosahedron ref={bullRef} args={[0.5, 1]}>
            <meshPhysicalMaterial
              color="#10B981"
              emissive="#059669"
              emissiveIntensity={activeAgent === 'bull' ? 2.6 : 0.9}
              roughness={0.08}
              metalness={0.9}
              clearcoat={1.0}
            />
          </Icosahedron>
          <pointLight color="#10B981" intensity={activeAgent === 'bull' ? 4 : 1.2} distance={4} />

          <Html position={[0, -0.85, 0]} center distanceFactor={12}>
            <div className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono tracking-wider pointer-events-none whitespace-nowrap shadow-lg backdrop-blur-md transition-all ${
              activeAgent === 'bull' 
                ? 'bg-black/90 border border-emerald-400 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.5)]' 
                : 'bg-black/70 border border-zinc-800 text-zinc-400'
            }`}>
              🐂 Bull Agent
            </div>
          </Html>
        </group>
      </Float>

      {/* 5. BEAR AGENT NODE — Crimson Crystal */}
      <Float speed={2.0} floatIntensity={0.5} position={[3.4, -1.3, 0.6]}>
        <group onClick={() => handleNodeClick('bear', 'debate')} className="cursor-pointer">
          <Icosahedron ref={bearRef} args={[0.5, 1]}>
            <meshPhysicalMaterial
              color="#F43F5E"
              emissive="#E11D48"
              emissiveIntensity={activeAgent === 'bear' ? 2.6 : 0.9}
              roughness={0.08}
              metalness={0.9}
              clearcoat={1.0}
            />
          </Icosahedron>
          <pointLight color="#F43F5E" intensity={activeAgent === 'bear' ? 4 : 1.2} distance={4} />

          <Html position={[0, -0.85, 0]} center distanceFactor={12}>
            <div className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono tracking-wider pointer-events-none whitespace-nowrap shadow-lg backdrop-blur-md transition-all ${
              activeAgent === 'bear' 
                ? 'bg-black/90 border border-rose-400 text-rose-300 shadow-[0_0_15px_rgba(244,63,94,0.5)]' 
                : 'bg-black/70 border border-zinc-800 text-zinc-400'
            }`}>
              🐻 Bear Agent
            </div>
          </Html>
        </group>
      </Float>

      {/* 6. WATCHER AGENT NODE — Gold Sonar Radar */}
      <Float speed={1.5} floatIntensity={0.3} position={[0, -2.4, 0.4]}>
        <group onClick={() => handleNodeClick('watcher', 'watcher')} className="cursor-pointer">
          <Octahedron ref={watcherRef} args={[0.48, 0]}>
            <meshPhysicalMaterial
              color="#D4AF37"
              emissive="#E6C36A"
              emissiveIntensity={activeAgent === 'watcher' ? 2.4 : 0.8}
              roughness={0.08}
              metalness={0.96}
              clearcoat={1.0}
            />
          </Octahedron>

          <Ring ref={radarWaveRef} args={[0.55, 0.62, 32]} rotation={[-Math.PI / 2, 0, 0]}>
            <meshBasicMaterial color="#E6C36A" transparent opacity={0.6} side={THREE.DoubleSide} />
          </Ring>
          <pointLight color="#E6C36A" intensity={activeAgent === 'watcher' ? 3.5 : 1} distance={4} />

          <Html position={[0, -0.8, 0]} center distanceFactor={12}>
            <div className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono tracking-wider pointer-events-none whitespace-nowrap shadow-lg backdrop-blur-md transition-all ${
              activeAgent === 'watcher' 
                ? 'bg-black/90 border border-amber-400 text-amber-200 shadow-[0_0_15px_rgba(230,195,106,0.5)]' 
                : 'bg-black/70 border border-zinc-800 text-zinc-400'
            }`}>
              👁️ Watcher (24/7 Radar)
            </div>
          </Html>
        </group>
      </Float>

    </group>
  );
};
