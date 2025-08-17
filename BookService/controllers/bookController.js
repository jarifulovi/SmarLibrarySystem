import mongoose from 'mongoose';
import axios from 'axios';

import Book from "../models/bookModel.js";
import { callService } from "../utils/serviceCaller.js";


export const viewBook = async (req, res) => {
    try {
        const bookId = req.params.id;
        const book = await Book.findById(bookId);

        if (!book) {
            return res.status(404).json({ success: false, message: 'Book not found' });
        }

        res.status(200).json({ success: true, data: book });
    } catch (error) {
        console.error('Error fetching book:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch book' });
    }
};


export const addBook = async (req, res) => {
    try {
        const { title, author, isbn, copies } = req.body;

        const existingBook = await Book.findOne({ isbn });
        if (existingBook) {
            return res.status(409).json({ success: false, message: 'Book with this ISBN already exists' });
        }

        const newBook = new Book({
            title,
            author,
            isbn,
            copies,
        });

        const savedBook = await newBook.save();

        res.status(201).json({ success: true, message: 'Book added successfully', data: savedBook });
    } catch (error) {
        console.error('Error adding book:', error);
        res.status(500).json({ success: false, message: 'Failed to add book' });
    }
};

export const updateBook = async (req, res) => {
    try {
        const bookId = req.params.id;
        const updates = req.body;

        if (!bookId) {
            return res.status(400).json({ success: false, message: 'Book ID is required in the URL' });
        }

        delete updates._id;

        // Fetch current book to compare copies and available_copies
        const currentBook = await Book.findById(bookId);
        if (!currentBook) {
            return res.status(404).json({ success: false, message: 'Book not found' });
        }

        // If 'copies' is being updated and is less than available_copies, adjust available_copies
        if (typeof updates.copies === 'number') {
            const newCopies = updates.copies;
            const currentAvailable = 
                typeof updates.available_copies === 'number' 
                ? updates.available_copies 
                : currentBook.available_copies;

            if (newCopies < currentAvailable) {
                updates.available_copies = newCopies;
            }
        }

        const updatedBook = await Book.findByIdAndUpdate(
            bookId,
            { $set: updates },
            { new: true, runValidators: true }
        );

        if (!updatedBook) {
            return res.status(404).json({ success: false, message: 'Book not found' });
        }

        res.status(200).json({ success: true, message: 'Book updated successfully', data: updatedBook });
    } catch (error) {
        console.error('Error updating book:', error);
        res.status(500).json({ success: false, message: 'Failed to update book' });
    }
};

export const removeBook = async (req, res) => {
    try {
        const bookId = req.params.id;

        if (!bookId) {
            return res.status(400).json({ success: false, message: 'Book ID is required in the URL' });
        }

        if (!mongoose.Types.ObjectId.isValid(bookId)) {
            return res.status(400).json({ success: false, message: 'Invalid book ID format' });
        }

        const deletedBook = await Book.findByIdAndDelete(bookId);

        if (!deletedBook) {
            return res.status(404).json({ success: false, message: 'Book not found' });
        }

        // Respond with 204 No Content (no response body)
        return res.status(204).send();
    } catch (error) {
        console.error('Error removing book:', error);
        res.status(500).json({ success: false, message: 'Failed to remove book' });
    }
};


export const searchBooks = async (req, res) => {
    try {
        const { search } = req.query;
        let { page = 1, per_page = 10 } = req.query;

        page = parseInt(page, 10);
        per_page = parseInt(per_page, 10);

        if (!search || search.trim() === '') {
            return res.status(400).json({ success: false, message: 'Search query is required' });
        }

        const query = {
            $or: [
                { title: { $regex: search, $options: 'i' } },
                { author: { $regex: search, $options: 'i' } },
                { isbn: { $regex: search, $options: 'i' } },
            ],
        };

        const total = await Book.countDocuments(query);
        const books = await Book.find(query)
            .skip((page - 1) * per_page)
            .limit(per_page);

        if (books.length === 0) {
            return res.status(404).json({ success: false, message: 'No books found matching your search' });
        }

        const data = {
            books,
            total,
            page,
            per_page
        }

        res.status(200).json({
            success: true,
            data
        });
    } catch (error) {
        console.error('Error searching books:', error);
        res.status(500).json({ success: false, message: 'Failed to search books' });
    }
};


// loan service related functions

export const checkBookExists = async (req, res) => {
    try {
        const { id } = req.params;
        const book = await Book.findById(id).lean();
        if (!book) {
            return res.status(404).json({ success: false, message: 'Book not found' });
        }
        return res.status(200).json({ data: book, success: true });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Failed to check book existence' });
    }
};

export const checkBookAvailability = async (req, res) => {
    try {
        const { id } = req.params;
        const book = await Book.findOne({ _id: id, available_copies: { $gt: 0 } }).select('available_copies').lean();
        if (!book) {
            return res.status(404).json({ success: false, message: 'Book not found' });
        }
        if (book.available_copies <= 0) {
            return res.status(200).json({ success: false, message: 'No available copies' });
        }
        return res.status(200).json({ data: { available_copies: book.available_copies }, success: true });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Failed to check book availability' });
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
        if (newAvailable > book.copies) {
            return res.status(400).json({ 
                success: false, 
                message: 'Available copies cannot exceed total copies' 
            });
        }

        book.available_copies = newAvailable;
        await book.save();

        res.status(200).json({ success: true, data: book });
    } catch (error) {
        console.error('Error updating book availability:', error);
        res.status(500).json({ success: false, message: 'Failed to update book availability' });
    }
}


// state related functions


export const retrieveBookStats = async (req, res) => {
  try {
    // Count total books
    const totalBooks = await Book.countDocuments();
    
    // Get sum of all copies and available copies
    const stats = await Book.aggregate([
      {
        $group: {
          _id: null,
          total_copies: { $sum: "$copies" },
          total_available: { $sum: "$available_copies" }
        }
      }
    ]);
    
    const totalCopies = stats.length > 0 ? stats[0].total_copies : 0;
    const totalAvailable = stats.length > 0 ? stats[0].total_available : 0;
    
    return res.status(200).json({
      success: true,
      data: {
        total_book_titles: totalBooks,
        total_copies: totalCopies,
        total_available: totalAvailable,
        checked_out: totalCopies - totalAvailable
      }
    });
  } catch (error) {
    console.error("Error retrieving book statistics:", error.message);
    return res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};

export const retrievePopularBooks = async (req, res) => {
  try {
    let bookStats = [];
    try {
    
        const resp = await callService({
            method: 'get',
            url: `${process.env.LOAN_SERVICE_URL}/api/loans/mostBorrowedBooks`
        });
       
        if (resp && resp.success) {
            bookStats = resp.data;
        }
    } catch (err) {
      // If 404 from Loan Service, treat as no popular books
      if (err.response && err.response.status === 404) {
        return res.status(200).json({ success: true, data: [] });
      }
      // Other errors: propagate as server error
      throw err;
    }

    if (!bookStats.length) {
      return res.status(200).json({ success: true, data: [] });
    }

    const bookIds = bookStats.map(b => b.book_id);
    const borrowMap = new Map(bookStats.map(b => [b.book_id.toString(), b.borrow_count]));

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