import mongoose from 'mongoose';


const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true, 
    },
    author: {
      type: String,
      required: true,
    },
    isbn: {
      type: String,
      required: true,
      unique: true,
    },
    copies: {
      type: Number,
      required: true, 
      min: 0,
      default: 1,
    },
    available_copies: {
      type: Number,
      required: true,
      min: 0,
      default: function () {
        return this.copies;  // Available copies start as total copies
      },
    },
    genre: {
      type: String,
      enum: ['fiction', 'non-fiction', 'science', 'history', 'biography', 'fantasy'],
    },
  },
  {
    timestamps: true,
  }
);


const Book = mongoose.model('Book', bookSchema);

export default Book;
