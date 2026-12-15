import { NavLink } from 'react-router-dom';
import { Home, TicketPercent, UserRound, UtensilsCrossed } from 'lucide-react';

const TABS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/menu', label: 'Menu', icon: UtensilsCrossed, end: false },
  { to: '/offers', label: 'Offers', icon: TicketPercent, end: false },
  { to: '/account', label: 'Account', icon: UserRound, end: false },
] as const;

export function BottomTabBar() {
  return (
    <nav
      aria-label="Primary"
      className="fixed bottom-0 left-1/2 z-40 w-full max-w-[480px] -translate-x-1/2 border-t border-navy/10 bg-cream/95 shadow-[0_-14px_34px_-26px_rgba(23,49,63,0.5)] backdrop-blur-md"
    >
      <div className="grid grid-cols-4 gap-1 px-2.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                [
                  'flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] transition-[background-color,color,transform] duration-200 active:scale-[0.97]',
                  isActive
                    ? '-translate-y-0.5 bg-navy font-black text-cream shadow-[0_10px_20px_-12px_rgba(23,49,63,0.85)]'
                    : 'font-bold text-navy/65 hover:bg-peach/60 hover:text-navy',
                ].join(' ')
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    aria-hidden="true"
                    className={`size-[21px] ${isActive ? 'text-sunshine' : ''}`}
                    strokeWidth={isActive ? 2.3 : 1.9}
                  />
                  <span className="tracking-[0.03em]">{tab.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
