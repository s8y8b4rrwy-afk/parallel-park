
import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { WORLD_BOUNDS } from '../constants';
import { Text, Float } from '@react-three/drei';
import { Group } from 'three';
import { GameState, LevelData } from '../types';

export const Environment: React.FC<{ gameState: GameState, levelData: LevelData }> = ({ gameState, levelData }) => {
  const { parkingSpots, obstacles, trafficLanes, pedestrianSpawn } = levelData;

  return (
    <group>
      {/* Ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[WORLD_BOUNDS * 2, WORLD_BOUNDS * 2]} />
        <meshStandardMaterial color="#374151" />
      </mesh>

      <gridHelper args={[WORLD_BOUNDS * 2, 20, 0x6b7280, 0x4b5563]} position={[0, 0.01, 0]} />

      {/* Traffic Lanes Visuals */}
      {trafficLanes.map((lane, idx) => (
          <group key={`lane-${idx}`} position={[lane.x, 0.02, (lane.zStart + lane.zEnd) / 2]}>
              <mesh rotation={[-Math.PI/2, 0, 0]} receiveShadow>
                  <planeGeometry args={[5, Math.abs(lane.zEnd - lane.zStart)]} />
                  <meshStandardMaterial color="#1f2937" /> {/* Dark Road Asphalt */}
              </mesh>
              {/* Center Dashed Lines */}
              <mesh rotation={[-Math.PI/2, 0, 0]} position={[0, 0.01, 0]}>
                  <planeGeometry args={[0.2, Math.abs(lane.zEnd - lane.zStart)]} />
                  <meshBasicMaterial color="#e5e7eb" wireframe={false} />
                  {/* Note: Ideally use a dashed texture, but simulating with simple logic here or just a solid line for now */}
              </mesh>
              {/* Lane Direction Arrow Indicators (Faint) */}
              <Text 
                position={[0, 0.1, 0]} 
                rotation={[-Math.PI/2, 0, Math.PI]} 
                fontSize={3} 
                color="white" 
                fillOpacity={0.2}
              >
                  {lane.direction === 1 ? '↑' : '↓'}
              </Text>
          </group>
      ))}

      {/* Parking Spots */}
      {parkingSpots.map((spot, idx) => (
        <group key={`spot-${idx}`} position={[spot.x, 0.02, spot.z]} rotation={[0, spot.rotation, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[spot.width, spot.length]} />
                <meshBasicMaterial color="#4ade80" opacity={0.3} transparent />
            </mesh>
            {/* Simplified markings */}
            <mesh position={[spot.width/2, 0.01, 0]} rotation={[-Math.PI/2,0,0]}>
                <planeGeometry args={[0.2, spot.length]} /><meshStandardMaterial color="white"/>
            </mesh>
            <mesh position={[-spot.width/2, 0.01, 0]} rotation={[-Math.PI/2,0,0]}>
                <planeGeometry args={[0.2, spot.length]} /><meshStandardMaterial color="white"/>
            </mesh>
            <Text position={[0, 1, 0]} rotation={[-Math.PI/2, 0, Math.PI]} fontSize={1} color="white">
            PARK HERE
            </Text>
        </group>
      ))}
      
      {/* Editor Only: Pedestrian Spawn Zone Visual */}
      {gameState === GameState.EDITOR && (
          <mesh position={[pedestrianSpawn.x, 0.1, pedestrianSpawn.z]} rotation={[-Math.PI/2, 0, 0]}>
              <ringGeometry args={[pedestrianSpawn.radius - 0.2, pedestrianSpawn.radius, 32]} />
              <meshBasicMaterial color="#3b82f6" opacity={0.5} transparent />
          </mesh>
      )}

      {/* Render Obstacles from levelData */}
      {obstacles.map((obs, idx) => {
          if (obs.type === 'car') {
              return <ObstacleCar key={idx} position={[obs.x, 0.75, obs.z]} rotation={[0, obs.rotation || 0, 0]} color={obs.color || 'red'} />
          } else if (obs.type === 'curb') {
              return (
                <mesh key={idx} position={[obs.x, 0.5, obs.z]} rotation={[0, obs.rotation || 0, 0]} castShadow receiveShadow>
                    <boxGeometry args={[obs.width, 1, obs.depth]} />
                    <meshStandardMaterial color="#9ca3af" />
                </mesh>
              )
          } else if (obs.type === 'wall') {
              // Cones or Walls
              return (
                  <mesh key={idx} position={[obs.x, 0.25, obs.z]} rotation={[0, obs.rotation || 0, 0]} castShadow>
                      {obs.width < 1 ? <coneGeometry args={[0.3, 0.8, 16]} /> : <boxGeometry args={[obs.width, 1.5, obs.depth]} />}
                      <meshStandardMaterial color={obs.color} />
                  </mesh>
              )
          }
          return null;
      })}

      {/* Sidewalk - Fixed for visual context mostly */}
      <mesh position={[-9, 0.2, 0]} rotation={[-Math.PI/2, 0, 0]}>
          <planeGeometry args={[10, WORLD_BOUNDS * 2]} />
          <meshStandardMaterial color="#d1d5db" />
      </mesh>

      {/* 3D KAREN - World Instance */}
      <KarenModel position={[-6, 0, 0]} isYelling={gameState === GameState.PLAYING} />

      {/* 3D LOVE INTEREST (Only visible when Parked) */}
      {gameState === GameState.PARKED && parkingSpots.length > 0 && (
          <GirlModel position={[parkingSpots[0].x - 3, 0, parkingSpots[0].z]} />
      )}
    </group>
  );
};

export const ObstacleCar: React.FC<{position: [number, number, number], rotation: [number, number, number], color: string}> = ({position, rotation, color}) => {
    return (
        <group position={position} rotation={rotation}>
            <mesh castShadow receiveShadow>
                <boxGeometry args={[2.2, 1.5, 4.5]} />
                <meshStandardMaterial color={color} />
            </mesh>
            <mesh position={[0, 1.0, -0.2]}>
                 <boxGeometry args={[2, 0.7, 2.5]} />
                 <meshStandardMaterial color={color} /> 
            </mesh>
        </group>
    )
}

interface KarenModelProps {
    position: [number, number, number];
    isYelling: boolean;
    scale?: number;
    rotation?: [number, number, number];
}

export const KarenModel: React.FC<KarenModelProps> = ({position, isYelling, scale = 1, rotation = [0, -Math.PI/2, 0]}) => {
    const group = useRef<Group>(null);
    useFrame((state) => {
        if(group.current && isYelling) {
            // Angry bounce
            group.current.position.y = (position[1] || 0) + Math.abs(Math.sin(state.clock.elapsedTime * 10)) * 0.2;
            // Base rotation + Shake
            group.current.rotation.y = rotation[1] + Math.sin(state.clock.elapsedTime * 5) * 0.2;
            group.current.rotation.x = rotation[0];
            group.current.rotation.z = rotation[2];
        } else if (group.current) {
             group.current.rotation.x = rotation[0];
             group.current.rotation.y = rotation[1];
             group.current.rotation.z = rotation[2];
        }
    });

    return (
        <group ref={group} position={position} scale={[scale, scale, scale]} rotation={rotation}>
             {/* Body */}
            <mesh position={[0, 1.5, 0]}>
                <capsuleGeometry args={[0.4, 1.2, 4, 8]} />
                <meshStandardMaterial color="#fca5a5" /> {/* Light skin tone shirt */}
            </mesh>
            {/* Pants */}
            <mesh position={[0, 0.6, 0]}>
                <cylinderGeometry args={[0.4, 0.4, 1.2]} />
                <meshStandardMaterial color="#1e3a8a" />
            </mesh>
            {/* Head */}
            <mesh position={[0, 2.4, 0]}>
                <sphereGeometry args={[0.35]} />
                <meshStandardMaterial color="#ffedd5" />
            </mesh>
            {/* Karen Hair */}
            <mesh position={[0, 2.6, -0.1]}>
                <sphereGeometry args={[0.4]} />
                <meshStandardMaterial color="#facc15" />
            </mesh>
             {/* Arms (angry pose) */}
            <mesh position={[0.5, 1.8, 0.2]} rotation={[0,0,-0.5]}>
                 <capsuleGeometry args={[0.1, 0.8]} />
                 <meshStandardMaterial color="#ffedd5" />
            </mesh>
            <mesh position={[-0.5, 1.8, 0.2]} rotation={[0,0,0.5]}>
                 <capsuleGeometry args={[0.1, 0.8]} />
                 <meshStandardMaterial color="#ffedd5" />
            </mesh>
            
            <Text position={[0, 3.5, 0]} fontSize={0.5} color="red" anchorX="center" anchorY="bottom">
                KAREN
            </Text>
        </group>
    )
}

export const GirlModel: React.FC<{position: [number, number, number], scale?: number}> = ({position, scale = 1}) => {
    return (
        <group position={position} scale={[scale, scale, scale]}>
             {/* Dress */}
            <mesh position={[0, 1.0, 0]}>
                <coneGeometry args={[0.6, 2, 16]} />
                <meshStandardMaterial color="#ec4899" />
            </mesh>
            {/* Head */}
            <mesh position={[0, 2.2, 0]}>
                <sphereGeometry args={[0.35]} />
                <meshStandardMaterial color="#ffedd5" />
            </mesh>
            {/* Hair */}
            <mesh position={[0, 2.4, 0]}>
                <sphereGeometry args={[0.4]} />
                <meshStandardMaterial color="#78350f" />
            </mesh>
            {/* Hearts floating */}
            <Float speed={2} rotationIntensity={0} floatIntensity={2}>
                 <Text position={[0, 3, 0]} fontSize={1} color="#be185d">
                    ♥
                 </Text>
            </Float>
            <Float speed={3} rotationIntensity={0} floatIntensity={1.5} position={[0.5,0,0]}>
                 <Text position={[0, 3.5, 0]} fontSize={0.5} color="#be185d">
                    ♥
                 </Text>
            </Float>
        </group>
    )
}

export const PedestrianModel: React.FC<{
  position?: [number, number, number]; 
  scale?: number; 
  rotation?: [number, number, number];
  isWalking?: boolean;
  isTalking?: boolean;
  isScared?: boolean;
  shirtColor?: string;
}> = ({ position = [0,0,0], scale = 1, rotation = [0,0,0], isWalking = false, isTalking = false, isScared = false, shirtColor = "#3b82f6" }) => {
    const group = useRef<Group>(null);
    useFrame((state) => {
        if (!group.current) return;
        
        if (isScared) {
            // Scared animation: Hop and shake
            group.current.position.y = position[1] + Math.abs(Math.sin(state.clock.elapsedTime * 15)) * 0.2; 
            
            // Arms up high!
            group.current.children[3].rotation.z = 2.8; // Left arm up
            group.current.children[4].rotation.z = -2.8; // Right arm up
            group.current.children[3].rotation.x = 0;
            group.current.children[4].rotation.x = 0;

            // Shake rotation
            group.current.rotation.y = rotation[1] + Math.sin(state.clock.elapsedTime * 30) * 0.1;
            
            // Head wobble fast
            group.current.children[2].rotation.y = Math.sin(state.clock.elapsedTime * 20) * 0.2;
            
        } else if (isWalking) {
             // Bobbing walk animation
            group.current.position.y = position[1] + Math.abs(Math.sin(state.clock.elapsedTime * 10)) * 0.1;
            
            // Arm swing
            const armSwing = Math.sin(state.clock.elapsedTime * 10) * 0.5;
            group.current.children[3].rotation.x = armSwing; // Left arm
            group.current.children[4].rotation.x = -armSwing; // Right arm
            
            group.current.children[3].rotation.z = 0;
            group.current.children[4].rotation.z = 0;
            group.current.rotation.y = rotation[1];

        } else if (isTalking) {
            // Standing but animated
            group.current.position.y = position[1];
            
            // Gestures
            const t = state.clock.elapsedTime;
            group.current.children[3].rotation.x = Math.sin(t * 8) * 0.2 - 0.5; // Left arm
            group.current.children[3].rotation.z = Math.sin(t * 5) * 0.2; 
            
            group.current.children[4].rotation.x = Math.cos(t * 7) * 0.2 - 0.5; // Right arm
            group.current.children[4].rotation.z = 0;

            // Head wobble
            group.current.children[2].rotation.y = Math.sin(t * 3) * 0.1;
            group.current.rotation.y = rotation[1];
        } else {
             // Idle
             group.current.position.y = position[1];
             group.current.children[3].rotation.x = 0;
             group.current.children[4].rotation.x = 0;
             group.current.children[3].rotation.z = 0;
             group.current.children[4].rotation.z = 0;
             group.current.rotation.y = rotation[1];
        }
    });

    return (
        <group ref={group} position={position} scale={[scale, scale, scale]} rotation={rotation}>
             {/* Body */}
            <mesh position={[0, 1.5, 0]}>
                <capsuleGeometry args={[0.4, 1.2, 4, 8]} />
                <meshStandardMaterial color={shirtColor} />
            </mesh>
            {/* Pants */}
            <mesh position={[0, 0.6, 0]}>
                <cylinderGeometry args={[0.4, 0.4, 1.2]} />
                <meshStandardMaterial color="#166534" /> {/* Green pants */}
            </mesh>
            {/* Head */}
            <mesh position={[0, 2.4, 0]}>
                <sphereGeometry args={[0.35]} />
                <meshStandardMaterial color="#ffedd5" />
            </mesh>
             {/* Arms */}
            <mesh position={[0.5, 1.5, 0]} rotation={[0,0,0]}>
                 <capsuleGeometry args={[0.1, 0.8]} />
                 <meshStandardMaterial color="#ffedd5" />
            </mesh>
            <mesh position={[-0.5, 1.5, 0]} rotation={[0,0,0]}>
                 <capsuleGeometry args={[0.1, 0.8]} />
                 <meshStandardMaterial color="#ffedd5" />
            </mesh>
        </group>
    )
}
