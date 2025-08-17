import mongoose from "mongoose";


import Loan from "../models/loanModel.js";
import { callService } from "../utils/serviceCaller.js";


export const issueBook = async (req, res) => {

    try {
        const { user_id, book_id, due_date } = req.body;

        // Check if the user is valid
        const userCheck = await callService({
            method: 'get',
            url: `${process.env.USER_SERVICE_URL}/api/users/${user_id}`
        });

        if (!userCheck.success) {
            return res.status(404).json({
                success: false,
                message: 'User not found or unavailable'
            });
        }
        // check book availability
        let bookCheck;
        try {
            bookCheck = await callService({
                method: 'get',
                url: `${process.env.BOOK_SERVICE_URL}/api/books/${book_id}/isAvailable`
            });

        } catch (err) {
            return res.status(503).json({
                success: false,
                message: 'Error communicating with Book Service'
            });
        }
        if (!bookCheck.success) {
            return res.status(404).json({
                success: false,
                message: bookCheck.message || 'Book service unavailable'
            });
        }


        // Create new loan record
        const newLoan = new Loan({
            user_id,
            book_id,
            issue_date: new Date(),
            due_date: new Date(due_date),
            status: 'ACTIVE',
            original_due_date: new Date(due_date),
        });

        // Save to database
        const savedLoan = await newLoan.save();

        // Update book's available copies after saving the loan
        let bookUpdate;
        try {
            bookUpdate = await callService({
                method: 'patch',
                url: `${process.env.BOOK_SERVICE_URL}/api/books/${book_id}/availability`,
                data: {
                    increment: -1
                }
            });
        } catch (err) {
            return res.status(500).json({
                success: false,
                message: bookUpdate.message || 'Failed to update book availability'
            });
        }

        // Format response
        const response = {
            id: savedLoan._id.toString(),
            user_id: savedLoan.user_id,
            book_id: savedLoan.book_id,
            issue_date: savedLoan.issue_date.toISOString(),
            due_date: savedLoan.due_date.toISOString(),
            status: savedLoan.status
        };

        return res.status(201).json({
            success: true,
            data: response
        });

    } catch (error) {
        console.error('Error issuing book:', error);
        return res.status(500).json({ 
            success: false,
            message: 'Internal server error',
            error: error.message 
        });
    }
};


export const returnBorrowedBook = async (req, res) => {
    try {
        const { loan_id } = req.body;

        const loan = await Loan.findOne({
            _id: loan_id,
            status: { $in: ['ACTIVE'] }
        });

        if (!loan) {
            return res.status(404).json({ 
                success: false, message: 'Active loan not found' 
            });
        }

        const book_id = loan.book_id;
        const now = new Date();
        loan.return_date = now;
        loan.status = 'RETURNED';
        
        await loan.save();
        // Update book's available copies after saving the loan
        try {
            await callService({
                method: 'patch',
                url: `${process.env.BOOK_SERVICE_URL}/api/books/${book_id}/availability`,
                data: {
                    increment: 1
                }
            });

        } catch (err) {
            return res.status(500).json({
                success: false,
                message: 'Failed to update book availability'
            });
        }

        const data = {
            id: loan._id.toString(),
            user_id: loan.user_id,
            book_id: loan.book_id,
            issue_date: loan.issue_date.toISOString(),
            due_date: loan.due_date.toISOString(),
            return_date: now.toISOString(),
            status: 'RETURNED'
        }

        return res.status(200).json({
            success: true,
            message: 'Book returned successfully',
            data: data  
        });

    } catch (error) {
        console.error('Error returning book:', error);
        return res.status(500).json({ 
            success: false,
            message: 'Internal server error' 
        });
    }
};



export const viewLoan = async (req, res) => {
    try {
        const loanId = req.params.id;
        const loan = await Loan.findById(loanId).lean();
        if (!loan) {
            return res.status(404).json({ success: false, message: 'Loan not found' });
        }
        // Fetch user details
        const resp = await callService({
                method: 'get',
                url: `${process.env.USER_SERVICE_URL}/api/users/${loan.user_id}`
            })
            .catch(() => null);
        
        if (!resp) {
            return res.status(503).json({ success: false, message: 'User service unavailable' });
        }
        if(!resp.success) {
            return res.status(404).json({ success: false, message: resp.message || 'User not found' });
        }
        const userDetails = resp.data;

        // Fetch book details
        const bookDetails = await callService({
            method: 'get',
            url: `${process.env.BOOK_SERVICE_URL}/api/books/${loan.book_id}`
        })
        .catch(() => null);

        const response = {
            id: loan._id.toString(),
            user: {
                id: userDetails._id,
                name: userDetails.name,
                email: userDetails.email
            },
            book: bookDetails && bookDetails.data ? {
                id: bookDetails.data._id,
                title: bookDetails.data.title,
                author: bookDetails.data.author
            } : null,
            issue_date: loan.issue_date.toISOString(),
            due_date: loan.due_date.toISOString(),
            return_date: loan.return_date ? loan.return_date.toISOString() : null,
            status: loan.status
        };
        return res.status(200).json({ success: true, data: response });
    } catch (error) {
        console.error('Error fetching loan:', error);
        return res.status(503).json({ success: false, message: 'Internal server error' });
    }
};


export const viewLoansOfUser = async (req, res) => {
    
    try {
        const userId = req.params.id;

        const loans = await Loan.find({ user_id: new mongoose.Types.ObjectId(userId) }).lean();

        if (!loans.length) {
            return res.status(404).json({ success: true, message: 'No loans found' });
        }

        // Fetch book details for each loan
        const bookDetails = await Promise.all(
            loans.map(loan =>
                callService({
                    method: 'get',
                    url: `${process.env.BOOK_SERVICE_URL}/api/books/${loan.book_id}`
                })
                    .then(resp => resp.data)
                    .catch(() => null)
            )
        );

        const response = loans.map((loan, idx) => ({
            id: loan._id.toString(),
            book: bookDetails[idx] && bookDetails[idx].data ? {
                id: bookDetails[idx].data._id,
                title: bookDetails[idx].data.title,
                author: bookDetails[idx].data.author
            } : null,
            issue_date: loan.issue_date.toISOString(),
            due_date: loan.due_date.toISOString(),
            return_date: loan.return_date?.toISOString() || null,
            status: loan.status
        }));

        const data = {
            loans: response,
            total: response.length,
        }

        return res.status(200).json({ success: true, data: data });

    } catch (error) {
        console.error('Error:', error);
        return res.status(503).json({ success: false, message: 'Server error' });
    }
};

export const retrieveOverdueLoans = async (req, res) => {
    try {
        const now = new Date();
        const overdueLoans = await Loan.find({
            status: 'ACTIVE',
            due_date: { $lt: now },
            return_date: null
        }).lean();

        if (!overdueLoans.length) {
            return res.status(404).json({ success: false, message: 'No overdue loans found.' });
        }

        // Fetch user and book details for each loan
        const userDetails = await Promise.all(
            overdueLoans.map(loan =>
                callService({
                    method: 'get',
                    url: `${process.env.USER_SERVICE_URL}/api/users/${loan.user_id}`
                })
                    .then(resp => resp.data.data)
                    .catch(() => null)
            )
        );

        const bookDetails = await Promise.all(
            overdueLoans.map(loan =>
                callService({
                    method: 'get',
                    url: `${process.env.BOOK_SERVICE_URL}/api/books/${loan.book_id}`
                })
                    .then(resp => resp.data)
                    .catch(() => null)
            )
        );

        const response = overdueLoans.map((loan, idx) => ({
            id: loan._id.toString(),
            user: userDetails[idx] ? {
                id: userDetails[idx]._id,
                name: userDetails[idx].name,
                email: userDetails[idx].email
            } : null,
            book: bookDetails[idx] && bookDetails[idx].data ? {
                id: bookDetails[idx].data._id,
                title: bookDetails[idx].data.title,
                author: bookDetails[idx].data.author
            } : null,
            issue_date: loan.issue_date.toISOString(),
            due_date: loan.due_date.toISOString(),
            days_overdue: Math.floor((now - new Date(loan.due_date)) / (1000 * 60 * 60 * 24))
        }));

        return res.status(200).json({ success: true, data: response });

    } catch (error) {
        console.error('Error fetching overdue loans:', error);
        return res.status(500).json({ success: false, message: 'Internal server error' });
    }
};

export const extendDueDate = async (req, res) => {
    try {
        const { id } = req.params;
        const { extension_days } = req.body;

        const loan = await Loan.findById(id);
        if (!loan) {
            return res.status(404).json({ success: false, message: 'Loan not found' });
        }

        // Check if loan can be extended
        if (loan.status !== 'ACTIVE') {
            return res.status(400).json({ success: false, message: 'Only active loans can be extended' });
        }

        // Calculate new due date
        const extensionDays = parseInt(extension_days);
        const currentDueDate = loan.extended_due_date || loan.due_date;
        const newDueDate = new Date(currentDueDate);
        newDueDate.setDate(newDueDate.getDate() + extensionDays);

        // Update loan
        loan.extended_due_date = newDueDate;
        loan.extensions_count += 1;

        const updatedLoan = await loan.save();

        // Format response
        const response = {
            id: updatedLoan._id.toString(),
            user_id: updatedLoan.user_id.toString(),
            book_id: updatedLoan.book_id.toString(),
            issue_date: updatedLoan.issue_date.toISOString(),
            due_date: updatedLoan.due_date.toISOString(),
            extended_due_date: updatedLoan.extended_due_date ? updatedLoan.extended_due_date.toISOString() : null,
            status: updatedLoan.status,
            extensions_count: updatedLoan.extensions_count
        };

        return res.status(200).json({ success: true, message: 'Due date extended successfully', data: response });

    } catch (error) {
        console.error('Error extending due date:', error);
        return res.status(500).json({ success: false, message: 'Internal server error' });
    }
};

// state related functions

export const getSystemOverview = async (req, res) => {
  try {
    // Get total users from User Service
    let totalUsers = 0;
    try {
      const userStats = await callService({
        method: 'get',
        url: `${process.env.USER_SERVICE_URL}/api/users/stats/total`
      });
      
      if (userStats && userStats.success) {
        totalUsers = userStats.data.total_users;
      }
    } catch (error) {
      console.error("Error fetching user stats:", error.message);
    }

    // Get book statistics from Book Service
    let totalBooks = 0;
    let booksAvailable = 0;
    try {
      const bookStats = await callService({
        method: 'get',
        url: `${process.env.BOOK_SERVICE_URL}/api/books/stats/total`
      });
      
      if (bookStats && bookStats.success) {
        totalBooks = bookStats.data.total_book_titles;
        booksAvailable = bookStats.data.total_available;
      }
    } catch (error) {
      console.error("Error fetching book stats:", error.message);
    }
    
    // Get active loans count
    const activeLoans = await Loan.countDocuments({ status: 'ACTIVE' });
    
    // Calculate overdue loans - active loans with due_date < now
    const now = new Date();
    const overdueLoans = await Loan.countDocuments({
      status: 'ACTIVE',
      due_date: { $lt: now }
    });
    
    // Calculate loans and returns made today
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const loansToday = await Loan.countDocuments({
      issue_date: { $gte: today, $lt: tomorrow }
    });
    
    const returnsToday = await Loan.countDocuments({
      return_date: { $gte: today, $lt: tomorrow }
    });
    
    const response = {
      total_books: totalBooks,
      total_users: totalUsers,
      books_available: booksAvailable,
      books_borrowed: activeLoans,
      overdue_loans: overdueLoans,
      loans_today: loansToday,
      returns_today: returnsToday
    };
    
    return res.status(200).json({
      success: true,
      data: response
    });
    
  } catch (error) {
    console.error("Error generating system overview:", error.message);
    return res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};

export const mostBorrowedBooks = async (req, res) => {
  try {
    const topBooks = await Loan.aggregate([
      {
        $group: {
          _id: "$book_id",
          borrow_count: { $sum: 1 }
        }
      },
      { $sort: { borrow_count: -1 } },
      { $limit: 10 }
    ]);

    if (!topBooks.length) {
      return res.status(404).json({
        success: false,
        message: "No loan records found."
      });
    }

    return res.status(200).json({
      success: true,
      data: topBooks.map(book => ({
        book_id: book._id,
        borrow_count: book.borrow_count
      }))
    });

  } catch (error) {
    console.error("Error fetching most borrowed books:", error.message);
    return res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};



export const topBorrowedUsers = async (req, res) => {
  try {
    const topUsers = await Loan.aggregate([
      {
        $group: {
          _id: "$user_id",
          books_borrowed: { $sum: 1 },
          current_borrows: {
            $sum: { $cond: [{ $eq: ["$status", "ACTIVE"] }, 1, 0] }
          }
        }
      },
      { $sort: { books_borrowed: -1 } },
      { $limit: 10 }
    ]);

    if (!topUsers.length) {
      return res.status(404).json({
        success: false,
        message: "No loan records found."
      });
    }

    return res.status(200).json({
      success: true,
      data: topUsers.map(user => ({
        user_id: user._id,
        books_borrowed: user.books_borrowed,
        current_borrows: user.current_borrows
      }))
    });

  } catch (error) {
    console.error("Error fetching top borrowed users:", error.message);
    return res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};
