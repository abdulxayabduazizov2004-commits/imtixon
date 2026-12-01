import { useState, type FormEvent } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Check, Search } from "lucide-react";
import { api, ApiError, errorMessage } from "../lib/api";
import { FORMAT_LABELS, formatDate, formatDateTime, isPhoneComplete } from "../lib/format";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import type { ConsultationStatus, StatusLookup } from "../lib/types";
import { PageHero } from "../components/PageHero";
import { PhoneInput } from "../components/PhoneInput";
import { Alert, Field, Spinner, StatusBadge } from "../components/ui";

const FLOW: { key: ConsultationStatus; label: string }[] = [
  { key: "new", label: "Qabul qilindi" },
  { key: "confirmed", label: "Tasdiqlandi" },
  { key: "in_progress", label: "Jarayonda" },
  { key: "completed", label: "Yakunlandi" },
];

export default function Status() {
  useDocumentTitle("Ariza holati");
  const [params] = useSearchParams();
  const [code, setCode] = useState(() => (params.get("code") ?? "").toUpperCase().slice(0, 9));
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [item, setItem] = useState<StatusLookup | null>(null);

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (loading) return;
    const e: Record<string, string> = {};
    const c = code.trim().toUpperCase();
    if (!/^YM-[A-Z0-9]{6}$/.test(c)) e.code = "Ariza raqami noto'g'ri (namuna: YM-AB12CD)";
    if (!isPhoneComplete(phone)) e.phone = "Arizada ko'rsatilgan telefon raqamini kiriting";
    setErrors(e);
    setFormError(null);
    setItem(null);
    if (Object.keys(e).length) return;
    setLoading(true);
    try {
      const r = await api.post<{ item: StatusLookup }>("/consultations/status", { code: c, phone });
      setItem(r.item);
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.details).length) setErrors(err.details);
      setFormError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  const stepIndex = item ? FLOW.findIndex((f) => f.key === item.status) : -1;

  return (
    <>
      <PageHero title="Ariza holati" lead="Ariza raqami va telefon raqamingizni kiritib, murojaatingiz holatini bilib oling." />
      <section className="section">
        <div className="container" style={{ maxWidth: 760 }}>
          <form className="card form" onSubmit={onSubmit} noValidate>
            {formError && <Alert kind="error">{formError}</Alert>}
            <div className="form-row">
              <Field label="Ariza raqami" required error={errors.code}>
                {(p) => (
                  <input
                    {...p}
                    className="input"
                    placeholder="YM-AB12CD"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 9))}
                    autoComplete="off"
                    spellCheck={false}
                  />
                )}
              </Field>
              <Field label="Telefon raqami" required error={errors.phone}>
                {(p) => <PhoneInput {...p} value={phone} onChange={setPhone} />}
              </Field>
            </div>
            <div>
              <button type="submit" className="btn btn--navy" disabled={loading}>
                {loading ? <Spinner /> : <Search size={18} />} Tekshirish
              </button>
            </div>
          </form>

          {item && (
            <div className="card status-result">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <h2 style={{ fontFamily: "var(--font)", fontSize: "1.25rem", margin: 0 }}>Ariza {item.code}</h2>
                <StatusBadge status={item.status} />
              </div>

              {item.status === "cancelled" ? (
                <div style={{ marginTop: 20 }}>
                  <Alert kind="info">
                    Ushbu ariza bekor qilingan. Savollar bo'lsa, <Link to="/aloqa">biz bilan bog'laning</Link> yoki{" "}
                    <Link to="/maslahat">yangi ariza qoldiring</Link>.
                  </Alert>
                </div>
              ) : (
                <div className="timeline" aria-label="Ariza bosqichlari">
                  {FLOW.map((f, i) => (
                    <div key={f.key} className={`timeline__step${i <= stepIndex ? " done" : ""}`}>
                      <span className="timeline__dot">{i <= stepIndex ? <Check size={16} /> : i + 1}</span>
                      {f.label}
                    </div>
                  ))}
                </div>
              )}

              <dl>
                <dt>Xizmat</dt><dd>{item.service_title ?? "Belgilanmagan"}</dd>
                <dt>Yurist</dt><dd>{item.lawyer_name ?? "Tayinlanmoqda"}</dd>
                <dt>Format</dt><dd>{FORMAT_LABELS[item.format]}</dd>
                <dt>Sana va vaqt</dt><dd>{formatDate(item.preferred_date, true)}, {item.preferred_time}</dd>
                <dt>Yuborilgan</dt><dd>{formatDateTime(item.created_at)}</dd>
                <dt>Oxirgi yangilanish</dt><dd>{formatDateTime(item.updated_at)}</dd>
              </dl>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
