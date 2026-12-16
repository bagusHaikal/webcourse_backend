const { query } = require('../../db');
const { ApiError } = require('../../middleware/error');

async function getCart(userId) {
  const { rows } = await query(
    `SELECT 
       c.course_id as "courseId",
       cr.title,
       cr.price_discount as price,
       cr.thumbnail_url as image,
       c.added_at as "addedAt"
     FROM cart_items c
     JOIN courses cr ON cr.id = c.course_id
     WHERE c.user_id = $1 AND cr.is_published = TRUE
     ORDER BY c.added_at DESC`,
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

async function addToCart(userId, courseId) {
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
    `INSERT INTO cart_items (user_id, course_id) VALUES ($1, $2) ON CONFLICT (user_id, course_id) DO NOTHING`,
    [userId, courseId]
  );

  return { courseId };
}

async function removeFromCart(userId, courseId) {
  const result = await query(
    `DELETE FROM cart_items WHERE user_id = $1 AND course_id = $2`,
    [userId, courseId]
  );

  if (result.rowCount === 0) {
    throw new ApiError(404, 'CART_ITEM_NOT_FOUND', 'Item tidak ditemukan di keranjang');
  }

  return { message: 'Item berhasil dihapus dari keranjang' };
}

async function clearCart(userId) {
  await query(`DELETE FROM cart_items WHERE user_id = $1`, [userId]);
  return { message: 'Keranjang dikosongkan' };
}

async function getCartCount(userId) {
  const { rows } = await query(
    `SELECT COUNT(*) as count FROM cart_items WHERE user_id = $1`,
    [userId]
  );
  return Number(rows[0].count);
}

module.exports = {
  getCart,
  addToCart,
  removeFromCart,
  clearCart,
  getCartCount,
};