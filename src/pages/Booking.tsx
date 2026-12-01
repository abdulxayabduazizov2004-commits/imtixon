import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Building2, CalendarCheck, Check, Clock, Copy, Lock, Phone, ShieldCheck, Video } from "lucide-react";
import { TIME_SLOTS, BOOKING_MAX_DAYS_AHEAD } from "../../shared/constants";
import { SITE } from "../config";
import { api, ApiError, errorMessage } from "../lib/api";
import { addDays, formatDate, isPhoneComplete, isSunday, tashkentNow } from "../lib/format";
import { useLawyers, useServices } from "../lib/publicData";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { useToast } from "../lib/toast";
import type { ConsultationFormat } from "../lib/types";
import { PageHero } from "../components/PageHero";
import { PhoneInput } from "../components/PhoneInput";
import { Alert, Field, Spinner } from "../components/ui";

const FORMATS: { value: ConsultationFormat; label: string; icon: typeof Building2 }[] = [
  { value: "office", label: "Ofisda", icon: Building2 },
  { value: "online", label: "Onlayn (video)", icon: Video },
  { value: "phone", label: "Telefon orqali", icon: Phone },
];

interface FormState {
  full_name: string;
  phone: string;
  email: string;
  service_id: string;
  lawyer_id: string;
  format: ConsultationFormat;
  preferred_date: string;
  preferred_time: string;
  message: string;
  consent: boolean;
  website: string;
}

/** Bugun ish vaqti tugagan bo'lsa yoki yakshanba bo'lsa — keyingi ish kuni */
function firstAvailableDate(): string {
  const now = tashkentNow();
  let d = now.date;
  const last = TIME_SLOTS[TIME_SLOTS.length - 1];
  if (now.time >= last) d = addDays(d, 1);
  while (isSunday(d)) d = addDays(d, 1);
  return d;
}

export default function Booking() {
  useDocumentTitle("Maslahatga yozilish");
  const toast = useToast();
  const [params] = useSearchParams();
  const services = useServices();
  const lawyers = useLawyers();

  const minDate = useMemo(() => tashkentNow().date, []);
  const maxDate = useMemo(() => addDays(minDate, BOOKING_MAX_DAYS_AHEAD), [minDate]);

  const [form, setForm] = useState<FormState>(() => ({
    full_name: "", phone: "", email: "", service_id: "", lawyer_id: "", format: "office",
    preferred_date: firstAvailableDate(), preferred_time: "", message: "", consent: false, website: "",
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ code: string; date: string; time: string } | null>(null);

  // ?xizmat=slug orqali kelganda xizmatni oldindan tanlash
  const preSlug = params.get("xizmat");
  useEffect(() => {
    if (!preSlug || !services.data) return;
    const s = services.data.find((x) => x.slug === preSlug);
    if (s) setForm((f) => (f.service_id ? f : { ...f, service_id: String(s.id) }));
  }, [preSlug, services.data]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => (e[k] ? { ...e, [k]: "" } : e));
  };

  const now = tashkentNow();
  const isPastSlot = (t: string) => form.preferred_date === now.date && t <= now.time;

  // Sana o'zgarganda o'tib ketgan vaqtni bekor qilish
  useEffect(() => {
    if (form.preferred_time && isPastSlot(form.preferred_time)) set("preferred_time", "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.preferred_date]);

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    if (form.full_name.trim().length < 3) e.full_name = "Ism-familiyangizni kiriting";
    if (!isPhoneComplete(form.phone)) e.phone = "Telefon raqamini to'liq kiriting";
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) e.email = "Email manzili noto'g'ri";
    if (!form.preferred_date) e.preferred_date = "Sanani tanlang";
    else if (form.preferred_date < minDate) e.preferred_date = "O'tgan sanani tanlab bo'lmaydi";
    else if (form.preferred_date > maxDate) e.preferred_date = `Sana ${BOOKING_MAX_DAYS_AHEAD} kundan uzoq bo'lmasin`;
    else if (isSunday(form.preferred_date)) e.preferred_date = "Yakshanba — dam olish kuni. Boshqa kunni tanlang";
    if (!form.preferred_time) e.preferred_time = "Qulay vaqtni tanlang";
    if (!form.consent) e.consent = "Rozilik berishingiz kerak";
    return e;
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (sending) return;
    setFormError(null);
    const e = validate();
    setErrors(e);
    if (Object.values(e).some(Boolean)) {
      const first = Object.keys(e).find((k) => e[k]);
      document.querySelector<HTMLElement>(`[data-field="${first}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setSending(true);
    try {
      const r = await api.post<{ code: string }>("/consultations", {
        full_name: form.full_name,
        phone: form.phone,
        email: form.email.trim(),
        service_id: form.service_id ? Number(form.service_id) : null,
        lawyer_id: form.lawyer_id ? Number(form.lawyer_id) : null,
        format: form.format,
        preferred_date: form.preferred_date,
        preferred_time: form.preferred_time,
        message: form.message,
        consent: form.consent,
        website: form.website,
      });
      setResult({ code: r.code, date: form.preferred_date, time: form.preferred_time });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.details).length) setErrors(err.details);
      setFormError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Ariza raqami nusxalandi");
    } catch {
      toast.info(`Ariza raqami: ${code}`);
    }
  }

  if (result) {
    return (
      <>
        <PageHero title="Ariza qabul qilindi" />
        <section className="section">
          <div className="container" style={{ maxWidth: 720 }}>
            <div className="card success-box">
              <div className="success-box__icon"><Check size={36} /></div>
              <h2 style={{ fontSize: "1.7rem" }}>Rahmat! Arizangiz qabul qilindi</h2>
              <p style={{ color: "var(--muted)" }}>
                {formatDate(result.date, true)}, soat {result.time} uchun so'rovingiz qayd etildi. Mutaxassisimiz
                tez orada siz bilan bog'lanib, vaqtni tasdiqlaydi.
              </p>
              <div>Ariza raqamingiz:</div>
              <div className="code-pill">
                {result.code}
                <button type="button" className="icon-btn" onClick={() => copyCode(result.code)} aria-label="Raqamni nusxalash">
                  <Copy size={16} />
                </button>
              </div>
              <p className="field__hint">Raqamni saqlab qo'ying — u orqali ariza holatini tekshirishingiz mumkin.</p>
              <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 20 }}>
                <Link to={`/ariza-holati?code=${result.code}`} className="btn btn--navy">Holatni tekshirish</Link>
                <Link to="/" className="btn btn--outline">Bosh sahifa</Link>
              </div>
            </div>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <PageHero title="Maslahatga yozilish" lead="Formani to'ldiring — mutaxassisimiz siz bilan bog'lanib, uchrashuv vaqtini tasdiqlaydi." />
      <section className="section">
        <div className="container booking">
          <form className="card form" onSubmit={onSubmit} noValidate>
            {formError && <Alert kind="error">{formError}</Alert>}

            <div className="form-section">
              <div className="form-section__title"><span className="form-section__num">1</span> Masala</div>
              <div className="form">
                <div className="form-row">
                  <Field label="Xizmat turi" error={errors.service_id} hint={services.error ? "Xizmatlar ro'yxatini yuklab bo'lmadi" : undefined}>
                    {(p) => (
                      <select {...p} className="select" value={form.service_id} onChange={(e) => set("service_id", e.target.value)} disabled={services.loading}>
                        <option value="">{services.loading ? "Yuklanmoqda..." : "Aniq emas / boshqa"}</option>
                        {services.data?.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                      </select>
                    )}
                  </Field>
                  <Field label="Yurist" error={errors.lawyer_id}>
                    {(p) => (
                      <select {...p} className="select" value={form.lawyer_id} onChange={(e) => set("lawyer_id", e.target.value)} disabled={lawyers.loading}>
                        <option value="">{lawyers.loading ? "Yuklanmoqda..." : "Farqi yo'q"}</option>
                        {lawyers.data?.map((l) => <option key={l.id} value={l.id}>{l.full_name} — {l.specialization || l.position}</option>)}
                      </select>
                    )}
                  </Field>
                </div>
                <Field label="Masalani qisqacha yozing" error={errors.message} hint="Ixtiyoriy. Maxfiy ma'lumotlarni uchrashuvda aytishingiz mumkin.">
                  {(p) => <textarea {...p} className="textarea" value={form.message} onChange={(e) => set("message", e.target.value)} maxLength={2000} placeholder="Masalan: ijara shartnomasi bo'yicha nizo..." />}
                </Field>
              </div>
            </div>

            <div className="form-section">
              <div className="form-section__title"><span className="form-section__num">2</span> Vaqt va format</div>
              <div className="form">
                <div className="field">
                  <span className="field__label">Maslahat formati <span className="req">*</span></span>
                  <div className="choice-grid" role="radiogroup" aria-label="Maslahat formati">
                    {FORMATS.map((f) => (
                      <div className="choice" key={f.value}>
                        <input type="radio" id={`fmt-${f.value}`} name="format" value={f.value} checked={form.format === f.value} onChange={() => set("format", f.value)} />
                        <label htmlFor={`fmt-${f.value}`}><f.icon size={18} /> {f.label}</label>
                      </div>
                    ))}
                  </div>
                </div>
                <div data-field="preferred_date">
                  <Field label="Sana" required error={errors.preferred_date} hint={form.preferred_date && !errors.preferred_date ? formatDate(form.preferred_date, true) : undefined}>
                    {(p) => <input {...p} className="input" type="date" min={minDate} max={maxDate} value={form.preferred_date} onChange={(e) => set("preferred_date", e.target.value)} />}
                  </Field>
                </div>
                <div className="field" data-field="preferred_time">
                  <span className="field__label">Vaqt <span className="req">*</span></span>
                  <div className="slots" role="group" aria-label="Vaqtni tanlang">
                    {TIME_SLOTS.map((t) => (
                      <button key={t} type="button" className="slot" aria-pressed={form.preferred_time === t} disabled={isPastSlot(t)} onClick={() => set("preferred_time", t)}>
                        {t}
                      </button>
                    ))}
                  </div>
                  {errors.preferred_time && <span className="field__error">{errors.preferred_time}</span>}
                </div>
              </div>
            </div>

            <div className="form-section">
              <div className="form-section__title"><span className="form-section__num">3</span> Aloqa ma'lumotlari</div>
              <div className="form">
                <div className="form-row">
                  <div data-field="full_name">
                    <Field label="Ism-familiya" required error={errors.full_name}>
                      {(p) => <input {...p} className="input" autoComplete="name" value={form.full_name} onChange={(e) => set("full_name", e.target.value)} maxLength={160} />}
                    </Field>
                  </div>
                  <div data-field="phone">
                    <Field label="Telefon" required error={errors.phone}>
                      {(p) => <PhoneInput {...p} value={form.phone} onChange={(v) => set("phone", v)} />}
                    </Field>
                  </div>
                </div>
                <div data-field="email">
                  <Field label="Email" error={errors.email} hint="Ixtiyoriy — tasdiqlash xati uchun">
                    {(p) => <input {...p} className="input" type="email" autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)} maxLength={160} />}
                  </Field>
                </div>
                <div className="hp" aria-hidden="true">
                  <label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => set("website", e.target.value)} /></label>
                </div>
                <div data-field="consent">
                  <label className="check">
                    <input type="checkbox" checked={form.consent} onChange={(e) => set("consent", e.target.checked)} />
                    <span>
                      Shaxsiy ma'lumotlarimni qayta ishlashga roziman. <Link to="/maxfiylik" target="_blank">Maxfiylik siyosati</Link>
                    </span>
                  </label>
                  {errors.consent && <span className="field__error">{errors.consent}</span>}
                </div>
                <button type="submit" className="btn btn--gold btn--block" disabled={sending}>
                  {sending ? <Spinner /> : <CalendarCheck size={18} />} Arizani yuborish
                </button>
              </div>
            </div>
          </form>

          <aside className="card aside-card">
            <h3>Nima kutish mumkin</h3>
            <ul className="aside-list" style={{ marginTop: 16 }}>
              <li><Clock size={18} /><span><strong>1 soat ichida javob</strong>Ish vaqtida arizangizni tezda ko'rib chiqamiz.</span></li>
              <li><ShieldCheck size={18} /><span><strong>Tasdiqlash qo'ng'irog'i</strong>Mutaxassis qo'ng'iroq qilib, vaqtni tasdiqlaydi.</span></li>
              <li><Lock size={18} /><span><strong>Maxfiylik</strong>Barcha ma'lumotlar advokatlik siri sifatida himoyalanadi.</span></li>
            </ul>
            <hr style={{ border: 0, borderTop: "1px solid var(--line)", margin: "22px 0" }} />
            <p className="field__hint" style={{ marginBottom: 8 }}>Shoshilinch masala bo'lsa:</p>
            <a href={SITE.phoneHref} className="btn btn--outline btn--block"><Phone size={18} /> {SITE.phone}</a>
          </aside>
        </div>
      </section>
    </>
  );
}
