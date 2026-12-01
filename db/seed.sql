-- Boshlang'ich ma'lumotlar (faqat jadvallar bo'sh bo'lsa qo'shiladi — migrate.mjs tekshiradi)

INSERT INTO services (slug, title, summary, description, icon, price_from, sort_order) VALUES
('fuqarolik-huquqi', 'Fuqarolik huquqi',
 'Shartnomalar, mulk, meros va qarz bilan bog''liq nizolarda malakali yordam.',
 'Oldi-sotdi, ijara, qarz shartnomalarini tuzish va tekshirish, mulkiy nizolar, meros masalalari hamda zararni undirish bo''yicha sudgacha va sud jarayonida vakillik qilamiz.',
 'scale', 300000, 1),
('oila-huquqi', 'Oila huquqi',
 'Nikohni bekor qilish, aliment, mol-mulkni bo''lish va bolalar bilan bog''liq masalalar.',
 'Ajrim, aliment undirish, er-xotin umumiy mulkini taqsimlash, bolaning yashash joyini belgilash va vasiylik masalalarida maxfiy va ehtiyotkor yondashuv bilan yordam beramiz.',
 'heart-handshake', 250000, 2),
('biznes-huquqi', 'Biznes va korporativ huquq',
 'Kompaniya ochish, shartnomalar, korporativ nizolar va biznesni huquqiy qo''llab-quvvatlash.',
 'MChJ va YaTT ro''yxatdan o''tkazish, ta''sis hujjatlari, tijorat shartnomalari, kontragentlar bilan nizolar va doimiy abonent yuridik xizmati.',
 'briefcase', 500000, 3),
('mehnat-huquqi', 'Mehnat huquqi',
 'Noqonuniy ishdan bo''shatish, ish haqi qarzdorligi va mehnat shartnomalari.',
 'Xodimlar va ish beruvchilar uchun: mehnat shartnomalari, intizomiy jazolar, ishga tiklash, ish haqi va kompensatsiyalarni undirish bo''yicha maslahat va vakillik.',
 'users', 200000, 4),
('jinoyat-huquqi', 'Jinoyat ishlari bo''yicha himoya',
 'Tergov va sud jarayonida advokatlik himoyasi, jabrlanuvchi manfaatlarini himoya qilish.',
 'Tergovga qadar tekshiruv, dastlabki tergov va sud bosqichlarida himoya, shikoyatlar tayyorlash hamda jabrlanuvchilarga huquqiy yordam ko''rsatish.',
 'shield', 700000, 5),
('kochmas-mulk', 'Ko''chmas mulk',
 'Uy-joy oldi-sotdisi, kadastr, ro''yxatdan o''tkazish va qurilish bilan bog''liq masalalar.',
 'Bitimni huquqiy tekshirish (due diligence), kadastr hujjatlari, mulk huquqini ro''yxatdan o''tkazish, ulushli qurilish va ijaraga oid nizolarni hal qilish.',
 'building', 350000, 6)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO lawyers (full_name, position, specialization, experience_years, bio, sort_order) VALUES
('Aziz Karimov', 'Boshqaruvchi hamkor, advokat', 'Fuqarolik va biznes huquqi', 15,
 'Iqtisodiy sudlarda 300 dan ortiq ishda vakillik qilgan. Korporativ nizolar va investitsiya loyihalari bo''yicha mutaxassis.', 1),
('Dilnoza Rahimova', 'Katta yurist', 'Oila va meros huquqi', 10,
 'Oilaviy nizolarni muzokara yo''li bilan hal qilish tarafdori. Mediatsiya bo''yicha sertifikatga ega.', 2),
('Jasur Toshmatov', 'Advokat', 'Jinoyat ishlari bo''yicha himoya', 12,
 'Tergov va sud bosqichlarida himoya bo''yicha katta tajribaga ega. Oliy sud amaliyotini chuqur biladi.', 3),
('Malika Yusupova', 'Yurist', 'Mehnat va ko''chmas mulk huquqi', 7,
 'Ish beruvchilar va xodimlar o''rtasidagi nizolar, ko''chmas mulk bitimlarini huquqiy tekshirish bo''yicha mutaxassis.', 4);
