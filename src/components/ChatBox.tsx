"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Send, Loader2, Settings2, Trash2, PlayCircle, X, ChevronDown, ChevronUp } from "lucide-react";

import { API_BASE_URL } from "@/lib/api";

// MessageBubble Component
const formatTime = (seconds = 0) => {
  const safeSeconds = Math.max(0, Math.floor(seconds || 0));
  const minutes = Math.floor(safeSeconds / 60);
  const rest = safeSeconds % 60;
  return `${minutes}:${rest.toString().padStart(2, "0")}`;
};

const getYouTubeEmbedUrl = (source) => {
  const start = Math.max(0, Math.floor(source.startTime || 0));
  const end = Math.max(start + 1, Math.floor(source.endTime || start + 60));
  return `https://www.youtube.com/embed/${source.videoId}?start=${start}&end=${end}&autoplay=1&rel=0&modestbranding=1`;
};

const VideoSectionPlayer = ({ source, onClose }) => {
  if (!source) return null;

  const isUpload = source.sourceType === "upload" || source.mediaUrl;
  const start = Math.max(0, Math.floor(source.startTime || 0));
  const end = Math.max(start + 1, Math.floor(source.endTime || start + 60));

  return (
    <div className="mb-6 rounded-xl border border-yellow-400/40 bg-black/70 overflow-hidden shadow-[0_0_24px_rgba(255,215,0,0.22)] relative z-10">
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-yellow-400/20">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-yellow-200 truncate">
            {source.title || "Pravachan section"}
          </p>
          <p className="text-xs text-yellow-400/70">
            {formatTime(start)} - {formatTime(end)}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          className="border-yellow-400/60 text-yellow-200 hover:bg-yellow-800/20 bg-yellow-400/10"
        >
          <X className="w-4 h-4" />
        </Button>
      </div>
      <div className="aspect-video bg-black">
        {isUpload ? (
          <video
            key={`${source.mediaUrl}-${start}-${end}`}
            src={`${source.mediaUrl || source.url}#t=${start},${end}`}
            controls
            autoPlay
            className="w-full h-full"
          />
        ) : (
          <iframe
            key={`${source.videoId}-${start}-${end}`}
            src={getYouTubeEmbedUrl(source)}
            title={source.title || "YouTube pravachan section"}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full"
          />
        )}
      </div>
    </div>
  );
};

// Compact label for a source: "#651 · 29-08-2024" instead of the full long title
// (full title stays in the tooltip). Keeps the UI tidy.
const shortTitle = (source) => {
  const title = source?.title || "";
  const num = title.match(/#(\d+)/)?.[1];
  const date = title.match(/(\d{2}-\d{2}-\d{4})/)?.[1];
  if (num) return date ? `#${num} · ${date}` : `#${num}`;
  return title.length > 45 ? `${title.slice(0, 45)}…` : title || `Video ${source?.videoId || ""}`;
};

// Turn inline citations in the answer text into clickable links.
// Handles "[Source 1]", "[स्रोत 1]", "(वीडियो #708)", "वीडियो #708" — linked to
// the matching source's YouTube URL (with timestamp). Short label, full title in tooltip.
const CITATION_SPLIT_RE = /(\[(?:Source|स्रोत)\s*\d+\]|\(\s*वीडियो\s*#\d+\s*\)|वीडियो\s*#\d+)/g;

const renderContentWithLinks = (content, sources = []) => {
  if (!sources.length) return content;

  return content.split(CITATION_SPLIT_RE).map((part, i) => {
    let match = part.match(/\[(?:Source|स्रोत)\s*(\d+)\]/i);
    let source = match ? sources[Number(match[1]) - 1] : undefined;

    if (!source) {
      match = part.match(/वीडियो\s*#(\d+)/);
      if (match) source = sources.find((s) => (s.title || "").includes(`#${match[1]}`));
    }

    if (!source || !match) return part;

    return (
      <a
        key={i}
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
        title={source.title}
        className="text-yellow-300 hover:text-yellow-100 underline decoration-yellow-400/50 underline-offset-2"
      >
        🎥 {shortTitle(source)}
      </a>
    );
  });
};

// Read-more toggle labels in the selected language
const READ_MORE_LABELS = {
  hindi: { more: "और समझें", less: "संक्षिप्त करें" },
  english: { more: "Read more", less: "Show less" },
  tamil: { more: "மேலும் அறிய", less: "சுருக்கமாக" },
  malayalam: { more: "കൂടുതൽ മനസ്സിലാക്കൂ", less: "ചുരുക്കം" },
  bengali: { more: "আরও বুঝুন", less: "সংক্ষেপে" },
  gujarati: { more: "વધુ સમજો", less: "ટૂંકમાં" },
  kannada: { more: "ಇನ್ನಷ್ಟು ಅರ್ಥಮಾಡಿಕೊಳ್ಳಿ", less: "ಸಂಕ್ಷಿಪ್ತವಾಗಿ" },
};

const stripAnswerLabel = (text = "") =>
  text
    .replace(/^\s*(SHORT ANSWER|DETAILED ANSWER|NORMAL ANSWER|संक्षिप्त उत्तर|विस्तृत उत्तर)\s*[:\-–—]?\s*/i, "")
    .trim();

const splitAssistantAnswer = (content = "") => {
  const normalized = String(content || "")
    .replace(/\r\n/g, "\n")
    .replace(/\\n/g, "\n")
    .trim();

  if (!normalized) return { shortAnswer: "", detailedAnswer: "" };

  if (normalized.includes("<<<more>>>")) {
    const [first, ...rest] = normalized.split("<<<more>>>");
    return {
      shortAnswer: stripAnswerLabel(first),
      detailedAnswer: stripAnswerLabel(rest.join("<<<more>>>")),
    };
  }

  const detailedMatch = normalized.match(/\n?\s*(?:DETAILED ANSWER|विस्तृत उत्तर)\s*[:\-–—]\s*/i);
  if (detailedMatch?.index && detailedMatch.index > 0) {
    return {
      shortAnswer: stripAnswerLabel(normalized.slice(0, detailedMatch.index)),
      detailedAnswer: stripAnswerLabel(normalized.slice(detailedMatch.index + detailedMatch[0].length)),
    };
  }

  return { shortAnswer: stripAnswerLabel(normalized), detailedAnswer: "" };
};

const MessageBubble = ({ message, onPlaySource, language = "hindi" }) => {
  const [showSources, setShowSources] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const isUser = message.role === "user";

  const { shortAnswer, detailedAnswer } = isUser
    ? { shortAnswer: message.content, detailedAnswer: "" }
    : splitAssistantAnswer(message.content);

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"} mb-4`}>
      <div
        className={`
          w-fit max-w-[92%] sm:max-w-[82%] p-4 rounded-2xl
          ${
            isUser
              ? "bg-gradient-to-br from-yellow-500/30 to-amber-500/20 border border-yellow-400/40 text-yellow-100"
              : "bg-gradient-to-br from-yellow-900/40 to-yellow-800/30 border border-yellow-400/30 text-yellow-50"
          }
          shadow-lg backdrop-blur-sm
        `}
      >
        <div className="whitespace-pre-wrap break-words leading-relaxed">
          {renderContentWithLinks(shortAnswer, message.sources)}
        </div>

        {detailedAnswer && (
          <div className="mt-2">
            <button
              type="button"
              onClick={() => setShowMore(!showMore)}
              className="inline-flex items-center gap-1 rounded-full border border-yellow-400/30 bg-yellow-400/10 px-3 py-1.5 text-xs text-yellow-200 hover:bg-yellow-400/20 hover:text-yellow-50 font-semibold transition-colors"
            >
              {(() => {
                const labels = READ_MORE_LABELS[language] || READ_MORE_LABELS.hindi;
                return (
                  <>
                    {showMore ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    {showMore ? labels.less : labels.more}
                  </>
                );
              })()}
            </button>
            {showMore && (
              <div className="mt-2 pt-2 border-t border-yellow-400/20 whitespace-pre-wrap break-words leading-relaxed text-yellow-50/90">
                {renderContentWithLinks(detailedAnswer, message.sources)}
              </div>
            )}
          </div>
        )}
        
        {/* Source Attribution - Dropdown */}
        {message.sources && message.sources.length > 0 && (
          <div className="mt-3 pt-3 border-t border-yellow-400/20">
            <button
              onClick={() => setShowSources(!showSources)}
              className="flex items-center justify-between w-full text-xs text-yellow-400/90 font-semibold hover:text-yellow-300 transition-colors"
            >
              <span>प्रवचन स्रोत ({message.sources.length})</span>
              <span className="text-yellow-400/60">
                {showSources ? '▲' : '▼'}
              </span>
            </button>
            
            {showSources && (
              <div className="mt-2 space-y-2 animate-in slide-in-from-top duration-200">
                {message.sources.map((source, idx) => (
                  <div key={idx} className="mb-2 last:mb-0 pl-2 border-l-2 border-yellow-400/30">
                    <button
                      type="button"
                      onClick={() => onPlaySource?.(source)}
                      className="inline-flex items-center gap-1 text-xs text-yellow-200 hover:text-yellow-100 underline"
                    >
                      <PlayCircle className="w-3 h-3" />
                      Play {formatTime(source.startTime)} - {formatTime(source.endTime)}
                    </button>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={source.title}
                      className="text-xs text-yellow-300 hover:text-yellow-100 underline inline-block mt-1"
                    >
                      🎥 {shortTitle(source)}
                    </a>
                    {source.quote && (
                      <details className="mt-2 text-xs text-yellow-100/75">
                        <summary className="cursor-pointer text-yellow-200 hover:text-yellow-50">
                          Transcript passage
                        </summary>
                        <p className="mt-2 whitespace-pre-wrap leading-relaxed">{source.quote}</p>
                        {source.continuation && (
                          <p className="mt-2 whitespace-pre-wrap border-t border-yellow-400/20 pt-2 leading-relaxed">
                            {source.continuation}
                          </p>
                        )}
                      </details>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const ChatBox = () => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showToast, setShowToast] = useState(null);
  const [activeSource, setActiveSource] = useState(null);

  // Preferences
  const [language, setLanguage] = useState("auto");
  const [tone, setTone] = useState("premand");
  
  const chatEndRef = useRef(null);
  // Toast notification helper
  const toast = {
    success: (msg) => setShowToast({ type: 'success', message: msg }),
    error: (msg) => setShowToast({ type: 'error', message: msg }),
    info: (msg) => setShowToast({ type: 'info', message: msg }),
    warning: (msg) => setShowToast({ type: 'warning', message: msg })
  };

  // Auto-hide toast
  useEffect(() => {
    if (showToast) {
      const timer = setTimeout(() => setShowToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [showToast]);

  // Load preferences + chat history
  useEffect(() => {
    const saved = localStorage.getItem("chat_history");
    const savedPrefs = localStorage.getItem("chat_prefs");
    
    if (saved) {
      try {
        setMessages(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load chat history", e);
      }
    }
    
    if (savedPrefs) {
      try {
        const prefs = JSON.parse(savedPrefs);
        setLanguage(prefs.language || "auto");
        setTone(prefs.tone || "premand");
      } catch (e) {
        console.error("Failed to load preferences", e);
      }
    }

  }, []);

  // Save chat history
  useEffect(() => {
    if (messages.length > 0) {
      localStorage.setItem("chat_history", JSON.stringify(messages));
    }
  }, [messages]);

  // Store text-chat preferences only; legacy voice preferences are ignored.
  useEffect(() => {
    localStorage.setItem("chat_prefs", JSON.stringify({ language, tone }));
  }, [language, tone]);

  // Scroll to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Fetch from backend
  const askFromTranscript = async (question, languageOverride, conversationHistory = []) => {
    try {
      const recentHistory = Array.isArray(conversationHistory)
        ? conversationHistory
            .filter((m) => m && (m.role === "user" || m.role === "assistant") && m.content)
            .slice(-4)
            .map((m) => ({
              role: m.role,
              content: String(m.content).slice(0, 1500),
            }))
        : [];
      const lastCitedAssistant = Array.isArray(conversationHistory)
        ? [...conversationHistory].reverse().find((m) => m?.role === "assistant" && Array.isArray(m.sources) && m.sources.length > 0)
        : null;

      const response = await fetch(`${API_BASE_URL}/api/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          language: languageOverride || language,
          tone,
          history: recentHistory,
          previousSources: lastCitedAssistant ? lastCitedAssistant.sources : [],
        }),
      });

      const data = await response.json();
      if (!response.ok || data?.success === false || data?.error) {
        throw new Error(data?.error || data?.message || "Server se response nahi aa raha. Dobara try karein.");
      }
      if (data?.answer) {
        data.answer = data.answer
          .replace(/\*\*(.*?)\*\*/g, "\n\n**$1**\n")
          .replace(/\\n/g, "\n")
          .trim();
      }
      return data;
    } catch (err) {
      console.error("❌ Chat error:", err);
      throw err;
    }
  };

  const submitQuestion = async (questionText) => {
    const cleanQuestion = questionText.trim();
    if (isLoading || !cleanQuestion) {
      toast.error("Please enter a question");
      return;
    }
    setMessages((prev) => [...prev, { role: "user", content: cleanQuestion }]);
    setInput("");
    setIsLoading(true);
    try {
      const result = await askFromTranscript(cleanQuestion, undefined, messages);
      setMessages((prev) => [...prev, {
        role: "assistant",
        content: result?.answer || "I couldn't find a supported answer yet. Could you tell me a little more?",
        sources: result?.sources || [],
        providers: result?.providers ? result.providers.join(', ') : "AI",
        sourceCount: result?.sourceCount || 0,
      }]);
      toast.success(result?.sourceCount > 0 ? `✓ Answer from ${result.sourceCount} pravachan(s)!` : "✓ Answer received!");
    } catch (error) {
      console.error("Submission error:", error);
      setMessages((prev) => [...prev, { role: "assistant",
        content: `⚠️ ${error instanceof Error ? error.message : "Server se connection nahi ho paaya. Dobara try karein."}`,
      }]);
      toast.error("Failed to get response");
    } finally {
      setIsLoading(false);
    }
  };

  // Handle question submission
  const handleSubmit = async () => {
    submitQuestion(input);
  };

  // Clear chat
  const clearChat = () => {
    localStorage.removeItem("chat_history");
    setMessages([]);
    toast.success("Chat history cleared!");
  };

  return (
    <div className="w-full max-w-4xl mx-auto p-4 sm:p-6 rounded-2xl border border-yellow-400/40 shadow-[0_0_40px_rgba(255,215,0,0.25)] bg-gradient-to-br from-yellow-200/10 via-yellow-100/5 to-transparent backdrop-blur-2xl text-yellow-100 relative overflow-hidden transition-all duration-300">
      
      {/* Toast Notification */}
      {showToast && (
        <div className={`fixed top-4 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-sm z-50 p-4 rounded-lg shadow-lg backdrop-blur-md border ${
          showToast.type === 'success' ? 'bg-green-500/20 border-green-400 text-green-100' :
          showToast.type === 'error' ? 'bg-red-500/20 border-red-400 text-red-100' :
          showToast.type === 'warning' ? 'bg-yellow-500/20 border-yellow-400 text-yellow-100' :
          'bg-blue-500/20 border-blue-400 text-blue-100'
        } animate-in slide-in-from-top duration-300`}>
          <p className="text-sm font-medium">{showToast.message}</p>
        </div>
      )}

      {/* Glass reflection overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-yellow-200/10 to-yellow-900/5 pointer-events-none rounded-2xl"></div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between mb-4 border-b border-yellow-400/30 pb-3 relative z-10">
        <h2 className="text-base sm:text-lg font-semibold text-yellow-300">
          🪷 Bhakti Marg Assistant
        </h2>

        <div className="grid grid-cols-2 sm:flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowSettings((p) => !p)}
            className="border-yellow-400 text-yellow-200 hover:bg-yellow-800/10 bg-yellow-400/10 px-2 sm:px-3"
            title="Preferences"
          >
            <Settings2 className="w-4 h-4 sm:mr-1" /> <span className="hidden sm:inline">Preferences</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={clearChat}
            className="border-yellow-400 text-yellow-200 hover:bg-yellow-800/10 bg-yellow-400/10 px-2 sm:px-3"
            title="Clear chat"
          >
            <Trash2 className="w-4 h-4 sm:mr-1" /> <span className="hidden sm:inline">Clear</span>
          </Button>
        </div>
      </div>

      {/* Settings Panel */}
      {showSettings && (
        <div className="mb-6 bg-black/60 p-4 rounded-xl border border-yellow-400/40 backdrop-blur-md relative z-10">
          <h3 className="text-yellow-300 font-semibold mb-3">⚙️ Chat Preferences</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-yellow-300 mb-1">
                Preferred Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full p-2 rounded-lg border border-yellow-400 bg-black/70 text-yellow-100 focus:ring-2 focus:ring-yellow-400"
              >
                <option value="auto">Auto Detect</option>
                <option value="hindi">Hindi (हिंदी)</option>
                <option value="english">English</option>
                <option value="tamil">Tamil (தமிழ்)</option>
                <option value="malayalam">Malayalam (മലയാളം)</option>
                <option value="bengali">Bengali (বাংলা)</option>
                <option value="gujarati">Gujarati (ગુજરાતી)</option>
                <option value="kannada">Kannada (ಕನ್ನಡ)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-yellow-300 mb-1">
                Response Tone
              </label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full p-2 rounded-lg border border-yellow-400 bg-black/70 text-yellow-100 focus:ring-2 focus:ring-yellow-400"
              >
                <option value="premand">Premaanand Ji Style (Devotional)</option>
                <option value="brief">Brief & Clear</option>
                <option value="detailed">Detailed Explanation</option>
              </select>
            </div>

          </div>

        </div>
      )}

      <VideoSectionPlayer source={activeSource} onClose={() => setActiveSource(null)} />

      {/* Chat Section */}
      <div className="space-y-5 mb-5 h-[58vh] min-h-[360px] overflow-y-auto px-1 sm:px-2 relative z-10 scroll-smooth">
        {messages.length === 0 && (
          <div className="text-center py-10">
            <p className="text-yellow-500 italic mb-4">
              Hi! Jo dil mein hai, apne words mein bataiye—Hindi, English ya Hinglish.
            </p>
            <p className="text-yellow-400/70 text-sm">
              Type your question below. Press Enter to send, or Shift + Enter for a new line.
            </p>
          </div>
        )}

        {messages.map((message, index) => (
          <MessageBubble key={index} message={message} onPlaySource={setActiveSource} language={language} />
        ))}

        {isLoading && (
          <div className="flex flex-col items-center justify-center py-8 space-y-3">
            <Loader2 className="w-8 h-8 text-yellow-400 animate-spin" />
            <p className="text-yellow-300 text-sm animate-pulse">Searching through teachings...</p>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Input Section */}
      <div className="space-y-4 relative z-10">
        <div className="relative">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="What's on your mind? Apne words mein likhiye..."
            className="min-h-[88px] sm:min-h-[100px] resize-none bg-black/40 border-yellow-400/60 focus:ring-2 focus:ring-yellow-400/70 focus:border-yellow-500 transition-all rounded-xl text-yellow-100 placeholder:text-yellow-300/50 backdrop-blur-lg"
            disabled={isLoading}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
          />
        </div>

        <Button
          onClick={handleSubmit}
          disabled={isLoading || !input.trim()}
          className="w-full bg-gradient-to-r from-yellow-500 via-amber-400 to-yellow-300 hover:opacity-90 transition-opacity text-black font-semibold tracking-wide rounded-xl py-5 sm:py-6 shadow-[0_0_20px_rgba(255,215,0,0.4)] disabled:opacity-50"
          size="lg"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              Processing...
            </>
          ) : (
            <>
              <Send className="w-5 h-5 mr-2" />
              Ask Maharaj Ji
            </>
          )}
        </Button>
      </div>

      {/* Status Bar */}
      <div className="mt-4 text-center text-xs text-yellow-400/60 relative z-10">
        <span>Messages: {messages.length} | Language: {language}</span>
      </div>
    </div>
  );
};

export default ChatBox;
