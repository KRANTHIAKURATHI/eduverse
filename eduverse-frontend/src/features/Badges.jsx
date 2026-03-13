
export const BADGE_DEFS = [
  // Streak badges
  { id: "streak_3",    icon: "🔥",  name: "On Fire",        desc: "3-day streak",          cat: "Streak",   check: (s) => s.streak >= 3 },
  { id: "streak_7",    icon: "🌟",  name: "Week Warrior",   desc: "7-day streak",          cat: "Streak",   check: (s) => s.streak >= 7 },
  { id: "streak_30",   icon: "💎",  name: "Unstoppable",    desc: "30-day streak",         cat: "Streak",   check: (s) => s.streak >= 30 },

  // XP badges
  { id: "xp_100",      icon: "⭐",  name: "First Steps",    desc: "Earn 100 XP",           cat: "XP",       check: (s) => s.xp >= 100 },
  { id: "xp_500",      icon: "🌠",  name: "Rising Star",    desc: "Earn 500 XP",           cat: "XP",       check: (s) => s.xp >= 500 },
  { id: "xp_1000",     icon: "🚀",  name: "XP Explorer",    desc: "Earn 1000 XP",          cat: "XP",       check: (s) => s.xp >= 1000 },
  { id: "xp_5000",     icon: "👑",  name: "Legend",         desc: "Earn 5000 XP",          cat: "XP",       check: (s) => s.xp >= 5000 },

  // Level badges
  { id: "level_3",     icon: "🌿",  name: "Growing Mind",   desc: "Reach Level 3",         cat: "Level",    check: (s) => calcLevel(s.xp) >= 3 },
  { id: "level_5",     icon: "🌳",  name: "Knowledge Tree", desc: "Reach Level 5",         cat: "Level",    check: (s) => calcLevel(s.xp) >= 5 },
  { id: "level_10",    icon: "🏆",  name: "Champion",       desc: "Reach Level 10",        cat: "Level",    check: (s) => calcLevel(s.xp) >= 10 },

  // Quiz badges
  { id: "quiz_first",  icon: "📝",  name: "Quiz Starter",   desc: "Complete first quiz",   cat: "Quiz",     check: (s) => (s.quizCount || 0) >= 1 },
  { id: "quiz_5",      icon: "🎯",  name: "Quiz Hunter",    desc: "Complete 5 quizzes",    cat: "Quiz",     check: (s) => (s.quizCount || 0) >= 5 },
  { id: "quiz_perfect",icon: "💯",  name: "Perfect Score",  desc: "Score 100% on a quiz",  cat: "Quiz",     check: (s) => (s.perfectQuiz || false) },

  // Progress badges
  { id: "level_done_1",icon: "✅",  name: "First Win",      desc: "Complete first level",  cat: "Progress", check: (s) => (s.levelsCompleted || 0) >= 1 },
  { id: "level_done_10",icon:"🎖️", name: "Committed",      desc: "Complete 10 levels",    cat: "Progress", check: (s) => (s.levelsCompleted || 0) >= 10 },
  { id: "level_done_25",icon:"🥇",  name: "Achiever",       desc: "Complete 25 levels",    cat: "Progress", check: (s) => (s.levelsCompleted || 0) >= 25 },

  // Subject badges
  { id: "multi_subject",icon:"📚",  name: "Scholar",        desc: "Study 3+ subjects",     cat: "Progress", check: (s) => (s.subjectsStudied || 0) >= 3 },
  { id: "early_bird",  icon: "🌅",  name: "Early Bird",     desc: "Log in before 7 AM",    cat: "Special",  check: (s) => (s.earlyBird || false) },
  { id: "night_owl",   icon: "🦉",  name: "Night Owl",      desc: "Study after 10 PM",     cat: "Special",  check: (s) => (s.nightOwl || false) },
  { id: "helper",      icon: "💬",  name: "Helper",         desc: "Send 5 messages",       cat: "Special",  check: (s) => (s.messageCount || 0) >= 5 },
];

function calcLevel(xp) {
  const levels = [0,100,250,500,900,1400,2000,2800,3700,5000];
  for (let i = levels.length-1; i >= 0; i--) if (xp >= levels[i]) return i + 1;
  return 1;
}

//CHECK & AWARD BADGES
export function checkAndAwardBadges(userStats) {
  const DB_KEY = `ev_badges_${userStats.id}`;
  const earned = JSON.parse(localStorage.getItem(DB_KEY) || "[]");
  const newlyEarned = [];

  for (const badge of BADGE_DEFS) {
    if (!earned.includes(badge.id) && badge.check(userStats)) {
      earned.push(badge.id);
      newlyEarned.push(badge);
    }
  }

  if (newlyEarned.length > 0) {
    localStorage.setItem(DB_KEY, JSON.stringify(earned));
  }
  return { earned, newlyEarned };
}

export function getEarnedBadges(userId) {
  return JSON.parse(localStorage.getItem(`ev_badges_${userId}`) || "[]");
}

//BADGE NOTIFICATION COMPONENT
const G = {
  bg: "#0A0E1A", card: "#111827", card2: "#1A2235",
  border: "#1E2D45", accent: "#6C63FF", text: "#E8EDF5", muted: "#6B7A99",
};

export function BadgeNotification({ badge, onClose }) {
  if (!badge) return null;
  return (
    <div style={{
      position: "fixed", top: 80, left: "50%", transform: "translateX(-50%)",
      zIndex: 9999, background: `linear-gradient(135deg, #6C63FF22, ${G.card})`,
      border: "2px solid #6C63FF", borderRadius: 20, padding: "20px 32px",
      textAlign: "center", boxShadow: "0 8px 40px rgba(108,99,255,.5)",
      animation: "badgePop .5s cubic-bezier(.175,.885,.32,1.275)",
      minWidth: 260,
    }}>
      <style>{`
        @keyframes badgePop {
          from { transform: translateX(-50%) scale(0.5); opacity: 0; }
          to   { transform: translateX(-50%) scale(1);   opacity: 1; }
        }
      `}</style>
      <div style={{ fontSize: 52, marginBottom: 8 }}>{badge.icon}</div>
      <div style={{ fontSize: 11, color: "#a89ff5", fontWeight: 700, letterSpacing: 2, textTransform: "uppercase", marginBottom: 4 }}>Achievement Unlocked!</div>
      <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 4 }}>{badge.name}</div>
      <div style={{ fontSize: 13, color: G.muted }}>{badge.desc}</div>
    </div>
  );
}

//BADGES PAGE COMPONENT
export function BadgesPage({ user }) {
  const earned = getEarnedBadges(user.id);
  const cats = [...new Set(BADGE_DEFS.map(b => b.cat))];

  return (
    <div style={{ animation: "fadeIn .4s ease" }}>
      <style>{`@keyframes fadeIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}`}</style>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h2 style={{ fontSize: 20, fontWeight: 800 }}>🏅 Achievements</h2>
        <span style={{ background: "rgba(108,99,255,.2)", color: "#a89ff5", border: "1px solid rgba(108,99,255,.3)", borderRadius: 20, padding: "4px 14px", fontSize: 13, fontWeight: 700 }}>
          {earned.length}/{BADGE_DEFS.length} earned
        </span>
      </div>

      {/* Progress bar */}
      <div style={{ background: G.card, border: `1px solid ${G.border}`, borderRadius: 16, padding: "16px 20px", marginBottom: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: G.muted, marginBottom: 8 }}>
          <span>Collection Progress</span>
          <span>{Math.round((earned.length / BADGE_DEFS.length) * 100)}%</span>
        </div>
        <div style={{ height: 10, background: G.card2, borderRadius: 5, overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${(earned.length / BADGE_DEFS.length) * 100}%`, background: "linear-gradient(90deg,#6C63FF,#00C9A7)", borderRadius: 5, transition: "width .6s ease" }} />
        </div>
      </div>

      {cats.map(cat => (
        <div key={cat} style={{ marginBottom: 28 }}>
          <h3 style={{ fontSize: 13, fontWeight: 700, color: G.muted, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 14 }}>{cat}</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 12 }}>
            {BADGE_DEFS.filter(b => b.cat === cat).map(badge => {
              const isEarned = earned.includes(badge.id);
              return (
                <div key={badge.id} style={{
                  background: isEarned ? `linear-gradient(135deg, ${G.card2}, ${G.card})` : G.card,
                  border: `1.5px solid ${isEarned ? "#6C63FF55" : G.border}`,
                  borderRadius: 16, padding: "18px 12px", textAlign: "center",
                  opacity: isEarned ? 1 : 0.45,
                  filter: isEarned ? "none" : "grayscale(1)",
                  transition: "all .2s",
                  position: "relative", overflow: "hidden",
                }}>
                  {isEarned && (
                    <div style={{ position: "absolute", top: 6, right: 8, fontSize: 10, color: "#00C9A7", fontWeight: 700 }}>✓</div>
                  )}
                  <div style={{ fontSize: 36, marginBottom: 8 }}>{badge.icon}</div>
                  <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 3 }}>{badge.name}</div>
                  <div style={{ fontSize: 11, color: G.muted, lineHeight: 1.4 }}>{badge.desc}</div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
