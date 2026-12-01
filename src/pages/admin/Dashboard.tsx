import { Link, useNavigate } from "react-router-dom";
import { CalendarClock, CheckCircle2, FileText, Mail, RefreshCw } from "lucide-react";
import { api } from "../../lib/api";
import { useAsync } from "../../lib/useAsync";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { displayPhone, formatDate, formatShortDate, STATUS_LABELS } from "../../lib/format";
import type { ConsultationStatus, Stats } from "../../lib/types";
import { ErrorState, Loading, SourceTag, StatusBadge } from "../../components/ui";
import { useAuth } from "../../lib/auth";

export default function Dashboard() {
  useDocumentTitle("Boshqaruv paneli");
  const { admin } = useAuth();
  const navigate = useNavigate();
  const { data, error, loading, reload } = useAsync((s) => api.get<Stats>("/admin/stats", s), []);

  if (loading && !data) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;

  const max = Math.max(1, ...data.daily.map((d) => d.n));
  const maxSvc = Math.max(1, ...data.by_service.map((d) => d.n));
  const cards = [
    { label: "Jami arizalar", value: data.counts.total, icon: FileText, color: "var(--navy-800)", bg: "#e9edf5" },
    { label: "Yangi arizalar", value: data.counts.new, icon: CalendarClock, color: "var(--info)", bg: "var(--info-bg)" },
    { label: "Yakunlangan", value: data.counts.completed, icon: CheckCircle2, color: "var(--success)", bg: "var(--success-bg)" },
    { label: "O'qilmagan xabarlar", value: data.unread_messages, icon: Mail, color: "var(--warning)", bg: "var(--warning-bg)" },
  ];

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>Xush kelibsiz, {admin?.name}</h1>
          <p>Bugun {data.counts.today} ta yangi ariza tushdi.</p>
        </div>
        <button type="button" className="btn btn--outline btn--sm" onClick={reload} disabled={loading}>
          <RefreshCw size={16} /> Yangilash
        </button>
      </div>

      <div className="stat-cards">
        {cards.map((c) => (
          <div className="stat-card" key={c.label}>
            <span className="stat-card__icon" style={{ background: c.bg, color: c.color }}><c.icon size={22} /></span>
            <div><strong>{c.value}</strong><span>{c.label}</span></div>
          </div>
        ))}
      </div>

      <div className="dash-grid">
        <div className="panel">
          <div className="panel__head"><h2>So'nggi 14 kun — arizalar</h2></div>
          <div className="panel__body">
            <div className="bars" role="img" aria-label="So'nggi 14 kundagi arizalar soni">
              {data.daily.map((d) => (
                <div className="bars__col" key={d.day} title={`${formatDate(d.day)}: ${d.n} ta`}>
                  <span className="bars__val">{d.n || ""}</span>
                  <div className="bars__bar" style={{ height: `${(d.n / max) * 100}%` }} />
                  <span className="bars__label">{formatShortDate(d.day)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="panel">
          <div className="panel__head"><h2>Holatlar va xizmatlar</h2></div>
          <div className="panel__body">
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 20 }}>
              {(Object.keys(STATUS_LABELS) as ConsultationStatus[]).map((s) => (
                <Link key={s} to={`/admin/arizalar?status=${s}`} className={`badge badge--${s}`}>
                  {STATUS_LABELS[s]}: {data.counts[s]}
                </Link>
              ))}
            </div>
            {data.by_service.length === 0 ? (
              <p className="field__hint">Hali ma'lumot yo'q.</p>
            ) : (
              <div className="hbar">
                {data.by_service.map((s) => (
                  <div className="hbar__row" key={s.title}>
                    <div className="hbar__top"><span>{s.title}</span><strong>{s.n}</strong></div>
                    <div className="hbar__track"><div className="hbar__fill" style={{ width: `${(s.n / maxSvc) * 100}%` }} /></div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel__head">
          <h2>Oxirgi arizalar</h2>
          <Link to="/admin/arizalar" className="link-arrow" style={{ fontSize: "0.9rem" }}>Barchasi</Link>
        </div>
        {data.recent.length === 0 ? (
          <div className="empty">Hozircha arizalar yo'q.</div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Raqam</th><th>Mijoz</th><th>Xizmat</th><th>Sana</th><th>Holat</th></tr>
              </thead>
              <tbody>
                {data.recent.map((r) => (
                  <tr key={r.id} className="clickable" onClick={() => navigate(`/admin/arizalar?open=${r.id}`)}>
                    <td className="mono">{r.code}</td>
                    <td><strong>{r.full_name}</strong> <SourceTag source={r.source} /><div className="muted">{displayPhone(r.phone)}</div></td>
                    <td>{r.service_title ?? <span className="muted">—</span>}</td>
                    <td>{formatDate(r.preferred_date)}<div className="muted">{r.preferred_time}</div></td>
                    <td><StatusBadge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
