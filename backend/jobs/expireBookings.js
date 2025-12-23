import Booking from '../models/Booking.js';
import Room from '../models/Room.js';

/**
 * Expire bookings that have passed their expiration time
 * This should be run as a cron job every 10 minutes
 */
export const expireBookings = async () => {
  try {
    const now = new Date();
    
    // Find all bookings that have expired
    const expiredBookings = await Booking.find({
      status: { $in: ['pending', 'awaiting_confirmation'] },
      expiresAt: { $lte: now }
    }).populate('room_id');

    console.log(`Found ${expiredBookings.length} expired bookings to process`);

    for (const booking of expiredBookings) {
      try {
        // Update booking status
        booking.status = 'expired';
        booking.payment_status = 'failed';
        booking.payment.status = 'failed';
        await booking.save();

        // Release room reservation
        if (booking.room_id) {
          const room = await Room.findById(booking.room_id._id);
          if (room) {
            room.status = 'available';
            room.reservedBy = null;
            room.reservedUntil = null;
            await room.save();
          }
        }

        console.log(`Expired booking ${booking._id} (Reference: ${booking.reference_code})`);
      } catch (error) {
        console.error(`Error expiring booking ${booking._id}:`, error);
      }
    }

    return {
      success: true,
      expiredCount: expiredBookings.length
    };
  } catch (error) {
    console.error('Error in expireBookings job:', error);
    throw error;
  }
};

