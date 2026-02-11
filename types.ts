
export enum GameState {
  MENU = 'MENU',
  EDITOR = 'EDITOR',
  PLAYING = 'PLAYING',
  PARKED = 'PARKED',
  CRASHED = 'CRASHED',
  EXPLODED = 'EXPLODED',
  OUT_OF_GAS = 'OUT_OF_GAS',
}

export type Language = 'EN' | 'GR' | 'HI';

export interface VoiceLineData {
  pedestrianNames: string[];
  pedestrianQuotes: string[];
  pedestrianReplies: string[];
  pedestrianToKarenQuotes: string[];
  pedestrianNearMissQuotes: string[];
  karenNoiseComplaints: string[];
  karenInsults: string[];
  karenFuelOutQuotes: string[];
  karenWinQuotes: string[];
  karenCrashQuotes: string[];
  karenHitQuotes: string[];
  karenReplies: string[];
  winMessages: string[];
}

export interface UITranslations {
  title: string;
  subtitle: string;
  controls: string;
  mainMenu: string;
  carHealth: string;
  fuel: string;
  startScreenTitle: string;
  startScreenDesc: string;
  startGame: string;
  randomLevel: string;
  levelEditor: string;
  loadLevel: string;
  winTitle: string;
  winSubTitle: string;
  replay: string;
  totaled: string;
  suedMessage: string;
  tryAgain: string;
  outOfGas: string;
  outOfGasMessage: string;
  walkOfShame: string;
  karenName: string;
  live: string;
  editor: {
    car: string;
    wall: string;
    cone: string;
    curb: string;
    spot: string;
    startPos: string;
    lane: string;
    pedZone: string;
    eraser: string;
    trafficOn: string;
    trafficOff: string;
    rotate: string;
    test: string;
    share: string;
    load: string;
    reset: string;
    exit: string;
    controlsHelp: string;
  };
}

export interface TranslationPack {
  meta: {
    code: Language;
    label: string;
  };
  ui: UITranslations;
  voice: VoiceLineData;
}

export interface CarState {
  x: number;
  z: number;
  rotation: number;
  speed: number;
  width: number;
  length: number;
  damage: number;
  fuel: number;
}

export interface ParkingSpot {
  id: number;
  x: number;
  z: number;
  width: number;
  length: number;
  rotation: number;
}

export interface Obstacle {
  x: number;
  z: number;
  width: number;
  depth: number;
  rotation?: number;
  type: 'car' | 'wall' | 'curb';
  color?: string;
}

export interface TrafficCar {
  id: number;
  x: number;
  z: number;
  speed: number;
  laneIndex: number;
  color: string;
  honkTimer: number;
  honkPitch: number; 
}

export interface TrafficLane {
  x: number;      // Center X
  zStart: number;
  zEnd: number;
  direction: 1 | -1; // 1 = increasing Z, -1 = decreasing Z (simplified for this game's vertical lanes)
  speed: number;
}

export type Speaker = 'KAREN' | 'PEDESTRIAN';

export interface LevelData {
  obstacles: Obstacle[];
  parkingSpots: ParkingSpot[]; // Changed to array
  trafficLanes: TrafficLane[]; // Added dynamic lanes
  pedestrianSpawn: { x: number, z: number, radius: number }; // Added spawn zone
  playerStart: { x: number, z: number, rotation: number };
  trafficEnabled: boolean;
}

declare global {
  namespace JSX {
    interface IntrinsicElements {
      [elemName: string]: any;
    }
  }
}
