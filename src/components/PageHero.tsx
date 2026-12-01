import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export function PageHero({ title, lead, crumbs = [] }: { title: string; lead?: ReactNode; crumbs?: { to: string; label: string }[] }) {
  return (
    <section className="page-hero">
      <div className="container">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link to="/">Bosh sahifa</Link>
          {crumbs.map((c) => (
            <span key={c.to}>/ <Link to={c.to}>{c.label}</Link></span>
          ))}
          <span aria-current="page">/ {title}</span>
        </nav>
        <h1>{title}</h1>
        {lead && <p>{lead}</p>}
      </div>
    </section>
  );
}
