import { SITE } from "../config";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { PageHero } from "../components/PageHero";

export default function Privacy() {
  useDocumentTitle("Maxfiylik siyosati");
  return (
    <>
      <PageHero title="Maxfiylik siyosati" lead="Shaxsiy ma'lumotlaringizni qanday yig'ishimiz, saqlashimiz va himoya qilishimiz haqida." />
      <section className="section">
        <div className="container prose">
          <h2>1. Umumiy qoidalar</h2>
          <p>
            Ushbu siyosat {SITE.name} (keyingi o'rinlarda — «Kompaniya») saytidan foydalanuvchilarning shaxsiy
            ma'lumotlarini qayta ishlash tartibini belgilaydi va O'zbekiston Respublikasining «Shaxsga doir
            ma'lumotlar to'g'risida»gi Qonuniga muvofiq ishlab chiqilgan.
          </p>
          <h2>2. Qanday ma'lumotlarni yig'amiz</h2>
          <ul>
            <li>Ism-familiya, telefon raqami va elektron pochta manzili;</li>
            <li>Ariza yoki xabarda siz ko'rsatgan masala mazmuni;</li>
            <li>Suiiste'mollarning oldini olish uchun texnik ma'lumotlar (IP-manzil).</li>
          </ul>
          <h2>3. Ma'lumotlardan foydalanish maqsadi</h2>
          <p>
            Ma'lumotlar faqat siz bilan bog'lanish, maslahat vaqtini kelishish va yuridik xizmat ko'rsatish
            maqsadida ishlatiladi. Biz ma'lumotlaringizni sotmaymiz va uchinchi shaxslarga bermaymiz, qonunda
            nazarda tutilgan hollar bundan mustasno.
          </p>
          <h2>4. Saqlash va himoya</h2>
          <p>
            Ma'lumotlar himoyalangan serverlarda shifrlangan aloqa (HTTPS) orqali uzatiladi va saqlanadi. Ularga
            faqat vakolatli xodimlar kirish huquqiga ega. Advokatlik siri qonun bilan himoyalangan.
          </p>
          <h2>5. Sizning huquqlaringiz</h2>
          <p>
            Siz istalgan vaqtda ma'lumotlaringizni ko'rish, tuzatish yoki o'chirishni so'rashingiz mumkin. Buning
            uchun <a href={`mailto:${SITE.email}`}>{SITE.email}</a> manziliga yozing yoki {SITE.phone} raqamiga
            qo'ng'iroq qiling.
          </p>
        </div>
      </section>
    </>
  );
}
