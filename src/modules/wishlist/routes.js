const express = require('express');
const router = express.Router();
const { validate } = require('../../middleware/validate');
const { courseIdParamSchema, addToWishlistSchema } = require('./schema');
const wishlistService = require('./service');
const { requireAuth } = require('../../middleware/auth');

// All wishlist routes require authentication
router.use(requireAuth);

router.get(
  '/',
  async (req, res, next) => {
    try {
      const wishlist = await wishlistService.getWishlist(req.user.id);
      res.json({ data: wishlist, meta: null });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/',
  validate(addToWishlistSchema),
  async (req, res, next) => {
    try {
      const { courseId } = req.body;
      const result = await wishlistService.addToWishlist(req.user.id, courseId);
      res.status(201).json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/:courseId',
  validate(courseIdParamSchema),
  async (req, res, next) => {
    try {
      const result = await wishlistService.removeFromWishlist(req.user.id, req.params.courseId);
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;