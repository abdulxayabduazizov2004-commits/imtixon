import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { useAuth } from "../../lib/auth";
import { errorMessage } from "../../lib/api";
import { useDocumentTitle } from "../../lib/useDocumentTitle";
import { Logo } from "../../components/Logo";
import { Alert, Field, Loading, Spinner } from "../../components/ui";

export default function Login() {
  useDocumentTitle("Admin — kirish");
  const { admin, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const from = (location.state as { from?: string } | null)?.from;
  const target = from && from.startsWith("/admin") && from !== "/admin/login" ? from : "/admin";

  if (loading) return <Loading />;
  if (admin) return <Navigate to={target} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!email.trim() || !password) {
      setError("Email va parolni kiriting");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await login(email.trim(), password);
      navigate(target, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <Link to="/"><Logo /></Link>
        <h1>Boshqaruv paneliga kirish</h1>
        <p>Faqat vakolatli xodimlar uchun</p>
        <form className="form" onSubmit={onSubmit} noValidate>
          {error && <Alert kind="error">{error}</Alert>}
          <Field label="Email">
            {(p) => <input {...p} className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />}
          </Field>
          <Field label="Parol">
            {(p) => (
              <div className="password-wrap">
                <input {...p} className="input" type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Parolni yashirish" : "Parolni ko'rsatish"}>
                  {show ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            )}
          </Field>
          <button type="submit" className="btn btn--navy btn--block" disabled={busy}>
            {busy ? <Spinner /> : <LogIn size={18} />} Kirish
          </button>
        </form>
      </div>
    </div>
  );
}
