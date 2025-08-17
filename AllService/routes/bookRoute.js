import express from 'express';
import { addBook, removeBook, updateBook, viewBook, searchBooks, checkBookExists, checkBookAvailability, updateBookAvailability, retrievePopularBooks } from '../controllers/bookController.js';


const router = express.Router();

// Define specific routes
router.get('/', searchBooks);
router.post('/', addBook);

// state routes
router.get('/popular', retrievePopularBooks);

// inter-server routes
router.get('/isExists/:id', checkBookExists);
router.get('/isBookAvailable/:id', checkBookAvailability);
router.patch('/updateAvailableCopies/:id', updateBookAvailability);

// Generic ID routes
router.get('/:id', viewBook);
router.patch('/:id', updateBook); 
router.delete('/:id', removeBook);

export default router;