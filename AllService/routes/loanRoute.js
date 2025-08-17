import express from 'express';
import { extendDueDate, issueBook, mostBorrowedBooks, retrieveOverdueLoans, returnBorrowedBook, topBorrowedUsers, viewLoansOfUser } from '../controllers/loanController.js';

const router = express.Router();


router.post('/', issueBook);
router.post('/returns', returnBorrowedBook);

// Specific routes with fixed paths
router.get('/overdue', retrieveOverdueLoans);
router.get('/stats/books/popular', mostBorrowedBooks);
router.get('/stats/users/active', topBorrowedUsers);

// Generic parameter routes
router.get('/:id', viewLoansOfUser);
router.patch('/:id/extend', extendDueDate);


export default router;

