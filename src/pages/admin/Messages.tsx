import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Inbox, Mail, MailOpen, Phone, Trash2 } from "lucide-react";
import { api, errorMessage } from "../../lib/api";
import { useAsync } from "../../lib/useAsync";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { useToast } from "../../lib/toast";
import { displayPhone, formatDateTime } from "../../lib/format";
import type { ContactMessage, Paged } from "../../lib/types";
import { ConfirmDialog, ErrorState, Loading, Modal, Pagination } from "../../components/ui";
import { refreshCounters } from "./AdminLayout";

const PAGE_SIZE = 20;

export default function Messages() {
  useDocumentTitle("Xabarlar");
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const filter = params.get("filter") === "unread" ? "unread" : "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [open, setOpen] = useState<ContactMessage | null>(null);
  const [toDelete, setToDelete] = useState<ContactMessage | null>(null);
  const [deleting, setDeleting] = useState(false);

  const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE), ...(filter ? { filter } : {}) }).toString();
  const list = useAsync((s) => api.get<Paged<ContactMessage>>(`/admin/messages?${qs}`, s), [qs]);

  const setQuery = (f: string, p = 1) => {
    const next = new URLSearchParams();
    if (f) next.set("filter", f);
    if (p > 1) next.set("page", String(p));
    setParams(next, { replace: true });
  };

  async function setRead(m: ContactMessage, is_read: boolean) {
    try {
      await api.patch(`/admin/messages/${m.id}`, { is_read });
      list.setData((d) => d && { ...d, items: d.items.map((x) => (x.id === m.id ? { ...x, is_read } : x)) });
      refreshCounters();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  function openMessage(m: ContactMessage) {
    setOpen(m);
    if (!m.is_read) void setRead(m, true);
  }

  async function remove() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api.del(`/admin/messages/${toDelete.id}`);
      toast.success("Xabar o'chirildi");
      setToDelete(null);
      setOpen(null);
      list.reload();
      refreshCounters();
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
          <h1>Xabarlar</h1>
          <p>Aloqa formasi orqali yuborilgan savollar</p>
        </div>
      </div>
      <div className="panel">
        <div className="toolbar">
          <div className="tabs" role="tablist">
            <button type="button" role="tab" aria-selected={!filter} onClick={() => setQuery("")}>Barchasi</button>
            <button type="button" role="tab" aria-selected={filter === "unread"} onClick={() => setQuery("unread")}>O'qilmagan</button>
          </div>
        </div>
        {list.error ? (
          <ErrorState message={list.error} onRetry={list.reload} />
        ) : list.loading && !list.data ? (
          <Loading />
        ) : list.data && list.data.items.length === 0 ? (
          <div className="empty"><Inbox size={40} /><div>Xabarlar yo'q</div></div>
        ) : (
          <div className="table-wrap" style={{ opacity: list.loading ? 0.6 : 1 }}>
            <table className="table">
              <thead><tr><th>Yuboruvchi</th><th>Mavzu / xabar</th><th>Sana</th><th /></tr></thead>
              <tbody>
                {list.data?.items.map((m) => (
                  <tr key={m.id} className={`clickable${m.is_read ? "" : " row-unread"}`} onClick={() => openMessage(m)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && openMessage(m)}>
                    <td>{m.is_read ? m.full_name : <strong>{m.full_name}</strong>}<div className="muted">{displayPhone(m.phone)}</div></td>
                    <td style={{ maxWidth: 420 }}>
                      {m.subject && <div style={{ fontWeight: m.is_read ? 400 : 600 }}>{m.subject}</div>}
                      <div className="muted" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.body}</div>
                    </td>
                    <td className="muted" style={{ whiteSpace: "nowrap" }}>{formatDateTime(m.created_at)}</td>
                    <td>
                      <div className="actions" onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="icon-btn" title={m.is_read ? "O'qilmagan deb belgilash" : "O'qilgan deb belgilash"} aria-label={m.is_read ? "O'qilmagan deb belgilash" : "O'qilgan deb belgilash"} onClick={() => setRead(m, !m.is_read)}>
                          {m.is_read ? <Mail size={16} /> : <MailOpen size={16} />}
                        </button>
                        <button type="button" className="icon-btn icon-btn--danger" aria-label="O'chirish" onClick={() => setToDelete(m)}>
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {list.data && <Pagination page={page} pageSize={PAGE_SIZE} total={list.data.total} onChange={(p) => setQuery(filter, p)} />}
      </div>

      {open && !toDelete && (
        <Modal
          title={open.subject || "Xabar"}
          onClose={() => setOpen(null)}
          footer={
            <>
              <button type="button" className="btn btn--outline btn--sm" style={{ marginRight: "auto", color: "var(--danger)" }} onClick={() => setToDelete(open)}>
                <Trash2 size={16} /> O'chirish
              </button>
              <a className="btn btn--navy" href={`tel:${open.phone}`}><Phone size={16} /> Qo'ng'iroq qilish</a>
            </>
          }
        >
          <dl className="detail-grid">
            <dt>Yuboruvchi</dt><dd>{open.full_name}</dd>
            <dt>Telefon</dt><dd><a href={`tel:${open.phone}`}>{displayPhone(open.phone)}</a></dd>
            <dt>Email</dt><dd>{open.email ? <a href={`mailto:${open.email}`}>{open.email}</a> : "—"}</dd>
            <dt>Sana</dt><dd>{formatDateTime(open.created_at)}</dd>
          </dl>
          <div className="message-box" style={{ marginBottom: 0 }}>{open.body}</div>
        </Modal>
      )}

      {toDelete && (
        <ConfirmDialog
          title="Xabarni o'chirish"
          message={<>{toDelete.full_name} yuborgan xabar butunlay o'chiriladi.</>}
          busy={deleting}
          onConfirm={remove}
          onCancel={() => setToDelete(null)}
        />
      )}
    </>
  );
}
