
import { EN_PACK } from './locales/en';
import { GR_PACK } from './locales/gr';
import { HI_PACK } from './locales/hi';
import { Language, TranslationPack, VoiceLineData } from './types';

export const TRANSLATION_PACKS: Record<Language, TranslationPack> = {
  'EN': EN_PACK,
  'GR': GR_PACK,
  'HI': HI_PACK
};

// Helper to get just the voice data, preserving the structure used by the App
export const VOICE_PACKAGES: Record<Language, VoiceLineData> = {
  'EN': EN_PACK.voice,
  'GR': GR_PACK.voice,
  'HI': HI_PACK.voice
};
