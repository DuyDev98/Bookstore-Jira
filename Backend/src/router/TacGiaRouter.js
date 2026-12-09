// router/tacgia.router.js
import express from 'express';
import * as tacgiaController from '../controller/TacGiaController.js';
import { verifyToken, requireAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public
router.get('/', tacgiaController.getAllAuthors);
router.get('/:id', tacgiaController.getAuthorById);

// Admin only
router.post('/', verifyToken, requireAdmin, tacgiaController.addAuthor);
router.put('/:id', verifyToken, requireAdmin, tacgiaController.updateAuthor);
router.delete('/:id', verifyToken, requireAdmin, tacgiaController.deleteAuthor);

export default router;
