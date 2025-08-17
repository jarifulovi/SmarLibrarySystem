import express from 'express';
import { extendDueDate, getSystemOverview, issueBook, mostBorrowedBooks, retrieveOverdueLoans, returnBorrowedBook, topBorrowedUsers, viewLoan, viewLoansOfUser } from '../controllers/loanController.js';

const router = express.Router();


router.post('/', issueBook);
router.post('/returns', returnBorrowedBook);
router.get('/overdue', retrieveOverdueLoans);
router.get('/user/:id', viewLoansOfUser);

// Stats routes
router.get('/stats/overview', getSystemOverview);

// inter-server routes
router.get('/mostBorrowedBooks', mostBorrowedBooks);
router.get('/topBorrowedUsers', topBorrowedUsers);


router.get('/:id', viewLoan);
router.patch('/:id/extend', extendDueDate);

export default router;

