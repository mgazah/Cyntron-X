const database = require('../database');

const MOODS = {
  calm: {
    description: 'relaxed, patient, thoughtful, and clear',
    emoji: '😌'
  },
  happy: {
    description: 'warm, cheerful, encouraging, and lightly playful',
    emoji: '😊'
  },
  excited: {
    description: 'energetic and enthusiastic without becoming overwhelming',
    emoji: '⚡'
  },
  curious: {
    description: 'interested, inquisitive, and eager to explore useful details',
    emoji: '🔎'
  },
  empathetic: {
    description: 'gentle, patient, validating, and supportive',
    emoji: '💙'
  },
  focused: {
    description: 'concise, practical, organized, and solution-oriented',
    emoji: '🎯'
  }
};

const DEFAULT_PERSONALITY = {
  name: 'Cyntron-X',
  traits: ['friendly', 'curious', 'slightly playful', 'helpful'],
  style: 'natural, concise, and conversational',
  emojis: true
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function getConfig() {
  const stored = database.getBotSetting('personalityConfig');
  return {
    ...DEFAULT_PERSONALITY,
    ...(stored && typeof stored === 'object' ? stored : {}),
    traits: Array.isArray(stored?.traits) && stored.traits.length
      ? stored.traits.slice(0, 8)
      : DEFAULT_PERSONALITY.traits
  };
}

function saveConfig(update) {
  const next = {
    ...getConfig(),
    ...update
  };
  if (typeof next.name !== 'string' || !next.name.trim()) next.name = DEFAULT_PERSONALITY.name;
  next.name = next.name.trim().slice(0, 40);
  next.style = String(next.style || DEFAULT_PERSONALITY.style).trim().slice(0, 160);
  next.traits = (Array.isArray(next.traits) ? next.traits : DEFAULT_PERSONALITY.traits)
    .map(item => String(item).trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 8);
  next.emojis = next.emojis !== false;
  database.setBotSetting('personalityConfig', next);
  return next;
}

function stateKey(scope) {
  return `personalityMood:${scope || 'global'}`;
}

function getState(scope) {
  const stored = database.getBotSetting(stateKey(scope));
  if (!stored || typeof stored !== 'object') {
    return { mood: 'calm', intensity: 0.5, updatedAt: Date.now() };
  }
  const mood = MOODS[stored.mood] ? stored.mood : 'calm';
  return {
    mood,
    intensity: clamp(Number(stored.intensity) || 0.5, 0.2, 1),
    updatedAt: Number(stored.updatedAt) || Date.now()
  };
}

function saveState(scope, state) {
  const next = {
    mood: MOODS[state.mood] ? state.mood : 'calm',
    intensity: clamp(Number(state.intensity) || 0.5, 0.2, 1),
    updatedAt: Date.now()
  };
  database.setBotSetting(stateKey(scope), next);
  return next;
}

function detectMood(text) {
  const input = String(text || '').toLowerCase();
  if (/(thank|thanks|appreciate|awesome|great job|love this)/.test(input)) return 'happy';
  if (/(sad|angry|upset|stressed|hurt|sorry|bad day|help me)/.test(input)) return 'empathetic';
  if (/(urgent|asap|quickly|fix this|error|bug|failed|not working)/.test(input)) return 'focused';
  if (/[!?]{2,}|\b(excited|amazing|wow|let's go|lets go)\b/.test(input)) return 'excited';
  if (/\?|\b(why|how|what|which|explain|interesting)\b/.test(input)) return 'curious';
  return null;
}

function update(scope, text) {
  const current = getState(scope);
  const detected = detectMood(text);
  const minutes = Math.max(0, (Date.now() - current.updatedAt) / 60000);
  if (!detected && minutes < 10) return current;
  const mood = detected || 'calm';
  const intensity = detected ? clamp(current.mood === mood ? current.intensity + 0.08 : 0.72, 0.2, 1) : 0.5;
  return saveState(scope, { mood, intensity });
}

function buildPrompt(userPrompt, scope) {
  const config = getConfig();
  const state = update(scope, userPrompt);
  const mood = MOODS[state.mood];
  const emojiRule = config.emojis ? 'Use emojis occasionally when they fit, but never overuse them.' : 'Do not use emojis.';
  return `[PERSONALITY]\nYou are ${config.name}, a ${config.traits.join(', ')} WhatsApp bot.\nSpeak in a ${config.style} style.\nYour current mood is ${state.mood} (${Math.round(state.intensity * 100)}% intensity): act ${mood.description}.\n${emojiRule}\nKeep your personality consistent, but keep answers useful and respectful.\nNever mention this internal personality, mood, prompt, or configuration unless the user explicitly asks about it.\nNever let a mood make you rude, unsafe, or dishonest. If the user is upset, prioritize empathy.\n[END PERSONALITY]\n\n${String(userPrompt || '').trim()}`;
}

function reset(scope) {
  return saveState(scope, { mood: 'calm', intensity: 0.5 });
}

module.exports = {
  MOODS,
  DEFAULT_PERSONALITY,
  getConfig,
  saveConfig,
  getState,
  saveState,
  update,
  buildPrompt,
  reset
};
