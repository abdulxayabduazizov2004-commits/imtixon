import { useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2, Users } from "lucide-react";
import { api, ApiError, errorMessage } from "../../lib/api";
import { useAsync } from "../../lib/useAsync";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useToast } from "../../lib/toast";
import { initials } from "../../lib/format";
import type { AdminLawyer } from "../../lib/types";
import { Alert, ConfirmDialog, ErrorState, Field, Loading, Modal, Spinner } from "../../components/ui";

interface FormState {
  full_name: string;
  position: string;
  specialization: string;
  experience_years: string;
  bio: string;
  photo_url: string;
  sort_order: string;
  is_active: boolean;
}

const EMPTY: FormState = { full_name: "", position: "", specialization: "", experience_years: "0", bio: "", photo_url: "", sort_order: "0", is_active: true };

function fromLawyer(l: AdminLawyer): FormState {
  return {
    full_name: l.full_name, position: l.position, specialization: l.specialization, experience_years: String(l.experience_years),
    bio: l.bio, photo_url: l.photo_url ?? "", sort_order: String(l.sort_order), is_active: l.is_active,
  };
}

function toPayload(f: FormState) {
  return {
    full_name: f.full_name,
    position: f.position,
    specialization: f.specialization,
    experience_years: Number(f.experience_years) || 0,
    bio: f.bio,
    photo_url: f.photo_url.trim(),
    sort_order: Number(f.sort_order) || 0,
    is_active: f.is_active,
  };
}

export default function LawyersAdmin() {
  useDocumentTitle("Yuristlar");
  const toast = useToast();
  const list = useAsync((s) => api.get<{ items: AdminLawyer[] }>("/admin/lawyers", s).then((r) => r.items), []);
  const [editing, setEditing] = useState<AdminLawyer | "new" | null>(null);
  const [toDelete, setToDelete] = useState<AdminLawyer | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function toggleActive(l: AdminLawyer) {
    try {
      await api.put(`/admin/lawyers/${l.id}`, { ...toPayload(fromLawyer(l)), is_active: !l.is_active });
      list.setData((d) => d && d.map((x) => (x.id === l.id ? { ...x, is_active: !l.is_active } : x)));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function remove() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api.del(`/admin/lawyers/${toDelete.id}`);
      toast.success("Yurist o'chirildi");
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
          <h1>Yuristlar</h1>
          <p>Saytdagi «Jamoa» bo'limi va ariza formasidagi mutaxassislar</p>
        </div>
        <button type="button" className="btn btn--navy btn--sm" onClick={() => setEditing("new")}>
          <Plus size={16} /> Yangi yurist
        </button>
      </div>
      <div className="panel">
        {list.error ? (
          <ErrorState message={list.error} onRetry={list.reload} />
        ) : list.loading && !list.data ? (
          <Loading />
        ) : list.data?.length === 0 ? (
          <div className="empty"><Users size={40} /><div>Hali yurist qo'shilmagan</div></div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Yurist</th><th>Ixtisoslik</th><th>Tajriba</th><th>Tartib</th><th>Faol</th><th /></tr></thead>
              <tbody>
                {list.data?.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                        {l.photo_url ? (
                          <img src={l.photo_url} alt="" width={40} height={40} style={{ borderRadius: "50%", objectFit: "cover", width: 40, height: 40 }} referrerPolicy="no-referrer" />
                        ) : (
                          <span className="avatar" style={{ width: 40, height: 40, fontSize: "0.85rem" }}>{initials(l.full_name)}</span>
                        )}
                        <div><strong>{l.full_name}</strong><div className="muted">{l.position}</div></div>
                      </div>
                    </td>
                    <td>{l.specialization || <span className="muted">—</span>}</td>
                    <td>{l.experience_years} yil</td>
                    <td>{l.sort_order}</td>
                    <td>
                      <label className="switch">
                        <input type="checkbox" checked={l.is_active} onChange={() => toggleActive(l)} aria-label={`${l.full_name} faolligi`} />
                      </label>
                    </td>
                    <td>
                      <div className="actions">
                        <button type="button" className="icon-btn" aria-label="Tahrirlash" onClick={() => setEditing(l)}><Pencil size={16} /></button>
                        <button type="button" className="icon-btn icon-btn--danger" aria-label="O'chirish" onClick={() => setToDelete(l)}><Trash2 size={16} /></button>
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
        <LawyerForm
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
          title="Yuristni o'chirish"
          message={<>«{toDelete.full_name}» ro'yxatdan o'chiriladi. Unga biriktirilgan arizalarda yurist «Tayinlanmagan» bo'lib qoladi.</>}
          busy={deleting}
          onConfirm={remove}
          onCancel={() => setToDelete(null)}
        />
      )}
    </>
  );
}

function LawyerForm({ initial, onClose, onSaved }: { initial: AdminLawyer | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [form, setForm] = useState<FormState>(initial ? fromLawyer(initial) : EMPTY);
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
    if (form.full_name.trim().length < 3) e.full_name = "Ism-familiyani kiriting";
    if (form.position.trim().length < 2) e.position = "Lavozimni kiriting";
    const exp = Number(form.experience_years || 0);
    if (!Number.isInteger(exp) || exp < 0 || exp > 80) e.experience_years = "0 dan 80 gacha son";
    if (form.photo_url.trim() && !/^https:\/\/\S+$/i.test(form.photo_url.trim())) e.photo_url = "https:// bilan boshlanadigan URL kiriting";
    if (!/^-?\d+$/.test(form.sort_order.trim() || "0")) e.sort_order = "Butun son kiriting";
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length) return;

    setSaving(true);
    try {
      if (initial) await api.put(`/admin/lawyers/${initial.id}`, toPayload(form));
      else await api.post("/admin/lawyers", toPayload(form));
      toast.success(initial ? "Ma'lumotlar yangilandi" : "Yurist qo'shildi");
      onSaved();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.details).length) setErrors(err.details);
      setFormError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal
      title={initial ? "Yuristni tahrirlash" : "Yangi yurist"}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--outline" onClick={onClose}>Bekor qilish</button>
          <button type="submit" form="lawyer-form" className="btn btn--navy" disabled={saving}>{saving && <Spinner />} Saqlash</button>
        </>
      }
    >
      <form id="lawyer-form" className="form" onSubmit={onSubmit} noValidate>
        {formError && <Alert kind="error">{formError}</Alert>}
        <div className="form-row">
          <Field label="Ism-familiya" required error={errors.full_name}>
            {(p) => <input {...p} className="input" value={form.full_name} onChange={(e) => set("full_name", e.target.value)} maxLength={160} />}
          </Field>
          <Field label="Lavozim" required error={errors.position}>
            {(p) => <input {...p} className="input" value={form.position} onChange={(e) => set("position", e.target.value)} maxLength={160} placeholder="Advokat" />}
          </Field>
        </div>
        <div className="form-row">
          <Field label="Ixtisoslik" error={errors.specialization}>
            {(p) => <input {...p} className="input" value={form.specialization} onChange={(e) => set("specialization", e.target.value)} maxLength={255} placeholder="Oila huquqi" />}
          </Field>
          <Field label="Tajriba (yil)" error={errors.experience_years}>
            {(p) => <input {...p} className="input" inputMode="numeric" value={form.experience_years} onChange={(e) => set("experience_years", e.target.value.replace(/\D/g, "").slice(0, 2))} />}
          </Field>
        </div>
        <Field label="Rasm URL" error={errors.photo_url} hint="Ixtiyoriy. https:// bilan boshlanadigan rasm manzili">
          {(p) => <input {...p} className="input" type="url" value={form.photo_url} onChange={(e) => set("photo_url", e.target.value)} maxLength={1000} placeholder="https://..." />}
        </Field>
        <Field label="Qisqacha ma'lumot" error={errors.bio}>
          {(p) => <textarea {...p} className="textarea" value={form.bio} onChange={(e) => set("bio", e.target.value)} maxLength={3000} />}
        </Field>
        <div className="form-row">
          <Field label="Tartib raqami" error={errors.sort_order}>
            {(p) => <input {...p} className="input" inputMode="numeric" value={form.sort_order} onChange={(e) => set("sort_order", e.target.value.replace(/[^\d-]/g, ""))} />}
          </Field>
          <div className="field" style={{ alignContent: "end", paddingBottom: 12 }}>
            <label className="switch">
              <input type="checkbox" checked={form.is_active} onChange={(e) => set("is_active", e.target.checked)} /> Saytda ko'rsatish
            </label>
          </div>
        </div>
      </form>
    </Modal>
  );
}
