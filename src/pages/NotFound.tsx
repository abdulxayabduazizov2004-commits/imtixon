import { Link } from "react-router-dom";
import { useDocumentTitle } from "../lib/useDocumentTitle";

export default function NotFound() {
  useDocumentTitle("Sahifa topilmadi");
  return (
    <div className="container not-found">
      <div className="not-found__code">404</div>
      <h1 style={{ fontSize: "1.8rem" }}>Sahifa topilmadi</h1>
      <p style={{ color: "var(--muted)" }}>Siz qidirgan sahifa mavjud emas yoki boshqa manzilga ko'chirilgan.</p>
      <Link to="/" className="btn btn--navy">Bosh sahifaga qaytish</Link>
    </div>
  );
}
