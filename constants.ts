
import { ParkingSpot, Obstacle, LevelData } from "./types";

export const PARKING_SPOT: ParkingSpot = {
  id: 0,
  x: 0,
  z: -5,
  width: 3.0, 
  length: 6,
  rotation: 0
};

export const CAR_DIMENSIONS = {
  width: 2.2,
  length: 4.5,
  height: 1.5
};

export const WORLD_BOUNDS = 30;

export const KAREN_POSITION: [number, number, number] = [-6, 0, 0];

export const OBSTACLES: Obstacle[] = [
  { x: 0, z: 0.5, width: 2.2, depth: 4.5, type: 'car', color: '#60a5fa' },
  { x: 0, z: -10.5, width: 2.2, depth: 4.5, type: 'car', color: '#f472b6' },
  { x: -1.8, z: -2.5, width: 0.5, depth: 0.5, type: 'wall', color: '#f97316' },
  { x: -1.8, z: -7.5, width: 0.5, depth: 0.5, type: 'wall', color: '#f97316' },
  { x: 10, z: -5, width: 2.2, depth: 4.5, type: 'car', color: '#fbbf24' },
  { x: -8, z: 5, width: 2.2, depth: 4.5, type: 'car', color: '#a78bfa' },
  { x: -4, z: 0, width: 1, depth: 60, type: 'curb' } 
];

export const DEFAULT_LEVEL: LevelData = {
  obstacles: OBSTACLES,
  parkingSpots: [PARKING_SPOT],
  trafficLanes: [
    { x: 7, zStart: -40, zEnd: 40, direction: 1, speed: 5 },
    { x: 13, zStart: 40, zEnd: -40, direction: -1, speed: 7 },
  ],
  pedestrianSpawn: { x: 0, z: 0, radius: 25 },
  playerStart: { x: 10, z: 10, rotation: Math.PI / 2 },
  trafficEnabled: true
};
