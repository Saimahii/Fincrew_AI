import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Box, Octahedron, Icosahedron, Sparkles } from '@react-three/drei';
import * as THREE from 'three';

export const FallingGoldArtifacts = () => {
  const groupRef = useRef();

  // 35 elegant floating gold and diamond crystal artifacts
  const artifacts = useMemo(() => {
    const items = [];
    for (let i = 0; i < 35; i++) {
      items.push({
        id: i,
        pos: [
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 20 + 3,
          (Math.random() - 0.5) * 8 - 1,
        ],
        rotSpeed: [
          (Math.random() - 0.5) * 0.8,
          (Math.random() - 0.5) * 0.8,
          (Math.random() - 0.5) * 0.8,
        ],
        fallSpeed: Math.random() * 0.5 + 0.25,
        scale: Math.random() * 0.22 + 0.08,
        type: i % 3,
        color: i % 3 === 0 ? '#FFF3D1' : i % 3 === 1 ? '#E6C36A' : '#D4AF37',
      });
    }
    return items;
  }, []);

  useFrame((state, delta) => {
    const scrollY = window.scrollY || 0;
    const scrollMultiplier = 1 + Math.min(scrollY / 800, 2);

    if (groupRef.current) {
      groupRef.current.children.forEach((child, idx) => {
        const item = artifacts[idx];
        if (!item) return;

        // Smooth falling with slow rotational drift
        child.position.y -= delta * item.fallSpeed * scrollMultiplier;
        child.rotation.x += delta * item.rotSpeed[0];
        child.rotation.y += delta * item.rotSpeed[1];
        child.rotation.z += delta * item.rotSpeed[2];

        // Respawn smoothly when reaching bottom
        if (child.position.y < -10) {
          child.position.y = 12;
          child.position.x = (Math.random() - 0.5) * 14;
        }
      });
    }
  });

  return (
    <group>
      {/* Floating Gold Artifacts Group */}
      <group ref={groupRef}>
        {artifacts.map((item) => (
          <group key={item.id} position={item.pos} scale={[item.scale, item.scale, item.scale]}>
            {item.type === 0 && (
              <Box args={[1, 1, 1]}>
                <meshStandardMaterial
                  color={item.color}
                  emissive={item.color}
                  emissiveIntensity={0.6}
                  roughness={0.1}
                  metalness={0.96}
                  transparent
                  opacity={0.8}
                />
              </Box>
            )}

            {item.type === 1 && (
              <Octahedron args={[0.8, 0]}>
                <meshStandardMaterial
                  color={item.color}
                  emissive={item.color}
                  emissiveIntensity={0.8}
                  roughness={0.06}
                  metalness={0.98}
                  transparent
                  opacity={0.85}
                />
              </Octahedron>
            )}

            {item.type === 2 && (
              <Icosahedron args={[0.7, 0]}>
                <meshStandardMaterial
                  color={item.color}
                  emissive={item.color}
                  emissiveIntensity={0.9}
                  roughness={0.06}
                  metalness={0.98}
                  transparent
                  opacity={0.85}
                />
              </Icosahedron>
            )}
          </group>
        ))}
      </group>

      {/* Warm Golden Nanite Dust Atmosphere */}
      <Sparkles
        count={80}
        scale={[16, 12, 12]}
        size={2.2}
        speed={0.4}
        opacity={0.7}
        color="#F5E6BE"
      />
    </group>
  );
};
