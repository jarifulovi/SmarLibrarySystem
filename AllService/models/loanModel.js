import mongoose from 'mongoose';

const loanSchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  book_id: {
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Book',
    required: true,
    index: true,
  },
  issue_date: {
    type: Date,
    required: true,
    default: Date.now,
  },
  due_date: {
    type: Date,
    required: true,
    validate: {                           // Validate that due_date is after issue_date
      validator: function(value) {
        return value > this.issue_date;
      },
      message: 'Due date must be after issue date'
    }
  },
  return_date: {
    type: Date,
    default: null,
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'RETURNED', 'OVERDUE'],
    default: 'ACTIVE',
  },
  original_due_date: {
    type: Date,
    default: function() {                 // Set to same as due_date initially
      return this.due_date;
    }
  },
  extended_due_date: {
    type: Date,
    default: null,
  },
  extensions_count: {
    type: Number,
    default: 0,
    min: 0,                              // Can't be negative
    max: 3                               // Example: Maximum 3 extensions
  },
  days_overdue: {
    type: Number,
    default: 0,
    min: 0                               // Can't be negative
  },
}, { 
  timestamps: true,
});


const Loan = mongoose.model('Loan', loanSchema);

export default Loan;