import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { SITE } from "../config";
import { ContactForm } from "./ContactForm";

export function ContactSection({ withHead = true }: { withHead?: boolean }) {
  return (
    <section className="section section--white" id="aloqa">
      <div className="container">
        {withHead && (
          <div className="section-head">
            <span className="eyebrow">Aloqa</span>
            <h2>Biz bilan bog'laning</h2>
            <p>Savolingizni yozib qoldiring yoki qulay usulda murojaat qiling.</p>
          </div>
        )}
        <div className="contact-grid">
          <div>
            <div className="contact-item">
              <span className="contact-item__icon"><Phone size={20} /></span>
              <div><span>Telefon</span><a href={SITE.phoneHref}>{SITE.phone}</a></div>
            </div>
            <div className="contact-item">
              <span className="contact-item__icon"><Mail size={20} /></span>
              <div><span>Email</span><a href={`mailto:${SITE.email}`}>{SITE.email}</a></div>
            </div>
            <div className="contact-item">
              <span className="contact-item__icon"><MapPin size={20} /></span>
              <div><span>Manzil</span><strong>{SITE.address}</strong></div>
            </div>
            <div className="contact-item">
              <span className="contact-item__icon"><Clock size={20} /></span>
              <div><span>Ish vaqti</span><strong>{SITE.workHours}</strong></div>
            </div>
            <iframe className="map" title="Ofis joylashuvi xaritada" src={SITE.mapEmbed} loading="lazy" referrerPolicy="no-referrer" />
          </div>
          <div className="card">
            <h3 style={{ fontSize: "1.25rem" }}>Savol yuboring</h3>
            <p style={{ color: "var(--muted)", fontSize: "0.95rem" }}>Ish vaqtida 1 soat ichida javob beramiz.</p>
            <ContactForm />
          </div>
        </div>
      </div>
    </section>
  );
}
