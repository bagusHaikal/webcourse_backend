const express = require('express');
const router = express.Router();
const { validate } = require('../../middleware/validate');
const { courseIdParamSchema, addToCartSchema } = require('./schema');
const cartService = require('./service');
const { requireAuth } = require('../../middleware/auth');

// All cart routes require authentication
router.use(requireAuth);

router.get(
  '/',
  async (req, res, next) => {
    try {
      const cart = await cartService.getCart(req.user.id);
      res.json({ data: cart, meta: null });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/',
  validate(addToCartSchema),
  async (req, res, next) => {
    try {
      const { courseId } = req.body;
      const result = await cartService.addToCart(req.user.id, courseId);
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
      const result = await cartService.removeFromCart(req.user.id, req.params.courseId);
      res.json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;