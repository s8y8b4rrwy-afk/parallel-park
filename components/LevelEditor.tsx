
import React, { useState, useRef, useEffect } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import { Vector3 } from 'three';
import { Obstacle, LevelData, ParkingSpot, TrafficLane, UITranslations } from '../types';
import { Environment } from './Environment';
import { GameState } from '../types';
import { Box, Cone, Trash2, Save, Play, RotateCw, Car, Move, Circle, Download, Upload, Share2, Code, Zap } from 'lucide-react';
import { DEFAULT_LEVEL, WORLD_BOUNDS } from '../constants';

type ToolType = 'CAR' | 'WALL' | 'CONE' | 'CURB' | 'PARKING' | 'PLAYER' | 'TRAFFIC_LANE' | 'PEDESTRIAN_ZONE' | 'ERASER';

interface LevelEditorProps {
    levelData: LevelData;
    onUpdateLevel: (data: LevelData) => void;
    onTestLevel: () => void;
    onExit: () => void;
    externalTool: ToolType;
    setExternalTool: (t: ToolType) => void;
    externalRotation: number;
    setExternalRotation: (r: number) => void;
    ui: UITranslations['editor'];
}

// Helper for Robust Unicode Base64 Encoding
function utf8_to_b64(str: string) {
    return window.btoa(encodeURIComponent(str).replace(/%([0-9A-F]{2})/g,
        function toSolidBytes(match, p1) {
            return String.fromCharCode(('0x' + p1) as any);
    }));
}

function b64_to_utf8(str: string) {
    return decodeURIComponent(window.atob(str).split('').map(function(c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
}

export const LevelEditor: React.FC<LevelEditorProps> = ({ 
    levelData, 
    onUpdateLevel, 
    onTestLevel, 
    onExit,
    externalTool,
    setExternalTool,
    externalRotation,
    setExternalRotation,
    ui
}) => {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleExport = () => {
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(levelData));
        const downloadAnchorNode = document.createElement('a');
        downloadAnchorNode.setAttribute("href", dataStr);
        downloadAnchorNode.setAttribute("download", "park_and_spark_level.json");
        document.body.appendChild(downloadAnchorNode);
        downloadAnchorNode.click();
        downloadAnchorNode.remove();
    };

    const handleImportClick = () => {
        if (fileInputRef.current) fileInputRef.current.click();
    };

    const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const json = JSON.parse(event.target?.result as string);
                if (json.obstacles && json.playerStart) {
                    onUpdateLevel(json);
                } else {
                    alert("Invalid level file");
                }
            } catch (err) {
                alert("Error reading file");
            }
        };
        reader.readAsText(file);
    };

    const handleShareCode = () => {
        try {
            const json = JSON.stringify(levelData);
            const code = utf8_to_b64(json);
            navigator.clipboard.writeText(code).then(() => {
                alert("Level code copied to clipboard! Share it with friends.");
            }, () => {
                prompt("Copy this level code:", code);
            });
        } catch (e) {
            console.error(e);
            alert("Error creating share code. Check console.");
        }
    };

    const handleImportCode = () => {
        const code = prompt("Paste level code here:");
        if (!code) return;
        
        try {
            let json;
            const cleanedCode = code.trim();
            try {
                // Try robust decode
                const jsonString = b64_to_utf8(cleanedCode);
                json = JSON.parse(jsonString);
            } catch (e) {
                // Fallback 1: Try deprecated unescape
                try {
                    const jsonString = decodeURIComponent(escape(atob(cleanedCode)));
                    json = JSON.parse(jsonString);
                } catch (e2) {
                    // Fallback 2: Raw JSON
                    json = JSON.parse(cleanedCode);
                }
            }

            if (json.obstacles && json.playerStart) {
                onUpdateLevel(json);
                alert("Level loaded successfully!");
            } else {
                alert("Invalid level code: Missing required fields (obstacles, playerStart).");
            }
        } catch (e) {
            console.error(e);
            alert("Failed to load level code. Format not recognized.");
        }
    };

    return (
        <div className="absolute inset-0 z-50 pointer-events-none">
            {/* Editor Toolbar */}
            <div className="absolute top-4 left-4 flex flex-col gap-2 pointer-events-auto bg-gray-900/90 p-3 rounded-xl border border-gray-700 shadow-xl max-h-[90vh] overflow-y-auto">
                <h3 className="text-white font-bold text-center mb-2 border-b border-gray-700 pb-2">Level Editor</h3>
                
                <ToolButton active={externalTool === 'CAR'} onClick={() => setExternalTool('CAR')} icon={<Box size={18} />} label={ui.car} />
                <ToolButton active={externalTool === 'WALL'} onClick={() => setExternalTool('WALL')} icon={<Box size={18} />} label={ui.wall} />
                <ToolButton active={externalTool === 'CONE'} onClick={() => setExternalTool('CONE')} icon={<Cone size={18} />} label={ui.cone} />
                <ToolButton active={externalTool === 'CURB'} onClick={() => setExternalTool('CURB')} icon={<Box size={18} />} label={ui.curb} />
                <div className="h-px bg-gray-700 my-1"></div>
                <ToolButton active={externalTool === 'PARKING'} onClick={() => setExternalTool('PARKING')} icon={<Box size={18} />} label={ui.spot} />
                <ToolButton active={externalTool === 'PLAYER'} onClick={() => setExternalTool('PLAYER')} icon={<Box size={18} />} label={ui.startPos} />
                <div className="h-px bg-gray-700 my-1"></div>
                <ToolButton active={externalTool === 'TRAFFIC_LANE'} onClick={() => setExternalTool('TRAFFIC_LANE')} icon={<Car size={18} />} label={ui.lane} />
                <ToolButton active={externalTool === 'PEDESTRIAN_ZONE'} onClick={() => setExternalTool('PEDESTRIAN_ZONE')} icon={<Circle size={18} />} label={ui.pedZone} />
                
                <div className="h-px bg-gray-700 my-1"></div>
                
                {/* Traffic Toggle */}
                <ToolButton 
                    active={levelData.trafficEnabled} 
                    onClick={() => onUpdateLevel({ ...levelData, trafficEnabled: !levelData.trafficEnabled })} 
                    icon={<Zap size={18} />} 
                    label={levelData.trafficEnabled ? ui.trafficOn : ui.trafficOff} 
                    color={levelData.trafficEnabled ? "green" : "gray"}
                />

                <ToolButton active={externalTool === 'ERASER'} onClick={() => setExternalTool('ERASER')} icon={<Trash2 size={18} />} label={ui.eraser} color="red" />

                {externalTool === 'PEDESTRIAN_ZONE' && (
                    <div className="bg-gray-800 p-2 rounded mt-2">
                        <label className="text-white text-xs block mb-1">Spawn Radius: {Math.round(levelData.pedestrianSpawn.radius)}</label>
                        <input 
                            type="range" 
                            min="5" 
                            max="50" 
                            value={levelData.pedestrianSpawn.radius}
                            onChange={(e) => onUpdateLevel({ ...levelData, pedestrianSpawn: { ...levelData.pedestrianSpawn, radius: parseInt(e.target.value) } })}
                            className="w-full"
                        />
                    </div>
                )}

                <div className="mt-4 flex flex-col gap-2">
                     <button onClick={() => setExternalRotation(externalRotation + Math.PI/2)} className="bg-gray-700 hover:bg-gray-600 text-white p-2 rounded flex items-center justify-center gap-2 text-sm">
                        <RotateCw size={14} /> {ui.rotate}
                    </button>
                    <button onClick={onTestLevel} className="bg-green-600 hover:bg-green-500 text-white p-2 rounded flex items-center justify-center gap-2 text-sm font-bold">
                        <Play size={14} /> {ui.test}
                    </button>
                    
                    <div className="flex gap-2">
                        <button onClick={handleExport} className="flex-1 bg-blue-600 hover:bg-blue-500 text-white p-2 rounded flex items-center justify-center gap-2 text-xs">
                            <Download size={14} /> JSON
                        </button>
                        <button onClick={handleImportClick} className="flex-1 bg-purple-600 hover:bg-purple-500 text-white p-2 rounded flex items-center justify-center gap-2 text-xs">
                            <Upload size={14} /> JSON
                        </button>
                        <input type="file" ref={fileInputRef} className="hidden" accept=".json" onChange={handleImportFile} />
                    </div>

                    <div className="flex gap-2">
                        <button onClick={handleShareCode} className="flex-1 bg-teal-600 hover:bg-teal-500 text-white p-2 rounded flex items-center justify-center gap-2 text-xs">
                            <Share2 size={14} /> {ui.share}
                        </button>
                        <button onClick={handleImportCode} className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white p-2 rounded flex items-center justify-center gap-2 text-xs">
                            <Code size={14} /> {ui.load}
                        </button>
                    </div>

                    <button onClick={onExit} className="bg-red-600 hover:bg-red-500 text-white p-2 rounded flex items-center justify-center gap-2 text-sm">
                        {ui.exit}
                    </button>
                    <button onClick={() => onUpdateLevel(DEFAULT_LEVEL)} className="bg-gray-600 hover:bg-gray-500 text-white p-2 rounded flex items-center justify-center gap-2 text-xs">
                        {ui.reset}
                    </button>
                </div>
            </div>

            {/* Instruction Overlay */}
            <div className="absolute top-4 right-4 bg-black/50 text-white p-3 rounded text-xs text-right">
                <p className="font-bold mb-1">{ui.controlsHelp}</p>
            </div>
        </div>
    );
};

export const LevelEditorScene: React.FC<{
    levelData: LevelData;
    onUpdateLevel: (data: LevelData) => void;
    tool: ToolType;
    rotation: number;
}> = ({ levelData, onUpdateLevel, tool, rotation }) => {
    const { camera } = useThree();
    const [ghostPos, setGhostPos] = useState<Vector3>(new Vector3(0,0,0));
    
    // Dedicated key listener for editor movement
    useEffect(() => {
        const keys = { w: false, a: false, s: false, d: false };
        const handleDown = (e: KeyboardEvent) => {
            if (e.key === 'w' || e.key === 'W') keys.w = true;
            if (e.key === 'a' || e.key === 'A') keys.a = true;
            if (e.key === 's' || e.key === 'S') keys.s = true;
            if (e.key === 'd' || e.key === 'D') keys.d = true;
        };
        const handleUp = (e: KeyboardEvent) => {
            if (e.key === 'w' || e.key === 'W') keys.w = false;
            if (e.key === 'a' || e.key === 'A') keys.a = false;
            if (e.key === 's' || e.key === 'S') keys.s = false;
            if (e.key === 'd' || e.key === 'D') keys.d = false;
        };
        
        window.addEventListener('keydown', handleDown);
        window.addEventListener('keyup', handleUp);
        
        // Interval to move camera based on keys state
        const interval = setInterval(() => {
            if (keys.w) camera.position.z -= 0.5;
            if (keys.s) camera.position.z += 0.5;
            if (keys.a) camera.position.x -= 0.5;
            if (keys.d) camera.position.x += 0.5;
        }, 16); 

        return () => {
            window.removeEventListener('keydown', handleDown);
            window.removeEventListener('keyup', handleUp);
            clearInterval(interval);
        }
    }, [camera]);

    // Force top-down angle but allow position change
    useFrame(() => {
        camera.rotation.set(-Math.PI / 2, 0, 0);
        camera.position.y = 35; // Maintain height
    });

    const handlePointerMove = (e: any) => {
        if (e.point) {
            // Snap to grid (0.5 units)
            const x = Math.round(e.point.x * 2) / 2;
            const z = Math.round(e.point.z * 2) / 2;
            setGhostPos(new Vector3(x, 0, z));
        }
    };

    const handleClick = (e: any) => {
        e.stopPropagation();
        const x = ghostPos.x;
        const z = ghostPos.z;

        // Clone deeply to ensure state updates trigger re-renders properly
        // Note: For traffic lanes, we only want to clone if we are modifying lanes to avoid resetting traffic simulation
        const isModifyingLanes = tool === 'TRAFFIC_LANE' || tool === 'ERASER';
        
        const newLevel = { 
            ...levelData,
            obstacles: [...levelData.obstacles],
            parkingSpots: [...levelData.parkingSpots],
            trafficLanes: isModifyingLanes ? [...levelData.trafficLanes] : levelData.trafficLanes
        };

        if (tool === 'ERASER') {
             // Obstacles
             const obsIdx = newLevel.obstacles.findIndex(o => 
                Math.abs(o.x - x) < Math.max(1, o.width/2) && Math.abs(o.z - z) < Math.max(1, o.depth/2)
             );
             if (obsIdx !== -1) {
                 newLevel.obstacles.splice(obsIdx, 1);
                 onUpdateLevel(newLevel);
                 return;
             }
             // Parking Spots
             const spotIdx = newLevel.parkingSpots.findIndex(p => 
                Math.abs(p.x - x) < 2 && Math.abs(p.z - z) < 3
             );
             if (spotIdx !== -1) {
                 newLevel.parkingSpots.splice(spotIdx, 1);
                 onUpdateLevel(newLevel);
                 return;
             }
             // Traffic Lanes (Simplified hit detection)
             const laneIdx = newLevel.trafficLanes.findIndex(l => 
                Math.abs(l.x - x) < 2.5 && z >= Math.min(l.zStart, l.zEnd) && z <= Math.max(l.zStart, l.zEnd)
             );
             if (laneIdx !== -1) {
                 newLevel.trafficLanes.splice(laneIdx, 1);
                 onUpdateLevel(newLevel);
                 return;
             }
             return;
        }

        if (tool === 'PLAYER') {
            newLevel.playerStart = { x, z, rotation };
            onUpdateLevel(newLevel);
            return;
        }

        if (tool === 'PEDESTRIAN_ZONE') {
            newLevel.pedestrianSpawn = { ...newLevel.pedestrianSpawn, x, z };
            onUpdateLevel(newLevel);
            return;
        }

        if (tool === 'PARKING') {
            // Add new spot
            const newSpot: ParkingSpot = {
                id: Date.now(),
                x, z,
                width: 3.0,
                length: 6.0,
                rotation
            };
            newLevel.parkingSpots.push(newSpot);
            onUpdateLevel(newLevel);
            return;
        }

        if (tool === 'TRAFFIC_LANE') {
            // Determine direction based on side of map, or alternating logic
            const direction = x > 0 ? -1 : 1;
            const zBound = WORLD_BOUNDS * 1.5;

            // Ensure zStart is the entry point and zEnd is the exit point
            const newLane: TrafficLane = {
                x: x,
                zStart: direction === 1 ? -zBound : zBound,
                zEnd: direction === 1 ? zBound : -zBound,
                direction: direction as 1 | -1,
                speed: 6 
            };
            newLevel.trafficLanes.push(newLane);
            onUpdateLevel(newLevel);
            return;
        }

        // Add Obstacle
        let newObs: Obstacle | null = null;
        if (tool === 'CAR') {
             newObs = { x, z, width: 2.2, depth: 4.5, rotation, type: 'car', color: getRandomColor() };
        } else if (tool === 'WALL') {
             newObs = { x, z, width: 3, depth: 0.5, rotation, type: 'wall', color: '#64748b' };
        } else if (tool === 'CONE') {
             newObs = { x, z, width: 0.5, depth: 0.5, rotation, type: 'wall', color: '#f97316' };
        } else if (tool === 'CURB') {
             newObs = { x, z, width: 1, depth: 4, rotation, type: 'curb' };
        }

        if (newObs) {
            newLevel.obstacles.push(newObs);
            // newLevel.trafficEnabled = false; // ENSURED: Traffic is NOT disabled automatically
            onUpdateLevel(newLevel);
        }
    };

    return (
        <>
            {/* Base Environment Render - Use Editor Mode to show everything clearly */}
            <Environment gameState={GameState.EDITOR} levelData={levelData} />
            
            {/* Interaction Plane */}
            <mesh 
                rotation={[-Math.PI / 2, 0, 0]} 
                position={[0, 0.05, 0]} 
                visible={false}
                onPointerMove={handlePointerMove}
                onClick={handleClick}
            >
                <planeGeometry args={[100, 100]} />
                <meshBasicMaterial color="red" wireframe />
            </mesh>

            {/* Ghost Cursor */}
            <group position={ghostPos} rotation={[0, rotation, 0]}>
                {tool === 'CAR' && <mesh><boxGeometry args={[2.2, 1.5, 4.5]} /><meshBasicMaterial color="white" opacity={0.5} transparent /></mesh>}
                {tool === 'WALL' && <mesh><boxGeometry args={[3, 1.5, 0.5]} /><meshBasicMaterial color="white" opacity={0.5} transparent /></mesh>}
                {tool === 'CONE' && <mesh><coneGeometry args={[0.3, 0.8, 16]} /><meshBasicMaterial color="orange" opacity={0.5} transparent /></mesh>}
                {tool === 'CURB' && <mesh><boxGeometry args={[1, 0.2, 4]} /><meshBasicMaterial color="gray" opacity={0.5} transparent /></mesh>}
                {tool === 'PARKING' && <mesh rotation={[-Math.PI/2, 0, 0]}><planeGeometry args={[3, 6]} /><meshBasicMaterial color="green" opacity={0.5} transparent /></mesh>}
                {tool === 'PLAYER' && <mesh><boxGeometry args={[2.2, 1.5, 4.5]} /><meshBasicMaterial color="blue" opacity={0.5} transparent /></mesh>}
                {tool === 'ERASER' && <mesh><sphereGeometry args={[0.5]} /><meshBasicMaterial color="red" opacity={0.5} transparent /></mesh>}
                {tool === 'PEDESTRIAN_ZONE' && <mesh><sphereGeometry args={[1]} /><meshBasicMaterial color="cyan" opacity={0.5} transparent /></mesh>}
                {tool === 'TRAFFIC_LANE' && (
                    // Show a full lane guide
                    <mesh rotation={[-Math.PI/2, 0, 0]} position={[0, 0, 0]}>
                        <planeGeometry args={[5, WORLD_BOUNDS * 2]} />
                        <meshBasicMaterial color="yellow" opacity={0.3} transparent />
                    </mesh>
                )}
            </group>

            {/* Visual indicator for Player Start if not using ghost */}
            <group position={[levelData.playerStart.x, 0.5, levelData.playerStart.z]} rotation={[0, levelData.playerStart.rotation, 0]}>
                <mesh><boxGeometry args={[2.2, 0.1, 4.5]} /><meshBasicMaterial color="blue" opacity={0.3} transparent /></mesh>
            </group>
        </>
    );
}

const ToolButton = ({ active, onClick, icon, label, color = "blue" }: any) => (
    <button 
        onClick={onClick}
        className={`flex items-center gap-2 w-full p-2 rounded text-sm font-medium transition-colors
            ${active ? `bg-${color}-600 text-white` : 'bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white'}
        `}
    >
        {icon}
        <span>{label}</span>
    </button>
);

const getRandomColor = () => {
    const colors = ['#60a5fa', '#f472b6', '#fbbf24', '#a78bfa', '#34d399', '#f87171'];
    return colors[Math.floor(Math.random() * colors.length)];
}
