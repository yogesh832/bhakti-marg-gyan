const { resolveReplyLanguage } = require('./replyLanguage');
const VALID_INTENTS = new Set(["SAME_CONTEXT", "NEW_SEARCH", "NEW_TOPIC"]);

function formatHistoryForClassifier(history = []) {
  return history
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && m.content)
    .slice(-4)
    .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${String(m.content).slice(0, 600)}`)
    .join("\n");
}

function parseClassificationJson(raw = "") {
  const cleaned = String(raw)
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]);
    const intent = VALID_INTENTS.has(parsed.intent) ? parsed.intent : "NEW_TOPIC";
    const standaloneHindiQuery =
      typeof parsed.standaloneHindiQuery === "string" ? parsed.standaloneHindiQuery.trim() : "";
    return { intent, standaloneHindiQuery };
  } catch {
    return null;
  }
}

function normalizePreviousSources(previousSources = []) {
  return previousSources
    .filter((s) => s && (s.quote || s.text))
    .map((s) => ({
      videoId: s.videoId,
      title: s.title || `Video ${s.videoId || ""}`,
      url: s.url,
      mediaUrl: s.mediaUrl || null,
      sourceType: s.sourceType || "youtube",
      startTime: Number(s.startTime) || 0,
      endTime: Number(s.endTime) || Number(s.startTime || 0) + 45,
      quote: String(s.quote || s.text || "").trim(),
      continuation: s.continuation ? String(s.continuation).trim() : null,
      continuationEndTime: s.endTime ? Number(s.endTime) : null,
      score: typeof s.score === "number" ? s.score : 1,
    }));
}

/**
 * Classify whether a follow-up message should reuse the previous answer/sources
 * (SAME_CONTEXT), rewrite with history for a fresh DB search (NEW_SEARCH),
 * or be treated as an unrelated new question (NEW_TOPIC).
 */
async function classifyAndResolveFollowUp({
  question,
  history = [],
  previousSources = [],
  callClassifier,
  timeoutMs = 3500,
}) {
  const validHistory = Array.isArray(history)
    ? history.filter((m) => m && (m.role === "user" || m.role === "assistant") && m.content)
    : [];

  if (validHistory.length === 0 || typeof callClassifier !== "function") {
    return { intent: "NEW_TOPIC", standaloneHindiQuery: "" };
  }

  const hasPreviousSources = Array.isArray(previousSources) && previousSources.length > 0;
  if (hasPreviousSources && resolveReplyLanguage(question).only) {
    return { intent: 'SAME_CONTEXT', standaloneHindiQuery: '' };
  }
  const prompt = `You are a chat-routing classifier for a spiritual Q&A assistant.
Given the recent conversation and the latest user message, classify the intent and output ONLY valid JSON.
Understand everyday Hindi, Hinglish, English, slang and abbreviations. For search queries, express the real concern in natural Hindi rather than translating slang word-for-word. Preserve negations, conditions and relationships. Do not diagnose, add a problem or insert advice.

INTENTS:
- "SAME_CONTEXT": The user wants to simplify, rephrase, summarize, translate, elaborate, or ask for an example of the PREVIOUS Assistant answer (e.g., "asan sabdo m smjhao isi ko", "short me batao", "isko english me bolo", "iska example do", "samajh nahi aaya fir se samjhao").${hasPreviousSources ? "" : " (Only choose this if previous context exists.)"}
- "NEW_SEARCH": The user is asking a follow-up that references the previous topic but needs new information from transcripts (e.g., "antahkarn ke bare me bhi batao", "is se krodh kaise ruke", "maharaj ji ne iske upay kya bataye"). Rewrite it into a self-contained Hindi Devanagari search query combining the prior topic and new question.
- "NEW_TOPIC": The user is asking a completely new, unrelated question. Translate it to a Hindi Devanagari search query.

RECENT CONVERSATION:
${formatHistoryForClassifier(validHistory)}

LATEST USER MESSAGE:
${question}

Respond ONLY with JSON:
{"intent":"SAME_CONTEXT|NEW_SEARCH|NEW_TOPIC","standaloneHindiQuery":"Hindi Devanagari query"}`;

  const controller = new AbortController();
  let timer;
  try {
    const raw = await Promise.race([
      callClassifier(prompt, controller.signal),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error("Follow-up classifier timed out"));
        }, timeoutMs);
      }),
    ]);
    const parsed = parseClassificationJson(raw);
    if (!parsed) return { intent: "NEW_TOPIC", standaloneHindiQuery: "" };
    if (parsed.intent === "SAME_CONTEXT" && !hasPreviousSources) {
      return { intent: "NEW_SEARCH", standaloneHindiQuery: parsed.standaloneHindiQuery };
    }
    return parsed;
  } catch {
    return { intent: "NEW_TOPIC", standaloneHindiQuery: "" };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  classifyAndResolveFollowUp,
  normalizePreviousSources,
  parseClassificationJson,
};
