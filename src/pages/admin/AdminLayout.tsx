import { useEffect, useState } from "react";
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ExternalLink, FileText, LayoutDashboard, LogOut, Mail, Menu, Scale, Users } from "lucide-react";
import { useAuth } from "../../lib/auth";
import { api } from "../../lib/api";
import { initials } from "../../lib/format";
import { Logo } from "../../components/Logo";
import { Loading } from "../../components/ui";

interface Counters { new_consultations: number; unread_messages: number }

export default function AdminLayout() {
  const { admin, loading, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [counters, setCounters] = useState<Counters | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!admin) return;
    const ctrl = new AbortController();
    api.get<Counters>("/admin/counters", ctrl.signal).then(setCounters).catch(() => undefined);
    return () => ctrl.abort();
  }, [admin, pathname, refreshKey]);

  useEffect(() => {
    const onRefresh = () => setRefreshKey((k) => k + 1);
    window.addEventListener("admin:refresh-counters", onRefresh);
    return () => window.removeEventListener("admin:refresh-counters", onRefresh);
  }, []);

  if (loading) return <Loading />;
  if (!admin) return <Navigate to="/admin/login" replace state={{ from: pathname }} />;

  const links = [
    { to: "/admin", label: "Boshqaruv paneli", icon: LayoutDashboard, end: true },
    { to: "/admin/arizalar", label: "Arizalar", icon: FileText, count: counters?.new_consultations },
    { to: "/admin/xabarlar", label: "Xabarlar", icon: Mail, count: counters?.unread_messages },
    { to: "/admin/xizmatlar", label: "Xizmatlar", icon: Scale },
    { to: "/admin/yuristlar", label: "Yuristlar", icon: Users },
  ];

  async function onLogout() {
    await logout();
    navigate("/admin/login", { replace: true });
  }

  return (
    <div className="admin">
      <aside className={`admin-side${open ? " open" : ""}`} aria-label="Admin menyu">
        <Logo showTag={false} />
        <nav className="admin-nav">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end}>
              <l.icon size={18} /> {l.label}
              {Boolean(l.count) && <span className="admin-nav__count">{l.count}</span>}
            </NavLink>
          ))}
          <a href="/" target="_blank" rel="noopener noreferrer">
            <ExternalLink size={18} /> Saytni ochish
          </a>
        </nav>
        <div className="admin-side__foot">
          <div className="admin-user">
            <span className="avatar" style={{ width: 36, height: 36, fontSize: "0.85rem" }}>{initials(admin.name || admin.email)}</span>
            <span className="admin-user__info">
              <strong>{admin.name}</strong>
              <span>{admin.email}</span>
            </span>
          </div>
          <button type="button" className="btn btn--ghost-light btn--sm btn--block" onClick={onLogout}>
            <LogOut size={16} /> Chiqish
          </button>
        </div>
      </aside>
      {open && <div className="admin-overlay" onClick={() => setOpen(false)} aria-hidden="true" />}
      <div style={{ minWidth: 0 }}>
        <div className="admin-topbar">
          <Logo showTag={false} />
          <button type="button" className="icon-btn" onClick={() => setOpen(true)} aria-label="Menyuni ochish">
            <Menu size={20} />
          </button>
        </div>
        <main className="admin-main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function refreshCounters() {
  window.dispatchEvent(new Event("admin:refresh-counters"));
}
