import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Send } from "lucide-react";
import { api, ApiError, errorMessage } from "../lib/api";
import { isPhoneComplete } from "../lib/format";
import { Alert, Field, Spinner } from "./ui";
import { PhoneInput } from "./PhoneInput";

const EMPTY = { full_name: "", phone: "", email: "", subject: "", body: "", consent: false, website: "" };

export function ContactForm() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [formError, setFormError] = useState<string | null>(null);

  const set = <K extends keyof typeof EMPTY>(k: K, v: (typeof EMPTY)[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: "" }));
  };

  function validate() {
    const e: Record<string, string> = {};
    if (form.full_name.trim().length < 3) e.full_name = "Ism-familiyangizni kiriting";
    if (!isPhoneComplete(form.phone)) e.phone = "Telefon raqamini to'liq kiriting";
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) e.email = "Email manzili noto'g'ri";
    if (form.body.trim().length < 10) e.body = "Xabar kamida 10 ta belgidan iborat bo'lsin";
    if (!form.consent) e.consent = "Rozilik berishingiz kerak";
    return e;
  }

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (status === "sending") return;
    setFormError(null);
    const e = validate();
    setErrors(e);
    if (Object.values(e).some(Boolean)) return;
    setStatus("sending");
    try {
      await api.post("/messages", { ...form, email: form.email.trim() });
      setStatus("done");
      setForm(EMPTY);
    } catch (err) {
      setStatus("idle");
      if (err instanceof ApiError && Object.keys(err.details).length) setErrors(err.details);
      setFormError(errorMessage(err));
    }
  }

  if (status === "done") {
    return (
      <Alert kind="success">
        <strong>Xabaringiz yuborildi!</strong> Tez orada mutaxassisimiz siz bilan bog'lanadi.{" "}
        <button type="button" className="btn btn--outline btn--sm" style={{ marginTop: 10 }} onClick={() => setStatus("idle")}>
          Yana xabar yuborish
        </button>
      </Alert>
    );
  }

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      {formError && <Alert kind="error">{formError}</Alert>}
      <div className="form-row">
        <Field label="Ism-familiya" required error={errors.full_name}>
          {(p) => <input {...p} className="input" autoComplete="name" value={form.full_name} onChange={(e) => set("full_name", e.target.value)} maxLength={160} />}
        </Field>
        <Field label="Telefon" required error={errors.phone}>
          {(p) => <PhoneInput {...p} value={form.phone} onChange={(v) => set("phone", v)} />}
        </Field>
      </div>
      <div className="form-row">
        <Field label="Email" error={errors.email}>
          {(p) => <input {...p} className="input" type="email" autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)} maxLength={160} />}
        </Field>
        <Field label="Mavzu" error={errors.subject}>
          {(p) => <input {...p} className="input" value={form.subject} onChange={(e) => set("subject", e.target.value)} maxLength={200} />}
        </Field>
      </div>
      <Field label="Xabar" required error={errors.body}>
        {(p) => <textarea {...p} className="textarea" value={form.body} onChange={(e) => set("body", e.target.value)} maxLength={3000} placeholder="Savolingizni qisqacha yozing..." />}
      </Field>
      <div className="hp" aria-hidden="true">
        <label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => set("website", e.target.value)} /></label>
      </div>
      <div>
        <label className="check">
          <input type="checkbox" checked={form.consent} onChange={(e) => set("consent", e.target.checked)} />
          <span>
            Shaxsiy ma'lumotlarimni qayta ishlashga roziman. <Link to="/maxfiylik" target="_blank">Maxfiylik siyosati</Link>
          </span>
        </label>
        {errors.consent && <span className="field__error">{errors.consent}</span>}
      </div>
      <div>
        <button type="submit" className="btn btn--navy" disabled={status === "sending"}>
          {status === "sending" ? <Spinner /> : <Send size={18} />} Xabarni yuborish
        </button>
      </div>
    </form>
  );
}
