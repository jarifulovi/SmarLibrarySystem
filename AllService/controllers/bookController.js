import mongoose from 'mongoose';
import axios from 'axios';

import Book from "../models/bookModel.js";
import { mostBorrowedBooks as getMostBorrowedBooks } from "./loanController.js";



export const viewBook = async (req, res) => {
    try {
        const bookId = req.params.id;

        const book = await Book.findById(bookId);

        if (!book) {
            return res.status(404).json({ message: 'Book not found' });
        }

        res.status(200).json(book);
    } catch (error) {
        console.error('Error fetching book:', error);
        res.status(500).json({ message: 'Failed to fetch book' });
    }
};


export const addBook = async (req, res) => {
    try {
        const { title, author, isbn, copies } = req.body;

        const existingBook = await Book.findOne({ isbn });
        if (existingBook) {
            return res.status(409).json({ message: 'Book with this ISBN already exists' });
        }

        const newBook = new Book({
            title,
            author,
            isbn,
            copies,
        });

        const savedBook = await newBook.save();

        res.status(201).json({ message: 'Book added successfully', book: savedBook });
    } catch (error) {
        console.error('Error adding book:', error);
        res.status(500).json({ message: 'Failed to add book' });
    }
};

export const updateBook = async (req, res) => {
    try {
        const bookId = req.params.id; 
        const updates = req.body;

        if (!bookId) {
            return res.status(400).json({ message: 'Book ID is required in the URL' });
        }

        if (!mongoose.Types.ObjectId.isValid(bookId)) {
            return res.status(400).json({ message: 'Invalid book ID format' });
        }

        
        delete updates._id;

        const updatedBook = await Book.findByIdAndUpdate(
            bookId,
            { $set: updates },
            { new: true, runValidators: true }
        );

        if (!updatedBook) {
            return res.status(404).json({ message: 'Book not found' }); 
        }

        res.status(200).json({ message: 'Book updated successfully', book: updatedBook });
    } catch (error) {
        console.error('Error updating book:', error);
        res.status(500).json({ message: 'Failed to update book' });
    }
};

export const removeBook = async (req, res) => {
    try {
        const bookId = req.params.id;

        if (!bookId) {
            return res.status(400).json({ message: 'Book ID is required in the URL' });
        }

        if (!mongoose.Types.ObjectId.isValid(bookId)) {
            return res.status(400).json({ message: 'Invalid book ID format' });
        }

        const deletedBook = await Book.findByIdAndDelete(bookId);

        if (!deletedBook) {
            return res.status(404).json({ message: 'Book not found' });
        }

        res.status(204).json({ message: 'Book removed successfully' });
    } catch (error) {
        console.error('Error removing book:', error);
        res.status(500).json({ message: 'Failed to remove book' });
    }
};


export const searchBooks = async (req, res) => {
    try {
        const { search } = req.query;

        if (!search || search.trim() === '') {
            return res.status(400).json({ message: 'Search query is required' });
        }

        
        const books = await Book.find({
            $or: [
                { title: { $regex: search, $options: 'i' } },  // 'i' = case-insensitive
                { author: { $regex: search, $options: 'i' } },
                { isbn: { $regex: search, $options: 'i' } },
            ],
        });

        if (books.length === 0) {
            return res.status(404).json({ message: 'No books found matching your search' });
        }

        res.status(200).json({ books });
    } catch (error) {
        console.error('Error searching books:', error);
        res.status(500).json({ message: 'Failed to search books' });
    }
};


// loan service related functions

export const checkBookExists = async (req, res) => {
    try {
        const { id } = req.params;
        const book = await Book.findById(id).lean();
        if (!book) {
            return res.status(404).json({ success: false });
        }
        return res.status(200).json({ data: book, success: true });
    } catch (error) {
        return res.status(500).json({ success: false });
    }
};

export const checkBookAvailability = async (req, res) => {
    try {
        const { id } = req.params;
        const book = await Book.findOne({ _id: id, available_copies: { $gt: 0 } }).select('available_copies').lean();
        if (!book) {
            return res.status(404).json({ success: false });
        }
        return res.status(200).json({ data: { available_copies: book.available_copies }, success: true });
    } catch (error) {
        return res.status(500).json({ success: false });
    }
};

export const updateBookAvailability = async (req, res) => {
    try {
        const { id } = req.params;
        const { increment } = req.body;
        if (typeof increment !== 'number') {
            return res.status(400).json({ success: false, message: 'Increment must be a number' });
        }

        const book = await Book.findById(id);
        if (!book) {
            return res.status(404).json({ success: false, message: 'Book not found' });
        }

        const newAvailable = book.available_copies + increment;
        if (newAvailable < 0) {
            return res.status(400).json({ success: false, message: 'Available copies cannot be negative' });
        }

        book.available_copies = newAvailable;
        await book.save();

        res.status(200).json({ success: true, data: book });
    } catch (error) {
        console.error('Error updating book availability:', error);
        res.status(500).json({ message: 'Failed to update book availability' });
    }
}


// state reelated functions


export const retrievePopularBooks = async (req, res) => {
  try {
    // Mock response object to capture the response from loan controller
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

    // Directly call the loan controller function
    await getMostBorrowedBooks(req, mockRes);

    // Check if loan service returned an error
    if (!mockRes.data.success) {
      return res.status(mockRes.statusCode || 400).json({
        success: false,
        message: mockRes.data.message || "Failed to retrieve popular books."
      });
    }
    
    // Extract book IDs and borrow counts
    const bookStats = mockRes.data.data || [];
    const bookIds = bookStats.map(b => b.book_id);
    const borrowMap = new Map(bookStats.map(b => [b.book_id.toString(), b.borrow_count]));

    // Handle case where there are no popular books
    if (bookIds.length === 0) {
      return res.status(200).json({
        success: true,
        data: []
      });
    }
    
    // Get book details from database
    const books = await Book.find({ _id: { $in: bookIds } }, 'title author');
    
    const response = books.map(book => ({
      book_id: book._id,
      title: book.title,
      author: book.author,
      borrow_count: borrowMap.get(book._id.toString()) || 0
    }));

    return res.status(200).json({
      success: true,
      data: response
    });

  } catch (error) {
    console.error("Error retrieving popular books:", error.message);
    return res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};