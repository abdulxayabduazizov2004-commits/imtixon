import { Link, useParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, Phone } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAsync } from "../lib/useAsync";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { formatMoney } from "../lib/format";
import type { Service } from "../lib/types";
import { SITE } from "../config";
import { PageHero } from "../components/PageHero";
import { ErrorState, Loading } from "../components/ui";
import { ServiceIcon } from "../components/ServiceIcon";
import NotFound from "./NotFound";

const INCLUDED = [
  "Vaziyatni huquqiy tahlil qilish",
  "Hujjatlarni o'rganish va baholash",
  "Aniq harakatlar rejasi va tavsiyalar",
  "Ishni yutish imkoniyatlarini baholash",
];

export default function ServiceDetail() {
  const { slug = "" } = useParams();
  const { data, error, loading, reload } = useAsync(
    (s) =>
      api.get<{ item: Service }>(`/services/${encodeURIComponent(slug)}`, s).then((r) => r.item).catch((e) => {
        if (e instanceof ApiError && e.status === 404) return null;
        throw e;
      }),
    [slug]
  );
  useDocumentTitle(data?.title ?? "Xizmat");

  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <NotFound />;

  return (
    <>
      <PageHero title={data.title} lead={data.summary} crumbs={[{ to: "/xizmatlar", label: "Xizmatlar" }]} />
      <section className="section">
        <div className="container booking">
          <div className="card">
            <div className="service-card__icon"><ServiceIcon name={data.icon} size={26} /></div>
            <h2 style={{ fontSize: "1.6rem" }}>Xizmat haqida</h2>
            <p style={{ whiteSpace: "pre-line", color: "#3c4658" }}>{data.description || data.summary}</p>
            <h3 style={{ marginTop: 28 }}>Maslahatga nimalar kiradi</h3>
            <ul className="aside-list" style={{ marginTop: 14 }}>
              {INCLUDED.map((t) => (
                <li key={t}><CheckCircle2 size={18} /><span>{t}</span></li>
              ))}
            </ul>
          </div>
          <aside className="card aside-card">
            <span className="field__hint">Birlamchi maslahat narxi</span>
            <div style={{ fontSize: "1.6rem", fontWeight: 700, color: "var(--navy-800)", margin: "4px 0 20px" }}>
              {data.price_from !== null ? <>{formatMoney(data.price_from)} <small style={{ fontSize: "0.9rem", color: "var(--muted)", fontWeight: 400 }}>dan</small></> : "Kelishilgan holda"}
            </div>
            <Link to={`/maslahat?xizmat=${encodeURIComponent(data.slug)}`} className="btn btn--gold btn--block">
              Maslahatga yozilish <ArrowRight size={18} />
            </Link>
            <a href={SITE.phoneHref} className="btn btn--outline btn--block" style={{ marginTop: 10 }}>
              <Phone size={18} /> {SITE.phone}
            </a>
            <p className="field__hint" style={{ marginTop: 16, marginBottom: 0 }}>
              Ishni bizga topshirsangiz, maslahat narxi umumiy summadan chegiriladi.
            </p>
          </aside>
        </div>
      </section>
    </>
  );
}
