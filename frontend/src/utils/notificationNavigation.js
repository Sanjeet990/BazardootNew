/**
 * Central notification click-through router.
 * Ensures clicking any notification (from the header Bell dropdown OR the All Notifications page)
 * consistently switches to an authorized role when needed and lands on the exact target page / ticket modal.
 */
export function navigateFromNotification(
  notif,
  { user, activeRole, switchRole, setDashboardTarget, onNavigate, onOpenFallbackTicket }
) {
  if (!notif) return;

  if (notif.entityType === 'ticket' && notif.entityId) {
    const ticketId = String(notif.entityId?._id || notif.entityId);
    const userRoles = Array.isArray(user?.roles) ? user.roles : [];
    const isAdminUser = userRoles.includes('super_admin') || userRoles.includes('admin');
    const wantsManage =
      (notif.metadata?.targetMenu === 'manage_tickets' || notif.type === 'ticket_created') &&
      isAdminUser;

    const targetMenu = wantsManage ? 'manage_tickets' : 'support_tickets';
    const nonCustomerRoles = userRoles.filter((r) => r !== 'customer');

    if (activeRole && activeRole !== 'customer') {
      if (wantsManage && activeRole !== 'super_admin' && activeRole !== 'admin') {
        const adminRole = userRoles.includes('super_admin') ? 'super_admin' : 'admin';
        switchRole?.(adminRole);
      }
      setDashboardTarget?.({ menuId: targetMenu, ticketId });
      onNavigate?.('dashboard');
      return;
    }

    if (nonCustomerRoles.length > 0) {
      const nextRole = wantsManage
        ? userRoles.includes('super_admin')
          ? 'super_admin'
          : 'admin'
        : nonCustomerRoles[0];
      switchRole?.(nextRole);
      setDashboardTarget?.({ menuId: targetMenu, ticketId });
      onNavigate?.('dashboard');
      return;
    }

    // Customer-only fallback: open TicketDetailModal directly without entering #dashboard
    onOpenFallbackTicket?.(ticketId);
    return;
  }

  // Fallback for generic actionUrl notifications
  const url = String(notif.actionUrl || '').trim();
  if (!url) return;

  if (url.startsWith('/dashboard#')) {
    const fragment = url.split('#')[1] || '';
    const [menuPart, idPart] = fragment.split(':');
    if (activeRole && activeRole !== 'customer') {
      setDashboardTarget?.({ menuId: menuPart || 'overview', ticketId: idPart || null });
      onNavigate?.('dashboard');
    }
    return;
  }

  if (url.startsWith('#')) {
    onNavigate?.(url.slice(1));
  }
}
