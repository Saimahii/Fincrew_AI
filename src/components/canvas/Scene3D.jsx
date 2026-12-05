import React, { useRef, useEffect, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { FinleyCore } from './FinleyCore';
import { AgentNodes3D } from './AgentNodes3D';
import { DataStreamLasers } from './DataStreamLasers';
import { ParticleGrid } from './ParticleGrid';
import { Floating3DDataPoints } from './Floating3DDataPoints';
import { FallingGoldArtifacts } from './FallingGoldArtifacts';
import { useFinCrew } from '../../context/FinCrewContext';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { resolveCameraTarget } from './cameraTargets';

const SmoothScrollCamera = ({ isZenMode }) => {
  const { cameraFocus } = useFinCrew();
  const { camera } = useThree();
  const lookTarget = useRef(new THREE.Vector3(0, 0, 0));
  const [activeSection, setActiveSection] = useState('hero');

  useEffect(() => {
    if (isZenMode) return;
    const handleScroll = () => {
      const sections = ['hero', 'cockpit', 'phase1', 'phase2', 'phase3', 'charts', 'architecture'];
      const scrollPos = window.scrollY + window.innerHeight * 0.35;

      for (const id of sections) {
        const el = document.getElementById(id);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPos >= top && scrollPos < top + height) {
            setActiveSection(id);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isZenMode]);

  useFrame((state, delta) => {
    if (isZenMode) return; // In Zen mode, let OrbitControls have full manual control

    const target = resolveCameraTarget(cameraFocus, activeSection);

    const destPos = new THREE.Vector3(...target.pos);
    const destLook = new THREE.Vector3(...target.look);

    const mouseX = (state.pointer.x * 0.3);
    const mouseY = (state.pointer.y * 0.3);
    destPos.x += mouseX;
    destPos.y += mouseY;

    camera.position.lerp(destPos, delta * 3.2);
    lookTarget.current.lerp(destLook, delta * 3.8);
    camera.lookAt(lookTarget.current);
  });

  return null;
};

export const Scene3D = ({ isZenMode = false }) => {
  const [isTabVisible, setIsTabVisible] = useState(
    typeof document !== 'undefined' ? !document.hidden : true
  );
  const [contextLost, setContextLost] = useState(false);

  // Throttle WebGL render loop automatically when tab is hidden or minimized
  useEffect(() => {
    const handleVisibilityChange = () => {
      setIsTabVisible(!document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  if (contextLost) {
    return (
      <div className="w-full h-full absolute inset-0 z-0 bg-gradient-to-b from-[#06060b] via-[#090912] to-[#040407] pointer-events-none" />
    );
  }

  return (
    <div className={`w-full h-full absolute inset-0 z-0 ${isZenMode ? 'pointer-events-auto cursor-grab active:cursor-grabbing' : 'pointer-events-none'}`}>
      <ErrorBoundary
        title="3D Interactive Stage Standby"
        fallback={<div className="w-full h-full bg-gradient-to-b from-[#06060b] via-[#0a0a14] to-[#040407]" />}
      >
        <Canvas
          dpr={[1, 2]}
          frameloop={isTabVisible ? 'always' : 'demand'}
          camera={{ position: [0, 0, 8.2], fov: 45 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            const handleLost = (e) => {
              e.preventDefault();
              setContextLost(true);
            };
            const handleRestored = () => {
              setContextLost(false);
            };
            canvas.addEventListener('webglcontextlost', handleLost, false);
            canvas.addEventListener('webglcontextrestored', handleRestored, false);
          }}
        >
          {/* Luxury Warm Gold & Obsidian Studio Lighting */}
          <ambientLight intensity={0.45} />
          <directionalLight position={[10, 10, 10]} intensity={1.5} color="#E6C36A" />
          <directionalLight position={[-10, -10, -10]} intensity={0.6} color="#71717A" />
          <pointLight position={[0, 6, 2]} intensity={2.2} color="#F3E5AB" />
          <pointLight position={[0, -4, -2]} intensity={1.4} color="#D4AF37" />

          {/* Camera Dynamics */}
          <SmoothScrollCamera isZenMode={isZenMode} />

          {/* 3D Scene Objects */}
          <ParticleGrid />
          <FallingGoldArtifacts />
          <FinleyCore />
          <AgentNodes3D />
          <DataStreamLasers />
          <Floating3DDataPoints />

          {/* Free 360 OrbitControls in Zen/Full 3D Mode */}
          {isZenMode && (
            <OrbitControls 
              enableZoom={true} 
              enablePan={true} 
              maxDistance={18}
              minDistance={3.5}
              rotateSpeed={0.7}
              dampingFactor={0.05}
            />
          )}
        </Canvas>
      </ErrorBoundary>
    </div>
  );
};
