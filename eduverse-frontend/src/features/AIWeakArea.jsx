
import { useState, useEffect } from "react";

const G = {
  bg: "#0A0E1A", card: "#111827", card2: "#1A2235",
  border: "#1E2D45", accent: "#6C63FF", accent2: "#00C9A7",
  gold: "#FFB347", text: "#E8EDF5", muted: "#6B7A99",
  danger: "#FF6B6B", warning: "#FFB347", success: "#00C9A7",
};

//ANALYSIS ENGINE
function analyseWeakAreas(userId) {
  const subjects   = JSON.parse(localStorage.getItem("ev_subjects") || "[]");
  const progress   = JSON.parse(localStorage.getItem("ev_progress")   || "{}");
  const quizzes    = JSON.parse(localStorage.getItem("ev_quizzes")    || "[]");
  const userProgress = progress[userId] || {};

  const subjectStats = [];

  for (const sub of subjects) {
    let totalLevels = 0, completedLevels = 0;
    const chapterStats = [];

    for (const ch of (sub.chapters || [])) {
      let chTotal = 0, chDone = 0;
      for (const lv of (ch.levels || [])) {
        totalLevels++;
        chTotal++;
        const key = `${sub.id}-${ch.id}-${lv.id}`;
        if (userProgress[key] === "done") { completedLevels++; chDone++; }
      }
      chapterStats.push({
        title: ch.title,
        completion: chTotal > 0 ? Math.round((chDone / chTotal) * 100) : 0,
        total: chTotal, done: chDone,
      });
    }

    const completion = totalLevels > 0 ? Math.round((completedLevels / totalLevels) * 100) : 0;

    subjectStats.push({
      id: sub.id, name: sub.name, icon: sub.icon, color: sub.color,
      completion, totalLevels, completedLevels, chapterStats,
      status: completion === 0 ? "not_started" : completion < 40 ? "struggling" : completion < 80 ? "progressing" : "strong",
    });
  }

  // Sort: weakest first
  subjectStats.sort((a, b) => a.completion - b.completion);

  // Smart recommendations
  const recs = [];
  const struggling = subjectStats.filter(s => s.status === "struggling" || s.status === "not_started");
  const strong     = subjectStats.filter(s => s.status === "strong");

  if (struggling.length > 0) {
    recs.push({
      type: "warning",
      icon: "⚠️",
      title: `Focus on ${struggling[0].name}`,
      body:  `You've only completed ${struggling[0].completion}% of ${struggling[0].name}. Spend 15–20 minutes daily on it.`,
    });
  }
  if (strong.length > 0) {
    recs.push({
      type: "success",
      icon: "💪",
      title: `${strong[0].name} is your strength!`,
      body:  `You've completed ${strong[0].completion}% of ${strong[0].name}. Keep it up and help peers!`,
    });
  }
  if (struggling.length >= 2) {
    recs.push({
      type: "info",
      icon: "📅",
      title: "Create a study schedule",
      body:  `You have ${struggling.length} subjects needing attention. Try studying one weak subject per day.`,
    });
  }

  // Chapter-level deep dive for the weakest subject
  let chapterDeepDive = null;
  if (struggling.length > 0) {
    const weak = struggling[0];
    const weakChapters = weak.chapterStats.filter(c => c.completion < 50).slice(0, 3);
    if (weakChapters.length > 0) {
      chapterDeepDive = { subject: weak.name, icon: weak.icon, chapters: weakChapters };
    }
  }

  return { subjectStats, recommendations: recs, chapterDeepDive };
}

//COMPONENT
export function AIWeakAreaPage({ user }) {
  const [analysis, setAnalysis]   = useState(null);
  const [loading, setLoading]     = useState(true);
  const [selectedSub, setSelectedSub] = useState(null);

  useEffect(() => {
    setTimeout(() => {
      setAnalysis(analyseWeakAreas(user.id));
      setLoading(false);
    }, 1200); // simulate AI processing
  }, [user.id]);

  if (loading) return <AILoader />;

  const { subjectStats, recommendations, chapterDeepDive } = analysis;

  const statusColor = { not_started: G.muted, struggling: G.danger, progressing: G.warning, strong: G.success };
  const statusLabel = { not_started: "Not Started", struggling: "Needs Focus", progressing: "Progressing", strong: "Strong" };
  const statusIcon  = { not_started: "⬜", struggling: "🔴", progressing: "🟡", strong: "🟢" };

  return (
    <div style={{ animation: "fadeIn .4s ease" }}>
      <style>{`
        @keyframes fadeIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
        @keyframes shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
      `}</style>

      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
        <div style={{ fontSize: 36 }}>🤖</div>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 800 }}>AI Study Coach</h2>
          <p style={{ color: G.muted, fontSize: 13 }}>Personalised analysis based on your activity</p>
        </div>
      </div>

      {/* Recommendations */}
      {recommendations.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <h3 style={{ fontSize: 13, fontWeight: 700, color: G.muted, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 12 }}>Smart Recommendations</h3>
          {recommendations.map((rec, i) => (
            <div key={i} style={{
              background: G.card, border: `1px solid ${rec.type === "warning" ? G.danger+"33" : rec.type === "success" ? G.success+"33" : G.accent+"33"}`,
              borderRadius: 16, padding: "16px 18px", marginBottom: 10,
              display: "flex", gap: 14, alignItems: "flex-start",
            }}>
              <div style={{ fontSize: 28, flexShrink: 0 }}>{rec.icon}</div>
              <div>
                <div style={{ fontWeight: 700, marginBottom: 4 }}>{rec.title}</div>
                <div style={{ color: G.muted, fontSize: 13, lineHeight: 1.6 }}>{rec.body}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Subject breakdown */}
      <h3 style={{ fontSize: 13, fontWeight: 700, color: G.muted, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 14 }}>Subject Performance</h3>
      {subjectStats.map(sub => (
        <div key={sub.id} onClick={() => setSelectedSub(selectedSub?.id === sub.id ? null : sub)}
          style={{ background: G.card, border: `1px solid ${G.border}`, borderRadius: 16, padding: "16px 18px", marginBottom: 10, cursor: "pointer", transition: "all .2s" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
            <span style={{ fontSize: 28 }}>{sub.icon}</span>
            <div style={{ flex: 1 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ fontWeight: 700 }}>{sub.name}</span>
                <span style={{ fontSize: 12, color: statusColor[sub.status], fontWeight: 700 }}>
                  {statusIcon[sub.status]} {statusLabel[sub.status]}
                </span>
              </div>
              <div style={{ color: G.muted, fontSize: 12, marginTop: 2 }}>
                {sub.completedLevels}/{sub.totalLevels} levels · {sub.completion}% complete
              </div>
            </div>
          </div>
          {/* Progress bar */}
          <div style={{ height: 8, background: G.card2, borderRadius: 4, overflow: "hidden" }}>
            <div style={{
              height: "100%", borderRadius: 4, transition: "width .6s ease",
              width: `${sub.completion}%`,
              background: sub.completion >= 80 ? `linear-gradient(90deg,${G.success},#00a08a)` :
                          sub.completion >= 40 ? `linear-gradient(90deg,${G.warning},#e89a30)` :
                                                 `linear-gradient(90deg,${G.danger},#d94f4f)`,
            }} />
          </div>

          {/* Chapter breakdown (expanded) */}
          {selectedSub?.id === sub.id && (
            <div style={{ marginTop: 14, borderTop: `1px solid ${G.border}`, paddingTop: 14 }}>
              <div style={{ fontSize: 12, color: G.muted, fontWeight: 700, marginBottom: 10, textTransform: "uppercase", letterSpacing: 1 }}>Chapter Breakdown</div>
              {sub.chapterStats.map((ch, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                  <div style={{ fontSize: 12, color: G.muted, width: 130, flexShrink: 0 }}>{ch.title}</div>
                  <div style={{ flex: 1, height: 6, background: G.card2, borderRadius: 3, overflow: "hidden" }}>
                    <div style={{
                      height: "100%", borderRadius: 3, width: `${ch.completion}%`,
                      background: ch.completion >= 80 ? G.success : ch.completion >= 40 ? G.warning : G.danger,
                      transition: "width .6s ease",
                    }} />
                  </div>
                  <span style={{ fontSize: 12, color: G.muted, width: 32, textAlign: "right" }}>{ch.completion}%</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}

      {/* Chapter deep dive */}
      {chapterDeepDive && (
        <div style={{ marginTop: 24 }}>
          <h3 style={{ fontSize: 13, fontWeight: 700, color: G.muted, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 14 }}>
            📌 Chapters That Need Attention
          </h3>
          <div style={{ background: G.card, border: `1px solid ${G.danger}33`, borderRadius: 16, padding: "18px 20px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
              <span style={{ fontSize: 22 }}>{chapterDeepDive.icon}</span>
              <span style={{ fontWeight: 700 }}>{chapterDeepDive.subject}</span>
            </div>
            {chapterDeepDive.chapters.map((ch, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: i < chapterDeepDive.chapters.length-1 ? `1px solid ${G.border}` : "none" }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{ch.title}</div>
                  <div style={{ color: G.muted, fontSize: 12 }}>{ch.done}/{ch.total} levels done</div>
                </div>
                <span style={{ fontSize: 11, background: G.danger+"22", color: G.danger, border: `1px solid ${G.danger}44`, borderRadius: 20, padding: "3px 10px", fontWeight: 700 }}>
                  {ch.completion}% done
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Study tips */}
      <div style={{ marginTop: 24, background: "linear-gradient(135deg, rgba(108,99,255,.1), rgba(0,201,167,.05))", border: `1px solid ${G.accent}33`, borderRadius: 16, padding: "20px 20px" }}>
        <h3 style={{ fontWeight: 700, marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
          💡 General Study Tips
        </h3>
        {[
          ["🕐", "Study at the same time every day — builds habit"],
          ["📖", "Watch the video first, then read the PDF notes"],
          ["✍️", "Write notes in your own words after each level"],
          ["🔁", "Revisit weak chapters once a week"],
          ["🧘", "Take a 5-minute break every 25 minutes (Pomodoro)"],
        ].map(([ic, tip], i) => (
          <div key={i} style={{ display: "flex", gap: 10, marginBottom: 10, fontSize: 14, color: G.text }}>
            <span style={{ flexShrink: 0 }}>{ic}</span>
            <span style={{ color: G.muted }}>{tip}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function AILoader() {
  return (
    <div style={{ textAlign: "center", padding: "60px 20px" }}>
      <div style={{ fontSize: 60, marginBottom: 20, animation: "spin 2s linear infinite" }}>🤖</div>
      <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
      <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Analysing your performance...</h3>
      <p style={{ color: "#6B7A99", fontSize: 14 }}>AI is scanning your study patterns</p>
      <div style={{ marginTop: 24, display: "flex", gap: 8, justifyContent: "center" }}>
        {[0,1,2].map(i => (
          <div key={i} style={{
            width: 10, height: 10, borderRadius: "50%", background: "#6C63FF",
            animation: `bounce 1s ease ${i * 0.2}s infinite`,
          }} />
        ))}
      </div>
      <style>{`@keyframes bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-12px)}}`}</style>
    </div>
  );
}
