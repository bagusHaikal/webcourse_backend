// Seed 4 kursus dari `website_course/src/data/courses.js` + `courseDetails.js`.
// Idempoten: aman dijalankan berulang (ON CONFLICT DO NOTHING + cek modul).
const bcrypt = require('bcryptjs');
const { pool } = require('../src/db');

const SEED_PASSWORD = 'Password123!';

const instructors = [
  { name: 'Hafara Putri Fardyan Awalza', email: 'hafara@infinitelearning.local' },
  { name: 'Belgis Anggita', email: 'belgis@infinitelearning.local' },
  { name: 'Luqyana', email: 'luqyana@infinitelearning.local' },
  { name: 'Arifian Saputra', email: 'arifian@infinitelearning.local' },
];

const courses = [
  {
    slug: 'professional-portfolio',
    title: 'Build Your First Professional Portfolio (Even If You Have 0 Experience)',
    short_desc: 'Banyak orang merasa minder bikin portofolio karena belum...',
    category: 'Non Technical',
    course_type: 'Satuan',
    language: 'Indonesia',
    price_original: 249000,
    price_discount: 59000,
    instructor: 'hafara@infinitelearning.local',
    overview: [
      'Banyak orang merasa minder bikin portofolio karena belum punya pengalaman kerja. Padahal, portofolio bukan hanya tentang hasil akhir yang sempurna, tapi tentang cara kamu berpikir dan menyelesaikan masalah.',
      'Di kelas ini, kita akan belajar langkah demi langkah: memilih proyek yang tepat, merangkainya jadi sebuah cerita, hingga mendesain tampilannya secara profesional dengan tools sederhana. Semua prosesnya dibuat ringan, bisa diikuti siapa saja, bahkan kalau kamu benar-benar mulai dari nol.',
      'Tujuannya sederhana: membantu kamu punya portofolio yang kuat, jujur, dan berdampak, yang bisa menyampaikan kemampuanmu secara jelas kepada perekrut, tanpa harus menunggu "pengalaman kerja dulu."',
    ],
    learnings: [
      'Memahami tujuan, fungsi, dan struktur fundamental dari sebuah portofolio profesional.',
      'Merancang tata letak (layout) portofolio yang jelas dan relevan dengan tujuan karir kita.',
      'Mengurasi dan menyajikan proyek secara strategis untuk menunjukkan nilai unik serta perkembangan keahlian.',
      'Membangun narasi yang menarik (storytelling) melalui kombinasi visual dan refleksi pribadi pada setiap proyek.',
      'Menggunakan berbagai tools sederhana untuk membuat dan membagikan portofolio secara online dengan efektif.',
    ],
    modules: [
      { title: 'A Portfolio is More Than Just a Project Dump', lessons: [{ title: 'Part 1', minutes: 18 }] },
      { title: 'Structure it Like a Story, Not a Catalog', lessons: [{ title: 'Part 1', minutes: 18 }] },
      { title: 'Choosing the Right Projects', lessons: [{ title: 'Part 1', minutes: 19 }] },
      { title: 'Tools & Visuals: Keep It Clean and Consistent', lessons: [{ title: 'Part 1', minutes: 8 }] },
      { title: 'Take a Learn from Professional', lessons: [] },
    ],
  },
  {
    slug: 'data-driven',
    title: 'Data Driven Decision Making With AI Assistance',
    short_desc: 'Untuk mengasah keahlian kita, modul ini tidak hanya...',
    category: 'Technical',
    course_type: 'Satuan',
    language: 'Indonesia',
    price_original: 299000,
    price_discount: 69000,
    instructor: 'belgis@infinitelearning.local',
    overview: [
      'Untuk mengasah keahlian kita, modul ini tidak hanya berisi teori tetapi juga aktivitas praktik. Kita akan diajak mengikuti Live Poll dan Short Quiz untuk memperdalam pemahaman.',
      'Aktivitas utamanya adalah Simulasi Interaktif, di mana kita akan menganalisis dataset penjualan secara manual lalu membandingkannya dengan hasil analisis menggunakan tools AI seperti ChatGPT.',
      'Sebagai puncaknya, kita akan mengerjakan Assignment untuk menganalisis dataset dari awal hingga akhir menggunakan AI dan menyusunnya dalam laporan profesional. Seluruh file yang dibutuhkan, seperti dataset dan template laporan, sudah kami siapkan.',
    ],
    learnings: [
      'Memahami peran data dalam pengambilan keputusan yang objektif.',
      'Mengidentifikasi tipe data yang relevan untuk pengambilan keputusan.',
      'Menjelaskan bagaimana AI dapat membantu analisis data, bukan menggantikan analis.',
      'Mengembangkan kemampuan membaca insight dari data dengan bantuan tools AI.',
      'Mengenali batasan AI dan pentingnya validasi oleh manusia.',
    ],
    modules: [
      {
        title: 'Making Smart Decisions with Data and AI',
        lessons: [
          { title: 'Assumptions vs Data-Driven Decisions', minutes: 8 },
          { title: 'Technical: Predicting Car Prices Using the Random Forest Algorithm', minutes: 17 },
        ],
      },
    ],
  },
  {
    slug: 'english-for-industrial',
    title: 'English For Industrial Job Applications : Stand Out & Get Hired',
    short_desc: 'This class focuses on the English required for...',
    category: 'Non Technical',
    course_type: 'Paketan',
    language: 'English',
    price_original: 299000,
    price_discount: 69000,
    instructor: 'luqyana@infinitelearning.local',
    overview: [
      'This class focuses on the English required for job applications in the industrial sector, where technical precision and professional delivery are key. We will be guided to craft an industry-standard CV and a persuasive cover letter, with a focus on the correct format, tone, and phrasing to avoid common mistakes.',
      'Next, we will master the interview session by applying the STAR and CARL methods to turn our experience into a compelling story. Finally, we will perfect your professional communication skills for email and LinkedIn, ensuring us to leave a strong impression at every opportunity. This entire program is designed to give us a complete edge to win the job competition and secure our dream position.',
    ],
    learnings: [
      'Write a professional CV and Cover Letter in English.',
      'Prepare job interview answers in English.',
      'Master professional expressions and vocabulary for the industrial world.',
      'Train communication skills in job application settings (email, LinkedIn message, interview).',
    ],
    modules: [
      {
        title: 'Crafting Your Winning CV & Cover Letter',
        lessons: [
          { title: 'Get to Know Yourself, Resume vs Portfolio, Tips for Writing CV in English', minutes: 10 },
          { title: 'How to construct your CV?, Relevant Keywords, Measurable Result', minutes: 8 },
          { title: 'Cover Letter, Good vs Bad Cover Letter Template, Individual Challenge', minutes: 8 },
        ],
      },
      {
        title: 'Ace the Interview: Speak Like a Pro',
        lessons: [
          { title: 'Prepare for a Job Interview, STAR Technique, Tell Me about Yourself', minutes: 4 },
          { title: 'Why are You a Good Fit for This Role? What are Your Strength? How You Handle Difficult Situation?', minutes: 7 },
        ],
      },
      {
        title: 'Professional Communication: Email & LinkedIn Messaging',
        lessons: [{ title: 'Professional Communication: Email & LinkedIn Messaging', minutes: 5 }],
      },
    ],
  },
  {
    slug: 'excel-made-easy',
    title: 'Excel Made Easy',
    short_desc: 'Pernah nggak sih, dapet data mentah yang berantakan...',
    category: 'Technical',
    course_type: 'Satuan',
    language: 'Indonesia',
    price_original: 199000,
    price_discount: 49000,
    instructor: 'arifian@infinitelearning.local',
    overview: [
      'Pernah nggak sih, dapet data mentah yang berantakan banget sampai bingung harus mulai dari mana?',
      'Nah, kelas ini dirancang supaya kamu bisa ngatasin itu dengan percaya diri. Kita bakal belajar bareng cara bersihin data, analisis pakai rumus penting & Pivot Table, lalu nyajiin hasilnya jadi laporan yang mudah dicerna.',
      'Hasil akhirnya? Kamu lebih produktif, kerjaan lebih rapi, dan data bisa benar-benar jadi dasar keputusan yang kuat.',
    ],
    learnings: [
      'Menggunakan fitur dasar Excel seperti formatting, sorting, filtering, dan tabel untuk mengelola data.',
      'Menerapkan rumus-rumus penting seperti SUM, AVERAGE, IF, VLOOKUP/XLOOKUP, dan COUNTIF.',
      'Membuat laporan sederhana yang informatif menggunakan grafik, chart, dan conditional formatting.',
      'Menggunakan Pivot Table untuk merangkum dan mengekstrak informasi penting.',
      'Meningkatkan efisiensi kerja dengan automasi sederhana seperti macro recorder.',
      'Memahami penerapan skill Excel dalam dunia kerja nyata.',
    ],
    modules: [
      {
        title: 'Boost Your Data Management Efficiency',
        lessons: [
          { title: 'Basic Excel Features', minutes: 16 },
          { title: 'Excel Formulas', minutes: 14 },
          { title: 'Introduction to Pivot Tables, Simple Excel Reports, and Excel Skills in the Workplace', minutes: 6 },
        ],
      },
    ],
  },
];

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const hash = await bcrypt.hash(SEED_PASSWORD, 10);
    for (const u of instructors) {
      await client.query(
        `INSERT INTO users (name, email, password_hash, role, is_verified)
         VALUES ($1, $2, $3, 'instructor', TRUE)
         ON CONFLICT (email) DO NOTHING`,
        [u.name, u.email, hash],
      );
    }

    for (const c of courses) {
      const { rows } = await client.query(
        `INSERT INTO courses
           (slug, title, short_desc, overview, learnings, category, course_type,
            language, price_original, price_discount, is_published, published_at,
            instructor_id)
         VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7, $8, $9, $10, TRUE, NOW(),
                 (SELECT id FROM users WHERE email = $11))
         ON CONFLICT (slug) DO NOTHING
         RETURNING id`,
        [
          c.slug, c.title, c.short_desc, JSON.stringify(c.overview),
          JSON.stringify(c.learnings), c.category, c.course_type, c.language,
          c.price_original, c.price_discount, c.instructor,
        ],
      );

      const courseId = rows[0]?.id
        ?? (await client.query('SELECT id FROM courses WHERE slug = $1', [c.slug])).rows[0].id;

      const { rows: existing } = await client.query(
        'SELECT 1 FROM course_modules WHERE course_id = $1 LIMIT 1',
        [courseId],
      );
      if (existing.length) continue;

      for (const [mi, m] of c.modules.entries()) {
        const { rows: modRows } = await client.query(
          `INSERT INTO course_modules (course_id, title, sort_order)
           VALUES ($1, $2, $3) RETURNING id`,
          [courseId, m.title, mi],
        );
        for (const [li, l] of m.lessons.entries()) {
          await client.query(
            `INSERT INTO course_lessons (module_id, title, duration_minutes, sort_order)
             VALUES ($1, $2, $3, $4)`,
            [modRows[0].id, l.title, l.minutes, li],
          );
        }
      }
    }

    await client.query('COMMIT');
    console.log(`[seed] ${instructors.length} instructor, ${courses.length} kursus.`);
    console.log(`[seed] password semua akun seed: ${SEED_PASSWORD}`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

seed()
  .then(() => pool.end())
  .catch((err) => {
    console.error('[seed] gagal:', err.message);
    pool.end();
    process.exit(1);
  });
