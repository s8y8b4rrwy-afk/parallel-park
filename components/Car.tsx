
import React, { useRef, useMemo, useEffect, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3, Group, Color } from 'three';
import { CAR_DIMENSIONS, WORLD_BOUNDS } from '../constants';
import { CarState, GameState, TrafficCar, Obstacle } from '../types';

interface CarProps {
  onUpdate: (state: CarState) => void;
  gameState: GameState;
  setGameState: (state: GameState) => void;
  onCollision?: () => void;
  triggerDamage?: number;
  trafficRef: React.MutableRefObject<TrafficCar[]>;
  obstacles: Obstacle[];
  initialPosition?: { x: number, z: number, rotation: number };
  onHonk?: () => void;
}

// Reusable Car Model Component
export const CarModel: React.FC<{
  color?: string;
  steeringAngle?: number;
  visible?: boolean;
}> = ({ color = "#e11d48", steeringAngle = 0, visible = true }) => {
  
  const roofColor = useMemo(() => {
    const c = new Color(color);
    c.multiplyScalar(0.7);
    return c;
  }, [color]);

  if (!visible) return null;

  return (
    <group position={[0, 0, 1.25]}>
        {/* Car Body */}
        <mesh position={[0, 0.75, 0]} castShadow>
            <boxGeometry args={[CAR_DIMENSIONS.width, CAR_DIMENSIONS.height, CAR_DIMENSIONS.length]} />
            <meshStandardMaterial color={color} />
        </mesh>
        
        {/* Roof */}
        <mesh position={[0, 1.8, -0.5]} castShadow>
            <boxGeometry args={[2, 0.8, 2.5]} />
            <meshStandardMaterial color={roofColor} />
        </mesh>

        {/* Headlights */}
        <mesh position={[0.8, 1, 2.26]}>
            <boxGeometry args={[0.5, 0.3, 0.1]} />
            <meshStandardMaterial color="#fef08a" emissive="#fef08a" emissiveIntensity={2} />
        </mesh>
        <mesh position={[-0.8, 1, 2.26]}>
            <boxGeometry args={[0.5, 0.3, 0.1]} />
            <meshStandardMaterial color="#fef08a" emissive="#fef08a" emissiveIntensity={2} />
        </mesh>

        {/* REAR WHEELS */}
        <mesh position={[1.1, 0.4, -1.25]}>
            <boxGeometry args={[0.4, 0.8, 0.8]} />
            <meshStandardMaterial color="#1f2937" />
        </mesh>
        <mesh position={[-1.1, 0.4, -1.25]}>
            <boxGeometry args={[0.4, 0.8, 0.8]} />
            <meshStandardMaterial color="#1f2937" />
        </mesh>

        {/* FRONT WHEELS */}
        <group position={[1.1, 0.4, 1.55]} rotation={[0, steeringAngle * 1.5, 0]}>
            <mesh>
                <boxGeometry args={[0.4, 0.8, 0.8]} />
                <meshStandardMaterial color="#1f2937" />
            </mesh>
        </group>
        <group position={[-1.1, 0.4, 1.55]} rotation={[0, steeringAngle * 1.5, 0]}>
            <mesh>
                <boxGeometry args={[0.4, 0.8, 0.8]} />
                <meshStandardMaterial color="#1f2937" />
            </mesh>
        </group>
    </group>
  );
};

// Robust Explosion Component
const FunnyExplosion: React.FC<{ color?: string }> = ({ color = "#e11d48" }) => {
    const groupRef = useRef<Group>(null);
    const [exploded, setExploded] = useState(false);
    const timeRef = useRef(0);
    const particlesRef = useRef<Group>(null);

    // Initial debris configuration
    const debris = useMemo(() => {
        return [
            // Body chunks
            { id: 1, pos: new Vector3(0, 0.75, 1.25), vel: new Vector3((Math.random()-0.5)*5, 10 + Math.random()*5, (Math.random()-0.5)*5), rot: new Vector3(Math.random(), Math.random(), Math.random()), args: [CAR_DIMENSIONS.width, CAR_DIMENSIONS.height, CAR_DIMENSIONS.length], color: color },
            { id: 2, pos: new Vector3(0, 1.8, 0.75), vel: new Vector3((Math.random()-0.5)*5, 12 + Math.random()*5, (Math.random()-0.5)*5), rot: new Vector3(Math.random(), Math.random(), Math.random()), args: [2, 0.8, 2.5], color: new Color(color).multiplyScalar(0.7) },
            // Wheels
            { id: 3, pos: new Vector3(1.1, 0.4, 0), vel: new Vector3(5, 5, Math.random()*5), rot: new Vector3(2, 0, 0), args: [0.4, 0.8, 0.8], color: '#1f2937' },
            { id: 4, pos: new Vector3(-1.1, 0.4, 0), vel: new Vector3(-5, 5, Math.random()*5), rot: new Vector3(-2, 0, 0), args: [0.4, 0.8, 0.8], color: '#1f2937' },
            { id: 5, pos: new Vector3(1.1, 0.4, 2.8), vel: new Vector3(5, 6, -Math.random()*5), rot: new Vector3(2, 0, 0), args: [0.4, 0.8, 0.8], color: '#1f2937' },
            { id: 6, pos: new Vector3(-1.1, 0.4, 2.8), vel: new Vector3(-5, 6, -Math.random()*5), rot: new Vector3(-2, 0, 0), args: [0.4, 0.8, 0.8], color: '#1f2937' },
        ].map(d => ({ ...d, currentPos: d.pos.clone(), currentRot: new Vector3(0,0,0) }));
    }, [color]);

    useFrame((state, delta) => {
        timeRef.current += delta;
        if (!groupRef.current) return;

        // Phase 1: Swell and Shake (0s - 0.5s)
        if (timeRef.current < 0.5) {
            const progress = timeRef.current / 0.5;
            const shake = Math.sin(timeRef.current * 100) * 0.2;
            const swell = 1 + progress * 0.5;
            
            groupRef.current.scale.set(swell, swell, swell);
            groupRef.current.position.x = shake;
        } 
        // Phase 2: Explode
        else {
            if (!exploded) setExploded(true);
            
            if (particlesRef.current) {
                // Animate debris
                particlesRef.current.children.forEach((child, i) => {
                    const d = debris[i];
                    if (!d) return;

                    // Update Physics
                    d.vel.y -= 25 * delta; // Gravity
                    d.currentPos.add(d.vel.clone().multiplyScalar(delta));
                    
                    // Rotation
                    d.currentRot.add(d.rot.clone().multiplyScalar(delta * 5));

                    // Floor bounce
                    if (d.currentPos.y < d.args[1]/2) {
                        d.currentPos.y = d.args[1]/2;
                        d.vel.y *= -0.5;
                        d.vel.x *= 0.8;
                        d.vel.z *= 0.8;
                    }

                    child.position.copy(d.currentPos);
                    child.rotation.set(d.currentRot.x, d.currentRot.y, d.currentRot.z);
                });
            }
        }
    });

    return (
        <group ref={groupRef}>
             {!exploded ? (
                 <CarModel color={color} />
             ) : (
                 <group ref={particlesRef}>
                     {debris.map((d, i) => (
                         <mesh key={i} position={d.pos} castShadow>
                             <boxGeometry args={[d.args[0], d.args[1], d.args[2]]} />
                             <meshStandardMaterial color={d.color} />
                         </mesh>
                     ))}
                     {/* Fire Effect */}
                     <mesh position={[0, 1, 1.25]}>
                         <sphereGeometry args={[1.5]} />
                         <meshStandardMaterial color="orange" emissive="red" emissiveIntensity={2} transparent opacity={0.6} />
                     </mesh>
                 </group>
             )}
        </group>
    )
}

const SmokeParticles: React.FC = () => {
    const particles = useMemo(() => {
        return Array.from({ length: 15 }, (_, i) => ({
            position: new Vector3((Math.random() - 0.5) * 0.5, Math.random() * 0.5, (Math.random() - 0.5) * 0.5),
            speed: Math.random() * 0.5 + 0.2,
            offset: Math.random() * 100
        }));
    }, []);

    const refs = useRef<(Group | null)[]>([]);

    useFrame((state, delta) => {
        refs.current.forEach((ref, i) => {
            if (ref) {
                const p = particles[i];
                ref.position.y += p.speed * delta;
                ref.scale.addScalar(delta * 0.5);
                const opacity = Math.max(0, 1 - (ref.position.y / 2));
                (ref.children[0] as any).material.opacity = opacity;
                
                if (ref.position.y > 2) {
                    ref.position.set(p.position.x, 0, p.position.z);
                    ref.scale.set(0.5, 0.5, 0.5);
                }
            }
        });
    });

    return (
        <group position={[0, 1.5, 2]}>
            {particles.map((p, i) => (
                <group key={i} ref={el => refs.current[i] = el} position={p.position}>
                    <mesh>
                        <sphereGeometry args={[0.3]} />
                        <meshBasicMaterial color="#555" transparent />
                    </mesh>
                </group>
            ))}
        </group>
    )
}

export const Car: React.FC<CarProps> = ({ onUpdate, gameState, setGameState, onCollision, triggerDamage, trafficRef, obstacles, initialPosition, onHonk }) => {
  const groupRef = useRef<Group>(null);
  const visualGroupRef = useRef<Group>(null); // For wiggle animation separated from physics
  const { camera } = useThree();
  
  // Physics state
  const speed = useRef(0);
  const steeringAngle = useRef(0);
  const damage = useRef(50);
  const fuel = useRef(150); 
  const shakeIntensity = useRef(0);
  const lastCollisionTime = useRef(0);
  const honkTimer = useRef(0);
  const controls = useRef({ up: false, down: false, left: false, right: false, brake: false });

  // Position Tracking for Crash Animation
  const lastPosition = useRef(new Vector3(0,0,0));
  const lastRotation = useRef(0);

  // Init position
  useEffect(() => {
      if (initialPosition) {
          lastPosition.current.set(initialPosition.x, 0, initialPosition.z);
          lastRotation.current = initialPosition.rotation;

          if (groupRef.current) {
              groupRef.current.position.set(initialPosition.x, 0, initialPosition.z);
              groupRef.current.rotation.set(0, initialPosition.rotation, 0);
              speed.current = 0;
              steeringAngle.current = 0;
              damage.current = 50;
              fuel.current = 150;
          }
      }
  }, [initialPosition]);

  // Handle external damage
  useEffect(() => {
    if (triggerDamage && triggerDamage > 0) {
        damage.current += 10;
        shakeIntensity.current = 0.5;
        
        if (damage.current >= 100) {
            setGameState(GameState.EXPLODED);
        }
    }
  }, [triggerDamage, setGameState]);

  // Input handling
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch(e.key.toLowerCase()) {
        case 'w': case 'arrowup': controls.current.up = true; break;
        case 's': case 'arrowdown': controls.current.down = true; break;
        case 'a': case 'arrowleft': controls.current.left = true; break;
        case 'd': case 'arrowright': controls.current.right = true; break;
        case ' ': 
            if (gameState === GameState.PLAYING) {
                if (onHonk) onHonk();
                honkTimer.current = 0.5; // Trigger wiggle
            }
            break;
        case 'shift': controls.current.brake = true; break;
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      switch(e.key.toLowerCase()) {
        case 'w': case 'arrowup': controls.current.up = false; break;
        case 's': case 'arrowdown': controls.current.down = false; break;
        case 'a': case 'arrowleft': controls.current.left = false; break;
        case 'd': case 'arrowright': controls.current.right = false; break;
        case 'shift': controls.current.brake = false; break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [gameState, onHonk]);

  useFrame((state, delta) => {
    if (gameState === GameState.EXPLODED) return;
    
    // Store last known position for explosion render
    if (groupRef.current) {
        lastPosition.current.copy(groupRef.current.position);
        lastRotation.current = groupRef.current.rotation.y;
    }

    const isOutOfGas = gameState === GameState.OUT_OF_GAS;
    
    if (gameState !== GameState.PLAYING && gameState !== GameState.PARKED && !isOutOfGas) return;
    if (!groupRef.current) return;

    // --- Fuel Logic ---
    if (gameState === GameState.PLAYING) {
        const isMoving = Math.abs(speed.current) > 0.1;
        const depletionRate = isMoving ? 5.0 : 0.8; // Fuel drains faster when moving
        fuel.current = Math.max(0, fuel.current - depletionRate * delta);
        
        if (fuel.current <= 0) {
            setGameState(GameState.OUT_OF_GAS);
        }
    }

    // --- Physics Constants ---
    const WHEELBASE = 2.8; 
    const MAX_STEER_ANGLE = 0.65; 
    const STEER_SPEED = 2.5; 
    const ACCELERATION = 8.0; 
    const BRAKING = 15.0;
    const DRAG = 1.5; 
    const MAX_SPEED = 12.0;
    const REVERSE_SPEED = 6.0;

    // --- 1. Update Steering Angle ---
    let targetSteer = 0;
    if (!isOutOfGas) {
        if (controls.current.left) targetSteer += MAX_STEER_ANGLE;
        if (controls.current.right) targetSteer -= MAX_STEER_ANGLE;
    }

    const steerDiff = targetSteer - steeringAngle.current;
    if (Math.abs(steerDiff) > 0.01) {
        steeringAngle.current += Math.sign(steerDiff) * Math.min(Math.abs(steerDiff), STEER_SPEED * delta);
    }

    // --- 2. Update Speed ---
    if (isOutOfGas) {
        // Coast to stop
         if (Math.abs(speed.current) > 0.1) {
             speed.current -= Math.sign(speed.current) * DRAG * delta * 2;
        } else {
            speed.current = 0;
        }
    } else {
        if (controls.current.up) {
            speed.current += ACCELERATION * delta;
        } else if (controls.current.down) {
            speed.current -= ACCELERATION * delta;
        } else {
            if (Math.abs(speed.current) > 0.1) {
                speed.current -= Math.sign(speed.current) * DRAG * delta;
            } else {
                speed.current = 0;
            }
        }

        if (controls.current.brake) {
            if (Math.abs(speed.current) > 0.1) {
                speed.current -= Math.sign(speed.current) * BRAKING * delta;
            } else {
                speed.current = 0;
            }
        }
    }

    speed.current = Math.max(Math.min(speed.current, MAX_SPEED), -REVERSE_SPEED);

    // --- 3. Update Position & Rotation ---
    const angularVelocity = (speed.current / WHEELBASE) * Math.tan(steeringAngle.current);
    groupRef.current.rotation.y += angularVelocity * delta;

    const heading = groupRef.current.rotation.y;
    const dx = Math.sin(heading) * speed.current * delta;
    const dz = Math.cos(heading) * speed.current * delta;

    const nextPos = groupRef.current.position.clone();
    nextPos.x += dx;
    nextPos.z += dz;

    // --- 4. Collision Detection ---
    const centerOffsetDistance = 1.25;
    const centerOffsetX = Math.sin(heading) * centerOffsetDistance;
    const centerOffsetZ = Math.cos(heading) * centerOffsetDistance;
    const worldCenterX = nextPos.x + centerOffsetX;
    const worldCenterZ = nextPos.z + centerOffsetZ;
    
    const halfW = CAR_DIMENSIONS.width / 2;
    const halfL = CAR_DIMENSIONS.length / 2;
    const corners = [
        { x: halfW, z: halfL },
        { x: -halfW, z: halfL },
        { x: halfW, z: -halfL },
        { x: -halfW, z: -halfL }
    ];

    let collision = false;

    // A. Check against Static Obstacles
    for (const obs of obstacles) {
        const obsMinX = obs.x - obs.width / 2;
        const obsMaxX = obs.x + obs.width / 2;
        const obsMinZ = obs.z - obs.depth / 2;
        const obsMaxZ = obs.z + obs.depth / 2;

        for (const corner of corners) {
            const rX = corner.x * Math.cos(heading) + corner.z * Math.sin(heading);
            const rZ = -corner.x * Math.sin(heading) + corner.z * Math.cos(heading);
            const pX = worldCenterX + rX;
            const pZ = worldCenterZ + rZ;

            if (pX > obsMinX && pX < obsMaxX && pZ > obsMinZ && pZ < obsMaxZ) {
                collision = true;
                break;
            }
        }
        if (collision) break;
    }

    // B. Check against Moving Traffic
    if (!collision && trafficRef.current) {
        for (const tCar of trafficRef.current) {
            const tMinX = tCar.x - CAR_DIMENSIONS.width / 2 - 0.2;
            const tMaxX = tCar.x + CAR_DIMENSIONS.width / 2 + 0.2;
            const tMinZ = tCar.z - CAR_DIMENSIONS.length / 2 - 0.2;
            const tMaxZ = tCar.z + CAR_DIMENSIONS.length / 2 + 0.2;

            for (const corner of corners) {
                 const rX = corner.x * Math.cos(heading) + corner.z * Math.sin(heading);
                 const rZ = -corner.x * Math.sin(heading) + corner.z * Math.cos(heading);
                 const pX = worldCenterX + rX;
                 const pZ = worldCenterZ + rZ;

                 if (pX > tMinX && pX < tMaxX && pZ > tMinZ && pZ < tMaxZ) {
                     collision = true;
                     break;
                 }
            }
            if (collision) break;
        }
    }

    if (Math.abs(worldCenterX) > WORLD_BOUNDS || Math.abs(worldCenterZ) > WORLD_BOUNDS) {
        collision = true;
    }

    if (collision) {
        speed.current = -speed.current * 0.5;
        shakeIntensity.current = 0.5;
        damage.current += Math.max(5, Math.abs(speed.current) * 3);
        
        const now = Date.now();
        if (now - lastCollisionTime.current > 300 && Math.abs(speed.current) > 1.0) {
            onCollision?.();
            lastCollisionTime.current = now;
        }
        
        if (damage.current >= 100) {
            setGameState(GameState.EXPLODED);
        }
    } else {
        groupRef.current.position.copy(nextPos);
    }

    // Honk Wiggle Animation (Visual Only)
    honkTimer.current = Math.max(0, honkTimer.current - delta);
    if (visualGroupRef.current) {
        if (honkTimer.current > 0) {
            const shake = Math.sin(state.clock.elapsedTime * 40) * 0.03;
            visualGroupRef.current.rotation.y = shake;
            visualGroupRef.current.position.y = Math.abs(Math.sin(state.clock.elapsedTime * 30)) * 0.02;
        } else {
            visualGroupRef.current.rotation.y = 0;
            visualGroupRef.current.position.y = 0;
        }
    }

    // Camera follow
    shakeIntensity.current = Math.max(0, shakeIntensity.current - delta);
    const shakeOffset = new Vector3(
        (Math.random() - 0.5) * shakeIntensity.current, 
        (Math.random() - 0.5) * shakeIntensity.current, 
        (Math.random() - 0.5) * shakeIntensity.current
    );

    // If out of gas, shake a bit while stopping
    if (isOutOfGas && Math.abs(speed.current) > 0.1) {
         shakeOffset.add(new Vector3((Math.random()-0.5)*0.1, (Math.random()-0.5)*0.1, (Math.random()-0.5)*0.1));
    }

    const camTargetPos = new Vector3(
      groupRef.current.position.x, 
      25, 
      groupRef.current.position.z - 15
    ).add(shakeOffset);
    
    camera.position.lerp(camTargetPos, delta * 3);
    camera.lookAt(worldCenterX, 0, worldCenterZ);

    onUpdate({
      x: worldCenterX,
      z: worldCenterZ,
      rotation: heading,
      speed: speed.current,
      width: CAR_DIMENSIONS.width,
      length: CAR_DIMENSIONS.length,
      damage: damage.current,
      fuel: fuel.current
    });
  });

  if (gameState === GameState.EXPLODED) {
      return (
          <group position={lastPosition.current} rotation={[0, lastRotation.current, 0]}>
              <FunnyExplosion />
          </group>
      )
  }

  return (
    <group ref={groupRef} position={[10, 0, 10]} rotation={[0, Math.PI / 2, 0]}>
        <group ref={visualGroupRef}>
            <CarModel steeringAngle={steeringAngle.current} />
            {(gameState === GameState.OUT_OF_GAS || damage.current > 70) && <SmokeParticles />}
        </group>
    </group>
  );
};
