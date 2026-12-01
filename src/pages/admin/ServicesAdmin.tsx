import { useState, type FormEvent } from "react";
import { Pencil, Plus, Scale, Trash2 } from "lucide-react";
import { api, ApiError, errorMessage } from "../../lib/api";
import { useAsync } from "../../lib/useAsync";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useToast } from "../../lib/toast";
import { formatMoney } from "../../lib/format";
import type { AdminService } from "../../lib/types";
import { Alert, ConfirmDialog, ErrorState, Field, Loading, Modal, Spinner } from "../../components/ui";
import { ICON_OPTIONS, ServiceIcon } from "../../components/ServiceIcon";

interface FormState {
  title: string;
  slug: string;
  summary: string;
  description: string;
  icon: string;
  price_from: string;
  sort_order: string;
  is_active: boolean;
}

const EMPTY: FormState = { title: "", slug: "", summary: "", description: "", icon: "scale", price_from: "", sort_order: "0", is_active: true };

export default function ServicesAdmin() {
  useDocumentTitle("Xizmatlar");
  const toast = useToast();
  const list = useAsync((s) => api.get<{ items: AdminService[] }>("/admin/services", s).then((r) => r.items), []);
  const [editing, setEditing] = useState<AdminService | "new" | null>(null);
  const [toDelete, setToDelete] = useState<AdminService | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function toggleActive(s: AdminService) {
    try {
      await api.put(`/admin/services/${s.id}`, { ...toPayload(fromService(s)), is_active: !s.is_active });
      list.setData((d) => d && d.map((x) => (x.id === s.id ? { ...x, is_active: !s.is_active } : x)));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function remove() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api.del(`/admin/services/${toDelete.id}`);
      toast.success("Xizmat o'chirildi");
      setToDelete(null);
      list.reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>Xizmatlar</h1>
          <p>Saytda ko'rsatiladigan yuridik xizmatlar ro'yxati</p>
        </div>
        <button type="button" className="btn btn--navy btn--sm" onClick={() => setEditing("new")}>
          <Plus size={16} /> Yangi xizmat
        </button>
      </div>
      <div className="panel">
        {list.error ? (
          <ErrorState message={list.error} onRetry={list.reload} />
        ) : list.loading && !list.data ? (
          <Loading />
        ) : list.data?.length === 0 ? (
          <div className="empty"><Scale size={40} /><div>Hali xizmat qo'shilmagan</div></div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Xizmat</th><th>Narx</th><th>Arizalar</th><th>Tartib</th><th>Faol</th><th /></tr></thead>
              <tbody>
                {list.data?.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                        <span className="service-card__icon" style={{ width: 40, height: 40, margin: 0, borderRadius: 10 }}><ServiceIcon name={s.icon} size={18} /></span>
                        <div><strong>{s.title}</strong><div className="muted">/{s.slug}</div></div>
                      </div>
                    </td>
                    <td>{formatMoney(s.price_from)}</td>
                    <td>{s.consultations_count}</td>
                    <td>{s.sort_order}</td>
                    <td>
                      <label className="switch">
                        <input type="checkbox" checked={s.is_active} onChange={() => toggleActive(s)} aria-label={`${s.title} faolligi`} />
                      </label>
                    </td>
                    <td>
                      <div className="actions">
                        <button type="button" className="icon-btn" aria-label="Tahrirlash" onClick={() => setEditing(s)}><Pencil size={16} /></button>
                        <button type="button" className="icon-btn icon-btn--danger" aria-label="O'chirish" onClick={() => setToDelete(s)}><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <ServiceForm
          initial={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            list.reload();
          }}
        />
      )}
      {toDelete && (
        <ConfirmDialog
          title="Xizmatni o'chirish"
          message={
            <>
              «{toDelete.title}» xizmati o'chiriladi.
              {toDelete.consultations_count > 0 && <> Unga bog'langan {toDelete.consultations_count} ta arizada xizmat «Belgilanmagan» bo'lib qoladi. Saytdan yashirish uchun «Faol» tugmasini o'chirish tavsiya etiladi.</>}
            </>
          }
          busy={deleting}
          onConfirm={remove}
          onCancel={() => setToDelete(null)}
        />
      )}
    </>
  );
}

function fromService(s: AdminService): FormState {
  return {
    title: s.title, slug: s.slug, summary: s.summary, description: s.description, icon: s.icon,
    price_from: s.price_from === null ? "" : String(s.price_from), sort_order: String(s.sort_order), is_active: s.is_active,
  };
}

function toPayload(f: FormState) {
  return {
    title: f.title,
    slug: f.slug.trim(),
    summary: f.summary,
    description: f.description,
    icon: f.icon,
    price_from: f.price_from.trim() === "" ? null : Number(f.price_from),
    sort_order: Number(f.sort_order) || 0,
    is_active: f.is_active,
  };
}

function ServiceForm({ initial, onClose, onSaved }: { initial: AdminService | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState<FormState>(initial ? fromService(initial) : EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => (e[k] ? { ...e, [k]: "" } : e));
  };

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    if (saving) return;
    const e: Record<string, string> = {};
    if (form.title.trim().length < 2) e.title = "Nomini kiriting";
    if (form.summary.trim().length < 10) e.summary = "Qisqa tavsif kamida 10 belgi";
    if (form.slug.trim() && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(form.slug.trim())) e.slug = "Faqat kichik lotin harflari, raqam va '-'";
    if (form.price_from.trim() !== "" && (!/^\d+$/.test(form.price_from.trim()) || Number(form.price_from) > 1_000_000_000)) e.price_from = "Butun musbat son kiriting";
    if (!/^-?\d+$/.test(form.sort_order.trim() || "0")) e.sort_order = "Butun son kiriting";
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length) return;

    setSaving(true);
    try {
      if (initial) await api.put(`/admin/services/${initial.id}`, toPayload(form));
      else await api.post("/admin/services", toPayload(form));
      toast.success(initial ? "Xizmat yangilandi" : "Xizmat qo'shildi");
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.details).length) setErrors(err.details);
      setFormError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal
      title={initial ? "Xizmatni tahrirlash" : "Yangi xizmat"}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--outline" onClick={onClose}>Bekor qilish</button>
          <button type="submit" form="service-form" className="btn btn--navy" disabled={saving}>{saving && <Spinner />} Saqlash</button>
        </>
      }
    >
      <form id="service-form" className="form" onSubmit={onSubmit} noValidate>
        {formError && <Alert kind="error">{formError}</Alert>}
        <Field label="Nomi" required error={errors.title}>
          {(p) => <input {...p} className="input" value={form.title} onChange={(e) => set("title", e.target.value)} maxLength={160} />}
        </Field>
        <div className="form-row">
          <Field label="Slug (URL)" error={errors.slug} hint="Bo'sh qoldirilsa avtomatik yaratiladi">
            {(p) => <input {...p} className="input" value={form.slug} onChange={(e) => set("slug", e.target.value.toLowerCase())} maxLength={120} placeholder="fuqarolik-huquqi" />}
          </Field>
          <Field label="Ikonka" error={errors.icon}>
            {(p) => (
              <select {...p} className="select" value={form.icon} onChange={(e) => set("icon", e.target.value)}>
                {ICON_OPTIONS.map((i) => <option key={i} value={i}>{i}</option>)}
              </select>
            )}
          </Field>
        </div>
        <Field label="Qisqa tavsif" required error={errors.summary} hint={`${form.summary.length}/400`}>
          {(p) => <textarea {...p} className="textarea" style={{ minHeight: 80 }} value={form.summary} onChange={(e) => set("summary", e.target.value)} maxLength={400} />}
        </Field>
        <Field label="To'liq tavsif" error={errors.description}>
          {(p) => <textarea {...p} className="textarea" value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={5000} />}
        </Field>
        <div className="form-row">
          <Field label="Narx (so'm, dan)" error={errors.price_from} hint="Bo'sh — «kelishilgan holda»">
            {(p) => <input {...p} className="input" inputMode="numeric" value={form.price_from} onChange={(e) => set("price_from", e.target.value.replace(/\D/g, ""))} />}
          </Field>
          <Field label="Tartib raqami" error={errors.sort_order}>
            {(p) => <input {...p} className="input" inputMode="numeric" value={form.sort_order} onChange={(e) => set("sort_order", e.target.value.replace(/[^\d-]/g, ""))} />}
          </Field>
        </div>
        <label className="switch">
          <input type="checkbox" checked={form.is_active} onChange={(e) => set("is_active", e.target.checked)} /> Saytda ko'rsatish
        </label>
      </form>
    </Modal>
  );
}
