import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bookmark,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Circle,
  ExternalLink,
  Landmark,
  Leaf,
  Loader2,
  MessageSquare,
  Play,
  Plus,
  Scale,
  Send,
  Settings2,
  Trash2,
  User,
} from "lucide-react";
import { Brand, Header, Lotus, Modal, PageLinks, useNight } from "./Navbar";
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

const VideoSectionPlayer = ({ source }) => {
  if (!source) return null;

  const isUpload = source.sourceType === "upload" || source.mediaUrl;
  const start = Math.max(0, Math.floor(source.startTime || 0));
  const end = Math.max(start + 1, Math.floor(source.endTime || start + 60));

  return (
    <div>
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
        className="read"
      >
        {shortTitle(source)}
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
    .replace(
      /^\s*(SHORT ANSWER|DETAILED ANSWER|NORMAL ANSWER|संक्षिप्त उत्तर|विस्तृत उत्तर)\s*[:\-–—]?\s*/i,
      "",
    )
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

const example = {
  question: "Man ko shant kaise karein?",
  source: {
    videoId: "aOQlZq1KiRg",
    title: "#1450 Ekantik Vartalaap",
    startTime: 12.24,
    endTime: 203.76,
    url: "https://www.youtube.com/watch?v=aOQlZq1KiRg&t=12s",
  },
};

const topics = [
  {
    name: "Calm the mind",
    group: "Mind & emotions",
    icon: Lotus,
    groupIcon: Leaf,
    question: example.question,
  },
  {
    name: "Naam jap",
    group: "Naam jap & bhakti",
    icon: Circle,
    groupIcon: Circle,
    question: "Naam jap kaise shuru karein?",
  },
  {
    name: "Anger & patience",
    group: "Satsang & vachans",
    icon: Scale,
    groupIcon: BookOpen,
    question: "Bahut krodh aata hai, kya karun?",
    groupQuestion: "Satsang ka kya mahatva hai?",
  },
  {
    name: "Daily practice",
    group: "Daily spiritual practice",
    icon: CalendarDays,
    groupIcon: Landmark,
    question: "Roz bhajan kaise karein?",
  },
];

function SourceCard({ source, play }) {
  const youtubeVideoId =
    source.sourceType === "upload" || source.mediaUrl ? null : source.videoId;

  return (
    <section className="source">
      <div className="clip">
        <button className="cover" aria-label={"Play " + shortTitle(source)} onClick={() => play(source)}>
          {youtubeVideoId && (
            <img
              className="cover-thumbnail"
              src={`https://img.youtube.com/vi/${youtubeVideoId}/maxresdefault.jpg`}
              alt=""
              onError={(event) => {
                const image = event.currentTarget;
                if (!image.dataset.fallback) {
                  image.dataset.fallback = "true";
                  image.src = `https://img.youtube.com/vi/${youtubeVideoId}/hqdefault.jpg`;
                } else {
                  image.style.display = "none";
                }
              }}
            />
          )}
          <Play fill="currentColor" />
        </button>
        <div>
          <h3 title={source.title}>
            {/^#/.test(shortTitle(source)) ? "Ekantik Vartalaap" : shortTitle(source)}
          </h3>
          <small>
            {shortTitle(source).startsWith("#") && shortTitle(source) + " · "}
            {formatTime(source.startTime)} – {formatTime(source.endTime)}
          </small>
          <div className="clip-actions">
            <button className="solid" onClick={() => play(source)}>
              <Play size={15} fill="currentColor" />
              Play
            </button>
            {source.url && (
              <a href={source.url} target="_blank" rel="noopener noreferrer">
                View source <ExternalLink size={15} />
              </a>
            )}
          </div>
        </div>
      </div>
      {source.quote && (
        <details>
          <summary>Transcript passage</summary>
          <p>{source.quote}</p>
          <p>{source.continuation}</p>
        </details>
      )}
    </section>
  );
}

function Answer({ message, language, play, askExample }) {
  const [more, setMore] = useState(false);
  const { shortAnswer, detailedAnswer } = splitAssistantAnswer(message.content);
  const labels = READ_MORE_LABELS[language] || READ_MORE_LABELS.english;
  const sources = message.sources || [];
  return (
    <div className="answer">
      <Lotus />
      <div className="answer-copy">
        <strong>
          {message.preview ? "Preview answer" : sources.length ? "From the teachings" : "Bhakti Marg AI"}
        </strong>
        <p>{renderContentWithLinks(shortAnswer, sources)}</p>
        {message.preview && (
          <button className="read" onClick={askExample}>
            Ask this question
          </button>
        )}
        {detailedAnswer && (
          <>
            {more && <p>{renderContentWithLinks(detailedAnswer, sources)}</p>}
            <button className="read" aria-expanded={more} onClick={() => setMore(!more)}>
              {more ? labels.less : labels.more}
            </button>
          </>
        )}
      </div>
      {sources.length > 0 && (
        <div className="sources">
          <SourceCard source={sources[0]} play={play} />
          {sources.length > 1 && (
            <details>
              <summary>More sources ({sources.length - 1})</summary>
              {sources.slice(1).map((s, i) => (
                <SourceCard key={i} source={s} play={play} />
              ))}
            </details>
          )}
        </div>
      )}
    </div>
  );
}

function readLocal(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

const ChatBox = () => {
  const theme = useNight();
  const { night } = theme;
  const [messages, setMessages] = useState(() => readLocal("chat_history", []));
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [panel, setPanel] = useState("");
  const [activeSource, setActiveSource] = useState(null);
  const [language, setLanguage] = useState(() => {
    const saved = readLocal("chat_prefs", {}).language;
    return ["hindi", "hinglish", "english"].includes(saved) ? saved : "hindi";
  });
  const [tone, setTone] = useState(() => readLocal("chat_prefs", {}).tone || "premand");
  const [saved, setSaved] = useState<string[]>(() => readLocal("bhakti-saved", []));
  const [first, setFirst] = useState(() => {
    const start = readLocal("bhakti-chat-start", 0);
    return Number.isInteger(start) && start >= 0 && start <= messages.length ? start : 0;
  });
  useEffect(() => {
    localStorage.setItem("bhakti-chat-start", JSON.stringify(first));
  }, [first]);
  const editor = useRef<HTMLTextAreaElement>(null);
  const close = () => setPanel("");
  useEffect(() => {
    localStorage.setItem("chat_prefs", JSON.stringify({ language, tone }));
  }, [language, tone]);
  useEffect(() => {
    localStorage.setItem("bhakti-saved", JSON.stringify(saved));
  }, [saved]);
  useEffect(() => {
    localStorage.setItem("chat_history", JSON.stringify(messages));
    if (messages.length) {
      document.getElementById("turn-" + (messages.length - 1))?.scrollIntoView({ block: "nearest" });
    }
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
        ? [...conversationHistory]
            .reverse()
            .find((m) => m?.role === "assistant")
        : null;

      const response = await fetch(`${API_BASE_URL}/api/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          language: languageOverride || language,
          tone,
          history: recentHistory,
          previousSources: Array.isArray(lastCitedAssistant?.sources) ? lastCitedAssistant.sources : [],
        }),
      });

      const data = await response.json();
      if (["hindi", "hinglish", "english"].includes(data?.language)) setLanguage(data.language);
      if (!response.ok || data?.success === false || data?.error) {
        throw new Error(
          data?.error || data?.message || "Server se response nahi aa raha. Dobara try karein.",
        );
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
      return;
    }
    setMessages((prev) => [...prev, { role: "user", content: cleanQuestion }]);
    setInput("");
    setIsLoading(true);
    try {
      const result = await askFromTranscript(cleanQuestion, undefined, messages.slice(first));
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            result?.answer || "I couldn't find a supported answer yet. Could you tell me a little more?",
          sources: result?.sources || [],
          providers: result?.providers ? result.providers.join(", ") : "AI",
          sourceCount: result?.sourceCount || 0,
        },
      ]);
    } catch (error) {
      console.error("Submission error:", error);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `⚠️ ${error instanceof Error ? error.message : "Server se connection nahi ho paaya. Dobara try karein."}`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const fill = (value: string) => {
    close();
    setInput(value);
    requestAnimationFrame(() => editor.current?.focus());
  };
  const startNew = () => {
    setFirst(messages.length);
    fill("");
    window.scrollTo(0, 0);
  };
  const recent = messages
    .map((m, i) => ({ ...m, i }))
    .filter((m) => m.role === "user")
    .reverse();
  const restore = (i: number) => {
    close();
    setFirst(0);
    requestAnimationFrame(() => document.getElementById("turn-" + i)?.scrollIntoView({ block: "start" }));
  };
  const toggleSave = (question: string) =>
    setSaved((prev) => (prev.includes(question) ? prev.filter((q) => q !== question) : [question, ...prev]));
  const bookmarks = saved.map((q) => (
    <div className="saved-item" key={q}>
      <button title="Remove bookmark" onClick={() => toggleSave(q)}>
        <Bookmark fill="currentColor" />
      </button>
      <button onClick={() => fill(q)}>
        {q}
        <ChevronRight />
      </button>
    </div>
  ));
  const history = recent.map((m) => (
    <button key={m.i} onClick={() => restore(m.i)} title={m.content}>
      <MessageSquare />
      <span>{m.content}</span>
    </button>
  ));
  const newQuestion = (
    <button className="solid new" disabled={isLoading} onClick={startNew}>
      <Plus />
      New question
    </button>
  );
  const categories = topics.map((t) => (
    <button key={t.group} onClick={() => fill(t.groupQuestion || t.question)}>
      <t.groupIcon />
      {t.group}
      <ChevronRight />
    </button>
  ));
  const empty = first === messages.length;
  const chatLayout = night || !empty;
  const visible = empty
    ? [
        { role: "user", content: example.question },
        {
          role: "assistant",
          preview: true,
          content: "An answer from the teachings appears here, with references you can explore.",
          sources: [example.source],
        },
      ]
    : messages.slice(first);
  return (
    <div className={`bh ask-page ${night ? "night" : "ivory"}${chatLayout ? " chat-layout" : ""}`}>
      {chatLayout && (
        <aside className="rail">
          <Brand />
          {newQuestion}
          <Link to="/teachings">
            <BookOpen />
            Explore teachings
          </Link>
          <button onClick={() => setPanel("Saved questions")}>
            <Bookmark />
            Saved
          </button>
          <hr />
          <h2>Recent questions</h2>
          <div className="history">
            {history.length ? history : <small>Your questions will appear here.</small>}
          </div>
          <button className="rail-settings" onClick={() => setPanel("Preferences")}>
            <Settings2 />
            Preferences
          </button>
          <Link to="/about">About Maharaj Ji</Link>
          <Link to="/dashboard">Dashboard</Link>
        </aside>
      )}
      <div className="workspace">
        <Header {...theme} openMenu={() => setPanel("Menu")} />
        <main>
          <section className="intro">
            {chatLayout ? (
              <>
                <svg aria-hidden="true" viewBox="0 0 500 112" className="ornament">
                  <path d="M1 110Q90 53 166 89Q90 54 1 110 M250 111Q167 104 151 37Q221 35 245 103M222 82Q189 49 250 2Q311 49 278 82 M255 103Q279 35 349 37Q333 104 250 111M334 89Q410 53 499 110" />
                </svg>
                <h1>
                  <span>What’s on your mind?</span>
                  <span lang="hi">मन की बात पूछें</span>
                </h1>
                <p>Ask a question. Explore its sources.</p>
              </>
            ) : (
              <>
                <em>Jai Shri Radhe</em>
                <h1>
                  <span>A quiet space for your questions</span>
                  <span>A space for your questions</span>
                </h1>
              </>
            )}
          </section>
          <div className="conversation">
            <div className="dock">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitQuestion(input);
                }}
              >
                <textarea
                  ref={editor}
                  rows={1}
                  aria-label="Your question"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={chatLayout ? "Ask your next question…" : "Ask in Hindi, English or Hinglish…"}
                  disabled={isLoading}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      if (input.trim()) submitQuestion(input);
                    }
                  }}
                />
                <button
                  type="button"
                  aria-label="Preferences"
                  title="Preferences"
                  onClick={() => setPanel("Preferences")}
                >
                  <Settings2 />
                </button>
                <button
                  className="solid"
                  type="submit"
                  disabled={isLoading || !input.trim()}
                  aria-label="Send question"
                >
                  <Send />
                </button>
              </form>
            </div>
            <div className="suggestions">
              {(chatLayout ? [1, 0, 3] : [0, 1, 2]).map((i) => {
                const t = topics[i];
                return (
                  <button disabled={isLoading} key={i} onClick={() => fill(t.question)}>
                    <t.icon />
                    {t.name}
                  </button>
                );
              })}
            </div>
            <div className="thread" aria-live="polite">
              {visible.map((m, i) => (
                <div key={(empty ? "example" : "turn") + (first + i)} id={"turn-" + (first + i)}>
                  {m.role === "user" ? (
                    <div className="question">
                      <User />
                      <p>
                        {m.content}
                        <button
                          onClick={() => toggleSave(m.content)}
                          aria-label="Save question"
                          aria-pressed={saved.includes(m.content)}
                        >
                          <Bookmark fill={saved.includes(m.content) ? "currentColor" : "none"} />
                        </button>
                      </p>
                    </div>
                  ) : (
                    <Answer
                      message={m}
                      language={language}
                      play={setActiveSource}
                      askExample={() => submitQuestion(example.question)}
                    />
                  )}
                </div>
              ))}
              {isLoading && (
                <div role="status">
                  <Loader2 className="animate-spin" />
                  Searching the teachings…
                </div>
              )}
            </div>
          </div>
          {!chatLayout && (
            <aside className="explore">
              <h2>Explore teachings</h2>
              {categories}
              <hr />
              <h2>{saved.length ? "Saved questions" : "Suggested question"}</h2>
              {saved.length ? (
                bookmarks
              ) : (
                <div className="saved-item">
                  <button onClick={() => toggleSave(topics[1].question)} title="Save suggested question">
                    <Bookmark />
                  </button>
                  <button onClick={() => fill(topics[1].question)}>
                    {topics[1].question}
                    <ChevronRight />
                  </button>
                </div>
              )}
              <svg viewBox="0 0 250 100" aria-hidden="true" className="pond">
                <path d="M0 88q30-9 80 0M25 77q15-9 95 4M78 64c38-18 58 25 100 0M136 87c33 8 68-18 102-2M205 73q18-10 44 0M175 78Q185 60 174 46Q141 23 174 1Q201 28 174 46M164 12L153 6Q146 32 174 46Q206 31 199 6L185 12M152 22Q140 12 131 15Q143 51 174 46Q210 49 218 14Q211 13 199 22M149 40Q132 36 121 46Q150 70 174 46Q201 66 225 40Q211 33 200 40" />
              </svg>
            </aside>
          )}
        </main>
      </div>
      {panel && (
        <Modal title={panel} close={close}>
          {panel === "Menu" && (
            <>
              {newQuestion}
              <PageLinks />
              <button onClick={() => setPanel("Saved questions")}>Saved questions</button>
              {categories}
            </>
          )}
          {panel === "Saved questions" &&
            (saved.length ? bookmarks : <p>Use the bookmark beside a question to save it here.</p>)}
          {panel === "Preferences" && (
            <>
              <label>
                Answer language
                <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                  <option value="hindi">हिंदी</option>
                  <option value="hinglish">Hinglish</option>
                  <option value="english">English</option>
                </select>
              </label>
              <label>
                Response tone
                <select value={tone} onChange={(e) => setTone(e.target.value)}>
                  <option value="premand">Devotional</option>
                  <option value="brief">Brief & clear</option>
                  <option value="detailed">Detailed explanation</option>
                </select>
              </label>
              <Link to="/dashboard">Dashboard</Link>
              {newQuestion}
              <button
                disabled={isLoading || !messages.length}
                onClick={() => {
                  setMessages([]);
                  setFirst(0);
                  close();
                }}
              >
                <Trash2 />
                Clear history
              </button>
            </>
          )}
          {(panel === "Menu" || panel === "Preferences") && recent.length > 0 && (
            <>
              <h2>Recent questions</h2>
              <div className="history">{history}</div>
            </>
          )}
        </Modal>
      )}
      {activeSource && (
        <Modal title={activeSource.title || "Pravachan"} close={() => setActiveSource(null)}>
          <VideoSectionPlayer source={activeSource} />
        </Modal>
      )}
    </div>
  );
};

export default ChatBox;
