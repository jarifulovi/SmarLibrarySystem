import mongoose from 'mongoose';

import Book from '../models/bookModel.js';
import Loan from '../models/loanModel.js';




export const retrieveSystemOverview = async (req, res) => {
    try {
        // Get current date boundaries
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        
        const todayEnd = new Date();
        todayEnd.setHours(23, 59, 59, 999);

        // Run all queries in parallel
        const [
            totalBooks,
            totalUsers,
            booksAvailable,
            activeLoans,
            overdueLoans,
            loansToday,
            returnsToday
        ] = await Promise.all([
            // Total books count
            Book.countDocuments(),
            
            // Total users count (assuming User model exists)
            mongoose.model('User').countDocuments(),
            
            // Available copies (sum of available_copies)
            Book.aggregate([
                { $group: { _id: null, total: { $sum: "$available_copies" } } }
            ]),
            
            // Currently borrowed books
            Loan.countDocuments({ status: 'ACTIVE' }),
            
            // Overdue loans
            Loan.countDocuments({ status: 'OVERDUE' }),
            
            // Loans created today
            Loan.countDocuments({ 
                issue_date: { $gte: todayStart, $lte: todayEnd } 
            }),
            
            // Returns processed today
            Loan.countDocuments({ 
                return_date: { $gte: todayStart, $lte: todayEnd } 
            })
        ]);

        // Prepare response
        const response = {
            total_books: totalBooks,
            total_users: totalUsers,
            books_available: booksAvailable[0]?.total || 0,
            books_borrowed: activeLoans,
            overdue_loans: overdueLoans,
            loans_today: loansToday,
            returns_today: returnsToday
        };

        return res.status(200).json(response);

    } catch (error) {
        console.error('Error fetching system overview:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};