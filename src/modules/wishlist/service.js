const { query } = require('../../db');
const { ApiError } = require('../../middleware/error');

async function getWishlist(userId) {
  const { rows } = await query(
    `SELECT 
       w.course_id as "courseId",
       cr.title,
       cr.price_discount as price,
       cr.thumbnail_url as image,
       w.created_at as "addedAt"
     FROM wishlists w
     JOIN courses cr ON cr.id = w.course_id
     WHERE w.user_id = $1 AND cr.is_published = TRUE
     ORDER BY w.created_at DESC`,
    [userId]
  );

  return rows.map((r) => ({
    courseId: r.courseId,
    title: r.title,
    price: r.price,
    image: r.image,
    addedAt: r.addedAt,
  }));
}

async function addToWishlist(userId, courseId) {
  // Validate course exists and is published
  const courseResult = await query(
    `SELECT id FROM courses WHERE id = $1 AND is_published = TRUE`,
    [courseId]
  );

  if (courseResult.rows.length === 0) {
    throw new ApiError(404, 'COURSE_NOT_FOUND', 'Kursus tidak ditemukan atau belum dipublikasikan');
  }

  // Insert with ON CONFLICT DO NOTHING (idempotent)
  await query(
    `INSERT INTO wishlists (user_id, course_id) VALUES ($1, $2) ON CONFLICT (user_id, course_id) DO NOTHING`,
    [userId, courseId]
  );

  return { courseId };
}

async function removeFromWishlist(userId, courseId) {
  const result = await query(
    `DELETE FROM wishlists WHERE user_id = $1 AND course_id = $2`,
    [userId, courseId]
  );

  if (result.rowCount === 0) {
    throw new ApiError(404, 'WISHLIST_ITEM_NOT_FOUND', 'Item tidak ditemukan di wishlist');
  }

  return { message: 'Item berhasil dihapus dari wishlist' };
}

async function clearWishlist(userId) {
  await query(`DELETE FROM wishlists WHERE user_id = $1`, [userId]);
  return { message: 'Wishlist dikosongkan' };
}

async function getWishlistCount(userId) {
  const { rows } = await query(
    `SELECT COUNT(*) as count FROM wishlists WHERE user_id = $1`,
    [userId]
  );
  return Number(rows[0].count);
}

module.exports = {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
  clearWishlist,
  getWishlistCount,
};