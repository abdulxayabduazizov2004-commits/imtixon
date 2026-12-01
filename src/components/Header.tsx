import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Clock, Mail, Menu, Phone, X } from "lucide-react";
import { SITE } from "../config";
import { Logo } from "./Logo";

const LINKS = [
  { to: "/", label: "Bosh sahifa", end: true },
  { to: "/xizmatlar", label: "Xizmatlar" },
  { to: "/jamoa", label: "Jamoa" },
  { to: "/ariza-holati", label: "Ariza holati" },
  { to: "/aloqa", label: "Aloqa" },
];

export function Header() {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <div className="topbar">
        <div className="container">
          <div className="topbar__group">
            <span className="topbar__item">
              <Clock size={14} /> {SITE.workHours}
            </span>
          </div>
          <div className="topbar__group">
            <a className="topbar__item topbar__group--hide-sm" href={`mailto:${SITE.email}`}>
              <Mail size={14} /> {SITE.email}
            </a>
            <a className="topbar__item" href={SITE.phoneHref}>
              <Phone size={14} /> {SITE.phone}
            </a>
          </div>
        </div>
      </div>
      <header className="header">
        <div className="container">
          <Link to="/" aria-label={`${SITE.name} — bosh sahifa`}>
            <Logo />
          </Link>
          <nav className={`nav${open ? " open" : ""}`} id="main-nav" aria-label="Asosiy menyu">
            {LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className="nav__link">
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="header__actions">
            <Link to="/maslahat" className="btn btn--gold header__cta">
              Maslahatga yozilish
            </Link>
            <button
              type="button"
              className="icon-btn menu-toggle"
              aria-label={open ? "Menyuni yopish" : "Menyuni ochish"}
              aria-expanded={open}
              aria-controls="main-nav"
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
