
import React, { useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { GameState, Speaker, Language, UITranslations } from '../types';
import { RefreshCw, Play, Flame, ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Octagon, Fuel, Edit3, Code, Shuffle, Globe, Megaphone } from 'lucide-react';
import { KarenModel, GirlModel, PedestrianModel } from './Environment';

interface UIProps {
  gameState: GameState;
  insult: string;
  onRestart: () => void;
  onStart: () => void;
  onOpenEditor: () => void;
  onExitEditor: () => void;
  onLoadLevel?: () => void;
  onRandomLevel?: () => void;
  damage: number;
  fuel?: number;
  speaker: Speaker;
  speakerColor?: string;
  speakerName?: string;
  language: Language;
  onSetLanguage: (lang: Language) => void;
  winMessage: string;
  ui: UITranslations;
  showSpeech?: boolean;
  speakerSide?: 'left' | 'right';
  speakerEmotion?: 'IDLE' | 'TALKING' | 'SCARED' | 'YELLING';
}

export const UI: React.FC<UIProps> = ({ 
  gameState, insult, onRestart, onStart, onOpenEditor, onExitEditor, 
  onLoadLevel, onRandomLevel, damage, fuel = 150, speaker, speakerColor = '#f97316', 
  speakerName = 'Unknown', language, onSetLanguage, winMessage, ui,
  showSpeech = true, speakerSide = 'left', speakerEmotion = 'TALKING'
}) => {
  
  const [showEndScreen, setShowEndScreen] = useState(false);

  // Handle delay for end screens to allow animations (crash/parking) to play out first
  useEffect(() => {
      if (gameState === GameState.EXPLODED) {
          setShowEndScreen(false);
          const timer = setTimeout(() => setShowEndScreen(true), 2500); // 2.5s delay for explosion animation
          return () => clearTimeout(timer);
      } else if (gameState === GameState.PARKED) {
          setShowEndScreen(false);
          const timer = setTimeout(() => setShowEndScreen(true), 1500); // 1.5s delay for success moment
          return () => clearTimeout(timer);
      } else if (gameState === GameState.OUT_OF_GAS) {
          setShowEndScreen(false);
          const timer = setTimeout(() => setShowEndScreen(true), 1000); 
          return () => clearTimeout(timer);
      } else {
          setShowEndScreen(false);
      }
  }, [gameState]);

  // Helper to simulate key presses for touch controls
  const simulateKey = (key: string, type: 'keydown' | 'keyup') => {
    // Dispatch to window so Car component picks it up
    window.dispatchEvent(new KeyboardEvent(type, { key: key }));
  };

  const isPortraitRight = speakerSide === 'right';

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-4 md:p-6 z-10 overflow-hidden">
      
      {/* Header */}
      <div className="flex justify-between items-start w-full">
        <div className="bg-black/50 text-white p-3 md:p-4 rounded-lg backdrop-blur-sm shadow-lg max-w-[50%] md:max-w-none pointer-events-auto">
          <h1 className="text-lg md:text-2xl font-bold text-yellow-400 uppercase tracking-wider leading-tight">{ui.title}</h1>
          <div className="hidden md:block mt-2 text-sm text-gray-300 space-y-1">
            <p>{ui.controls.split('|').map((part, i) => (
                <span key={i} className={i > 0 ? "border-l border-gray-500 pl-2 ml-2" : ""}>{part}</span>
            ))}</p>
          </div>
          {gameState === GameState.PLAYING && (
              <button onClick={onExitEditor} className="mt-2 text-xs bg-gray-700 hover:bg-gray-600 px-2 py-1 rounded">{ui.mainMenu}</button>
          )}
        </div>

        {/* Top Right: Status Bars or Language Selector */}
        <div className="flex flex-col gap-2 items-end pointer-events-auto">
            {gameState === GameState.MENU ? (
                <div className="bg-white/90 p-2 rounded-lg shadow-lg flex items-center gap-2">
                    <Globe size={18} className="text-gray-600" />
                    <select 
                        value={language} 
                        onChange={(e) => onSetLanguage(e.target.value as Language)}
                        className="bg-transparent text-gray-800 font-bold outline-none cursor-pointer"
                    >
                        <option value="EN">English</option>
                        <option value="GR">Ελληνικά</option>
                        <option value="HI">हिन्दी</option>
                    </select>
                </div>
            ) : (gameState === GameState.PLAYING && (
                <>
                {/* Health Bar */}
                <div className="w-32 md:w-64 bg-gray-800/80 rounded-full h-6 md:h-8 border-2 border-white/20 overflow-hidden relative">
                    <div 
                        className={`h-full transition-all duration-300 ${damage > 70 ? 'bg-red-600' : damage > 40 ? 'bg-yellow-500' : 'bg-green-500'}`}
                        style={{ width: `${Math.max(0, 100 - damage)}%` }}
                    ></div>
                    <span className="absolute inset-0 flex items-center justify-center text-[10px] md:text-xs font-bold text-white shadow-black drop-shadow-md">
                        {ui.carHealth}
                    </span>
                </div>
                {/* Fuel Bar (Max 150) */}
                <div className="w-32 md:w-64 bg-gray-800/80 rounded-full h-6 md:h-8 border-2 border-white/20 overflow-hidden relative">
                    <div 
                        className={`h-full transition-all duration-300 ${fuel < 40 ? 'bg-red-600' : 'bg-amber-500'}`}
                        style={{ width: `${Math.max(0, (fuel / 150) * 100)}%` }}
                    ></div>
                     <span className="absolute inset-0 flex items-center justify-center text-[10px] md:text-xs font-bold text-white shadow-black drop-shadow-md flex gap-1">
                        <Fuel size={12} /> {ui.fuel}
                    </span>
                </div>
                </>
            ))}
        </div>
      </div>

      {/* Main Center Content (Menu/Win/Lose) */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-50">
        <div className="pointer-events-auto"> {/* Wrapper to capture events only on content */}
            
            {/* Start Screen */}
            {gameState === GameState.MENU && (
            <div className="bg-white/90 p-8 rounded-2xl shadow-2xl max-w-md text-center backdrop-blur-md border-4 border-pink-500 transform transition hover:scale-105 mx-4">
                <h2 className="text-3xl font-extrabold text-pink-600 mb-4">
                    {ui.startScreenTitle}
                </h2>
                <p className="text-gray-700 mb-6 text-lg">
                    {ui.startScreenDesc}
                </p>
                <div className="flex flex-col gap-3">
                    <button 
                    onClick={onStart}
                    className="bg-pink-500 hover:bg-pink-600 text-white text-xl font-bold py-3 px-8 rounded-full shadow-lg flex items-center justify-center gap-2 mx-auto transition-all active:scale-95 w-full"
                    >
                    <Play size={24} /> {ui.startGame}
                    </button>
                    {onRandomLevel && (
                        <button 
                        onClick={onRandomLevel}
                        className="bg-purple-600 hover:bg-purple-700 text-white text-lg font-bold py-3 px-8 rounded-full shadow-lg flex items-center justify-center gap-2 mx-auto transition-all active:scale-95 w-full"
                        >
                        <Shuffle size={20} /> {ui.randomLevel}
                        </button>
                    )}
                    <button 
                    onClick={onOpenEditor}
                    className="bg-blue-500 hover:bg-blue-600 text-white text-lg font-bold py-3 px-8 rounded-full shadow-lg flex items-center justify-center gap-2 mx-auto transition-all active:scale-95 w-full"
                    >
                    <Edit3 size={20} /> {ui.levelEditor}
                    </button>
                    {onLoadLevel && (
                        <button 
                        onClick={onLoadLevel}
                        className="bg-indigo-500 hover:bg-indigo-600 text-white text-lg font-bold py-3 px-8 rounded-full shadow-lg flex items-center justify-center gap-2 mx-auto transition-all active:scale-95 w-full"
                        >
                        <Code size={20} /> {ui.loadLevel}
                        </button>
                    )}
                </div>
            </div>
            )}

            {/* Win Screen */}
            {gameState === GameState.PARKED && showEndScreen && (
            <div className="bg-pink-50/95 p-8 rounded-3xl shadow-2xl max-w-2xl text-center border-4 border-pink-300 animate-slide-up flex flex-col items-center mx-4">
                <div className="w-32 h-32 md:w-48 md:h-48 bg-pink-200 rounded-full overflow-hidden border-4 border-white shadow-lg mb-6 relative">
                    <Canvas camera={{ position: [0, 0, 3.5], fov: 45 }}>
                        <ambientLight intensity={1} />
                        <directionalLight position={[5, 5, 5]} />
                        <GirlModel position={[0, -2.0, 0]} scale={1.3} />
                    </Canvas>
                </div>

                <h2 className="text-2xl md:text-3xl font-extrabold text-pink-600 mb-2">
                    {ui.winTitle}
                </h2>
                <div className="bg-white p-4 md:p-6 rounded-2xl border-2 border-pink-200 shadow-sm relative w-full mb-6">
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-pink-100 text-pink-800 text-xs font-bold px-3 py-1 rounded-full uppercase">
                        {ui.winSubTitle}
                    </div>
                    <p className="text-lg md:text-xl text-gray-800 font-serif italic leading-relaxed">
                        "{winMessage}"
                    </p>
                </div>
                
                <div className="flex gap-4">
                    <button 
                    onClick={onRestart}
                    className="bg-pink-500 hover:bg-pink-600 text-white font-bold py-3 px-8 rounded-full shadow-lg flex items-center justify-center gap-2 transition-all hover:scale-105 active:scale-95"
                    >
                    <RefreshCw size={20} /> {ui.replay}
                    </button>
                    <button 
                    onClick={onExitEditor}
                    className="bg-gray-500 hover:bg-gray-600 text-white font-bold py-3 px-8 rounded-full shadow-lg flex items-center justify-center gap-2 transition-all hover:scale-105 active:scale-95"
                    >
                    {ui.mainMenu}
                    </button>
                </div>
            </div>
            )}

            {/* Exploded / Game Over Screen */}
            {gameState === GameState.EXPLODED && showEndScreen && (
                <div className="bg-red-900/90 p-8 rounded-3xl shadow-2xl max-w-lg text-center border-4 border-red-500 mx-4 animate-slide-up">
                    <div className="flex justify-center mb-4">
                        <Flame className="text-orange-500 w-16 h-16 md:w-24 md:h-24 animate-pulse" />
                    </div>
                    <h2 className="text-4xl md:text-5xl font-black text-white mb-4 uppercase tracking-widest glitch-text">{ui.totaled}</h2>
                    <p className="text-lg md:text-xl text-red-200 mb-8">
                        {ui.suedMessage}
                    </p>
                    <div className="flex gap-4 justify-center">
                        <button 
                            onClick={onRestart}
                            className="bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-6 rounded-full shadow-lg flex items-center justify-center gap-2 active:scale-95"
                        >
                            <RefreshCw size={20} /> {ui.tryAgain}
                        </button>
                        <button 
                            onClick={onExitEditor}
                            className="bg-gray-600 hover:bg-gray-700 text-white font-bold py-3 px-6 rounded-full shadow-lg flex items-center justify-center gap-2 active:scale-95"
                        >
                            {ui.mainMenu}
                        </button>
                    </div>
                </div>
            )}

            {/* OUT OF GAS Screen */}
            {gameState === GameState.OUT_OF_GAS && showEndScreen && (
                <div className="bg-gray-800/95 p-8 rounded-3xl shadow-2xl max-w-lg text-center border-4 border-gray-600 mx-4 animate-slide-up">
                    <div className="flex justify-center mb-4">
                        <Fuel className="text-yellow-500 w-16 h-16 md:w-24 md:h-24 animate-bounce" />
                    </div>
                    <h2 className="text-4xl md:text-5xl font-black text-white mb-4 uppercase tracking-widest">{ui.outOfGas}</h2>
                    <p className="text-lg md:text-xl text-gray-300 mb-8">
                        {ui.outOfGasMessage}
                    </p>
                    <div className="flex gap-4 justify-center">
                        <button 
                            onClick={onRestart}
                            className="bg-yellow-600 hover:bg-yellow-700 text-white font-bold py-3 px-6 rounded-full shadow-lg flex items-center justify-center gap-2 active:scale-95"
                        >
                            <RefreshCw size={20} /> {ui.walkOfShame}
                        </button>
                        <button 
                            onClick={onExitEditor}
                            className="bg-gray-600 hover:bg-gray-700 text-white font-bold py-3 px-6 rounded-full shadow-lg flex items-center justify-center gap-2 active:scale-95"
                        >
                            {ui.mainMenu}
                        </button>
                    </div>
                </div>
            )}
        </div>
      </div>

      {/* Dialogue HUD - Responsive Layout with Auto-Hide and Dynamic Positioning */}
      {showSpeech && (
        <div className={`absolute w-full px-4 md:px-10 flex items-end gap-4 z-20 pointer-events-none top-20 md:top-auto md:bottom-10
                        ${isPortraitRight ? 'justify-end flex-row-reverse' : 'justify-start flex-row'}`}>
           
           {/* Portrait HUD */}
           <div className={`w-20 h-20 md:w-32 md:h-32 rounded-full border-4 shadow-xl overflow-hidden shrink-0 relative z-20 transition-colors duration-300
                            ${speaker === 'KAREN' ? 'bg-sky-300 border-white' : 'bg-orange-300 border-yellow-300'}`}
                            style={{ backgroundColor: speaker === 'KAREN' ? '#7dd3fc' : speakerColor, borderColor: speaker === 'KAREN' ? 'white' : '#fde047' }}
            >
              {/* Zoomed in camera for headshot. */}
              <Canvas camera={{ position: [0, 0, 2.5], fov: 35 }}>
                  <ambientLight intensity={1.2} />
                  <directionalLight position={[2, 2, 5]} intensity={1.5} />
                  {speaker === 'KAREN' ? (
                      <KarenModel 
                        position={[0, -3.4, 0]} 
                        isYelling={speakerEmotion === 'YELLING' || speakerEmotion === 'TALKING'} 
                        scale={1.3} 
                        rotation={[0, isPortraitRight ? -Math.PI/6 : Math.PI/6, 0]}
                      />
                  ) : (
                      <PedestrianModel
                        position={[0, -2.8, 0]} 
                        isWalking={false} 
                        isTalking={speakerEmotion === 'TALKING'}
                        isScared={speakerEmotion === 'SCARED'}
                        scale={1.25} 
                        rotation={[0, isPortraitRight ? -Math.PI/6 : Math.PI/6, 0]}
                        shirtColor={speakerColor}
                      />
                  )}
              </Canvas>
              <div className={`absolute bottom-2 left-1/2 -translate-x-1/2 text-white text-[8px] md:text-[10px] font-bold px-2 py-0.5 rounded-sm shadow-sm whitespace-nowrap bg-red-600 animate-pulse`}>
                {ui.live}
              </div>
           </div>

           {/* Speech Bubble */}
           <div className={`bg-white/95 p-3 md:p-6 rounded-2xl shadow-xl border-4 relative flex-1 max-w-md md:max-w-xl animate-bounce-in`}
                style={{ borderColor: speaker === 'KAREN' ? '#ef4444' : speakerColor }}
            >
              
              {/* Arrow - Flips based on portrait side (Desktop and Mobile) */}
              <div className={`absolute ${isPortraitRight ? '-right-2 border-t-4 border-r-4' : '-left-2 border-l-4 border-b-4'} bottom-4 md:bottom-6 w-4 h-4 md:w-6 md:h-6 bg-white transform rotate-45`}
                   style={{ borderColor: speaker === 'KAREN' ? '#ef4444' : speakerColor }}
              ></div>
              
              <div className={`flex items-center gap-3 mb-1 md:mb-2 border-b border-gray-200 pb-1 md:pb-2 ${isPortraitRight ? 'flex-row-reverse' : ''}`}>
                 <span className={`font-bold uppercase text-[10px] md:text-xs tracking-wider`}
                       style={{ color: speaker === 'KAREN' ? '#dc2626' : '#ea580c' }}
                 >
                     {speaker === 'KAREN' 
                        ? ui.karenName 
                        : speakerName}
                 </span>
              </div>
              <p className={`text-sm md:text-xl font-bold text-gray-800 font-sans leading-relaxed text-left`}>
                "{insult}"
              </p>
           </div>
        </div>
      )}

      {/* Touch Controls (Mobile Only) */}
      {gameState === GameState.PLAYING && (
        <div className="md:hidden absolute bottom-20 left-0 right-0 px-6 flex justify-between items-end pointer-events-auto z-30 select-none">
          
          {/* Left Side: Steering */}
          <div className="flex gap-4">
            <button 
              className="w-16 h-16 bg-white/20 backdrop-blur-md border-2 border-white/50 rounded-full flex items-center justify-center active:bg-white/40 active:scale-95 transition-all touch-none select-none"
              onTouchStart={(e) => { e.preventDefault(); simulateKey('a', 'keydown'); }}
              onTouchEnd={(e) => { e.preventDefault(); simulateKey('a', 'keyup'); }}
              onMouseDown={() => simulateKey('a', 'keydown')}
              onMouseUp={() => simulateKey('a', 'keyup')}
              onMouseLeave={() => simulateKey('a', 'keyup')}
            >
              <ArrowLeft className="text-white w-8 h-8 pointer-events-none" />
            </button>
            <button 
              className="w-16 h-16 bg-white/20 backdrop-blur-md border-2 border-white/50 rounded-full flex items-center justify-center active:bg-white/40 active:scale-95 transition-all touch-none select-none"
              onTouchStart={(e) => { e.preventDefault(); simulateKey('d', 'keydown'); }}
              onTouchEnd={(e) => { e.preventDefault(); simulateKey('d', 'keyup'); }}
              onMouseDown={() => simulateKey('d', 'keydown')}
              onMouseUp={() => simulateKey('d', 'keyup')}
              onMouseLeave={() => simulateKey('d', 'keyup')}
            >
              <ArrowRight className="text-white w-8 h-8 pointer-events-none" />
            </button>
          </div>

          {/* Right Side: Actions & Pedals */}
          <div className="flex gap-4 items-end">
            {/* Secondary Actions: Horn & Brake */}
            <div className="flex flex-col gap-4">
                 {/* Horn */}
                 <button 
                  className="w-14 h-14 bg-orange-500/80 backdrop-blur-md border-2 border-orange-300 rounded-full flex items-center justify-center active:bg-orange-500 active:scale-95 transition-all shadow-lg touch-none select-none"
                  onTouchStart={(e) => { e.preventDefault(); simulateKey(' ', 'keydown'); }}
                  onTouchEnd={(e) => { e.preventDefault(); simulateKey(' ', 'keyup'); }}
                  onMouseDown={() => simulateKey(' ', 'keydown')}
                  onMouseUp={() => simulateKey(' ', 'keyup')}
                  onMouseLeave={() => simulateKey(' ', 'keyup')}
                >
                  <Megaphone className="text-white w-6 h-6 pointer-events-none" />
                </button>

                {/* Brake */}
                <button 
                  className="w-14 h-14 bg-red-500/80 backdrop-blur-md border-2 border-red-300 rounded-full flex items-center justify-center active:bg-red-500 active:scale-95 transition-all shadow-lg touch-none select-none"
                  onTouchStart={(e) => { e.preventDefault(); simulateKey('shift', 'keydown'); }}
                  onTouchEnd={(e) => { e.preventDefault(); simulateKey('shift', 'keyup'); }}
                  onMouseDown={() => simulateKey('shift', 'keydown')}
                  onMouseUp={() => simulateKey('shift', 'keyup')}
                  onMouseLeave={() => simulateKey('shift', 'keyup')}
                >
                  <Octagon className="text-white w-6 h-6 pointer-events-none" />
                </button>
            </div>

            {/* Pedals: Gas & Reverse */}
            <div className="flex flex-col gap-4 items-center">
                 <button 
                  className="w-16 h-16 bg-green-500/80 backdrop-blur-md border-2 border-green-300 rounded-full flex items-center justify-center active:bg-green-500 active:scale-95 transition-all shadow-lg touch-none select-none"
                  onTouchStart={(e) => { e.preventDefault(); simulateKey('w', 'keydown'); }}
                  onTouchEnd={(e) => { e.preventDefault(); simulateKey('w', 'keyup'); }}
                  onMouseDown={() => simulateKey('w', 'keydown')}
                  onMouseUp={() => simulateKey('w', 'keyup')}
                  onMouseLeave={() => simulateKey('w', 'keyup')}
                >
                  <ArrowUp className="text-white w-8 h-8 pointer-events-none" />
                </button>
                
                <button 
                  className="w-14 h-14 bg-white/20 backdrop-blur-md border-2 border-white/50 rounded-full flex items-center justify-center active:bg-white/40 active:scale-95 transition-all touch-none select-none"
                  onTouchStart={(e) => { e.preventDefault(); simulateKey('s', 'keydown'); }}
                  onTouchEnd={(e) => { e.preventDefault(); simulateKey('s', 'keyup'); }}
                  onMouseDown={() => simulateKey('s', 'keydown')}
                  onMouseUp={() => simulateKey('s', 'keyup')}
                  onMouseLeave={() => simulateKey('s', 'keyup')}
                >
                  <ArrowDown className="text-white w-6 h-6 pointer-events-none" />
                </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
