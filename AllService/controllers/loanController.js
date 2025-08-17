import mongoose from "mongoose";
import axios from "axios";

import Loan from "../models/loanModel.js";
import User from "../models/userModel.js";
import Book from "../models/bookModel.js";
import { checkBookAvailability, updateBookAvailability } from "./bookController.js";
import { retrieveUserInfo } from "./userController.js";


export const issueBook = async (req, res) => {

    try {
        const { user_id, book_id, due_date } = req.body;

        // Validate required fields
        if (!user_id || !book_id || !due_date) {
            return res.status(400).json({ 
                success: false,
                message: 'Missing required fields: user_id, book_id, and due_date are required' 
            });
        }

        // Validate due_date is in the future
        const parsedDueDate = new Date(due_date);
        if (parsedDueDate <= new Date()) {
            return res.status(400).json({ 
                success: false,
                message: 'Due date must be in the future' 
            });
        }

        // Check if the book is already issued and active for this user
        const existingActiveLoan = await Loan.findOne({ 
            user_id, 
            book_id, 
            status: 'ACTIVE' 
        });

        if (existingActiveLoan) {
            return res.status(400).json({ 
                success: false,
                message: 'This book is already issued to the user and not yet returned' 
            });
        }

        // Check if the book is available using the book controller method
        const mockReq = { params: { id: book_id } };
        const mockRes = {
            status: function(code) {
                this.statusCode = code;
                return this;
            },
            json: function(data) {
                this.data = data;
                return this;
            }
        };

        await checkBookAvailability(mockReq, mockRes);
        
        if (!mockRes.data || !mockRes.data.success) {
            return res.status(404).json({
                success: false,
                message: 'Book not found or unavailable'
            });
        }
        
        // Create new loan record
        const newLoan = new Loan({
            user_id,
            book_id,
            issue_date: new Date(), // Current timestamp
            due_date: parsedDueDate,
            status: 'ACTIVE',
            original_due_date: parsedDueDate // Set initially same as due_date
        });

        // Save to database
        const savedLoan = await newLoan.save();

        // Update book's available copies after saving the loan using the book controller method
        const updateReq = { 
            params: { id: book_id },
            body: { increment: -1 }
        };
        const updateRes = {
            status: function(code) {
                this.statusCode = code;
                return this;
            },
            json: function(data) {
                this.data = data;
                return this;
            }
        };

        await updateBookAvailability(updateReq, updateRes);
        
        if (!updateRes.data || !updateRes.data.success) {
            return res.status(500).json({
                success: false,
                message: 'Failed to update book availability'
            });
        }

        // Format response to match your requirements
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

        if (!loan_id) {
            return res.status(400).json({ 
                success: false,
                message: 'loan_id is required' 
            });
        }

        const loan = await Loan.findOne({
            _id: loan_id,
            status: { $in: ['ACTIVE', 'OVERDUE'] }
        });

        if (!loan) {
            return res.status(404).json({ 
                success: false,
                message: 'Active loan not found' 
            });
        }

        const now = new Date();
        loan.return_date = now;
        loan.status = 'RETURNED';
        
        await loan.save();
        
        // Update book's available copies using the book controller method
        const updateReq = { 
            params: { id: loan.book_id },
            body: { increment: 1 }
        };
        const updateRes = {
            status: function(code) {
                this.statusCode = code;
                return this;
            },
            json: function(data) {
                this.data = data;
                return this;
            }
        };

        await updateBookAvailability(updateReq, updateRes);
        
        if (!updateRes.data || !updateRes.data.success) {
            return res.status(500).json({
                success: false,
                message: 'Failed to update book availability'
            });
        }

        return res.status(200).json({
            success: true,
            data: {
                id: loan._id.toString(),
                user_id: loan.user_id,
                book_id: loan.book_id,
                issue_date: loan.issue_date.toISOString(),
                due_date: loan.due_date.toISOString(),
                return_date: now.toISOString(),
                status: 'RETURNED'
            }
        });

    } catch (error) {
        console.error('Error returning book:', error);
        return res.status(500).json({ 
            success: false,
            message: 'Internal server error' 
        });
    }
};

export const viewLoansOfUser = async (req, res) => {
    
    try {
        const userId = req.params.id;

        const loans = await Loan.find({ user_id: new mongoose.Types.ObjectId(userId) })
            .populate({
                path: 'book_id',
                select: 'title author',
                model: 'Book'
            })
            .lean();

        if (!loans.length) {
            return res.status(404).json({ message: 'No loans found' });
        }

        const response = loans.map(loan => ({
            id: loan._id.toString(),
            book: {
                id: loan.book_id._id.toString(),
                title: loan.book_id.title,
                author: loan.book_id.author
            },
            issue_date: loan.issue_date.toISOString(),
            due_date: loan.due_date.toISOString(),
            return_date: loan.return_date?.toISOString() || null,
            status: loan.status
        }));

        return res.status(200).json(response);

    } catch (error) {
        console.error('Error:', error);
        return res.status(500).json({ message: 'Server error' });
    }
};

export const retrieveOverdueLoans = async (req, res) => {
    try {
        const overdueLoans = await Loan.find({ 
            status: 'OVERDUE' 
        })
        .populate({
            path: 'user_id',
            select: 'name email',
            model: 'User'
        })
        .populate({
            path: 'book_id',
            select: 'title author',
            model: 'Book'
        })
        .lean();

        const response = overdueLoans.map(loan => ({
            id: loan._id.toString(),
            user: {
                id: loan.user_id._id.toString(),
                name: loan.user_id.name,
                email: loan.user_id.email
            },
            book: {
                id: loan.book_id._id.toString(),
                title: loan.book_id.title,
                author: loan.book_id.author
            },
            issue_date: loan.issue_date.toISOString(),
            due_date: loan.due_date.toISOString(),
            days_overdue: loan.days_overdue
        }));

        return res.status(200).json(response);

    } catch (error) {
        console.error('Error fetching overdue loans:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

export const extendDueDate = async (req, res) => {
    try {
        const { id } = req.params;
        const { extension_days } = req.body;


        const loan = await Loan.findById(id);
        if (!loan) {
            return res.status(404).json({ message: 'Loan not found' });
        }

        // Check if loan can be extended
        if (loan.status !== 'ACTIVE') {
            return res.status(400).json({ message: 'Only active loans can be extended' });
        }

        if (loan.extensions_count >= 3) {
            return res.status(400).json({ message: 'Maximum extensions reached' });
        }

        // Calculate new due date
        const extensionDays = parseInt(extension_days);
        const currentDueDate = loan.extended_due_date || loan.due_date;
        const newDueDate = new Date(currentDueDate);
        newDueDate.setDate(newDueDate.getDate() + extensionDays);

        // Update loan
        if (!loan.original_due_date) {
            loan.original_due_date = loan.due_date;
        }
        
        loan.extended_due_date = newDueDate;
        loan.extensions_count += 1;
        
        const updatedLoan = await loan.save();

        // Format response
        const response = {
            id: updatedLoan._id.toString(),
            user_id: updatedLoan.user_id.toString(),
            book_id: updatedLoan.book_id.toString(),
            issue_date: updatedLoan.issue_date.toISOString(),
            original_due_date: updatedLoan.original_due_date.toISOString(),
            extended_due_date: updatedLoan.extended_due_date.toISOString(),
            status: updatedLoan.status,
            extensions_count: updatedLoan.extensions_count
        };

        return res.status(200).json(response);

    } catch (error) {
        console.error('Error extending due date:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};

// state related functions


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
      { $limit: 10 },
      {
        $lookup: {
          from: "books",
          localField: "_id",
          foreignField: "_id",
          as: "book_details"
        }
      },
      {
        $unwind: "$book_details"
      },
      {
        $project: {
          _id: 1,
          borrow_count: 1,
          title: "$book_details.title",
          author: "$book_details.author"
        }
      }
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
        title: book.title,
        author: book.author,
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
      { $limit: 10 },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "user_details"
        }
      },
      {
        $unwind: "$user_details"
      },
      {
        $project: {
          _id: 1,
          books_borrowed: 1,
          current_borrows: 1,
          name: "$user_details.name",
          email: "$user_details.email"
        }
      }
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
        name: user.name,
        email: user.email,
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
