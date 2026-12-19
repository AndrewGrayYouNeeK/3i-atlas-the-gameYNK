import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import CampaignCanvas from '../components/game/CampaignCanvas.jsx';
import CampaignHUD from '../components/game/CampaignHUD.jsx';
import CampaignControls from '../components/game/CampaignControls.jsx';
import BriefingScreen from '../components/game/BriefingScreen.jsx';
import GameOverScreen from '../components/game/GameOverScreen.jsx';
import PostRunStatsScreen from '../components/game/PostRunStatsScreen.jsx';
import PauseMenu from '../components/game/PauseMenu.jsx';
import EndgameScreen from '../components/game/EndgameScreen.jsx';
import { LEVELS, getCraft } from '../game/constants.js';
import { getDailyChallenge } from '../game/dailyChallenge.js';
import { api } from '@/api/supabaseApi';
import { useDeviceProfile } from '@/lib/touchUi.js';
import { registerAndroidBackHandler } from '@/lib/androidBackButton.js';

export default function Game({ levelId: initialLevel = 0, difficulty = 'medium', skin = 'default', mode = 'mission', onMainMenu, totalScoreRef }) {
  const dailyChallenge = useMemo(() => (mode === 'daily' ? getDailyChallenge() : null), [mode]);
  const engineOptions = useMemo(() => ({
    mode,
    threatBonus: dailyChallenge?.threatBonus || 0,
    scanMult: dailyChallenge?.scanMult || 1,
    gasPenalty: dailyChallenge?.gasPenalty || 0,
  }), [mode, dailyChallenge]);

  const [levelId, setLevelId] = useState(() => Math.max(0, Math.min(LEVELS.length - 1, initialLevel || 0)));
  const [gameKey, setGameKey] = useState(0);
  const [score, setScore] = useState(0);
  const [totalScore, setTotalScore] = useState(totalScoreRef?.current || 0);
  const [hud, setHud] = useState(null);
  const [postRunStats, setPostRunStats] = useState(null);
  const [paused, setPaused] = useState(false);
  const [state, setState] = useState('briefing');
  const [gameOverReason, setGameOverReason] = useState('detected');
  const engineRef = useRef(null);
  const stage = LEVELS[levelId];
  const { touchUi, wide } = useDeviceProfile();
  const desktop = !touchUi;

  useEffect(() => {
    const next = Math.max(0, Math.min(LEVELS.length - 1, initialLevel || 0));
    setLevelId(next);
    setScore(0);
    setHud(null);
    setPostRunStats(null);
    setPaused(false);
    setState('briefing');
    setGameKey((k) => k + 1);
  }, [initialLevel, difficulty]);

  useEffect(() => {
    return registerAndroidBackHandler(() => {
      if (state === 'playing' && !paused) {
        setPaused(true);
        return true;
      }
      if (paused) {
        setPaused(false);
        onMainMenu?.();
        return true;
      }
      if (state === 'briefing' || state === 'gameover' || state === 'stats' || state === 'endgame') {
        onMainMenu?.();
        return true;
      }
      onMainMenu?.();
      return true;
    });
  }, [state, paused, onMainMenu]);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape' && state === 'playing') setPaused((p) => !p);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [state]);

  // Desktop: click and drag anywhere on the play area to steer (keys still work).
  useEffect(() => {
    if (!desktop || state !== 'playing') return undefined;
    const reach = 90;
    let origin = null;
    const steer = (e) => {
      if (!origin) return;
      let dx = e.clientX - origin.x;
      let dy = e.clientY - origin.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist > reach) {
        dx = (dx / dist) * reach;
        dy = (dy / dist) * reach;
      }
      engineRef.current?.setJoystick({ active: true, dx: dx / reach, dy: dy / reach });
    };
    const down = (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || e.target?.tagName !== 'CANVAS') return;
      origin = { x: e.clientX, y: e.clientY };
      document.body.classList.add('atlas-steering');
    };
    const up = () => {
      if (!origin) return;
      origin = null;
      document.body.classList.remove('atlas-steering');
      engineRef.current?.setJoystick({ active: false, dx: 0, dy: 0 });
    };
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', steer);
    window.addEventListener('pointerup', up);
    window.addEventListener('blur', up);
    return () => {
      up();
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', steer);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('blur', up);
    };
  }, [desktop, state]);

  const handleScoreChange = useCallback((s) => setScore(s), []);
  const handleHud = useCallback((snapshot) => setHud(snapshot), []);

  const handleLevelComplete = useCallback(async (s, d) => {
    setScore(s);
    const updatedTotal = totalScore + s;
    setTotalScore(updatedTotal);
    if (totalScoreRef) totalScoreRef.current = updatedTotal;
    const seedsFound = engineRef.current?.run?.starseedsFound ?? 0;
    const seedsNeed = engineRef.current?.run?.starseedsNeed ?? 0;
    setPostRunStats({
      score: s,
      detection: d,
      cover: Math.max(0, 100 - d),
      starseedsFound: seedsFound,
      starseedsNeed: seedsNeed,
    });

    try {
      const me = await api.auth.me();
      if (me) {
        const perfect = d < 20;
        await api.entities.ScoreEntry.create({
          user_email: me.email,
          display_name: me.user_metadata?.display_name || me.email.split('@')[0],
          score: s,
          level_id: levelId,
          detection_pct: d,
          perfect_stealth: perfect,
          run_type: mode === 'daily' ? 'daily' : 'timeline',
        });
        const profiles = await api.entities.PlayerProfile.filter({ user_email: me.email });
        if (profiles?.length > 0) {
          const p = profiles[0];
          const nextMissions = (p.missions_completed || 0) + 1;
          const nextPerfect = (p.perfect_stealth_count || 0) + (perfect ? 1 : 0);
          const nextAchievements = Array.isArray(p.achievements) ? [...p.achievements] : [];
          if (perfect && !nextAchievements.includes('perfect_stealth')) nextAchievements.push('perfect_stealth');
          if (nextMissions >= 5 && !nextAchievements.includes('five_missions')) nextAchievements.push('five_missions');
          await api.entities.PlayerProfile.update(p.id, {
            best_score: Math.max(p.best_score || 0, s),
            total_score: (p.total_score || 0) + s,
            missions_completed: nextMissions,
            perfect_stealth_count: nextPerfect,
            achievements: nextAchievements,
          });
        } else {
          await api.entities.PlayerProfile.create({
            user_email: me.email,
            display_name: me.user_metadata?.display_name || me.email.split('@')[0],
            best_score: s,
            total_score: s,
            missions_completed: 1,
            perfect_stealth_count: perfect ? 1 : 0,
            achievements: perfect ? ['perfect_stealth'] : [],
          });
        }
      }
    } catch (err) {
      console.log('Score save error', err);
    }

    setState('level_complete');
  }, [levelId, totalScore, totalScoreRef, mode]);

  const handleGameOver = useCallback((reason) => {
    setGameOverReason(reason || 'detected');
    setState('game_over');
  }, []);

  const handleNextLevel = (dest) => {
    if (dest === 'endgame' || levelId >= LEVELS.length - 1) {
      setState('endgame');
      return;
    }
    const next = levelId + 1;
    setLevelId(next);
    setScore(0);
    setHud(null);
    setPostRunStats(null);
    setPaused(false);
    setState('briefing');
    setGameKey((k) => k + 1);
  };

  const handleRetry = () => {
    setScore(0);
    setHud(null);
    setPaused(false);
    setState('playing');
    setGameKey((k) => k + 1);
  };

  const playing = state === 'playing';

  return (
    <div className="relative w-screen h-screen overflow-hidden" style={{ background: '#01010c' }}>
      {playing && (
        <CampaignCanvas
          key={gameKey}
          levelId={levelId}
          difficulty={difficulty}
          skin={skin}
          engineOptions={engineOptions}
          onScoreChange={handleScoreChange}
          onLevelComplete={handleLevelComplete}
          onGameOver={handleGameOver}
          onHud={handleHud}
          engineRef={engineRef}
          paused={paused}
        />
      )}

      <AnimatePresence>
        {playing && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 pointer-events-none flex flex-col"
            style={{
              paddingTop: 'env(safe-area-inset-top, 0px)',
              paddingLeft: 'env(safe-area-inset-left, 0px)',
              paddingRight: 'env(safe-area-inset-right, 0px)',
              // Touch: bottom inset lives in CampaignControls so objective sits flush on top of it.
              // Desktop: keep a bottom pad so the objective clears the right-side action strip.
              paddingBottom: touchUi ? 0 : 'max(1.25rem, env(safe-area-inset-bottom, 0px))',
            }}
          >
            {desktop ? (
              <div className="shrink-0 w-full max-w-[1600px] mx-auto flex items-center justify-between gap-3 pt-3 pb-2 px-4 lg:px-6">
                <div className="flex items-center gap-3 px-4 min-h-[44px] rounded-xl backdrop-blur-md pointer-events-auto border border-white/10" style={{ background: 'rgba(5,5,18,0.72)' }}>
                  <div className="font-orbitron text-[11px] tracking-[0.18em] text-white/40">{stage?.dateLabel}</div>
                  <div className="font-orbitron text-[13px] tracking-[0.14em] text-white/85">{stage?.name?.toUpperCase()}</div>
                </div>
                <div className="hidden lg:flex items-center gap-3 px-4 min-h-[44px] rounded-xl font-orbitron text-[10px] tracking-[0.12em] text-white/45 border border-white/10" style={{ background: 'rgba(5,5,18,0.55)' }}>
                  <span><kbd className="text-white/75">WASD</kbd> / <kbd className="text-white/75">ARROWS</kbd> STEER</span>
                  <span className="text-white/20">·</span>
                  <span><kbd className="text-white/75">CLICK + DRAG</kbd> STEER</span>
                  <span className="text-white/20">·</span>
                  <span><kbd className="text-white/75">T</kbd> SCAN</span>
                  <span className="text-white/20">·</span>
                  <span><kbd className="text-white/75">ESC</kbd> PAUSE</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPaused(true)}
                  className="pointer-events-auto min-h-[44px] px-4 flex items-center gap-2 rounded-xl border border-white/10 text-white/70 hover:text-white hover:bg-white/10 hover:border-white/25 transition-colors font-orbitron text-[10px] tracking-[0.16em] cursor-pointer"
                  style={{ background: 'rgba(5,5,18,0.72)' }}
                  aria-label="Pause (Esc)"
                  title="Pause (Esc)"
                >
                  <span className="flex gap-0.5"><span className="w-0.5 h-3 rounded-sm bg-white/80" /><span className="w-0.5 h-3 rounded-sm bg-white/80" /></span>
                  PAUSE
                  <kbd className="px-1.5 py-0.5 rounded-md text-[9px] bg-white/10 border border-white/20">ESC</kbd>
                </button>
              </div>
            ) : (
              <div className="shrink-0 flex flex-col items-center gap-1.5 pt-2 pb-2 px-3">
                <div className="flex items-center gap-2 px-3 min-h-[44px] rounded-xl backdrop-blur-md pointer-events-auto" style={{ background: 'rgba(5,5,18,0.72)', border: '1px solid rgba(255,255,255,0.07)' }}>
                  <div className="font-orbitron text-[10px] tracking-[0.18em] text-white/40">{stage?.dateLabel}</div>
                  <div className="font-orbitron text-[12px] tracking-[0.14em] text-white/80">{stage?.name?.toUpperCase()}</div>
                  <button
                    onClick={() => setPaused(true)}
                    className="min-w-[44px] min-h-[44px] -mr-1 flex items-center justify-center gap-0.5 opacity-70 hover:opacity-100"
                    aria-label="Pause"
                  >
                    <div className="w-0.5 h-3 rounded-sm bg-white/80" />
                    <div className="w-0.5 h-3 rounded-sm bg-white/80" />
                  </button>
                </div>
              </div>
            )}

            {desktop ? (
              <CampaignHUD
                hud={hud}
                stage={stage}
                desktop
                wide={wide}
                controls={<CampaignControls engineRef={engineRef} controls={stage?.controls || []} />}
              />
            ) : (
              <>
                <CampaignHUD hud={hud} stage={stage} />
                <CampaignControls engineRef={engineRef} controls={stage?.controls || []} />
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {state === 'briefing' && (
          <BriefingScreen
            stage={stage}
            index={levelId}
            total={LEVELS.length}
            onEngage={() => { setPaused(false); setState('playing'); setGameKey((k) => k + 1); }}
            onBack={onMainMenu}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {paused && playing && (
          <PauseMenu
            onResume={() => setPaused(false)}
            onRestart={handleRetry}
            onMainMenu={onMainMenu}
            craft={getCraft(stage)}
          />
        )}
      </AnimatePresence>

      {state === 'level_complete' && postRunStats && (
        <PostRunStatsScreen
          stats={postRunStats}
          isLastLevel={levelId === LEVELS.length - 1}
          nextLabel={LEVELS[levelId + 1] ? LEVELS[levelId + 1].name.toUpperCase() : undefined}
          onPlayAgain={handleRetry}
          onNextLevel={(dest) => handleNextLevel(dest)}
          onMainMenu={onMainMenu}
        />
      )}

      {state === 'game_over' && (
        <GameOverScreen
          levelId={levelId}
          reason={gameOverReason}
          craft={getCraft(stage)}
          onRetry={handleRetry}
          onMainMenu={onMainMenu}
        />
      )}

      {state === 'endgame' && (
        <EndgameScreen
          totalScore={totalScore + score}
          onRestart={() => {
            setLevelId(0);
            setScore(0);
            setTotalScore(0);
            setHud(null);
            setState('briefing');
            setGameKey((k) => k + 1);
          }}
        />
      )}
    </div>
  );
}
