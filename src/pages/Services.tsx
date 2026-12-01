import { useServices } from "../lib/publicData";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { PageHero } from "../components/PageHero";
import { CardSkeletons, ServiceCard } from "../components/Cards";
import { ErrorState } from "../components/ui";

export default function Services() {
  useDocumentTitle("Xizmatlar");
  const { data, error, loading, reload } = useServices();
  return (
    <>
      <PageHero title="Xizmatlar" lead="Huquqning asosiy sohalari bo'yicha maslahat, hujjatlar tayyorlash va sudda vakillik." />
      <section className="section">
        <div className="container">
          {error ? (
            <ErrorState message={error} onRetry={reload} />
          ) : !loading && data?.length === 0 ? (
            <div className="empty">Hozircha xizmatlar qo'shilmagan.</div>
          ) : (
            <div className="grid grid--3">
              {loading ? <CardSkeletons count={6} /> : data?.map((s) => <ServiceCard key={s.id} service={s} />)}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
