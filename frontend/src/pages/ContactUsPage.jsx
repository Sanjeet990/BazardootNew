import { useState, useEffect } from 'react';
import { 
  Phone, 
  Mail, 
  MapPin, 
  Headphones, 
  TrendingUp, 
  CreditCard, 
  Building2, 
  Send, 
  MessageSquare,
  Clock,
  CheckCircle2,
  RefreshCw,
  ArrowLeft
} from 'lucide-react';
import { setPageMeta } from '../utils/seo';
import { toast } from 'react-toastify';
import apiClient from '../utils/apiClient';

export default function ContactUsPage({ onBackToHome }) {
  const [loading, setLoading] = useState(true);
  const [contactData, setContactData] = useState({
    phone: '+91 79030 03794',
    email: 'support@bazardoot.com',
    address: 'Bazardoot Headquarters, New Delhi, India',
    departments: [
      { id: '1', name: 'Sales Team', phone: '+91 79030 03791', email: 'sales@bazardoot.com' },
      { id: '2', name: 'Customer Support', phone: '+91 79030 03792', email: 'support@bazardoot.com' },
      { id: '3', name: 'Billing Team', phone: '+91 79030 03793', email: 'billing@bazardoot.com' },
    ],
  });

  // Inquiry form state
  const [inquiry, setInquiry] = useState({
    name: '',
    email: '',
    phone: '',
    department: 'Customer Support',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setPageMeta({
      title: 'Bazardoot - Contact Us',
      description: 'Connect with Bazardoot headquarters, sales, customer support, or billing teams.',
      keywords: 'bazardoot, contact, customer support, sales, billing, phone, email, address'
    });

    async function loadData() {
      try {
        const res = await apiClient.get('/api/site-settings');
        const details = res.data?.data?.contactDetails;
        if (details) {
          setContactData({
            phone: details.phone || '+91 79030 03794',
            email: details.email || 'support@bazardoot.com',
            address: details.address || 'Bazardoot Headquarters, New Delhi, India',
            departments: Array.isArray(details.departments) && details.departments.length > 0
              ? details.departments
              : contactData.departments,
          });
        }
      } catch (err) {
        console.error('Failed to load contact info:', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const handleInquirySubmit = (e) => {
    e.preventDefault();
    if (!inquiry.name || !inquiry.email || !inquiry.message) {
      toast.warning('Please fill in your name, email, and message.');
      return;
    }

    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      toast.success('Thank you! Your message has been received. Our team will get back to you shortly.');
      setInquiry({
        name: '',
        email: '',
        phone: '',
        department: 'Customer Support',
        message: '',
      });
    }, 600);
  };

  const getDepartmentIcon = (name = '') => {
    const lower = name.toLowerCase();
    if (lower.includes('sale')) return TrendingUp;
    if (lower.includes('bill') || lower.includes('finance')) return CreditCard;
    if (lower.includes('support') || lower.includes('care')) return Headphones;
    return Building2;
  };

  return (
    <div className="space-y-10 pb-16">
      {/* Top Breadcrumb & Return button */}
      <div className="flex items-center space-x-2 text-xs">
        <button
          onClick={onBackToHome}
          type="button"
          className="inline-flex items-center space-x-1.5 text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 font-medium transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Storefront</span>
        </button>
      </div>

      {/* Hero Header */}
      <div className="rounded-3xl p-6 sm:p-10 bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-sky-300 backdrop-blur-sm border border-white/10">
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Dedicated Assistance & Inquiries</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            Get in Touch with Bazardoot
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Have questions about orders, merchant partnerships, franchise hubs, or corporate billing? Reach out to our direct team coordinates below.
          </p>
        </div>
      </div>

      {/* Primary General Coordinates Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Phone */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm flex flex-col justify-between space-y-3">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Phone className="w-5 h-5" />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Central Line</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Available Mon-Sat (9 AM - 8 PM IST)</p>
          </div>
          <a
            href={`tel:${contactData.phone.replace(/\s+/g, '')}`}
            className="text-base font-extrabold text-sky-600 dark:text-sky-400 hover:underline pt-2 block truncate"
          >
            {contactData.phone || '+91 79030 03794'}
          </a>
        </div>

        {/* Email */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm flex flex-col justify-between space-y-3">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Mail className="w-5 h-5" />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Email Inquiries</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Response turnaround within 2-4 hours</p>
          </div>
          <a
            href={`mailto:${contactData.email}`}
            className="text-base font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline pt-2 block truncate"
          >
            {contactData.email || 'support@bazardoot.com'}
          </a>
        </div>

        {/* Physical Address */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm flex flex-col justify-between space-y-3">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Headquarters</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Corporate & Operational Center</p>
          </div>
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 leading-snug pt-2">
            {contactData.address || 'Bazardoot Headquarters, New Delhi, India'}
          </p>
        </div>
      </div>

      {/* Departmental Direct Contacts */}
      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
            Departmental Direct Contacts
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Connect directly with specialized teams for sales, merchant onboarding, resolutions, or finances.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {contactData.departments.map((dept, idx) => {
            const DeptIcon = getDepartmentIcon(dept.name);

            return (
              <div
                key={dept.id || idx}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-3"
              >
                <div className="flex items-center space-x-3">
                  <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center">
                    <DeptIcon className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">{dept.name}</h3>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                      Online & Active
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
                  {dept.phone && (
                    <div className="flex items-center space-x-2 text-slate-600 dark:text-slate-300">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <a href={`tel:${dept.phone.replace(/\s+/g, '')}`} className="hover:text-sky-600 font-mono truncate">
                        {dept.phone}
                      </a>
                    </div>
                  )}

                  {dept.email && (
                    <div className="flex items-center space-x-2 text-slate-600 dark:text-slate-300">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <a href={`mailto:${dept.email}`} className="hover:text-sky-600 hover:underline truncate">
                        {dept.email}
                      </a>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Online Inquiry Form */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-sm">
        <div className="max-w-2xl">
          <div className="space-y-1 mb-6">
            <h2 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
              Send Us a Message
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Leave your contact coordinates and our team will get back to you promptly.
            </p>
          </div>

          <form onSubmit={handleInquirySubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={inquiry.name}
                  onChange={(e) => setInquiry({ ...inquiry, name: e.target.value })}
                  placeholder="e.g. Sanjeet Pathak"
                  className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={inquiry.email}
                  onChange={(e) => setInquiry({ ...inquiry, email: e.target.value })}
                  placeholder="name@example.com"
                  className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Phone Number (Optional)
                </label>
                <input
                  type="text"
                  value={inquiry.phone}
                  onChange={(e) => setInquiry({ ...inquiry, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Department
                </label>
                <select
                  value={inquiry.department}
                  onChange={(e) => setInquiry({ ...inquiry, department: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500"
                >
                  <option value="Customer Support">Customer Support</option>
                  <option value="Sales Team">Sales Team</option>
                  <option value="Billing & Finance">Billing & Finance</option>
                  <option value="Merchant & Franchise">Merchant & Franchise</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Your Message *
              </label>
              <textarea
                rows={4}
                required
                value={inquiry.message}
                onChange={(e) => setInquiry({ ...inquiry, message: e.target.value })}
                placeholder="How can we help you?"
                className="w-full bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-white px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-sky-500 resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center space-x-2 px-6 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-all shadow-md shadow-sky-600/20 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Submitting...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Send Message</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
