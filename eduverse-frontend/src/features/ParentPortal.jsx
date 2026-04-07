
import { useState } from "react";

const G = {
  bg: "#0A0E1A", card: "#111827", card2: "#1A2235",
  border: "#1E2D45", accent: "#6C63FF", text: "#E8EDF5",
  muted: "#6B7A99", success: "#00C9A7", danger: "#FF6B6B",
  warning: "#FFB347",
};

function calcLevel(xp) {
  const levels = [0,100,250,500,900,1400,2000,2800,3700,5000];
  for (let i = levels.length-1; i >= 0; i--) if (xp >= levels[i]) return i + 1;
  return 1;
}
function getBadge(level) {
  return ["🌱","🌿","🌳","⭐","🌟","💫","🏆","👑","💎","🔥"][Math.min(level-1, 9)];
}

//PARENT LOGIN PAGE
export function ParentLoginPage({ setPage, showToast }) {
  const [form, setForm] = useState({ phone: "", pin: "" });
  const [mode, setMode] = useState("login"); // login | register

  function handleLogin() {
    const parents = JSON.parse(localStorage.getItem("ev_parents") || "[]");
    const parent = parents.find(p => p.phone === form.phone && p.pin === form.pin);
    if (!parent) return showToast("Invalid phone or PIN", "error");
    localStorage.setItem("ev_parent_session", JSON.stringify(parent));
    showToast(`Welcome! Viewing ${parent.studentName}'s progress`, "success");
    setPage("parent-home");
  }

  function handleRegister() {
    if (!form.phone || !form.pin || !form.studentEmail) {
      return showToast("Fill all fields", "error");
    }
    // Find student by email
    const users = JSON.parse(localStorage.getItem("ev_users") || "[]");
    const student = users.find(u => u.email === form.studentEmail && u.role === "student");
    if (!student) return showToast("Student email not found", "error");

    const parents = JSON.parse(localStorage.getItem("ev_parents") || "[]");
    if (parents.find(p => p.phone === form.phone)) return showToast("Phone already registered", "error");

    const newParent = {
      id: `p_${Date.now()}`,
      phone: form.phone,
      pin: form.pin,
      studentId: student.id,
      studentName: student.name,
      studentEmail: student.email,
      smsAlerts: true,
      alertOnStreak: true,
      alertOnQuiz: true,
      alertOnWeekly: true,
    };
    localStorage.setItem("ev_parents", JSON.stringify([...parents, newParent]));
    showToast("Parent account created! Login now.", "success");
    setMode("login");
  }

  return (
    <div style={{ minHeight: "100vh", background: G.bg, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ background: G.card, border: `1px solid ${G.border}`, borderRadius: 24, padding: 32, width: "100%", maxWidth: 420, animation: "fadeIn .4s ease" }}>
        <style>{`@keyframes fadeIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}`}</style>
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div style={{ fontSize: 52 }}>👨‍👩‍👧</div>
          <h2 style={{ fontSize: 22, fontWeight: 800, marginTop: 8 }}>Parent Portal</h2>
          <p style={{ color: G.muted, fontSize: 14, marginTop: 4 }}>Track your child's learning journey</p>
        </div>

        <div style={{ display: "flex", gap: 10, marginBottom: 24 }}>
          {["login","register"].map(m => (
            <button key={m} onClick={() => setMode(m)}
              style={{ flex: 1, padding: "10px", borderRadius: 12, border: "none", cursor: "pointer", fontWeight: 700, fontSize: 14,
                background: mode===m ? "linear-gradient(135deg,#6C63FF,#9D50BB)" : G.card2, color: mode===m ? "#fff" : G.muted }}>
              {m === "login" ? "Login" : "Register"}
            </button>
          ))}
        </div>

        {[["phone","Phone Number","tel","📱"],["pin","4-digit PIN","password","🔒"],
           ...(mode==="register"?[["studentEmail","Child's Email","email","🧑‍🎓"]]:[])]
          .map(([k,l,t,ic]) => (
          <div key={k} style={{ marginBottom: 14 }}>
            <label style={{ fontSize: 13, color: G.muted, display: "block", marginBottom: 5 }}>{ic} {l}</label>
            <input style={{ background: G.card2, border: `1.5px solid ${G.border}`, borderRadius: 12, padding: "11px 16px", color: G.text, fontSize: 15, width: "100%", outline: "none", fontFamily: "Nunito,sans-serif" }}
              type={t} placeholder={l} value={form[k]||""} maxLength={k==="pin"?4:undefined}
              onChange={e => setForm({...form,[k]:e.target.value})} />
          </div>
        ))}

        <button onClick={mode==="login"?handleLogin:handleRegister}
          style={{ width: "100%", marginTop: 8, padding: "12px", borderRadius: 12, border: "none", cursor: "pointer", fontWeight: 700, fontSize: 15, background: "linear-gradient(135deg,#6C63FF,#9D50BB)", color: "#fff" }}>
          {mode === "login" ? "View My Child's Progress →" : "Create Parent Account"}
        </button>

        <p style={{ textAlign: "center", color: G.muted, marginTop: 20, fontSize: 13 }}>
          Are you a student?{" "}
          <span style={{ color: G.accent, cursor: "pointer", fontWeight: 700 }} onClick={() => setPage("login")}>Student Login</span>
        </p>
      </div>
    </div>
  );
}

//PARENT HOME PAGE
export function ParentHome({ setPage }) {
  const parent  = JSON.parse(localStorage.getItem("ev_parent_session") || "null");
  const [tab, setTab] = useState("overview");
  const [smsLog, setSmsLog] = useState(JSON.parse(localStorage.getItem(`ev_sms_${parent?.id}`) || "[]"));

  if (!parent) { setPage("parent-login"); return null; }

  const users    = JSON.parse(localStorage.getItem("ev_users") || "[]");
  const student  = users.find(u => u.id === parent.studentId);
  if (!student) return (
    <div style={{ minHeight:"100vh", background:G.bg, display:"flex", alignItems:"center", justifyContent:"center", color:G.muted }}>
      Student account not found.
    </div>
  );

  const progress  = JSON.parse(localStorage.getItem("ev_progress") || "{}");
  const userProg  = progress[student.id] || {};
  const subjects  = JSON.parse(localStorage.getItem("ev_subjects") || "[]");
  const quizzes   = JSON.parse(localStorage.getItem("ev_quizzes") || "[]");

  const xp        = student.xp || 0;
  const level     = calcLevel(xp);
  const streak    = student.streak || 0;
  const completed = Object.values(userProg).filter(v => v === "done").length;

  // Subject completion
  const subStats = subjects.map(sub => {
    let total = 0, done = 0;
    for (const ch of (sub.chapters||[])) {
      for (const lv of (ch.levels||[])) {
        total++;
        if (userProg[`${sub.id}-${ch.id}-${lv.id}`] === "done") done++;
      }
    }
    return { name: sub.name, icon: sub.icon, color: sub.color, pct: total > 0 ? Math.round((done/total)*100) : 0 };
  });

  function sendSMSAlert(type, message) {
    const alert = {
      id: Date.now(), type, message,
      time: new Date().toLocaleString(), phone: parent.phone,
    };
    const newLog = [alert, ...smsLog].slice(0, 20);
    setSmsLog(newLog);
    localStorage.setItem(`ev_sms_${parent.id}`, JSON.stringify(newLog));
    // In production: call SMS API (Twilio/MSG91) here
    console.log("📱 SMS Simulation:\nTo: " + parent.phone + "\nMessage: " + message);
  }

  function logout() {
    localStorage.removeItem("ev_parent_session");
    setPage("splash");
  }

  const tabs = [
    { id: "overview", label: "Overview", icon: "📊" },
    { id: "progress", label: "Progress", icon: "📚" },
    { id: "alerts",   label: "SMS Alerts", icon: "📱" },
    { id: "report",   label: "Report", icon: "📋" },
  ];

  return (
    <div style={{ minHeight: "100vh", background: G.bg }}>
      {/* Header */}
      <div style={{ background: G.card, borderBottom: `1px solid ${G.border}`, padding: "12px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1 style={{ fontFamily: "Orbitron,monospace", fontSize: 18, color: G.accent }}>EduVerse</h1>
          <p style={{ fontSize: 12, color: G.muted }}>Parent Portal</p>
        </div>
        <button onClick={logout} style={{ background: "transparent", border: `1px solid ${G.border}`, borderRadius: 10, padding: "6px 14px", color: G.muted, cursor: "pointer", fontSize: 13, fontWeight: 700 }}>Logout</button>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", background: G.card, borderBottom: `1px solid ${G.border}`, overflowX: "auto" }}>
        {tabs.map(t => (
          <div key={t.id} onClick={() => setTab(t.id)} style={{ padding: "12px 20px", cursor: "pointer", borderBottom: `3px solid ${tab===t.id?G.accent:"transparent"}`, color: tab===t.id?G.accent:G.muted, fontWeight: 700, fontSize: 14, whiteSpace: "nowrap" }}>
            {t.icon} {t.label}
          </div>
        ))}
      </div>

      <div style={{ padding: 20, maxWidth: 700, margin: "0 auto" }}>

        {/* OVERVIEW */}
        {tab === "overview" && (
          <div style={{ animation: "fadeIn .4s ease" }}>
            <style>{`@keyframes fadeIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}`}</style>

            {/* Student card */}
            <div style={{ background: `linear-gradient(135deg,rgba(108,99,255,.15),${G.card})`, border: `1px solid rgba(108,99,255,.3)`, borderRadius: 20, padding: 24, marginBottom: 20, display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ fontSize: 56 }}>🧑‍🎓</div>
              <div>
                <h2 style={{ fontSize: 20, fontWeight: 800 }}>{student.name}</h2>
                <p style={{ color: G.muted, fontSize: 14 }}>{student.grade} · {student.school}</p>
                <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                  <span style={{ background: "rgba(108,99,255,.2)", color: "#a89ff5", border: "1px solid rgba(108,99,255,.3)", borderRadius: 20, padding: "4px 12px", fontSize: 12, fontWeight: 700 }}>{getBadge(level)} Level {level}</span>
                  <span style={{ background: "rgba(0,201,167,.2)", color: "#4dd9c0", border: "1px solid rgba(0,201,167,.3)", borderRadius: 20, padding: "4px 12px", fontSize: 12, fontWeight: 700 }}>⚡ {xp} XP</span>
                  <span style={{ background: "rgba(255,179,71,.2)", color: "#ffd190", border: "1px solid rgba(255,179,71,.3)", borderRadius: 20, padding: "4px 12px", fontSize: 12, fontWeight: 700 }}>🔥 {streak} streak</span>
                </div>
              </div>
            </div>

            {/* Stats */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12, marginBottom: 20 }}>
              {[["✅",completed,"Levels Done"],["📚",subjects.length,"Subjects"],["📝",quizzes.length,"Quizzes"]].map(([ic,v,l]) => (
                <div key={l} style={{ background: G.card, border: `1px solid ${G.border}`, borderRadius: 16, padding: "16px 12px", textAlign: "center" }}>
                  <div style={{ fontSize: 28 }}>{ic}</div>
                  <div style={{ fontFamily: "Orbitron,monospace", fontSize: 22, color: G.accent, margin: "4px 0" }}>{v}</div>
                  <div style={{ color: G.muted, fontSize: 12 }}>{l}</div>
                </div>
              ))}
            </div>

            {/* Quick SMS */}
            <div style={{ background: G.card, border: `1px solid ${G.border}`, borderRadius: 16, padding: 18 }}>
              <h3 style={{ fontWeight: 700, marginBottom: 14 }}>📱 Quick SMS Alerts</h3>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button onClick={() => sendSMSAlert("progress", `EduVerse: ${student.name} has completed ${completed} levels and earned ${xp} XP! Streak: ${streak} days. Keep it up! 🎓`)}
                  style={{ background: "rgba(0,201,167,.15)", border: "1px solid rgba(0,201,167,.3)", color: "#4dd9c0", borderRadius: 10, padding: "8px 14px", cursor: "pointer", fontSize: 13, fontWeight: 700 }}>
                  📊 Send Progress Report
                </button>
                <button onClick={() => sendSMSAlert("streak", `EduVerse: Great news! ${student.name} is on a ${streak}-day learning streak! 🔥 Encourage them to keep going!`)}
                  style={{ background: "rgba(255,179,71,.15)", border: "1px solid rgba(255,179,71,.3)", color: "#ffd190", borderRadius: 10, padding: "8px 14px", cursor: "pointer", fontSize: 13, fontWeight: 700 }}>
                  🔥 Send Streak Alert
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PROGRESS */}
        {tab === "progress" && (
          <div style={{ animation: "fadeIn .4s ease" }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 20 }}>📚 Subject Progress</h2>
            {subStats.map(sub => (
              <div key={sub.name} style={{ background: G.card, border: `1px solid ${G.border}`, borderRadius: 14, padding: 16, marginBottom: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 24 }}>{sub.icon}</span>
                    <span style={{ fontWeight: 700 }}>{sub.name}</span>
                  </div>
                  <span style={{ fontFamily:"Orbitron,monospace", fontSize:14, color: sub.pct>=70?G.success:sub.pct>=40?G.warning:G.danger }}>{sub.pct}%</span>
                </div>
                <div style={{ height: 8, background: G.card2, borderRadius: 4, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${sub.pct}%`, borderRadius: 4, background: sub.pct>=70?`linear-gradient(90deg,${G.success},#00a08a)`:sub.pct>=40?`linear-gradient(90deg,${G.warning},#e89a30)`:`linear-gradient(90deg,${G.danger},#d94f4f)`, transition: "width .6s ease" }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* SMS ALERTS */}
        {tab === "alerts" && (
          <div style={{ animation: "fadeIn .4s ease" }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 8 }}>📱 SMS Alert Log</h2>
            <p style={{ color: G.muted, fontSize: 14, marginBottom: 20 }}>Alerts sent to {parent.phone}</p>
            {smsLog.length === 0 ? (
              <div style={{ background: G.card, border: `1px solid ${G.border}`, borderRadius: 16, padding: 40, textAlign: "center" }}>
                <div style={{ fontSize: 48 }}>📱</div>
                <p style={{ color: G.muted, marginTop: 12 }}>No SMS alerts sent yet</p>
              </div>
            ) : smsLog.map(s => (
              <div key={s.id} style={{ background: G.card, border: `1px solid ${G.border}`, borderRadius: 14, padding: 16, marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                  <span style={{ background: "rgba(108,99,255,.2)", color: "#a89ff5", borderRadius: 10, padding: "2px 10px", fontSize: 12, fontWeight: 700 }}>{s.type}</span>
                  <span style={{ color: G.muted, fontSize: 12 }}>{s.time}</span>
                </div>
                <p style={{ fontSize: 14, color: G.muted, lineHeight: 1.5 }}>{s.message}</p>
              </div>
            ))}
          </div>
        )}

        {/* REPORT */}
        {tab === "report" && (
          <div style={{ animation: "fadeIn .4s ease" }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 20 }}>📋 Weekly Report</h2>
            <div style={{ background: G.card, border: `1px solid ${G.border}`, borderRadius: 16, padding: 24 }}>
              <h3 style={{ fontWeight: 700, marginBottom: 4 }}>{student.name}'s Report</h3>
              <p style={{ color: G.muted, fontSize: 13, marginBottom: 20 }}>Generated: {new Date().toLocaleDateString()}</p>

              {[
                ["🎓 Current Level",    `Level ${level} — ${getBadge(level)}`],
                ["⚡ Total XP Earned",   `${xp} XP`],
                ["🔥 Current Streak",    `${streak} days`],
                ["✅ Levels Completed",  `${completed} levels`],
                ["📚 Subjects Enrolled", `${subjects.length} subjects`],
                ["🏫 School",            student.school || "—"],
                ["📖 Grade",             student.grade  || "—"],
              ].map(([k,v]) => (
                <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: `1px solid ${G.border}`, fontSize: 14 }}>
                  <span style={{ color: G.muted }}>{k}</span>
                  <span style={{ fontWeight: 700 }}>{v}</span>
                </div>
              ))}

              <button onClick={() => sendSMSAlert("weekly_report", `EduVerse Weekly Report for ${student.name}: Level ${level}, ${xp} XP, ${streak}-day streak, ${completed} levels completed. Great work! 🎓`)}
                style={{ marginTop: 20, width: "100%", padding: 12, borderRadius: 12, border: "none", cursor: "pointer", background: "linear-gradient(135deg,#6C63FF,#9D50BB)", color: "#fff", fontWeight: 700, fontSize: 15 }}>
                📱 Send This Report via SMS
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
