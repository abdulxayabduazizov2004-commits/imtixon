import { Link } from "react-router-dom";
import { useLawyers } from "../lib/publicData";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { PageHero } from "../components/PageHero";
import { CardSkeletons, LawyerCard } from "../components/Cards";
import { ErrorState } from "../components/ui";

export default function Team() {
  useDocumentTitle("Jamoa");
  const { data, error, loading, reload } = useLawyers();
  return (
    <>
      <PageHero title="Bizning jamoa" lead="Turli huquq sohalarida chuqur bilim va katta amaliy tajribaga ega mutaxassislar." />
      <section className="section">
        <div className="container">
          {error ? (
            <ErrorState message={error} onRetry={reload} />
          ) : (
            <div className="grid grid--3">
              {loading ? <CardSkeletons count={3} height={420} /> : data?.map((l) => <LawyerCard key={l.id} lawyer={l} showBio />)}
            </div>
          )}
          <div className="cta-band" style={{ marginTop: 56 }}>
            <div>
              <h2>Mutaxassisni tanlab, maslahatga yoziling</h2>
              <p>Ariza formasida istalgan yuristni tanlashingiz mumkin.</p>
            </div>
            <div className="cta-band__actions">
              <Link to="/maslahat" className="btn btn--gold">Maslahatga yozilish</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
