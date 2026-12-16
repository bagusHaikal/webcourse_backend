const express = require('express');
const authRouter = require('./modules/auth/routes');
const coursesRouter = require('./modules/courses/routes');
const cartRouter = require('./modules/cart/routes');
const wishlistRouter = require('./modules/wishlist/routes');

const router = express.Router();

router.get('/', (req, res) => {
  res.json({ data: { name: 'webcourse_backend', version: 1 }, meta: null });
});

router.use('/auth', authRouter);
router.use('/courses', coursesRouter);
router.use('/cart', cartRouter);
router.use('/wishlist', wishlistRouter);

module.exports = router;
