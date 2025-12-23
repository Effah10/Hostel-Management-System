import mongoose from 'mongoose';

const selectionSchema = new mongoose.Schema({
  student_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Student reference is required']
  },
  hostel_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hostel',
    required: [true, 'Hostel reference is required']
  },
  notes: {
    type: String,
    trim: true,
    maxlength: [500, 'Notes cannot exceed 500 characters']
  }
}, {
  timestamps: true
});

// Index for efficient queries
selectionSchema.index({ student_id: 1, hostel_id: 1 }, { unique: true });
selectionSchema.index({ student_id: 1 });

export default mongoose.model('Selection', selectionSchema);

