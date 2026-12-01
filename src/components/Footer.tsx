import { Link } from "react-router-dom";
import { Clock, Mail, MapPin, Phone, Send } from "lucide-react";
import { SITE } from "../config";
import { Logo } from "./Logo";

function InstagramIcon({ size = 17 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" />
    </svg>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          <div>
            <Logo />
            <p className="footer__about">
              {SITE.foundedYear}-yildan beri fuqarolar va biznesga professional huquqiy yordam ko'rsatib kelamiz.
            </p>
            <div className="socials">
              <a href={SITE.telegram} target="_blank" rel="noopener noreferrer" aria-label="Telegram">
                <Send size={17} />
              </a>
              <a href={SITE.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                <InstagramIcon />
              </a>
            </div>
          </div>
          <div>
            <h4>Sahifalar</h4>
            <ul>
              <li><Link to="/xizmatlar">Xizmatlar</Link></li>
              <li><Link to="/jamoa">Bizning jamoa</Link></li>
              <li><Link to="/maslahat">Maslahatga yozilish</Link></li>
              <li><Link to="/ariza-holati">Ariza holatini tekshirish</Link></li>
              <li><Link to="/aloqa">Aloqa</Link></li>
            </ul>
          </div>
          <div>
            <h4>Ma'lumot</h4>
            <ul>
              <li><Link to="/#faq">Ko'p so'raladigan savollar</Link></li>
              <li><Link to="/maxfiylik">Maxfiylik siyosati</Link></li>
              <li><Link to="/admin" rel="nofollow">Xodimlar kirishi</Link></li>
            </ul>
          </div>
          <div>
            <h4>Bog'lanish</h4>
            <ul className="footer__contact">
              <li><Phone size={16} /><a href={SITE.phoneHref}>{SITE.phone}</a></li>
              <li><Mail size={16} /><a href={`mailto:${SITE.email}`}>{SITE.email}</a></li>
              <li><MapPin size={16} /><span>{SITE.address}</span></li>
              <li><Clock size={16} /><span>{SITE.workHours}</span></li>
            </ul>
          </div>
        </div>
        <div className="footer__bottom">
          <span>© {new Date().getFullYear()} {SITE.name}. Barcha huquqlar himoyalangan.</span>
          <span>Saytdagi ma'lumotlar ommaviy oferta hisoblanmaydi.</span>
        </div>
      </div>
    </footer>
  );
}
