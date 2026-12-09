const express = require('express');
const router = express.Router();
const { validate } = require('../../middleware/validate');
const { listQuerySchema, slugParamSchema } = require('./schema');
const coursesService = require('./service');
const { requireAuth } = require('../../middleware/auth');

router.get(
  '/',
  validate(listQuerySchema),
  async (req, res, next) => {
    try {
      const { category, search, page, limit } = req.query;
      const result = await coursesService.getCoursesList({ category, search, page, limit });
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:slug',
  validate(slugParamSchema),
  async (req, res, next) => {
    try {
      const userId = req.user?.id || null;
      const course = await coursesService.getCourseBySlug(req.params.slug, userId);
      res.json({ data: course });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:courseId/curriculum',
  requireAuth,
  async (req, res, next) => {
    try {
      const curriculum = await coursesService.getCurriculum(
        req.params.courseId,
        req.user.id,
        req.user.role
      );
      res.json({ data: curriculum });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;