import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { ServiceIcon } from "./ServiceIcon";
import { formatMoney, initials } from "../lib/format";
import type { Lawyer, Service } from "../lib/types";

export function ServiceCard({ service }: { service: Service }) {
  return (
    <article className="card service-card">
      <div className="service-card__icon">
        <ServiceIcon name={service.icon} size={26} />
      </div>
      <h3>{service.title}</h3>
      <p>{service.summary}</p>
      <div className="service-card__foot">
        <span className="price">
          {service.price_from !== null ? (
            <>
              <small>dan </small>
              {formatMoney(service.price_from)}
            </>
          ) : (
            <small>Narx kelishiladi</small>
          )}
        </span>
        <Link to={`/xizmatlar/${service.slug}`} className="link-arrow" aria-label={`${service.title} — batafsil`}>
          Batafsil <ArrowRight size={16} />
        </Link>
      </div>
    </article>
  );
}

export function LawyerCard({ lawyer, showBio = false }: { lawyer: Lawyer; showBio?: boolean }) {
  return (
    <article className="card lawyer-card">
      <div className="lawyer-card__photo">
        {lawyer.photo_url ? (
          <img src={lawyer.photo_url} alt={lawyer.full_name} loading="lazy" referrerPolicy="no-referrer" />
        ) : (
          <span aria-hidden="true">{initials(lawyer.full_name)}</span>
        )}
      </div>
      <div className="lawyer-card__body">
        <h3>{lawyer.full_name}</h3>
        <div className="lawyer-card__pos">{lawyer.position}</div>
        <p className="lawyer-card__meta">
          {lawyer.specialization}
          {lawyer.experience_years > 0 && <> · {lawyer.experience_years} yillik tajriba</>}
        </p>
        {showBio && lawyer.bio && <p className="lawyer-card__bio">{lawyer.bio}</p>}
      </div>
    </article>
  );
}

export function CardSkeletons({ count = 3, height = 260 }: { count?: number; height?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton" style={{ height }} aria-hidden="true" />
      ))}
    </>
  );
}
