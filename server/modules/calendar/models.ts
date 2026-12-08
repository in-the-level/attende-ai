import 'server-only';
import mongoose, { Schema, type Model } from 'mongoose';

/** Tokens the Attende registered: `/agendar/<token>` serves only these. */
export interface IBookingPageRegistry {
  _id: mongoose.Types.ObjectId;
  token: string;
  bookingPageId: string;
  workspaceId: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const BookingPageRegistrySchema = new Schema<IBookingPageRegistry>(
  {
    token: { type: String, required: true, unique: true },
    bookingPageId: { type: String, required: true, unique: true },
    workspaceId: { type: String, required: true, index: true },
    createdBy: { type: String, required: true },
  },
  { timestamps: true, collection: 'calendar_booking_pages' }
);

export const BookingPageRegistryModel: Model<IBookingPageRegistry> =
  (mongoose.models.BookingPageRegistry as Model<IBookingPageRegistry>) ||
  mongoose.model<IBookingPageRegistry>('BookingPageRegistry', BookingPageRegistrySchema);

/** Which booking made which meeting (and the CRM card it created). */
export interface IBookingRecord {
  _id: mongoose.Types.ObjectId;
  meetingId: string;
  bookingPageId: string;
  workspaceId: string;
  cardId?: string | null;
  at: Date;
}

const BookingRecordSchema = new Schema<IBookingRecord>(
  {
    meetingId: { type: String, required: true, unique: true },
    bookingPageId: { type: String, required: true },
    workspaceId: { type: String, required: true },
    cardId: { type: String, default: null },
    at: { type: Date, required: true, default: () => new Date() },
  },
  { collection: 'calendar_booking_records' }
);

BookingRecordSchema.index({ workspaceId: 1, bookingPageId: 1, at: -1 });

export const BookingRecordModel: Model<IBookingRecord> =
  (mongoose.models.BookingRecord as Model<IBookingRecord>) ||
  mongoose.model<IBookingRecord>('BookingRecord', BookingRecordSchema);

/** Marks that a member's default calendar book was already opened to the team. */
export interface ITeamSharing {
  _id: mongoose.Types.ObjectId;
  workspaceId: string;
  userId: string;
  bookId: string;
  doneAt: Date;
}

const TeamSharingSchema = new Schema<ITeamSharing>(
  {
    workspaceId: { type: String, required: true },
    userId: { type: String, required: true },
    bookId: { type: String, required: true },
    doneAt: { type: Date, required: true, default: () => new Date() },
  },
  { collection: 'calendar_team_sharing' }
);

TeamSharingSchema.index({ workspaceId: 1, userId: 1 }, { unique: true });

export const TeamSharingModel: Model<ITeamSharing> =
  (mongoose.models.TeamSharing as Model<ITeamSharing>) ||
  mongoose.model<ITeamSharing>('TeamSharing', TeamSharingSchema);
