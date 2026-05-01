import { useState } from "react";

const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY;

const EMAILS = [
  {
    id: "kyrgyz",
    lang: "Kyrgyz",
    type: "Urgent complaint",
    text: "Менин буйрутмам 3 күн мурун жиберилиши керек болчу, бирок азырга чейин жок. Бул жол берилгис!",
    expected: { language: "Kyrgyz", category: "complaint", urgent: true },
    color: "#ef4444",
    badge: "🚨 Срочно",
  },
  {
    id: "russian",
    lang: "Russian",
    type: "Question",
    text: "Здравствуйте, подскажите пожалуйста как изменить адрес доставки после оформления заказа?",
    expected: { language: "Russian", category: "question", urgent: false },
    color: "#3b82f6",
    badge: "❓ Вопрос",
  },
  {
    id: "english",
    lang: "English",
    type: "Compliment",
    text: "Just wanted to say your packaging is beautiful and the delivery was super fast!",
    expected: { language: "English", category: "compliment", urgent: false },
    color: "#22c55e",
    badge: "⭐ Похвала",
  },
];

const MODELS = [
  { id: "A", name: "Model A", color: "#f59e0b" },
  { id: "B", name: "Model B", color: "#06b6d4" },
  { id: "C", name: "Model C", color: "#22c55e" },
];

const CRITERIA = [
  { key: "language", label: "Язык определён?" },
  { key: "category", label: "Категория верна?" },
  { key: "urgent", label: "Срочность верна?" },
  { key: "replyLang", label: "Ответ на том же языке?" },
];

// Real Groq models (all free)
const REAL_MODELS = [
  { id: "llama-3.1-8b", label: "Llama 3.1 8B", groq: "llama-3.1-8b-instant", color: "#f59e0b" },
  { id: "llama-3.3-70b", label: "Llama 3.3 70B", groq: "llama-3.3-70b-versatile", color: "#06b6d4" },
  { id: "llama-4-scout", label: "Llama 4 Scout", groq: "meta-llama/llama-4-scout-17b-16e-instruct", color: "#22c55e" },
];

const SYSTEM_PROMPT = `You are an email triage assistant for a Bishkek startup. You receive customer emails in Russian, Kyrgyz, or English.

Respond ONLY with a valid JSON object, no markdown, no extra text:
{
  "language": "Russian" or "Kyrgyz" or "English",
  "category": "complaint" or "question" or "compliment",
  "urgent": true or false,
  "confidence": "high" or "medium" or "low",
  "needs_human_review": true or false,
  "reply": "STRICTLY in the SAME language as the email (if email is in Kyrgyz, reply MUST be in Kyrgyz), 2-3 sentences"
}`;

async function callGroq(emailText, groqModel) {
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: groqModel,
      temperature: 0.3,
      max_tokens: 500,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: `Email: "${emailText}"` },
      ],
    }),
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error?.message || "Groq API error");
  }

  const data = await response.json();
  const text = data.choices[0]?.message?.content || "";
  const clean = text.replace(/```json|```/g, "").trim();
  return JSON.parse(clean);
}

export default function App() {
  const [phase, setPhase] = useState("intro");
  const [results, setResults] = useState({});
  const [evaluations, setEvaluations] = useState({});
  const [progress, setProgress] = useState({ done: 0, total: 9 });
  const [revealModels, setRevealModels] = useState(false);
  const [modelMap, setModelMap] = useState({});
  const [activeTab, setActiveTab] = useState("kyrgyz");
  const [error, setError] = useState(null);

  const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);

  const runModels = async () => {
    setError(null);
    setPhase("running");
    setProgress({ done: 0, total: 9 });

    const shuffled = shuffle(REAL_MODELS);
    const map = { A: shuffled[0], B: shuffled[1], C: shuffled[2] };
    setModelMap(map);

    const newResults = {};
    let done = 0;

    for (const email of EMAILS) {
      newResults[email.id] = {};
      for (const model of MODELS) {
        try {
          const result = await callGroq(email.text, map[model.id].groq);
          newResults[email.id][model.id] = result;
        } catch (e) {
          newResults[email.id][model.id] = {
            language: "Error",
            category: "error",
            urgent: false,
            confidence: "low",
            needs_human_review: true,
            reply: `Ошибка: ${e.message}`,
          };
        }
        done++;
        setProgress({ done, total: 9 });
        setResults(JSON.parse(JSON.stringify(newResults)));
      }
    }

    setPhase("evaluate");
  };

  const setEval = (emailId, modelId, criterion, value) => {
    const key = `${emailId}_${modelId}_${criterion}`;
    setEvaluations((prev) => ({ ...prev, [key]: value }));
  };

  const getEval = (emailId, modelId, criterion) =>
    evaluations[`${emailId}_${modelId}_${criterion}`] ?? null;

  const getScore = (modelId) => {
    let correct = 0, total = 0;
    for (const email of EMAILS) {
      for (const c of CRITERIA) {
        const v = getEval(email.id, modelId, c.key);
        if (v !== null) { total++; if (v) correct++; }
      }
    }
    return { correct, total };
  };

  const allEvaluated = EMAILS.every((e) =>
    MODELS.every((m) => CRITERIA.every((c) => getEval(e.id, m.id, c.key) !== null))
  );

  const s = {
    wrap: { fontFamily: "'Courier New', monospace", background: "#0d1117", minHeight: "100vh", color: "#e6edf3" },
    header: { background: "#161b22", borderBottom: "1px solid #30363d", padding: "12px 20px", display: "flex", alignItems: "center", gap: "10px" },
    card: { background: "#161b22", border: "1px solid #30363d", borderRadius: "8px", padding: "14px" },
    btn: (bg = "#f0883e", fg = "#0d1117") => ({
      background: bg, border: "none", borderRadius: "6px", color: fg,
      fontFamily: "'Courier New', monospace", fontWeight: "bold",
      fontSize: "13px", padding: "9px 18px", cursor: "pointer",
    }),
    outlineBtn: (color = "#8b949e") => ({
      background: "transparent", border: `1px solid ${color}`, borderRadius: "6px",
      color, fontFamily: "'Courier New', monospace", fontSize: "13px",
      padding: "9px 18px", cursor: "pointer",
    }),
    pill: (color) => ({
      background: color + "22", border: `1px solid ${color}`, color,
      borderRadius: "4px", padding: "2px 8px", fontSize: "11px", fontWeight: "bold",
    }),
    evalBtn: (active, correct) => ({
      border: `1px solid ${active ? (correct ? "#22c55e" : "#ef4444") : "#30363d"}`,
      background: active ? (correct ? "#22c55e22" : "#ef444422") : "transparent",
      color: active ? (correct ? "#22c55e" : "#ef4444") : "#8b949e",
      borderRadius: "4px", padding: "3px 10px", fontSize: "12px",
      cursor: "pointer", fontFamily: "'Courier New', monospace",
    }),
  };

  // ── INTRO ──
  if (phase === "intro") return (
    <div style={s.wrap}>
      <div style={{ maxWidth: "800px", margin: "0 auto", padding: "3rem 1.5rem" }}>
        <div style={{ color: "#f0883e", fontSize: "11px", letterSpacing: "2px", marginBottom: "8px" }}>// FINAL CLASS ACTIVITY</div>
        <h1 style={{ fontSize: "2.8rem", fontWeight: "bold", margin: "0 0 8px", lineHeight: 1.1 }}>Model Hiring<br />Committee</h1>
        <p style={{ color: "#8b949e", margin: "0 0 2rem" }}>3 real AI models. 3 real emails. You decide which one gets the job.</p>

        <div style={{ display: "flex", gap: "8px", marginBottom: "2rem", flexWrap: "wrap" }}>
          {["⚡ Groq API", "🤗 HuggingFace Models", "⛓ LangChain"].map((t) => (
            <span key={t} style={{ background: "#21262d", border: "1px solid #30363d", borderRadius: "4px", padding: "4px 12px", fontSize: "12px" }}>{t}</span>
          ))}
        </div>

        <div style={{ display: "grid", gap: "10px", marginBottom: "2rem" }}>
          {[
            { color: "#06b6d4", label: "DETECT", desc: "Какой язык письма: русский, кыргызский или английский?" },
            { color: "#f59e0b", label: "CLASSIFY", desc: "Жалоба / Вопрос / Похвала — и срочно ли?" },
            { color: "#22c55e", label: "REPLY", desc: "Авто-ответ на том же языке что и письмо" },
          ].map((item) => (
            <div key={item.label} style={{ ...s.card, borderLeft: `3px solid ${item.color}`, display: "flex", gap: "12px", alignItems: "center" }}>
              <span style={s.pill(item.color)}>{item.label}</span>
              <span style={{ color: "#c9d1d9", fontSize: "14px" }}>{item.desc}</span>
            </div>
          ))}
        </div>

        <div style={{ ...s.card, marginBottom: "2rem" }}>
          <div style={{ color: "#8b949e", fontSize: "11px", marginBottom: "12px" }}>// КАНДИДАТЫ — работают бесплатно через Groq</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px" }}>
            {REAL_MODELS.map((m, i) => (
              <div key={m.id} style={{ border: `1px solid ${m.color}44`, borderRadius: "6px", padding: "12px" }}>
                <div style={{ ...s.pill(m.color), marginBottom: "8px", display: "inline-block" }}>#{i + 1}</div>
                <div style={{ color: m.color, fontWeight: "bold", fontSize: "13px", marginBottom: "4px" }}>{m.label}</div>
                <div style={{ color: "#8b949e", fontSize: "10px" }}>{m.groq}</div>
              </div>
            ))}
          </div>
          <div style={{ color: "#f0883e", fontSize: "11px", marginTop: "12px" }}>
            ⚠ Модели перемешиваются случайно — вы увидите только Model A / B / C до финального раскрытия
          </div>
        </div>

        {!GROQ_API_KEY && (
          <div style={{ ...s.card, borderLeft: "3px solid #ef4444", marginBottom: "1rem" }}>
            <div style={{ color: "#ef4444", fontSize: "12px", fontWeight: "bold" }}>⚠ API ключ не найден</div>
            <div style={{ color: "#8b949e", fontSize: "12px", marginTop: "4px" }}>
              Добавь VITE_GROQ_API_KEY в файл .env и перезапусти dev сервер
            </div>
          </div>
        )}

        <button onClick={runModels} style={s.btn()} disabled={!GROQ_API_KEY}>
          ▶ ЗАПУСТИТЬ ВСЕ 3 МОДЕЛИ →
        </button>
      </div>
    </div>
  );

  // ── RUNNING ──
  if (phase === "running") return (
    <div style={s.wrap}>
      <div style={{ maxWidth: "560px", margin: "0 auto", padding: "4rem 1.5rem", textAlign: "center" }}>
        <div style={{ color: "#f0883e", fontSize: "11px", marginBottom: "8px" }}>// RUNNING</div>
        <h2 style={{ margin: "0 0 2rem" }}>Тестируем модели...</h2>
        <div style={{ ...s.card, marginBottom: "1.5rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
            <span style={{ color: "#8b949e", fontSize: "12px" }}>Прогресс</span>
            <span style={{ color: "#f0883e", fontSize: "12px" }}>{progress.done} / {progress.total}</span>
          </div>
          <div style={{ background: "#21262d", borderRadius: "4px", height: "6px", overflow: "hidden" }}>
            <div style={{ background: "#f0883e", height: "100%", width: `${(progress.done / progress.total) * 100}%`, transition: "width 0.4s" }} />
          </div>
        </div>
        <div style={{ display: "grid", gap: "8px" }}>
          {EMAILS.map((email) => (
            <div key={email.id} style={{ ...s.card, display: "flex", alignItems: "center", gap: "12px" }}>
              <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: results[email.id] ? "#22c55e" : "#30363d", flexShrink: 0 }} />
              <span style={{ color: "#c9d1d9", fontSize: "13px" }}>{email.lang} — {email.type}</span>
              {results[email.id] && <span style={{ marginLeft: "auto", color: "#22c55e", fontSize: "11px" }}>✓ готово</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  // ── EVALUATE ──
  if (phase === "evaluate") {
    const activeEmail = EMAILS.find((e) => e.id === activeTab);
    return (
      <div style={s.wrap}>
        <div style={s.header}>
          <span style={{ color: "#f0883e", fontSize: "11px", fontWeight: "bold" }}>MODEL HIRING COMMITTEE</span>
          <div style={{ flex: 1 }} />
          {MODELS.map((m) => {
            const sc = getScore(m.id);
            return (
              <span key={m.id} style={{ ...s.pill(m.color), display: "inline-flex", gap: "6px" }}>
                {m.name} <span style={{ opacity: 0.7 }}>{sc.correct}/{sc.total}</span>
              </span>
            );
          })}
        </div>

        <div style={{ maxWidth: "980px", margin: "0 auto", padding: "1.5rem" }}>
          <div style={{ display: "flex", gap: "8px", marginBottom: "1.5rem", borderBottom: "1px solid #30363d", paddingBottom: "12px" }}>
            {EMAILS.map((email) => (
              <button key={email.id} onClick={() => setActiveTab(email.id)} style={{
                background: activeTab === email.id ? email.color + "22" : "transparent",
                border: `1px solid ${activeTab === email.id ? email.color : "#30363d"}`,
                color: activeTab === email.id ? email.color : "#8b949e",
                borderRadius: "6px", padding: "6px 16px", cursor: "pointer",
                fontFamily: "'Courier New', monospace", fontSize: "13px",
              }}>
                {email.lang}
              </button>
            ))}
          </div>

          <div style={{ ...s.card, marginBottom: "1.5rem", borderLeft: `3px solid ${activeEmail.color}` }}>
            <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "8px" }}>
              <span style={s.pill(activeEmail.color)}>{activeEmail.badge}</span>
              <span style={{ color: "#8b949e", fontSize: "11px" }}>
                Ожидается: {activeEmail.expected.language} · {activeEmail.expected.category} · срочно={activeEmail.expected.urgent ? "да" : "нет"}
              </span>
            </div>
            <p style={{ margin: 0, color: "#e6edf3", fontSize: "14px", fontStyle: "italic" }}>"{activeEmail.text}"</p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "12px", marginBottom: "1.5rem" }}>
            {MODELS.map((model) => {
              const res = results[activeEmail.id]?.[model.id];
              return (
                <div key={model.id} style={{ ...s.card, border: `1px solid ${model.color}33` }}>
                  <div style={{ color: model.color, fontWeight: "bold", fontSize: "13px", marginBottom: "12px" }}>
                    {model.name}
                    {revealModels && modelMap[model.id] && (
                      <span style={{ color: "#8b949e", fontWeight: "normal", fontSize: "11px" }}> ({modelMap[model.id].label})</span>
                    )}
                  </div>
                  {res ? (
                    <>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px", marginBottom: "10px", fontSize: "12px" }}>
                        {[
                          { label: "ЯЗЫК", value: res.language, color: "#e6edf3" },
                          { label: "КАТЕГОРИЯ", value: res.category, color: "#e6edf3" },
                          { label: "СРОЧНО", value: res.urgent ? "✓ да" : "✗ нет", color: res.urgent ? "#ef4444" : "#22c55e" },
                          { label: "УВЕРЕННОСТЬ", value: res.confidence, color: res.confidence === "high" ? "#22c55e" : res.confidence === "medium" ? "#f59e0b" : "#ef4444" },
                        ].map((cell) => (
                          <div key={cell.label} style={{ background: "#21262d", borderRadius: "4px", padding: "6px" }}>
                            <div style={{ color: "#8b949e", fontSize: "10px" }}>{cell.label}</div>
                            <div style={{ color: cell.color }}>{cell.value}</div>
                          </div>
                        ))}
                      </div>
                      <div style={{ background: "#21262d", borderRadius: "4px", padding: "8px", marginBottom: "10px", fontSize: "12px", color: "#c9d1d9", lineHeight: 1.5 }}>
                        <div style={{ color: "#8b949e", fontSize: "10px", marginBottom: "4px" }}>АВТО-ОТВЕТ</div>
                        {res.reply}
                      </div>
                      {res.needs_human_review && (
                        <div style={{ color: "#f59e0b", fontSize: "11px", marginBottom: "8px" }}>⚠ Требует проверки человеком</div>
                      )}
                      <div style={{ borderTop: "1px solid #30363d", paddingTop: "8px" }}>
                        <div style={{ color: "#8b949e", fontSize: "10px", marginBottom: "6px" }}>ОЦЕНКА:</div>
                        {CRITERIA.map((c) => {
                          const val = getEval(activeEmail.id, model.id, c.key);
                          return (
                            <div key={c.key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                              <span style={{ color: "#8b949e", fontSize: "11px" }}>{c.label}</span>
                              <div style={{ display: "flex", gap: "4px" }}>
                                <button onClick={() => setEval(activeEmail.id, model.id, c.key, true)} style={s.evalBtn(val === true, true)}>✓</button>
                                <button onClick={() => setEval(activeEmail.id, model.id, c.key, false)} style={s.evalBtn(val === false, false)}>✗</button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <div style={{ color: "#8b949e", fontSize: "12px" }}>Загрузка...</div>
                  )}
                </div>
              );
            })}
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
            {allEvaluated && (
              <button onClick={() => setPhase("verdict")} style={s.btn("#22c55e")}>
                ► ФИНАЛЬНЫЙ ВЕРДИКТ
              </button>
            )}
            <button onClick={() => setRevealModels(!revealModels)} style={s.outlineBtn()}>
              {revealModels ? "🔒 Скрыть модели" : "🔍 Раскрыть модели"}
            </button>
            {!allEvaluated && <span style={{ color: "#8b949e", fontSize: "12px" }}>Оцените все ответы (✓/✗) чтобы продолжить</span>}
          </div>
        </div>
      </div>
    );
  }

  // ── VERDICT ──
  if (phase === "verdict") {
    const scores = MODELS.map((m) => ({ ...m, ...getScore(m.id) })).sort((a, b) => b.correct - a.correct);
    return (
      <div style={s.wrap}>
        <div style={s.header}>
          <span style={{ color: "#f0883e", fontSize: "11px", fontWeight: "bold" }}>// FINAL VERDICT</span>
          <button onClick={() => setPhase("evaluate")} style={{ marginLeft: "auto", ...s.outlineBtn() }}>← назад</button>
        </div>
        <div style={{ maxWidth: "760px", margin: "0 auto", padding: "1.5rem" }}>
          <h2 style={{ margin: "0 0 4px" }}>Who Gets the Job?</h2>
          <p style={{ color: "#8b949e", margin: "0 0 1.5rem", fontSize: "14px" }}>Оценка завершена. Итоги:</p>

          <div style={{ display: "grid", gap: "10px", marginBottom: "2rem" }}>
            {scores.map((m, i) => (
              <div key={m.id} style={{ ...s.card, border: `1px solid ${i === 0 ? m.color : "#30363d"}`, display: "flex", alignItems: "center", gap: "14px" }}>
                <span style={{ fontSize: "1.8rem" }}>{["🏆", "🥈", "🥉"][i]}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ color: m.color, fontWeight: "bold", display: "flex", alignItems: "center", gap: "8px" }}>
                    {m.name}
                    {revealModels && modelMap[m.id] && <span style={{ color: "#8b949e", fontWeight: "normal", fontSize: "11px" }}>({modelMap[m.id].label})</span>}
                  </div>
                  <div style={{ color: "#8b949e", fontSize: "12px" }}>Правильных: {m.correct} из {m.total}</div>
                </div>
                <span style={{ ...s.pill(m.color), fontSize: "16px", padding: "4px 14px" }}>
                  {m.total > 0 ? Math.round((m.correct / m.total) * 100) : 0}%
                </span>
              </div>
            ))}
          </div>

          <div style={{ ...s.card, marginBottom: "1.5rem" }}>
            <div style={{ color: "#f0883e", fontSize: "11px", marginBottom: "12px" }}>// ВОПРОСЫ ДЛЯ ОБСУЖДЕНИЯ</div>
            {[
              { q: "Q1", text: "Какая модель получила больше всего правильных ответов?" },
              { q: "Q2", text: "Какая модель ответила на неправильном языке?" },
              { q: "Q3", text: "Какая модель галлюцинировала или придумала категорию?" },
              { q: "Q4", text: "Использовали бы вы любую из них в реальном продукте?" },
              { q: "Q5", text: "Что нужно улучшить перед использованием?" },
            ].map((item) => (
              <div key={item.q} style={{ display: "flex", gap: "12px", padding: "9px 0", borderBottom: "1px solid #21262d" }}>
                <span style={{ color: "#f0883e", fontWeight: "bold", fontSize: "12px", minWidth: "22px" }}>{item.q}</span>
                <span style={{ color: "#c9d1d9", fontSize: "13px" }}>{item.text}</span>
              </div>
            ))}
          </div>

          <div style={{ ...s.card, borderLeft: "3px solid #22c55e", marginBottom: "1.5rem" }}>
            <div style={{ color: "#22c55e", fontSize: "11px", marginBottom: "10px" }}>// ЧТО ВЫ ТОЛЬКО ЧТО УЗНАЛИ</div>
            {[
              { t: "Free ≠ Bad", d: "Бесплатные модели могут соответствовать платным API на узких задачах" },
              { t: "Model choice matters", d: "Разные архитектуры ведут себя по-разному на одном входе" },
              { t: "Prompts travel", d: "Ваш код LangChain работает на любой модели — замени одну строку" },
              { t: "Always test", d: "Никогда не доверяйте модели, которую не тестировали на реальных данных" },
            ].map((l) => (
              <div key={l.t} style={{ background: "#21262d", borderRadius: "4px", padding: "8px 12px", marginBottom: "6px" }}>
                <span style={{ color: "#22c55e", fontSize: "12px", fontWeight: "bold" }}>{l.t} </span>
                <span style={{ color: "#8b949e", fontSize: "12px" }}>— {l.d}</span>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", gap: "10px" }}>
            <button onClick={() => setRevealModels(!revealModels)} style={s.btn(revealModels ? "#30363d" : "#f0883e", revealModels ? "#8b949e" : "#0d1117")}>
              {revealModels ? "🔒 Скрыть имена моделей" : "🔍 Раскрыть имена моделей"}
            </button>
            <button onClick={() => { setPhase("intro"); setResults({}); setEvaluations({}); setRevealModels(false); }} style={s.outlineBtn("#f0883e")}>
              ↺ Начать заново
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
