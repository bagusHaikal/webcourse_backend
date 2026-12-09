const { query } = require('../../db');
const { ApiError } = require('../../middleware/error');

async function getCoursesList({ category, search, page, limit }) {
  const conditions = ['c.is_published = TRUE'];
  const params = [];
  let paramIdx = 1;

  if (category) {
    conditions.push(`c.category = $${paramIdx++}`);
    params.push(category);
  }

  if (search) {
    conditions.push(`(c.title ILIKE $${paramIdx} OR c.short_desc ILIKE $${paramIdx})`);
    params.push(`%${search}%`);
  }

  const whereClause = conditions.join(' AND ');

  // Count total
  const countResult = await query(
    `SELECT COUNT(*) FROM courses c WHERE ${whereClause}`,
    params
  );
  const total = Number(countResult.rows[0].count);

  // Get paginated results
  const pageNum = Number(page) || 1;
  const limitNum = Number(limit) || 20;
  const offset = (pageNum - 1) * limitNum;
  
  // Create a new params array with only the WHERE clause params for the count query
  const countParams = [...params];
  
  // Add LIMIT and OFFSET to the params array for the main query
  params.push(limitNum);
  params.push(offset);

  const { rows } = await query(
    `SELECT 
       c.id, c.slug, c.title, c.short_desc, c.category, c.course_type,
       c.price_original, c.price_discount, c.thumbnail_url,
       COALESCE(lesson_counts.lessons_count, 0) as lessons_count
     FROM courses c
     LEFT JOIN (
       SELECT cm.course_id, COUNT(cl.id) as lessons_count
       FROM course_modules cm
       JOIN course_lessons cl ON cl.module_id = cm.id
       GROUP BY cm.course_id
     ) lesson_counts ON lesson_counts.course_id = c.id
     WHERE ${whereClause}
     GROUP BY c.id, lesson_counts.lessons_count
     ORDER BY c.published_at DESC NULLS LAST, c.created_at DESC
     LIMIT \$${params.length - 1} OFFSET \$${params.length}`,
    params
  );

  const data = rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    title: r.title,
    desc: r.short_desc,
    category: r.category,
    type: r.course_type,
    priceOriginal: r.price_original,
    priceDiscount: r.price_discount,
    price: r.price_discount,
    lessons: Number(r.lessons_count),
    image: r.thumbnail_url,
  }));

  return {
    data,
    meta: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
  };
}

async function getCourseBySlug(slug, userId = null) {
  const courseResult = await query(
    `SELECT 
       c.*, u.name as instructor_name, u.avatar_url as instructor_avatar, u.bio as instructor_bio
     FROM courses c
     LEFT JOIN users u ON u.id = c.instructor_id
     WHERE c.slug = $1 AND c.is_published = TRUE`,
    [slug]
  );

  if (courseResult.rows.length === 0) {
    throw new ApiError(404, 'COURSE_NOT_FOUND', 'Kursus tidak ditemukan');
  }

  const course = courseResult.rows[0];

  // Get modules with lessons
  const modulesResult = await query(
    `SELECT 
       cm.id, cm.title, cm.sort_order,
       json_agg(
         json_build_object(
           'id', cl.id,
           'title', cl.title,
           'duration_minutes', cl.duration_minutes,
           'is_free_preview', cl.is_free_preview,
           'sort_order', cl.sort_order
         ) ORDER BY cl.sort_order
       ) as lessons
     FROM course_modules cm
     LEFT JOIN course_lessons cl ON cl.module_id = cm.id
     WHERE cm.course_id = $1
     GROUP BY cm.id
     ORDER BY cm.sort_order`,
    [course.id]
  );

  // Check enrollment if userId provided
  let isEnrolled = false;
  if (userId) {
    const enrollResult = await query(
      `SELECT 1 FROM enrollments WHERE user_id = $1 AND course_id = $2 AND status = 'active'`,
      [userId, course.id]
    );
    isEnrolled = enrollResult.rows.length > 0;
  }

  const isInstructor = userId && course.instructor_id === userId;
  const canAccess = isEnrolled || isInstructor || course.course_type === 'Satuan';

  const curriculum = modulesResult.rows.map((m) => ({
    id: m.id,
    title: m.title,
    lessons: (m.lessons[0]?.id ? m.lessons : []).map((l) => ({
      id: l.id,
      title: l.title,
      duration: `${l.duration_minutes} Minutes`,
      is_free_preview: l.is_free_preview,
    })),
  }));

  const totalLessons = curriculum.reduce((sum, m) => sum + m.lessons.length, 0);

  return {
    id: course.id,
    slug: course.slug,
    title: course.title,
    desc: course.short_desc,
    category: course.category,
    type: course.course_type,
    priceOriginal: course.price_original,
    priceDiscount: course.price_discount,
    price: course.price_discount,
    lessons: totalLessons,
    image: course.thumbnail_url,
    instructor: {
      name: course.instructor_name,
      avatar_url: course.instructor_avatar,
      bio: course.instructor_bio,
    },
    overview: course.overview,
    learnings: course.learnings,
    facts: course.facts,
    meta: {
      type: course.course_type,
      lessons: totalLessons,
      language: course.language,
    },
    curriculum,
    curriculumSummary: {
      sections: curriculum.length,
      lessons: totalLessons,
      duration: 'Lifetime',
    },
    canAccess,
    isEnrolled,
  };
}

async function getCurriculum(courseId, userId, userRole) {
  const courseResult = await query(
    `SELECT id, instructor_id FROM courses WHERE id = $1`,
    [courseId]
  );

  if (courseResult.rows.length === 0) {
    throw new ApiError(404, 'COURSE_NOT_FOUND', 'Kursus tidak ditemukan');
  }

  const course = courseResult.rows[0];
  const isInstructor = userId && course.instructor_id === userId;
  const isAdmin = userRole === 'admin';

  if (!isInstructor && !isAdmin) {
    const enrollResult = await query(
      `SELECT 1 FROM enrollments WHERE user_id = $1 AND course_id = $2 AND status = 'active'`,
      [userId, courseId]
    );
    if (enrollResult.rows.length === 0) {
      throw new ApiError(403, 'NOT_ENROLLED', 'Anda tidak terdaftar di kursus ini');
    }
  }

  const modulesResult = await query(
    `SELECT 
       cm.id, cm.title, cm.order_index,
       json_agg(
         json_build_object(
           'id', cl.id,
           'title', cl.title,
           'duration_minutes', cl.duration_minutes,
           'is_free_preview', cl.is_free_preview,
           'order_index', cl.order_index
         ) ORDER BY cl.order_index
       ) as lessons
     FROM course_modules cm
     LEFT JOIN course_lessons cl ON cl.module_id = cm.id
     WHERE cm.course_id = $1
     GROUP BY cm.id
     ORDER BY cm.order_index`,
    [courseId]
  );

  return modulesResult.rows.map((m) => ({
    id: m.id,
    title: m.title,
    lessons: (m.lessons[0]?.id ? m.lessons : []).map((l) => ({
      id: l.id,
      title: l.title,
      duration_minutes: l.duration_minutes,
      is_free_preview: l.is_free_preview,
    })),
  }));
}

module.exports = {
  getCoursesList,
  getCourseBySlug,
  getCurriculum,
};