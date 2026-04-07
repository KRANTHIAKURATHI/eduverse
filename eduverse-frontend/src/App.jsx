
import { useState, useEffect, useRef } from "react";

// PWA: Register Service Worker
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").then(() => {
      console.log("✅ EduVerse Service Worker registered");
    }).catch(err => console.warn("SW error:", err));
  });
}

function queueOfflineAction(action) {
  const q = JSON.parse(localStorage.getItem("ev_offline_queue") || "[]");
  q.push({ ...action, ts: Date.now() });
  localStorage.setItem("ev_offline_queue", JSON.stringify(q));
}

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
    { id:"math", name:"Mathematics", icon:"📐", color:"#a435f0", chapters:[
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
    { id:"science", name:"Science", icon:"🔬", color:"#1c9b4a", chapters:[
      { id:"ch1", title:"Living World", levels:[
        { id:"l1", title:"Cell Structure",  video:null, pdf:null, xp:100 },
        { id:"l2", title:"Photosynthesis",  video:null, pdf:null, xp:120 },
      ]},
      { id:"ch2", title:"Physics Fundamentals", levels:[
        { id:"l3", title:"Motion & Forces", video:null, pdf:null, xp:130 },
        { id:"l4", title:"Energy",           video:null, pdf:null, xp:140 },
      ]},
    ]},
    { id:"social", name:"Social Studies", icon:"🌍", color:"#e65c00", chapters:[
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
    { id:"english", name:"English", icon:"📚", color:"#2d6be4", chapters:[
      { id:"ch1", title:"Grammar", levels:[
        { id:"l1", title:"Parts of Speech", video:null, pdf:null, xp:100 },
        { id:"l2", title:"Tenses",          video:null, pdf:null, xp:120 },
      ]},
    ]},
  ];
}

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

const AVATARS = [
  { id:"warrior", name:"Scholar",  emoji:"🧑‍🎓", bg:"#a435f0" },
  { id:"wizard",  name:"Wizard",   emoji:"🧙",   bg:"#1c9b4a" },
  { id:"explorer",name:"Explorer", emoji:"🧭",   bg:"#e65c00" },
  { id:"ninja",   name:"Ninja",    emoji:"🥷",   bg:"#2d6be4" },
  { id:"robot",   name:"Cyborg",   emoji:"🤖",   bg:"#0f7ea6" },
  { id:"fairy",   name:"Mystic",   emoji:"🧚",   bg:"#9b59b6" },
];

// Udemy-inspired design tokens — clean light + purple accent
const G = {
  bg:"#f7f9fa",
  bg2:"#ffffff",
  card:"#ffffff",
  card2:"#f3f4f6",
  border:"#e0e0e0",
  accent:"#a435f0",       // Udemy purple
  accentDark:"#7c1fa3",
  accentLight:"#f0e6ff",
  accentText:"#6b1292",
  text:"#1c1d1f",
  text2:"#595d6b",
  muted:"#6a6f73",
  success:"#1e6b30",
  successBg:"#e4f5e9",
  danger:"#c0392b",
  dangerBg:"#fdf0ef",
  warning:"#8a6600",
  warningBg:"#fff8e6",
  info:"#0b5394",
  infoBg:"#e8f0fe",
  navBg:"#1c1d1f",
  navText:"#fff",
  star:"#e59819",
};

const css = `
  @import url('https://fonts.googleapis.com/css2?family=Udemy+Sans:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700&display=swap');
  *{margin:0;padding:0;box-sizing:border-box;}
  body{background:${G.bg};color:${G.text};font-family:'Inter',system-ui,sans-serif;min-height:100vh;font-size:15px;line-height:1.5;}
  ::-webkit-scrollbar{width:6px;}
  ::-webkit-scrollbar-track{background:#f1f1f1;}
  ::-webkit-scrollbar-thumb{background:#c4c4c4;border-radius:3px;}
  ::-webkit-scrollbar-thumb:hover{background:#a0a0a0;}

  .btn{padding:10px 18px;border-radius:4px;border:none;cursor:pointer;font-family:'Inter',sans-serif;font-weight:700;font-size:14px;transition:all .15s;letter-spacing:.01em;}
  .btn-primary{background:${G.accent};color:#fff;}
  .btn-primary:hover{background:${G.accentDark};}
  .btn-secondary{background:transparent;color:${G.accent};border:2px solid ${G.accent};}
  .btn-secondary:hover{background:${G.accentLight};}
  .btn-dark{background:${G.navBg};color:#fff;}
  .btn-dark:hover{background:#3d3d3d;}
  .btn-ghost{background:transparent;color:${G.text};border:1.5px solid ${G.border};}
  .btn-ghost:hover{border-color:${G.text};background:#f7f7f7;}
  .btn-success{background:#1e6b30;color:#fff;}
  .btn-success:hover{background:#145522;}
  .btn-danger{background:${G.danger};color:#fff;}
  .btn-danger:hover{background:#a93226;}
  .btn-sm{padding:7px 14px;font-size:13px;}
  .btn-lg{padding:14px 28px;font-size:16px;border-radius:4px;}

  .input{background:#fff;border:1px solid #c4c4c4;border-radius:4px;padding:11px 14px;color:${G.text};font-family:'Inter',sans-serif;font-size:15px;width:100%;outline:none;transition:border .15s,box-shadow .15s;}
  .input:focus{border-color:${G.accent};box-shadow:0 0 0 3px rgba(164,53,240,.12);}
  .input::placeholder{color:#9fa4a8;}

  .card{background:#fff;border:1px solid ${G.border};border-radius:6px;padding:24px;}
  .card-hover{transition:box-shadow .2s,transform .2s;}
  .card-hover:hover{box-shadow:0 4px 20px rgba(0,0,0,.12);transform:translateY(-2px);}

  .badge-chip{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:4px;font-size:12px;font-weight:700;}
  .bc-purple{background:${G.accentLight};color:${G.accentText};}
  .bc-green{background:${G.successBg};color:${G.success};}
  .bc-gold{background:${G.warningBg};color:${G.warning};}
  .bc-red{background:${G.dangerBg};color:${G.danger};}
  .bc-info{background:${G.infoBg};color:${G.info};}

  .xp-bar{height:8px;background:#e0e0e0;border-radius:4px;overflow:hidden;}
  .xp-fill{height:100%;background:${G.accent};border-radius:4px;transition:width .6s ease;}
  .progress-bar{height:10px;background:#e0e0e0;border-radius:3px;overflow:hidden;}
  .progress-fill{height:100%;background:${G.accent};border-radius:3px;transition:width .6s ease;}

  .fade-in{animation:fadeIn .25s ease;}
  @keyframes fadeIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
  .slide-in{animation:slideIn .25s ease;}
  @keyframes slideIn{from{transform:translateX(-16px);opacity:0}to{transform:translateX(0);opacity:1}}

  /* Udemy-style top nav */
  .u-nav{background:${G.navBg};padding:0 24px;display:flex;align-items:center;gap:16px;height:56px;position:sticky;top:0;z-index:200;}
  .u-nav-logo{color:#fff;font-weight:800;font-size:20px;letter-spacing:-0.5px;white-space:nowrap;}
  .u-nav-logo span{color:${G.accent};}
  .u-search{flex:1;max-width:520px;position:relative;}
  .u-search input{background:#3d3d3d;border:1px solid #6a6f73;border-radius:20px;padding:8px 16px 8px 42px;color:#fff;font-size:14px;width:100%;outline:none;}
  .u-search input::placeholder{color:#9fa4a8;}
  .u-search input:focus{border-color:${G.accent};background:#4a4a4a;}
  .u-search-icon{position:absolute;left:14px;top:50%;transform:translateY(-50%);color:#9fa4a8;font-size:16px;}

  /* Tab bar - Udemy's horizontal tabs under nav */
  .u-tab-bar{background:#fff;border-bottom:1px solid ${G.border};display:flex;padding:0 24px;overflow-x:auto;gap:0;}
  .u-tab{padding:14px 18px;cursor:pointer;font-weight:600;font-size:14px;color:${G.muted};white-space:nowrap;border-bottom:3px solid transparent;transition:all .15s;}
  .u-tab:hover{color:${G.text};}
  .u-tab.active{color:${G.text};border-bottom-color:${G.text};}

  /* Bottom mobile nav */
  .u-bottom-nav{position:fixed;bottom:0;left:0;right:0;background:#fff;border-top:1px solid ${G.border};display:flex;z-index:150;}
  .u-bottom-item{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 4px;cursor:pointer;color:${G.muted};font-size:10px;font-weight:600;transition:color .15s;}
  .u-bottom-item.active{color:${G.accent};}
  .u-bottom-item span:first-child{font-size:20px;}

  /* Course card - Udemy style */
  .course-card{background:#fff;border:1px solid ${G.border};border-radius:6px;overflow:hidden;cursor:pointer;transition:box-shadow .2s;}
  .course-card:hover{box-shadow:0 4px 20px rgba(0,0,0,.15);}
  .course-card-thumb{height:140px;display:flex;align-items:center;justify-content:center;font-size:56px;}
  .course-card-body{padding:14px;}
  .course-card-title{font-weight:700;font-size:15px;line-height:1.3;margin-bottom:4px;color:${G.text};}
  .course-card-meta{font-size:12px;color:${G.muted};margin-bottom:6px;}
  .course-card-rating{font-size:12px;color:${G.star};font-weight:700;}
  .course-card-price{font-weight:800;font-size:16px;color:${G.text};}

  /* Udemy section header */
  .section-header{font-size:22px;font-weight:700;color:${G.text};margin-bottom:16px;}
  .section-subheader{font-size:15px;font-weight:700;color:${G.text};margin-bottom:12px;}

  /* Star rating */
  .stars{color:${G.star};}

  /* Level path node */
  .level-node{width:56px;height:56px;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:all .2s;position:relative;font-size:18px;font-weight:700;}
  .level-node:hover:not(.lk){transform:scale(1.12);}
  .ln-done{background:${G.accent};color:#fff;box-shadow:0 4px 14px rgba(164,53,240,.4);}
  .ln-active{background:${G.navBg};color:#fff;box-shadow:0 4px 14px rgba(0,0,0,.3);animation:nodePulse 2s infinite;}
  .ln-locked{background:#e0e0e0;color:#9fa4a8;cursor:not-allowed;}
  @keyframes nodePulse{0%,100%{box-shadow:0 4px 14px rgba(0,0,0,.3)}50%{box-shadow:0 4px 24px rgba(164,53,240,.5)}}

  .modal-ov{position:fixed;inset:0;background:rgba(0,0,0,.6);backdrop-filter:blur(3px);z-index:500;display:flex;align-items:center;justify-content:center;padding:20px;}
  .modal{background:#fff;border-radius:8px;padding:32px;width:100%;max-width:520px;max-height:88vh;overflow-y:auto;box-shadow:0 16px 48px rgba(0,0,0,.2);}

  .tab-pill{padding:8px 16px;border-radius:4px;cursor:pointer;font-weight:600;transition:all .15s;font-size:14px;border:1px solid transparent;}
  .tab-pill.active{background:${G.accent};color:#fff;}
  .tab-pill:not(.active){color:${G.muted};border-color:${G.border};}
  .tab-pill:not(.active):hover{color:${G.text};background:${G.card2};}

  .offline-banner{background:#fff3cd;border-bottom:1px solid #ffc107;padding:8px 16px;text-align:center;font-size:13px;color:#664d03;font-weight:600;}
  .badge-pop{animation:badgePop .45s cubic-bezier(.175,.885,.32,1.275);}
  @keyframes badgePop{from{transform:translateX(-50%) scale(0.4);opacity:0}to{transform:translateX(-50%) scale(1);opacity:1}}

  .divider{height:1px;background:${G.border};margin:16px 0;}

  /* Alert boxes */
  .alert{border-radius:4px;padding:14px 16px;font-size:14px;display:flex;gap:12px;align-items:flex-start;margin-bottom:10px;}
  .alert-warning{background:${G.warningBg};border-left:4px solid #e59819;color:${G.warning};}
  .alert-success{background:${G.successBg};border-left:4px solid #27ae60;color:${G.success};}
  .alert-info{background:${G.infoBg};border-left:4px solid #2d6be4;color:${G.info};}

  textarea.input{resize:vertical;min-height:80px;}
  a{color:${G.accent};text-decoration:none;}
  a:hover{text-decoration:underline;}
`;

// ── MAIN APP ─────────────────────────────────────────────────────────────────
export default function EduVerse() {
  const [page, setPage] = useState("splash");
  const [currentUser, setCurrentUser] = useState(null);
  const [toast, setToast] = useState(null);
  const [loraOnline, setLoraOnline] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [newBadge, setNewBadge] = useState(null);
  const badgeTimer = useRef(null);

  useEffect(() => {
    const users = DB.getUsers();
    if (!users.find(u => u.role === "principal")) {
      DB.setUsers([...users, { id:"principal_1", email:"principal@school.edu", password:"principal123", role:"principal", name:"School Principal", createdAt:Date.now() }]);
    }
    setTimeout(() => setLoraOnline(Math.random() > 0.3), 2000);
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
      const diffDays = Math.floor((now - (users[idx].lastActive||0)) / 86400000);
      let streak = users[idx].streak || 0;
      if (diffDays === 1) streak++;
      else if (diffDays > 1) streak = 1;
      users[idx].lastActive = now;
      users[idx].streak = streak;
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
    } else if (user.role === "teacher") setPage("teacher-home");
    else if (user.role === "principal") setPage("principal-home");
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
    const q = DB.getLoraQueue();
    q.push({ userId: currentUser.id, xp: users[idx].xp, ts: Date.now(), synced: false });
    DB.setLoraQueue(q);
    if (!navigator.onLine) queueOfflineAction({ type:"xp_award", userId:currentUser.id, amount, ts:Date.now() });
    const newBadges = checkBadges(users[idx], currentUser.id);
    if (newBadges.length > 0) newBadges.forEach((b,i) => setTimeout(() => showBadge(b), i*3600));
    showToast(`+${amount} XP earned! 🎉`, "success");
  }

  return (
    <>
      <style>{css}</style>
      {!isOnline && <div className="offline-banner">📡 You're offline — data saved locally, will sync when reconnected</div>}
      <Toast toast={toast} />
      <BadgePopup badge={newBadge} />
      <LoraIndicator online={loraOnline} pending={DB.getLoraQueue().filter(q=>!q.synced).length} />

      {page==="splash"          && <SplashPage setPage={setPage} />}
      {page==="signup"          && <SignupPage setPage={setPage} showToast={showToast} />}
      {page==="login"           && <LoginPage  setPage={setPage} onLogin={login} showToast={showToast} />}
      {page==="parent-login"    && <ParentLoginPage setPage={setPage} showToast={showToast} />}
      {page==="parent-home"     && <ParentHome setPage={setPage} showToast={showToast} />}
      {page==="create-profile"  && <CreateProfile currentUser={currentUser} setCurrentUser={setCurrentUser} setPage={setPage} showToast={showToast} />}
      {page==="student-home"    && <StudentHome currentUser={currentUser} setPage={setPage} onLogout={logout} awardXP={awardXP} showToast={showToast} setCurrentUser={setCurrentUser} />}
      {page==="teacher-home"    && <TeacherHome currentUser={currentUser} onLogout={logout} showToast={showToast} />}
      {page==="principal-home"  && <PrincipalHome currentUser={currentUser} onLogout={logout} showToast={showToast} />}
    </>
  );
}

// ── BADGE POPUP ──────────────────────────────────────────────────────────────
function BadgePopup({ badge }) {
  if (!badge) return null;
  return (
    <div className="badge-pop" style={{ position:"fixed", top:70, left:"50%", transform:"translateX(-50%)", zIndex:9999, background:"#fff", border:`2px solid ${G.accent}`, borderRadius:8, padding:"20px 32px", textAlign:"center", boxShadow:"0 8px 40px rgba(0,0,0,.2)", minWidth:260 }}>
      <div style={{ fontSize:11, color:G.accentText, fontWeight:700, letterSpacing:2, textTransform:"uppercase", marginBottom:6 }}>🏅 Achievement Unlocked!</div>
      <div style={{ fontSize:48, marginBottom:6 }}>{badge.icon}</div>
      <div style={{ fontSize:18, fontWeight:800, color:G.text }}>{badge.name}</div>
      <div style={{ fontSize:13, color:G.muted, marginTop:4 }}>{badge.desc}</div>
    </div>
  );
}

// ── TOAST ────────────────────────────────────────────────────────────────────
function Toast({ toast }) {
  if (!toast) return null;
  const bg = { success:G.successBg, error:G.dangerBg, info:G.infoBg, warning:G.warningBg };
  const bc = { success:"#27ae60", error:G.danger, info:"#2d6be4", warning:"#e59819" };
  const ic = { success:"✅", error:"❌", warning:"⚠️", info:"ℹ️" };
  return (
    <div style={{ position:"fixed", top:70, right:20, zIndex:9998, background:bg[toast.type]||"#fff", border:`1.5px solid ${bc[toast.type]||G.border}`, borderRadius:6, padding:"12px 18px", color:G.text, fontWeight:600, fontSize:14, maxWidth:320, boxShadow:"0 4px 20px rgba(0,0,0,.12)", display:"flex", alignItems:"center", gap:10, animation:"fadeIn .25s ease" }}>
      <span>{ic[toast.type]||"ℹ️"}</span>{toast.msg}
    </div>
  );
}

// ── LORA INDICATOR ───────────────────────────────────────────────────────────
function LoraIndicator({ online, pending }) {
  return (
    <div style={{ position:"fixed", bottom:80, right:14, background:"#fff", border:`1px solid ${G.border}`, borderRadius:6, padding:"6px 12px", fontSize:12, display:"flex", alignItems:"center", gap:7, zIndex:100, boxShadow:"0 2px 8px rgba(0,0,0,.1)" }}>
      <div style={{ width:7, height:7, borderRadius:"50%", background:online?"#27ae60":"#9fa4a8", boxShadow:online?"0 0 6px #27ae60":"none" }}></div>
      <span style={{ color:G.muted }}>LoRa:</span>
      <span style={{ fontWeight:700, color:online?G.success:G.muted }}>{online?"Synced":"Offline"}</span>
      {pending>0 && <span style={{ background:G.accent, color:"#fff", borderRadius:10, padding:"1px 7px", fontWeight:700 }}>{pending}</span>}
    </div>
  );
}

// ── SPLASH ───────────────────────────────────────────────────────────────────
function SplashPage({ setPage }) {
  return (
    <div style={{ minHeight:"100vh", background:"#fff", display:"flex", flexDirection:"column" }}>
      {/* Hero */}
      <div style={{ background:`linear-gradient(135deg, #1c1d1f 60%, #3d1a5c)`, padding:"0 24px", height:56, display:"flex", alignItems:"center" }}>
        <span style={{ color:"#fff", fontWeight:800, fontSize:22 }}>Edu<span style={{ color:G.accent }}>Verse</span></span>
      </div>
      <div style={{ background:`linear-gradient(135deg, #1c1d1f, #4a1a7c)`, padding:"64px 24px 80px", textAlign:"center" }}>
        <div style={{ maxWidth:640, margin:"0 auto" }} className="fade-in">
          <div style={{ fontSize:72, marginBottom:20 }}>🎓</div>
          <h1 style={{ fontSize:40, fontWeight:800, color:"#fff", lineHeight:1.2, marginBottom:16 }}>Learn. Anywhere.<br/><span style={{ color:G.accent }}>Grow. Everywhere.</span></h1>
          <p style={{ color:"#c4c4c4", fontSize:16, marginBottom:8 }}>AI-powered · Works offline · LoRa synced · Built for rural students</p>
          <p style={{ color:"#9fa4a8", fontSize:14, marginBottom:40 }}>Join thousands of students learning with EduVerse</p>
          <div style={{ display:"flex", gap:14, justifyContent:"center", flexWrap:"wrap", marginBottom:20 }}>
            <button className="btn btn-primary btn-lg" onClick={()=>setPage("signup")}>Get Started for Free</button>
            <button style={{ background:"transparent", border:"2px solid #fff", color:"#fff", padding:"14px 28px", borderRadius:4, fontWeight:700, fontSize:16, cursor:"pointer" }} onClick={()=>setPage("login")}>Student Login</button>
          </div>
          <button onClick={()=>setPage("parent-login")} style={{ background:"transparent", border:"1px solid rgba(255,179,71,.6)", color:"#ffd190", borderRadius:4, padding:"10px 22px", cursor:"pointer", fontWeight:600, fontSize:14 }}>
            👨‍👩‍👧 Parent Portal
          </button>
        </div>
      </div>

      {/* Feature cards */}
      <div style={{ padding:"60px 24px", maxWidth:1000, margin:"0 auto", width:"100%" }}>
        <h2 className="section-header" style={{ textAlign:"center", marginBottom:32 }}>Why EduVerse?</h2>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))", gap:20 }}>
          {[["📚","Structured Learning","Chapters, levels, video & PDF notes in one place"],["🤖","AI Study Coach","Detects weak areas and gives personalized recommendations"],["🏆","Gamification","XP, streaks, leaderboards, and 17+ achievement badges"],["📡","Offline First","LoRa sync tech — works even with no internet"]].map(([ic,t,s])=>(
            <div key={t} className="card" style={{ textAlign:"center", borderTop:`3px solid ${G.accent}` }}>
              <div style={{ fontSize:36, marginBottom:12 }}>{ic}</div>
              <div style={{ fontWeight:700, fontSize:15, marginBottom:6, color:G.text }}>{t}</div>
              <div style={{ color:G.muted, fontSize:13, lineHeight:1.5 }}>{s}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Subjects preview */}
      <div style={{ background:G.bg, padding:"40px 24px 60px", borderTop:`1px solid ${G.border}` }}>
        <div style={{ maxWidth:1000, margin:"0 auto" }}>
          <h2 className="section-header">Top Subjects</h2>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(180px,1fr))", gap:14 }}>
            {defaultSubjects().map(s=>(
              <div key={s.id} className="course-card card-hover" style={{ borderTop:`3px solid ${s.color}` }} onClick={()=>setPage("login")}>
                <div className="course-card-thumb" style={{ background:s.color+"15" }}>{s.icon}</div>
                <div className="course-card-body">
                  <div className="course-card-title">{s.name}</div>
                  <div className="course-card-meta">{s.chapters?.length} chapters · {s.chapters?.reduce((a,c)=>a+(c.levels?.length||0),0)} levels</div>
                  <div style={{ display:"flex", alignItems:"center", gap:4 }}>
                    <span className="stars">★★★★★</span>
                    <span style={{ fontSize:12, color:G.muted }}>(4.8)</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── SIGNUP ───────────────────────────────────────────────────────────────────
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
    <div style={{ minHeight:"100vh", background:G.bg, display:"flex", flexDirection:"column" }}>
      <div style={{ background:G.navBg, padding:"0 24px", height:56, display:"flex", alignItems:"center", gap:16 }}>
        <span style={{ color:"#fff", fontWeight:800, fontSize:20, cursor:"pointer" }} onClick={()=>setPage("splash")}>Edu<span style={{ color:G.accent }}>Verse</span></span>
      </div>
      <div style={{ flex:1, display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}>
        <div style={{ width:"100%", maxWidth:440 }}>
          <div style={{ marginBottom:24 }}>
            <h1 style={{ fontSize:26, fontWeight:800, color:G.text, marginBottom:6 }}>Sign up and start learning</h1>
          </div>
          <div style={{ display:"flex", gap:8, marginBottom:20, background:G.card2, borderRadius:4, padding:4 }}>
            {["student","teacher"].map(r=>(
              <button key={r} onClick={()=>setForm({...form,role:r})} className={`btn ${form.role===r?"btn-primary":""}`} style={{ flex:1, background:form.role===r?G.accent:"transparent", color:form.role===r?"#fff":G.muted }}>
                {r==="student"?"🧑‍🎓 Student":"👩‍🏫 Teacher"}
              </button>
            ))}
          </div>
          {[["name","Full Name","text"],["email","Email address","email"],["password","Password","password"],["confirm","Confirm Password","password"]].map(([k,p,t])=>(
            <div key={k} style={{ marginBottom:14 }}>
              <label style={{ fontSize:14, fontWeight:600, color:G.text, marginBottom:5, display:"block" }}>{p}</label>
              <input className="input" type={t} placeholder={p} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})} />
            </div>
          ))}
          {form.role==="teacher"&&(
            <div style={{ marginBottom:14 }}>
              <label style={{ fontSize:14, fontWeight:600, color:G.text, marginBottom:5, display:"block" }}>🔑 Teacher Access Key</label>
              <input className="input" placeholder="Enter access key" value={form.accessKey} onChange={e=>setForm({...form,accessKey:e.target.value})} />
            </div>
          )}
          <button className="btn btn-primary" style={{ width:"100%", padding:"13px", fontSize:15, marginTop:8 }} onClick={handleSubmit}>Sign Up</button>
          <div className="divider" />
          <p style={{ textAlign:"center", color:G.muted, fontSize:14 }}>Already have an account? <span style={{ color:G.accent, cursor:"pointer", fontWeight:700 }} onClick={()=>setPage("login")}>Log in</span></p>
        </div>
      </div>
    </div>
  );
}

// ── LOGIN ────────────────────────────────────────────────────────────────────
function LoginPage({ setPage, onLogin, showToast }) {
  const [form, setForm] = useState({ email:"", password:"" });
  function handleLogin() {
    const user = DB.getUsers().find(u=>u.email===form.email&&u.password===form.password);
    if (!user) return showToast("Invalid credentials","error");
    showToast(`Welcome back, ${user.name}! 👋`,"success");
    onLogin(user);
  }
  return (
    <div style={{ minHeight:"100vh", background:G.bg, display:"flex", flexDirection:"column" }}>
      <div style={{ background:G.navBg, padding:"0 24px", height:56, display:"flex", alignItems:"center" }}>
        <span style={{ color:"#fff", fontWeight:800, fontSize:20, cursor:"pointer" }} onClick={()=>setPage("splash")}>Edu<span style={{ color:G.accent }}>Verse</span></span>
      </div>
      <div style={{ flex:1, display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}>
        <div style={{ width:"100%", maxWidth:400 }}>
          <h1 style={{ fontSize:26, fontWeight:800, color:G.text, marginBottom:24 }}>Log in to your account</h1>
          {[["email","Email address","email"],["password","Password","password"]].map(([k,p,t])=>(
            <div key={k} style={{ marginBottom:16 }}>
              <label style={{ fontSize:14, fontWeight:600, color:G.text, marginBottom:5, display:"block" }}>{p}</label>
              <input className="input" type={t} placeholder={p} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})} onKeyDown={e=>e.key==="Enter"&&handleLogin()} />
            </div>
          ))}
          <button className="btn btn-primary" style={{ width:"100%", padding:"13px", fontSize:15, marginTop:8 }} onClick={handleLogin}>Log In</button>
          <div style={{ marginTop:14, background:G.card2, borderRadius:6, padding:14, border:`1px solid ${G.border}` }}>
            <p style={{ color:G.muted, fontSize:12, fontWeight:600 }}>🔑 Principal demo: principal@school.edu / principal123</p>
          </div>
          <div className="divider" />
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <p style={{ color:G.muted, fontSize:14 }}>New to EduVerse? <span style={{ color:G.accent, cursor:"pointer", fontWeight:700 }} onClick={()=>setPage("signup")}>Sign up</span></p>
            <span style={{ color:G.warning, cursor:"pointer", fontSize:14, fontWeight:700 }} onClick={()=>setPage("parent-login")}>👨‍👩‍👧 Parents</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── PARENT LOGIN ─────────────────────────────────────────────────────────────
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
    <div style={{ minHeight:"100vh", background:G.bg, display:"flex", flexDirection:"column" }}>
      <div style={{ background:G.navBg, padding:"0 24px", height:56, display:"flex", alignItems:"center" }}>
        <span style={{ color:"#fff", fontWeight:800, fontSize:20, cursor:"pointer" }} onClick={()=>setPage("splash")}>Edu<span style={{ color:G.accent }}>Verse</span></span>
      </div>
      <div style={{ flex:1, display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}>
        <div style={{ width:"100%", maxWidth:420 }}>
          <div style={{ textAlign:"center", marginBottom:24 }}>
            <div style={{ fontSize:48, marginBottom:8 }}>👨‍👩‍👧</div>
            <h1 style={{ fontSize:24, fontWeight:800 }}>Parent Portal</h1>
            <p style={{ color:G.muted, fontSize:14, marginTop:4 }}>Track your child's learning journey</p>
          </div>
          <div style={{ display:"flex", gap:0, marginBottom:24, border:`1px solid ${G.border}`, borderRadius:4, overflow:"hidden" }}>
            {["login","register"].map(m=><button key={m} onClick={()=>setMode(m)} style={{ flex:1, padding:"11px", fontWeight:700, fontSize:14, border:"none", cursor:"pointer", background:mode===m?G.accent:"#fff", color:mode===m?"#fff":G.muted, textTransform:"capitalize" }}>{m}</button>)}
          </div>
          {[["phone","Phone Number","tel"],["pin","4-digit PIN","password"],...(mode==="register"?[["studentEmail","Child's Email","email"]]:[])].map(([k,p,t])=>(
            <div key={k} style={{ marginBottom:14 }}>
              <label style={{ fontSize:14, fontWeight:600, color:G.text, marginBottom:5, display:"block" }}>{p}</label>
              <input className="input" type={t} placeholder={p} value={form[k]||""} maxLength={k==="pin"?4:undefined} onChange={e=>setForm({...form,[k]:e.target.value})} />
            </div>
          ))}
          <button className="btn btn-primary" style={{ width:"100%", padding:"13px", fontSize:15, marginTop:8 }} onClick={mode==="login"?handleLogin:handleRegister}>
            {mode==="login"?"View My Child's Progress →":"Create Parent Account"}
          </button>
          <p style={{ textAlign:"center", color:G.muted, marginTop:14, fontSize:14 }}>Student? <span style={{ color:G.accent, cursor:"pointer", fontWeight:700 }} onClick={()=>setPage("login")}>Login here</span></p>
        </div>
      </div>
    </div>
  );
}

// ── PARENT HOME ──────────────────────────────────────────────────────────────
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
    return { name:sub.name, icon:sub.icon, color:sub.color, pct:tot>0?Math.round((done/tot)*100):0 };
  });
  function sendSMS(type, msg) {
    const entry = { id:Date.now(), type, message:msg, time:new Date().toLocaleString() };
    const log = [entry,...smsLog].slice(0,20);
    setSmsLog(log);
    localStorage.setItem(`ev_sms_${parent.id}`, JSON.stringify(log));
    showToast("SMS sent! (simulated)","success");
  }
  function logout() { localStorage.removeItem("ev_parent_session"); setPage("splash"); }
  const tabs=[{id:"overview",label:"Overview"},{id:"progress",label:"Progress"},{id:"sms",label:"SMS Alerts"},{id:"report",label:"Report"}];
  return (
    <div style={{ minHeight:"100vh", background:G.bg }}>
      <div style={{ background:G.navBg, padding:"0 24px", height:56, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
        <div style={{ color:"#fff", fontWeight:800, fontSize:20 }}>Edu<span style={{ color:G.accent }}>Verse</span> <span style={{ color:"#9fa4a8", fontSize:13, fontWeight:400 }}>Parent Portal</span></div>
        <button className="btn btn-sm" style={{ background:"transparent", color:"#9fa4a8", border:"1px solid #6a6f73" }} onClick={logout}>Logout</button>
      </div>
      <div className="u-tab-bar">
        {tabs.map(t=><div key={t.id} className={`u-tab ${tab===t.id?"active":""}`} onClick={()=>setTab(t.id)}>{t.label}</div>)}
      </div>
      <div style={{ padding:24, maxWidth:720, margin:"0 auto" }}>
        {tab==="overview"&&(
          <div className="fade-in">
            <div className="card" style={{ marginBottom:20, borderLeft:`4px solid ${G.accent}` }}>
              <div style={{ display:"flex", gap:16, alignItems:"center" }}>
                <div style={{ fontSize:52 }}>🧑‍🎓</div>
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
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:14, marginBottom:20 }}>
              {[["✅",completed,"Levels Done"],["📚",subjects.length,"Subjects"],["🏅",DB.getBadges(student.id).length,"Badges"]].map(([ic,v,l])=>(
                <div key={l} className="card" style={{ textAlign:"center", padding:16 }}>
                  <div style={{ fontSize:28 }}>{ic}</div>
                  <div style={{ fontSize:24, fontWeight:800, color:G.accent, margin:"4px 0" }}>{v}</div>
                  <div style={{ color:G.muted, fontSize:12 }}>{l}</div>
                </div>
              ))}
            </div>
            <div className="card">
              <h3 style={{ fontWeight:700, marginBottom:14 }}>📱 Quick SMS Alert</h3>
              <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>
                <button onClick={()=>sendSMS("progress",`EduVerse: ${student.name} completed ${completed} levels, earned ${xp} XP! Streak: ${streak} days 🎓`)} style={{ background:G.successBg, border:`1px solid #27ae6055`, color:G.success, borderRadius:4, padding:"8px 14px", cursor:"pointer", fontSize:13, fontWeight:700 }}>📊 Progress Report</button>
                <button onClick={()=>sendSMS("streak",`EduVerse: ${student.name} is on a ${streak}-day streak! 🔥`)} style={{ background:G.warningBg, border:`1px solid #e5981955`, color:G.warning, borderRadius:4, padding:"8px 14px", cursor:"pointer", fontSize:13, fontWeight:700 }}>🔥 Streak Alert</button>
              </div>
            </div>
          </div>
        )}
        {tab==="progress"&&(
          <div className="fade-in">
            <h2 className="section-header">Subject Progress</h2>
            {subStats.map(s=>(
              <div key={s.name} className="card" style={{ marginBottom:12 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:10 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:10 }}><span style={{ fontSize:24 }}>{s.icon}</span><span style={{ fontWeight:700 }}>{s.name}</span></div>
                  <span style={{ fontSize:15, fontWeight:800, color:s.pct>=70?G.success:s.pct>=40?G.warning:G.danger }}>{s.pct}%</span>
                </div>
                <div className="progress-bar"><div style={{ height:"100%", width:`${s.pct}%`, borderRadius:3, background:s.pct>=70?"#27ae60":s.pct>=40?"#e59819":G.danger, transition:"width .6s" }} /></div>
              </div>
            ))}
          </div>
        )}
        {tab==="sms"&&(
          <div className="fade-in">
            <h2 className="section-header">SMS Log <span style={{ color:G.muted, fontSize:14, fontWeight:400 }}>To: {parent.phone}</span></h2>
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
            <h2 className="section-header">Student Report</h2>
            <div className="card">
              <h3 style={{ fontWeight:700, marginBottom:4 }}>{student.name}</h3>
              <p style={{ color:G.muted, fontSize:13, marginBottom:20 }}>Generated: {new Date().toLocaleDateString()}</p>
              {[["🎓 Level",`Level ${level} ${getBadgeEmoji(level)}`],["⚡ Total XP",`${xp} XP`],["🔥 Streak",`${streak} days`],["✅ Levels Done",`${completed}`],["🏅 Badges",`${DB.getBadges(student.id).length}/${BADGE_DEFS.length}`],["🏫 School",student.school||"—"],["📖 Grade",student.grade||"—"]].map(([k,v])=>(
                <div key={k} style={{ display:"flex", justifyContent:"space-between", padding:"12px 0", borderBottom:`1px solid ${G.border}`, fontSize:14 }}>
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

// ── CREATE PROFILE ───────────────────────────────────────────────────────────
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
    <div style={{ minHeight:"100vh", background:G.bg, display:"flex", flexDirection:"column" }}>
      <div style={{ background:G.navBg, padding:"0 24px", height:56, display:"flex", alignItems:"center" }}>
        <span style={{ color:"#fff", fontWeight:800, fontSize:20 }}>Edu<span style={{ color:G.accent }}>Verse</span></span>
      </div>
      <div style={{ flex:1, display:"flex", alignItems:"center", justifyContent:"center", padding:20 }}>
        <div style={{ width:"100%", maxWidth:540 }}>
          <div style={{ marginBottom:24 }}>
            <h1 style={{ fontSize:24, fontWeight:800, marginBottom:8 }}>Complete Your Profile</h1>
            <div style={{ display:"flex", gap:6 }}>
              {[1,2].map(s=><div key={s} style={{ flex:1, height:4, borderRadius:2, background:step>=s?G.accent:G.border }}></div>)}
            </div>
          </div>
          {step===1&&(
            <div className="slide-in">
              <p style={{ color:G.muted, marginBottom:20, fontSize:14 }}>Choose your learning character ✨</p>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12, marginBottom:24 }}>
                {AVATARS.map(av=>(
                  <div key={av.id} onClick={()=>setSelectedAvatar(av.id)} style={{ background:selectedAvatar===av.id?av.bg+"18":"#fff", border:`2px solid ${selectedAvatar===av.id?av.bg:G.border}`, borderRadius:6, padding:16, textAlign:"center", cursor:"pointer", transition:"all .2s" }}>
                    <div style={{ fontSize:40 }}>{av.emoji}</div>
                    <div style={{ fontWeight:700, marginTop:6, fontSize:14 }}>{av.name}</div>
                  </div>
                ))}
              </div>
              <button className="btn btn-primary" style={{ width:"100%", padding:"13px" }} onClick={()=>selectedAvatar?setStep(2):showToast("Pick a character!","error")}>Next →</button>
            </div>
          )}
          {step===2&&(
            <div className="slide-in">
              <p style={{ color:G.muted, marginBottom:20, fontSize:14 }}>Tell us about yourself 📋</p>
              {[["grade","Grade / Class","e.g. 8th Grade"],["school","School Name","Your school"],["phone","Parent Phone (Optional)","Phone number"]].map(([k,l,p])=>(
                <div key={k} style={{ marginBottom:14 }}>
                  <label style={{ fontSize:14, fontWeight:600, color:G.text, marginBottom:5, display:"block" }}>{l}</label>
                  <input className="input" placeholder={p} value={details[k]} onChange={e=>setDetails({...details,[k]:e.target.value})} />
                </div>
              ))}
              <div style={{ marginBottom:14 }}>
                <label style={{ fontSize:14, fontWeight:600, color:G.text, marginBottom:5, display:"block" }}>Short Bio</label>
                <textarea className="input" placeholder="Tell us about yourself..." value={details.bio} onChange={e=>setDetails({...details,bio:e.target.value})} />
              </div>
              <div style={{ display:"flex", gap:10 }}>
                <button className="btn btn-ghost" style={{ flex:1 }} onClick={()=>setStep(1)}>← Back</button>
                <button className="btn btn-success" style={{ flex:2, padding:"13px" }} onClick={save}>Complete Profile 🎉</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── STUDENT HOME ─────────────────────────────────────────────────────────────
function StudentHome({ currentUser, setPage, onLogout, awardXP, showToast, setCurrentUser }) {
  const [activeTab, setActiveTab] = useState("home");
  const [selectedSubject, setSelectedSubject] = useState(null);
  const [selectedLevel, setSelectedLevel] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  const user = DB.getUsers().find(u=>u.id===currentUser.id)||currentUser;
  const xp = user.xp||0, level=calcLevel(xp), nextXP=xpForNext(xp), streak=user.streak||0;
  const avatar = AVATARS.find(a=>a.id===user.avatar)||AVATARS[0];
  const earnedBadges = DB.getBadges(user.id);

  const tabs = [
    { id:"home",        icon:"🏠", label:"Home" },
    { id:"subjects",    icon:"📚", label:"Courses" },
    { id:"quiz",        icon:"📝", label:"Quizzes" },
    { id:"leaderboard", icon:"🏆", label:"Leaders" },
    { id:"ai",          icon:"🤖", label:"AI Coach" },
    { id:"badges",      icon:"🏅", label:"Badges" },
    { id:"help",        icon:"💬", label:"Help" },
    { id:"profile",     icon:"👤", label:"Profile" },
  ];

  return (
    <div style={{ minHeight:"100vh", background:G.bg }}>
      {/* TOP NAV — Udemy style */}
      <nav className="u-nav">
        <span style={{ color:"#fff", fontWeight:800, fontSize:20, whiteSpace:"nowrap" }}>Edu<span style={{ color:G.accent }}>Verse</span></span>
        <div className="u-search" style={{ flex:1 }}>
          <span className="u-search-icon">🔍</span>
          <input placeholder="Search courses..." value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} />
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:12, flexShrink:0 }}>
          <div style={{ display:"flex", alignItems:"center", gap:6 }}>
            <span style={{ fontSize:16 }}>🔥</span>
            <span style={{ fontWeight:700, color:"#e59819", fontSize:14 }}>{streak}</span>
          </div>
          <div style={{ background:G.accent, borderRadius:4, padding:"4px 10px" }}>
            <span style={{ fontWeight:700, color:"#fff", fontSize:13 }}>Lv.{level}</span>
          </div>
          <span style={{ fontSize:24, cursor:"pointer" }} onClick={()=>setActiveTab("profile")}>{avatar.emoji}</span>
          <button className="btn btn-sm" style={{ background:"transparent", color:"#9fa4a8", border:"1px solid #6a6f73", padding:"5px 12px" }} onClick={onLogout}>Logout</button>
        </div>
      </nav>

      {/* XP PROGRESS BAR */}
      <div style={{ background:G.navBg, padding:"6px 24px 10px" }}>
        <div style={{ maxWidth:900, margin:"0 auto" }}>
          <div style={{ display:"flex", justifyContent:"space-between", fontSize:11, color:"#9fa4a8", marginBottom:4 }}>
            <span>{xp} XP · Level {level}</span>
            <span>Next level: {nextXP} XP</span>
          </div>
          <div style={{ height:5, background:"#3d3d3d", borderRadius:3, overflow:"hidden" }}>
            <div style={{ height:"100%", width:`${Math.min((xp/nextXP)*100,100)}%`, background:G.accent, borderRadius:3, transition:"width .6s ease" }}></div>
          </div>
        </div>
      </div>

      {/* HORIZONTAL TAB BAR */}
      <div className="u-tab-bar" style={{ display:"none" /* hidden on mobile, shown on desktop */ }}>
        {tabs.map(t=><div key={t.id} className={`u-tab ${activeTab===t.id?"active":""}`} onClick={()=>{setActiveTab(t.id);setSelectedSubject(null);setSelectedLevel(null);}}>{t.icon} {t.label}</div>)}
      </div>

      {/* CONTENT */}
      <div style={{ padding:"20px 16px", maxWidth:960, margin:"0 auto", paddingBottom:100 }}>
        {activeTab==="home"        && <StudentDashboard user={user} level={level} xp={xp} streak={streak} avatar={avatar} setActiveTab={setActiveTab} earnedBadges={earnedBadges} />}
        {activeTab==="subjects"    && !selectedSubject && <SubjectList setSelectedSubject={setSelectedSubject} searchQuery={searchQuery} />}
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
      <div className="u-bottom-nav">
        {tabs.map(t=>(
          <div key={t.id} className={`u-bottom-item ${activeTab===t.id?"active":""}`} onClick={()=>{setActiveTab(t.id);setSelectedSubject(null);setSelectedLevel(null);}}>
            <span>{t.icon}</span>
            <span>{t.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── STUDENT DASHBOARD ─────────────────────────────────────────────────────────
function StudentDashboard({ user, level, xp, streak, avatar, setActiveTab, earnedBadges }) {
  const subjects = DB.getSubjects();
  const quizzes  = DB.getQuizzes();
  const progress = DB.getProgress()[user.id]||{};
  const completedLevels = Object.values(progress).filter(v=>v==="done").length;

  return (
    <div className="fade-in">
      {/* Hero banner — Udemy style */}
      <div style={{ background:`linear-gradient(135deg, #1c1d1f, #3d1a5c)`, borderRadius:6, padding:"28px 24px", marginBottom:24, display:"flex", alignItems:"center", gap:20, flexWrap:"wrap" }}>
        <div style={{ fontSize:64 }}>{avatar.emoji}</div>
        <div style={{ flex:1 }}>
          <h2 style={{ fontSize:22, fontWeight:800, color:"#fff", marginBottom:4 }}>Welcome back, {user.name}! 👋</h2>
          <p style={{ color:"#c4c4c4", fontSize:14, marginBottom:12 }}>{user.grade} · {user.school}</p>
          <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
            <span className="badge-chip" style={{ background:"rgba(164,53,240,.25)", color:"#d4a6ff" }}>{getBadgeEmoji(level)} Level {level}</span>
            <span className="badge-chip" style={{ background:"rgba(39,174,96,.25)", color:"#7de8a3" }}>⚡ {xp} XP</span>
            <span className="badge-chip" style={{ background:"rgba(229,152,25,.25)", color:"#ffd190" }}>🔥 {streak} day streak</span>
            <span className="badge-chip" style={{ background:"rgba(44,130,201,.25)", color:"#90c4f5" }}>🏅 {earnedBadges.length} badges</span>
          </div>
        </div>
        <button className="btn" style={{ background:G.accent, color:"#fff", whiteSpace:"nowrap" }} onClick={()=>setActiveTab("subjects")}>Continue Learning →</button>
      </div>

      {/* Stats row */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:12, marginBottom:24 }}>
        {[[`📚`,subjects.length,"Courses"],["✅",completedLevels,"Completed"],["📝",quizzes.length,"Quizzes"],["🏅",earnedBadges.length,"Badges"]].map(([ic,v,l])=>(
          <div key={l} className="card" style={{ textAlign:"center", padding:16, borderTop:`3px solid ${G.accent}` }}>
            <div style={{ fontSize:24, marginBottom:4 }}>{ic}</div>
            <div style={{ fontSize:22, fontWeight:800, color:G.accent }}>{v}</div>
            <div style={{ color:G.muted, fontSize:12, marginTop:2 }}>{l}</div>
          </div>
        ))}
      </div>

      {/* Quick Access */}
      <h2 className="section-header">Quick Access</h2>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:14, marginBottom:28 }}>
        {[["📚","Continue Learning","Pick up where you left off","subjects",G.accent],["🤖","AI Study Coach","Find your weak areas","ai","#1c9b4a"],["🏆","Leaderboard","See your rank","leaderboard","#e59819"],["🏅","Achievements","View your badges","badges",G.danger]].map(([ic,t,s,tab,clr])=>(
          <div key={t} className="card card-hover" style={{ cursor:"pointer", borderLeft:`4px solid ${clr}` }} onClick={()=>setActiveTab(tab)}>
            <div style={{ fontSize:28, marginBottom:8 }}>{ic}</div>
            <div style={{ fontWeight:700, fontSize:15, color:G.text }}>{t}</div>
            <div style={{ color:G.muted, fontSize:13, marginTop:2 }}>{s}</div>
          </div>
        ))}
      </div>

      {/* Subjects preview */}
      <h2 className="section-header">Your Courses</h2>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(180px,1fr))", gap:14 }}>
        {subjects.map(s=>{
          let tot=0,done=0;
          for(const ch of(s.chapters||[])) for(const lv of(ch.levels||[])){tot++;if(progress[`${s.id}-${ch.id}-${lv.id}`]==="done")done++;}
          const pct=tot>0?Math.round((done/tot)*100):0;
          return(
            <div key={s.id} className="course-card" style={{ borderTop:`3px solid ${s.color}` }} onClick={()=>setActiveTab("subjects")}>
              <div className="course-card-thumb" style={{ background:s.color+"18" }}>{s.icon}</div>
              <div className="course-card-body">
                <div className="course-card-title">{s.name}</div>
                <div className="course-card-meta">{done}/{tot} levels done</div>
                <div className="progress-bar" style={{ marginTop:6 }}><div style={{ height:"100%", width:`${pct}%`, background:pct>=70?"#27ae60":pct>=40?"#e59819":G.danger, borderRadius:3, transition:"width .6s" }} /></div>
                <div style={{ fontSize:11, color:G.muted, marginTop:4 }}>{pct}% complete</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── AI COACH PAGE ─────────────────────────────────────────────────────────────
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
  const alertClass  = { warning:"alert-warning", success:"alert-success", info:"alert-info", tip:"alert-info" };

  if (loading) return (
    <div style={{ textAlign:"center", padding:"60px 20px" }}>
      <div style={{ fontSize:56, marginBottom:20, animation:"spin 2s linear infinite" }}>🤖</div>
      <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
      <h3 style={{ fontSize:18, fontWeight:700, marginBottom:8 }}>Analysing your performance...</h3>
      <p style={{ color:G.muted, fontSize:14, marginBottom:24 }}>AI scanning your study patterns</p>
      <div style={{ display:"flex", gap:8, justifyContent:"center" }}>
        {[0,1,2].map(i=><div key={i} style={{ width:10, height:10, borderRadius:"50%", background:G.accent, animation:`bounce 1s ease ${i*0.2}s infinite` }} />)}
      </div>
      <style>{`@keyframes bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-12px)}}`}</style>
    </div>
  );

  return (
    <div className="fade-in">
      <div style={{ display:"flex", alignItems:"center", gap:12, marginBottom:24, padding:"16px 20px", background:"#fff", borderRadius:6, border:`1px solid ${G.border}`, borderLeft:`4px solid ${G.accent}` }}>
        <div style={{ fontSize:36 }}>🤖</div>
        <div>
          <h2 style={{ fontSize:20, fontWeight:800 }}>AI Study Coach</h2>
          <p style={{ color:G.muted, fontSize:13 }}>Personalised analysis based on your activity</p>
        </div>
      </div>

      <h3 style={{ fontSize:14, fontWeight:700, color:G.muted, letterSpacing:1, textTransform:"uppercase", marginBottom:12 }}>Smart Recommendations</h3>
      {analysis.recs.map((r,i)=>(
        <div key={i} className={`alert ${alertClass[r.type]||"alert-info"}`}>
          <span style={{ fontSize:22, flexShrink:0 }}>{r.icon}</span>
          <div><div style={{ fontWeight:700, marginBottom:3 }}>{r.title}</div><div style={{ fontSize:13, lineHeight:1.6 }}>{r.body}</div></div>
        </div>
      ))}

      <h3 style={{ fontSize:14, fontWeight:700, color:G.muted, letterSpacing:1, textTransform:"uppercase", margin:"20px 0 12px" }}>Subject Performance</h3>
      {analysis.stats.map(sub=>(
        <div key={sub.id} className="card" style={{ marginBottom:10, cursor:"pointer" }} onClick={()=>setExpanded(expanded===sub.id?null:sub.id)}>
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
          <div className="progress-bar">
            <div style={{ height:"100%", borderRadius:3, width:`${sub.pct}%`, background:sub.pct>=80?"#27ae60":sub.pct>=40?"#e59819":G.danger, transition:"width .6s" }} />
          </div>
          {expanded===sub.id&&(
            <div style={{ marginTop:14, borderTop:`1px solid ${G.border}`, paddingTop:12 }}>
              {sub.chapterStats.map((ch,i)=>(
                <div key={i} style={{ display:"flex", alignItems:"center", gap:10, marginBottom:8 }}>
                  <span style={{ fontSize:12, color:G.muted, width:130, flexShrink:0 }}>{ch.title}</span>
                  <div style={{ flex:1, height:5, background:G.card2, borderRadius:3, overflow:"hidden" }}>
                    <div style={{ height:"100%", width:`${ch.pct}%`, background:ch.pct>=80?"#27ae60":ch.pct>=40?"#e59819":G.danger, borderRadius:3, transition:"width .6s" }} />
                  </div>
                  <span style={{ fontSize:11, color:G.muted, width:28, textAlign:"right" }}>{ch.pct}%</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}

      {/* Study tips */}
      <div className="card" style={{ marginTop:20, borderLeft:`4px solid ${G.accent}` }}>
        <h3 style={{ fontWeight:700, marginBottom:14 }}>💡 Study Tips</h3>
        {[["🕐","Study at the same time every day — builds habit"],["📖","Watch the video first, then read the PDF"],["✍️","Write notes in your own words after each level"],["🔁","Revisit weak chapters once a week"],["🧘","Take a 5-minute break every 25 minutes (Pomodoro)"]].map(([ic,tip],i)=>(
          <div key={i} style={{ display:"flex", gap:10, marginBottom:10, fontSize:14 }}><span>{ic}</span><span style={{ color:G.muted }}>{tip}</span></div>
        ))}
      </div>
    </div>
  );
}

// ── BADGES PAGE ───────────────────────────────────────────────────────────────
function BadgesPage({ user }) {
  const earned = DB.getBadges(user.id);
  return (
    <div className="fade-in">
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
        <h2 className="section-header" style={{ marginBottom:0 }}>Achievements</h2>
        <span className="badge-chip bc-purple">{earned.length}/{BADGE_DEFS.length} earned</span>
      </div>
      <div className="card" style={{ marginBottom:24, borderLeft:`4px solid ${G.accent}` }}>
        <div style={{ display:"flex", justifyContent:"space-between", fontSize:13, color:G.muted, marginBottom:8 }}>
          <span>Collection Progress</span><span style={{ fontWeight:700 }}>{Math.round((earned.length/BADGE_DEFS.length)*100)}%</span>
        </div>
        <div className="xp-bar" style={{ height:12 }}><div className="xp-fill" style={{ width:`${(earned.length/BADGE_DEFS.length)*100}%` }}></div></div>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(140px,1fr))", gap:12 }}>
        {BADGE_DEFS.map(badge=>{
          const isEarned = earned.includes(badge.id);
          return (
            <div key={badge.id} style={{ background:isEarned?"#fff":G.card2, border:`1.5px solid ${isEarned?G.accent:G.border}`, borderRadius:6, padding:"16px 10px", textAlign:"center", opacity:isEarned?1:0.5, filter:isEarned?"none":"grayscale(1)", transition:"all .2s", position:"relative" }}>
              {isEarned&&<div style={{ position:"absolute", top:6, right:8, fontSize:10, color:G.success, fontWeight:700 }}>✓</div>}
              <div style={{ fontSize:34, marginBottom:8 }}>{badge.icon}</div>
              <div style={{ fontSize:12, fontWeight:700, marginBottom:2, color:G.text }}>{badge.name}</div>
              <div style={{ fontSize:11, color:G.muted, lineHeight:1.4 }}>{badge.desc}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── SUBJECT LIST ──────────────────────────────────────────────────────────────
function SubjectList({ setSelectedSubject, searchQuery }) {
  const subjects = DB.getSubjects().filter(s => !searchQuery || s.name.toLowerCase().includes(searchQuery.toLowerCase()));
  return (
    <div className="fade-in">
      <h2 className="section-header">All Courses ({subjects.length})</h2>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(190px,1fr))", gap:16 }}>
        {subjects.map(s=>(
          <div key={s.id} className="course-card" style={{ borderTop:`4px solid ${s.color}` }} onClick={()=>setSelectedSubject(s)}>
            <div className="course-card-thumb" style={{ background:s.color+"18" }}>{s.icon}</div>
            <div className="course-card-body">
              <div className="course-card-title">{s.name}</div>
              <div className="course-card-meta">{s.chapters?.length||0} chapters · {s.chapters?.reduce((a,c)=>a+(c.levels?.length||0),0)||0} levels</div>
              <div style={{ display:"flex", alignItems:"center", gap:4, marginBottom:8 }}>
                <span className="stars">★★★★★</span>
                <span style={{ fontSize:12, color:G.muted }}>(4.8)</span>
              </div>
              <button className="btn btn-primary" style={{ width:"100%", padding:"8px" }}>Start Learning</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── SUBJECT DETAIL ────────────────────────────────────────────────────────────
function SubjectDetail({ subject, setSelectedLevel, goBack, currentUser }) {
  const progress = DB.getProgress()[currentUser.id]||{};
  let totalLevels=0, completedLevels=0;
  for(const ch of(subject.chapters||[])) for(const lv of(ch.levels||[])){totalLevels++;if(progress[`${subject.id}-${ch.id}-${lv.id}`]==="done")completedLevels++;}
  const pct=totalLevels>0?Math.round((completedLevels/totalLevels)*100):0;

  return (
    <div className="fade-in">
      {/* Course header */}
      <div style={{ background:`linear-gradient(135deg, #1c1d1f, #2d2d2d)`, borderRadius:6, padding:"24px 20px", marginBottom:24, display:"flex", gap:16, alignItems:"flex-start" }}>
        <div style={{ fontSize:56 }}>{subject.icon}</div>
        <div style={{ flex:1 }}>
          <button onClick={goBack} style={{ background:"transparent", border:"none", color:"#9fa4a8", cursor:"pointer", fontSize:13, marginBottom:8, padding:0 }}>← All Courses</button>
          <h2 style={{ fontSize:22, fontWeight:800, color:"#fff", marginBottom:4 }}>{subject.name}</h2>
          <div style={{ display:"flex", gap:12, alignItems:"center", flexWrap:"wrap" }}>
            <span style={{ color:"#c4c4c4", fontSize:13 }}>{completedLevels}/{totalLevels} levels complete</span>
            <span className="badge-chip" style={{ background:"rgba(164,53,240,.25)", color:"#d4a6ff" }}>{pct}% done</span>
          </div>
          <div style={{ marginTop:12, height:6, background:"#3d3d3d", borderRadius:3, overflow:"hidden", maxWidth:300 }}>
            <div style={{ height:"100%", width:`${pct}%`, background:G.accent, borderRadius:3, transition:"width .6s" }}></div>
          </div>
        </div>
      </div>

      {/* Chapters */}
      {subject.chapters?.map((ch,ci)=>(
        <div key={ch.id} style={{ marginBottom:28 }}>
          <div style={{ background:"#fff", border:`1px solid ${G.border}`, borderLeft:`4px solid ${subject.color}`, borderRadius:6, padding:"12px 16px", marginBottom:16 }}>
            <span style={{ fontWeight:700, color:G.text }}>Chapter {ci+1}: {ch.title}</span>
            <span style={{ color:G.muted, fontSize:13, marginLeft:12 }}>{ch.levels?.length||0} lessons</span>
          </div>
          <div style={{ display:"flex", flexDirection:"column", alignItems:"center" }}>
            {ch.levels?.map((lv,li)=>{
              const key=`${subject.id}-${ch.id}-${lv.id}`;
              const done=progress[key]==="done";
              let unlocked = ci===0&&li===0;
              if(li>0){ const pk=`${subject.id}-${ch.id}-${ch.levels[li-1].id}`; unlocked=progress[pk]==="done"; }
              else if(ci>0){ const pc=subject.chapters[ci-1]; const pl=pc?.levels?.[pc.levels.length-1]; if(pl) unlocked=progress[`${subject.id}-${pc.id}-${pl.id}`]==="done"; }
              const offset=li%2===0?0:48;
              return (
                <div key={lv.id} style={{ display:"flex", flexDirection:"column", alignItems:"center" }}>
                  {li>0&&<div style={{ width:3, height:24, background:done?G.accent:"#e0e0e0" }}></div>}
                  <div style={{ marginLeft:offset, position:"relative" }}>
                    <div className={`level-node ${done?"ln-done":unlocked?"ln-active":"ln-locked"}`}
                      onClick={()=>{ if(!unlocked){alert("🔒 Complete the previous level first!");return;} setSelectedLevel({...lv,subject,chapter:ch,key,unlocked,done}); }}>
                      {done?"✓":unlocked?(li+1):"🔒"}
                    </div>
                    <div style={{ position:"absolute", top:62, left:"50%", transform:"translateX(-50%)", width:120, textAlign:"center" }}>
                      <div style={{ fontSize:10, fontWeight:700, color:done?G.accent:unlocked?G.text:G.muted, lineHeight:1.3 }}>{lv.title}</div>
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

// ── LEVEL VIEW ────────────────────────────────────────────────────────────────
function LevelView({ level, subject, goBack, awardXP, showToast, currentUser }) {
  const [tab, setTab] = useState("video");
  const [done, setDone] = useState(false);
  function complete() {
    const p=DB.getProgress();
    if(!p[currentUser.id]) p[currentUser.id]={};
    if(p[currentUser.id][level.key]!=="done"){
      p[currentUser.id][level.key]="done";
      DB.setProgress(p);
      awardXP(level.xp||100, { levelsCompleted:1, subjectsStudied:1 });
      setDone(true);
    } else showToast("Already completed!","info");
  }
  return (
    <div className="fade-in">
      <button onClick={goBack} style={{ background:"transparent", border:"none", color:G.accent, cursor:"pointer", fontSize:14, fontWeight:600, marginBottom:12, padding:0 }}>← Back to {subject.name}</button>
      <div className="card" style={{ marginBottom:16, borderLeft:`4px solid ${subject.color}` }}>
        <h2 style={{ fontSize:18, fontWeight:800, marginBottom:2 }}>{level.title}</h2>
        <p style={{ color:G.muted, fontSize:13 }}>{subject.name} · {level.chapter?.title} · ⚡ {level.xp} XP</p>
      </div>
      <div style={{ display:"flex", gap:8, marginBottom:16 }}>
        {["video","notes","complete"].map(t=><div key={t} className={`tab-pill ${tab===t?"active":""}`} onClick={()=>setTab(t)}>{t==="video"?"📹 Video":t==="notes"?"📄 Notes":"✅ Complete"}</div>)}
      </div>
      {tab==="video"&&<div className="card" style={{ minHeight:260, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:14 }}>{level.video?<video controls src={level.video} style={{ width:"100%", borderRadius:6, maxHeight:300 }} />:<><div style={{ fontSize:56 }}>🎬</div><p style={{ color:G.muted }}>No video attached yet</p><p style={{ color:G.muted, fontSize:13 }}>Teacher will add video soon</p></>}</div>}
      {tab==="notes"&&<div className="card" style={{ minHeight:260, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:14 }}>{level.pdf?<embed src={level.pdf} type="application/pdf" width="100%" height="400px" style={{ borderRadius:6 }} />:<><div style={{ fontSize:56 }}>📄</div><p style={{ color:G.muted }}>No PDF notes yet</p></>}</div>}
      {tab==="complete"&&<div className="card" style={{ textAlign:"center", padding:40 }}>{done||level.done?<><div style={{ fontSize:60, marginBottom:14 }}>🎉</div><h3 style={{ fontSize:22, color:G.success, fontWeight:800 }}>Level Complete!</h3><p style={{ color:G.muted, marginTop:6 }}>You earned ⚡{level.xp} XP</p><button className="btn btn-ghost" style={{ marginTop:18 }} onClick={goBack}>Back to Levels</button></>:<><div style={{ fontSize:60, marginBottom:14 }}>🏁</div><h3 style={{ fontSize:19, fontWeight:700 }}>Mark as complete?</h3><p style={{ color:G.muted, marginTop:6, marginBottom:22 }}>Watch the video and read the notes first!</p><button className="btn btn-primary btn-lg" onClick={complete}>Complete Level — ⚡{level.xp} XP</button></>}</div>}
    </div>
  );
}

// ── QUIZ SECTION ──────────────────────────────────────────────────────────────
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
      <div style={{ display:"flex", gap:12, alignItems:"center", marginBottom:20 }}>
        <button className="btn btn-ghost btn-sm" onClick={()=>setSelectedQuiz(null)}>← Back</button>
        <h2 style={{ fontSize:18, fontWeight:800 }}>{selectedQuiz.title}</h2>
      </div>
      {selectedQuiz.questions?.map((q,i)=>(
        <div key={i} className="card" style={{ marginBottom:14 }}>
          <p style={{ fontWeight:700, marginBottom:14, color:G.text }}>Q{i+1}. {q.text}</p>
          {q.options?.map((opt,j)=>(
            <div key={j} onClick={()=>setAnswers({...answers,[i]:j})} style={{ padding:"11px 14px", borderRadius:4, marginBottom:8, background:answers[i]===j?G.accentLight:"#fff", border:`1.5px solid ${answers[i]===j?G.accent:G.border}`, cursor:"pointer", transition:"all .15s" }}>
              <span style={{ color:answers[i]===j?G.accentText:G.text, fontWeight:answers[i]===j?700:400 }}>{String.fromCharCode(65+j)}. {opt}</span>
            </div>
          ))}
        </div>
      ))}
      <button className="btn btn-primary" style={{ width:"100%", padding:"13px" }} onClick={submitQuiz}>Submit Quiz 📝</button>
    </div>
  );
  if(submitted) {
    const pct=Math.round((score/selectedQuiz.questions.length)*100);
    return (
      <div className="fade-in" style={{ textAlign:"center" }}>
        <div className="card" style={{ padding:40, borderTop:`4px solid ${pct>=80?G.success:pct>=50?"#e59819":G.danger}` }}>
          <div style={{ fontSize:60, marginBottom:14 }}>{pct>=80?"🏆":pct>=50?"👍":"📚"}</div>
          <h2 style={{ fontSize:36, fontWeight:800 }}>{pct}%</h2>
          <p style={{ color:G.muted, marginTop:6, fontSize:15 }}>{score} / {selectedQuiz.questions.length} correct</p>
          <p style={{ color:G.success, fontWeight:700, marginTop:8 }}>+{score*50} XP earned!</p>
          {pct===100&&<div style={{ marginTop:12 }}><span className="badge-chip bc-gold">💯 Perfect Score!</span></div>}
          <button className="btn btn-ghost" style={{ marginTop:20 }} onClick={()=>{setSelectedQuiz(null);setSubmitted(false);setAnswers({});}}>Back to Quizzes</button>
        </div>
      </div>
    );
  }
  return (
    <div className="fade-in">
      <h2 className="section-header">Quizzes</h2>
      {quizzes.length===0?<div className="card" style={{ textAlign:"center", padding:48, borderTop:`3px solid ${G.accent}` }}><div style={{ fontSize:60 }}>📝</div><p style={{ color:G.muted, marginTop:10 }}>No quizzes yet — your teacher will add some soon!</p></div>
      :quizzes.map(q=>(
        <div key={q.id} className="card card-hover" style={{ marginBottom:12, cursor:"pointer", display:"flex", justifyContent:"space-between", alignItems:"center" }} onClick={()=>{setSelectedQuiz(q);setAnswers({});setSubmitted(false);}}>
          <div>
            <h3 style={{ fontWeight:700, marginBottom:4 }}>{q.title}</h3>
            <p style={{ color:G.muted, fontSize:13 }}>{q.subject} · {q.questions?.length||0} questions</p>
            <div style={{ display:"flex", gap:8, marginTop:6 }}>
              <span className="badge-chip bc-green">⚡ {(q.questions?.length||0)*50} XP</span>
            </div>
          </div>
          <button className="btn btn-primary btn-sm">Start Quiz →</button>
        </div>
      ))}
    </div>
  );
}

// ── LEADERBOARD ───────────────────────────────────────────────────────────────
function Leaderboard({ currentUser }) {
  const students = DB.getUsers().filter(u=>u.role==="student");
  const sorted = [...students].sort((a,b)=>(b.xp||0)-(a.xp||0));
  const myRank = sorted.findIndex(u=>u.id===currentUser.id)+1;
  return (
    <div className="fade-in">
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
        <h2 className="section-header" style={{ marginBottom:0 }}>Leaderboard</h2>
        <span className="badge-chip bc-purple">Your rank: #{myRank}</span>
      </div>
      {/* Top 3 podium */}
      {sorted.length >= 3 && (
        <div style={{ display:"flex", justifyContent:"center", gap:16, marginBottom:24, alignItems:"flex-end" }}>
          {[sorted[1],sorted[0],sorted[2]].filter(Boolean).map((u,i)=>{
            const actual=i===0?2:i===1?1:3;
            const heights=[90,110,80];
            const av=AVATARS.find(a=>a.id===u.avatar)||AVATARS[0];
            return(
              <div key={u.id} style={{ textAlign:"center", flex:1, maxWidth:110 }}>
                <div style={{ fontSize:28 }}>{av.emoji}</div>
                <div style={{ fontWeight:700, fontSize:13, marginBottom:4 }}>{u.name.split(" ")[0]}</div>
                <div style={{ height:heights[i], background:actual===1?G.accent:actual===2?"#c0c0c0":"#cd7f32", borderRadius:"6px 6px 0 0", display:"flex", alignItems:"center", justifyContent:"center", flexDirection:"column", color:"#fff" }}>
                  <div style={{ fontSize:22 }}>{actual===1?"🥇":actual===2?"🥈":"🥉"}</div>
                  <div style={{ fontWeight:800, fontSize:14 }}>{u.xp||0} XP</div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {sorted.map((u,i)=>{
        const av=AVATARS.find(a=>a.id===u.avatar)||AVATARS[0];
        const lv=calcLevel(u.xp||0), isMe=u.id===currentUser.id;
        return(
          <div key={u.id} className="card" style={{ marginBottom:10, border:`1px solid ${isMe?G.accent:G.border}`, background:isMe?G.accentLight:"#fff" }}>
            <div style={{ display:"flex", alignItems:"center", gap:12 }}>
              <div style={{ fontSize:16, fontWeight:800, color:i===0?"#e59819":i===1?"#9fa4a8":i===2?"#cd7f32":G.muted, width:28, textAlign:"center" }}>
                {i===0?"🥇":i===1?"🥈":i===2?"🥉":`#${i+1}`}
              </div>
              <div style={{ fontSize:30 }}>{av.emoji}</div>
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:700, color:G.text }}>{u.name}{isMe&&<span style={{ color:G.accent, fontSize:12, marginLeft:6 }}>(You)</span>}</div>
                <div style={{ color:G.muted, fontSize:12 }}>{u.grade} · {getBadgeEmoji(lv)} Lv.{lv} · 🏅{DB.getBadges(u.id).length}</div>
              </div>
              <div style={{ textAlign:"right" }}>
                <div style={{ fontWeight:800, color:G.accent, fontSize:16 }}>{u.xp||0}</div>
                <div style={{ color:G.muted, fontSize:11 }}>XP · 🔥{u.streak||0}</div>
              </div>
            </div>
          </div>
        );
      })}
      {sorted.length===0&&<div className="card" style={{ textAlign:"center", padding:40 }}><div style={{ fontSize:48 }}>🏆</div><p style={{ color:G.muted, marginTop:10 }}>No students yet</p></div>}
    </div>
  );
}

// ── HELP / CHAT ───────────────────────────────────────────────────────────────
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
    const users=DB.getUsers(); const idx=users.findIndex(x=>x.id===currentUser.id);
    if(idx>=0){users[idx].messageCount=(users[idx].messageCount||0)+1;DB.setUsers(users);}
    showToast("Message sent!","success");
  }
  return (
    <div className="fade-in">
      <h2 className="section-header">Help & Chat</h2>
      {!selected?(
        teachers.length===0?<div className="card" style={{ textAlign:"center", padding:40 }}><div style={{ fontSize:48 }}>👩‍🏫</div><p style={{ color:G.muted, marginTop:10 }}>No teachers registered yet</p></div>
        :teachers.map(t=>(
          <div key={t.id} className="card card-hover" style={{ marginBottom:10, cursor:"pointer", display:"flex", alignItems:"center", gap:12 }} onClick={()=>setSelected(t)}>
            <div style={{ width:48, height:48, borderRadius:"50%", background:G.accentLight, display:"flex", alignItems:"center", justifyContent:"center", fontSize:22 }}>👩‍🏫</div>
            <div style={{ flex:1 }}>
              <div style={{ fontWeight:700 }}>{t.name}</div>
              <div style={{ color:G.muted, fontSize:13 }}>{t.email}</div>
            </div>
            <button className="btn btn-secondary btn-sm">Message</button>
          </div>
        ))
      ):(
        <>
          <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:16 }}>
            <button className="btn btn-ghost btn-sm" onClick={()=>setSelected(null)}>← Back</button>
            <div style={{ width:40, height:40, borderRadius:"50%", background:G.accentLight, display:"flex", alignItems:"center", justifyContent:"center", fontSize:20 }}>👩‍🏫</div>
            <h3 style={{ fontWeight:700 }}>{selected.name}</h3>
          </div>
          <div className="card" style={{ background:G.card2, minHeight:280, maxHeight:380, overflowY:"auto", marginBottom:12 }}>
            {msgs.length===0&&<p style={{ color:G.muted, textAlign:"center", marginTop:40 }}>No messages yet. Say hello! 👋</p>}
            {msgs.map(m=>(
              <div key={m.id} style={{ display:"flex", justifyContent:m.from===currentUser.id?"flex-end":"flex-start", marginBottom:10 }}>
                <div style={{ background:m.from===currentUser.id?G.accent:"#fff", border:`1px solid ${G.border}`, borderRadius:8, padding:"8px 14px", maxWidth:"75%", fontSize:14, color:m.from===currentUser.id?"#fff":G.text }}>
                  <div style={{ fontWeight:700, fontSize:11, color:m.from===currentUser.id?"rgba(255,255,255,.7)":G.muted, marginBottom:2 }}>{m.fromName}</div>{m.text}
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

// ── STUDENT PROFILE ───────────────────────────────────────────────────────────
function StudentProfile({ user, level, xp, streak, avatar, earnedBadges }) {
  const nextXP=xpForNext(xp);
  return (
    <div className="fade-in">
      <h2 className="section-header">My Profile</h2>
      <div className="card" style={{ textAlign:"center", padding:30, marginBottom:18, borderTop:`4px solid ${avatar.bg}` }}>
        <div style={{ fontSize:72 }}>{avatar.emoji}</div>
        <h3 style={{ fontSize:20, fontWeight:800, marginTop:8, color:G.text }}>{user.name}</h3>
        <p style={{ color:G.muted }}>{user.email}</p>
        <p style={{ color:G.muted, fontSize:13, marginTop:2 }}>{user.grade} · {user.school}</p>
        <div style={{ display:"flex", gap:8, justifyContent:"center", marginTop:14, flexWrap:"wrap" }}>
          <span className="badge-chip bc-purple">{getBadgeEmoji(level)} Level {level}</span>
          <span className="badge-chip bc-green">⚡ {xp} XP</span>
          <span className="badge-chip bc-gold">🔥 {streak} days</span>
          <span className="badge-chip bc-red">🏅 {earnedBadges.length} badges</span>
        </div>
      </div>
      <div className="card" style={{ marginBottom:14, borderLeft:`4px solid ${G.accent}` }}>
        <h4 style={{ fontWeight:700, marginBottom:12 }}>Level Progress</h4>
        <div style={{ display:"flex", justifyContent:"space-between", fontSize:13, color:G.muted, marginBottom:6 }}><span>Level {level}</span><span>Level {level+1}</span></div>
        <div className="xp-bar" style={{ height:12 }}><div className="xp-fill" style={{ width:`${Math.min((xp/nextXP)*100,100)}%` }}></div></div>
        <p style={{ color:G.muted, fontSize:13, marginTop:8 }}>{xp}/{nextXP} XP to next level</p>
      </div>
      {user.bio&&<div className="card"><h4 style={{ fontWeight:700, marginBottom:8 }}>About</h4><p style={{ color:G.muted, fontSize:14 }}>{user.bio}</p></div>}
    </div>
  );
}

// ── TEACHER HOME ──────────────────────────────────────────────────────────────
function TeacherHome({ currentUser, onLogout, showToast }) {
  const [tab, setTab] = useState("dashboard");
  const tabs=[{id:"dashboard",icon:"📊",l:"Dashboard"},{id:"subjects",icon:"📚",l:"Courses"},{id:"quiz",icon:"📝",l:"Quizzes"},{id:"students",icon:"👥",l:"Students"},{id:"messages",icon:"💬",l:"Messages"}];
  return (
    <div style={{ minHeight:"100vh", background:G.bg }}>
      <nav style={{ background:G.navBg, padding:"0 24px", height:56, display:"flex", justifyContent:"space-between", alignItems:"center", position:"sticky", top:0, zIndex:200 }}>
        <span style={{ color:"#fff", fontWeight:800, fontSize:20 }}>Edu<span style={{ color:G.accent }}>Verse</span> <span style={{ color:"#9fa4a8", fontWeight:400, fontSize:14 }}>Instructor</span></span>
        <div style={{ display:"flex", gap:12, alignItems:"center" }}>
          <span style={{ color:"#9fa4a8", fontSize:13 }}>👩‍🏫 {currentUser.name}</span>
          <button className="btn btn-sm" style={{ background:"transparent", color:"#9fa4a8", border:"1px solid #6a6f73" }} onClick={onLogout}>Logout</button>
        </div>
      </nav>
      <div className="u-tab-bar">
        {tabs.map(t=><div key={t.id} className={`u-tab ${tab===t.id?"active":""}`} onClick={()=>setTab(t.id)}>{t.icon} {t.l}</div>)}
      </div>
      <div style={{ padding:24, maxWidth:960, margin:"0 auto" }}>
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
  return (
    <div className="fade-in">
      <h2 className="section-header">Instructor Dashboard</h2>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:14, marginBottom:24 }}>
        {[[`👥`,s.length,"Total Students"],[`📝`,q.length,"Quizzes"],[`📚`,sub.length,"Subjects"]].map(([ic,v,l])=>(
          <div key={l} className="card" style={{ textAlign:"center", borderTop:`3px solid ${G.accent}` }}>
            <div style={{ fontSize:30 }}>{ic}</div>
            <div style={{ fontSize:28, fontWeight:800, color:G.accent, margin:"8px 0" }}>{v}</div>
            <div style={{ color:G.muted, fontSize:13 }}>{l}</div>
          </div>
        ))}
      </div>
      <div className="card">
        <h3 style={{ fontWeight:700, marginBottom:12 }}>Recent Students</h3>
        {s.slice(0,3).map(st=>{
          const av=AVATARS.find(a=>a.id===st.avatar)||AVATARS[0];
          return(
            <div key={st.id} style={{ display:"flex", alignItems:"center", gap:12, padding:"10px 0", borderBottom:`1px solid ${G.border}` }}>
              <span style={{ fontSize:26 }}>{av.emoji}</span>
              <div style={{ flex:1 }}><div style={{ fontWeight:600 }}>{st.name}</div><div style={{ color:G.muted, fontSize:12 }}>{st.grade} · {st.school}</div></div>
              <span className="badge-chip bc-green">⚡{st.xp||0} XP</span>
            </div>
          );
        })}
        {s.length===0&&<p style={{ color:G.muted, textAlign:"center", padding:20 }}>No students yet</p>}
      </div>
    </div>
  );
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
      <h2 className="section-header">Manage Courses & Levels</h2>
      {subjects.map((sub,si)=>(
        <div key={sub.id} className="card" style={{ marginBottom:16, borderLeft:`4px solid ${sub.color}` }}>
          <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:16 }}><span style={{ fontSize:28 }}>{sub.icon}</span><h3 style={{ fontWeight:800, fontSize:17 }}>{sub.name}</h3></div>
          {sub.chapters?.map((ch,ci)=>(
            <div key={ch.id} style={{ background:G.card2, borderRadius:6, padding:14, marginBottom:12 }}>
              <h4 style={{ fontWeight:700, marginBottom:10, color:G.text }}>{ch.title}</h4>
              {ch.levels?.map((lv,li)=>(
                <div key={lv.id} style={{ background:"#fff", borderRadius:6, padding:12, marginBottom:8, border:`1px solid ${G.border}` }}>
                  <div style={{ display:"flex", justifyContent:"space-between", marginBottom:10 }}>
                    <span style={{ fontWeight:700, fontSize:14 }}>{lv.title}</span>
                    <span className="badge-chip bc-purple">⚡{lv.xp} XP</span>
                  </div>
                  <div style={{ display:"flex", gap:8, marginBottom:6 }}>
                    <input className="input" placeholder="📹 Video URL" defaultValue={lv.video||""} onBlur={e=>attachUrl(si,ci,li,"video",e.target.value)} style={{ fontSize:12, padding:"7px 10px" }} />
                  </div>
                  <input className="input" placeholder="📄 PDF URL" defaultValue={lv.pdf||""} onBlur={e=>attachUrl(si,ci,li,"pdf",e.target.value)} style={{ fontSize:12, padding:"7px 10px" }} />
                </div>
              ))}
              <div style={{ display:"flex", gap:8, marginTop:10 }}>
                <input className="input" placeholder="New level title" value={newLvl.title} onChange={e=>setNewLvl({...newLvl,title:e.target.value})} style={{ flex:2, fontSize:13 }} />
                <input className="input" placeholder="XP" type="number" value={newLvl.xp} onChange={e=>setNewLvl({...newLvl,xp:e.target.value})} style={{ flex:1, fontSize:13 }} />
                <button className="btn btn-primary btn-sm" onClick={()=>addLevel(si,ci)}>+ Add</button>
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
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ title:"", subject:"", questions:[] });
  const [qForm, setQForm] = useState({ text:"", options:["","","",""], correct:0 });
  function addQuestion() {
    if(!qForm.text||qForm.options.some(o=>!o)) return showToast("Fill all question fields","error");
    setForm({...form, questions:[...form.questions,{...qForm}]});
    setQForm({text:"",options:["","","",""],correct:0});
  }
  function saveQuiz() {
    if(!form.title||form.questions.length===0) return showToast("Add title and questions","error");
    const updated=[...quizzes,{id:`q_${Date.now()}`,...form}];
    DB.setQuizzes(updated); setQuizzes(updated); setModal(false); setForm({title:"",subject:"",questions:[]}); showToast("Quiz created!","success");
  }
  function deleteQuiz(id){ const u=quizzes.filter(q=>q.id!==id); DB.setQuizzes(u); setQuizzes(u); showToast("Deleted","success"); }
  return (
    <div className="fade-in">
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
        <h2 className="section-header" style={{ marginBottom:0 }}>Quizzes</h2>
        <button className="btn btn-primary" onClick={()=>setModal(true)}>+ Create Quiz</button>
      </div>
      {quizzes.length===0&&<div className="card" style={{ textAlign:"center", padding:40 }}><div style={{ fontSize:60 }}>📝</div><p style={{ color:G.muted, marginTop:10 }}>No quizzes yet</p></div>}
      {quizzes.map(q=>(
        <div key={q.id} className="card" style={{ marginBottom:12, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <div><h3 style={{ fontWeight:700, marginBottom:4 }}>{q.title}</h3><p style={{ color:G.muted, fontSize:13 }}>{q.subject} · {q.questions?.length||0} questions · ⚡{(q.questions?.length||0)*50} XP</p></div>
          <button className="btn btn-danger btn-sm" onClick={()=>deleteQuiz(q.id)}>Delete</button>
        </div>
      ))}
      {modal&&(
        <div className="modal-ov" onClick={()=>setModal(false)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <h3 style={{ fontWeight:800, fontSize:18, marginBottom:20 }}>Create New Quiz</h3>
            {[["title","Quiz Title"],["subject","Subject Name"]].map(([k,l])=>(
              <div key={k} style={{ marginBottom:14 }}>
                <label style={{ fontSize:14, fontWeight:600, marginBottom:5, display:"block" }}>{l}</label>
                <input className="input" placeholder={l} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})} />
              </div>
            ))}
            <div className="divider" />
            <h4 style={{ fontWeight:700, marginBottom:14, color:G.text }}>Questions ({form.questions.length})</h4>
            {form.questions.map((q,i)=><div key={i} style={{ background:G.successBg, border:`1px solid #27ae6033`, borderRadius:4, padding:"10px 14px", marginBottom:8, fontSize:13 }}>✅ Q{i+1}: {q.text}</div>)}
            <div style={{ background:G.card2, borderRadius:6, padding:16, marginBottom:14 }}>
              <div style={{ marginBottom:10 }}>
                <label style={{ fontSize:14, fontWeight:600, marginBottom:5, display:"block" }}>Question</label>
                <input className="input" placeholder="Enter question" value={qForm.text} onChange={e=>setQForm({...qForm,text:e.target.value})} />
              </div>
              {qForm.options.map((opt,j)=>(
                <div key={j} style={{ display:"flex", gap:8, marginBottom:8, alignItems:"center" }}>
                  <input type="radio" checked={qForm.correct===j} onChange={()=>setQForm({...qForm,correct:j})} />
                  <input className="input" placeholder={`Option ${String.fromCharCode(65+j)}`} value={opt} onChange={e=>{const o=[...qForm.options];o[j]=e.target.value;setQForm({...qForm,options:o});}} style={{ flex:1, fontSize:13, padding:"8px 12px" }} />
                </div>
              ))}
              <button className="btn btn-secondary btn-sm" onClick={addQuestion}>+ Add Question</button>
            </div>
            <div style={{ display:"flex", gap:10 }}>
              <button className="btn btn-ghost" style={{ flex:1 }} onClick={()=>setModal(false)}>Cancel</button>
              <button className="btn btn-primary" style={{ flex:2 }} onClick={saveQuiz}>Save Quiz 📝</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TeacherStudents() {
  const students=[...DB.getUsers().filter(u=>u.role==="student")].sort((a,b)=>(b.xp||0)-(a.xp||0));
  return (
    <div className="fade-in">
      <h2 className="section-header">Students ({students.length})</h2>
      {students.length===0&&<div className="card" style={{ textAlign:"center", padding:40 }}><div style={{ fontSize:48 }}>👥</div><p style={{ color:G.muted, marginTop:10 }}>No students registered</p></div>}
      {students.map((s,i)=>{
        const av=AVATARS.find(a=>a.id===s.avatar)||AVATARS[0], lv=calcLevel(s.xp||0);
        return(
          <div key={s.id} className="card" style={{ marginBottom:10 }}>
            <div style={{ display:"flex", alignItems:"center", gap:12 }}>
              <div style={{ fontWeight:700, color:G.muted, width:24, fontSize:13 }}>#{i+1}</div>
              <div style={{ fontSize:28 }}>{av.emoji}</div>
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:700 }}>{s.name}</div>
                <div style={{ color:G.muted, fontSize:12 }}>{s.grade} · {s.school}</div>
              </div>
              <div style={{ display:"flex", gap:8, flexWrap:"wrap", justifyContent:"flex-end" }}>
                <span className="badge-chip bc-purple">{getBadgeEmoji(lv)} Lv.{lv}</span>
                <span className="badge-chip bc-green">⚡{s.xp||0}</span>
                <span className="badge-chip bc-gold">🔥{s.streak||0}</span>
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
  const msgs = sel ? DB.getMessages().filter(m=>(m.from===currentUser.id&&m.to===sel.id)||(m.from===sel.id&&m.to===currentUser.id)) : [];
  function send() {
    if(!msg.trim()||!sel) return;
    const all=DB.getMessages();
    all.push({ id:`m_${Date.now()}`, from:currentUser.id, to:sel.id, fromName:currentUser.name, toName:sel.name, text:msg, ts:Date.now() });
    DB.setMessages(all); setMsg(""); showToast("Sent!","success");
  }
  return (
    <div className="fade-in">
      <h2 className="section-header">Messages</h2>
      {!sel?(
        students.length===0?<div className="card" style={{ textAlign:"center", padding:40 }}><div style={{ fontSize:48 }}>👥</div><p style={{ color:G.muted, marginTop:10 }}>No students yet</p></div>
        :students.map(t=>(
          <div key={t.id} className="card card-hover" style={{ marginBottom:10, cursor:"pointer", display:"flex", alignItems:"center", gap:12 }} onClick={()=>setSel(t)}>
            <div style={{ width:44, height:44, borderRadius:"50%", background:G.accentLight, display:"flex", alignItems:"center", justifyContent:"center", fontSize:22 }}>🧑‍🎓</div>
            <div style={{ flex:1 }}><div style={{ fontWeight:700 }}>{t.name}</div><div style={{ color:G.muted, fontSize:13 }}>{t.email}</div></div>
            <button className="btn btn-secondary btn-sm">Message</button>
          </div>
        ))
      ):(
        <>
          <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:16 }}>
            <button className="btn btn-ghost btn-sm" onClick={()=>setSel(null)}>← Back</button>
            <h3 style={{ fontWeight:700 }}>{sel.name}</h3>
          </div>
          <div className="card" style={{ background:G.card2, minHeight:280, maxHeight:380, overflowY:"auto", marginBottom:12 }}>
            {msgs.length===0&&<p style={{ color:G.muted, textAlign:"center", marginTop:40 }}>No messages yet</p>}
            {msgs.map(m=><div key={m.id} style={{ display:"flex", justifyContent:m.from===currentUser.id?"flex-end":"flex-start", marginBottom:10 }}>
              <div style={{ background:m.from===currentUser.id?G.accent:"#fff", border:`1px solid ${G.border}`, borderRadius:8, padding:"8px 14px", maxWidth:"75%", fontSize:14, color:m.from===currentUser.id?"#fff":G.text }}>
                <div style={{ fontWeight:700, fontSize:11, color:m.from===currentUser.id?"rgba(255,255,255,.7)":G.muted, marginBottom:2 }}>{m.fromName}</div>{m.text}
              </div>
            </div>)}
          </div>
          <div style={{ display:"flex", gap:10 }}>
            <input className="input" placeholder="Type message..." value={msg} onChange={e=>setMsg(e.target.value)} onKeyDown={e=>e.key==="Enter"&&send()} style={{ flex:1 }} />
            <button className="btn btn-primary" onClick={send}>Send</button>
          </div>
        </>
      )}
    </div>
  );
}

// ── PRINCIPAL HOME ────────────────────────────────────────────────────────────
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
      <nav style={{ background:G.navBg, padding:"0 24px", height:56, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
        <span style={{ color:"#fff", fontWeight:800, fontSize:20 }}>Edu<span style={{ color:G.accent }}>Verse</span> <span style={{ color:"#9fa4a8", fontWeight:400, fontSize:14 }}>Principal</span></span>
        <button className="btn btn-sm" style={{ background:"transparent", color:"#9fa4a8", border:"1px solid #6a6f73" }} onClick={onLogout}>Logout</button>
      </nav>
      <div className="u-tab-bar">
        {tabs.map(t=><div key={t} className={`u-tab ${tab===t?"active":""}`} onClick={()=>setTab(t)} style={{ textTransform:"capitalize" }}>{t}</div>)}
      </div>
      <div style={{ padding:24, maxWidth:960, margin:"0 auto" }}>
        {tab==="overview"&&(
          <div className="fade-in">
            <h2 className="section-header">School Overview</h2>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(2,1fr)", gap:14, marginBottom:20 }}>
              {[[`👩‍🏫`,teachers.length,"Teachers"],[`🧑‍🎓`,students.length,"Students"],[`📚`,DB.getSubjects().length,"Subjects"],[`📝`,DB.getQuizzes().length,"Quizzes"]].map(([ic,v,l])=>(
                <div key={l} className="card" style={{ textAlign:"center", borderTop:`3px solid ${G.accent}` }}>
                  <div style={{ fontSize:32 }}>{ic}</div>
                  <div style={{ fontSize:28, fontWeight:800, color:G.accent, margin:"8px 0" }}>{v}</div>
                  <div style={{ color:G.muted }}>{l}</div>
                </div>
              ))}
            </div>
            <div className="card">
              <h3 style={{ fontWeight:700, marginBottom:10 }}>🔑 Teacher Access Key</h3>
              <div style={{ background:G.card2, borderRadius:6, padding:14, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                <span style={{ fontSize:18, fontWeight:800, color:G.accent, letterSpacing:4 }}>{TEACHER_KEY}</span>
                <button className="btn btn-ghost btn-sm" onClick={()=>{navigator.clipboard?.writeText(TEACHER_KEY);showToast("Copied!","success");}}>Copy</button>
              </div>
            </div>
          </div>
        )}
        {tab==="teachers"&&(
          <div className="fade-in">
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
              <h2 className="section-header" style={{ marginBottom:0 }}>Teachers</h2>
              <button className="btn btn-primary" onClick={()=>setModal(true)}>+ Add Teacher</button>
            </div>
            {teachers.length===0&&<div className="card" style={{ textAlign:"center", padding:40 }}><div style={{ fontSize:48 }}>👩‍🏫</div><p style={{ color:G.muted, marginTop:10 }}>No teachers yet</p></div>}
            {teachers.map(t=>(
              <div key={t.id} className="card" style={{ marginBottom:12 }}>
                <div style={{ display:"flex", alignItems:"center", gap:12 }}>
                  <div style={{ width:44, height:44, borderRadius:"50%", background:G.accentLight, display:"flex", alignItems:"center", justifyContent:"center", fontSize:22 }}>👩‍🏫</div>
                  <div style={{ flex:1 }}><div style={{ fontWeight:700 }}>{t.name}</div><div style={{ color:G.muted, fontSize:13 }}>{t.email}</div></div>
                  <button className="btn btn-danger btn-sm" onClick={()=>delTeacher(t.id)}>Remove</button>
                </div>
              </div>
            ))}
          </div>
        )}
        {tab==="students"&&(
          <div className="fade-in">
            <h2 className="section-header">All Students ({students.length})</h2>
            {[...students].sort((a,b)=>(b.xp||0)-(a.xp||0)).map((s,i)=>{
              const av=AVATARS.find(a=>a.id===s.avatar)||AVATARS[0], lv=calcLevel(s.xp||0);
              return(<div key={s.id} className="card" style={{ marginBottom:10 }}><div style={{ display:"flex", alignItems:"center", gap:12 }}><div style={{ fontWeight:700, color:G.muted, width:22, fontSize:12 }}>#{i+1}</div><div style={{ fontSize:26 }}>{av.emoji}</div><div style={{ flex:1 }}><div style={{ fontWeight:700 }}>{s.name}</div><div style={{ color:G.muted, fontSize:12 }}>{s.grade} · {s.school}</div></div><div style={{ display:"flex", gap:8, flexWrap:"wrap", justifyContent:"flex-end" }}><span className="badge-chip bc-purple">{getBadgeEmoji(lv)} Lv.{lv}</span><span className="badge-chip bc-green">⚡{s.xp||0}</span><span className="badge-chip bc-gold">🔥{s.streak||0}</span></div></div></div>);
            })}
          </div>
        )}
        {tab==="analytics"&&(
          <div className="fade-in">
            <h2 className="section-header">Analytics</h2>
            <div className="card" style={{ marginBottom:16 }}>
              <h3 style={{ fontWeight:700, marginBottom:14 }}>Top Students by XP</h3>
              {[...students].sort((a,b)=>(b.xp||0)-(a.xp||0)).slice(0,5).map((s,i)=>(
                <div key={s.id} style={{ display:"flex", alignItems:"center", gap:10, marginBottom:12 }}>
                  <span style={{ color:G.muted, width:18, fontSize:12, fontWeight:700 }}>#{i+1}</span>
                  <div style={{ flex:1 }}>
                    <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4, fontSize:14, fontWeight:600 }}><span>{s.name}</span><span style={{ color:G.accent }}>⚡{s.xp||0}</span></div>
                    <div className="progress-bar"><div style={{ height:"100%", width:`${Math.min(((s.xp||0)/500)*100,100)}%`, background:G.accent, borderRadius:3 }}></div></div>
                  </div>
                </div>
              ))}
              {students.length===0&&<p style={{ color:G.muted, textAlign:"center" }}>No data yet</p>}
            </div>
            <div className="card">
              <h3 style={{ fontWeight:700, marginBottom:10 }}>📡 LoRa Sync Status</h3>
              {(()=>{const q=DB.getLoraQueue();return(<div>
                <div style={{ display:"flex", gap:16 }}>
                  <div style={{ flex:1, background:G.card2, borderRadius:6, padding:14, textAlign:"center" }}><div style={{ fontSize:22, fontWeight:800 }}>{q.length}</div><div style={{ color:G.muted, fontSize:13 }}>Total Records</div></div>
                  <div style={{ flex:1, background:G.successBg, borderRadius:6, padding:14, textAlign:"center" }}><div style={{ fontSize:22, fontWeight:800, color:G.success }}>{q.filter(x=>x.synced).length}</div><div style={{ color:G.success, fontSize:13 }}>✅ Synced</div></div>
                  <div style={{ flex:1, background:G.warningBg, borderRadius:6, padding:14, textAlign:"center" }}><div style={{ fontSize:22, fontWeight:800, color:G.warning }}>{q.filter(x=>!x.synced).length}</div><div style={{ color:G.warning, fontSize:13 }}>⏳ Pending</div></div>
                </div>
              </div>);})()}
            </div>
          </div>
        )}
      </div>
      {modal&&(
        <div className="modal-ov" onClick={()=>setModal(false)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <h3 style={{ fontWeight:800, fontSize:18, marginBottom:20 }}>Add Teacher</h3>
            {[["name","Full Name"],["email","Email Address"],["password","Password"]].map(([k,l])=>(
              <div key={k} style={{ marginBottom:14 }}>
                <label style={{ fontSize:14, fontWeight:600, marginBottom:5, display:"block" }}>{l}</label>
                <input className="input" type={k==="password"?"password":"text"} placeholder={l} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})} />
              </div>
            ))}
            <div style={{ display:"flex", gap:10, marginTop:8 }}>
              <button className="btn btn-ghost" style={{ flex:1 }} onClick={()=>setModal(false)}>Cancel</button>
              <button className="btn btn-primary" style={{ flex:2 }} onClick={createTeacher}>Create Teacher 👩‍🏫</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
