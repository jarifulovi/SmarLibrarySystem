import express from 'express';
import { addBook, removeBook, retrieveBookStats, retrievePopularBooks, updateBook, viewBook, searchBooks, checkBookExists, checkBookAvailability, updateBookAvailability } from '../controllers/bookController.js';


const router = express.Router();


router.post('/', addBook);
// state routes
router.get('/stats/total', retrieveBookStats);
router.get('/popular', retrievePopularBooks);
// inter-server routes
router.get('/isExists/:id', checkBookExists);
router.get('/:id/isAvailable', checkBookAvailability);
router.patch('/:id/availability', updateBookAvailability);
// CRUD routes
router.patch('/:id', updateBook); 
router.delete('/:id', removeBook);
router.get('/', searchBooks);
router.get('/:id', viewBook);

export default router;