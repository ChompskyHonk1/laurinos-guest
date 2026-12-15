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
      className="fixed bottom-0 left-1/2 z-40 w-full max-w-[480px] -translate-x-1/2 border-t border-gold/40 bg-cream/95 backdrop-blur-sm"
    >
      <div className="grid grid-cols-4 px-2 pt-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))]">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                [
                  'relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] transition-colors',
                  isActive ? 'font-black text-navy' : 'font-bold text-navy/85 hover:text-navy',
                ].join(' ')
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    aria-hidden="true"
                    className={`absolute top-0 h-[3px] w-7 rounded-full bg-gold transition-opacity duration-200 ${
                      isActive ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                  <Icon
                    aria-hidden="true"
                    className="size-[21px]"
                    strokeWidth={isActive ? 2.3 : 1.8}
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
