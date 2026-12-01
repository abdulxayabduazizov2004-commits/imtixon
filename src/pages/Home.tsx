import { Link } from "react-router-dom";
import {
  ArrowRight, BadgeCheck, Clock, FileSearch, Lock, MessageSquareText, Phone, Plus, ShieldCheck, Star, Wallet,
} from "lucide-react";
import { SITE } from "../config";
import { useLawyers, useServices } from "../lib/publicData";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { CardSkeletons, LawyerCard, ServiceCard } from "../components/Cards";
import { ErrorState } from "../components/ui";
import { ContactSection } from "../components/ContactSection";

const FEATURES = [
  { icon: BadgeCheck, title: "Tajribali mutaxassislar", text: "Jamoamizdagi har bir yurist kamida 7 yillik amaliy tajribaga ega." },
  { icon: Lock, title: "To'liq maxfiylik", text: "Advokatlik siri qonun bilan himoyalangan. Ma'lumotlaringiz uchinchi shaxslarga berilmaydi." },
  { icon: Wallet, title: "Shaffof narxlar", text: "Ish boshlanishidan oldin xizmat narxi va muddati yozma ravishda kelishiladi." },
  { icon: Clock, title: "Tezkor javob", text: "Arizangizni 1 ish soati ichida ko'rib chiqamiz va siz bilan bog'lanamiz." },
];

const STEPS = [
  { title: "Ariza qoldiring", text: "Saytdagi forma yoki telefon orqali qulay vaqtni tanlang." },
  { title: "Tasdiqlash", text: "Mutaxassisimiz siz bilan bog'lanib, uchrashuv vaqtini tasdiqlaydi." },
  { title: "Maslahat", text: "Vaziyatingizni tahlil qilamiz va aniq harakatlar rejasini taklif etamiz." },
  { title: "Natija", text: "Kerak bo'lsa, hujjatlar tayyorlab, sud va idoralarda manfaatingizni himoya qilamiz." },
];

const TESTIMONIALS = [
  { name: "Sardor M.", role: "Tadbirkor", text: "Kontragent bilan bo'lgan nizoda iqtisodiy sudda to'liq yutib chiqdik. Har bir bosqich haqida o'z vaqtida xabar berib turishdi." },
  { name: "Nilufar A.", role: "Mijoz", text: "Meros masalasida juda murakkab vaziyat edi. Dilnoza opa sabr bilan tushuntirib, ishni sudgacha olib bormasdan hal qilib berdilar." },
  { name: "Bekzod T.", role: "IT kompaniya rahbari", text: "Kompaniyamizni abonent xizmatiga uzatganmiz. Shartnomalar va xodimlar masalasida endi hech qanday tashvish yo'q." },
];

const FAQ = [
  { q: "Birinchi maslahat qancha turadi?", a: "Birlamchi maslahat narxi xizmat turiga bog'liq va xizmatlar sahifasida ko'rsatilgan. Agar keyinchalik bizga ishni topshirsangiz, maslahat summasi umumiy narxdan chegirib tashlanadi." },
  { q: "Onlayn maslahat olsam bo'ladimi?", a: "Ha. Ariza qoldirishda \"Onlayn\" formatini tanlang — Telegram, Zoom yoki Google Meet orqali video-maslahat o'tkazamiz." },
  { q: "Qanday hujjatlarni olib kelishim kerak?", a: "Shaxsingizni tasdiqlovchi hujjat va masalaga oid barcha hujjatlar (shartnomalar, qarorlar, yozishmalar). Aniq ro'yxatni ariza tasdiqlanganda yuboramiz." },
  { q: "Ma'lumotlarim maxfiy saqlanadimi?", a: "Albatta. Advokatlik siri qonun bilan himoyalangan, barcha ma'lumotlar xavfsiz serverlarda saqlanadi va uchinchi shaxslarga berilmaydi." },
  { q: "Arizam holatini qanday bilaman?", a: "Ariza yuborilgach sizga YM-XXXXXX ko'rinishidagi raqam beriladi. \"Ariza holati\" sahifasida raqam va telefoningizni kiritib, holatni tekshirishingiz mumkin." },
];

export default function Home() {
  useDocumentTitle();
  const services = useServices();
  const lawyers = useLawyers();
  const years = new Date().getFullYear() - SITE.foundedYear;

  return (
    <>
      <section className="hero">
        <div className="container">
          <div>
            <span className="eyebrow">{SITE.tagline}</span>
            <h1>
              Huquqlaringizni <em>professional</em> himoya qilamiz
            </h1>
            <p className="hero__lead">
              Fuqarolik, oilaviy, biznes va jinoyat ishlari bo'yicha tajribali yuristlar yordami. Vaziyatingizni
              tahlil qilamiz va eng samarali yechimni taklif etamiz.
            </p>
            <div className="hero__actions">
              <Link to="/maslahat" className="btn btn--gold">
                Maslahatga yozilish <ArrowRight size={18} />
              </Link>
              <a href={SITE.phoneHref} className="btn btn--ghost-light">
                <Phone size={18} /> {SITE.phone}
              </a>
            </div>
            <div className="hero__trust">
              <span><ShieldCheck size={18} /> Maxfiylik kafolati</span>
              <span><FileSearch size={18} /> Bepul dastlabki baholash</span>
            </div>
          </div>
          <div className="hero-card">
            <h3>Raqamlarda biz</h3>
            <div className="hero-stats">
              <div className="hero-stat"><strong>{years}+</strong><span>yillik tajriba</span></div>
              <div className="hero-stat"><strong>2 500+</strong><span>hal qilingan ishlar</span></div>
              <div className="hero-stat"><strong>94%</strong><span>ijobiy natija</span></div>
              <div className="hero-stat"><strong>1 soat</strong><span>ichida javob</span></div>
            </div>
            <div className="hero-card__foot">
              <span className="pulse" aria-hidden="true" />
              <span>Hozir onlaynmiz — <Link to="/maslahat">ariza qoldiring</Link></span>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="xizmatlar">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Xizmatlar</span>
            <h2>Qanday masalalarda yordam beramiz</h2>
            <p>Har bir yo'nalish bo'yicha tor ixtisoslashgan mutaxassislar ishlaydi.</p>
          </div>
          {services.error ? (
            <ErrorState message={services.error} onRetry={services.reload} />
          ) : (
            <div className="grid grid--3">
              {services.loading ? <CardSkeletons count={6} /> : services.data?.map((s) => <ServiceCard key={s.id} service={s} />)}
            </div>
          )}
        </div>
      </section>

      <section className="section section--navy">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Nega biz</span>
            <h2>Mijozlarimiz bizni nima uchun tanlaydi</h2>
            <p>Natijaga yo'naltirilgan yondashuv va har bir mijozga individual e'tibor.</p>
          </div>
          <div className="grid grid--2">
            {FEATURES.map((f) => (
              <div className="feature" key={f.title}>
                <div className="feature__icon"><f.icon size={22} /></div>
                <div>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--white">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Jarayon</span>
            <h2>Qanday ishlaymiz</h2>
            <p>Murojaatdan natijagacha — oddiy va tushunarli 4 qadam.</p>
          </div>
          <div className="grid grid--4 steps">
            {STEPS.map((s, i) => (
              <div className="step" key={s.title}>
                <div className="step__num">0{i + 1}</div>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Jamoa</span>
            <h2>Bizning yuristlar</h2>
            <p>Sizning ishingiz bilan tajribali va mas'uliyatli mutaxassislar shug'ullanadi.</p>
          </div>
          {lawyers.error ? (
            <ErrorState message={lawyers.error} onRetry={lawyers.reload} />
          ) : (
            <div className="grid grid--4">
              {lawyers.loading ? <CardSkeletons count={4} height={340} /> : lawyers.data?.slice(0, 4).map((l) => <LawyerCard key={l.id} lawyer={l} />)}
            </div>
          )}
          <div style={{ textAlign: "center", marginTop: 32 }}>
            <Link to="/jamoa" className="btn btn--outline">
              Butun jamoa <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      <section className="section section--white">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Fikrlar</span>
            <h2>Mijozlarimiz nima deydi</h2>
          </div>
          <div className="grid grid--3">
            {TESTIMONIALS.map((t) => (
              <figure className="card quote" key={t.name} style={{ margin: 0 }}>
                <div className="quote__stars" aria-label="5 yulduz">
                  {Array.from({ length: 5 }, (_, i) => <Star key={i} size={16} fill="currentColor" />)}
                </div>
                <blockquote style={{ margin: 0, flex: 1 }}><p>“{t.text}”</p></blockquote>
                <figcaption className="quote__author">
                  <span className="avatar">{t.name[0]}</span>
                  <span><strong>{t.name}</strong><span>{t.role}</span></span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="faq">
        <div className="container">
          <div className="section-head">
            <span className="eyebrow">Savollar</span>
            <h2>Ko'p so'raladigan savollar</h2>
          </div>
          <div className="faq">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}<Plus size={20} /></summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--white" style={{ paddingTop: 0, background: "transparent" }}>
        <div className="container">
          <div className="cta-band">
            <div>
              <h2>Huquqiy masalangiz bormi?</h2>
              <p>Bugunoq ariza qoldiring — mutaxassisimiz 1 soat ichida siz bilan bog'lanadi.</p>
            </div>
            <div className="cta-band__actions">
              <Link to="/maslahat" className="btn btn--gold">Maslahatga yozilish</Link>
              <Link to="/aloqa" className="btn btn--ghost-light"><MessageSquareText size={18} /> Savol berish</Link>
            </div>
          </div>
        </div>
      </section>

      <ContactSection />
    </>
  );
}
