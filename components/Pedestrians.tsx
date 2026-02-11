
import React, { useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3, Group } from 'three';
import { CarState, GameState, VoiceLineData } from '../types';
import { PedestrianModel } from './Environment';
import { OBSTACLES, KAREN_POSITION } from '../constants';

export interface VoiceConfig {
    pitch: number;
    rate: number;
}

export interface PedestrianData {
  id: number;
  name: string;
  position: Vector3;
  target: Vector3;
  speed: number;
  state: 'WALKING' | 'FLYING' | 'IDLE' | 'TALKING' | 'TALKING_TO_KAREN' | 'SCARED';
  stateTimer: number;
  scareCooldown: number;
  velocity?: Vector3;
  rotationY: number;
  rotSpeed?: number;
  color: string;
  voice: VoiceConfig;
  talkingTo?: number; // ID of person talking to
}

interface PedestriansProps {
  carStateRef: React.MutableRefObject<CarState | null>;
  pedestriansDataRef: React.MutableRefObject<PedestrianData[]>;
  gameState: GameState;
  onHit: (name: string, color: string) => void;
  onNearMiss: (color: string, name: string) => void;
  onClearNearMiss: () => void;
  onConversation: (text: string, voice: VoiceConfig, color: string, name: string, isReply: boolean) => void;
  onKarenInteraction: (text: string, voice: VoiceConfig, color: string, name: string) => void;
  latestHonk: { position: Vector3, time: number } | null;
  spawnZone?: { x: number, z: number, radius: number };
  voiceData: VoiceLineData;
}

const SHIRT_COLORS = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7', '#ec4899', '#6366f1'];

export const Pedestrians: React.FC<PedestriansProps> = ({ 
  carStateRef, 
  pedestriansDataRef,
  gameState, 
  onHit, 
  onNearMiss, 
  onClearNearMiss,
  onConversation,
  onKarenInteraction,
  latestHonk,
  spawnZone = { x: 0, z: 0, radius: 25 },
  voiceData
}) => {
  const NUM_PEDESTRIANS = 6;
  const isNearMissRef = useRef(false);
  const lastConversationTime = useRef(0);
  const lastKarenInteractionTime = useRef(0);
  const processedHonkTime = useRef(0);
  
  const meshRefs = useRef<(Group | null)[]>([]);

  // Animation state
  const [animState, setAnimState] = useState<{
      [id: number]: { isWalking: boolean; isTalking: boolean; isScared: boolean; color: string }
  }>({});

  const getRandomTarget = () => {
      // Spawn within the defined zone circle
      const angle = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * spawnZone.radius;
      return new Vector3(
          spawnZone.x + Math.cos(angle) * r,
          0,
          spawnZone.z + Math.sin(angle) * r
      );
  };

  // Initialize Pedestrians - Re-runs if voiceData changes (language switch)
  useEffect(() => {
      const initialPedestrians: PedestrianData[] = [];
      const initialAnimState: any = {};
      
      // Shuffle names to ensure uniqueness per session from the voiceData
      const shuffledNames = [...voiceData.pedestrianNames].sort(() => 0.5 - Math.random());

      for (let i = 0; i < NUM_PEDESTRIANS; i++) {
          const color = SHIRT_COLORS[Math.floor(Math.random() * SHIRT_COLORS.length)];
          const name = shuffledNames[i % shuffledNames.length];
          
          initialPedestrians.push({
              id: i,
              name: name,
              position: getRandomTarget(),
              target: getRandomTarget(),
              speed: 1.0 + Math.random() * 2.0,
              state: 'WALKING',
              stateTimer: Math.random() * 10,
              scareCooldown: 0,
              rotationY: 0,
              color: color,
              voice: {
                  pitch: 0.7 + Math.random() * 0.8,
                  rate: 0.9 + Math.random() * 0.3
              }
          });

          initialAnimState[i] = { isWalking: true, isTalking: false, isScared: false, color: color };
      }
      pedestriansDataRef.current = initialPedestrians;
      setAnimState(initialAnimState);

  }, [gameState, spawnZone, voiceData]); 

  useFrame((state, delta) => {
    if (gameState !== GameState.PLAYING) return;
    
    let globalNearMiss = false;
    let nearMissColor = "";
    let nearMissName = "";
    let animUpdatesNeeded = false;
    const nextAnimState = { ...animState };

    // Check if ANYONE is talking globally
    const isGlobalConversationActive = pedestriansDataRef.current.some(p => p.state === 'TALKING' || p.state === 'TALKING_TO_KAREN');

    // Check for new Honk events
    let hasNewHonk = false;
    if (latestHonk && latestHonk.time > processedHonkTime.current) {
        hasNewHonk = true;
        processedHonkTime.current = latestHonk.time;
    }

    pedestriansDataRef.current.forEach((ped, index) => {
        const mesh = meshRefs.current[index];
        if (!mesh) return;

        // Decrement cooldowns
        ped.scareCooldown = Math.max(0, ped.scareCooldown - delta);

        // --- 0. Honk Reaction ---
        if (hasNewHonk && latestHonk && ped.state !== 'FLYING' && ped.state !== 'SCARED' && ped.scareCooldown <= 0) {
            const distToHonk = ped.position.distanceTo(latestHonk.position);
            if (distToHonk < 10) { 
                ped.state = 'SCARED';
                ped.stateTimer = 2.0;
                ped.scareCooldown = 10.0; // Cooldown to prevent loop
                
                // Face the honk source
                mesh.lookAt(latestHonk.position.x, 0, latestHonk.position.z);
                ped.rotationY = mesh.rotation.y;
                
                nextAnimState[ped.id].isWalking = false;
                nextAnimState[ped.id].isTalking = false;
                nextAnimState[ped.id].isScared = true;
                animUpdatesNeeded = true;
                
                if (ped.talkingTo !== undefined) ped.talkingTo = undefined;
            }
        }

        // --- 1. Movement Logic ---
        if (ped.state === 'WALKING') {
            // Check dynamic blocked by player car
            if (carStateRef.current) {
                const car = carStateRef.current;
                const carPos = new Vector3(car.x, 0, car.z);
                const distToCar = ped.position.distanceTo(carPos);
                
                // If close to car and car is stopped (blocking), turn around
                if (distToCar < 3.0 && Math.abs(car.speed) < 0.1) {
                    ped.target = getRandomTarget();
                    // nudge position slightly away to break stuck state
                    const away = ped.position.clone().sub(carPos).normalize().multiplyScalar(0.1);
                    ped.position.add(away);
                }
            }

            // Vector to target
            const toTarget = ped.target.clone().sub(ped.position);
            const distToTarget = toTarget.length();

            if (distToTarget < 1.0) {
                // Reached target
                ped.target = getRandomTarget();
                // Chance to idle
                if (Math.random() > 0.5) {
                    ped.state = 'IDLE';
                    ped.stateTimer = 2 + Math.random() * 4;
                    nextAnimState[ped.id].isWalking = false;
                    animUpdatesNeeded = true;
                }
            } else {
                // Move towards target
                const moveDir = toTarget.normalize();
                
                // Obstacle Avoidance (Static Objects)
                const nextPos = ped.position.clone().add(moveDir.clone().multiplyScalar(1.5)); // Look ahead
                let blocked = false;
                
                // Check against parked cars
                for (const obs of OBSTACLES) {
                    if (obs.type === 'car' || obs.type === 'wall') {
                        // Simple AABB check (approximate)
                        const minX = obs.x - obs.width/2 - 0.5;
                        const maxX = obs.x + obs.width/2 + 0.5;
                        const minZ = obs.z - obs.depth/2 - 0.5;
                        const maxZ = obs.z + obs.depth/2 + 0.5;
                        
                        if (nextPos.x > minX && nextPos.x < maxX && nextPos.z > minZ && nextPos.z < maxZ) {
                            blocked = true;
                            break;
                        }
                    }
                }

                if (blocked) {
                    // Pick new random target immediately if blocked
                    ped.target = getRandomTarget();
                } else {
                    // Actually Move
                    ped.position.add(moveDir.multiplyScalar(ped.speed * delta));
                    
                    // Smooth Rotation
                    const targetRot = Math.atan2(moveDir.x, moveDir.z);
                    // Simple lerp for rotation
                    let diff = targetRot - ped.rotationY;
                    while (diff > Math.PI) diff -= Math.PI * 2;
                    while (diff < -Math.PI) diff += Math.PI * 2;
                    ped.rotationY += diff * delta * 5;
                }

                // Randomly change mind (rarely)
                if (Math.random() < 0.005) { 
                     ped.target = getRandomTarget();
                }
            }
        } 
        else if (ped.state === 'IDLE') {
             ped.stateTimer -= delta;
             ped.rotationY += Math.sin(state.clock.elapsedTime * 2 + ped.id) * delta * 0.5;

             if (ped.stateTimer <= 0) {
                 ped.state = 'WALKING';
                 ped.target = getRandomTarget();
                 nextAnimState[ped.id].isWalking = true;
                 animUpdatesNeeded = true;
             }
        }
        else if (ped.state === 'TALKING' || ped.state === 'TALKING_TO_KAREN') {
            ped.stateTimer -= delta;
            
            if (ped.state === 'TALKING_TO_KAREN') {
                 mesh.lookAt(KAREN_POSITION[0], KAREN_POSITION[1], KAREN_POSITION[2]);
                 ped.rotationY = mesh.rotation.y; 
            }
            else if (ped.talkingTo !== undefined) {
                const partner = pedestriansDataRef.current.find(p => p.id === ped.talkingTo);
                if (partner) {
                    mesh.lookAt(partner.position.x, 0, partner.position.z);
                    ped.rotationY = mesh.rotation.y; 
                }
            }

            if (ped.stateTimer <= 0) {
                ped.state = 'WALKING';
                ped.talkingTo = undefined;
                ped.target = getRandomTarget();
                nextAnimState[ped.id].isTalking = false;
                nextAnimState[ped.id].isWalking = true;
                animUpdatesNeeded = true;
            }
        }
        else if (ped.state === 'SCARED') {
            ped.stateTimer -= delta;
            
            if (ped.stateTimer <= 0) {
                // RUN AWAY LOGIC
                // Calculate direction away from car
                if (carStateRef.current) {
                    const carPos = new Vector3(carStateRef.current.x, 0, carStateRef.current.z);
                    const awayDir = ped.position.clone().sub(carPos).normalize();
                    // Set target far away in that direction
                    ped.target = ped.position.clone().add(awayDir.multiplyScalar(20));
                } else {
                    ped.target = getRandomTarget();
                }

                ped.state = 'WALKING';
                ped.speed = 4.0; // Run speed!
                
                nextAnimState[ped.id].isScared = false;
                nextAnimState[ped.id].isWalking = true;
                animUpdatesNeeded = true;
                
                // Reset speed after a while
                setTimeout(() => {
                    const p = pedestriansDataRef.current.find(pd => pd.id === ped.id);
                    if(p) p.speed = 1.0 + Math.random() * 2.0;
                }, 4000);
            }
        }
        else if (ped.state === 'FLYING' && ped.velocity && ped.rotSpeed) {
            ped.position.add(ped.velocity.clone().multiplyScalar(delta));
            ped.rotationY += ped.rotSpeed * delta;
            ped.velocity.y -= 9.8 * delta;

            if (ped.position.y < -10) {
                // Respawn
                ped.position = getRandomTarget();
                ped.target = getRandomTarget();
                ped.state = 'WALKING';
                ped.velocity = undefined;
                ped.scareCooldown = 0;
                
                nextAnimState[ped.id].isWalking = true;
                nextAnimState[ped.id].isTalking = false;
                nextAnimState[ped.id].isScared = false;
                animUpdatesNeeded = true;
            }
        }

        // --- 2. Interaction Logic ---
        if (ped.state !== 'FLYING' && ped.state !== 'SCARED' && ped.state !== 'TALKING' && ped.state !== 'TALKING_TO_KAREN') {
            
            // Check global lock
            if (!isGlobalConversationActive) {
                const now = Date.now();

                // A. Check Interaction with Karen
                const distToKaren = ped.position.distanceTo(new Vector3(...KAREN_POSITION));
                // Only try to talk if cooldown is ready ( > 10000ms since last interaction)
                if (distToKaren < 3.5 && (now - lastKarenInteractionTime.current > 10000)) {
                    // Changed to 1 in 5 chance (0.2)
                    if (Math.random() < 0.2) {
                        lastKarenInteractionTime.current = now;
                        ped.state = 'TALKING_TO_KAREN';
                        ped.stateTimer = 6;
                        nextAnimState[ped.id].isWalking = false;
                        nextAnimState[ped.id].isTalking = true;
                        animUpdatesNeeded = true;
                        const line = voiceData.pedestrianToKarenQuotes[Math.floor(Math.random() * voiceData.pedestrianToKarenQuotes.length)];
                        onKarenInteraction(line, ped.voice, ped.color, ped.name);
                    } else {
                        // Failed roll: consume cooldown so we don't spam attempts every frame
                        // Effectively wait 2 seconds before any pedestrian can try to talk to Karen again
                        lastKarenInteractionTime.current = now - 8000; 
                    }
                }

                // B. Check Interaction with other Pedestrians
                if (ped.state !== 'TALKING_TO_KAREN') {
                    for (let j = index + 1; j < pedestriansDataRef.current.length; j++) {
                        const other = pedestriansDataRef.current[j];
                        if (other.state !== 'FLYING' && other.state !== 'SCARED' && other.state !== 'TALKING' && other.state !== 'TALKING_TO_KAREN') {
                            const dist = ped.position.distanceTo(other.position);
                            if (dist < 2.5) {
                                if (now - lastConversationTime.current > 8000) {
                                    if (Math.random() < 0.33) {
                                        lastConversationTime.current = now;
                                        const duration = 6; 
                                        ped.state = 'TALKING';
                                        ped.talkingTo = other.id;
                                        ped.stateTimer = duration;
                                        other.state = 'TALKING';
                                        other.talkingTo = ped.id;
                                        other.stateTimer = duration;

                                        nextAnimState[ped.id].isWalking = false;
                                        nextAnimState[ped.id].isTalking = true;
                                        nextAnimState[other.id].isWalking = false;
                                        nextAnimState[other.id].isTalking = true;
                                        animUpdatesNeeded = true;

                                        const line = voiceData.pedestrianQuotes[Math.floor(Math.random() * voiceData.pedestrianQuotes.length)];
                                        onConversation(line, ped.voice, ped.color, ped.name, false);

                                        // Always Reply
                                        setTimeout(() => {
                                            const speaker = pedestriansDataRef.current?.[index];
                                            const listener = pedestriansDataRef.current?.[j];

                                            if (speaker && listener && speaker.state === 'TALKING' && listener.state === 'TALKING') {
                                                const rawReply = voiceData.pedestrianReplies[Math.floor(Math.random() * voiceData.pedestrianReplies.length)];
                                                const reply = rawReply.replace(/{name}/g, speaker.name);
                                                onConversation(reply, listener.voice, listener.color, listener.name, true);
                                            }
                                        }, 3500);
                                        
                                    } else {
                                        lastConversationTime.current = now - 6000; 
                                    }
                                }
                            }
                        }
                    }
                }
            } 
        }

        // --- 3. Collision Logic (Car) ---
        if (carStateRef.current && ped.state !== 'FLYING') {
            const car = carStateRef.current;
            const carPos = new Vector3(car.x, 0, car.z);
            const dist = carPos.distanceTo(ped.position);

            if (dist < 1.8) {
                 ped.state = 'FLYING';
                 const impactDir = ped.position.clone().sub(carPos).normalize();
                 ped.velocity = impactDir.multiplyScalar(10).add(new Vector3(0, 15, 0));
                 ped.rotSpeed = 10;
                 onHit(ped.name, ped.color); // Pass color
                 
                 nextAnimState[ped.id].isWalking = false;
                 nextAnimState[ped.id].isTalking = false;
                 nextAnimState[ped.id].isScared = false;
                 animUpdatesNeeded = true;
            } 
            else if (dist < 3.5 && ped.state !== 'SCARED' && ped.scareCooldown <= 0) {
                // Start Scared Animation
                ped.state = 'SCARED';
                ped.stateTimer = 2.0; 
                ped.scareCooldown = 10.0; // Cooldown to prevent immediate re-scare
                
                // Immediately Face car
                mesh.lookAt(car.x, 0, car.z);
                ped.rotationY = mesh.rotation.y;

                nextAnimState[ped.id].isWalking = false;
                nextAnimState[ped.id].isTalking = false;
                nextAnimState[ped.id].isScared = true;
                animUpdatesNeeded = true;

                globalNearMiss = true;
                nearMissColor = ped.color;
                nearMissName = ped.name;
            }
        }

        mesh.position.copy(ped.position);
        
        if (ped.state === 'FLYING') {
             mesh.rotation.x += delta * 5;
             mesh.rotation.y = ped.rotationY;
             mesh.rotation.z += delta * 2;
        } else if (ped.state === 'TALKING' || ped.state === 'TALKING_TO_KAREN' || ped.state === 'SCARED') {
             // Rotation set above
        } else {
             mesh.rotation.y = ped.rotationY;
             mesh.rotation.x = 0;
             mesh.rotation.z = 0;
        }
    });

    if (animUpdatesNeeded) {
        setAnimState(nextAnimState);
    }

    if (globalNearMiss) {
        if (!isNearMissRef.current) {
            isNearMissRef.current = true;
            onNearMiss(nearMissColor, nearMissName);
        }
    } else {
        if (isNearMissRef.current) {
            isNearMissRef.current = false;
            onClearNearMiss();
        }
    }
  });

  return (
    <>
        {pedestriansDataRef.current.map((ped, i) => (
            <group key={ped.id} ref={el => meshRefs.current[i] = el}>
                <PedestrianModel 
                    isWalking={animState[ped.id]?.isWalking || false}
                    isTalking={animState[ped.id]?.isTalking || false}
                    isScared={animState[ped.id]?.isScared || false}
                    shirtColor={ped.color}
                />
            </group>
        ))}
    </>
  );
};
