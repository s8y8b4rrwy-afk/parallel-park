
import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { GameState, CarState } from '../types';

interface AudioManagerProps {
  gameState: GameState;
  carStateRef: React.MutableRefObject<CarState | null>;
  collisionCount: number;
  honkTrigger?: number; // Prop trigger for honk sound
  honkPitch?: number; // Added: Pitch for the honk
}

export const AudioManager: React.FC<AudioManagerProps> = ({ gameState, carStateRef, collisionCount, honkTrigger, honkPitch = 1 }) => {
  const audioCtxRef = useRef<AudioContext | null>(null);
  
  // Engine Nodes
  const engineOscRef = useRef<OscillatorNode | null>(null);
  const engineGainRef = useRef<GainNode | null>(null);
  const engineFilterRef = useRef<BiquadFilterNode | null>(null);
  
  // Music Nodes
  const musicOscRef = useRef<OscillatorNode | null>(null);
  const musicGainRef = useRef<GainNode | null>(null);
  const musicIntervalRef = useRef<number | null>(null);
  
  const prevHonkTrigger = useRef(0);

  // Initialize Audio Context
  useEffect(() => {
    // Only init if user interacts or game starts
    if (gameState === GameState.PLAYING && !audioCtxRef.current) {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioContextClass();
        audioCtxRef.current = ctx;

        // --- ENGINE SOUND SETUP ---
        // Oscillator for the engine tone (Sawtooth is buzzy like an engine)
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = 60; // Idle

        // Lowpass filter to muffle the harsh sawtooth
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 150;

        // Gain for volume
        const gain = ctx.createGain();
        gain.gain.value = 0.1;

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start();

        engineOscRef.current = osc;
        engineFilterRef.current = filter;
        engineGainRef.current = gain;

        // --- MUSIC SETUP (Simple Bossa Nova Loop) ---
        startMusic(ctx);
    } else if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
    }

    // Cleanup on unmount or game over
    return () => {
        if ((gameState === GameState.EXPLODED || gameState === GameState.MENU) && audioCtxRef.current) {
            stopMusic();
            if (engineOscRef.current) {
                try { engineOscRef.current.stop(); } catch(e){}
                engineOscRef.current = null;
            }
            audioCtxRef.current.close();
            audioCtxRef.current = null;
        }
    }
  }, [gameState]);

  // Collision SFX
  const prevCollisionCount = useRef(0);
  useEffect(() => {
      if (collisionCount > prevCollisionCount.current && audioCtxRef.current) {
          playCrashSound(audioCtxRef.current);
          prevCollisionCount.current = collisionCount;
      }
  }, [collisionCount]);

  // Honk SFX
  useEffect(() => {
    if (honkTrigger && honkTrigger > prevHonkTrigger.current && audioCtxRef.current) {
        // Pass the unique pitch
        playRandomHorn(audioCtxRef.current, honkPitch);
        prevHonkTrigger.current = honkTrigger;
    }
  }, [honkTrigger, honkPitch]);

  // Win SFX
  useEffect(() => {
      if (gameState === GameState.PARKED && audioCtxRef.current) {
          playWinSound(audioCtxRef.current);
          // Stop engine
          if (engineGainRef.current) {
               const now = audioCtxRef.current.currentTime;
               engineGainRef.current.gain.linearRampToValueAtTime(0, now + 1);
          }
      }
  }, [gameState]);

  // Out of Gas SFX
  useEffect(() => {
      if (gameState === GameState.OUT_OF_GAS && audioCtxRef.current) {
          playSputterSound(audioCtxRef.current);
           // Stop engine slowly
          if (engineGainRef.current && engineOscRef.current) {
               const now = audioCtxRef.current.currentTime;
               engineOscRef.current.frequency.exponentialRampToValueAtTime(10, now + 2);
               engineGainRef.current.gain.linearRampToValueAtTime(0, now + 2);
          }
      }
  }, [gameState]);

  // Update Engine Pitch based on Speed
  useFrame(() => {
      if (!audioCtxRef.current || !engineOscRef.current || !carStateRef.current) return;
      if (gameState !== GameState.PLAYING) return;

      const speed = Math.abs(carStateRef.current.speed);
      const ctx = audioCtxRef.current;
      const now = ctx.currentTime;

      // Base idle is 60hz. Max speed adds ~100hz.
      const targetFreq = 60 + (speed * 15);
      // Filter opens up as you rev
      const targetFilter = 150 + (speed * 80);
      // Volume wobbles slightly for idle
      const idleWobble = Math.sin(now * 20) * 0.02;
      const targetVol = 0.1 + (speed * 0.01) + idleWobble;

      engineOscRef.current.frequency.setTargetAtTime(targetFreq, now, 0.1);
      engineFilterRef.current?.frequency.setTargetAtTime(targetFilter, now, 0.1);
      engineGainRef.current?.gain.setTargetAtTime(targetVol, now, 0.1);
  });

  // --- HELPERS ---

  const playRandomHorn = (ctx: AudioContext, pitchMultiplier: number) => {
      const rand = Math.random();
      
      // Apply pitch multiplier to base frequencies
      const f1Base = 400 * pitchMultiplier;
      const f2Base = 500 * pitchMultiplier;

      if (rand < 0.4) {
          // Standard Honk
          playHornTone(ctx, f1Base, f2Base, 0.4);
      } else if (rand < 0.7) {
          // Double Honk
          playHornTone(ctx, f1Base, f2Base + 100, 0.12);
          setTimeout(() => playHornTone(ctx, f1Base, f2Base + 100, 0.12), 180);
      } else if (rand < 0.9) {
          // Long Angry Honk
          playHornTone(ctx, f1Base - 50, f2Base - 50, 0.8);
      } else {
          // High pitched "Meep Meep" or variation
          playHornTone(ctx, f1Base * 1.5, f2Base * 1.5, 0.1);
          setTimeout(() => playHornTone(ctx, f1Base * 1.5, f2Base * 1.5, 0.1), 150);
      }
  };

  const playHornTone = (ctx: AudioContext, f1: number, f2: number, duration: number) => {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.frequency.value = f1;
      osc1.type = 'sawtooth';
      osc2.frequency.value = f2;
      osc2.type = 'sawtooth';

      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start();
      osc2.start();
      osc1.stop(ctx.currentTime + duration + 0.1);
      osc2.stop(ctx.currentTime + duration + 0.1);
  };

  const playSputterSound = (ctx: AudioContext) => {
      const duration = 2.0;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(80, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(10, ctx.currentTime + duration);
      
      // Stutter the gain
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0.3, now);
      for(let i=0; i<10; i++) {
          gain.gain.setValueAtTime(Math.random() * 0.3, now + i * 0.2);
          gain.gain.linearRampToValueAtTime(0, now + i * 0.2 + 0.1);
      }
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(now + duration);
  };

  const playCrashSound = (ctx: AudioContext) => {
      // Create noise buffer
      const bufferSize = ctx.sampleRate * 0.5; // 0.5 seconds
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'lowpass';
      noiseFilter.frequency.value = 1000;

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.5, ctx.currentTime);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);

      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start();
  };

  const playWinSound = (ctx: AudioContext) => {
      // Simple arpeggio
      const notes = [523.25, 659.25, 783.99, 1046.50]; // C E G C
      const now = ctx.currentTime;
      
      notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          
          osc.type = 'sine';
          osc.frequency.value = freq;
          
          gain.gain.setValueAtTime(0, now + i * 0.1);
          gain.gain.linearRampToValueAtTime(0.3, now + i * 0.1 + 0.05);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.8);
          
          osc.connect(gain);
          gain.connect(ctx.destination);
          
          osc.start(now + i * 0.1);
          osc.stop(now + i * 0.1 + 1);
      });
  };

  const startMusic = (ctx: AudioContext) => {
      // Simple procedural "Elevator Bossa" loop
      // Just a simple beat and bass
      let beat = 0;
      
      const playNote = (freq: number, dur: number, time: number, type: 'triangle' | 'sine' = 'sine') => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = type;
          osc.frequency.value = freq;
          gain.gain.setValueAtTime(0.05, time);
          gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(time);
          osc.stop(time + dur + 0.1);
      };

      const schedule = () => {
          const now = ctx.currentTime;
          // 120 BPM = 0.5s per beat
          // Simple Bass line: C - G - D - G
          // High hat tick every beat
          
          // Bass
          if (beat % 4 === 0) playNote(130.81, 0.4, now, 'triangle'); // C3
          if (beat % 4 === 2) playNote(98.00, 0.4, now, 'triangle'); // G2

          // "Hi-hat" (High freq noise burst is hard, let's use high sine blip)
          playNote(4000, 0.05, now, 'sine');

          // Chord stab every 4 beats (Elevator cheese)
          if (beat % 8 === 0) {
              playNote(261.63, 1, now); // C4
              playNote(329.63, 1, now); // E4
              playNote(392.00, 1, now); // G4
          }

          beat++;
      };

      musicIntervalRef.current = window.setInterval(schedule, 500);
  };

  const stopMusic = () => {
      if (musicIntervalRef.current) {
          clearInterval(musicIntervalRef.current);
          musicIntervalRef.current = null;
      }
  };

  return null; // Logic only
};
