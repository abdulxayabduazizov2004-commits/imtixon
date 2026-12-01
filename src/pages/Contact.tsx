import { useDocumentTitle } from "../lib/useDocumentTitle";
import { PageHero } from "../components/PageHero";
import { ContactSection } from "../components/ContactSection";

export default function Contact() {
  useDocumentTitle("Aloqa");
  return (
    <>
      <PageHero title="Aloqa" lead="Savolingiz bormi? Yozib qoldiring yoki qo'ng'iroq qiling — albatta javob beramiz." />
      <ContactSection withHead={false} />
    </>
  );
}
