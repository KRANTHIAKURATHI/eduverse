
import { useState, useEffect, useRef } from "react";

// PWA: Register Service Worker
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").then(() => {
      console.log("✅ EduVerse Service Worker registered");
    }).catch(err => console.warn("SW error:", err));
  });
}

// OFFLINE SYNC helper 
function queueOfflineAction(action) {
  const q = JSON.parse(localStorage.getItem("ev_offline_queue") || "[]");
  q.push({ ...action, ts: Date.now() });
  localStorage.setItem("ev_offline_queue", JSON.stringify(q));
}

// DATA STORE
const DB = {
  get: (key) => { try { return JSON.parse(localStorage.getItem(key)) || null; } catch { return null; } },
  set: (key, val) => localStorage.setItem(key, JSON.stringify(val)),
  getUsers: () => DB.get("ev_users") || [],
  setUsers: (u) => DB.set("ev_users", u),
  getSubjects: () => DB.get("ev_subjects") || defaultSubjects(),
  setSubjects: (s) => DB.set("ev_subjects", s),
  getQuizzes: () => DB.get("ev_quizzes") || [],
  setQuizzes: (q) => DB.set("ev_quizzes", q),
  getProgress: () => DB.get("ev_progress") || {},
  setProgress: (p) => DB.set("ev_progress", p),
  getMessages: () => DB.get("ev_messages") || [],
  setMessages: (m) => DB.set("ev_messages", m),
  getLoraQueue: () => DB.get("ev_lora_queue") || [],
  setLoraQueue: (l) => DB.set("ev_lora_queue", l),
  getBadges: (uid) => JSON.parse(localStorage.getItem(`ev_badges_${uid}`) || "[]"),
  setBadges: (uid, b) => localStorage.setItem(`ev_badges_${uid}`, JSON.stringify(b)),
};

function defaultSubjects() {
  return [
    { id:"math", name:"Mathematics", icon:"📐", color:"#6C63FF", chapters:[
      { id:"ch1", title:"Algebra Basics", levels:[
        { id:"l1", title:"Variables & Expressions", video:null, pdf:null, xp:100 },
        { id:"l2", title:"Linear Equations",        video:null, pdf:null, xp:120 },
        { id:"l3", title:"Quadratic Equations",     video:null, pdf:null, xp:150 },
      ]},
      { id:"ch2", title:"Geometry", levels:[
        { id:"l4", title:"Points & Lines", video:null, pdf:null, xp:100 },
        { id:"l5", title:"Triangles",      video:null, pdf:null, xp:120 },
      ]},
    ]},
    { id:"science", name:"Science", icon:"🔬", color:"#00C9A7", chapters:[
      { id:"ch1", title:"Living World", levels:[
        { id:"l1", title:"Cell Structure",  video:null, pdf:null, xp:100 },
        { id:"l2", title:"Photosynthesis",  video:null, pdf:null, xp:120 },
      ]},
      { id:"ch2", title:"Physics Fundamentals", levels:[
        { id:"l3", title:"Motion & Forces", video:null, pdf:null, xp:130 },
        { id:"l4", title:"Energy",           video:null, pdf:null, xp:140 },
      ]},
    ]},
    { id:"social", name:"Social Studies", icon:"🌍", color:"#FF6B6B", chapters:[
      { id:"ch1", title:"History", levels:[
        { id:"l1", title:"Ancient Civilizations", video:null, pdf:null, xp:100 },
        { id:"l2", title:"Medieval Era",          video:null, pdf:null, xp:120 },
        { id:"l3", title:"Modern History",        video:null, pdf:null, xp:150 },
      ]},
      { id:"ch2", title:"Geography", levels:[
        { id:"l4", title:"Physical Geography", video:null, pdf:null, xp:110 },
        { id:"l5", title:"Climate",            video:null, pdf:null, xp:120 },
        { id:"l6", title:"Maps",               video:null, pdf:null, xp:130 },
      ]},
    ]},
    { id:"english", name:"English", icon:"📚", color:"#FFB347", chapters:[
      { id:"ch1", title:"Grammar", levels:[
        { id:"l1", title:"Parts of Speech", video:null, pdf:null, xp:100 },
        { id:"l2", title:"Tenses",          video:null, pdf:null, xp:120 },
      ]},
    ]},
  ];
}

//XP / LEVEL helpers 
function calcLevel(xp) {
  const t = [0,100,250,500,900,1400,2000,2800,3700,5000];
  for (let i=t.length-1;i>=0;i--) if(xp>=t[i]) return i+1;
  return 1;
}
function xpForNext(xp) {
  const t = [100,250,500,900,1400,2000,2800,3700,5000,7000];
  return t[Math.min(calcLevel(xp)-1, t.length-1)];
}
function getBadgeEmoji(level) {
  return ["🌱","🌿","🌳","⭐","🌟","💫","🏆","👑","💎","🔥"][Math.min(level-1,9)];
}

//BADGE DEFINITIONS
const BADGE_DEFS = [
  { id:"streak_3",    icon:"🔥",  name:"On Fire",         desc:"3-day streak",         check:(s)=>s.streak>=3 },
  { id:"streak_7",    icon:"🌟",  name:"Week Warrior",    desc:"7-day streak",         check:(s)=>s.streak>=7 },
  { id:"streak_30",   icon:"💎",  name:"Unstoppable",     desc:"30-day streak",        check:(s)=>s.streak>=30 },
  { id:"xp_100",      icon:"⭐",  name:"First Steps",     desc:"Earn 100 XP",          check:(s)=>s.xp>=100 },
  { id:"xp_500",      icon:"🚀",  name:"Rising Star",     desc:"Earn 500 XP",          check:(s)=>s.xp>=500 },
  { id:"xp_1000",     icon:"🎯",  name:"XP Explorer",     desc:"Earn 1000 XP",         check:(s)=>s.xp>=1000 },
  { id:"xp_5000",     icon:"👑",  name:"Legend",          desc:"Earn 5000 XP",         check:(s)=>s.xp>=5000 },
  { id:"level_3",     icon:"🌿",  name:"Growing Mind",    desc:"Reach Level 3",        check:(s)=>calcLevel(s.xp)>=3 },
  { id:"level_5",     icon:"🌳",  name:"Knowledge Tree",  desc:"Reach Level 5",        check:(s)=>calcLevel(s.xp)>=5 },
  { id:"quiz_first",  icon:"📝",  name:"Quiz Starter",    desc:"Complete first quiz",  check:(s)=>(s.quizCount||0)>=1 },
  { id:"quiz_5",      icon:"🎯",  name:"Quiz Hunter",     desc:"Complete 5 quizzes",   check:(s)=>(s.quizCount||0)>=5 },
  { id:"quiz_perfect",icon:"💯",  name:"Perfect Score",   desc:"100% on a quiz",       check:(s)=>!!s.perfectQuiz },
  { id:"lvl_done_1",  icon:"✅",  name:"First Win",       desc:"Complete 1 level",     check:(s)=>(s.levelsCompleted||0)>=1 },
  { id:"lvl_done_10", icon:"🎖️", name:"Committed",       desc:"Complete 10 levels",   check:(s)=>(s.levelsCompleted||0)>=10 },
  { id:"lvl_done_25", icon:"🥇",  name:"Achiever",        desc:"Complete 25 levels",   check:(s)=>(s.levelsCompleted||0)>=25 },
  { id:"multi_sub",   icon:"📚",  name:"Scholar",         desc:"Study 3+ subjects",    check:(s)=>(s.subjectsStudied||0)>=3 },
  { id:"helper",      icon:"💬",  name:"Helper",          desc:"Send 5+ messages",     check:(s)=>(s.messageCount||0)>=5 },
];

function checkBadges(userStats, userId) {
  const earned = DB.getBadges(userId);
  const newlyEarned = [];
  for (const b of BADGE_DEFS) {
    if (!earned.includes(b.id) && b.check(userStats)) {
      earned.push(b.id);
      newlyEarned.push(b);
    }
  }
  if (newlyEarned.length) DB.setBadges(userId, earned);
  return newlyEarned;
}

//AVATARS
const AVATARS = [
  { id:"warrior", name:"Scholar",  emoji:"🧑‍🎓", bg:"#6C63FF" },
  { id:"wizard",  name:"Wizard",   emoji:"🧙",   bg:"#00C9A7" },
  { id:"explorer",name:"Explorer", emoji:"🧭",   bg:"#FF6B6B" },
  { id:"ninja",   name:"Ninja",    emoji:"🥷",   bg:"#FFB347" },
  { id:"robot",   name:"Cyborg",   emoji:"🤖",   bg:"#4ECDC4" },
  { id:"fairy",   name:"Mystic",   emoji:"🧚",   bg:"#C77DFF" },
];

//DESIGN TOKENS
const G = {
  bg:"#0A0E1A", card:"#111827", card2:"#1A2235", border:"#1E2D45",
  accent:"#6C63FF", accent2:"#00C9A7", gold:"#FFB347",
  text:"#E8EDF5", muted:"#6B7A99", success:"#00C9A7",
  danger:"#FF6B6B", warning:"#FFB347",
};

const css = `
  @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Nunito:wght@400;600;700;800&display=swap');
  *{margin:0;padding:0;box-sizing:border-box;}
  body{background:${G.bg};color:${G.text};font-family:'Nunito',sans-serif;min-height:100vh;}
  ::-webkit-scrollbar{width:5px;}::-webkit-scrollbar-track{background:#0d1425;}::-webkit-scrollbar-thumb{background:#2a3a5c;border-radius:3px;}
  .orb{font-family:'Orbitron',monospace;}
  .btn{padding:10px 22px;border-radius:12px;border:none;cursor:pointer;font-family:'Nunito',sans-serif;font-weight:700;font-size:15px;transition:all .2s;}
  .btn-primary{background:linear-gradient(135deg,#6C63FF,#9D50BB);color:#fff;}
  .btn-primary:hover{transform:translateY(-2px);box-shadow:0 6px 20px rgba(108,99,255,.4);}
  .btn-success{background:linear-gradient(135deg,#00C9A7,#00a08a);color:#fff;}
  .btn-success:hover{transform:translateY(-2px);}
  .btn-danger{background:linear-gradient(135deg,#FF6B6B,#d94f4f);color:#fff;}
  .btn-ghost{background:transparent;color:${G.text};border:1.5px solid ${G.border};}
  .btn-ghost:hover{border-color:${G.accent};color:${G.accent};}
  .input{background:${G.card2};border:1.5px solid ${G.border};border-radius:12px;padding:11px 16px;color:${G.text};font-family:'Nunito',sans-serif;font-size:15px;width:100%;outline:none;transition:border .2s;}
  .input:focus{border-color:${G.accent};}
  .input::placeholder{color:${G.muted};}
  .card{background:${G.card};border:1px solid ${G.border};border-radius:20px;padding:24px;}
  .glow{box-shadow:0 0 30px rgba(108,99,255,.15);}
  .badge-chip{display:inline-flex;align-items:center;gap:5px;padding:4px 12px;border-radius:20px;font-size:12px;font-weight:700;}
  .bc-purple{background:rgba(108,99,255,.2);color:#a89ff5;border:1px solid rgba(108,99,255,.3);}
  .bc-green{background:rgba(0,201,167,.2);color:#4dd9c0;border:1px solid rgba(0,201,167,.3);}
  .bc-gold{background:rgba(255,179,71,.2);color:#ffd190;border:1px solid rgba(255,179,71,.3);}
  .bc-red{background:rgba(255,107,107,.2);color:#ff9898;border:1px solid rgba(255,107,107,.3);}
  .xp-bar{height:8px;background:${G.card2};border-radius:4px;overflow:hidden;}
  .xp-fill{height:100%;background:linear-gradient(90deg,#6C63FF,#00C9A7);border-radius:4px;transition:width .6s ease;}
  .fade-in{animation:fadeIn .4s ease;}
  @keyframes fadeIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
  .slide-in{animation:slideIn .3s ease;}
  @keyframes slideIn{from{transform:translateX(-20px);opacity:0}to{transform:translateX(0);opacity:1}}
  .star-bg{background:radial-gradient(ellipse at 20% 50%,rgba(108,99,255,.08) 0%,transparent 50%),radial-gradient(ellipse at 80% 20%,rgba(0,201,167,.06) 0%,transparent 50%),${G.bg};}
  .level-node{width:64px;height:64px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:all .3s;position:relative;font-size:20px;font-weight:800;border:3px solid transparent;}
  .level-node:hover:not(.lk){transform:scale(1.15);}
  .ln-done{background:linear-gradient(135deg,#00C9A7,#007a66);box-shadow:0 4px 15px rgba(0,201,167,.4);}
  .ln-active{background:linear-gradient(135deg,#6C63FF,#9D50BB);box-shadow:0 4px 20px rgba(108,99,255,.5);animation:nodePulse 2s infinite;}
  .ln-locked{background:${G.card2};border:2px solid ${G.border};opacity:.5;cursor:not-allowed;filter:grayscale(1);}
  @keyframes nodePulse{0%,100%{box-shadow:0 4px 20px rgba(108,99,255,.5)}50%{box-shadow:0 4px 30px rgba(108,99,255,.8)}}
  .flame{animation:flicker 1s infinite alternate;}
  @keyframes flicker{from{transform:scale(1)}to{transform:scale(1.1)rotate(5deg)}}
  .modal-ov{position:fixed;inset:0;background:rgba(0,0,0,.7);backdrop-filter:blur(4px);z-index:500;display:flex;align-items:center;justify-content:center;padding:20px;}
  .modal{background:${G.card};border:1px solid ${G.border};border-radius:24px;padding:32px;width:100%;max-width:520px;max-height:85vh;overflow-y:auto;}
  .tab-pill{padding:9px 18px;border-radius:10px;cursor:pointer;font-weight:700;transition:all .2s;font-size:14px;}
  .tab-pill.active{background:linear-gradient(135deg,#6C63FF,#9D50BB);color:#fff;}
  .tab-pill:not(.active){color:${G.muted};}
  .tab-pill:not(.active):hover{color:${G.text};background:${G.card2};}
  .offline-banner{background:rgba(255,179,71,.15);border-bottom:1px solid rgba(255,179,71,.3);padding:6px 16px;text-align:center;font-size:13px;color:#ffd190;font-weight:700;}
  .badge-pop{animation:badgePop .5s cubic-bezier(.175,.885,.32,1.275);}
  @keyframes badgePop{from{transform:translateX(-50%) scale(0.3);opacity:0}to{transform:translateX(-50%) scale(1);opacity:1}}
  .ai-loader-dot{width:10px;height:10px;border-radius:50%;background:#6C63FF;animation:bounce 1s ease infinite;}
  @keyframes bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-12px)}}
  textarea.input{resize:vertical;min-height:80px;}
`;


export default function EduVerse() {
  const [page, setPage] = useState("splash");
  const [currentUser, setCurrentUser] = useState(null);
  const [toast, setToast] = useState(null);
  const [loraOnline, setLoraOnline] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [newBadge, setNewBadge] = useState(null);
  const badgeTimer = useRef(null);

  useEffect(() => {
    // Seed principal
    const users = DB.getUsers();
    if (!users.find(u => u.role === "principal")) {
      DB.setUsers([...users, { id:"principal_1", email:"principal@school.edu", password:"principal123", role:"principal", name:"School Principal", createdAt:Date.now() }]);
    }
    setTimeout(() => setLoraOnline(Math.random() > 0.3), 2000);

    // Online / offline listeners
    const goOnline  = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener("online",  goOnline);
    window.addEventListener("offline", goOffline);
    return () => { window.removeEventListener("online", goOnline); window.removeEventListener("offline", goOffline); };
  }, []);

  function showToast(msg, type="success") {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  }

  function showBadge(badge) {
    setNewBadge(badge);
    clearTimeout(badgeTimer.current);
    badgeTimer.current = setTimeout(() => setNewBadge(null), 3500);
  }

  function login(user) {
    const users = DB.getUsers();
    const idx = users.findIndex(u => u.id === user.id);
    if (idx >= 0) {
      const now = Date.now();
      const last = users[idx].lastActive || 0;
      const diffDays = Math.floor((now - last) / 86400000);
      let streak = users[idx].streak || 0;
      if (diffDays === 1) streak++;
      else if (diffDays > 1) streak = 1;
      users[idx].lastActive = now;
      users[idx].streak = streak;
      // Check early bird / night owl
      const hour = new Date().getHours();
      if (hour < 7)  users[idx].earlyBird = true;
      if (hour >= 22) users[idx].nightOwl  = true;
      DB.setUsers(users);
      user = { ...user, ...users[idx] };
    }
    setCurrentUser(user);
    if (user.role === "student") {
      if (!user.avatar) setPage("create-profile");
      else setPage("student-home");
    } else if (user.role === "teacher")    setPage("teacher-home");
    else if (user.role === "principal")    setPage("principal-home");
  }

  function logout() { setCurrentUser(null); setPage("splash"); }

  function awardXP(amount, extraStats = {}) {
    const users = DB.getUsers();
    const idx = users.findIndex(u => u.id === currentUser.id);
    if (idx < 0) return;
    users[idx].xp = (users[idx].xp || 0) + amount;
    Object.entries(extraStats).forEach(([k,v]) => {
      users[idx][k] = typeof v === "boolean" ? v : (users[idx][k] || 0) + v;
    });
    DB.setUsers(users);
    const updated = { ...currentUser, ...users[idx] };
    setCurrentUser(updated);

    // LoRa queue
    const q = DB.getLoraQueue();
    q.push({ userId: currentUser.id, xp: users[idx].xp, ts: Date.now(), synced: false });
    DB.setLoraQueue(q);

    // Offline queue
    if (!navigator.onLine) {
      queueOfflineAction({ type: "xp_award", userId: currentUser.id, amount, ts: Date.now() });
    }

    // Badge check
    const newBadges = checkBadges(users[idx], currentUser.id);
    if (newBadges.length > 0) {
      newBadges.forEach((b, i) => setTimeout(() => showBadge(b), i * 3600));
    }

    showToast(`+${amount} XP earned! 🎉`, "success");
  }

  return (
    <>
      <style>{css}</style>
      {!isOnline && <div className="offline-banner">📡 You're offline — data saved locally, will sync when reconnected</div>}
      <Toast toast={toast} />
      <BadgePopup badge={newBadge} />
      <LoraIndicator online={loraOnline} pending={DB.getLoraQueue().filter(q=>!q.synced).length} />

      {page === "splash"          && <SplashPage setPage={setPage} />}
      {page === "signup"          && <SignupPage setPage={setPage} showToast={showToast} />}
      {page === "login"           && <LoginPage  setPage={setPage} onLogin={login} showToast={showToast} />}
      {page === "parent-login"    && <ParentLoginPage setPage={setPage} showToast={showToast} />}
      {page === "parent-home"     && <ParentHome setPage={setPage} showToast={showToast} />}
      {page === "create-profile"  && <CreateProfile currentUser={currentUser} setCurrentUser={setCurrentUser} setPage={setPage} showToast={showToast} />}
      {page === "student-home"    && <StudentHome currentUser={currentUser} setPage={setPage} onLogout={logout} awardXP={awardXP} showToast={showToast} setCurrentUser={setCurrentUser} />}
      {page === "teacher-home"    && <TeacherHome currentUser={currentUser} onLogout={logout} showToast={showToast} />}
      {page === "principal-home"  && <PrincipalHome currentUser={currentUser} onLogout={logout} showToast={showToast} />}
    </>
  );
}

//BADGE POPUP
function BadgePopup({ badge }) {
  if (!badge) return null;
  return (
    <div className="badge-pop" style={{ position:"fixed", top:70, left:"50%", transform:"translateX(-50%)", zIndex:9999, background:`linear-gradient(135deg,rgba(108,99,255,.25),${G.card})`, border:"2px solid #6C63FF", borderRadius:20, padding:"20px 32px", textAlign:"center", boxShadow:"0 8px 40px rgba(108,99,255,.5)", minWidth:260 }}>
      <div style={{ fontSize:11, color:"#a89ff5", fontWeight:700, letterSpacing:2, textTransform:"uppercase", marginBottom:6 }}>🏅 Achievement Unlocked!</div>
      <div style={{ fontSize:48, marginBottom:6 }}>{badge.icon}</div>
      <div style={{ fontSize:18, fontWeight:800 }}>{badge.name}</div>
      <div style={{ fontSize:13, color:G.muted, marginTop:4 }}>{badge.desc}</div>
    </div>
  );
}

//TOAST
function Toast({ toast }) {
  if (!toast) return null;
  const c = { success:G.success, error:G.danger, info:G.accent, warning:G.warning };
  return (
    <div style={{ position:"fixed", top:20, right:20, zIndex:9998, background:G.card, border:`1.5px solid ${c[toast.type]||G.accent}`, borderRadius:14, padding:"12px 20px", color:G.text, fontWeight:700, fontSize:14, maxWidth:300, boxShadow:"0 8px 30px rgba(0,0,0,.4)", display:"flex", alignItems:"center", gap:10, animation:"fadeIn .3s ease" }}>
      <span>{toast.type==="success"?"✅":toast.type==="error"?"❌":toast.type==="warning"?"⚠️":"ℹ️"}</span>{toast.msg}
    </div>
  );
}

//LORA INDICATOR
function LoraIndicator({ online, pending }) {
  return (
    <div style={{ position:"fixed", bottom:72, right:16, background:G.card, border:`1px solid ${G.border}`, borderRadius:12, padding:"8px 14px", fontSize:12, display:"flex", alignItems:"center", gap:8, zIndex:100 }}>
      <div style={{ width:7, height:7, borderRadius:"50%", background:online?"#00C9A7":G.muted, boxShadow:online?"0 0 8px #00C9A7":"none", animation:"flicker 1.5s infinite" }}></div>
      <span style={{ color:G.muted }}>LoRa:</span>
      <span style={{ fontWeight:700, color:online?G.success:G.muted }}>{online?"Synced":"Offline"}</span>
      {pending>0 && <span style={{ background:G.warning, color:"#000", borderRadius:10, padding:"1px 7px", fontWeight:700 }}>{pending}</span>}
    </div>
  );
}

//SPLASH
function SplashPage({ setPage }) {
  return (
    <div className="star-bg" style={{ minHeight:"100vh", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:24 }}>
      <div style={{ textAlign:"center", maxWidth:500 }} className="fade-in">
        <div style={{ fontSize:80, marginBottom:16 }}>🎓</div>
        <h1 className="orb" style={{ fontSize:42, background:"linear-gradient(135deg,#6C63FF,#00C9A7)", WebkitBackgroundClip:"text", WebkitTextFillColor:"transparent", marginBottom:8 }}>EduVerse</h1>
        <p style={{ color:G.muted, fontSize:17, marginBottom:6 }}>Learn Anywhere. Grow Everywhere.</p>
        <p style={{ color:G.muted, fontSize:13, marginBottom:36 }}>📡 Works offline · LoRa synced · AI-powered · For rural students</p>
        <div style={{ display:"flex", gap:14, justifyContent:"center", flexWrap:"wrap", marginBottom:32 }}>
          <button className="btn btn-primary" style={{ fontSize:16, padding:"14px 36px" }} onClick={()=>setPage("signup")}>Get Started 🚀</button>
          <button className="btn btn-ghost"   style={{ fontSize:16, padding:"14px 36px" }} onClick={()=>setPage("login")}>Student Login</button>
        </div>
        <button onClick={()=>setPage("parent-login")} style={{ background:"rgba(255,179,71,.15)", border:"1px solid rgba(255,179,71,.3)", color:"#ffd190", borderRadius:12, padding:"10px 24px", cursor:"pointer", fontWeight:700, fontSize:14, marginBottom:40 }}>
          👨‍👩‍👧 Parent Portal
        </button>
        <div style={{ display:"flex", gap:28, justifyContent:"center", flexWrap:"wrap" }}>
          {[["📚","Learn","Structured subjects"],["🤖","AI Coach","Weak area detection"],["🏆","Compete","XP leaderboard"],["📡","Offline","LoRa sync tech"]].map(([ic,t,s])=>(
            <div key={t} style={{ textAlign:"center" }}>
              <div style={{ fontSize:30 }}>{ic}</div>
              <div style={{ fontWeight:700, marginTop:4, fontSize:14 }}>{t}</div>
              <div style={{ color:G.muted, fontSize:12 }}>{s}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

//SIGNUP
function SignupPage({ setPage, showToast }) {
  const [form, setForm] = useState({ name:"", email:"", password:"", confirm:"", role:"student", accessKey:"" });
  function handleSubmit() {
    if (!form.name||!form.email||!form.password) return showToast("Fill all fields","error");
    if (form.password !== form.confirm) return showToast("Passwords don't match","error");
    if (form.role==="teacher" && form.accessKey!=="TEACH2024") return showToast("Invalid teacher key","error");
    const users = DB.getUsers();
    if (users.find(u=>u.email===form.email)) return showToast("Email already registered","error");
    DB.setUsers([...users,{ id:`u_${Date.now()}`, email:form.email, password:form.password, role:form.role, name:form.name, xp:0, streak:0, createdAt:Date.now(), avatar:null }]);
    showToast("Account created! Please login.","success");
    setPage("login");
  }
  return (
    <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:G.bg, padding:20 }}>
      <div className="card glow fade-in" style={{ width:"100%", maxWidth:440 }}>
        <div style={{ textAlign:"center", marginBottom:24 }}>
          <div style={{ fontSize:48 }}>🎓</div>
          <h2 className="orb" style={{ fontSize:22, color:G.accent }}>Join EduVerse</h2>
        </div>
        <div style={{ display:"flex", gap:10, marginBottom:20 }}>
          {["student","teacher"].map(r=>(
            <button key={r} onClick={()=>setForm({...form,role:r})} className={`btn ${form.role===r?"btn-primary":"btn-ghost"}`} style={{ flex:1 }}>{r==="student"?"🧑‍🎓 Student":"👩‍🏫 Teacher"}</button>
          ))}
        </div>
        {[["name","Full Name","text","👤"],["email","Gmail Address","email","📧"],["password","Password","password","🔒"],["confirm","Confirm Password","password","🔒"]].map(([k,p,t,ic])=>(
          <div key={k} style={{ marginBottom:14 }}>
            <label style={{ fontSize:13, color:G.muted, marginBottom:5, display:"block" }}>{ic} {p}</label>
            <input className="input" type={t} placeholder={p} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})} />
          </div>
        ))}
        {form.role==="teacher"&&(
          <div style={{ marginBottom:14 }}>
            <label style={{ fontSize:13, color:G.muted, marginBottom:5, display:"block" }}>🔑 Teacher Access Key</label>
            <input className="input" placeholder="Enter access key" value={form.accessKey} onChange={e=>setForm({...form,accessKey:e.target.value})} />
          </div>
        )}
        <button className="btn btn-primary" style={{ width:"100%", marginTop:8 }} onClick={handleSubmit}>Create Account 🚀</button>
        <p style={{ textAlign:"center", color:G.muted, marginTop:16, fontSize:14 }}>Already have account? <span style={{ color:G.accent, cursor:"pointer", fontWeight:700 }} onClick={()=>setPage("login")}>Login</span></p>
      </div>
    </div>
  );
}

//LOGIN
function LoginPage({ setPage, onLogin, showToast }) {
  const [form, setForm] = useState({ email:"", password:"" });
  function handleLogin() {
    const user = DB.getUsers().find(u=>u.email===form.email&&u.password===form.password);
    if (!user) return showToast("Invalid credentials","error");
    showToast(`Welcome back, ${user.name}! 👋`,"success");
    onLogin(user);
  }
  return (
    <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:G.bg, padding:20 }}>
      <div className="card glow fade-in" style={{ width:"100%", maxWidth:400 }}>
        <div style={{ textAlign:"center", marginBottom:28 }}>
          <div style={{ fontSize:48 }}>🔐</div>
          <h2 className="orb" style={{ fontSize:22, color:G.accent }}>Welcome Back</h2>
        </div>
        {[["email","Gmail Address","email","📧"],["password","Password","password","🔒"]].map(([k,p,t,ic])=>(
          <div key={k} style={{ marginBottom:16 }}>
            <label style={{ fontSize:13, color:G.muted, marginBottom:5, display:"block" }}>{ic} {p}</label>
            <input className="input" type={t} placeholder={p} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})} onKeyDown={e=>e.key==="Enter"&&handleLogin()} />
          </div>
        ))}
        <button className="btn btn-primary" style={{ width:"100%", marginTop:8 }} onClick={handleLogin}>Login →</button>
        <div style={{ marginTop:16, background:G.card2, borderRadius:12, padding:14 }}>
          <p style={{ color:G.muted, fontSize:12 }}>Principal: principal@school.edu / principal123</p>
        </div>
        <div style={{ display:"flex", justifyContent:"space-between", marginTop:16 }}>
          <span style={{ color:G.muted, fontSize:14 }}>New here? <span style={{ color:G.accent, cursor:"pointer", fontWeight:700 }} onClick={()=>setPage("signup")}>Sign up</span></span>
          <span style={{ color:G.warning, cursor:"pointer", fontSize:14, fontWeight:700 }} onClick={()=>setPage("parent-login")}>👨‍👩‍👧 Parents</span>
        </div>
      </div>
    </div>
  );
}

//PARENT LOGIN
function ParentLoginPage({ setPage, showToast }) {
  const [form, setForm] = useState({ phone:"", pin:"", studentEmail:"" });
  const [mode, setMode] = useState("login");
  function handleLogin() {
    const parents = JSON.parse(localStorage.getItem("ev_parents")||"[]");
    const p = parents.find(x=>x.phone===form.phone&&x.pin===form.pin);
    if (!p) return showToast("Invalid phone or PIN","error");
    localStorage.setItem("ev_parent_session", JSON.stringify(p));
    showToast(`Welcome! Viewing ${p.studentName}'s progress`,"success");
    setPage("parent-home");
  }
  function handleRegister() {
    if (!form.phone||!form.pin||!form.studentEmail) return showToast("Fill all fields","error");
    const student = DB.getUsers().find(u=>u.email===form.studentEmail&&u.role==="student");
    if (!student) return showToast("Student email not found","error");
    const parents = JSON.parse(localStorage.getItem("ev_parents")||"[]");
    if (parents.find(p=>p.phone===form.phone)) return showToast("Phone already registered","error");
    const np = { id:`p_${Date.now()}`, phone:form.phone, pin:form.pin, studentId:student.id, studentName:student.name, studentEmail:student.email };
    localStorage.setItem("ev_parents", JSON.stringify([...parents,np]));
    showToast("Parent account created! Login now.","success");
    setMode("login");
  }
  return (
    <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:G.bg, padding:20 }}>
      <div className="card glow fade-in" style={{ width:"100%", maxWidth:420 }}>
        <div style={{ textAlign:"center", marginBottom:24 }}>
          <div style={{ fontSize:52 }}>👨‍👩‍👧</div>
          <h2 className="orb" style={{ fontSize:20, color:G.accent }}>Parent Portal</h2>
          <p style={{ color:G.muted, fontSize:13, marginTop:4 }}>Track your child's learning journey</p>
        </div>
        <div style={{ display:"flex", gap:10, marginBottom:20 }}>
          {["login","register"].map(m=><button key={m} onClick={()=>setMode(m)} className={`btn ${mode===m?"btn-primary":"btn-ghost"}`} style={{ flex:1, textTransform:"capitalize" }}>{m}</button>)}
        </div>
        {[["phone","Phone Number","tel","📱"],["pin","4-digit PIN","password","🔒"],...(mode==="register"?[["studentEmail","Child's School Email","email","🧑‍🎓"]]:[])].map(([k,p,t,ic])=>(
          <div key={k} style={{ marginBottom:14 }}>
            <label style={{ fontSize:13, color:G.muted, marginBottom:5, display:"block" }}>{ic} {p}</label>
            <input className="input" type={t} placeholder={p} value={form[k]||""} maxLength={k==="pin"?4:undefined} onChange={e=>setForm({...form,[k]:e.target.value})} />
          </div>
        ))}
        <button className="btn btn-primary" style={{ width:"100%", marginTop:8 }} onClick={mode==="login"?handleLogin:handleRegister}>
          {mode==="login"?"View My Child's Progress →":"Create Parent Account"}
        </button>
        <p style={{ textAlign:"center", color:G.muted, marginTop:14, fontSize:13 }}>Student? <span style={{ color:G.accent, cursor:"pointer", fontWeight:700 }} onClick={()=>setPage("login")}>Login here</span></p>
      </div>
    </div>
  );
}

//PARENT HOME
function ParentHome({ setPage, showToast }) {
  const parent = JSON.parse(localStorage.getItem("ev_parent_session")||"null");
  const [tab, setTab] = useState("overview");
  const [smsLog, setSmsLog] = useState(JSON.parse(localStorage.getItem(`ev_sms_${parent?.id}`)||"[]"));
  if (!parent) { setPage("parent-login"); return null; }
  const student = DB.getUsers().find(u=>u.id===parent.studentId);
  if (!student) return <div style={{ minHeight:"100vh", background:G.bg, display:"flex", alignItems:"center", justifyContent:"center", color:G.muted }}>Student not found</div>;

  const progress = DB.getProgress()[student.id]||{};
  const subjects = DB.getSubjects();
  const xp=student.xp||0, level=calcLevel(xp), streak=student.streak||0;
  const completed = Object.values(progress).filter(v=>v==="done").length;
  const subStats = subjects.map(sub=>{
    let tot=0,done=0;
    for(const ch of(sub.chapters||[])) for(const lv of(ch.levels||[])){tot++;if(progress[`${sub.id}-${ch.id}-${lv.id}`]==="done")done++;}
    return { name:sub.name, icon:sub.icon, pct:tot>0?Math.round((done/tot)*100):0 };
  });
  function sendSMS(type, msg) {
    const entry = { id:Date.now(), type, message:msg, time:new Date().toLocaleString() };
    const log = [entry,...smsLog].slice(0,20);
    setSmsLog(log);
    localStorage.setItem(`ev_sms_${parent.id}`, JSON.stringify(log));
    showToast("SMS sent! (simulated)","success");
  }
  function logout() { localStorage.removeItem("ev_parent_session"); setPage("splash"); }
  const tabs=[{id:"overview",icon:"📊",label:"Overview"},{id:"progress",icon:"📚",label:"Progress"},{id:"sms",icon:"📱",label:"SMS Alerts"},{id:"report",icon:"📋",label:"Report"}];
  return (
    <div style={{ minHeight:"100vh", background:G.bg }}>
      <div style={{ background:G.card, borderBottom:`1px solid ${G.border}`, padding:"12px 20px", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
        <div><h1 className="orb" style={{ fontSize:18, color:G.accent }}>EduVerse</h1><p style={{ fontSize:11, color:G.muted }}>Parent Portal</p></div>
        <button className="btn btn-ghost" style={{ padding:"6px 14px", fontSize:13 }} onClick={logout}>Logout</button>
      </div>
      <div style={{ display:"flex", background:G.card, borderBottom:`1px solid ${G.border}`, overflowX:"auto" }}>
        {tabs.map(t=><div key={t.id} onClick={()=>setTab(t.id)} style={{ padding:"12px 20px", cursor:"pointer", borderBottom:`3px solid ${tab===t.id?G.accent:"transparent"}`, color:tab===t.id?G.accent:G.muted, fontWeight:700, fontSize:14, whiteSpace:"nowrap" }}>{t.icon} {t.label}</div>)}
      </div>
      <div style={{ padding:20, maxWidth:700, margin:"0 auto" }}>
        {tab==="overview"&&(
          <div className="fade-in">
            <div style={{ background:`linear-gradient(135deg,rgba(108,99,255,.15),${G.card})`, border:`1px solid rgba(108,99,255,.3)`, borderRadius:20, padding:24, marginBottom:20, display:"flex", gap:16, alignItems:"center" }}>
              <div style={{ fontSize:56 }}>🧑‍🎓</div>
              <div>
                <h2 style={{ fontSize:20, fontWeight:800 }}>{student.name}</h2>
                <p style={{ color:G.muted, fontSize:14 }}>{student.grade} · {student.school}</p>
                <div style={{ display:"flex", gap:8, marginTop:8, flexWrap:"wrap" }}>
                  <span className="badge-chip bc-purple">{getBadgeEmoji(level)} Level {level}</span>
                  <span className="badge-chip bc-green">⚡ {xp} XP</span>
                  <span className="badge-chip bc-gold">🔥 {streak} day streak</span>
                </div>
              </div>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12, marginBottom:20 }}>
              {[["✅",completed,"Levels Done"],["📚",subjects.length,"Subjects"],["🏅",DB.getBadges(student.id).length,"Badges"]].map(([ic,v,l])=>(
                <div key={l} className="card" style={{ textAlign:"center", padding:16 }}>
                  <div style={{ fontSize:28 }}>{ic}</div>
                  <div className="orb" style={{ fontSize:22, color:G.accent, margin:"4px 0" }}>{v}</div>
                  <div style={{ color:G.muted, fontSize:12 }}>{l}</div>
                </div>
              ))}
            </div>
            <div className="card">
              <h3 style={{ fontWeight:700, marginBottom:14 }}>📱 Quick SMS</h3>
              <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>
                <button onClick={()=>sendSMS("progress",`EduVerse: ${student.name} completed ${completed} levels, earned ${xp} XP! Streak: ${streak} days 🎓`)} style={{ background:"rgba(0,201,167,.15)", border:"1px solid rgba(0,201,167,.3)", color:"#4dd9c0", borderRadius:10, padding:"8px 14px", cursor:"pointer", fontSize:13, fontWeight:700 }}>📊 Progress Report</button>
                <button onClick={()=>sendSMS("streak",`EduVerse: ${student.name} is on a ${streak}-day streak! 🔥 Keep encouraging them!`)} style={{ background:"rgba(255,179,71,.15)", border:"1px solid rgba(255,179,71,.3)", color:"#ffd190", borderRadius:10, padding:"8px 14px", cursor:"pointer", fontSize:13, fontWeight:700 }}>🔥 Streak Alert</button>
              </div>
            </div>
          </div>
        )}
        {tab==="progress"&&(
          <div className="fade-in">
            <h2 style={{ fontSize:18, fontWeight:800, marginBottom:20 }}>📚 Subject Progress</h2>
            {subStats.map(s=>(
              <div key={s.name} className="card" style={{ marginBottom:12 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:10 }}><span style={{ fontSize:24 }}>{s.icon}</span><span style={{ fontWeight:700 }}>{s.name}</span></div>
                  <span className="orb" style={{ fontSize:14, color:s.pct>=70?G.success:s.pct>=40?G.warning:G.danger }}>{s.pct}%</span>
                </div>
                <div className="xp-bar" style={{ height:10 }}><div style={{ height:"100%", width:`${s.pct}%`, borderRadius:5, background:s.pct>=70?`linear-gradient(90deg,${G.success},#00a08a)`:s.pct>=40?`linear-gradient(90deg,${G.warning},#e89a30)`:`linear-gradient(90deg,${G.danger},#d94f4f)`, transition:"width .6s" }} /></div>
              </div>
            ))}
          </div>
        )}
        {tab==="sms"&&(
          <div className="fade-in">
            <h2 style={{ fontSize:18, fontWeight:800, marginBottom:8 }}>📱 SMS Log</h2>
            <p style={{ color:G.muted, fontSize:13, marginBottom:20 }}>To: {parent.phone}</p>
            {smsLog.length===0?<div className="card" style={{ textAlign:"center", padding:40 }}><div style={{ fontSize:48 }}>📱</div><p style={{ color:G.muted, marginTop:12 }}>No alerts sent yet</p></div>
            :smsLog.map(s=>(
              <div key={s.id} className="card" style={{ marginBottom:10 }}>
                <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
                  <span className="badge-chip bc-purple">{s.type}</span>
                  <span style={{ color:G.muted, fontSize:12 }}>{s.time}</span>
                </div>
                <p style={{ fontSize:14, color:G.muted, lineHeight:1.5 }}>{s.message}</p>
              </div>
            ))}
          </div>
        )}
        {tab==="report"&&(
          <div className="fade-in">
            <h2 style={{ fontSize:18, fontWeight:800, marginBottom:20 }}>📋 Student Report</h2>
            <div className="card">
              <h3 style={{ fontWeight:700, marginBottom:4 }}>{student.name}</h3>
              <p style={{ color:G.muted, fontSize:13, marginBottom:20 }}>Generated: {new Date().toLocaleDateString()}</p>
              {[["🎓 Level",`Level ${level} ${getBadgeEmoji(level)}`],["⚡ Total XP",`${xp} XP`],["🔥 Streak",`${streak} days`],["✅ Levels Done",`${completed}`],["🏅 Badges",`${DB.getBadges(student.id).length}/${BADGE_DEFS.length}`],["🏫 School",student.school||"—"],["📖 Grade",student.grade||"—"]].map(([k,v])=>(
                <div key={k} style={{ display:"flex", justifyContent:"space-between", padding:"10px 0", borderBottom:`1px solid ${G.border}`, fontSize:14 }}>
                  <span style={{ color:G.muted }}>{k}</span><span style={{ fontWeight:700 }}>{v}</span>
                </div>
              ))}
              <button className="btn btn-primary" style={{ width:"100%", marginTop:20 }} onClick={()=>sendSMS("weekly",`EduVerse Report for ${student.name}: Lv${level}, ${xp}XP, ${streak}-day streak, ${completed} levels done 🎓`)}>📱 Send via SMS</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

//CREATE PROFILE
function CreateProfile({ currentUser, setCurrentUser, setPage, showToast }) {
  const [step, setStep] = useState(1);
  const [selectedAvatar, setSelectedAvatar] = useState(null);
  const [details, setDetails] = useState({ grade:"", school:"", phone:"", bio:"" });
  function save() {
    if (!selectedAvatar) return showToast("Choose a character!","error");
    if (!details.grade||!details.school) return showToast("Fill grade and school","error");
    const users = DB.getUsers();
    const idx = users.findIndex(u=>u.id===currentUser.id);
    users[idx] = { ...users[idx], avatar:selectedAvatar, ...details };
    DB.setUsers(users);
    setCurrentUser({ ...currentUser, avatar:selectedAvatar, ...details });
    showToast("Profile created! 🎉","success");
    setPage("student-home");
  }
  return (
    <div style={{ minHeight:"100vh", background:G.bg, display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}>
      <div className="card glow fade-in" style={{ width:"100%", maxWidth:560 }}>
        <div style={{ textAlign:"center", marginBottom:24 }}>
          <h2 className="orb" style={{ fontSize:22, color:G.accent }}>Create Your Profile</h2>
          <div style={{ display:"flex", gap:8, justifyContent:"center", marginTop:16 }}>
            {[1,2].map(s=><div key={s} style={{ width:40, height:6, borderRadius:3, background:step>=s?"#6C63FF":G.card2 }}></div>)}
          </div>
        </div>
        {step===1&&(
          <div className="slide-in">
            <h3 style={{ marginBottom:20, fontSize:15, color:G.muted }}>Choose your character ✨</h3>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:14, marginBottom:24 }}>
              {AVATARS.map(av=>(
                <div key={av.id} onClick={()=>setSelectedAvatar(av.id)} style={{ background:selectedAvatar===av.id?av.bg+"33":G.card2, border:`2px solid ${selectedAvatar===av.id?av.bg:G.border}`, borderRadius:16, padding:16, textAlign:"center", cursor:"pointer", transition:"all .2s", transform:selectedAvatar===av.id?"scale(1.05)":"scale(1)" }}>
                  <div style={{ fontSize:40 }}>{av.emoji}</div>
                  <div style={{ fontWeight:700, marginTop:6, fontSize:14 }}>{av.name}</div>
                </div>
              ))}
            </div>
            <button className="btn btn-primary" style={{ width:"100%" }} onClick={()=>selectedAvatar?setStep(2):showToast("Pick a character!","error")}>Next →</button>
          </div>
        )}
        {step===2&&(
          <div className="slide-in">
            <h3 style={{ marginBottom:20, fontSize:15, color:G.muted }}>Your details 📋</h3>
            {[["grade","Grade/Class","e.g. 8th Grade","📚"],["school","School Name","Your school","🏫"],["phone","Parent Phone","Optional","📞"]].map(([k,l,p,ic])=>(
              <div key={k} style={{ marginBottom:14 }}>
                <label style={{ fontSize:13, color:G.muted, marginBottom:5, display:"block" }}>{ic} {l}</label>
                <input className="input" placeholder={p} value={details[k]} onChange={e=>setDetails({...details,[k]:e.target.value})} />
              </div>
            ))}
            <div style={{ marginBottom:14 }}>
              <label style={{ fontSize:13, color:G.muted, marginBottom:5, display:"block" }}>✍️ Short Bio</label>
              <textarea className="input" placeholder="Tell us about yourself..." value={details.bio} onChange={e=>setDetails({...details,bio:e.target.value})} />
            </div>
            <div style={{ display:"flex", gap:10 }}>
              <button className="btn btn-ghost" style={{ flex:1 }} onClick={()=>setStep(1)}>← Back</button>
              <button className="btn btn-success" style={{ flex:2 }} onClick={save}>Complete Profile 🎉</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

//STUDENT HOME
function StudentHome({ currentUser, setPage, onLogout, awardXP, showToast, setCurrentUser }) {
  const [activeTab, setActiveTab] = useState("home");
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [selectedLevel, setSelectedLevel] = useState(null);

  const user = DB.getUsers().find(u=>u.id===currentUser.id)||currentUser;
  const xp = user.xp||0, level=calcLevel(xp), nextXP=xpForNext(xp), streak=user.streak||0;
  const avatar = AVATARS.find(a=>a.id===user.avatar)||AVATARS[0];
  const earnedBadges = DB.getBadges(user.id);

  const tabs = [
    { id:"home",        icon:"🏠", label:"Home" },
    { id:"subjects",    icon:"📚", label:"Subjects" },
    { id:"quiz",        icon:"📝", label:"Quizzes" },
    { id:"leaderboard", icon:"🏆", label:"Leaders" },
    { id:"ai",          icon:"🤖", label:"AI Coach" },
    { id:"badges",      icon:"🏅", label:"Badges" },
    { id:"help",        icon:"💬", label:"Help" },
    { id:"profile",     icon:"👤", label:"Profile" },
  ];

  return (
    <div style={{ minHeight:"100vh", background:G.bg }}>
      {/* TOP BAR */}
      <div style={{ background:G.card, borderBottom:`1px solid ${G.border}`, padding:"10px 16px", display:"flex", alignItems:"center", justifyContent:"space-between", position:"sticky", top:0, zIndex:100 }}>
        <h1 className="orb" style={{ fontSize:17, color:G.accent }}>EduVerse</h1>
        <div style={{ display:"flex", alignItems:"center", gap:12 }}>
          <div style={{ display:"flex", alignItems:"center", gap:5 }}>
            <span className="flame">🔥</span>
            <span style={{ fontWeight:800, color:G.warning, fontSize:14 }}>{streak}</span>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:5 }}>
            <span style={{ fontSize:16 }}>{getBadgeEmoji(level)}</span>
            <span className="orb" style={{ fontSize:12, color:G.accent }}>Lv.{level}</span>
          </div>
          <span style={{ fontSize:22, cursor:"pointer" }} onClick={()=>setActiveTab("profile")}>{avatar.emoji}</span>
          <button className="btn btn-ghost" style={{ padding:"5px 12px", fontSize:12 }} onClick={onLogout}>Out</button>
        </div>
      </div>
      {/* XP BAR */}
      <div style={{ padding:"6px 16px 8px", background:G.card, borderBottom:`1px solid ${G.border}` }}>
        <div style={{ display:"flex", justifyContent:"space-between", fontSize:11, color:G.muted, marginBottom:3 }}><span>{xp} XP</span><span>Next: {nextXP} XP</span></div>
        <div className="xp-bar"><div className="xp-fill" style={{ width:`${Math.min((xp/nextXP)*100,100)}%` }}></div></div>
      </div>

      {/* CONTENT */}
      <div style={{ padding:"16px", maxWidth:900, margin:"0 auto", paddingBottom:100 }}>
        {activeTab==="home"        && <StudentDashboard user={user} level={level} xp={xp} streak={streak} avatar={avatar} setActiveTab={setActiveTab} earnedBadges={earnedBadges} />}
        {activeTab==="subjects"    && !selectedSubject && <SubjectList setSelectedSubject={setSelectedSubject} />}
        {activeTab==="subjects"    && selectedSubject && !selectedLevel && <SubjectDetail subject={selectedSubject} setSelectedLevel={setSelectedLevel} goBack={()=>setSelectedSubject(null)} currentUser={user} />}
        {activeTab==="subjects"    && selectedSubject && selectedLevel  && <LevelView level={selectedLevel} subject={selectedSubject} goBack={()=>setSelectedLevel(null)} awardXP={awardXP} showToast={showToast} currentUser={user} />}
        {activeTab==="quiz"        && <QuizSection currentUser={user} awardXP={awardXP} showToast={showToast} />}
        {activeTab==="leaderboard" && <Leaderboard currentUser={user} />}
        {activeTab==="ai"          && <AICoachPage user={user} />}
        {activeTab==="badges"      && <BadgesPage user={user} />}
        {activeTab==="help"        && <HelpSection currentUser={user} showToast={showToast} />}
        {activeTab==="profile"     && <StudentProfile user={user} level={level} xp={xp} streak={streak} avatar={avatar} earnedBadges={earnedBadges} />}
      </div>

      {/* BOTTOM NAV */}
      <div style={{ position:"fixed", bottom:0, left:0, right:0, background:G.card, borderTop:`1px solid ${G.border}`, display:"flex", justifyContent:"space-around", padding:"6px 2px" }}>
        {tabs.map(t=>(
          <div key={t.id} onClick={()=>{setActiveTab(t.id);setSelectedSubject(null);setSelectedLevel(null);}} style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:2, cursor:"pointer", padding:"5px 6px", borderRadius:10, background:activeTab===t.id?"rgba(108,99,255,.15)":"transparent", flex:1 }}>
            <span style={{ fontSize:18 }}>{t.icon}</span>
            <span style={{ fontSize:10, color:activeTab===t.id?G.accent:G.muted, fontWeight:activeTab===t.id?700:400 }}>{t.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

//STUDENT DASHBOARD
function StudentDashboard({ user, level, xp, streak, avatar, setActiveTab, earnedBadges }) {
  const subjects = DB.getSubjects();
  const quizzes  = DB.getQuizzes();
  const progress = DB.getProgress()[user.id]||{};
  const completedLevels = Object.values(progress).filter(v=>v==="done").length;
  return (
    <div className="fade-in">
      {/* Hero */}
      <div style={{ background:`linear-gradient(135deg,${avatar.bg}22,${G.card2})`, border:`1px solid ${G.border}`, borderRadius:24, padding:22, marginBottom:18, display:"flex", alignItems:"center", gap:14 }}>
        <div style={{ fontSize:56 }}>{avatar.emoji}</div>
        <div>
          <h2 style={{ fontSize:20, fontWeight:800 }}>Hey, {user.name}! 👋</h2>
          <p style={{ color:G.muted, fontSize:13 }}>{user.grade} · {user.school}</p>
          <div style={{ display:"flex", gap:8, marginTop:8, flexWrap:"wrap" }}>
            <span className="badge-chip bc-purple">{getBadgeEmoji(level)} Level {level}</span>
            <span className="badge-chip bc-green">⚡ {xp} XP</span>
            <span className="badge-chip bc-gold">🔥 {streak} streak</span>
            <span className="badge-chip bc-red">🏅 {earnedBadges.length} badges</span>
          </div>
        </div>
      </div>
      {/* Stats */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:10, marginBottom:20 }}>
        {[[`📚`,subjects.length,"Subjects"],["✅",completedLevels,"Levels"],["📝",quizzes.length,"Quizzes"],["🏅",earnedBadges.length,"Badges"]].map(([ic,v,l])=>(
          <div key={l} className="card" style={{ textAlign:"center", padding:14 }}>
            <div style={{ fontSize:24 }}>{ic}</div>
            <div className="orb" style={{ fontSize:18, fontWeight:700, color:G.accent, margin:"4px 0" }}>{v}</div>
            <div style={{ color:G.muted, fontSize:11 }}>{l}</div>
          </div>
        ))}
      </div>
      {/* Quick Access */}
      <h3 style={{ fontSize:13, fontWeight:700, marginBottom:12, color:G.muted, letterSpacing:1.5, textTransform:"uppercase" }}>Quick Access</h3>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:12 }}>
        {[["📚","Continue Learning","Pick up where you left off","subjects","#6C63FF"],["🤖","AI Study Coach","Find your weak areas","ai","#00C9A7"],["🏆","Leaderboard","See your rank","leaderboard","#FFB347"],["🏅","Achievements","View your badges","badges","#FF6B6B"]].map(([ic,t,s,tab,clr])=>(
          <div key={t} onClick={()=>setActiveTab(tab)} className="card" style={{ cursor:"pointer", border:`1px solid ${clr}33`, transition:"all .2s", padding:16 }} onMouseEnter={e=>e.currentTarget.style.borderColor=clr} onMouseLeave={e=>e.currentTarget.style.borderColor=clr+"33"}>
            <div style={{ fontSize:28, marginBottom:8 }}>{ic}</div>
            <div style={{ fontWeight:700, fontSize:14 }}>{t}</div>
            <div style={{ color:G.muted, fontSize:12, marginTop:2 }}>{s}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

//AI COACH PAGE
function AICoachPage({ user }) {
  const [loading, setLoading] = useState(true);
  const [analysis, setAnalysis] = useState(null);
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      const subjects = DB.getSubjects();
      const progress = DB.getProgress()[user.id]||{};
      const stats = subjects.map(sub => {
        let tot=0,done=0;
        const chStats=[];
        for(const ch of(sub.chapters||[])){
          let ct=0,cd=0;
          for(const lv of(ch.levels||[])){tot++;ct++;if(progress[`${sub.id}-${ch.id}-${lv.id}`]==="done"){done++;cd++;}}
          chStats.push({ title:ch.title, pct:ct>0?Math.round((cd/ct)*100):0, done:cd, total:ct });
        }
        const pct=tot>0?Math.round((done/tot)*100):0;
        return { id:sub.id, name:sub.name, icon:sub.icon, color:sub.color, pct, completedLevels:done, totalLevels:tot, chapterStats:chStats, status:pct===0?"not_started":pct<40?"struggling":pct<80?"progressing":"strong" };
      });
      const sorted=[...stats].sort((a,b)=>a.pct-b.pct);
      const recs=[];
      const weak=sorted.filter(s=>s.status==="struggling"||s.status==="not_started");
      const strong=sorted.filter(s=>s.status==="strong");
      if(weak.length>0) recs.push({ type:"warning", icon:"⚠️", title:`Focus on ${weak[0].name}`, body:`Only ${weak[0].pct}% done. Aim for 15–20 mins daily.` });
      if(strong.length>0) recs.push({ type:"success", icon:"💪", title:`${strong[0].name} is your strength!`, body:`${strong[0].pct}% complete — excellent work!` });
      if(weak.length>=2) recs.push({ type:"info", icon:"📅", title:"Build a study schedule", body:`${weak.length} subjects need attention. Study one weak topic per day.` });
      recs.push({ type:"tip", icon:"🎯", title:"Pomodoro Technique", body:"Study 25 mins, break 5 mins. Repeat 4 times, then take a long break." });
      setAnalysis({ stats:sorted, recs });
      setLoading(false);
    }, 1400);
    return () => clearTimeout(timer);
  }, [user.id]);

  const statusColor = { not_started:G.muted, struggling:G.danger, progressing:G.warning, strong:G.success };
  const statusLabel = { not_started:"Not Started", struggling:"Needs Focus", progressing:"Progressing", strong:"Strong" };

  if (loading) return (
    <div style={{ textAlign:"center", padding:"60px 20px" }}>
      <div style={{ fontSize:56, marginBottom:20, animation:"spin 2s linear infinite" }}>🤖</div>
      <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
      <h3 style={{ fontSize:18, fontWeight:700, marginBottom:8 }}>Analysing your performance...</h3>
      <p style={{ color:G.muted, fontSize:14, marginBottom:24 }}>AI scanning your study patterns</p>
      <div style={{ display:"flex", gap:8, justifyContent:"center" }}>
        {[0,1,2].map(i=><div key={i} className="ai-loader-dot" style={{ animationDelay:`${i*0.2}s` }} />)}
      </div>
    </div>
  );

  return (
    <div className="fade-in">
      <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:20 }}>
        <div style={{ fontSize:36 }}>🤖</div>
        <div>
          <h2 style={{ fontSize:20, fontWeight:800 }}>AI Study Coach</h2>
          <p style={{ color:G.muted, fontSize:13 }}>Personalised analysis based on your activity</p>
        </div>
      </div>
      {/* Recommendations */}
      <h3 style={{ fontSize:12, fontWeight:700, color:G.muted, letterSpacing:1.5, textTransform:"uppercase", marginBottom:12 }}>Smart Recommendations</h3>
      {analysis.recs.map((r,i)=>(
        <div key={i} style={{ background:G.card, border:`1px solid ${r.type==="warning"?G.danger+"33":r.type==="success"?G.success+"33":r.type==="info"?G.accent+"33":G.gold+"33"}`, borderRadius:14, padding:"14px 16px", marginBottom:10, display:"flex", gap:12, alignItems:"flex-start" }}>
          <span style={{ fontSize:24, flexShrink:0 }}>{r.icon}</span>
          <div><div style={{ fontWeight:700, marginBottom:3 }}>{r.title}</div><div style={{ color:G.muted, fontSize:13, lineHeight:1.6 }}>{r.body}</div></div>
        </div>
      ))}
      {/* Subject breakdown */}
      <h3 style={{ fontSize:12, fontWeight:700, color:G.muted, letterSpacing:1.5, textTransform:"uppercase", margin:"20px 0 12px" }}>Subject Performance</h3>
      {analysis.stats.map(sub=>(
        <div key={sub.id} onClick={()=>setExpanded(expanded===sub.id?null:sub.id)} className="card" style={{ marginBottom:10, cursor:"pointer" }}>
          <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:10 }}>
            <span style={{ fontSize:26 }}>{sub.icon}</span>
            <div style={{ flex:1 }}>
              <div style={{ display:"flex", justifyContent:"space-between" }}>
                <span style={{ fontWeight:700 }}>{sub.name}</span>
                <span style={{ fontSize:12, color:statusColor[sub.status], fontWeight:700 }}>{statusLabel[sub.status]}</span>
              </div>
              <div style={{ color:G.muted, fontSize:12, marginTop:1 }}>{sub.completedLevels}/{sub.totalLevels} levels · {sub.pct}%</div>
            </div>
          </div>
          <div className="xp-bar" style={{ height:8 }}>
            <div style={{ height:"100%", borderRadius:4, width:`${sub.pct}%`, background:sub.pct>=80?`linear-gradient(90deg,${G.success},#00a08a)`:sub.pct>=40?`linear-gradient(90deg,${G.warning},#e89a30)`:`linear-gradient(90deg,${G.danger},#d94f4f)`, transition:"width .6s" }} />
          </div>
          {expanded===sub.id&&(
            <div style={{ marginTop:14, borderTop:`1px solid ${G.border}`, paddingTop:12 }}>
              {sub.chapterStats.map((ch,i)=>(
                <div key={i} style={{ display:"flex", alignItems:"center", gap:10, marginBottom:8 }}>
                  <span style={{ fontSize:12, color:G.muted, width:120, flexShrink:0 }}>{ch.title}</span>
                  <div style={{ flex:1, height:5, background:G.card2, borderRadius:3, overflow:"hidden" }}>
                    <div style={{ height:"100%", width:`${ch.pct}%`, background:ch.pct>=80?G.success:ch.pct>=40?G.warning:G.danger, borderRadius:3, transition:"width .6s" }} />
                  </div>
                  <span style={{ fontSize:11, color:G.muted, width:28, textAlign:"right" }}>{ch.pct}%</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
      {/* Study tips */}
      <div style={{ marginTop:20, background:"linear-gradient(135deg,rgba(108,99,255,.08),rgba(0,201,167,.04))", border:`1px solid ${G.accent}22`, borderRadius:16, padding:20 }}>
        <h3 style={{ fontWeight:700, marginBottom:14 }}>💡 Study Tips</h3>
        {[["🕐","Study at the same time every day"],["📖","Watch the video, then read the PDF"],["✍️","Write notes in your own words"],["🔁","Revisit weak chapters weekly"],["🧘","Break every 25 minutes"]].map(([ic,tip],i)=>(
          <div key={i} style={{ display:"flex", gap:10, marginBottom:8, fontSize:14 }}><span>{ic}</span><span style={{ color:G.muted }}>{tip}</span></div>
        ))}
      </div>
    </div>
  );
}

//BADGES PAGE
function BadgesPage({ user }) {
  const earned = DB.getBadges(user.id);
  const cats = [...new Set(BADGE_DEFS.map(b=>b.id.split("_")[0]))];
  const catNames = { streak:"🔥 Streak", xp:"⚡ XP", level:"🎓 Level", quiz:"📝 Quiz", lvl:"✅ Progress", multi:"📚 Subjects", helper:"💬 Social" };
  return (
    <div className="fade-in">
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
        <h2 style={{ fontSize:20, fontWeight:800 }}>🏅 Achievements</h2>
        <span className="badge-chip bc-purple">{earned.length}/{BADGE_DEFS.length} earned</span>
      </div>
      {/* Progress */}
      <div className="card" style={{ marginBottom:24 }}>
        <div style={{ display:"flex", justifyContent:"space-between", fontSize:13, color:G.muted, marginBottom:8 }}>
          <span>Collection</span><span>{Math.round((earned.length/BADGE_DEFS.length)*100)}%</span>
        </div>
        <div className="xp-bar" style={{ height:12 }}><div className="xp-fill" style={{ width:`${(earned.length/BADGE_DEFS.length)*100}%` }}></div></div>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(130px,1fr))", gap:12 }}>
        {BADGE_DEFS.map(badge=>{
          const isEarned = earned.includes(badge.id);
          return (
            <div key={badge.id} style={{ background:isEarned?`linear-gradient(135deg,${G.card2},${G.card})`:G.card, border:`1.5px solid ${isEarned?"rgba(108,99,255,.5)":G.border}`, borderRadius:16, padding:"16px 10px", textAlign:"center", opacity:isEarned?1:0.4, filter:isEarned?"none":"grayscale(1)", transition:"all .2s", position:"relative" }}>
              {isEarned&&<div style={{ position:"absolute", top:6, right:8, fontSize:10, color:G.success, fontWeight:700 }}>✓</div>}
              <div style={{ fontSize:34, marginBottom:8 }}>{badge.icon}</div>
              <div style={{ fontSize:12, fontWeight:700, marginBottom:2 }}>{badge.name}</div>
              <div style={{ fontSize:11, color:G.muted, lineHeight:1.4 }}>{badge.desc}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

//SUBJECT LIST
function SubjectList({ setSelectedSubject }) {
  return (
    <div className="fade-in">
      <h2 style={{ fontSize:20, fontWeight:800, marginBottom:20 }}>📚 All Subjects</h2>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:14 }}>
        {DB.getSubjects().map(s=>(
          <div key={s.id} onClick={()=>setSelectedSubject(s)} className="card" style={{ cursor:"pointer", background:`linear-gradient(${G.card},${G.card}) padding-box, linear-gradient(135deg,${s.color},transparent) border-box`, border:"2px solid transparent", transition:"transform .2s", padding:20 }} onMouseEnter={e=>e.currentTarget.style.transform="translateY(-4px)"} onMouseLeave={e=>e.currentTarget.style.transform="translateY(0)"}>
            <div style={{ fontSize:42, marginBottom:10 }}>{s.icon}</div>
            <div style={{ fontWeight:800, fontSize:17 }}>{s.name}</div>
            <div style={{ color:G.muted, fontSize:12, marginTop:3 }}>{s.chapters?.length||0} chapters · {s.chapters?.reduce((a,c)=>a+(c.levels?.length||0),0)||0} levels</div>
          </div>
        ))}
      </div>
    </div>
  );
}

//SUBJECT DETAIL (Candy Crush)
function SubjectDetail({ subject, setSelectedLevel, goBack, currentUser }) {
  const progress = DB.getProgress()[currentUser.id]||{};
  return (
    <div className="fade-in">
      <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:20 }}>
        <button className="btn btn-ghost" style={{ padding:"8px 14px" }} onClick={goBack}>← Back</button>
        <span style={{ fontSize:30 }}>{subject.icon}</span>
        <h2 style={{ fontSize:19, fontWeight:800 }}>{subject.name}</h2>
      </div>
      {subject.chapters?.map((ch,ci)=>(
        <div key={ch.id} style={{ marginBottom:32 }}>
          <div style={{ background:G.card2, border:`1px solid ${G.border}`, borderRadius:14, padding:"12px 18px", marginBottom:20, display:"flex", alignItems:"center", gap:10 }}>
            <span style={{ background:subject.color, color:"#fff", borderRadius:8, padding:"3px 12px", fontWeight:700, fontSize:13 }}>Ch {ci+1}</span>
            <span style={{ fontWeight:700 }}>{ch.title}</span>
          </div>
          <div style={{ display:"flex", flexDirection:"column", alignItems:"center" }}>
            {ch.levels?.map((lv,li)=>{
              const key=`${subject.id}-${ch.id}-${lv.id}`;
              const done=progress[key]==="done";
              let unlocked = ci===0&&li===0;
              if(li>0){ const pk=`${subject.id}-${ch.id}-${ch.levels[li-1].id}`; unlocked=progress[pk]==="done"; }
              else if(ci>0){ const pc=subject.chapters[ci-1]; const pl=pc?.levels?.[pc.levels.length-1]; if(pl) unlocked=progress[`${subject.id}-${pc.id}-${pl.id}`]==="done"; }
              const offset=li%2===0?0:50;
              return (
                <div key={lv.id} style={{ display:"flex", flexDirection:"column", alignItems:"center" }}>
                  {li>0&&<div style={{ width:4, height:28, background:done?"#00C9A7":G.card2 }}></div>}
                  <div style={{ marginLeft:offset, position:"relative" }}>
                    <div className={`level-node ${done?"ln-done":unlocked?"ln-active":"ln-locked"}`}
                      onClick={()=>{ if(!unlocked){alert("🔒 Complete the previous level first!");return;} setSelectedLevel({...lv,subject,chapter:ch,key,unlocked,done}); }}>
                      {done?"✅":unlocked?(li+1):"🔒"}
                    </div>
                    <div style={{ position:"absolute", top:68, left:"50%", transform:"translateX(-50%)", width:110, textAlign:"center" }}>
                      <div style={{ fontSize:10, fontWeight:700, color:done?G.success:unlocked?G.text:G.muted }}>{lv.title}</div>
                      <div style={{ fontSize:10, color:G.muted }}>⚡{lv.xp} XP</div>
                    </div>
                  </div>
                  <div style={{ height:40 }}></div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

//LEVEL VIEW 
function LevelView({ level, subject, goBack, awardXP, showToast, currentUser }) {
  const [tab, setTab] = useState("video");
  const [done, setDone] = useState(false);
  function complete() {
    const p=DB.getProgress();
    if(!p[currentUser.id]) p[currentUser.id]={};
    if(p[currentUser.id][level.key]!=="done"){
      p[currentUser.id][level.key]="done";
      DB.setProgress(p);
      // Count completed levels for badges
      const totalDone = Object.values(p[currentUser.id]).filter(v=>v==="done").length;
      awardXP(level.xp||100, { levelsCompleted:1, subjectsStudied:1 });
      setDone(true);
    } else showToast("Already completed!","info");
  }
  return (
    <div className="fade-in">
      <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:18 }}>
        <button className="btn btn-ghost" style={{ padding:"7px 12px" }} onClick={goBack}>← Back</button>
        <div><h2 style={{ fontSize:17, fontWeight:800 }}>{level.title}</h2><p style={{ color:G.muted, fontSize:12 }}>{subject.name} · {level.chapter?.title}</p></div>
      </div>
      <div style={{ display:"flex", gap:8, marginBottom:18, overflowX:"auto" }}>
        {["video","notes","complete"].map(t=><div key={t} className={`tab-pill ${tab===t?"active":""}`} onClick={()=>setTab(t)}>{t==="video"?"📹 Video":t==="notes"?"📄 Notes":"✅ Complete"}</div>)}
      </div>
      {tab==="video"&&<div className="card" style={{ minHeight:260, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:14 }}>{level.video?<video controls src={level.video} style={{ width:"100%", borderRadius:12, maxHeight:300 }} />:<><div style={{ fontSize:56 }}>🎬</div><p style={{ color:G.muted }}>No video attached yet</p><p style={{ color:G.muted, fontSize:13 }}>Teacher will add video soon</p></>}</div>}
      {tab==="notes"&&<div className="card" style={{ minHeight:260, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:14 }}>{level.pdf?<embed src={level.pdf} type="application/pdf" width="100%" height="400px" style={{ borderRadius:12 }} />:<><div style={{ fontSize:56 }}>📄</div><p style={{ color:G.muted }}>No PDF notes yet</p></>}</div>}
      {tab==="complete"&&<div className="card" style={{ textAlign:"center", padding:40 }}>{done||level.done?<><div style={{ fontSize:60, marginBottom:14 }}>🎉</div><h3 style={{ fontSize:22, color:G.success }}>Level Complete!</h3><p style={{ color:G.muted, marginTop:6 }}>You earned ⚡{level.xp} XP</p><button className="btn btn-ghost" style={{ marginTop:18 }} onClick={goBack}>Back to Levels</button></>:<><div style={{ fontSize:60, marginBottom:14 }}>🏁</div><h3 style={{ fontSize:19, fontWeight:700 }}>Ready to complete?</h3><p style={{ color:G.muted, marginTop:6, marginBottom:22 }}>Watch the video and read the notes first!</p><button className="btn btn-success" style={{ fontSize:16, padding:"13px 34px" }} onClick={complete}>Complete Level ⚡{level.xp} XP</button></>}</div>}
    </div>
  );
}

//QUIZ SECTION 
function QuizSection({ currentUser, awardXP, showToast }) {
  const [selectedQuiz, setSelectedQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const quizzes = DB.getQuizzes();
  function submitQuiz() {
    let s=0;
    selectedQuiz.questions.forEach((q,i)=>{ if(answers[i]===q.correct) s++; });
    setScore(s);
    setSubmitted(true);
    const perfect = s===selectedQuiz.questions.length;
    awardXP(s*50, { quizCount:1, ...(perfect?{perfectQuiz:true}:{}) });
  }
  if(selectedQuiz&&!submitted) return (
    <div className="fade-in">
      <div style={{ display:"flex", gap:12, alignItems:"center", marginBottom:18 }}>
        <button className="btn btn-ghost" style={{ padding:"7px 12px" }} onClick={()=>setSelectedQuiz(null)}>← Back</button>
        <h2 style={{ fontSize:17, fontWeight:800 }}>{selectedQuiz.title}</h2>
      </div>
      {selectedQuiz.questions?.map((q,i)=>(
        <div key={i} className="card" style={{ marginBottom:14 }}>
          <p style={{ fontWeight:700, marginBottom:12 }}>Q{i+1}. {q.text}</p>
          {q.options?.map((opt,j)=>(
            <div key={j} onClick={()=>setAnswers({...answers,[i]:j})} style={{ padding:"10px 14px", borderRadius:10, marginBottom:8, background:answers[i]===j?"rgba(108,99,255,.2)":G.card2, border:`1.5px solid ${answers[i]===j?G.accent:G.border}`, cursor:"pointer", transition:"all .2s" }}>
              <span style={{ color:answers[i]===j?G.accent:G.text }}>{String.fromCharCode(65+j)}. {opt}</span>
            </div>
          ))}
        </div>
      ))}
      <button className="btn btn-primary" style={{ width:"100%" }} onClick={submitQuiz}>Submit Quiz 📝</button>
    </div>
  );
  if(submitted) {
    const pct=Math.round((score/selectedQuiz.questions.length)*100);
    return (
      <div className="fade-in" style={{ textAlign:"center" }}>
        <div className="card" style={{ padding:40 }}>
          <div style={{ fontSize:60, marginBottom:14 }}>{pct>=80?"🏆":pct>=50?"👍":"📚"}</div>
          <h2 style={{ fontSize:28, fontWeight:800 }}>{pct}%</h2>
          <p style={{ color:G.muted, marginTop:6 }}>{score} / {selectedQuiz.questions.length} correct</p>
          <p style={{ color:G.success, fontWeight:700, marginTop:8 }}>+{score*50} XP earned!</p>
          {pct===100&&<div style={{ marginTop:12 }}><span className="badge-chip bc-gold">💯 Perfect Score!</span></div>}
          <button className="btn btn-ghost" style={{ marginTop:20 }} onClick={()=>{setSelectedQuiz(null);setSubmitted(false);setAnswers({});}}>Back to Quizzes</button>
        </div>
      </div>
    );
  }
  return (
    <div className="fade-in">
      <h2 style={{ fontSize:20, fontWeight:800, marginBottom:20 }}>📝 Available Quizzes</h2>
      {quizzes.length===0?<div className="card" style={{ textAlign:"center", padding:48 }}><div style={{ fontSize:60 }}>📝</div><p style={{ color:G.muted, marginTop:10 }}>No quizzes yet — your teacher will add soon!</p></div>
      :quizzes.map(q=>(
        <div key={q.id} className="card" style={{ marginBottom:12, cursor:"pointer" }} onClick={()=>{setSelectedQuiz(q);setAnswers({});setSubmitted(false);}}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <div><h3 style={{ fontWeight:700 }}>{q.title}</h3><p style={{ color:G.muted, fontSize:13, marginTop:3 }}>{q.subject} · {q.questions?.length||0} questions · ⚡{(q.questions?.length||0)*50} XP</p></div>
            <button className="btn btn-primary" style={{ padding:"7px 16px" }}>Start</button>
          </div>
        </div>
      ))}
    </div>
  );
}

//LEADERBOARD
function Leaderboard({ currentUser }) {
  const students = DB.getUsers().filter(u=>u.role==="student");
  const sorted = [...students].sort((a,b)=>(b.xp||0)-(a.xp||0));
  const myRank = sorted.findIndex(u=>u.id===currentUser.id)+1;
  return (
    <div className="fade-in">
      <h2 style={{ fontSize:20, fontWeight:800, marginBottom:4 }}>🏆 Leaderboard</h2>
      <p style={{ color:G.muted, fontSize:14, marginBottom:20 }}>Your rank: <span style={{ color:G.accent, fontWeight:700 }}>#{myRank}</span></p>
      {sorted.length===0&&<div className="card" style={{ textAlign:"center", padding:40 }}><div style={{ fontSize:48 }}>🏆</div><p style={{ color:G.muted, marginTop:10 }}>No students yet</p></div>}
      {sorted.map((u,i)=>{
        const av=AVATARS.find(a=>a.id===u.avatar)||AVATARS[0];
        const lv=calcLevel(u.xp||0), isMe=u.id===currentUser.id;
        return(
          <div key={u.id} className="card" style={{ marginBottom:10, border:`1px solid ${isMe?G.accent:i===0?"#FFB347":i===1?"#C0C0C0":i===2?"#CD7F32":G.border}`, background:isMe?"rgba(108,99,255,.08)":G.card }}>
            <div style={{ display:"flex", alignItems:"center", gap:12 }}>
              <div className="orb" style={{ fontSize:16, fontWeight:700, color:i===0?G.warning:i===1?"#C0C0C0":i===2?"#CD7F32":G.muted, width:28, textAlign:"center" }}>
                {i===0?"🥇":i===1?"🥈":i===2?"🥉":`#${i+1}`}
              </div>
              <div style={{ fontSize:30 }}>{av.emoji}</div>
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:700 }}>{u.name}{isMe&&<span style={{ color:G.accent, fontSize:12, marginLeft:6 }}>(You)</span>}</div>
                <div style={{ color:G.muted, fontSize:12 }}>{u.grade} · {getBadgeEmoji(lv)} Lv.{lv} · 🏅{DB.getBadges(u.id).length}</div>
              </div>
              <div style={{ textAlign:"right" }}>
                <div className="orb" style={{ color:G.accent, fontWeight:700 }}>{u.xp||0}</div>
                <div style={{ color:G.muted, fontSize:11 }}>XP · 🔥{u.streak||0}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// HELP / CHAT 
function HelpSection({ currentUser, showToast }) {
  const [selected, setSelected] = useState(null);
  const [msg, setMsg] = useState("");
  const teachers = DB.getUsers().filter(u=>u.role==="teacher");
  const msgs = selected ? DB.getMessages().filter(m=>(m.from===currentUser.id&&m.to===selected.id)||(m.from===selected.id&&m.to===currentUser.id)) : [];
  function send() {
    if(!msg.trim()||!selected) return;
    const all=DB.getMessages();
    all.push({ id:`m_${Date.now()}`, from:currentUser.id, to:selected.id, fromName:currentUser.name, toName:selected.name, text:msg, ts:Date.now() });
    DB.setMessages(all);
    setMsg("");
    const u=DB.getUsers().find(x=>x.id===currentUser.id);
    const mc=(u?.messageCount||0)+1;
    const users=DB.getUsers(); const idx=users.findIndex(x=>x.id===currentUser.id);
    if(idx>=0){users[idx].messageCount=mc;DB.setUsers(users);}
    showToast("Message sent!","success");
  }
  return (
    <div className="fade-in">
      <h2 style={{ fontSize:20, fontWeight:800, marginBottom:20 }}>💬 Help & Chat</h2>
      {!selected?(
        teachers.length===0?<div className="card" style={{ textAlign:"center", padding:40 }}><div style={{ fontSize:48 }}>👩‍🏫</div><p style={{ color:G.muted, marginTop:10 }}>No teachers registered yet</p></div>
        :teachers.map(t=>(
          <div key={t.id} className="card" style={{ marginBottom:10, cursor:"pointer" }} onClick={()=>setSelected(t)}>
            <div style={{ display:"flex", alignItems:"center", gap:12 }}>
              <div style={{ fontSize:34 }}>👩‍🏫</div>
              <div style={{ flex:1 }}><div style={{ fontWeight:700 }}>{t.name}</div><div style={{ color:G.muted, fontSize:13 }}>{t.email}</div></div>
              <button className="btn btn-primary" style={{ padding:"6px 14px", fontSize:13 }}>Chat</button>
            </div>
          </div>
        ))
      ):(
        <>
          <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:18 }}>
            <button className="btn btn-ghost" style={{ padding:"6px 12px" }} onClick={()=>setSelected(null)}>← Back</button>
            <h3 style={{ fontWeight:700 }}>{selected.name}</h3>
          </div>
          <div style={{ background:G.card2, borderRadius:14, padding:14, minHeight:280, maxHeight:380, overflowY:"auto", marginBottom:14 }}>
            {msgs.length===0&&<p style={{ color:G.muted, textAlign:"center", marginTop:40 }}>No messages yet. Say hello! 👋</p>}
            {msgs.map(m=>(
              <div key={m.id} style={{ display:"flex", justifyContent:m.from===currentUser.id?"flex-end":"flex-start", marginBottom:10 }}>
                <div style={{ background:m.from===currentUser.id?"rgba(108,99,255,.3)":G.card, border:`1px solid ${G.border}`, borderRadius:14, padding:"8px 14px", maxWidth:"75%", fontSize:14 }}>
                  <div style={{ fontWeight:700, fontSize:11, color:G.muted, marginBottom:2 }}>{m.fromName}</div>{m.text}
                </div>
              </div>
            ))}
          </div>
          <div style={{ display:"flex", gap:10 }}>
            <input className="input" placeholder="Type your message..." value={msg} onChange={e=>setMsg(e.target.value)} onKeyDown={e=>e.key==="Enter"&&send()} style={{ flex:1 }} />
            <button className="btn btn-primary" onClick={send}>Send</button>
          </div>
        </>
      )}
    </div>
  );
}

//STUDENT PROFILE
function StudentProfile({ user, level, xp, streak, avatar, earnedBadges }) {
  const nextXP=xpForNext(xp);
  return (
    <div className="fade-in">
      <h2 style={{ fontSize:20, fontWeight:800, marginBottom:20 }}>👤 My Profile</h2>
      <div className="card" style={{ textAlign:"center", padding:30, marginBottom:18, background:`linear-gradient(135deg,${avatar.bg}22,${G.card})` }}>
        <div style={{ fontSize:72 }}>{avatar.emoji}</div>
        <h3 style={{ fontSize:20, fontWeight:800, marginTop:8 }}>{user.name}</h3>
        <p style={{ color:G.muted }}>{user.email}</p>
        <p style={{ color:G.muted, fontSize:13, marginTop:2 }}>{user.grade} · {user.school}</p>
        <div style={{ display:"flex", gap:10, justifyContent:"center", marginTop:14, flexWrap:"wrap" }}>
          <span className="badge-chip bc-purple">{getBadgeEmoji(level)} Level {level}</span>
          <span className="badge-chip bc-green">⚡ {xp} XP</span>
          <span className="badge-chip bc-gold">🔥 {streak} days</span>
          <span className="badge-chip bc-red">🏅 {earnedBadges.length} badges</span>
        </div>
      </div>
      <div className="card" style={{ marginBottom:14 }}>
        <h4 style={{ fontWeight:700, marginBottom:10 }}>Level Progress</h4>
        <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:G.muted, marginBottom:5 }}><span>Level {level}</span><span>Level {level+1}</span></div>
        <div className="xp-bar" style={{ height:12 }}><div className="xp-fill" style={{ width:`${Math.min((xp/nextXP)*100,100)}%` }}></div></div>
        <p style={{ color:G.muted, fontSize:12, marginTop:6 }}>{xp}/{nextXP} XP to next level</p>
      </div>
      {user.bio&&<div className="card"><h4 style={{ fontWeight:700, marginBottom:8 }}>About</h4><p style={{ color:G.muted, fontSize:14 }}>{user.bio}</p></div>}
    </div>
  );
}

// ── TEACHER HOME ──────────────────────────────────────
function TeacherHome({ currentUser, onLogout, showToast }) {
  const [tab, setTab] = useState("dashboard");
  const tabs=[{id:"dashboard",icon:"📊",l:"Dashboard"},{id:"subjects",icon:"📚",l:"Subjects"},{id:"quiz",icon:"📝",l:"Quizzes"},{id:"students",icon:"👥",l:"Students"},{id:"messages",icon:"💬",l:"Messages"}];
  return (
    <div style={{ minHeight:"100vh", background:G.bg }}>
      <div style={{ background:G.card, borderBottom:`1px solid ${G.border}`, padding:"12px 20px", display:"flex", justifyContent:"space-between", alignItems:"center", position:"sticky", top:0, zIndex:100 }}>
        <h1 className="orb" style={{ fontSize:17, color:G.accent }}>EduVerse <span style={{ color:G.muted, fontSize:13, fontFamily:"Nunito" }}>Teacher</span></h1>
        <div style={{ display:"flex", gap:10, alignItems:"center" }}>
          <span style={{ color:G.muted, fontSize:13 }}>👩‍🏫 {currentUser.name}</span>
          <button className="btn btn-ghost" style={{ padding:"5px 12px", fontSize:12 }} onClick={onLogout}>Logout</button>
        </div>
      </div>
      <div style={{ display:"flex", background:G.card, borderBottom:`1px solid ${G.border}`, overflowX:"auto" }}>
        {tabs.map(t=><div key={t.id} onClick={()=>setTab(t.id)} style={{ padding:"11px 18px", cursor:"pointer", borderBottom:`3px solid ${tab===t.id?G.accent:"transparent"}`, color:tab===t.id?G.accent:G.muted, fontWeight:700, fontSize:13, whiteSpace:"nowrap" }}>{t.icon} {t.l}</div>)}
      </div>
      <div style={{ padding:20, maxWidth:900, margin:"0 auto" }}>
        {tab==="dashboard"&&<TeacherDashboard />}
        {tab==="subjects"&&<TeacherSubjects showToast={showToast} />}
        {tab==="quiz"&&<TeacherQuizzes showToast={showToast} />}
        {tab==="students"&&<TeacherStudents />}
        {tab==="messages"&&<TeacherMessages currentUser={currentUser} showToast={showToast} />}
      </div>
    </div>
  );
}
function TeacherDashboard() {
  const s=DB.getUsers().filter(u=>u.role==="student"), q=DB.getQuizzes(), sub=DB.getSubjects();
  return <div className="fade-in"><h2 style={{ fontSize:20, fontWeight:800, marginBottom:20 }}>Teacher Dashboard</h2><div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:14 }}>{[[`👥`,s.length,"Students"],[`📝`,q.length,"Quizzes"],[`📚`,sub.length,"Subjects"]].map(([ic,v,l])=><div key={l} className="card" style={{ textAlign:"center" }}><div style={{ fontSize:30 }}>{ic}</div><div className="orb" style={{ fontSize:24, color:G.accent, margin:"6px 0" }}>{v}</div><div style={{ color:G.muted, fontSize:13 }}>{l}</div></div>)}</div></div>;
}
function TeacherSubjects({ showToast }) {
  const [subjects, setSubjects] = useState(DB.getSubjects());
  const [newLvl, setNewLvl] = useState({ title:"", xp:100 });
  function addLevel(si,ci) {
    if(!newLvl.title) return showToast("Enter level title","error");
    const s=[...subjects]; s[si].chapters[ci].levels.push({ id:`l${Date.now()}`, title:newLvl.title, xp:parseInt(newLvl.xp)||100, video:null, pdf:null });
    DB.setSubjects(s); setSubjects(s); setNewLvl({title:"",xp:100}); showToast("Level added!","success");
  }
  function attachUrl(si,ci,li,type,val) {
    const s=[...subjects]; s[si].chapters[ci].levels[li][type]=val; DB.setSubjects(s); setSubjects(s); showToast("URL attached!","success");
  }
  return (
    <div className="fade-in">
      <h2 style={{ fontSize:19, fontWeight:800, marginBottom:20 }}>📚 Manage Subjects & Levels</h2>
      {subjects.map((sub,si)=>(
        <div key={sub.id} className="card" style={{ marginBottom:16 }}>
          <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:14 }}><span style={{ fontSize:28 }}>{sub.icon}</span><h3 style={{ fontWeight:800 }}>{sub.name}</h3></div>
          {sub.chapters?.map((ch,ci)=>(
            <div key={ch.id} style={{ background:G.card2, borderRadius:12, padding:14, marginBottom:12 }}>
              <h4 style={{ fontWeight:700, marginBottom:10, color:G.muted }}>{ch.title}</h4>
              {ch.levels?.map((lv,li)=>(
                <div key={lv.id} style={{ background:G.bg, borderRadius:10, padding:12, marginBottom:8, border:`1px solid ${G.border}` }}>
                  <div style={{ display:"flex", justifyContent:"space-between", marginBottom:8 }}><span style={{ fontWeight:700, fontSize:14 }}>{lv.title}</span><span className="badge-chip bc-purple">⚡{lv.xp}</span></div>
                  <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                    <input className="input" placeholder="Video URL" style={{ flex:1, minWidth:130, fontSize:12, padding:"6px 10px" }} defaultValue={lv.video||""} onBlur={e=>e.target.value&&attachUrl(si,ci,li,"video",e.target.value)} />
                    <input className="input" placeholder="PDF URL"   style={{ flex:1, minWidth:130, fontSize:12, padding:"6px 10px" }} defaultValue={lv.pdf  ||""} onBlur={e=>e.target.value&&attachUrl(si,ci,li,"pdf",  e.target.value)} />
                  </div>
                </div>
              ))}
              <div style={{ display:"flex", gap:8, marginTop:8 }}>
                <input className="input" placeholder="New level title" style={{ flex:2, fontSize:13, padding:"8px 12px" }} value={newLvl.title} onChange={e=>setNewLvl({...newLvl,title:e.target.value})} />
                <input className="input" placeholder="XP" type="number" style={{ flex:1, maxWidth:70, fontSize:13, padding:"8px 10px" }} value={newLvl.xp} onChange={e=>setNewLvl({...newLvl,xp:e.target.value})} />
                <button className="btn btn-success" style={{ padding:"8px 14px", fontSize:13 }} onClick={()=>addLevel(si,ci)}>+ Add</button>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
function TeacherQuizzes({ showToast }) {
  const [quizzes, setQuizzes] = useState(DB.getQuizzes());
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ title:"", subject:"", questions:[{text:"",options:["","","",""],correct:0}] });
  function addQ() { setForm({...form,questions:[...form.questions,{text:"",options:["","","",""],correct:0}]}); }
  function updQ(i,f,v){const qs=[...form.questions];qs[i][f]=v;setForm({...form,questions:qs});}
  function updOpt(qi,oi,v){const qs=[...form.questions];qs[qi].options[oi]=v;setForm({...form,questions:qs});}
  function save() {
    if(!form.title) return showToast("Enter title","error");
    const q={id:`q_${Date.now()}`,...form,createdAt:Date.now()};
    const all=[...quizzes,q]; DB.setQuizzes(all); setQuizzes(all); setCreating(false);
    setForm({title:"",subject:"",questions:[{text:"",options:["","","",""],correct:0}]});
    showToast("Quiz created!","success");
  }
  if(creating) return (
    <div className="fade-in">
      <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:18 }}>
        <button className="btn btn-ghost" style={{ padding:"7px 12px" }} onClick={()=>setCreating(false)}>← Back</button>
        <h2 style={{ fontSize:18, fontWeight:800 }}>Create Quiz</h2>
      </div>
      <div style={{ display:"flex", gap:12, marginBottom:14 }}>
        <div style={{ flex:2 }}><label style={{ fontSize:13, color:G.muted, display:"block", marginBottom:5 }}>Quiz Title</label><input className="input" placeholder="Quiz title" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} /></div>
        <div style={{ flex:1 }}><label style={{ fontSize:13, color:G.muted, display:"block", marginBottom:5 }}>Subject</label><input className="input" placeholder="Subject" value={form.subject} onChange={e=>setForm({...form,subject:e.target.value})} /></div>
      </div>
      {form.questions.map((q,i)=>(
        <div key={i} className="card" style={{ marginBottom:14 }}>
          <label style={{ fontSize:13, color:G.muted, display:"block", marginBottom:6 }}>Q{i+1}</label>
          <input className="input" placeholder="Enter question..." value={q.text} onChange={e=>updQ(i,"text",e.target.value)} style={{ marginBottom:12 }} />
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
            {q.options.map((opt,j)=>(
              <div key={j} style={{ display:"flex", gap:6, alignItems:"center" }}>
                <input type="radio" name={`c${i}`} checked={q.correct===j} onChange={()=>updQ(i,"correct",j)} />
                <input className="input" placeholder={`Option ${String.fromCharCode(65+j)}`} value={opt} onChange={e=>updOpt(i,j,e.target.value)} style={{ fontSize:13 }} />
              </div>
            ))}
          </div>
          <p style={{ color:G.muted, fontSize:11, marginTop:6 }}>⦿ = correct answer</p>
        </div>
      ))}
      <div style={{ display:"flex", gap:10 }}>
        <button className="btn btn-ghost" style={{ flex:1 }} onClick={addQ}>+ Add Question</button>
        <button className="btn btn-success" style={{ flex:2 }} onClick={save}>Save Quiz 💾</button>
      </div>
    </div>
  );
  return (
    <div className="fade-in">
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
        <h2 style={{ fontSize:19, fontWeight:800 }}>📝 Quizzes</h2>
        <button className="btn btn-primary" onClick={()=>setCreating(true)}>+ Create Quiz</button>
      </div>
      {quizzes.length===0&&<div className="card" style={{ textAlign:"center", padding:48 }}><div style={{ fontSize:48 }}>📝</div><p style={{ color:G.muted, marginTop:10 }}>No quizzes yet</p></div>}
      {quizzes.map(q=>(
        <div key={q.id} className="card" style={{ marginBottom:12 }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <div><h3 style={{ fontWeight:700 }}>{q.title}</h3><p style={{ color:G.muted, fontSize:13, marginTop:2 }}>{q.subject} · {q.questions?.length} questions</p></div>
            <button className="btn btn-danger" style={{ padding:"6px 12px", fontSize:12 }} onClick={()=>{const a=quizzes.filter(x=>x.id!==q.id);DB.setQuizzes(a);setQuizzes(a);showToast("Deleted","success");}}>Delete</button>
          </div>
        </div>
      ))}
    </div>
  );
}
function TeacherStudents() {
  const students=[...DB.getUsers().filter(u=>u.role==="student")].sort((a,b)=>(b.xp||0)-(a.xp||0));
  return (
    <div className="fade-in">
      <h2 style={{ fontSize:19, fontWeight:800, marginBottom:20 }}>👥 Students ({students.length})</h2>
      {students.length===0&&<div className="card" style={{ textAlign:"center", padding:40 }}><div style={{ fontSize:48 }}>👥</div><p style={{ color:G.muted, marginTop:10 }}>No students yet</p></div>}
      {students.map((s,i)=>{
        const av=AVATARS.find(a=>a.id===s.avatar)||AVATARS[0], lv=calcLevel(s.xp||0);
        return(
          <div key={s.id} className="card" style={{ marginBottom:10 }}>
            <div style={{ display:"flex", alignItems:"center", gap:12 }}>
              <div className="orb" style={{ color:G.muted, fontSize:13, width:22 }}>#{i+1}</div>
              <div style={{ fontSize:26 }}>{av.emoji}</div>
              <div style={{ flex:1 }}><div style={{ fontWeight:700 }}>{s.name}</div><div style={{ color:G.muted, fontSize:12 }}>{s.grade} · {s.school}</div></div>
              <div style={{ textAlign:"right" }}>
                <span className="badge-chip bc-purple">{getBadgeEmoji(lv)} Lv.{lv}</span>
                <div style={{ color:G.muted, fontSize:11, marginTop:3 }}>⚡{s.xp||0} · 🔥{s.streak||0} · 🏅{DB.getBadges(s.id).length}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
function TeacherMessages({ currentUser, showToast }) {
  const [sel, setSel] = useState(null);
  const [msg, setMsg] = useState("");
  const students=DB.getUsers().filter(u=>u.role==="student");
  const msgs=sel?DB.getMessages().filter(m=>(m.from===currentUser.id&&m.to===sel.id)||(m.from===sel.id&&m.to===currentUser.id)):[];
  function send(){if(!msg.trim())return;const all=DB.getMessages();all.push({id:`m_${Date.now()}`,from:currentUser.id,to:sel.id,fromName:currentUser.name,toName:sel.name,text:msg,ts:Date.now()});DB.setMessages(all);setMsg("");showToast("Sent!","success");}
  return(
    <div className="fade-in">
      <h2 style={{ fontSize:19, fontWeight:800, marginBottom:20 }}>💬 Messages</h2>
      {!sel?students.map(s=><div key={s.id} className="card" style={{ marginBottom:10, cursor:"pointer" }} onClick={()=>setSel(s)}><div style={{ display:"flex", alignItems:"center", gap:12 }}><div style={{ fontSize:30 }}>🧑‍🎓</div><div style={{ flex:1 }}><div style={{ fontWeight:700 }}>{s.name}</div><div style={{ color:G.muted, fontSize:12 }}>{s.grade}</div></div><button className="btn btn-primary" style={{ padding:"5px 12px", fontSize:12 }}>Chat</button></div></div>)
      :(<>
        <button className="btn btn-ghost" style={{ marginBottom:14, padding:"7px 12px" }} onClick={()=>setSel(null)}>← Back</button>
        <h3 style={{ fontWeight:700, marginBottom:12 }}>{sel.name}</h3>
        <div style={{ background:G.card2, borderRadius:14, padding:14, minHeight:280, maxHeight:380, overflowY:"auto", marginBottom:12 }}>
          {msgs.length===0&&<p style={{ color:G.muted, textAlign:"center", marginTop:40 }}>No messages yet</p>}
          {msgs.map(m=><div key={m.id} style={{ display:"flex", justifyContent:m.from===currentUser.id?"flex-end":"flex-start", marginBottom:10 }}><div style={{ background:m.from===currentUser.id?"rgba(108,99,255,.3)":G.card, border:`1px solid ${G.border}`, borderRadius:12, padding:"8px 14px", maxWidth:"75%", fontSize:14 }}><div style={{ fontSize:11, color:G.muted, marginBottom:2 }}>{m.fromName}</div>{m.text}</div></div>)}
        </div>
        <div style={{ display:"flex", gap:10 }}><input className="input" placeholder="Type message..." value={msg} onChange={e=>setMsg(e.target.value)} onKeyDown={e=>e.key==="Enter"&&send()} style={{ flex:1 }} /><button className="btn btn-primary" onClick={send}>Send</button></div>
      </>)}
    </div>
  );
}

//Principal Dashboard
function PrincipalHome({ currentUser, onLogout, showToast }) {
  const [tab, setTab] = useState("overview");
  const [teachers, setTeachers] = useState(DB.getUsers().filter(u=>u.role==="teacher"));
  const [students] = useState(DB.getUsers().filter(u=>u.role==="student"));
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ name:"", email:"", password:"" });
  const TEACHER_KEY="TEACH2024";
  function refresh(){setTeachers(DB.getUsers().filter(u=>u.role==="teacher"));}
  function createTeacher(){
    if(!form.name||!form.email||!form.password) return showToast("Fill all fields","error");
    const users=DB.getUsers();
    if(users.find(u=>u.email===form.email)) return showToast("Email exists","error");
    DB.setUsers([...users,{id:`t_${Date.now()}`,...form,role:"teacher",createdAt:Date.now()}]);
    setModal(false); setForm({name:"",email:"",password:""}); refresh(); showToast("Teacher created!","success");
  }
  function delTeacher(id){ DB.setUsers(DB.getUsers().filter(u=>u.id!==id)); refresh(); showToast("Removed","success"); }
  const tabs=["overview","teachers","students","analytics"];
  return(
    <div style={{ minHeight:"100vh", background:G.bg }}>
      <div style={{ background:G.card, borderBottom:`1px solid ${G.border}`, padding:"12px 20px", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
        <h1 className="orb" style={{ fontSize:17, color:G.accent }}>EduVerse <span style={{ color:G.muted, fontSize:13, fontFamily:"Nunito" }}>Principal</span></h1>
        <button className="btn btn-ghost" style={{ padding:"5px 12px", fontSize:12 }} onClick={onLogout}>Logout</button>
      </div>
      <div style={{ display:"flex", background:G.card, borderBottom:`1px solid ${G.border}` }}>
        {tabs.map(t=><div key={t} onClick={()=>setTab(t)} style={{ padding:"11px 20px", cursor:"pointer", borderBottom:`3px solid ${tab===t?G.accent:"transparent"}`, color:tab===t?G.accent:G.muted, fontWeight:700, fontSize:13, textTransform:"capitalize" }}>{t}</div>)}
      </div>
      <div style={{ padding:20, maxWidth:900, margin:"0 auto" }}>
        {tab==="overview"&&(
          <div className="fade-in">
            <h2 style={{ fontSize:20, fontWeight:800, marginBottom:20 }}>School Overview</h2>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:14, marginBottom:20 }}>
              {[[`👩‍🏫`,teachers.length,"Teachers"],[`🧑‍🎓`,students.length,"Students"],[`📚`,DB.getSubjects().length,"Subjects"],[`📝`,DB.getQuizzes().length,"Quizzes"]].map(([ic,v,l])=>(
                <div key={l} className="card" style={{ textAlign:"center" }}><div style={{ fontSize:32 }}>{ic}</div><div className="orb" style={{ fontSize:26, color:G.accent, margin:"6px 0" }}>{v}</div><div style={{ color:G.muted }}>{l}</div></div>
              ))}
            </div>
            <div className="card">
              <h3 style={{ fontWeight:700, marginBottom:8 }}>🔑 Teacher Access Key</h3>
              <div style={{ background:G.card2, borderRadius:10, padding:14, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                <span className="orb" style={{ fontSize:18, color:G.warning, letterSpacing:4 }}>{TEACHER_KEY}</span>
                <button className="btn btn-ghost" style={{ padding:"5px 12px", fontSize:12 }} onClick={()=>{navigator.clipboard?.writeText(TEACHER_KEY);showToast("Copied!","success");}}>Copy</button>
              </div>
            </div>
          </div>
        )}
        {tab==="teachers"&&(
          <div className="fade-in">
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
              <h2 style={{ fontSize:19, fontWeight:800 }}>👩‍🏫 Teachers</h2>
              <button className="btn btn-primary" onClick={()=>setModal(true)}>+ Add Teacher</button>
            </div>
            {teachers.length===0&&<div className="card" style={{ textAlign:"center", padding:40 }}><div style={{ fontSize:48 }}>👩‍🏫</div><p style={{ color:G.muted, marginTop:10 }}>No teachers yet</p></div>}
            {teachers.map(t=>(
              <div key={t.id} className="card" style={{ marginBottom:12 }}>
                <div style={{ display:"flex", alignItems:"center", gap:12 }}><div style={{ fontSize:32 }}>👩‍🏫</div><div style={{ flex:1 }}><div style={{ fontWeight:700 }}>{t.name}</div><div style={{ color:G.muted, fontSize:13 }}>{t.email}</div></div><button className="btn btn-danger" style={{ padding:"5px 12px", fontSize:12 }} onClick={()=>delTeacher(t.id)}>Remove</button></div>
              </div>
            ))}
          </div>
        )}
        {tab==="students"&&(
          <div className="fade-in">
            <h2 style={{ fontSize:19, fontWeight:800, marginBottom:20 }}>🧑‍🎓 All Students ({students.length})</h2>
            {[...students].sort((a,b)=>(b.xp||0)-(a.xp||0)).map((s,i)=>{
              const av=AVATARS.find(a=>a.id===s.avatar)||AVATARS[0], lv=calcLevel(s.xp||0);
              return(<div key={s.id} className="card" style={{ marginBottom:10 }}><div style={{ display:"flex", alignItems:"center", gap:12 }}><div className="orb" style={{ color:G.muted, width:22, fontSize:12 }}>#{i+1}</div><div style={{ fontSize:26 }}>{av.emoji}</div><div style={{ flex:1 }}><div style={{ fontWeight:700 }}>{s.name}</div><div style={{ color:G.muted, fontSize:12 }}>{s.grade} · {s.school}</div></div><div style={{ textAlign:"right" }}><span className="badge-chip bc-purple">{getBadgeEmoji(lv)} Lv.{lv}</span><div style={{ color:G.muted, fontSize:11, marginTop:3 }}>⚡{s.xp||0} · 🔥{s.streak||0}</div></div></div></div>);
            })}
          </div>
        )}
        {tab==="analytics"&&(
          <div className="fade-in">
            <h2 style={{ fontSize:19, fontWeight:800, marginBottom:20 }}>📊 Analytics</h2>
            <div className="card" style={{ marginBottom:16 }}>
              <h3 style={{ fontWeight:700, marginBottom:14 }}>Top Students</h3>
              {[...students].sort((a,b)=>(b.xp||0)-(a.xp||0)).slice(0,5).map((s,i)=>(
                <div key={s.id} style={{ display:"flex", alignItems:"center", gap:10, marginBottom:10 }}>
                  <span style={{ color:G.muted, width:18, fontSize:12 }}>#{i+1}</span>
                  <div style={{ flex:1 }}>
                    <div style={{ display:"flex", justifyContent:"space-between", marginBottom:3, fontSize:14, fontWeight:600 }}><span>{s.name}</span><span style={{ color:G.accent }}>⚡{s.xp||0}</span></div>
                    <div className="xp-bar"><div className="xp-fill" style={{ width:`${Math.min(((s.xp||0)/500)*100,100)}%` }}></div></div>
                  </div>
                </div>
              ))}
            </div>
            <div className="card">
              <h3 style={{ fontWeight:700, marginBottom:10 }}>📡 LoRa Sync</h3>
              {(()=>{const q=DB.getLoraQueue();return(<div><p style={{ color:G.muted, fontSize:14 }}>Total: {q.length} records</p><p style={{ color:G.success, fontSize:14, marginTop:4 }}>✅ Synced: {q.filter(x=>x.synced).length}</p><p style={{ color:G.warning, fontSize:14, marginTop:4 }}>⏳ Pending: {q.filter(x=>!x.synced).length}</p></div>);})()}
            </div>
          </div>
        )}
      </div>
      {modal&&(
        <div className="modal-ov" onClick={()=>setModal(false)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <h3 style={{ fontWeight:800, fontSize:17, marginBottom:20 }}>➕ Create Teacher</h3>
            {[["name","Full Name"],["email","Email"],["password","Password"]].map(([k,l])=>(
              <div key={k} style={{ marginBottom:14 }}>
                <label style={{ fontSize:13, color:G.muted, display:"block", marginBottom:5 }}>{l}</label>
                <input className="input" type={k==="password"?"password":"text"} placeholder={l} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})} />
              </div>
            ))}
            <div style={{ display:"flex", gap:10 }}>
              <button className="btn btn-ghost" style={{ flex:1 }} onClick={()=>setModal(false)}>Cancel</button>
              <button className="btn btn-success" style={{ flex:2 }} onClick={createTeacher}>Create 👩‍🏫</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
