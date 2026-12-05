/**
 * FinCrew AI — 3D Stage Camera Focus Targets
 * Maps both view sections and individual 3D agent nodes (matching AgentNodes3D.jsx coordinates)
 * so voice commands, node clicks, and pipeline steps smoothly steer the camera.
 */

export const CAMERA_TARGETS = {
  // Core & Layout Sections
  hero: { pos: [0, 0, 8.2], look: [0, 0, 0] },
  core: { pos: [0, 0, 8.2], look: [0, 0, 0] },
  cockpit: { pos: [0, 0.8, 7.5], look: [0, 0, 0] },
  phase1: { pos: [-2.6, 1.8, 5.2], look: [-2.2, 1.5, 0.3] },
  phase2: { pos: [3.4, 0.3, 5.2], look: [3.3, 0.1, 0.6] },
  phase3: { pos: [0, -2.2, 5.0], look: [0, -2.3, 0.4] },
  charts: { pos: [0, 0.2, 8.0], look: [0, 0, 0] },
  architecture: { pos: [0, 1.2, 8.5], look: [0, 0, 0] },

  // Individual 3D Agent Nodes (synced with AgentNodes3D.jsx positions)
  researcher: { pos: [-3.4, 1.3, 4.4], look: [-3.6, 1.1, 0.4] },
  analyst: { pos: [-2.8, -1.3, 4.8], look: [-3.0, -1.5, 0.8] },
  factchecker: { pos: [-0.8, 2.5, 4.4], look: [-0.8, 2.4, 0.2] },
  debate: { pos: [3.2, 0.1, 5.2], look: [3.2, 0.0, 0.6] },
  bull: { pos: [3.0, 1.3, 4.4], look: [3.0, 1.2, 0.6] },
  bear: { pos: [3.4, -1.2, 4.4], look: [3.4, -1.3, 0.6] },
  watcher: { pos: [0, -2.2, 4.6], look: [0, -2.4, 0.4] },
};

export const resolveCameraTarget = (cameraFocus, activeSection = 'hero') => {
  if (cameraFocus && cameraFocus !== 'core' && CAMERA_TARGETS[cameraFocus]) {
    return CAMERA_TARGETS[cameraFocus];
  }
  return CAMERA_TARGETS[activeSection] || CAMERA_TARGETS.hero;
};
