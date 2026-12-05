import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Grid, Sparkles } from '@react-three/drei';

export const ParticleGrid = () => {
  const particlesRef = useRef();

  useFrame((state, delta) => {
    if (particlesRef.current) {
      particlesRef.current.rotation.y += delta * 0.025;
      particlesRef.current.rotation.x += delta * 0.008;
    }
  });

  return (
    <group>
      {/* Dynamic Cyber Grid Floor with Warm Gold & Dark Obsidian Tones */}
      <group position={[0, -3.8, 0]}>
        <Grid
          renderOrder={-1}
          position={[0, 0, 0]}
          infiniteGrid
          cellSize={0.8}
          cellThickness={0.6}
          cellColor="#D4AF37"
          sectionSize={3.2}
          sectionThickness={1.0}
          sectionColor="#E6C36A"
          fadeDistance={28}
          fadeStrength={1.8}
        />
      </group>

      {/* Floating Ambient Warm Gold Dust Particles */}
      <group ref={particlesRef}>
        <Sparkles
          count={140}
          scale={[16, 12, 16]}
          size={2.4}
          speed={0.5}
          opacity={0.65}
          color="#F3E5AB"
        />
        <Sparkles
          count={60}
          scale={[12, 8, 12]}
          size={3.2}
          speed={0.7}
          opacity={0.8}
          color="#D4AF37"
        />
      </group>
    </group>
  );
};
