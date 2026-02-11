
import React, { useRef, useState, useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3, Group } from 'three';
import { TrafficCar, GameState, CarState, TrafficLane } from '../types';
import { PedestrianData } from './Pedestrians';
import { CarModel } from './Car';

interface TrafficProps {
  gameState: GameState;
  carStateRef: React.MutableRefObject<CarState | null>;
  pedestriansRef: React.MutableRefObject<PedestrianData[]>;
  trafficRef: React.MutableRefObject<TrafficCar[]>;
  onHonk: (position: Vector3, pitch: number) => void;
  enabled?: boolean;
  lanes: TrafficLane[];
}

// Individual Car Component to handle Audio and Animation per car
const TrafficCarMesh: React.FC<{ 
    car: TrafficCar; 
    direction: number; 
}> = ({ car, direction }) => {
    const groupRef = useRef<Group>(null);
    const audioCtxRef = useRef<AudioContext | null>(null);
    const oscRef = useRef<OscillatorNode | null>(null);
    const gainRef = useRef<GainNode | null>(null);
    const { camera } = useThree();

    // Init Audio for this car
    useEffect(() => {
        if (!audioCtxRef.current) {
            const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
            const ctx = new AudioContextClass();
            audioCtxRef.current = ctx;

            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            
            // Traffic cars sound a bit buzzier/distant
            osc.type = 'sawtooth';
            osc.frequency.value = 80;
            gain.gain.value = 0; // Start silent

            // Lowpass to muffle it
            const filter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 400;

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(ctx.destination);
            
            osc.start();
            oscRef.current = osc;
            gainRef.current = gain;
        }

        return () => {
            if (oscRef.current) oscRef.current.stop();
            if (audioCtxRef.current) audioCtxRef.current.close();
            oscRef.current = null;
            audioCtxRef.current = null;
        }
    }, []);

    useFrame((state, delta) => {
        if (!groupRef.current) return;

        // 1. Wiggle Animation if honking
        if (car.honkTimer > 0) {
            // Shake vigorously on Y rotation - REDUCED to 20% intensity as requested
            const shake = Math.sin(state.clock.elapsedTime * 40) * 0.02; // Was 0.1
            groupRef.current.rotation.y = (direction === 1 ? 0 : Math.PI) + shake;
            // Also hop slightly - Reduced
            groupRef.current.position.y = Math.abs(Math.sin(state.clock.elapsedTime * 30)) * 0.02; // Was 0.1
        } else {
             groupRef.current.rotation.y = direction === 1 ? 0 : Math.PI;
             groupRef.current.position.y = 0;
        }

        // 2. Audio Update
        if (gainRef.current && oscRef.current) {
            const dist = camera.position.distanceTo(new Vector3(car.x, 0, car.z));
            const maxDist = 30;
            
            // Volume based on distance (Linear falloff)
            let vol = Math.max(0, 1 - dist / maxDist) * 0.05; // Much quieter than player car
            
            // Pitch modulation
            const baseFreq = 80;
            const speedFactor = car.speed * 10;
            
            oscRef.current.frequency.setTargetAtTime(baseFreq + speedFactor, state.clock.elapsedTime, 0.1);
            gainRef.current.gain.setTargetAtTime(vol, state.clock.elapsedTime, 0.1);
        }
    });

    return (
        <group position={[car.x, 0, car.z]}>
            <group ref={groupRef}>
                 {/* Offset for rear axle center */}
                 <group position={[0, 0, -1.25]}> 
                     <CarModel color={car.color} />
                 </group>
            </group>
        </group>
    );
}

export const Traffic: React.FC<TrafficProps> = ({ gameState, carStateRef, pedestriansRef, trafficRef, onHonk, enabled = true, lanes }) => {
  const [cars, setCars] = useState<TrafficCar[]>([]);
  const nextId = useRef(0);
  const frustrationTimers = useRef<{[id: number]: number}>({});

  useEffect(() => {
    if (!enabled || lanes.length === 0) {
        setCars([]);
        if (trafficRef) trafficRef.current = [];
        return;
    }

    // Initial Spawn
    const initialCars: TrafficCar[] = [];
    lanes.forEach((lane, laneIdx) => {
        initialCars.push({
            id: nextId.current++,
            x: lane.x,
            z: lane.zStart + (lane.zEnd - lane.zStart) * 0.2,
            speed: lane.speed,
            laneIndex: laneIdx,
            color: Math.random() > 0.5 ? '#94a3b8' : '#475569',
            honkTimer: 0,
            honkPitch: 0.8 + Math.random() * 0.7 
        });
        initialCars.push({
            id: nextId.current++,
            x: lane.x,
            z: lane.zStart + (lane.zEnd - lane.zStart) * 0.7,
            speed: lane.speed,
            laneIndex: laneIdx,
            color: Math.random() > 0.5 ? '#334155' : '#64748b',
            honkTimer: 0,
            honkPitch: 0.8 + Math.random() * 0.7
        });
    });
    setCars(initialCars);
  }, [enabled, lanes]);

  useFrame((state, delta) => {
    if (gameState !== GameState.PLAYING || !enabled || lanes.length === 0) return;

    let updatedCars: TrafficCar[] = [];

    setCars(prevCars => {
        // Filter out cars belonging to deleted lanes to prevent crash
        const validCars = prevCars.filter(c => lanes[c.laneIndex] !== undefined);

        updatedCars = validCars.map(car => {
            const lane = lanes[car.laneIndex];
            // Safety check although filter above handles it
            if (!lane) return car;

            const dir = lane.direction; 
            
            let targetSpeed = lane.speed;
            let blockedByPlayer = false;
            let blockedByPedestrian = false;
            const detectionDist = 8;
            const stopDist = 6;
            const safeFollowingDist = 9;

            // Obstacle Checks
            if (carStateRef.current) {
                const player = carStateRef.current;
                const dz = player.z - car.z;
                const dx = Math.abs(player.x - car.x);
                if (dx < 2.5 && dz * dir > 0 && Math.abs(dz) < detectionDist) {
                    targetSpeed = 0;
                    if (Math.abs(dz) < stopDist) {
                        blockedByPlayer = true;
                    }
                }
            }

            for (const ped of pedestriansRef.current) {
                const dx = Math.abs(ped.position.x - car.x);
                const dz = ped.position.z - car.z;
                if (dx < 2.0 && dz * dir > 0 && Math.abs(dz) < detectionDist) {
                    targetSpeed = 0;
                    if (Math.abs(dz) < stopDist) blockedByPedestrian = true;
                }
            }

            const carAhead = prevCars.find(other => {
                if (other.id === car.id) return false;
                if (other.laneIndex !== car.laneIndex) return false;
                const dz = other.z - car.z;
                return (dz * dir > 0) && (Math.abs(dz) < safeFollowingDist);
            });

            if (carAhead) targetSpeed = 0;

            // Physics
            let currentSpeed = car.speed;
            if (currentSpeed < targetSpeed) currentSpeed += delta * 5;
            else currentSpeed -= delta * 15;
            currentSpeed = Math.max(0, currentSpeed);

            let newZ = car.z + currentSpeed * dir * delta;

            if ((dir === 1 && newZ > lane.zEnd) || (dir === -1 && newZ < lane.zEnd)) {
                // Respawn Logic
                const isSpawnClear = !prevCars.some(c => c.id !== car.id && c.laneIndex === car.laneIndex && Math.abs(c.z - lane.zStart) < safeFollowingDist);
                if (isSpawnClear) {
                    newZ = lane.zStart;
                    car.color = ['#f87171', '#fb923c', '#facc15', '#4ade80', '#60a5fa', '#a78bfa', '#e879f9'][Math.floor(Math.random() * 7)];
                    car.honkPitch = 0.8 + Math.random() * 0.7; // New voice for respawned car
                } else {
                     newZ = car.z; 
                }
            }

            // Honk Logic
            let newHonkTimer = Math.max(0, car.honkTimer - delta);
            
            // Manage Frustration
            if (blockedByPlayer) {
                if (!frustrationTimers.current[car.id]) frustrationTimers.current[car.id] = 0;
                frustrationTimers.current[car.id] += delta;

                // Honk if frustrated (every 2.5 seconds approx when blocked)
                if (frustrationTimers.current[car.id] > 2.5) {
                     // Check if not already honking
                     if (newHonkTimer <= 0) {
                         onHonk(new Vector3(car.x, 0.5, car.z), car.honkPitch);
                         newHonkTimer = 1.0;
                         frustrationTimers.current[car.id] = 0; // Reset frustration
                     }
                }
            } else {
                frustrationTimers.current[car.id] = 0;
            }

            // Also allow honk from pedestrians
            if (blockedByPedestrian && Math.random() < 0.01 && newHonkTimer <= 0) {
                 onHonk(new Vector3(car.x, 0.5, car.z), car.honkPitch);
                 newHonkTimer = 1.0;
            }

            return { ...car, z: newZ, speed: currentSpeed, honkTimer: newHonkTimer };
        });
        return updatedCars;
    });

    if (trafficRef) trafficRef.current = updatedCars;
  });

  return (
    <group>
        {cars.map(car => {
            const lane = lanes[car.laneIndex];
            if (!lane) return null;
            return (
                <TrafficCarMesh 
                    key={car.id} 
                    car={car} 
                    direction={lane.direction} 
                />
            );
        })}
    </group>
  );
};
