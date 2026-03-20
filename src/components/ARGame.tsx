import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { motion, AnimatePresence } from 'motion/react';
import { Camera, Hand, Loader2, RotateCcw, X, Zap, Trophy, RotateCw, ExternalLink, Smartphone, Move, ZoomIn } from 'lucide-react';

interface ARGameProps {
  onExit: () => void;
}

const ARGame: React.FC<ARGameProps> = ({ onExit }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const uiRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'ready' | 'loading' | 'placing' | 'playing'>('ready');
  const [showManualPlace, setShowManualPlace] = useState(false);
  const [showSafariInstructions, setShowSafariInstructions] = useState(false);
  const [is3DMode, setIs3DMode] = useState(false);
  const is3DModeRef = useRef(false);
  const [hasWon, setHasWon] = useState(false);
  const [credits, setCredits] = useState(100);
  const [navMode, setNavMode] = useState<'rotate' | 'pan' | 'zoom' | 'none'>('none');
  const [error, setError] = useState<string | null>(null);

  // Three.js refs
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const hitTestSourceRef = useRef<any>(null);
  const hitTestSourceRequestedRef = useRef(false);
  const reticleRef = useRef<THREE.Mesh | null>(null);
  const slotMachineRef = useRef<THREE.Group | null>(null);
  const reelsRef = useRef<THREE.Mesh[]>([]);
  const beamsRef = useRef<THREE.Mesh[]>([]);
  const pulsingGlowRef = useRef<THREE.Mesh | null>(null);
  const handleRef = useRef<THREE.Group | null>(null);
  const screenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const screenTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const isSpinningRef = useRef(false);
  const raycasterRef = useRef(new THREE.Raycaster());
  const ambienceStartedRef = useRef(false);
  const spinCountRef = useRef(0);
  const targetRotationsRef = useRef<number[]>([0, 0, 0]);
  
  // Scaling refs
  const initialPinchDistanceRef = useRef<number | null>(null);
  const initialScaleRef = useRef<THREE.Vector3>(new THREE.Vector3(1, 1, 1));
  
  // Handle dragging refs
  const isDraggingHandleRef = useRef(false);
  const initialHandleTouchYRef = useRef(0);

  // Audio refs
    const audioContextRef = useRef<AudioContext | null>(null);
    const bgMusicSourceRef = useRef<AudioBufferSourceNode | null>(null);
    const hasPlayedMusicRef = useRef(false);
    const soundsRef = useRef<{ [key: string]: AudioBuffer }>({});

  const statusRef = useRef<'ready' | 'loading' | 'placing' | 'playing'>('ready');

  const [debugInfo, setDebugInfo] = useState<string>('');

  const applyNavMode = (controls: OrbitControls, mode: 'rotate' | 'pan' | 'zoom' | 'none') => {
    // Reset all
    controls.enableRotate = false;
    controls.enablePan = false;
    controls.enableZoom = true; // Always allow zoom via pinch/scroll
    
    if (mode === 'rotate') {
      controls.enableRotate = true;
      controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
      controls.touches.ONE = THREE.TOUCH.ROTATE;
    } else if (mode === 'pan') {
      controls.enablePan = true;
      controls.mouseButtons.LEFT = THREE.MOUSE.PAN;
      controls.touches.ONE = THREE.TOUCH.PAN;
    } else if (mode === 'zoom') {
      // Mouse left click becomes zoom
      controls.mouseButtons.LEFT = THREE.MOUSE.DOLLY;
      // Touch one finger becomes zoom (dolly)
      controls.touches.ONE = THREE.TOUCH.DOLLY_PAN;
    } else if (mode === 'none') {
      // Disable all primary interactions to prevent drifting
      controls.mouseButtons.LEFT = -1 as any; // No button
      controls.touches.ONE = -1 as any; // No touch
    }
    
    controls.update();
  };

  useEffect(() => {
    if (controlsRef.current) {
      applyNavMode(controlsRef.current, navMode);
    }
  }, [navMode]);

  const updateSlotMachineScreen = (balance: number, bet: number) => {
    if (!screenCanvasRef.current || !screenTextureRef.current) return;
    const canvas = screenCanvasRef.current;
    const ctx = canvas.getContext('2d')!;
    
    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#111111');
    grad.addColorStop(1, '#000000');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    
    // Decorative border
    ctx.strokeStyle = '#00ff00';
    ctx.lineWidth = 10;
    ctx.strokeRect(20, 20, 472, 472);
    
    // Header
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic bold 60px Arial';
    ctx.textAlign = 'right';
    ctx.fillText('BET', 250, 80);
    ctx.fillStyle = '#00ff00';
    ctx.textAlign = 'left';
    ctx.fillText('99', 260, 80);
    
    // Reel background
    ctx.fillStyle = '#000000';
    ctx.fillRect(40, 180, 432, 180);
    ctx.strokeStyle = '#00ff00';
    ctx.strokeRect(40, 180, 432, 180);
    
    // Bottom info area (The "Yellow Square" area)
    ctx.fillStyle = '#111111';
    ctx.fillRect(50, 370, 412, 110);
    ctx.strokeStyle = '#00ff00';
    ctx.lineWidth = 2;
    ctx.strokeRect(50, 370, 412, 110);

    ctx.fillStyle = '#00ff00';
    ctx.textAlign = 'center';
    ctx.font = 'bold 32px Arial';
    ctx.fillText(`BANKROLL: $${balance}`, 256, 405);
    
    ctx.font = 'bold 24px Arial';
    ctx.fillText(`BET: $${bet}`, 256, 435);
    
    ctx.font = 'bold 18px Arial';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PINCH ZOOM TO SCALE MACHINE', 256, 465);
    
    // Pay Table on the UI
    ctx.fillStyle = '#00ff00';
    ctx.font = 'bold 12px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('777: $500', 60, 110);
    ctx.fillText('💎💎💎: $200', 60, 130);
    ctx.fillText('🔔🔔🔔: $100', 60, 150);
    ctx.fillText('🎰🎰🎰: $50', 60, 170);

    screenTextureRef.current.needsUpdate = true;
  };

  useEffect(() => {
    if (status === 'playing') {
      updateSlotMachineScreen(credits, 5);
    }
  }, [credits, status]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    const style = document.createElement('style');
    style.innerHTML = `
      .ar-active, .ar-active body, .ar-active #root {
        background: transparent !important;
        background-color: transparent !important;
      }
      canvas {
        background: transparent !important;
      }
    `;
    document.head.appendChild(style);
    
    if (status !== 'ready') {
      document.documentElement.style.setProperty('background', 'transparent', 'important');
      document.body.style.setProperty('background', 'transparent', 'important');
      const root = document.getElementById('root');
      if (root) root.style.setProperty('background', 'transparent', 'important');
      document.documentElement.classList.add('ar-active');
    } else {
      document.documentElement.style.background = '';
      document.body.style.background = '';
      const root = document.getElementById('root');
      if (root) root.style.background = '';
      document.documentElement.classList.remove('ar-active');
    }
    return () => {
      document.head.removeChild(style);
      document.documentElement.style.background = '';
      document.body.style.background = '';
      document.documentElement.classList.remove('ar-active');
    };
  }, [status]);

  useEffect(() => {
    let timer: any;
    if (status === 'placing') {
      timer = setTimeout(() => setShowManualPlace(true), 5000);
    } else {
      setShowManualPlace(false);
    }
    return () => clearTimeout(timer);
  }, [status]);

  const manualPlace = () => {
    if (!slotMachineRef.current || !cameraRef.current) return;
    const camera = cameraRef.current;
    const slotMachine = slotMachineRef.current;
    
    // Get camera direction
    const direction = new THREE.Vector3(0, 0, -1);
    direction.applyQuaternion(camera.quaternion);
    
    // Place 1.2 meters in front of camera
    const targetPos = camera.position.clone().add(direction.multiplyScalar(1.2));
    targetPos.y -= 0.5; // Slightly below camera level
    
    slotMachine.position.copy(targetPos);
    // Face the camera but stay upright
    const lookAtPos = camera.position.clone();
    lookAtPos.y = slotMachine.position.y;
    slotMachine.lookAt(lookAtPos);
    
    slotMachine.visible = true;
    setStatus('playing');
    if (reticleRef.current) reticleRef.current.visible = false;
  };

  const startAR = async () => {
    if (!rendererRef.current) return;
    setStatus('loading');
    
    if (!audioContextRef.current) {
      await initAudio();
    }
    const ctx = audioContextRef.current;
    if (ctx && ctx.state === 'suspended') {
      await ctx.resume();
    }

    // Check for WebXR support
    if (!navigator.xr) {
      const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
      if (isIOS) {
        setShowSafariInstructions(true);
        setStatus('ready');
      } else {
        setError('WebXR not found. Please use a mobile browser with AR support.');
      }
      return;
    }

    const sessionInit: any = { 
      requiredFeatures: ['hit-test'],
      optionalFeatures: ['dom-overlay', 'local-floor'],
      domOverlay: { root: uiRef.current }
    };

    try {
      const supported = await navigator.xr.isSessionSupported('immersive-ar');
      if (supported) {
        const session = await navigator.xr.requestSession('immersive-ar', sessionInit);
        await rendererRef.current.xr.setSession(session);
        
        try {
          rendererRef.current.xr.setReferenceSpaceType('local-floor');
        } catch (e) {
          rendererRef.current.xr.setReferenceSpaceType('local');
        }
        
        setStatus('placing');
        
        // Play background music as soon as AR starts
        if (audioContextRef.current && soundsRef.current['bg-music-2'] && !hasPlayedMusicRef.current) {
          const ctx = audioContextRef.current;
          if (ctx.state === 'suspended') await ctx.resume();
          const source = ctx.createBufferSource();
          source.buffer = soundsRef.current['bg-music-2'];
          source.loop = false; // Play only once on start
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.2, ctx.currentTime);
          source.connect(gain);
          gain.connect(ctx.destination);
          source.start();
          bgMusicSourceRef.current = source;
          hasPlayedMusicRef.current = true;
        }
      } else {
        // If AR is not supported but WebXR exists, maybe try VR or just fallback
        const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
        if (isIOS) {
          setShowSafariInstructions(true);
          setStatus('ready');
        } else {
          setError('AR not supported on this device/browser.');
        }
      }
    } catch (e) {
      setError('Failed to start AR session: ' + (e as Error).message);
    }
  };

  const createEnvironmentMap = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    
    // Create a gradient for the environment
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#00ff00'); // Green top
    grad.addColorStop(0.5, '#000000'); // Black middle
    grad.addColorStop(1, '#ffffff'); // White bottom
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    
    // Add some bright spots for highlights
    for (let i = 0; i < 10; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 256;
      const r = Math.random() * 50 + 10;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    
    const texture = new THREE.CanvasTexture(canvas);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    return texture;
  };

  const start3DMode = async () => {
    if (!rendererRef.current || !sceneRef.current || !cameraRef.current) return;
    setStatus('loading');
    
    if (!audioContextRef.current) {
      await initAudio();
    }
    
    setIs3DMode(true);
    is3DModeRef.current = true;
    rendererRef.current.xr.enabled = false;
    
    // Setup 3D scene background
    const scene = sceneRef.current;
    scene.background = new THREE.Color(0x050505);
    
    // Add environment map for reflections (already added in main setup but ensuring it's here too)
    if (!scene.environment) {
      const envMap = createEnvironmentMap();
      scene.environment = envMap;
    }
    
    // Setup OrbitControls
    const camera = cameraRef.current;
    camera.position.set(0, 1, 1); // Move camera back and up to see the machine
    camera.lookAt(0, 0.5, -2);
    
    const controls = new OrbitControls(camera, rendererRef.current.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.screenSpacePanning = true; 
    controls.minDistance = 0.5;
    controls.maxDistance = 10;
    controls.target.set(0, 0.5, -2);
    controlsRef.current = controls;
    
    // Apply current nav mode to new controls
    applyNavMode(controls, navMode);
    
    // Place slot machine
    if (slotMachineRef.current) {
      slotMachineRef.current.position.set(0, -0.5, -2);
      slotMachineRef.current.visible = true;
    }
    
    setStatus('playing');
    startAmbience();
    
    // Play background music
    if (audioContextRef.current && soundsRef.current['bg-music-2'] && !hasPlayedMusicRef.current) {
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') await ctx.resume();
      const source = ctx.createBufferSource();
      source.buffer = soundsRef.current['bg-music-2'];
      source.loop = false;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start();
      bgMusicSourceRef.current = source;
      hasPlayedMusicRef.current = true;
    }
  };

  useEffect(() => {
    if (!containerRef.current) return;

    // Initialize Three.js
    const scene = new THREE.Scene();
    scene.background = null;
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.01, 20);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ 
      antialias: true, 
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
      premultipliedAlpha: false
    });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);
    renderer.setClearAlpha(0);
    renderer.xr.enabled = true;
    renderer.domElement.style.background = 'transparent';
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.top = '0';
    renderer.domElement.style.left = '0';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    containerRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const light = new THREE.HemisphereLight(0xffffff, 0xbbbbff, 1);
    light.position.set(0.5, 1, 0.25);
    scene.add(light);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1);
    dirLight.position.set(5, 10, 7.5);
    scene.add(dirLight);

    // Add environment map for reflections in all modes
    const envMap = createEnvironmentMap();
    scene.environment = envMap;

    // Add "Studio" spotlights for glossy highlights from multiple angles
    const spot1 = new THREE.SpotLight(0xffffff, 10);
    spot1.position.set(2, 5, 2);
    spot1.angle = Math.PI / 6;
    spot1.penumbra = 0.5;
    scene.add(spot1);

    const spot2 = new THREE.SpotLight(0x00ff00, 10);
    spot2.position.set(-2, 5, 2);
    spot2.angle = Math.PI / 6;
    spot2.penumbra = 0.5;
    scene.add(spot2);

    const spot3 = new THREE.SpotLight(0xffffff, 10);
    spot3.position.set(2, 5, -2);
    spot3.angle = Math.PI / 6;
    spot3.penumbra = 0.5;
    scene.add(spot3);

    const spot4 = new THREE.SpotLight(0x00ff00, 10);
    spot4.position.set(-2, 5, -2);
    spot4.angle = Math.PI / 6;
    spot4.penumbra = 0.5;
    scene.add(spot4);

    const spot5 = new THREE.SpotLight(0xffffff, 15);
    spot5.position.set(0, 8, 0);
    spot5.angle = Math.PI / 4;
    spot5.penumbra = 0.3;
    scene.add(spot5);

    // Reticle for placement
    const reticleGeometry = new THREE.RingGeometry(0.1, 0.12, 32).rotateX(-Math.PI / 2);
    const reticleMaterial = new THREE.MeshBasicMaterial({ 
      color: 0x00ff00, 
      transparent: true, 
      opacity: 0.8,
      depthTest: false
    });
    const reticle = new THREE.Mesh(reticleGeometry, reticleMaterial);
    reticle.renderOrder = 999;
    
    // Add a small cylinder in the middle to make it more visible
    const centerGeom = new THREE.CylinderGeometry(0.01, 0.01, 0.05, 8);
    const centerMesh = new THREE.Mesh(centerGeom, reticleMaterial);
    centerMesh.position.y = 0.025;
    reticle.add(centerMesh);

    reticle.matrixAutoUpdate = false;
    reticle.visible = false;
    scene.add(reticle);
    reticleRef.current = reticle;

    // Create Slot Machine (Initial hidden)
    const slotMachine = createSlotMachine();
    slotMachine.visible = false;
    scene.add(slotMachine);
    slotMachineRef.current = slotMachine;

    // Audio setup
    initAudio();

    const onSelect = (event: any) => {
      const currentStatus = statusRef.current;
      const controller = event.target;
      
      if (reticle.visible && currentStatus === 'placing') {
        slotMachine.position.setFromMatrixPosition(reticle.matrix);
        slotMachine.quaternion.setFromRotationMatrix(reticle.matrix);
        slotMachine.visible = true;
        setStatus('playing');
        reticle.visible = false;
        startAmbience();
      } else if (currentStatus === 'playing' && !isSpinningRef.current) {
        // Raycast from controller to detect button click
        const tempMatrix = new THREE.Matrix4();
        tempMatrix.identity().extractRotation(controller.matrix);
        raycasterRef.current.ray.origin.setFromMatrixPosition(controller.matrix);
        raycasterRef.current.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);
        
        const intersects = raycasterRef.current.intersectObjects(slotMachine.children, true);
        
        if (intersects.length > 0) {
          const clickedObj = intersects[0].object;
          // Check if the buttons were clicked
          let action: 'song1' | 'song2' | 'spin' | null = null;
          
          const checkButton = (obj: THREE.Object3D) => {
            if (obj.name === "spinButton1") action = 'song1';
            if (obj.name === "spinButton2") action = 'song2';
            if (obj.name === "spinButtonMain") action = 'spin';
            if (obj.name.includes("slotHandle")) action = 'spin';
          };

          checkButton(clickedObj);
          clickedObj.traverseAncestors(checkButton);

          if (action === 'song1' || action === 'song2') {
            playSound(action);
          } else if (action === 'spin') {
            spin();
          }
        }
      }
    };

    // Pinch to zoom and handle swipe handling
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2 && slotMachineRef.current) {
        const dx = e.touches[0].pageX - e.touches[1].pageX;
        const dy = e.touches[0].pageY - e.touches[1].pageY;
        initialPinchDistanceRef.current = Math.sqrt(dx * dx + dy * dy);
        initialScaleRef.current.copy(slotMachineRef.current.scale);
      } else if (e.touches.length === 1 && statusRef.current === 'playing' && !isSpinningRef.current) {
        // Check if handle was touched
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect || !cameraRef.current || !slotMachineRef.current) return;
        
        const x = e.touches[0].clientX;
        const y = e.touches[0].clientY;
        
        const mouse = new THREE.Vector2();
        mouse.x = ((x - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((y - rect.top) / rect.height) * 2 + 1;
        
        raycasterRef.current.setFromCamera(mouse, cameraRef.current);
        const intersects = raycasterRef.current.intersectObjects(slotMachineRef.current.children, true);
        
        if (intersects.length > 0) {
          const clickedObj = intersects[0].object;
          if (clickedObj.name.includes("slotHandle")) {
            isDraggingHandleRef.current = true;
            initialHandleTouchYRef.current = y;
          }
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && initialPinchDistanceRef.current !== null && slotMachineRef.current) {
        const dx = e.touches[0].pageX - e.touches[1].pageX;
        const dy = e.touches[0].pageY - e.touches[1].pageY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        const scaleFactor = distance / initialPinchDistanceRef.current;
        const newScale = initialScaleRef.current.clone().multiplyScalar(scaleFactor);
        
        // Clamp scale
        const minScale = 0.1;
        const maxScale = 5.0;
        newScale.x = Math.max(minScale, Math.min(maxScale, newScale.x));
        newScale.y = Math.max(minScale, Math.min(maxScale, newScale.y));
        newScale.z = Math.max(minScale, Math.min(maxScale, newScale.z));
        
        slotMachineRef.current.scale.copy(newScale);
      } else if (e.touches.length === 1 && isDraggingHandleRef.current) {
        const currentY = e.touches[0].clientY;
        const diff = currentY - initialHandleTouchYRef.current;
        
        // If swiped down more than 50px, trigger spin
        if (diff > 50 && !isSpinningRef.current) {
          isDraggingHandleRef.current = false;
          spin();
        }
      }
    };

    const onTouchEnd = () => {
      initialPinchDistanceRef.current = null;
      isDraggingHandleRef.current = false;
    };

    const onMouseClick = (e: MouseEvent | TouchEvent) => {
      if (statusRef.current !== 'playing' || isSpinningRef.current) return;
      
      // Only handle single clicks/taps
      if ('touches' in e && e.touches.length > 1) return;
      
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || !cameraRef.current || !slotMachineRef.current) return;
      
      const x = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const y = 'touches' in e ? e.touches[0].clientY : e.clientY;
      
      const mouse = new THREE.Vector2();
      mouse.x = ((x - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((y - rect.top) / rect.height) * 2 + 1;
      
      raycasterRef.current.setFromCamera(mouse, cameraRef.current);
      const intersects = raycasterRef.current.intersectObjects(slotMachineRef.current.children, true);
      
      if (intersects.length > 0) {
        const clickedObj = intersects[0].object;
        let action: 'song1' | 'song2' | 'spin' | null = null;
        
        const checkButton = (obj: THREE.Object3D) => {
          if (obj.name === "spinButton1") action = 'song1';
          if (obj.name === "spinButton2") action = 'song2';
          if (obj.name === "spinButtonMain") action = 'spin';
          if (obj.name.includes("slotHandle")) action = 'spin';
        };

        checkButton(clickedObj);
        clickedObj.traverseAncestors(checkButton);

        if (action === 'song1' || action === 'song2') {
          playSound(action);
        } else if (action === 'spin') {
          spin();
        }
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (statusRef.current !== 'playing' || isSpinningRef.current) return;
      
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || !cameraRef.current || !slotMachineRef.current) return;
      
      const mouse = new THREE.Vector2();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      
      raycasterRef.current.setFromCamera(mouse, cameraRef.current);
      const intersects = raycasterRef.current.intersectObjects(slotMachineRef.current.children, true);
      
      if (intersects.length > 0) {
        const clickedObj = intersects[0].object;
        if (clickedObj.name.includes("slotHandle")) {
          isDraggingHandleRef.current = true;
          initialHandleTouchYRef.current = e.clientY;
        }
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (isDraggingHandleRef.current && !isSpinningRef.current) {
        const currentY = e.clientY;
        const diff = currentY - initialHandleTouchYRef.current;
        
        if (diff > 50) {
          isDraggingHandleRef.current = false;
          spin();
        }
      }
    };

    const onMouseUp = () => {
      isDraggingHandleRef.current = false;
    };

    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('click', onMouseClick);
    window.addEventListener('touchstart', onTouchStart);
    window.addEventListener('touchmove', onTouchMove);
    window.addEventListener('touchend', onTouchEnd);

    const controller = renderer.xr.getController(0);
    controller.addEventListener('select', onSelect);
    scene.add(controller);

    // Animation loop
    const animate = (timestamp: number, frame?: any) => {
      const currentStatus = statusRef.current;
      
      if (frame) {
        const referenceSpace = renderer.xr.getReferenceSpace();
        const session = renderer.xr.getSession();

        if (hitTestSourceRequestedRef.current === false && referenceSpace) {
          session?.requestReferenceSpace('viewer').then((viewerSpace) => {
            session?.requestHitTestSource?.({ space: viewerSpace })?.then((source) => {
              hitTestSourceRef.current = source;
            });
          });
          hitTestSourceRequestedRef.current = true;
        }

        if (hitTestSourceRef.current && referenceSpace) {
          const hitTestResults = frame.getHitTestResults(hitTestSourceRef.current);
          if (hitTestResults.length > 0) {
            const hit = hitTestResults[0];
            const pose = hit.getPose(referenceSpace);
            if (pose) {
              reticle.visible = currentStatus === 'placing';
              reticle.matrix.fromArray(pose.transform.matrix);
            }
          } else {
            reticle.visible = false;
          }
        }
      } else if (is3DModeRef.current && slotMachineRef.current) {
        // Update controls
        if (controlsRef.current) {
          controlsRef.current.update();
        }
      }

      // Spin animation
      if (isSpinningRef.current) {
        reelsRef.current.forEach((reel, i) => {
          reel.rotation.x += 0.2 + (i * 0.05);
        });
      }

      // Static beam animation (pulsing holographic effect)
      if (beamsRef.current.length > 0) {
        beamsRef.current.forEach((beam) => {
          const pulse = Math.sin(timestamp * 0.003) * 0.1 + 0.2;
          (beam.material as THREE.MeshPhysicalMaterial).opacity = pulse;
          (beam.material as THREE.MeshPhysicalMaterial).emissiveIntensity = 1.0 + Math.sin(timestamp * 0.003) * 1.0;
          
          // Subtle scale pulse for holographic flicker
          const scalePulse = 1.0 + Math.sin(timestamp * 0.01) * 0.01;
          beam.scale.set(scalePulse, 1, scalePulse);
        });
      }

      // Pulsing glow animation
      if (pulsingGlowRef.current) {
        const pulse = Math.sin(timestamp * 0.003) * 0.1 + 0.9;
        pulsingGlowRef.current.scale.set(pulse, pulse, pulse);
        (pulsingGlowRef.current.material as THREE.MeshPhysicalMaterial).emissiveIntensity = 2.0 + Math.sin(timestamp * 0.003) * 1.0;
      }

      if (timestamp % 60 === 0) {
        const session = renderer.xr.getSession();
        const hitSource = hitTestSourceRef.current ? 'OK' : 'WAIT';
        const reticleVis = reticle.visible ? 'VISIBLE' : 'HIDDEN';
        setDebugInfo(`Status: ${currentStatus} | Session: ${session ? session.visibilityState : 'None'} | Hit: ${hitSource} | Reticle: ${reticleVis}`);
        
        // Force transparency repeatedly
        if (currentStatus !== 'ready') {
          document.documentElement.style.setProperty('background', 'transparent', 'important');
          document.body.style.setProperty('background', 'transparent', 'important');
          const root = document.getElementById('root');
          if (root) root.style.setProperty('background', 'transparent', 'important');
          if (uiRef.current) uiRef.current.style.setProperty('background', 'transparent', 'important');
        }
      }

      renderer.render(scene, camera);
    };

    renderer.setAnimationLoop(animate);

    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('click', onMouseClick);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      renderer.setAnimationLoop(null);
      renderer.dispose();
      if (controlsRef.current) {
        controlsRef.current.dispose();
      }
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
    };
  }, []);

  const initAudio = async () => {
    try {
      const AudioContextClass = (window as any).AudioContext || (window as any).webkitAudioContext;
      audioContextRef.current = new AudioContextClass();
      
      // Load sounds
      const loadSound = async (name: string, url: string) => {
        try {
          const response = await fetch(url);
          const arrayBuffer = await response.arrayBuffer();
          const audioBuffer = await audioContextRef.current!.decodeAudioData(arrayBuffer);
          soundsRef.current[name] = audioBuffer;
        } catch (e) {
          console.error(`Failed to load sound: ${name}`, e);
        }
      };

      // Using local file for the slot machine music
      // Cha-ching sound for wins
      const p1 = loadSound('cha-ching', 'https://assets.mixkit.co/sfx/preview/mixkit-cash-register-purchase-257.mp3');
      // Background music - using the local files
      const p2 = loadSound('bg-music-1', '/super%20slot%20(1).mp3');
      const p3 = loadSound('bg-music-2', '/super%20slot.mp3');
      
      await Promise.all([p1, p2, p3]);
    } catch (e) {
      console.error('Audio init failed', e);
    }
  };

  const playSound = (type: 'spin' | 'win' | 'click' | 'song1' | 'song2') => {
    if (!audioContextRef.current) return;
    const ctx = audioContextRef.current;
    if (ctx.state === 'suspended') ctx.resume();
    
    // Stop any currently playing background music ONLY if we are starting a new song
    if ((type === 'song1' || type === 'song2') && bgMusicSourceRef.current) {
      try {
        bgMusicSourceRef.current.stop();
      } catch (e) {
        // Already stopped or not started
      }
      bgMusicSourceRef.current = null;
    }

    if (type === 'song1' && soundsRef.current['bg-music-1']) {
      const source = ctx.createBufferSource();
      const gainNode = ctx.createGain();
      gainNode.gain.value = 0.5; // Reduce volume by 50%
      source.buffer = soundsRef.current['bg-music-1'];
      source.connect(gainNode);
      gainNode.connect(ctx.destination);
      source.start();
      bgMusicSourceRef.current = source;
      hasPlayedMusicRef.current = true;
      return;
    }

    if (type === 'song2' && soundsRef.current['bg-music-2']) {
      const source = ctx.createBufferSource();
      const gainNode = ctx.createGain();
      gainNode.gain.value = 0.5; // Reduce volume by 50%
      source.buffer = soundsRef.current['bg-music-2'];
      source.connect(gainNode);
      gainNode.connect(ctx.destination);
      source.start();
      bgMusicSourceRef.current = source;
      hasPlayedMusicRef.current = true;
      return;
    }

    if (type === 'win' && soundsRef.current['cha-ching']) {
      const source = ctx.createBufferSource();
      source.buffer = soundsRef.current['cha-ching'];
      source.connect(ctx.destination);
      source.start();
      return;
    }

    if (type === 'click') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.setValueAtTime(400, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
    } else if (type === 'spin') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.setValueAtTime(100, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(300, ctx.currentTime + 2);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 2);
      osc.start();
      osc.stop(ctx.currentTime + 2);
    }
  };

  const startAmbience = () => {
    if (!audioContextRef.current || ambienceStartedRef.current) return;
    ambienceStartedRef.current = true;
    const ctx = audioContextRef.current;
    if (ctx.state === 'suspended') ctx.resume();

    // Low background hum
    const hum = ctx.createOscillator();
    const humGain = ctx.createGain();
    hum.type = 'sine';
    hum.frequency.setValueAtTime(50, ctx.currentTime);
    humGain.gain.setValueAtTime(0.01, ctx.currentTime);
    hum.connect(humGain);
    humGain.connect(ctx.destination);
    hum.start();

    // Random casino dings in the distance
    const scheduleDing = () => {
      if (statusRef.current === 'ready') return;
      
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.connect(g);
      g.connect(ctx.destination);
      
      const frequencies = [523.25, 659.25, 783.99, 1046.50, 1318.51];
      const freq = frequencies[Math.floor(Math.random() * frequencies.length)];
      
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      g.gain.setValueAtTime(0, ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.005, ctx.currentTime + 0.1);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.5);
      
      osc.start();
      osc.stop(ctx.currentTime + 1.5);
      
      setTimeout(scheduleDing, 2000 + Math.random() * 5000);
    };

    // Simple jazzy bass loop
    const playBass = () => {
      if (statusRef.current === 'ready') return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.connect(g);
      g.connect(ctx.destination);
      
      const notes = [110, 138.59, 164.81, 146.83]; // A2, C#3, E3, D3
      const note = notes[Math.floor(Date.now() / 500) % notes.length];
      
      osc.frequency.setValueAtTime(note, ctx.currentTime);
      g.gain.setValueAtTime(0, ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
      
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
      setTimeout(playBass, 500);
    };

    scheduleDing();
    playBass();
  };

  const createSlotMachine = () => {
    const group = new THREE.Group();

    // Base (Single Static Light Beam)
    const baseHeight = 0.7;
    beamsRef.current = [];
    
    const radius = 0.12;
    const baseGeom = new THREE.CylinderGeometry(radius * 0.8, radius, baseHeight, 32, 1, true);
    const baseMat = new THREE.MeshPhysicalMaterial({ 
      color: 0x00ff00, 
      transparent: true,
      opacity: 0.2, // Slightly more transparent
      emissive: 0x00ff00,
      emissiveIntensity: 2.0,
      roughness: 0,
      metalness: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const beam = new THREE.Mesh(baseGeom, baseMat);
    beam.position.y = baseHeight / 2;
    group.add(beam);
    beamsRef.current.push(beam);

    // Pulsing Glow on top of the beam
    const glowGeom = new THREE.SphereGeometry(0.15, 32, 32);
    const glowMat = new THREE.MeshPhysicalMaterial({
      color: 0x00ff00,
      transparent: true,
      opacity: 0.4, // Slightly more transparent
      emissive: 0x00ff00,
      emissiveIntensity: 3.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const pulsingGlow = new THREE.Mesh(glowGeom, glowMat);
    pulsingGlow.position.y = baseHeight;
    group.add(pulsingGlow);
    pulsingGlowRef.current = pulsingGlow;

    // Emitter at the bottom
    const emitterGeom = new THREE.CylinderGeometry(0.18, 0.18, 0.03, 32);
    const emitterMat = new THREE.MeshPhysicalMaterial({ color: 0x333333, metalness: 0.8, roughness: 0.2 });
    const emitter = new THREE.Mesh(emitterGeom, emitterMat);
    emitter.position.y = 0.01;
    group.add(emitter);

    // Body
    const bodyGeom = new THREE.BoxGeometry(0.4, 0.6, 0.3);
    const bodyMat = new THREE.MeshPhysicalMaterial({ 
      color: 0xffd700, // Glossy Metallic Gold
      roughness: 0.05, 
      metalness: 1.0,
      emissive: 0x332200,
      emissiveIntensity: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      reflectivity: 1.0
    });
    const body = new THREE.Mesh(bodyGeom, bodyMat);
    body.position.y = baseHeight + 0.3;
    group.add(body);

    // Rounded Top (Dome)
    const domeGeom = new THREE.CylinderGeometry(0.2, 0.2, 0.4, 32, 1, false, 0, Math.PI);
    const domeMat = new THREE.MeshPhysicalMaterial({ 
      color: 0x00ff00, // Glossy Green
      metalness: 0.9, 
      roughness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      emissive: 0x003300,
      emissiveIntensity: 0.2,
      reflectivity: 1.0
    });
    const dome = new THREE.Mesh(domeGeom, domeMat);
    dome.rotation.z = Math.PI / 2;
    dome.position.set(0, baseHeight + 0.6, 0);
    group.add(dome);

    // BET99 Logo on Dome
    const logoCanvas = document.createElement('canvas');
    logoCanvas.width = 512;
    logoCanvas.height = 128;
    const logoCtx = logoCanvas.getContext('2d')!;
    
    // Transparent background
    logoCtx.clearRect(0, 0, 512, 128);
    
    // Draw "BET" in white
    logoCtx.fillStyle = '#ffffff';
    logoCtx.font = 'italic bold 100px Arial';
    logoCtx.textAlign = 'right';
    logoCtx.textBaseline = 'middle';
    logoCtx.fillText('BET', 250, 64);
    
    // Draw "99" in green
    logoCtx.fillStyle = '#228b22'; // Forest Green
    logoCtx.textAlign = 'left';
    logoCtx.fillText('99', 260, 64);
    
    const logoTex = new THREE.CanvasTexture(logoCanvas);
    const logoGeom = new THREE.PlaneGeometry(0.3, 0.1);
    const logoMat = new THREE.MeshPhysicalMaterial({ 
      map: logoTex, 
      transparent: true,
      emissive: 0xffffff, 
      emissiveIntensity: 0.2,
      clearcoat: 0.5
    });
    const logo = new THREE.Mesh(logoGeom, logoMat);
    logo.position.set(0, baseHeight + 0.7, 0.11);
    group.add(logo);

    // Decorative frame around the screen
    const frameGeom = new THREE.BoxGeometry(0.42, 0.52, 0.05);
    const frameMat = new THREE.MeshPhysicalMaterial({ 
      color: 0xffd700, // Glossy Gold
      metalness: 1.0, 
      roughness: 0.05,
      emissive: 0x221100,
      emissiveIntensity: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.01
    });
    const frame = new THREE.Mesh(frameGeom, frameMat);
    frame.position.set(0, baseHeight + 0.35, 0.13);
    group.add(frame);

    // Kiosk Console (Slanted shelf for controls)
    const consoleGroup = new THREE.Group();
    consoleGroup.position.set(0, baseHeight + 0.05, 0.25); // Lower and slightly closer
    consoleGroup.rotation.x = -Math.PI / 4; // 45 degree slant
    group.add(consoleGroup);

    const shelfGeom = new THREE.BoxGeometry(0.45, 0.15, 0.03); // Slightly wider shelf for three buttons
    const shelfMat = new THREE.MeshPhysicalMaterial({ 
      color: 0x222222, 
      metalness: 0.9, 
      roughness: 0.1,
      clearcoat: 1.0 
    });
    const shelf = new THREE.Mesh(shelfGeom, shelfMat);
    consoleGroup.add(shelf);

    // Function to create a button label
    const createButtonLabel = (text: string, name: string, xPos: number, width: number = 0.13) => {
      const labelCanvas = document.createElement('canvas');
      labelCanvas.width = 512;
      labelCanvas.height = 128;
      const labelCtx = labelCanvas.getContext('2d')!;
      
      labelCtx.fillStyle = 'rgba(0, 0, 0, 0.9)';
      labelCtx.fillRect(0, 0, 512, 128);
      labelCtx.strokeStyle = '#00ff00';
      labelCtx.lineWidth = 12;
      labelCtx.strokeRect(10, 10, 492, 108);
      
      labelCtx.fillStyle = '#00ff00';
      labelCtx.font = 'bold 60px Arial';
      labelCtx.textAlign = 'center';
      labelCtx.textBaseline = 'middle';
      labelCtx.fillText(text, 256, 64);
      
      const labelTex = new THREE.CanvasTexture(labelCanvas);
      const labelGeom = new THREE.PlaneGeometry(width, 0.06);
      const labelMat = new THREE.MeshBasicMaterial({ map: labelTex, transparent: true });
      const label = new THREE.Mesh(labelGeom, labelMat);
      label.name = name;
      label.position.set(xPos, 0, 0.02);
      return label;
    };

    // Button 1: SONG 1
    const btn1 = createButtonLabel('SONG 1', 'spinButton1', -0.15);
    consoleGroup.add(btn1);

    // Button 2: SPIN
    const btnSpin = createButtonLabel('SPIN', 'spinButtonMain', 0, 0.1);
    consoleGroup.add(btnSpin);

    // Button 3: SONG 2
    const btn2 = createButtonLabel('SONG 2', 'spinButton2', 0.15);
    consoleGroup.add(btn2);

    // Coin Slot
    const slotGeom = new THREE.BoxGeometry(0.01, 0.05, 0.02);
    const slotMat = new THREE.MeshPhysicalMaterial({ color: 0x111111, metalness: 0.5, clearcoat: 1.0 });
    const slot = new THREE.Mesh(slotGeom, slotMat);
    slot.position.set(0.15, baseHeight + 0.2, 0.155);
    group.add(slot);

    // Screen area (front)
    const screenGeom = new THREE.PlaneGeometry(0.35, 0.45);
    
    // Create a detailed UI texture for the screen
    const uiCanvas = document.createElement('canvas');
    uiCanvas.width = 512;
    uiCanvas.height = 512;
    screenCanvasRef.current = uiCanvas;
    
    const uiTexture = new THREE.CanvasTexture(uiCanvas);
    screenTextureRef.current = uiTexture;
    
    // Initial draw
    updateSlotMachineScreen(credits, 5);
    
    const screenMat = new THREE.MeshPhysicalMaterial({ 
      map: uiTexture,
      emissive: 0x000000,
      emissiveIntensity: 0,
      transparent: false,
      opacity: 1.0,
      clearcoat: 1.0,
      roughness: 0.1
    });
    const screen = new THREE.Mesh(screenGeom, screenMat);
    screen.position.set(0, baseHeight + 0.35, 0.161);
    group.add(screen);

    // Reels
    const reelRadius = 0.07;
    const reelWidth = 0.09;
    const reelGeom = new THREE.CylinderGeometry(reelRadius, reelRadius, reelWidth, 64);
    const symbols = ['🍒', '🔔', '💎', '7️⃣', '🎰']; // 🎰 as BAR
    reelsRef.current = [];

    for (let i = 0; i < 3; i++) {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 2048; // Tall strip for symbols
      const context = canvas.getContext('2d')!;
      
      // White background for the whole strip
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, 512, 2048);
      
      symbols.forEach((s, idx) => {
        const yPos = idx * (2048 / 5);
        
        // Subtle background variation
        context.fillStyle = idx % 2 === 0 ? '#f8f8f8' : '#ffffff';
        context.fillRect(0, yPos, 512, 2048/5);
        
        // Border between symbols
        context.strokeStyle = '#00ff00';
        context.lineWidth = 10;
        context.strokeRect(20, yPos + 20, 472, (2048/5) - 40);

        // Draw symbol
        context.font = 'bold 320px Arial';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        
        // Shadow for depth
        context.shadowColor = 'rgba(0,0,0,0.4)';
        context.shadowBlur = 20;
        context.shadowOffsetX = 10;
        context.shadowOffsetY = 10;
        
        context.fillStyle = '#000000';
        context.fillText(s, 256, yPos + (2048/10));
        
        // Reset shadow
        context.shadowBlur = 0;
        context.shadowOffsetX = 0;
        context.shadowOffsetY = 0;
      });
      
      const tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 16;
      tex.colorSpace = THREE.SRGBColorSpace;
      // Rotate texture to map the tall strip around the circumference
      tex.rotation = -Math.PI / 2;
      tex.center.set(0.5, 0.5);
      
      const mat = new THREE.MeshPhysicalMaterial({ 
        map: tex,
        roughness: 0.1,
        metalness: 0.3,
        emissive: 0x000000,
        emissiveIntensity: 0,
        transparent: false,
        opacity: 1.0,
        clearcoat: 0.5
      });
      const reel = new THREE.Mesh(reelGeom, mat);
      reel.rotation.z = Math.PI / 2;
      // Positioned to be centered in the screen window and slightly forward
      reel.position.set(-0.11 + i * 0.11, baseHeight + 0.35, 0.13); 
      group.add(reel);
      reelsRef.current.push(reel);
    }

    // Handle
    const handleGroup = new THREE.Group();
    handleGroup.name = "slotHandle";

    // Interaction Zone (Invisible, larger hit area for easier interaction)
    const interactionZoneGeom = new THREE.CylinderGeometry(0.1, 0.1, 0.5);
    const interactionZoneMat = new THREE.MeshBasicMaterial({ 
      transparent: true, 
      opacity: 0, 
      depthWrite: false 
    });
    const interactionZone = new THREE.Mesh(interactionZoneGeom, interactionZoneMat);
    interactionZone.name = "slotHandleInteractionZone";
    interactionZone.position.y = 0.15;
    handleGroup.add(interactionZone);

    const rodGeom = new THREE.CylinderGeometry(0.015, 0.015, 0.3);
    const rodMat = new THREE.MeshPhysicalMaterial({ 
      color: 0x888888,
      metalness: 0.9,
      roughness: 0.05,
      clearcoat: 1.0
    });
    const rod = new THREE.Mesh(rodGeom, rodMat);
    rod.name = "slotHandleRod";
    rod.position.y = 0.15;
    handleGroup.add(rod);

    const ballGeom = new THREE.SphereGeometry(0.05);
    const ballMat = new THREE.MeshPhysicalMaterial({ 
      color: 0x00ff00, // Green ball
      metalness: 0.5,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05
    });
    const ball = new THREE.Mesh(ballGeom, ballMat);
    ball.name = "slotHandleBall";
    ball.position.y = 0.3;
    handleGroup.add(ball);

    handleGroup.position.set(0.25, baseHeight + 0.3, 0);
    group.add(handleGroup);
    handleRef.current = handleGroup;

    return group;
  };

  const spin = () => {
    if (isSpinningRef.current || credits < 5) return;
    
    spinCountRef.current++;
    const isGuaranteedWin = spinCountRef.current % 3 === 0;
    
    setCredits(prev => prev - 5);
    startAmbience();
    isSpinningRef.current = true;
    playSound('spin');
    
    // Determine target symbols
    let results: number[];
    if (isGuaranteedWin) {
      const winningSymbol = Math.floor(Math.random() * 5);
      results = [winningSymbol, winningSymbol, winningSymbol];
    } else {
      // Ensure it's NOT a win (or at least very unlikely)
      results = [
        Math.floor(Math.random() * 5),
        Math.floor(Math.random() * 5),
        Math.floor(Math.random() * 5)
      ];
      // If we accidentally got a win, just nudge the last one
      if (results[0] === results[1] && results[1] === results[2]) {
        results[2] = (results[2] + 1) % 5;
      }
    }

    // Calculate target rotations
    // Each symbol is 1/5 of the circumference
    targetRotationsRef.current = results.map(idx => {
      // Offset to align the symbol to the front
      // (idx / 5) * 2PI is the position on the texture
      // We need to rotate the reel so this position faces the front (+Z)
      // Adding Math.PI to bring the symbol from the back to the front
      return (idx / 5) * Math.PI * 2 + Math.PI;
    });

    // Animate handle
    if (handleRef.current) {
      const startRot = handleRef.current.rotation.x;
      const duration = 500;
      const startTime = performance.now();
      
      const animateHandle = (time: number) => {
        const elapsed = time - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const angle = Math.sin(progress * Math.PI) * 0.8;
        if (handleRef.current) handleRef.current.rotation.x = startRot + angle;
        
        if (progress < 1) {
          requestAnimationFrame(animateHandle);
        }
      };
      requestAnimationFrame(animateHandle);
    }

    // Stop reels one by one
    setTimeout(() => {
      isSpinningRef.current = false;
      
      // Snap to target rotations for visual accuracy
      reelsRef.current.forEach((reel, i) => {
        reel.rotation.x = targetRotationsRef.current[i];
      });

      if (isGuaranteedWin) {
        triggerWin(50);
      }
    }, 2000);
  };

  const triggerWin = (amount: number) => {
    setHasWon(true);
    setCredits(prev => prev + amount);
    playSound('win');
    createFireworks();
    setTimeout(() => setHasWon(false), 5000);
  };

  const createFireworks = () => {
    if (!sceneRef.current) return;
    const scene = sceneRef.current;

    const particleCount = 100;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    
    const center = slotMachineRef.current?.position.clone() || new THREE.Vector3(0, 1, 0);
    center.y += 0.5;

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = center.x;
      positions[i * 3 + 1] = center.y;
      positions[i * 3 + 2] = center.z;
      
      colors[i * 3] = Math.random();
      colors[i * 3 + 1] = Math.random();
      colors[i * 3 + 2] = Math.random();
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({ size: 0.05, vertexColors: true, transparent: true });
    const points = new THREE.Points(geometry, material);
    scene.add(points);

    const velocities = Array.from({ length: particleCount }, () => new THREE.Vector3(
      (Math.random() - 0.5) * 0.1,
      (Math.random() - 0.5) * 0.1 + 0.05,
      (Math.random() - 0.5) * 0.1
    ));

    let frame = 0;
    const animateParticles = () => {
      frame++;
      const posAttr = geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        posAttr.setXYZ(
          i,
          posAttr.getX(i) + velocities[i].x,
          posAttr.getY(i) + velocities[i].y,
          posAttr.getZ(i) + velocities[i].z
        );
        velocities[i].y -= 0.002; // gravity
      }
      posAttr.needsUpdate = true;
      material.opacity -= 0.01;

      if (frame < 100) {
        requestAnimationFrame(animateParticles);
      } else {
        scene.remove(points);
        geometry.dispose();
        material.dispose();
      }
    };
    animateParticles();
  };

  return (
    <div 
      ref={uiRef}
      className={`fixed inset-0 z-50 overflow-hidden touch-none ${status === 'ready' ? 'bg-neutral-950' : 'bg-transparent'}`}
      style={{ background: status === 'ready' ? undefined : 'transparent' }}
    >
      <div 
        ref={containerRef} 
        className="absolute inset-0 w-full h-full pointer-events-auto" 
        style={{ background: 'transparent' }}
      />

      {/* Safari Instructions Modal */}
      <AnimatePresence>
        {showSafariInstructions && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/90 backdrop-blur-sm pointer-events-auto"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-neutral-900 border border-white/10 p-8 rounded-3xl max-w-sm w-full text-center space-y-6 shadow-2xl"
            >
              <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto">
                <Smartphone className="w-8 h-8 text-emerald-500" />
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-bold text-white">Safari AR Setup</h2>
                <p className="text-neutral-400 text-sm">
                  To use AR on iOS Safari, you may need to enable WebXR in your settings:
                </p>
              </div>
              
              <div className="text-left bg-white/5 p-4 rounded-2xl text-xs space-y-2 border border-white/5">
                <p className="font-bold text-emerald-500">STEPS:</p>
                <ol className="list-decimal list-inside space-y-1 text-neutral-300">
                  <li>Open <span className="text-white font-medium">Settings</span> app</li>
                  <li>Scroll to <span className="text-white font-medium">Safari</span></li>
                  <li>Tap <span className="text-white font-medium">Advanced</span> (at bottom)</li>
                  <li>Tap <span className="text-white font-medium">Feature Flags</span></li>
                  <li>Enable <span className="text-white font-medium">WebXR Device API</span></li>
                </ol>
              </div>

              <div className="flex flex-col gap-3">
                <button 
                  onClick={() => setShowSafariInstructions(false)}
                  className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold transition-all"
                >
                  I'VE ENABLED IT
                </button>
                <button 
                  onClick={() => {
                    setShowSafariInstructions(false);
                    start3DMode();
                  }}
                  className="w-full py-4 bg-white/5 hover:bg-white/10 text-white rounded-2xl border border-white/10 font-bold transition-all"
                >
                  PLAY IN 3D MODE INSTEAD
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* UI Overlay */}
      <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-between p-6">
        <div className="w-full flex justify-between items-start pointer-events-auto">
          <button 
            onClick={() => {
              // Close the whole window as requested
              window.close();
              // Fallback for browsers that block window.close()
              onExit();
            }}
            className="p-3 bg-black/50 backdrop-blur-md rounded-full border border-white/20 text-white"
          >
            <X className="w-6 h-6" />
          </button>
          
          <div className="flex flex-col items-end gap-2">
            <div className="px-4 py-2 bg-black/50 backdrop-blur-md rounded-2xl border border-white/20 text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-emerald-400" />
              <span className="text-sm font-medium uppercase tracking-wider">WebAR Mode</span>
            </div>
            {debugInfo && (
              <div className="flex flex-col items-end gap-1">
                <div className="px-3 py-1 bg-black/60 backdrop-blur-md rounded-lg border border-white/10 text-[10px] text-neutral-400 font-mono">
                  {debugInfo}
                </div>
                <button 
                  onClick={() => {
                    document.documentElement.style.setProperty('background', 'transparent', 'important');
                    document.body.style.setProperty('background', 'transparent', 'important');
                    const root = document.getElementById('root');
                    if (root) root.style.setProperty('background', 'transparent', 'important');
                    if (uiRef.current) uiRef.current.style.setProperty('background', 'transparent', 'important');
                  }}
                  className="px-2 py-1 bg-white/10 rounded text-[10px] text-white pointer-events-auto"
                >
                  Fix Black Screen
                </button>
              </div>
            )}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {status === 'ready' && (
            <motion.div 
              key="ready"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.1 }}
              className="bg-black/80 backdrop-blur-xl p-8 rounded-3xl border border-white/10 text-center max-w-xs mb-12 pointer-events-auto"
            >
              <div className="w-20 h-20 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
                <Zap className="w-10 h-10 text-emerald-500" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-3">Ready to Play?</h2>
              <p className="text-neutral-400 text-sm mb-4">Tap below to start.</p>
              <div className="bg-white/5 p-4 rounded-xl border border-white/10 mb-8">
                <p className="text-xs font-black text-emerald-500 uppercase leading-tight">
                  MOVE YOUR PHONE AROUND UNTIL YOU SEE A GREEN TARGET - TAP TO PLACE THE SUPER SLOT MACHINE
                </p>
              </div>
              <button 
                onClick={startAR}
                className="w-full py-4 bg-emerald-600 text-white font-black rounded-2xl shadow-xl shadow-emerald-500/20 active:scale-95 transition-transform mb-3"
              >
                START AR
              </button>
              <button 
                onClick={start3DMode}
                className="w-full py-3 bg-white/5 hover:bg-white/10 text-white rounded-xl border border-white/10 text-xs font-bold transition-colors mb-3"
              >
                PLAY IN 3D MODE
              </button>
              <button 
                onClick={() => window.open('https://on.bet99.ca/en/home', '_blank')}
                className="w-full py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl border border-white/20 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <ExternalLink className="w-3 h-3" />
                VISIT BET99
              </button>
            </motion.div>
          )}

          {status === 'loading' && (
            <motion.div 
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center gap-4"
            >
              <Loader2 className="w-12 h-12 text-emerald-500 animate-spin" />
              <p className="text-white font-medium">Initializing AR...</p>
            </motion.div>
          )}

          {status === 'placing' && (
            <motion.div 
              key="placing"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="bg-black/80 backdrop-blur-xl p-6 rounded-3xl border border-white/10 text-center max-w-xs mb-12"
            >
              <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <Camera className="w-8 h-8 text-emerald-500" />
              </div>
              <h2 className="text-xl font-bold text-white mb-2 uppercase tracking-tight">Instructions</h2>
              <p className="text-white text-sm font-black mb-6 leading-relaxed">
                MOVE YOUR PHONE AROUND UNTIL YOU SEE A GREEN TARGET - TAP TO PLACE THE SUPER SLOT MACHINE
              </p>
              
              <div className="space-y-3">
                {showManualPlace && (
                  <button 
                    onClick={manualPlace}
                    className="w-full py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl border border-white/20 text-sm font-bold pointer-events-auto transition-colors"
                  >
                    Can't find surface? Place here
                  </button>
                )}
                <button 
                  onClick={() => window.open('https://on.bet99.ca/en/home', '_blank')}
                  className="w-full py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl border border-white/20 text-xs font-bold flex items-center justify-center gap-2 transition-colors pointer-events-auto"
                >
                  <ExternalLink className="w-3 h-3" />
                  VISIT BET99
                </button>
              </div>
            </motion.div>
          )}

          {status === 'playing' && (
            <motion.div 
              key="playing"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="w-full flex flex-col items-center gap-6 mb-12 pointer-events-auto"
            >
              {is3DMode && (
                <div className="flex gap-2 bg-black/50 backdrop-blur-md p-2 rounded-2xl border border-white/20">
                  <button 
                    onClick={() => setNavMode(prev => prev === 'rotate' ? 'none' : 'rotate')}
                    className={`p-3 rounded-xl transition-all flex flex-col items-center gap-1 ${navMode === 'rotate' ? 'bg-emerald-600 text-white' : 'bg-white/5 text-neutral-400 hover:bg-white/10'}`}
                  >
                    <RotateCw className="w-5 h-5" />
                    <span className="text-[10px] font-bold uppercase">Rotate</span>
                  </button>
                  <button 
                    onClick={() => setNavMode(prev => prev === 'pan' ? 'none' : 'pan')}
                    className={`p-3 rounded-xl transition-all flex flex-col items-center gap-1 ${navMode === 'pan' ? 'bg-emerald-600 text-white' : 'bg-white/5 text-neutral-400 hover:bg-white/10'}`}
                  >
                    <Move className="w-5 h-5" />
                    <span className="text-[10px] font-bold uppercase">Pan</span>
                  </button>
                  <button 
                    onClick={() => setNavMode(prev => prev === 'zoom' ? 'none' : 'zoom')}
                    className={`p-3 rounded-xl transition-all flex flex-col items-center gap-1 ${navMode === 'zoom' ? 'bg-emerald-600 text-white' : 'bg-white/5 text-neutral-400 hover:bg-white/10'}`}
                  >
                    <ZoomIn className="w-5 h-5" />
                    <span className="text-[10px] font-bold uppercase">Zoom</span>
                  </button>
                </div>
              )}

              {hasWon && (
                <motion.div
                  initial={{ scale: 0, rotate: -10 }}
                  animate={{ scale: 1.2, rotate: 0 }}
                  className="bg-emerald-600 text-white px-8 py-4 rounded-full font-black text-3xl shadow-2xl shadow-emerald-500/50 flex items-center gap-3 border-4 border-white"
                >
                  <Trophy className="w-10 h-10 text-white" />
                  WIN $50!
                </motion.div>
              )}
              
              {credits < 5 && (
                <motion.button
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  onClick={() => setCredits(100)}
                  className="px-6 py-3 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 rounded-xl border border-emerald-500/30 text-sm font-bold transition-colors"
                >
                  Out of credits? Reset to $100
                </motion.button>
              )}
              
              <button 
                onClick={() => window.open('https://on.bet99.ca/en/home', '_blank')}
                className="px-6 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl border border-white/20 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <ExternalLink className="w-3 h-3" />
                VISIT BET99
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center p-8 text-center pointer-events-auto">
            <X className="w-16 h-16 text-emerald-500 mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">AR Error</h2>
            <p className="text-neutral-400 mb-8">{error}</p>
            <button 
              onClick={() => window.location.reload()}
              className="px-8 py-3 bg-emerald-500 text-black font-bold rounded-full flex items-center gap-2"
            >
              <RotateCcw className="w-5 h-5" />
              Try Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default ARGame;
