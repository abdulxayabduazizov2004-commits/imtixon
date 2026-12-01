import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Download, Inbox, Mail, Phone, Search, Trash2 } from "lucide-react";
import { api, errorMessage } from "../../lib/api";
import { useAsync } from "../../lib/useAsync";
import { useDebounce } from "../../lib/useDebounce";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useToast } from "../../lib/toast";
import { displayPhone, FORMAT_LABELS, formatDate, formatDateTime, STATUS_LABELS } from "../../lib/format";
import type { AdminLawyer, Consultation, ConsultationStatus, Paged } from "../../lib/types";
import { ConfirmDialog, ErrorState, Field, Loading, Modal, Pagination, SourceTag, Spinner, StatusBadge } from "../../components/ui";
import { refreshCounters } from "./AdminLayout";

const STATUSES = Object.keys(STATUS_LABELS) as ConsultationStatus[];
const PAGE_SIZE = 20;

function csvEscape(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  // Formula injection himoyasi (Excel)
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function Consultations() {
  useDocumentTitle("Arizalar");
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const status = params.get("status") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const openId = Number(params.get("open")) || null;
  const [search, setSearch] = useState(params.get("q") ?? "");
  const q = useDebounce(search.trim());
  const [exporting, setExporting] = useState(false);

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    setParams(next, { replace: true });
  };

  useEffect(() => {
    if (q !== (params.get("q") ?? "")) update({ q, page: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const query = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (status) query.set("status", status);
  if (q) query.set("q", q);
  const qs = query.toString();

  const list = useAsync((s) => api.get<Paged<Consultation>>(`/admin/consultations?${qs}`, s), [qs]);
  const lawyers = useAsync((s) => api.get<{ items: AdminLawyer[] }>("/admin/lawyers", s).then((r) => r.items), []);

  async function exportCsv() {
    setExporting(true);
    try {
      const rows: Consultation[] = [];
      for (let p = 1; p <= 100; p++) {
        const qp = new URLSearchParams({ page: String(p), pageSize: "100" });
        if (status) qp.set("status", status);
        if (q) qp.set("q", q);
        const r = await api.get<Paged<Consultation>>(`/admin/consultations?${qp}`);
        rows.push(...r.items);
        if (rows.length >= r.total || r.items.length === 0) break;
      }
      const header = ["Raqam", "Ism", "Telefon", "Email", "Xizmat", "Yurist", "Format", "Sana", "Vaqt", "Holat", "Manba", "Xabar", "Izoh", "Yuborilgan"];
      const lines = rows.map((r) =>
        [r.code, r.full_name, r.phone, r.email, r.service_title, r.lawyer_name, FORMAT_LABELS[r.format], r.preferred_date,
         r.preferred_time, STATUS_LABELS[r.status], r.source === "telegram" ? "Telegram" : "Sayt", r.message, r.admin_note, formatDateTime(r.created_at)].map(csvEscape).join(",")
      );
      const blob = new Blob(["﻿" + [header.map(csvEscape).join(","), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `arizalar-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <div className="admin-head">
        <div>
          <h1>Arizalar</h1>
          <p>Maslahatga yozilgan mijozlar arizalarini boshqarish</p>
        </div>
        <button type="button" className="btn btn--outline btn--sm" onClick={exportCsv} disabled={exporting || !list.data?.total}>
          {exporting ? <Spinner /> : <Download size={16} />} CSV yuklab olish
        </button>
      </div>

      <div className="panel">
        <div className="toolbar">
          <div className="tabs" role="tablist" aria-label="Holat bo'yicha filtr">
            <button type="button" role="tab" aria-selected={!status} onClick={() => update({ status: null, page: null })}>Barchasi</button>
            {STATUSES.map((s) => (
              <button key={s} type="button" role="tab" aria-selected={status === s} onClick={() => update({ status: s, page: null })}>
                {STATUS_LABELS[s]}
              </button>
            ))}
          </div>
          <div className="search">
            <Search size={16} />
            <input className="input" type="search" placeholder="Ism, telefon, raqam..." value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Qidirish" />
          </div>
        </div>

        {list.error ? (
          <ErrorState message={list.error} onRetry={list.reload} />
        ) : list.loading && !list.data ? (
          <Loading />
        ) : list.data && list.data.items.length === 0 ? (
          <div className="empty"><Inbox size={40} /><div>Arizalar topilmadi</div></div>
        ) : (
          <div className="table-wrap" style={{ opacity: list.loading ? 0.6 : 1 }}>
            <table className="table">
              <thead>
                <tr><th>Raqam</th><th>Mijoz</th><th>Xizmat / yurist</th><th>Uchrashuv</th><th>Holat</th><th>Yuborilgan</th></tr>
              </thead>
              <tbody>
                {list.data?.items.map((c) => (
                  <tr key={c.id} className="clickable" onClick={() => update({ open: String(c.id) })} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && update({ open: String(c.id) })}>
                    <td className="mono">{c.code}</td>
                    <td><strong>{c.full_name}</strong> <SourceTag source={c.source} /><div className="muted">{displayPhone(c.phone)}</div></td>
                    <td>{c.service_title ?? <span className="muted">Belgilanmagan</span>}<div className="muted">{c.lawyer_name ?? "Yurist tayinlanmagan"}</div></td>
                    <td>{formatDate(c.preferred_date)}<div className="muted">{c.preferred_time} · {FORMAT_LABELS[c.format]}</div></td>
                    <td><StatusBadge status={c.status} /></td>
                    <td className="muted">{formatDateTime(c.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {list.data && (
          <Pagination page={page} pageSize={PAGE_SIZE} total={list.data.total} onChange={(p) => update({ page: String(p) })} />
        )}
      </div>

      {openId && (
        <ConsultationModal
          id={openId}
          lawyers={lawyers.data ?? []}
          onClose={() => update({ open: null })}
          onChanged={() => {
            list.reload();
            refreshCounters();
          }}
        />
      )}
    </>
  );
}

function ConsultationModal({ id, lawyers, onClose, onChanged }: { id: number; lawyers: AdminLawyer[]; onClose: () => void; onChanged: () => void }) {
  const toast = useToast();
  const { data, error, loading } = useAsync((s) => api.get<{ item: Consultation }>(`/admin/consultations/${id}`, s).then((r) => r.item), [id]);
  const [status, setStatus] = useState<ConsultationStatus>("new");
  const [lawyerId, setLawyerId] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!data) return;
    setStatus(data.status);
    setLawyerId(data.lawyer_id ? String(data.lawyer_id) : "");
    setNote(data.admin_note);
  }, [data]);

  const dirty = data && (status !== data.status || lawyerId !== (data.lawyer_id ? String(data.lawyer_id) : "") || note !== data.admin_note);

  async function save() {
    if (!data || !dirty) return;
    setSaving(true);
    try {
      await api.patch(`/admin/consultations/${id}`, { status, admin_note: note, lawyer_id: lawyerId ? Number(lawyerId) : null });
      toast.success("Ariza yangilandi");
      onChanged();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    setDeleting(true);
    try {
      await api.del(`/admin/consultations/${id}`);
      toast.success("Ariza o'chirildi");
      onChanged();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
      setDeleting(false);
      setConfirmDel(false);
    }
  }

  if (confirmDel && data) {
    return (
      <ConfirmDialog
        title="Arizani o'chirish"
        message={<>«{data.code}» raqamli ariza butunlay o'chiriladi. Bu amalni qaytarib bo'lmaydi.</>}
        busy={deleting}
        onConfirm={remove}
        onCancel={() => setConfirmDel(false)}
      />
    );
  }

  return (
    <Modal
      title={data ? `Ariza ${data.code}` : "Ariza"}
      onClose={onClose}
      footer={
        data && (
          <>
            <button type="button" className="btn btn--outline btn--sm" style={{ marginRight: "auto", color: "var(--danger)" }} onClick={() => setConfirmDel(true)}>
              <Trash2 size={16} /> O'chirish
            </button>
            <button type="button" className="btn btn--outline" onClick={onClose}>Yopish</button>
            <button type="button" className="btn btn--navy" onClick={save} disabled={!dirty || saving}>
              {saving && <Spinner />} Saqlash
            </button>
          </>
        )
      }
    >
      {loading ? (
        <Loading />
      ) : error || !data ? (
        <ErrorState message={error ?? "Ariza topilmadi"} />
      ) : (
        <>
          <dl className="detail-grid">
            <dt>Mijoz</dt><dd>{data.full_name}</dd>
            <dt>Manba</dt><dd>{data.source === "telegram" ? "Telegram bot" : "Sayt"}</dd>
            <dt>Telefon</dt>
            <dd><a href={`tel:${data.phone}`} className="link-arrow"><Phone size={14} /> {displayPhone(data.phone)}</a></dd>
            <dt>Email</dt>
            <dd>{data.email ? <a href={`mailto:${data.email}`} className="link-arrow"><Mail size={14} /> {data.email}</a> : "—"}</dd>
            <dt>Xizmat</dt><dd>{data.service_title ?? "Belgilanmagan"}</dd>
            <dt>Format</dt><dd>{FORMAT_LABELS[data.format]}</dd>
            <dt>Uchrashuv</dt><dd>{formatDate(data.preferred_date, true)}, {data.preferred_time}</dd>
            <dt>Yuborilgan</dt><dd>{formatDateTime(data.created_at)}</dd>
            <dt>Holat</dt><dd><StatusBadge status={data.status} /></dd>
          </dl>
          {data.message && (
            <>
              <div className="field__label" style={{ marginBottom: 6 }}>Mijoz xabari</div>
              <div className="message-box">{data.message}</div>
            </>
          )}
          <div className="form">
            <div className="form-row">
              <Field label="Holat">
                {(p) => (
                  <select {...p} className="select" value={status} onChange={(e) => setStatus(e.target.value as ConsultationStatus)}>
                    {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                  </select>
                )}
              </Field>
              <Field label="Mas'ul yurist">
                {(p) => (
                  <select {...p} className="select" value={lawyerId} onChange={(e) => setLawyerId(e.target.value)}>
                    <option value="">Tayinlanmagan</option>
                    {lawyers.map((l) => <option key={l.id} value={l.id}>{l.full_name}{l.is_active ? "" : " (nofaol)"}</option>)}
                  </select>
                )}
              </Field>
            </div>
            <Field label="Ichki izoh" hint="Faqat xodimlarga ko'rinadi">
              {(p) => <textarea {...p} className="textarea" value={note} onChange={(e) => setNote(e.target.value)} maxLength={3000} />}
            </Field>
          </div>
        </>
      )}
    </Modal>
  );
}
