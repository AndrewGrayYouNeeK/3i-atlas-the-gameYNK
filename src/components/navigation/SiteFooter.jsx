import { Link, useLocation } from 'react-router-dom';
import { useTouchUi } from '@/lib/touchUi.js';
import BrandCredit from './BrandCredit.jsx';

const TAB_PATHS = ['/', '/store', '/leaderboard'];

/** About / Contact / Privacy links plus the exact credit line. */
export function FooterCluster({ showLinks = true, className = '' }) {
  return (
    <div className={`flex flex-col items-center gap-1.5 ${className}`}>
      {showLinks && (
        <div
          className="flex items-center gap-4 px-4 py-1.5 rounded-full pointer-events-auto"
          style={{ background: 'rgba(5,5,18,0.7)', border: '1px solid rgba(255,255,255,0.06)', backdropFilter: 'blur(8px)' }}
        >
          <Link to="/about" className="font-orbitron text-[9px] tracking-widest text-white/30 hover:text-white/60 transition-colors">
            ABOUT
          </Link>
          <span className="text-white/15 text-[9px]">·</span>
          <Link to="/contact" className="font-orbitron text-[9px] tracking-widest text-white/30 hover:text-white/60 transition-colors">
            CONTACT
          </Link>
          <span className="text-white/15 text-[9px]">·</span>
          <Link to="/privacy" className="font-orbitron text-[9px] tracking-widest text-white/30 hover:text-white/60 transition-colors">
            PRIVACY
          </Link>
        </div>
      )}
      <div
        className="px-3 py-1 rounded-full"
        style={{ background: 'rgba(5,5,18,0.72)', border: '1px solid rgba(255,255,255,0.06)', backdropFilter: 'blur(8px)' }}
      >
        <BrandCredit />
      </div>
    </div>
  );
}

/**
 * Fixed credit on every web route except /game (briefing, HUD, pause, debrief),
 * where it would sit on the Engage button, meters, or touch controls. The home
 * menu uses an in-flow FooterCluster; the fixed one is hidden there and comes
 * back during How to Play (tab bar is hidden).
 */
export default function SiteFooter() {
  const touchUi = useTouchUi();
  const { pathname } = useLocation();
  const isGame = pathname === '/game';
  const isHome = pathname === '/';
  const aboveTabBar = touchUi && TAB_PATHS.includes(pathname);

  if (isGame) return null;

  return (
    <div
      className={`fixed left-0 right-0 z-[60] pointer-events-none atlas-site-footer${isHome ? ' atlas-site-footer-home-fixed' : ''}`}
      style={{
        bottom: aboveTabBar
          ? 'calc(env(safe-area-inset-bottom, 0px) + 5.25rem)'
          : 'max(8px, env(safe-area-inset-bottom, 0px))',
      }}
      aria-label="Site footer"
    >
      <FooterCluster />
    </div>
  );
}
