import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, BookOpen, ChevronRight, ShoppingCart, Trophy, Zap, Orbit } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { LEVELS, DIFFICULTIES } from '../game/constants.js';
import { getDailyChallenge } from '../game/dailyChallenge.js';
import AchievementsPanel from '../components/menu/AchievementsPanel.jsx';
import SkinSelector from '../components/menu/SkinSelector.jsx';
import CometLogo from '../components/menu/CometLogo.jsx';
import { api } from '@/api/supabaseApi';
import { mergeOwnedSkins } from '@/lib/iapLocalOwnership.js';
import { registerAndroidBackHandler } from '@/lib/androidBackButton.js';
import { useTouchUi } from '@/lib/touchUi.js';
import { FooterCluster } from '@/components/navigation/SiteFooter.jsx';

const TUTORIAL_STEPS_DESKTOP = [
  {
    icon: '☄️',
    title: 'You are 3I/ATLAS™',
    desc: 'Discovered 1 July 2025, you are filed as an interstellar comet. The ship underneath has to keep that story intact from Chile to the edge of the system.',
    tip: 'Each stage is a real beat on the 2025–2026 trajectory',
  },
  {
    icon: '🌫️',
    title: 'The disguise',
    desc: 'Hold Q to dim the coma, E to vent it brighter, R to align the tail with the solar wind. You can also click and hold the Dim, Vent and Align tail buttons with the mouse. The green band on a meter is what a comet is allowed to look like.',
    tip: 'Too faint and they see the hull. Too bright and you are an engine.',
  },
  {
    icon: '🛰️',
    title: 'They are already looking',
    desc: 'Suspicion climbs when a telescope, orbiter, spectrometer, or coronagraph sees you outside the band. It falls when you look natural, or when the Sun hides you.',
    tip: 'Hit 100% and the disguise is over',
  },
  {
    icon: '🧭',
    title: 'Trajectory',
    desc: 'Steer with WASD or the arrow keys, or click and drag anywhere on the sky with the mouse. Hard turns and Shift burns raise trajectory anomaly and, near Jupiter, a radio leak. Coast while a camera is on you. Correct in the gaps.',
    tip: 'Non-gravitational acceleration is allowed only inside the jet window',
  },
  {
    icon: '📅',
    title: 'The timeline',
    desc: 'Discovery, Hubble and JWST, the Mars passage, solar conjunction, perihelion near 1.36 AU, the morning recovery, Jupiter, then departure. The briefings separate the public record from the ship log.',
    tip: 'Esc pauses at any time. Read the stage before you engage.',
  },
];

const DESKTOP_KEYS = [
  ['WASD / ←↑↓→', 'Steer'],
  ['Mouse drag', 'Steer'],
  ['Q', 'Dim'],
  ['E', 'Vent'],
  ['R', 'Align tail'],
  ['Shift', 'Burn'],
  ['1 2 3', 'Spectrum'],
  ['F', 'Outburst'],
  ['Esc', 'Pause'],
];

const TUTORIAL_STEPS_TOUCH = [
  {
    icon: '☄️',
    title: 'You are 3I/ATLAS™',
    desc: 'Discovered 1 July 2025, you are filed as an interstellar comet. The ship underneath has to keep that story intact from Chile to the edge of the system.',
    tip: 'Each stage is a real beat on the 2025–2026 trajectory',
  },
  {
    icon: '🌫️',
    title: 'The disguise',
    desc: 'Use Dim to thin the coma, Vent to brighten it, and Align Tail to keep the ion trail antisunward. The green band on a meter is what a comet is allowed to look like.',
    tip: 'Too faint and they see the hull. Too bright and you are an engine.',
  },
  {
    icon: '🛰️',
    title: 'They are already looking',
    desc: 'Suspicion climbs when a telescope, orbiter, spectrometer, or coronagraph sees you outside the band. It falls when you look natural, or when the Sun hides you.',
    tip: 'Hit 100% and the disguise is over',
  },
  {
    icon: '🧭',
    title: 'Trajectory',
    desc: 'Steer with the on-screen joystick. Hard turns and Burn raise trajectory anomaly and, near Jupiter, a radio leak. Coast while a camera is on you. Correct in the gaps.',
    tip: 'Non-gravitational acceleration is allowed only inside the jet window',
  },
  {
    icon: '📅',
    title: 'The timeline',
    desc: 'Discovery, Hubble and JWST, the Mars passage, solar conjunction, perihelion near 1.36 AU, the morning recovery, Jupiter, then departure. The briefings separate the public record from the ship log.',
    tip: 'Read the stage before you engage',
  },
];

export default function MainMenu({ onStartGame }) {
  const navigate = useNavigate();
  const touchUi = useTouchUi();
  const TUTORIAL_STEPS = touchUi ? TUTORIAL_STEPS_TOUCH : TUTORIAL_STEPS_DESKTOP;
  const [showTutorial, setShowTutorial] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const [selectedLevel, setSelectedLevel] = useState(0);
  const [difficulty, setDifficulty] = useState('medium');
  const [achievements, setAchievements] = useState([]);
  const [ownedSkins, setOwnedSkins] = useState(['default']);
  const [selectedSkin, setSelectedSkin] = useState('default');
  const [profileId, setProfileId] = useState(null);
  const canvasRef = useRef(null);
  const animRef = useRef(null);

  useEffect(() => {
    document.body.classList.toggle('atlas-tutorial-open', showTutorial);
    return () => document.body.classList.remove('atlas-tutorial-open');
  }, [showTutorial]);

  useEffect(() => {
    return registerAndroidBackHandler(() => {
      if (showTutorial) {
        setShowTutorial(false);
        return true;
      }
      // Let the Android listener minimize/exit when already on the home menu.
      return false;
    });
  }, [showTutorial]);

  useEffect(() => {
    // Device IAP unlocks are available even before sign-in
    setOwnedSkins(mergeOwnedSkins(['default']));

    api.auth.me().then(async (me) => {
      if (!me) return;
      try {
        const profiles = await api.entities.PlayerProfile.filter({ user_email: me.email });
        const profile = profiles?.[0];
        if (profile) {
          setOwnedSkins(mergeOwnedSkins(profile.owned_skins || ['default']));
          setSelectedSkin(profile.selected_skin || 'default');
          setProfileId(profile.id);
        }
        const items = (profile?.achievements || []).map((id) => ({
          id,
          name: id === 'perfect_stealth' ? 'Perfect Stealth' : id === 'five_missions' ? 'Five Missions' : 'Top 10',
          description: id === 'perfect_stealth' ? 'Finish a run under 5% detection.' : id === 'five_missions' ? 'Complete five missions.' : 'Reach the top 10 leaderboard.',
        }));
        setAchievements(items);
      } catch (err) {
        console.warn('Failed to load player profile:', err);
      }
    });

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const stars = Array.from({ length: 350 }, () => ({
      x: Math.random() * canvas.width, y: Math.random() * canvas.height,
      r: Math.random() < 0.05 ? Math.random() * 2 + 1 : Math.random() * 0.8 + 0.2,
      s: Math.random() * 0.015 + 0.003, o: Math.random() * Math.PI * 2,
      col: Math.random() < 0.08 ? '#ffd0a0' : Math.random() < 0.08 ? '#a8c8ff' : '#ffffff',
    }));

    // Drifting comet trails
    const comets = Array.from({ length: 4 }, () => ({
      x: Math.random() * canvas.width, y: Math.random() * canvas.height,
      vx: 0.15 + Math.random() * 0.2, vy: (Math.random() - 0.5) * 0.1,
      trail: [], life: Math.random(),
      col: ['rgba(180,100,255,', 'rgba(100,200,255,', 'rgba(255,200,100,'][Math.floor(Math.random() * 3)],
    }));

    let t = 0;
    const draw = () => {
      t++;
      ctx.fillStyle = 'rgba(1,1,12,0.18)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Stars
      for (const s of stars) {
        const f = 0.5 + 0.5 * Math.sin(t * s.s + s.o);
        const a = f * (s.r > 1 ? 0.9 : 0.6);
        const col = s.col === '#ffd0a0' ? `rgba(255,208,160,${a})` : s.col === '#a8c8ff' ? `rgba(168,200,255,${a})` : `rgba(255,255,255,${a})`;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = col; ctx.fill();
        if (s.r > 1) {
          ctx.strokeStyle = `rgba(255,255,255,${a * 0.3})`; ctx.lineWidth = 0.5;
          ctx.beginPath(); ctx.moveTo(s.x - s.r * 3, s.y); ctx.lineTo(s.x + s.r * 3, s.y);
          ctx.moveTo(s.x, s.y - s.r * 3); ctx.lineTo(s.x, s.y + s.r * 3); ctx.stroke();
        }
      }

      // Comets
      for (const c of comets) {
        c.x += c.vx; c.y += c.vy;
        c.trail.push({ x: c.x, y: c.y });
        if (c.trail.length > 40) c.trail.shift();
        if (c.x > canvas.width + 50) { c.x = -50; c.y = Math.random() * canvas.height; c.trail = []; }
        for (let i = 1; i < c.trail.length; i++) {
          const prog = i / c.trail.length;
          ctx.beginPath(); ctx.moveTo(c.trail[i-1].x, c.trail[i-1].y); ctx.lineTo(c.trail[i].x, c.trail[i].y);
          ctx.strokeStyle = c.col + (prog * 0.5) + ')'; ctx.lineWidth = prog * 2.5; ctx.stroke();
        }
      }

      animRef.current = requestAnimationFrame(draw);
    };
    ctx.fillStyle = '#01010c'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    draw();
    return () => { cancelAnimationFrame(animRef.current); window.removeEventListener('resize', resize); };
  }, []);

  const selectedLvl = LEVELS[selectedLevel];
  const daily = getDailyChallenge();

  return (
    <div className="relative w-screen h-screen overflow-x-hidden overflow-y-auto overscroll-none font-exo" style={{ background: '#01010c' }}>
      <canvas ref={canvasRef} className="fixed inset-0 w-full h-full" style={{ zIndex: 0 }} />

      {/* Radial vignette */}
      <div className="fixed inset-0 pointer-events-none" style={{ zIndex: 1, background: 'radial-gradient(ellipse at 50% 100%, transparent 40%, rgba(0,0,8,0.7) 100%)' }} />

      <div className="relative z-20 min-h-full flex flex-col items-center justify-start px-4 gap-0" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 2rem)', paddingBottom: 'calc(env(safe-area-inset-bottom) + 7rem)' }}>

        {/* ── HERO ── */}
        <motion.div
          initial={{ opacity: 0, y: -24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
          className="text-center mb-8"
        >
          {/* Logo */}
          <motion.div
            className="mx-auto mb-4 relative"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
          >
            <CometLogo size={200} />
          </motion.div>

          <h1 className="font-orbitron text-2xl sm:text-3xl font-black text-white tracking-[0.14em] mt-1" style={{ textShadow: '0 0 30px rgba(140,80,255,0.7)' }}>
            3I/ATLAS™
          </h1>
          <div className="text-xs tracking-widest mt-2 mb-1" style={{ color: 'rgba(255,255,255,0.25)', fontFamily: "'Exo 2', sans-serif" }}>
            by <span style={{ color: 'rgba(200,180,255,0.45)' }}>Andrew Gray</span>
            <span className="text-white/20"> · </span>
            <span style={{ color: 'rgba(200,180,255,0.45)' }}>YouNeeK™</span>
          </div>
          <p className="text-sm text-white/50 mt-2 max-w-md mx-auto leading-relaxed">
            You are 3I/ATLAS™. To the sky you are an interstellar comet. Keep the coma, the tail, and the trajectory boring — from the night you are discovered until you leave the solar system.
          </p>
        </motion.div>

        {/* ── LEVEL SELECT ── */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.6 }}
          className="w-full max-w-xl mb-6"
        >
          <div className="font-orbitron text-[11px] text-white/25 tracking-[0.3em] text-center mb-3">
            TRAJECTORY
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {LEVELS.map((level, i) => (
              <motion.button
                key={level.id}
                onClick={() => setSelectedLevel(i)}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.96 }}
                className={`relative p-3 rounded-2xl border text-left transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-violet-500
                  ${selectedLevel === i
                    ? 'border-violet-500/70 bg-violet-900/30'
                    : 'border-white/8 bg-white/4 hover:border-white/18 hover:bg-white/6'
                  }`}
                style={selectedLevel === i ? { boxShadow: `0 0 20px ${level.accent}55, 0 4px 20px rgba(0,0,0,0.4)` } : { boxShadow: '0 2px 12px rgba(0,0,0,0.3)' }}
              >
                <div className="text-base mb-1.5">{level.icon}</div>
                <div className="font-orbitron text-[10px] text-white/35 mb-0.5">{level.dateLabel}</div>
                <div className="font-orbitron text-[10px] font-bold text-white leading-tight">{level.name}</div>
                {selectedLevel === i && (
                  <motion.div
                    className="absolute top-2.5 right-2.5 w-1.5 h-1.5 rounded-full"
                    style={{ background: level.accent }}
                    animate={{ opacity: [1, 0.2, 1] }}
                    transition={{ duration: 1.2, repeat: Infinity }}
                  />
                )}
              </motion.button>
            ))}
          </div>

          {/* Selected level description */}
          <AnimatePresence mode="wait">
            <motion.div
              key={selectedLevel}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
              className="mt-3 px-4 py-2.5 rounded-xl border border-white/6 bg-white/3"
            >
              <div className="text-[11px] text-white/45 leading-relaxed">{selectedLvl.description}</div>
              {selectedLvl.hint && (
                <div className="text-[10px] mt-2 font-orbitron tracking-wide" style={{ color: 'rgba(167,139,250,0.75)' }}>
                  {selectedLvl.hint}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </motion.div>

        {/* ── DIFFICULTY SELECT ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4, duration: 0.6 }}
          className="w-full max-w-xl mb-5"
        >
          <div className="font-orbitron text-[11px] text-white/25 tracking-[0.3em] text-center mb-3">
            DIFFICULTY
          </div>
          <div className="grid grid-cols-3 gap-2">
            {Object.values(DIFFICULTIES).map((d) => (
              <motion.button
                key={d.id}
                onClick={() => setDifficulty(d.id)}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.96 }}
                className="relative p-3 rounded-2xl border text-center transition-all duration-200 outline-none"
                style={{
                  borderColor: difficulty === d.id ? d.borderColor : 'rgba(255,255,255,0.08)',
                  background: difficulty === d.id ? d.bg : 'rgba(255,255,255,0.03)',
                  boxShadow: difficulty === d.id ? `0 0 18px ${d.glow}, 0 4px 16px rgba(0,0,0,0.4)` : '0 2px 12px rgba(0,0,0,0.3)',
                }}
              >
                <div className="font-orbitron text-xs font-bold mb-1" style={{ color: difficulty === d.id ? d.color : 'rgba(255,255,255,0.5)' }}>
                  {d.label}
                </div>
                <div className="text-[9px] leading-tight" style={{ color: 'rgba(255,255,255,0.35)', fontFamily: "'Exo 2', sans-serif" }}>
                  {d.description}
                </div>
                {difficulty === d.id && (
                  <motion.div
                    className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full"
                    style={{ background: d.color }}
                    animate={{ opacity: [1, 0.2, 1] }}
                    transition={{ duration: 1.2, repeat: Infinity }}
                  />
                )}
              </motion.button>
            ))}
          </div>
        </motion.div>

        {/* ── GAME MODES ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45, duration: 0.6 }}
          className="w-full max-w-xl mb-5"
        >
          <div className="font-orbitron text-[11px] text-white/25 tracking-[0.3em] text-center mb-3">
            GAME MODES
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <motion.button
              onClick={() => navigate(`/game?level=0&difficulty=${difficulty}&skin=${selectedSkin}&mode=solar_run`)}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              className="p-4 rounded-2xl border text-left transition-all"
              style={{ borderColor: 'rgba(251,191,36,0.45)', background: 'rgba(251,191,36,0.08)', boxShadow: '0 0 20px rgba(251,191,36,0.15)' }}
            >
              <div className="flex items-center gap-2 mb-1">
                <Orbit className="w-4 h-4 text-amber-400" />
                <span className="font-orbitron text-xs font-bold text-amber-300">FULL TIMELINE</span>
              </div>
              <p className="text-[10px] text-white/45 leading-relaxed">All eight stages, from the Chilean discovery through perihelion to the hyperbolic exit.</p>
            </motion.button>
            <motion.button
              onClick={() => navigate(`/game?level=${daily.levelId}&difficulty=${daily.difficulty}&skin=${selectedSkin}&mode=daily`)}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              className="p-4 rounded-2xl border text-left transition-all"
              style={{ borderColor: 'rgba(52,211,153,0.45)', background: 'rgba(52,211,153,0.08)', boxShadow: '0 0 20px rgba(52,211,153,0.15)' }}
            >
              <div className="flex items-center gap-2 mb-1">
                <Zap className="w-4 h-4 text-emerald-400" />
                <span className="font-orbitron text-xs font-bold text-emerald-300">DAILY CHALLENGE</span>
              </div>
              <p className="text-[10px] text-white/45 leading-relaxed">
                {daily.level.name} · {daily.difficultyDef.label} · {daily.bonusLabel}
              </p>
            </motion.button>
          </div>
        </motion.div>

        {/* ── SKIN SELECTOR ── */}
        <SkinSelector
          ownedSkins={ownedSkins}
          selectedSkin={selectedSkin}
          onSelect={async (skinId) => {
            setSelectedSkin(skinId);
            if (profileId) {
              await api.entities.PlayerProfile.update(profileId, { selected_skin: skinId });
            }
          }}
        />

        {/* ── ACTIONS ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="flex flex-col items-center gap-3 w-full"
        >
          <div className="flex flex-col sm:flex-row gap-3 w-full max-w-xl justify-center items-stretch">
            <motion.button
              onClick={() => { setTutorialStep(0); setShowTutorial(true); }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              className="flex w-full sm:w-auto justify-center items-center gap-2 px-5 py-3 rounded-2xl border border-white/12 bg-white/5 hover:bg-white/10 text-white/60 hover:text-white/90 font-orbitron text-xs tracking-wider transition-all duration-200 outline-none"
            >
              <BookOpen className="w-3.5 h-3.5" />
              HOW TO PLAY
            </motion.button>

            <motion.button
              onClick={() => navigate(`/game?level=${selectedLevel}&difficulty=${difficulty}&skin=${selectedSkin}&mode=mission`)}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className="flex flex-1 justify-center items-center gap-3 px-8 py-4 rounded-2xl font-orbitron text-base font-bold text-white tracking-wider transition-all duration-200 outline-none"
              style={{
                background: 'linear-gradient(135deg, #7c3aed, #5b21b6)',
                boxShadow: '0 0 32px rgba(140,80,255,0.7), 0 4px 20px rgba(0,0,0,0.5)',
                minHeight: '56px',
              }}
            >
              <Play className="w-5 h-5 fill-white" />
              ENGAGE DISGUISE
              <ChevronRight className="w-5 h-5 opacity-70" />
            </motion.button>
          </div>

          {/* Secondary nav */}
          <div className="flex flex-col sm:flex-row gap-3 w-full max-w-xl justify-center">
            <motion.button
              onClick={() => navigate('/leaderboard')}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              className="flex w-full sm:w-auto justify-center items-center gap-2 px-5 py-3 rounded-2xl border font-orbitron text-xs tracking-wider transition-all"
              style={{ borderColor: 'rgba(14,165,233,0.6)', background: 'rgba(14,165,233,0.18)', color: '#38bdf8', boxShadow: '0 0 16px rgba(14,165,233,0.3), 0 4px 16px rgba(0,0,0,0.4)' }}
            >
              <Trophy className="w-4 h-4" />
              LEADERBOARD
            </motion.button>
            <motion.button
              onClick={() => navigate('/store')}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              className="flex w-full sm:w-auto justify-center items-center gap-2 px-5 py-3 rounded-2xl border font-orbitron text-xs tracking-wider transition-all"
              style={{ borderColor: 'rgba(124,58,237,0.6)', background: 'rgba(124,58,237,0.18)', color: '#c4b5fd', boxShadow: '0 0 16px rgba(124,58,237,0.3), 0 4px 16px rgba(0,0,0,0.4)' }}
            >
              <ShoppingCart className="w-4 h-4" />
              STORE
            </motion.button>
          </div>
        </motion.div>

        <div className="w-full max-w-xl mt-4 mb-6">
          <AchievementsPanel achievements={achievements} />
        </div>

        {/* Bottom hint bar */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2 }}
          className="mt-6 mb-2 flex flex-wrap items-center justify-center gap-4 px-4"
        >
          {[
            { icon: '⌨', label: 'WASD STEER' },
            { icon: 'Q', label: 'DIM COMA' },
            { icon: 'E', label: 'VENT' },
            { icon: 'R', label: 'ALIGN TAIL' },
          ].map(h => (
            <div key={h.label} className="flex items-center gap-1.5">
              <span className="font-orbitron text-[8px] px-1.5 py-0.5 rounded bg-white/8 border border-white/12 text-white/50">{h.icon}</span>
              <span className="font-orbitron text-[8px] text-white/25 tracking-wider hidden sm:block">{h.label}</span>
            </div>
          ))}
        </motion.div>

        <FooterCluster className="mt-4 mb-2" />
      </div>

      {/* ── TUTORIAL MODAL ── */}
      <AnimatePresence>
        {showTutorial && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center px-4"
            style={{
              background: 'rgba(0,0,10,0.88)',
              backdropFilter: 'blur(8px)',
              // Tab bar is hidden via body.atlas-tutorial-open; keep home-indicator inset.
              paddingTop: 'max(16px, env(safe-area-inset-top, 0px))',
              paddingBottom: 'max(16px, env(safe-area-inset-bottom, 0px))',
            }}
            onClick={() => setShowTutorial(false)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0, scale: 0.95 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 40, opacity: 0, scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 300, damping: 28 }}
              onClick={e => e.stopPropagation()}
              className={`w-full ${touchUi ? 'max-w-sm' : 'max-w-xl'} rounded-3xl overflow-hidden max-h-full overflow-y-auto`}
              style={{ background: 'rgba(12,8,28,0.98)', border: '1px solid rgba(140,80,255,0.25)', boxShadow: '0 32px 80px rgba(0,0,0,0.8), 0 0 40px rgba(100,60,200,0.15)' }}
            >
              {/* Progress bar */}
              <div className="h-0.5 bg-white/8">
                <motion.div
                  className="h-full bg-violet-500"
                  animate={{ width: `${((tutorialStep + 1) / TUTORIAL_STEPS.length) * 100}%` }}
                  transition={{ duration: 0.3 }}
                />
              </div>

              <div className="p-6">
                <div className="flex items-center justify-between mb-5">
                  <div className="font-orbitron text-[9px] text-violet-400/70 tracking-[0.3em]">
                    HOW TO PLAY
                  </div>
                  <div className="font-orbitron text-[9px] text-white/30">
                    {tutorialStep + 1} / {TUTORIAL_STEPS.length}
                  </div>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={tutorialStep}
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={{ duration: 0.22 }}
                  >
                    <div className="text-3xl mb-4">{TUTORIAL_STEPS[tutorialStep].icon}</div>
                    <h3 className="font-orbitron text-xl font-bold text-white mb-2">
                      {TUTORIAL_STEPS[tutorialStep].title}
                    </h3>
                    <p className="text-sm text-white/60 leading-relaxed mb-4">
                      {TUTORIAL_STEPS[tutorialStep].desc}
                    </p>
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-violet-900/30 border border-violet-500/20">
                      <span className="text-violet-400 text-xs">💡</span>
                      <span className="text-xs text-violet-300/80 italic">{TUTORIAL_STEPS[tutorialStep].tip}</span>
                    </div>
                    {!touchUi && (
                      <div className="mt-4 grid grid-cols-3 gap-px rounded-xl overflow-hidden border border-white/10 bg-white/10" aria-label="Keyboard and mouse controls">
                        {DESKTOP_KEYS.map(([keys, action]) => (
                          <div key={keys} className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[rgba(12,8,28,0.98)]">
                            <kbd className="font-orbitron text-[9px] px-1.5 py-0.5 rounded-md text-violet-100/85 bg-white/10 border border-white/15 whitespace-nowrap">{keys}</kbd>
                            <span className="text-[11px] text-white/55 truncate">{action}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>

                <div className="flex gap-2 mt-6">
                  <button
                    onClick={() => setTutorialStep(Math.max(0, tutorialStep - 1))}
                    disabled={tutorialStep === 0}
                    className="flex-1 min-h-[44px] py-3 rounded-2xl border border-white/10 font-orbitron text-xs text-white/40 disabled:opacity-20 hover:bg-white/5 transition-all duration-200"
                  >
                    PREV
                  </button>
                  {tutorialStep < TUTORIAL_STEPS.length - 1 ? (
                    <button
                      onClick={() => setTutorialStep(tutorialStep + 1)}
                      className="flex-2 flex-grow min-h-[44px] py-3 rounded-2xl font-orbitron text-xs text-white transition-all duration-200"
                      style={{ background: 'linear-gradient(135deg,#7c3aed,#5b21b6)', boxShadow: '0 4px 16px rgba(100,60,200,0.4)' }}
                    >
                      NEXT →
                    </button>
                  ) : (
                    <button
                      onClick={() => setShowTutorial(false)}
                      className="flex-2 flex-grow min-h-[44px] py-3 rounded-2xl font-orbitron text-xs text-white transition-all duration-200"
                      style={{ background: 'linear-gradient(135deg,#059669,#047857)', boxShadow: '0 4px 16px rgba(5,150,105,0.4)' }}
                    >
                      LET'S GO ✓
                    </button>
                  )}
                </div>

                {/* Dot indicators */}
                <div className="flex justify-center gap-1.5 mt-4">
                  {TUTORIAL_STEPS.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setTutorialStep(i)}
                      className={`min-w-[44px] min-h-[44px] flex items-center justify-center transition-all duration-200 ${i === tutorialStep ? '' : ''}`}
                    >
                      <span className={`rounded-full transition-all duration-200 ${i === tutorialStep ? 'w-4 h-1.5 bg-violet-400' : 'w-1.5 h-1.5 bg-white/20 hover:bg-white/40'}`} />
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}