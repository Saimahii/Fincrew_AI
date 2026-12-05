import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, Sphere, Torus, Icosahedron } from '@react-three/drei';
import * as THREE from 'three';
import { useFinCrew } from '../../context/FinCrewContext';

export const FinleyCore = () => {
  const { isSpeaking, isListening, audioLevel, activeAgent } = useFinCrew();

  const coreGroupRef = useRef();
  const innerCrystalRef = useRef();
  const ring1Ref = useRef();
  const ring2Ref = useRef();
  const ring3Ref = useRef();
  const energyOrbRef = useRef();

  useFrame((state, delta) => {
    const time = state.clock.getElapsedTime();

    // Harmonic rotation of precision rings
    if (ring1Ref.current) {
      ring1Ref.current.rotation.x = time * 0.45;
      ring1Ref.current.rotation.y = time * 0.25;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.y = -time * 0.35;
      ring2Ref.current.rotation.z = time * 0.2;
    }
    if (ring3Ref.current) {
      ring3Ref.current.rotation.x = -time * 0.2;
      ring3Ref.current.rotation.z = -time * 0.4;
    }

    // Inner Faceted Crystal Slow Rotation
    if (innerCrystalRef.current) {
      innerCrystalRef.current.rotation.y += delta * 0.3;
      innerCrystalRef.current.rotation.x = Math.sin(time * 0.5) * 0.15;
    }

    // Gentle Breathing / Audio reactivity scale
    const breath = 1 + Math.sin(time * 1.8) * 0.03 + (audioLevel * 0.25);
    if (coreGroupRef.current) {
      coreGroupRef.current.scale.lerp(new THREE.Vector3(breath, breath, breath), delta * 6);
    }

    // Energy Orb Pulsing Light
    if (energyOrbRef.current) {
      const pulse = 0.85 + Math.sin(time * 3.5) * 0.15 + (isSpeaking ? 0.3 : 0);
      energyOrbRef.current.scale.set(pulse, pulse, pulse);
    }
  });

  // Dynamic semantic lighting
  const primaryGold = '#E6C36A';
  const lightGold = '#FFF3D1';
  const activeGlow = isListening ? '#F59E0B' : isSpeaking ? '#FFFBEB' : activeAgent === 'bull' ? '#10B981' : activeAgent === 'bear' ? '#F43F5E' : primaryGold;

  return (
    <Float speed={1.6} rotationIntensity={0.2} floatIntensity={0.5}>
      <group ref={coreGroupRef} position={[0, 0, 0]}>
        
        {/* Core Center Studio Light */}
        <pointLight color={activeGlow} intensity={isSpeaking ? 8 : 4.5} distance={14} />
        <pointLight color="#D4AF37" intensity={2.5} distance={8} position={[0, -2, 1]} />

        {/* 1. Innermost Luminous Golden Singularity */}
        <Sphere ref={energyOrbRef} args={[0.42, 32, 32]}>
          <meshBasicMaterial color={activeGlow} transparent opacity={0.95} />
        </Sphere>

        {/* 2. Faceted Dark Obsidian & Gold Crystal Geode */}
        <Icosahedron ref={innerCrystalRef} args={[0.92, 1]}>
          <meshPhysicalMaterial
            color="#08080E"
            emissive={activeGlow}
            emissiveIntensity={isSpeaking ? 0.6 : 0.25}
            roughness={0.08}
            metalness={0.88}
            clearcoat={1.0}
            clearcoatRoughness={0.05}
            reflectivity={0.9}
            transparent
            opacity={0.88}
          />
        </Icosahedron>

        {/* 3. Outer Smoked Glass Shell */}
        <Sphere args={[1.32, 48, 48]}>
          <meshPhysicalMaterial
            color="#0B0B14"
            roughness={0.04}
            transmission={0.65}
            thickness={1.2}
            ior={1.45}
            reflectivity={0.95}
            clearcoat={1.0}
            transparent
            opacity={0.55}
          />
        </Sphere>

        {/* 4. Precision Astrolabe Ring 1 — Polished Champagne Gold */}
        <group ref={ring1Ref}>
          <Torus args={[1.72, 0.024, 24, 120]}>
            <meshStandardMaterial
              color="#E6C36A"
              emissive="#D4AF37"
              emissiveIntensity={1.2}
              roughness={0.04}
              metalness={0.98}
            />
          </Torus>
        </group>

        {/* 5. Precision Astrolabe Ring 2 — Radiant Warm Gold */}
        <group ref={ring2Ref}>
          <Torus args={[2.02, 0.018, 24, 120]}>
            <meshStandardMaterial
              color="#F5E6BE"
              emissive="#E6C36A"
              emissiveIntensity={0.9}
              roughness={0.04}
              metalness={0.98}
            />
          </Torus>
        </group>

        {/* 6. Outer Astrolabe Ring 3 — Brushed Titanium Gold */}
        <group ref={ring3Ref}>
          <Torus args={[2.32, 0.014, 24, 120]}>
            <meshStandardMaterial
              color="#D4AF37"
              emissive="#997A15"
              emissiveIntensity={0.7}
              roughness={0.08}
              metalness={0.95}
            />
          </Torus>
        </group>

      </group>
    </Float>
  );
};
