import { atom, useAtomState } from '@zedux/react';
import { useCallback } from 'react';

export const mobileSidebarAtom = atom('mobileSidebar', false);

export function useMobileSidebar() {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useAtomState(mobileSidebarAtom);

  const toggleMobileSidebar = useCallback(() => {
    setMobileSidebarOpen((prev) => !prev);
  }, [setMobileSidebarOpen]);

  return {
    mobileSidebarOpen,
    setMobileSidebarOpen,
    toggleMobileSidebar,
  };
}

export const dashboardTargetAtom = atom('dashboardTarget', {
  menuId: null,
  ticketId: null,
  nonce: 0,
});

export function useDashboardTarget() {
  const [target, setTarget] = useAtomState(dashboardTargetAtom);

  const setDashboardTarget = useCallback(
    ({ menuId = null, ticketId = null }) => {
      setTarget({
        menuId,
        ticketId,
        nonce: Date.now(),
      });
    },
    [setTarget]
  );

  const clearMenuTarget = useCallback(() => {
    setTarget((prev) => ({ ...prev, menuId: null }));
  }, [setTarget]);

  const clearTicketTarget = useCallback(() => {
    setTarget((prev) => ({ ...prev, ticketId: null }));
  }, [setTarget]);

  const clearDashboardTarget = useCallback(() => {
    setTarget({ menuId: null, ticketId: null, nonce: 0 });
  }, [setTarget]);

  return {
    dashboardTarget: target,
    setDashboardTarget,
    clearMenuTarget,
    clearTicketTarget,
    clearDashboardTarget,
  };
}
