import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { Sky } from '@react-three/drei';
import { Vector3 } from 'three';
import { Car } from './components/Car';
import { Environment } from './components/Environment';
import { UI } from './components/UI';
import { AudioManager } from './components/AudioManager';
import { Pedestrians, PedestrianData } from './components/Pedestrians';
import { Traffic } from './components/Traffic';
import { LevelEditor, LevelEditorScene } from './components/LevelEditor';
import { GameState, CarState, Speaker, TrafficCar, LevelData, Obstacle, ParkingSpot, TrafficLane, Language } from './types';
import { DEFAULT_LEVEL } from './constants';
import { TRANSLATION_PACKS } from './localization';

function b64_to_utf8(str: string) {
    return decodeURIComponent(window.atob(str).split('').map(function(c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
}

const getRandomColor = () => {
  const colors = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7', '#ec4899'];
  return colors[Math.floor(Math.random() * colors.length)];
};

const App: React.FC = () => {
  const [gameKey, setGameKey] = useState(0); // Used for soft restart
  const [gameState, setGameState] = useState<GameState>(GameState.MENU);
  
  // Localization State
  const [language, setLanguage] = useState<Language>('EN');
  // We derive voiceData directly from the pack
  const voiceData = TRANSLATION_PACKS[language].voice;
  const uiData = TRANSLATION_PACKS[language].ui;

  useEffect(() => {
      // Update default insult on language change if in menu
      if (gameState === GameState.MENU) {
          const lines = voiceData.karenInsults;
          setInsult(lines[Math.floor(Math.random() * lines.length)]);
      }
  }, [language, gameState, voiceData]);

  // Level State
  const [levelData, setLevelData] = useState<LevelData>(DEFAULT_LEVEL);
  const [editorTool, setEditorTool] = useState<any>('CAR'); // Managed inside Editor mostly, but could lift up
  const [editorRotation, setEditorRotation] = useState(0);

  const [insult, setInsult] = useState<string>(voiceData.karenInsults[0]);
  const [speaker, setSpeaker] = useState<Speaker>('KAREN');
  const [speakerColor, setSpeakerColor] = useState<string>('#3b82f6'); 
  const [speakerName, setSpeakerName] = useState<string>('Karen');
  const [triggerDamage, setTriggerDamage] = useState<number>(0);
  
  // UI Visibility & Layout State
  const [showSpeech, setShowSpeech] = useState(false);
  const [speakerSide, setSpeakerSide] = useState<'left' | 'right'>('left');
  const [speakerEmotion, setSpeakerEmotion] = useState<'IDLE' | 'TALKING' | 'SCARED' | 'YELLING'>('TALKING');

  const [carData, setCarData] = useState<CarState | null>(null);
  const [collisionCount, setCollisionCount] = useState(0);
  const [honkTrigger, setHonkTrigger] = useState(0);
  const [latestHonkPitch, setLatestHonkPitch] = useState(1);
  const [currentWinMessage, setCurrentWinMessage] = useState(voiceData.winMessages[0]);

  // Refs
  const carStateRef = useRef<CarState | null>(null);
  const pedestriansDataRef = useRef<PedestrianData[]>([]);
  const trafficCarsRef = useRef<TrafficCar[]>([]);
  const latestHonkRef = useRef<{position: Vector3, time: number} | null>(null);
  const parkingTimerRef = useRef<number>(0);
  const conversationActiveUntilRef = useRef<number>(0);
  const activeUtterancesRef = useRef<Set<SpeechSynthesisUtterance>>(new Set());
  const speechTimeoutRef = useRef<any>(null);
  const parkingSuccessDuration = 2000; 

  // Reset refs on restart
  useEffect(() => {
      carStateRef.current = null;
      pedestriansDataRef.current = [];
      trafficCarsRef.current = [];
      latestHonkRef.current = null;
      parkingTimerRef.current = 0;
      conversationActiveUntilRef.current = 0;
      setCarData(null);
      setCollisionCount(0);
      setTriggerDamage(0);
      setLatestHonkPitch(1);
      setShowSpeech(false);
  }, [gameKey]);

  // Initialize Voices
  useEffect(() => {
    const loadVoices = () => {
      window.speechSynthesis.getVoices();
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.cancel();
    };
  }, []);

  const speakText = useCallback((
      text: string, 
      speakerType: Speaker, 
      voiceConfig: {pitch: number, rate: number} | undefined, 
      color: string, 
      name: string, 
      isPriority: boolean = false,
      side: 'left' | 'right' = 'left',
      emotion: 'IDLE' | 'TALKING' | 'SCARED' | 'YELLING' = 'TALKING'
    ) => {
    if (!('speechSynthesis' in window)) return;

    if (isPriority) {
        window.speechSynthesis.cancel();
        // Clear references since we cancelled everything
        activeUtterancesRef.current.clear();
        if (speechTimeoutRef.current) clearTimeout(speechTimeoutRef.current);
    }
    
    // Cancel any pending hide timeout immediately to prepare for new speech
    if (speechTimeoutRef.current) clearTimeout(speechTimeoutRef.current);

    const utterance = new SpeechSynthesisUtterance(text);
    // Keep reference to prevent garbage collection
    activeUtterancesRef.current.add(utterance);

    const voices = window.speechSynthesis.getVoices();

    // --- Voice Selection Logic ---
    let langVoices = voices.filter(v => {
        if (language === 'GR') return v.lang.includes('el') || v.lang.includes('gr');
        if (language === 'HI') return v.lang.includes('hi');
        return v.lang.includes('en');
    });

    // Fallback to English if target language voices missing
    if (langVoices.length === 0) langVoices = voices.filter(v => v.lang.includes('en'));

    let selectedVoice: SpeechSynthesisVoice | undefined;

    if (speakerType === 'KAREN') {
        // --- KAREN (Female) ---
        selectedVoice = langVoices.find(v => 
            v.name.includes('Female') || 
            v.name.includes('Woman') ||
            v.name.includes('Zira') || 
            v.name.includes('Samantha') || 
            v.name.includes('Hera') ||
            v.name.includes('Kalpana') || 
            v.name.includes('Google') // Google defaults (like 'Google Hindi') are typically female
        );
        // Default to first available if no specific match
        if (!selectedVoice && langVoices.length > 0) selectedVoice = langVoices[0];

        // Karen Config
        if (selectedVoice) utterance.voice = selectedVoice;
        utterance.pitch = 1.1; 
        utterance.rate = 1.1;

    } else {
        // --- PEDESTRIAN (Male) ---
        selectedVoice = langVoices.find(v => 
            v.name.includes('Male') || 
            v.name.includes('Man') ||
            v.name.includes('David') || 
            v.name.includes('Mark') || 
            v.name.includes('Stefanos') ||
            v.name.includes('Hemant')
        );

        // If no explicit male voice found...
        if (!selectedVoice && langVoices.length > 0) {
            // Try to pick a voice that ISN'T the "Google" default (usually female) or the Karen voice
            const likelyFemale = langVoices.find(v => v.name.includes('Google') || v.name.includes('Female') || v.name.includes('Zira'));
            if (likelyFemale && langVoices.length > 1) {
                 selectedVoice = langVoices.find(v => v !== likelyFemale);
            }
            if (!selectedVoice) selectedVoice = langVoices[0];
        }

        if (selectedVoice) utterance.voice = selectedVoice;

        // Pitch Adjustment
        if (voiceConfig) {
             const name = selectedVoice?.name || "";
             // If we are stuck with a likely female voice for a male character, pitch shift down
             const isLikelyFemale = name.includes('Female') || name.includes('Zira') || name.includes('Samantha') || (name.includes('Google') && !name.includes('Male'));
             
             if (isLikelyFemale) {
                 // Deepen significanty to mask female timbre
                 utterance.pitch = 0.6 + (Math.random() * 0.2); 
             } else {
                 // Use personality pitch but cap it to avoid chipmunk effect on male voices
                 utterance.pitch = Math.min(voiceConfig.pitch, 1.2);
             }
             utterance.rate = voiceConfig.rate;
        } else {
             utterance.pitch = 1.0;
             utterance.rate = 1.0;
        }
    }
    
    utterance.volume = 1.0;

    utterance.onstart = () => {
        // CRITICAL: Clear timeout again here because if a previous utterance just finished 
        // and set a timeout, we need to cancel it so the UI stays open for THIS utterance.
        if (speechTimeoutRef.current) clearTimeout(speechTimeoutRef.current);
        
        setSpeaker(speakerType);
        setSpeakerColor(color);
        setSpeakerName(name);
        setInsult(text);
        setSpeakerSide(side);
        setSpeakerEmotion(emotion);
        setShowSpeech(true);
    };

    const cleanup = () => {
        activeUtterancesRef.current.delete(utterance);
        // Hide speech bubble after 2 seconds
        speechTimeoutRef.current = setTimeout(() => {
            setShowSpeech(false);
        }, 2000);
    };

    utterance.onend = cleanup;
    utterance.onerror = cleanup;

    window.speechSynthesis.speak(utterance);
  }, [language]);

  // Handle Game End States
  useEffect(() => {
    if (gameState === GameState.OUT_OF_GAS) {
        const quote = voiceData.karenFuelOutQuotes[Math.floor(Math.random() * voiceData.karenFuelOutQuotes.length)];
        speakText(quote, 'KAREN', undefined, '#fca5a5', 'Karen', true, 'left', 'YELLING');
    } else if (gameState === GameState.PARKED) {
        const quote = voiceData.karenWinQuotes[Math.floor(Math.random() * voiceData.karenWinQuotes.length)];
        const winMsg = voiceData.winMessages[Math.floor(Math.random() * voiceData.winMessages.length)];
        setCurrentWinMessage(winMsg);
        speakText(quote, 'KAREN', undefined, '#fca5a5', 'Karen', true, 'left', 'YELLING');
    } else if (gameState === GameState.EXPLODED) {
        const quote = voiceData.karenCrashQuotes[Math.floor(Math.random() * voiceData.karenCrashQuotes.length)];
        speakText(quote, 'KAREN', undefined, '#fca5a5', 'Karen', true, 'left', 'YELLING');
    }
  }, [gameState, speakText, voiceData]);

  // Karen Logic
  useEffect(() => {
    if (gameState !== GameState.PLAYING) {
      if (gameState !== GameState.MENU && gameState !== GameState.OUT_OF_GAS && gameState !== GameState.PARKED && gameState !== GameState.EXPLODED) {
          window.speechSynthesis.cancel();
          activeUtterancesRef.current.clear();
      }
      return;
    }

    const interval = setInterval(() => {
      const now = Date.now();
      if (!window.speechSynthesis.speaking && now > conversationActiveUntilRef.current) {
         setSpeaker(currentSpeaker => {
            const randomInsult = voiceData.karenInsults[Math.floor(Math.random() * voiceData.karenInsults.length)];
            speakText(randomInsult, 'KAREN', undefined, '#fca5a5', 'Karen', false, 'left', 'YELLING');
            return currentSpeaker;
        });
      }
    }, 8000);

    return () => clearInterval(interval);
  }, [gameState, speakText, voiceData]);

  // Win Condition Check
  useEffect(() => {
    if (gameState !== GameState.PLAYING) return;

    const checkWinLoop = setInterval(() => {
      if (!carStateRef.current) return;

      const car = carStateRef.current;
      setCarData({...car});

      let parkedInAnySpot = false;

      for (const target of levelData.parkingSpots) {
          const dx = car.x - target.x;
          const dz = car.z - target.z;
          
          let normalizedRot = car.rotation % (Math.PI * 2);
          if (normalizedRot < 0) normalizedRot += Math.PI * 2;
          
          let targetRot = target.rotation % (Math.PI * 2);
          if (targetRot < 0) targetRot += Math.PI * 2;
          
          const angleTolerance = 0.3;
          
          let diff = Math.abs(normalizedRot - targetRot);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;

          let diffFlip = Math.abs(normalizedRot - ((targetRot + Math.PI) % (Math.PI * 2)));
          if (diffFlip > Math.PI) diffFlip = Math.PI * 2 - diffFlip;

          const isAligned = diff < angleTolerance || diffFlip < angleTolerance;
          const isPositioned = Math.abs(dx) < 0.8 && Math.abs(dz) < 1.0;
          
          if (isPositioned && isAligned) {
              parkedInAnySpot = true;
              break;
          }
      }

      const isStopped = Math.abs(car.speed) < 0.1;
      
      if (parkedInAnySpot && isStopped) {
        parkingTimerRef.current += 100;
        if (parkingTimerRef.current >= parkingSuccessDuration) {
          setGameState(GameState.PARKED);
        }
      } else {
        parkingTimerRef.current = 0;
      }

    }, 100);

    return () => clearInterval(checkWinLoop);
  }, [gameState, levelData]);

  const handleStart = () => {
    if (levelData === DEFAULT_LEVEL) {
        setLevelData(DEFAULT_LEVEL);
    }
    setGameState(GameState.PLAYING);
    const startInsult = voiceData.karenInsults[Math.floor(Math.random() * voiceData.karenInsults.length)];
    speakText(startInsult, 'KAREN', undefined, '#fca5a5', 'Karen', true, 'left', 'YELLING');
    parkingTimerRef.current = 0;
  };

  const handleRandomLevel = () => {
    // Generate a challenging random parallel parking scenario
    const obstacles: Obstacle[] = [];
    const parkingSpots: ParkingSpot[] = [];
    const trafficLanes: TrafficLane[] = [];

    // Street Configuration
    const roadWidth = 13;
    const parkingLaneX = 6.5; // Right side parking
    const otherSideX = -6.5; // Left side
    
    // 1. Add Curb on Parking Side (Right)
    obstacles.push({
        x: parkingLaneX + 2,
        z: 0,
        width: 1,
        depth: 100,
        type: 'curb',
        rotation: 0
    });

    // 2. Add Row of Parked Cars on Right
    const gapZ = (Math.random() - 0.5) * 20; // Random Z for the spot
    const spotLength = 6.0; 
    
    // Fill cars before gap
    for (let z = -50; z < gapZ - spotLength/2 - 2.5; z += (6 + Math.random())) {
        obstacles.push({
            x: parkingLaneX,
            z: z,
            width: 2.2,
            depth: 4.5,
            type: 'car',
            color: getRandomColor(),
            rotation: 0
        });
    }
    // Fill cars after gap
    for (let z = gapZ + spotLength/2 + 2.5; z < 50; z += (6 + Math.random())) {
        obstacles.push({
            x: parkingLaneX,
            z: z,
            width: 2.2,
            depth: 4.5,
            type: 'car',
            color: getRandomColor(),
            rotation: 0
        });
    }

    // 3. Add The Spot
    parkingSpots.push({
        id: 1,
        x: parkingLaneX,
        z: gapZ,
        width: 3.0,
        length: spotLength,
        rotation: 0
    });

    // 4. Narrow Street Challenge (Opposite Side)
    const hasOppositeParking = Math.random() > 0.3;
    
    if (hasOppositeParking) {
         for (let z = -50; z < 50; z += (7 + Math.random() * 5)) {
            if (Math.random() > 0.2) {
                 obstacles.push({
                    x: otherSideX,
                    z: z,
                    width: 2.2,
                    depth: 4.5,
                    type: 'car',
                    color: getRandomColor(),
                    rotation: 0
                });
            }
        }
    } else {
        obstacles.push({
            x: otherSideX - 1,
            z: 0,
            width: 1,
            depth: 100,
            type: 'wall',
            color: '#475569',
            rotation: 0
        });
    }

    // 5. Traffic
    trafficLanes.push({
        x: 0, // Center of road
        zStart: -60,
        zEnd: 60,
        direction: 1,
        speed: 5 + Math.random() * 5
    });
    // Add oncoming lane
    trafficLanes.push({
        x: -3.5, 
        zStart: 60,
        zEnd: -60,
        direction: -1,
        speed: 6 + Math.random() * 4
    });

    // 6. Player Start
    const startZ = gapZ - 15 - Math.random() * 5;
    
    const newLevel: LevelData = {
        obstacles,
        parkingSpots,
        trafficLanes,
        pedestrianSpawn: { x: 0, z: gapZ, radius: 25 },
        playerStart: { x: 2.5, z: startZ, rotation: 0 }, 
        trafficEnabled: true
    };

    setLevelData(newLevel);
    setGameKey(prev => prev + 1);
    setGameState(GameState.PLAYING);
    speakText(language === 'GR' ? "Kali tyxi. Tha ti xreiasteis." : "Good luck. You'll need it.", 'KAREN', undefined, '#fca5a5', 'Karen', true, 'left', 'YELLING');
    parkingTimerRef.current = 0;
  };

  const handleRestart = () => {
    window.speechSynthesis.cancel();
    activeUtterancesRef.current.clear();
    setGameKey(prev => prev + 1);
    setGameState(GameState.PLAYING);
    setTimeout(() => {
        const startInsult = voiceData.karenInsults[Math.floor(Math.random() * voiceData.karenInsults.length)];
        speakText(startInsult, 'KAREN', undefined, '#fca5a5', 'Karen', true, 'left', 'YELLING');
    }, 100);
  };

  const handleOpenEditor = () => {
      setGameState(GameState.EDITOR);
  };

  const handleExitEditor = () => {
      setGameState(GameState.MENU);
  };

  const handleTestLevel = () => {
      setGameState(GameState.PLAYING);
      setGameKey(prev => prev + 1); // Reset game to load new level data
  };

  const handleLoadLevel = () => {
    const code = prompt("Paste level code here:");
    if (!code) return;

    try {
        let json;
        const cleanedCode = code.trim();
        try {
            const jsonString = b64_to_utf8(cleanedCode);
            json = JSON.parse(jsonString);
        } catch (e) {
            json = JSON.parse(cleanedCode);
        }
        
        if (json.obstacles && json.playerStart) {
             const mergedLevel = { ...DEFAULT_LEVEL, ...json };
             setLevelData(mergedLevel);
             setGameKey(prev => prev + 1);
             setGameState(GameState.PLAYING);
             alert("Level loaded successfully! Good luck.");
        } else {
            alert("Invalid level code structure.");
        }
    } catch (e) {
        console.error(e);
        alert("Failed to load level code. Ensure it was copied correctly.");
    }
  };

  const handleCarUpdate = useCallback((state: CarState) => {
    carStateRef.current = state;
  }, []);

  const handleCollision = useCallback(() => {
      setCollisionCount(c => c + 1);
  }, []);

  const handleHonk = useCallback((position: Vector3, pitch: number = 1) => {
    latestHonkRef.current = { position, time: Date.now() };
    setLatestHonkPitch(pitch);
    setHonkTrigger(prev => prev + 1);
  }, []);

  const handlePlayerHonk = useCallback(() => {
      if (gameState !== GameState.PLAYING) return;
      
      const carPosition = new Vector3(carStateRef.current?.x || 0, 0, carStateRef.current?.z || 0);
      handleHonk(carPosition, 1.0); // Standard pitch for player

      // Karen noise reaction
      if (!window.speechSynthesis.speaking && Math.random() < 0.4) {
           const line = voiceData.karenNoiseComplaints[Math.floor(Math.random() * voiceData.karenNoiseComplaints.length)];
           speakText(line, 'KAREN', undefined, '#fca5a5', 'Karen', false, 'left', 'YELLING');
      }
  }, [gameState, handleHonk, speakText, voiceData]);

  const handlePedestrianHit = useCallback((name: string, color: string) => {
      setTriggerDamage(d => d + 1);
      speakText("Aaaah!", 'PEDESTRIAN', { pitch: 1.5, rate: 1.5 }, color, name, true, 'left', 'SCARED');
      setTimeout(() => {
          const reaction = voiceData.karenHitQuotes[Math.floor(Math.random() * voiceData.karenHitQuotes.length)];
          speakText(reaction, 'KAREN', undefined, '#fca5a5', 'Karen', false, 'left', 'YELLING');
      }, 1000);
  }, [speakText, voiceData]);

  const handlePedestrianNearMiss = useCallback((color: string, name: string) => {
      const quote = voiceData.pedestrianNearMissQuotes[Math.floor(Math.random() * voiceData.pedestrianNearMissQuotes.length)];
      speakText(quote, 'PEDESTRIAN', { pitch: 1.2, rate: 1.2 }, color, name, true, 'left', 'SCARED');
  }, [speakText, voiceData]);

  const handleConversation = useCallback((text: string, voice: {pitch: number, rate: number}, color: string, name: string, isReply: boolean = false) => {
      conversationActiveUntilRef.current = Date.now() + 5000;
      const side = isReply ? 'right' : 'left';
      speakText(text, 'PEDESTRIAN', voice, color, name, false, side, 'TALKING');
  }, [speakText]);

  const handleKarenInteraction = useCallback((text: string, voice: {pitch: number, rate: number}, color: string, name: string) => {
      conversationActiveUntilRef.current = Date.now() + 5000;
      speakText(text, 'PEDESTRIAN', voice, color, name, false, 'left', 'TALKING');
      setTimeout(() => {
          const rawReply = voiceData.karenReplies[Math.floor(Math.random() * voiceData.karenReplies.length)];
          const reply = rawReply.replace(/{name}/g, name);
          speakText(reply, 'KAREN', undefined, '#fca5a5', 'Karen', false, 'right', 'YELLING');
      }, 2000);

  }, [speakText, voiceData]);

  const handleClearNearMiss = useCallback(() => {
  }, []);

  const [activeTool, setActiveTool] = useState<'CAR' | 'WALL' | 'CONE' | 'CURB' | 'PARKING' | 'PLAYER' | 'TRAFFIC_LANE' | 'PEDESTRIAN_ZONE' | 'ERASER'>('CAR');
  const [toolRotation, setToolRotation] = useState(0);

  return (
    <div className="relative w-full h-screen bg-gray-900">
      <UI 
        gameState={gameState} 
        insult={insult} 
        onRestart={handleRestart}
        onStart={handleStart}
        onOpenEditor={handleOpenEditor}
        onExitEditor={handleExitEditor}
        onLoadLevel={handleLoadLevel}
        onRandomLevel={handleRandomLevel}
        damage={carData?.damage || 0}
        fuel={carData?.fuel || 0}
        speaker={speaker}
        speakerColor={speakerColor}
        speakerName={speakerName}
        language={language}
        onSetLanguage={setLanguage}
        winMessage={currentWinMessage}
        ui={uiData}
        showSpeech={showSpeech}
        speakerSide={speakerSide}
        speakerEmotion={speakerEmotion}
      />

      {/* Editor UI Overlay */}
      {gameState === GameState.EDITOR && (
          <LevelEditor 
            levelData={levelData} 
            onUpdateLevel={setLevelData}
            onTestLevel={handleTestLevel}
            onExit={handleExitEditor}
            // @ts-ignore
            externalTool={activeTool}
            setExternalTool={setActiveTool}
            externalRotation={toolRotation}
            setExternalRotation={setToolRotation}
            ui={uiData.editor}
          />
      )}
      
      {/* Key forces complete remount on restart */}
      <Canvas key={gameKey} shadows camera={{ position: [0, 10, 10], fov: 50 }}>
        <color attach="background" args={['#87CEEB']} />
        <Sky sunPosition={[100, 20, 100]} turbidity={0.5} rayleigh={0.5} />
        <ambientLight intensity={0.5} />
        <directionalLight 
          position={[50, 50, 25]} 
          intensity={1} 
          castShadow 
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-60}
          shadow-camera-right={60}
          shadow-camera-top={60}
          shadow-camera-bottom={-60}
          shadow-bias={-0.0005}
        />
        
        {gameState === GameState.EDITOR ? (
             <LevelEditorScene 
                levelData={levelData} 
                onUpdateLevel={setLevelData} 
                tool={activeTool} 
                rotation={toolRotation}
             />
        ) : (
            <Environment gameState={gameState} levelData={levelData} />
        )}
        
        <Car 
            onUpdate={handleCarUpdate} 
            gameState={gameState}
            setGameState={setGameState}
            onCollision={handleCollision}
            triggerDamage={triggerDamage}
            trafficRef={trafficCarsRef}
            obstacles={levelData.obstacles}
            initialPosition={levelData.playerStart}
            onHonk={handlePlayerHonk}
        />

        <Traffic 
          gameState={gameState}
          carStateRef={carStateRef}
          pedestriansRef={pedestriansDataRef}
          trafficRef={trafficCarsRef}
          onHonk={handleHonk}
          enabled={levelData.trafficEnabled}
          lanes={levelData.trafficLanes}
        />

        <Pedestrians 
            carStateRef={carStateRef}
            pedestriansDataRef={pedestriansDataRef}
            gameState={gameState}
            onHit={handlePedestrianHit}
            onNearMiss={handlePedestrianNearMiss}
            onClearNearMiss={handleClearNearMiss}
            onConversation={handleConversation}
            onKarenInteraction={handleKarenInteraction}
            latestHonk={latestHonkRef.current}
            spawnZone={levelData.pedestrianSpawn}
            voiceData={voiceData}
        />

        <AudioManager 
            gameState={gameState} 
            carStateRef={carStateRef} 
            collisionCount={collisionCount} 
            honkTrigger={honkTrigger}
            honkPitch={latestHonkPitch}
        />
      </Canvas>
    </div>
  );
};

export default App;