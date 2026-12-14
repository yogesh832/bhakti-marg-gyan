const intents = require('../config/conversationIntents');
const vocabulary = require('../config/transcriptVocabulary.json');

const normalize = value => String(value).normalize('NFC').toLowerCase()
  .replace(/\b(?:nhi|nai)\b/g, 'nahi')
  .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
const prepared = intents.map(intent => ({ ...intent,
  patterns: intent.aliases.map(alias => ({ alias, phrase: ` ${normalize(alias)} ` })),
  verifiedTerms: intent.terms.filter(term => (vocabulary.concepts[intent.id] || [])
    .some(t => t.term === term && t.chunks > 0)),
}));

function planConversationSearch(question) {
  const input = normalize(question);
  const padded = ` ${input} `;
  const matches = prepared.map(intent => {
    const aliases = intent.patterns.filter(p => padded.includes(p.phrase)).map(p => p.alias);
    return { ...intent, matchedAliases: aliases, strength: Math.max(0, ...aliases.map(a => a.length)) };
  }).filter(intent => intent.matchedAliases.length && intent.verifiedTerms.length);
  const suppressed = new Set(matches.flatMap(intent => intent.supersedes || []));
  // Phone/porn addiction must not drift into unrelated alcohol teachings.
  if (matches.some(i => ['phone_habit', 'lust'].includes(i.id))) suppressed.add('addiction');
  const selected = matches.filter(i => !suppressed.has(i.id))
    .sort((a, b) => b.strength - a.strength).slice(0, 2);
  return { version: 1, concepts: selected.map(i => i.id),
    groups: selected.map(i => i.verifiedTerms.slice(0, 3)),
    vocabulary: [...new Set(selected.flatMap(i => i.verifiedTerms.slice(0, 3)))],
  };
}

function smallTalkReply(question, language = 'auto') {
  const text = normalize(question);
  let intent;
  if (/^(?:(?:hi+|hey+|hello+|hii+|hlo|hy|hlw|namaste|namaskar|radhe radhe|ram ram|jai shri ram|jai shri krishna|good morning|good evening|हेलो|हाय|नमस्ते|नमस्कार|राधे राधे|राम राम)(?:\s+(?:bro|bhai|yaar|ji|sir))?\s*)+$/u.test(text)) intent = 'greeting';
  else if (/^(?:thanks|thank you|thank u|thankyou|thx|ty|shukriya|dhanyawad|धन्यवाद|शुक्रिया)(?:\s+(?:bro|yaar|ji|so much|a lot))?$/u.test(text)) intent = 'thanks';
  else if (/^(?:who are you|what are you|tum kaun ho|aap kaun ho|aap maharaj ji ho|are you maharaj ji|तुम कौन हो|आप कौन हो|क्या आप महाराज जी हैं)$/u.test(text)) intent = 'identity';
  else if (/^(?:how are you|how r u|kaise ho|aap kaise ho|आप कैसे हैं|कैसे हो)$/u.test(text)) intent = 'wellbeing';
  else if (/^(?:help|help me|can you help me|what can you do|kya puchu|kya puch sakta hu|kuch puchna hai|एक सवाल है|क्या पूछूं|मदद चाहिए)$/u.test(text)) intent = 'help';
  if (!intent) return null;
  const romanHindi = /\b(?:tum|aap|kaun|ho|kaise|kya|puchu|puchna|radhe|namaste|shukriya|dhanyawad|ram)\b/i.test(text);
  const mode = language === 'hinglish' ? 'hinglish' : language === 'english' ? 'english'
    : language === 'hindi' || /[ऀ-ॿ]/u.test(question) ? 'hindi' : romanHindi ? 'hinglish' : 'english';
  const replies = {
    hindi: {
      greeting: 'नमस्ते! आज क्या बात करना चाहेंगे? जैसे—टेंशन हो रही है, गुस्सा आता है, या किसी की याद परेशान करती है। अपने शब्दों में बताइए।',
      thanks: 'खुशी हुई कि मदद मिली। कुछ और पूछना हो तो बताइए।',
      identity: 'मैं Bhakti Marg का AI assistant हूँ। आपकी बात समझकर प्रेमानंद जी महाराज के उपलब्ध प्रवचनों से संबंधित सीख खोजता और सरल भाषा में समझाता हूँ।',
      wellbeing: 'मैं मदद के लिए तैयार हूँ! आपका दिन कैसा जा रहा है—कुछ बात करना चाहेंगे?',
      help: 'बिल्कुल। जो बात परेशान कर रही है, अपने शब्दों में बताइए। आप Hindi, English या दोनों मिलाकर लिख सकते हैं।',
    },
    hinglish: {
      greeting: 'Hi! Aaj kya chal raha hai? Tension, gussa, relationships ya koi aur baat—apne words mein batao.',
      thanks: 'Glad it helped! Kuch aur poochna ho toh batao.',
      identity: "Main Bhakti Marg ka AI assistant hoon. Aapki baat samajhkar Premanand Ji Maharaj ke available pravachanon se relevant teachings dhoondhta aur simple words mein samjhata hoon.",
      wellbeing: 'Main help karne ke liye ready hoon! Aapka din kaisa ja raha hai?',
      help: 'Bilkul! Jo bhi baat hai, apne words mein batao. Hindi, English ya Hinglish—sab chalega.',
    },
    english: {
      greeting: "Hi! What's on your mind? You can talk about stress, anger, relationships, or another concern in your own words.",
      thanks: "Glad it helped! You're welcome to ask anything else.",
      identity: "I'm Bhakti Marg's AI assistant. I help find relevant passages from Premanand Ji Maharaj's available teachings and explain them in everyday language.",
      wellbeing: "I'm ready to help! How's your day going?",
      help: "Of course. Tell me what's on your mind in your own words—Hindi, English, or a mix of both is fine.",
    },
  };
  return { intent, answer: replies[mode][intent] };
}

module.exports = { planConversationSearch, smallTalkReply, corpusStats: vocabulary.corpus };
