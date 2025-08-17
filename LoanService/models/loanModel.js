import mongoose from 'mongoose';

const loanSchema = new mongoose.Schema({
  user_id: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    index: true,
  },
  book_id: {
    type: mongoose.Schema.Types.ObjectId,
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
    validate: {
      validator: function(value) {
        return value > this.issue_date;
      },
      message: 'Due date must be after issue date'
    }
  },
  extended_due_date: {
    type: Date,
    default: null,
  },
  return_date: {
    type: Date,
    default: null,
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'RETURNED'],
    default: 'ACTIVE',
  },
  extensions_count: {
    type: Number,
    default: 0,
    min: 0,
  }
}, { 
  timestamps: true,
});

const Loan = mongoose.model('Loan', loanSchema);

export default Loan;