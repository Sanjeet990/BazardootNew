import { useState, useMemo } from 'react';
import { 
  ShieldCheck, 
  Store, 
  Building2, 
  Users, 
  ShoppingBag, 
  TrendingUp, 
  DollarSign, 
  Package, 
  ArrowLeftRight, 
  ChevronDown, 
  ChevronLeft, 
  ChevronRight, 
  Search, 
  Filter, 
  MoreVertical, 
  LogOut, 
  Sparkles, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  Eye,
  Edit,
  Trash2
} from 'lucide-react';
import { useAuth } from '../atoms/authAtom';
import { ROLE_CONFIG } from '../components/RoleSelectorModal';
import { toast } from 'react-toastify';

export default function DashboardPage({ onNavigate }) {
  const { user, activeRole, switchRole, logout } = useAuth();
  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [activeActionRow, setActiveActionRow] = useState(null);

  const ITEMS_PER_PAGE = 15;

  const currentRoleConfig = ROLE_CONFIG[activeRole] || {
    label: activeRole?.replace('_', ' ').toUpperCase() || 'USER',
    desc: 'Platform management dashboard',
    icon: ShieldCheck,
    color: 'from-sky-600 to-indigo-600',
    badge: 'Portal',
  };
  const RoleIcon = currentRoleConfig.icon;

  const handleRoleSwitch = (newRole) => {
    setRoleDropdownOpen(false);
    if (newRole === activeRole) return;

    switchRole(newRole);
    toast.info(`Switched role to ${ROLE_CONFIG[newRole]?.label || newRole}`);

    // If switched to customer, redirect to / (retail home)
    if (newRole === 'customer') {
      onNavigate('home', true);
    }
  };

  // Mock domain-specific management records for demonstration
  const rawRecords = useMemo(() => {
    const rolesData = {
      super_admin: Array.from({ length: 32 }, (_, i) => ({
        id: `SYS-${1000 + i}`,
        name: `Node Cluster #${i + 1} (${['Delhi', 'Mumbai', 'Patna', 'Bangalore', 'Kolkata'][i % 5]})`,
        category: ['Franchise Governance', 'System Health', 'Revenue Node', 'Compliance'][i % 4],
        assignedTo: ['Sanjeet Pathak', 'Anita Rao', 'Vikram Singh', 'Pooja Verma'][i % 4],
        status: ['Active', 'Pending', 'Active', 'Under Review'][i % 4],
        date: new Date(Date.now() - i * 86400000).toISOString().split('T')[0],
        revenue: `₹${((i + 1) * 14200).toLocaleString('en-IN')}`,
      })),
      seller: Array.from({ length: 28 }, (_, i) => ({
        id: `PRD-${2000 + i}`,
        name: `Local Product #${i + 1} (${['Basmati Rice', 'Cold Pressed Mustard Oil', 'Organic Honey', 'Spices Combo'][i % 4]})`,
        category: ['Grocery', 'Organic Foods', 'Staples', 'Beverages'][i % 4],
        assignedTo: 'Main Store Inventory',
        status: ['Active', 'Low Stock', 'Active', 'Out of Stock'][i % 4],
        date: new Date(Date.now() - i * 86400000).toISOString().split('T')[0],
        revenue: `₹${((i + 1) * 3200).toLocaleString('en-IN')}`,
      })),
      default: Array.from({ length: 30 }, (_, i) => ({
        id: `ORD-${3000 + i}`,
        name: `Order #${3000 + i} (${['Express Delivery', 'Standard Dispatch', 'Franchise Pickup'][i % 3]})`,
        category: ['Retail Order', 'B2B Dispatch', 'Franchise Transit'][i % 3],
        assignedTo: ['Ramesh Kumar', 'Sunil Das', 'Ajay Roy'][i % 3],
        status: ['Active', 'Pending', 'Completed', 'Processing'][i % 4],
        date: new Date(Date.now() - i * 86400000).toISOString().split('T')[0],
        revenue: `₹${((i + 1) * 2150).toLocaleString('en-IN')}`,
      })),
    };

    return rolesData[activeRole] || rolesData.default;
  }, [activeRole]);

  // Search & Filter
  const filteredRecords = useMemo(() => {
    return rawRecords.filter((rec) => {
      const matchesSearch =
        rec.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        rec.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        rec.assignedTo.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === 'all' || rec.status.toLowerCase() === statusFilter.toLowerCase();
      return matchesSearch && matchesStatus;
    });
  }, [rawRecords, searchTerm, statusFilter]);

  // 15 items per page pagination
  const totalPages = Math.ceil(filteredRecords.length / ITEMS_PER_PAGE) || 1;
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredRecords.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredRecords, currentPage]);

  return (
    <div className="space-y-6">
      
      {/* ======================================================== */}
      {/* 1. TOP DASHBOARD BAR WITH ACTIVE ROLE SWITCHER           */}
      {/* ======================================================== */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-colors">
        
        {/* Left: Role Info & Title */}
        <div className="flex items-center space-x-3.5">
          <div className={`w-12 h-12 rounded-2xl bg-gradient-to-tr ${currentRoleConfig.color} text-white flex items-center justify-center shadow-md shadow-sky-500/10 shrink-0`}>
            <RoleIcon className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {currentRoleConfig.label}
              </h1>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300">
                {currentRoleConfig.badge}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Welcome back, <span className="font-semibold text-slate-700 dark:text-slate-200">{user?.name}</span> • {user?.email}
            </p>
          </div>
        </div>

        {/* Right: Role Switcher Dropdown & Actions */}
        <div className="flex items-center space-x-2 self-stretch sm:self-auto justify-end relative">
          
          {/* Role Switcher Button */}
          {user?.roles?.length > 1 && (
            <div className="relative">
              <button
                onClick={() => setRoleDropdownOpen(!roleDropdownOpen)}
                type="button"
                className="inline-flex items-center space-x-2 px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700/80 text-slate-800 dark:text-slate-200 text-xs font-bold border border-slate-200/80 dark:border-slate-700 transition-all"
                aria-haspopup="true"
                aria-expanded={roleDropdownOpen}
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                <span>Switch Portal</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-60" />
              </button>

              {/* Role Switcher Dropdown Menu */}
              {roleDropdownOpen && (
                <div className="absolute right-0 top-full mt-2 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-2 z-50 space-y-1 animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-3 py-1.5 text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">
                    Switch Assigned Role
                  </div>

                  {user.roles.map((r) => {
                    const cfg = ROLE_CONFIG[r] || { label: r, icon: ShieldCheck };
                    const ItemIcon = cfg.icon;
                    const isActive = r === activeRole;

                    return (
                      <button
                        key={r}
                        onClick={() => handleRoleSwitch(r)}
                        type="button"
                        className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-semibold transition-colors ${
                          isActive
                            ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-bold'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-center space-x-2.5">
                          <ItemIcon className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                          <span className="truncate">{cfg.label}</span>
                        </div>
                        {isActive && <CheckCircle2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Quick Home / Shop Link */}
          <button
            onClick={() => onNavigate('home')}
            type="button"
            className="p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors"
            title="Browse Retail Store"
          >
            <ShoppingBag className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          </button>

          {/* Sign Out */}
          <button
            onClick={() => {
              logout();
              toast.info('Signed out successfully');
              onNavigate('home', true);
            }}
            type="button"
            className="p-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-semibold transition-colors"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. STATS & KPI SUMMARY CARDS                             */}
      {/* ======================================================== */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Volume', val: '₹4,82,500', icon: DollarSign, color: 'text-emerald-500', change: '+14.2% MoM' },
          { label: 'Assigned Entities', val: filteredRecords.length, icon: Package, color: 'text-sky-500', change: 'Updated Live' },
          { label: 'Active Supervisors', val: '18 Hubs', icon: Users, color: 'text-indigo-500', change: 'All Online' },
          { label: 'Fulfillment SLA', val: '98.6%', icon: TrendingUp, color: 'text-purple-500', change: 'Target 95%' },
        ].map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <div key={idx} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-2 transition-colors">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{stat.label}</span>
                <Icon className={`w-4 h-4 ${stat.color}`} />
              </div>
              <div className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {stat.val}
              </div>
              <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                {stat.change}
              </div>
            </div>
          );
        })}
      </div>

      {/* ======================================================== */}
      {/* 3. DATA TABLE CONFORMING TO GEMINI.MD STANDARDS          */}
      {/* Even/Odd Striping, 15 items/page, Right Action Menu,     */}
      {/* Built-in Search & Filter                                 */}
      {/* ======================================================== */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm overflow-hidden transition-colors">
        
        {/* Table Search & Filter Bar */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {currentRoleConfig.label} Operations Ledger
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Showing {filteredRecords.length} records matching role permissions
            </p>
          </div>

          <div className="flex items-center space-x-2">
            {/* Search Input */}
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search records or IDs..."
                className="w-full bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
              />
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="low stock">Low Stock</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>

        {/* The Responsive Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/70 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 uppercase tracking-wider font-bold text-[11px] border-b border-slate-200 dark:border-slate-800">
                <th className="py-3 px-4">Entity ID</th>
                <th className="py-3 px-4">Entity Name</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Assignee / Jurisdiction</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Volume</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
              {paginatedRecords.length > 0 ? (
                paginatedRecords.map((item, idx) => (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-sky-50/50 dark:hover:bg-slate-800/80 even:bg-slate-50/60 dark:even:bg-slate-800/30"
                  >
                    <td className="py-3.5 px-4 font-mono font-bold text-sky-600 dark:text-sky-400">
                      {item.id}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                      {item.name}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                      {item.category}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                      {item.assignedTo}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          item.status === 'Active' || item.status === 'Completed'
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                            : item.status === 'Pending' || item.status === 'Processing'
                            ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                            : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">
                      {item.revenue}
                    </td>
                    
                    {/* Far-Right Triple-Dot Action Menu */}
                    <td className="py-3.5 px-4 text-right relative">
                      <button
                        onClick={() => setActiveActionRow(activeActionRow === item.id ? null : item.id)}
                        type="button"
                        aria-label="Row Actions"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {activeActionRow === item.id && (
                        <div 
                          onMouseLeave={() => setActiveActionRow(null)}
                          className="absolute right-4 top-10 w-36 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-1 z-30 space-y-0.5 animate-in fade-in duration-100 text-left"
                        >
                          <button
                            onClick={() => {
                              toast.info(`Viewing ${item.id}`);
                              setActiveActionRow(null);
                            }}
                            type="button"
                            className="w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Eye className="w-3.5 h-3.5 text-sky-500" />
                            <span>View Details</span>
                          </button>
                          <button
                            onClick={() => {
                              toast.info(`Editing ${item.id}`);
                              setActiveActionRow(null);
                            }}
                            type="button"
                            className="w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <Edit className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Edit Entity</span>
                          </button>
                          <button
                            onClick={() => {
                              toast.warning(`Archive requested for ${item.id}`);
                              setActiveActionRow(null);
                            }}
                            type="button"
                            className="w-full flex items-center space-x-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Archive</span>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No records found matching current query.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Responsive Pagination Controls at the Bottom (15 items/page) */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <div>
            Showing{' '}
            <span className="font-bold text-slate-700 dark:text-slate-200">
              {filteredRecords.length === 0 ? 0 : (currentPage - 1) * ITEMS_PER_PAGE + 1}
            </span>{' '}
            to{' '}
            <span className="font-bold text-slate-700 dark:text-slate-200">
              {Math.min(currentPage * ITEMS_PER_PAGE, filteredRecords.length)}
            </span>{' '}
            of <span className="font-bold text-slate-700 dark:text-slate-200">{filteredRecords.length}</span> entries (15 per page)
          </div>

          <div className="flex items-center space-x-1">
            <button
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
              disabled={currentPage === 1}
              type="button"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 py-1 font-semibold text-slate-800 dark:text-slate-200">
              Page {currentPage} of {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
              disabled={currentPage === totalPages}
              type="button"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

      </div>

    </div>
  );
}
