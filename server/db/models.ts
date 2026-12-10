import mongoose, { Schema, type Document } from 'mongoose';

export interface IUserDoc extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: 'user' | 'admin';
  campusId?: string;
  phone?: string;
  createdAt: Date;
}

const UserSchema = new Schema<IUserDoc>({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
  campusId: { type: String, trim: true },
  phone: { type: String, trim: true },
  createdAt: { type: Date, default: Date.now },
});

export interface IItemDoc extends Document {
  reportId: string;
  userId: string;
  reporterName: string;
  reportType: 'lost' | 'found';
  itemName: string;
  category: string;
  description: string;
  color: string;
  brand?: string;
  imageUrl?: string;
  aiVisualSummary?: string;
  date: string;
  time: string;
  location: string;
  latitude: number;
  longitude: number;
  contactInfo: string;
  status: 'New' | 'Waiting' | 'Matched' | 'Returned' | 'Rejected';
  createdAt: Date;
}

const ItemSchema = new Schema<IItemDoc>({
  reportId: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  reporterName: { type: String, required: true },
  reportType: { type: String, enum: ['lost', 'found'], required: true, index: true },
  itemName: { type: String, required: true, trim: true },
  category: { type: String, required: true, index: true },
  description: { type: String, required: true },
  color: { type: String, required: true },
  brand: { type: String },
  imageUrl: { type: String },
  aiVisualSummary: { type: String },
  date: { type: String, required: true, index: true },
  time: { type: String, required: true },
  location: { type: String, required: true },
  latitude: { type: Number, required: true },
  longitude: { type: Number, required: true },
  contactInfo: { type: String, required: true },
  status: {
    type: String,
    enum: ['New', 'Waiting', 'Matched', 'Returned', 'Rejected'],
    default: 'New',
    index: true,
  },
  createdAt: { type: Date, default: Date.now, index: true },
});

ItemSchema.index({ reportType: 1, status: 1, createdAt: -1 });
ItemSchema.index({
  itemName: 'text',
  description: 'text',
  location: 'text',
  color: 'text',
  brand: 'text',
});

export interface IMatchDoc extends Document {
  lostItemId: string;
  foundItemId: string;
  overallScore: number;
  imageScore: number | null;
  textScore: number | null;
  categoryScore: number | null;
  locationScore: number | null;
  dateTimeScore: number | null;
  availableSignals: string[];
  isAiPowered: boolean;
  aiEngineLabel: string;
  matchingReasons: string[];
  status: 'Pending' | 'Confirmed' | 'Dismissed' | 'Returned';
  reportedIncorrectBy: string[];
  createdAt: Date;
}

const MatchSchema = new Schema<IMatchDoc>({
  lostItemId: { type: String, required: true, index: true },
  foundItemId: { type: String, required: true, index: true },
  overallScore: { type: Number, required: true },
  imageScore: { type: Number, default: null },
  textScore: { type: Number, default: null },
  categoryScore: { type: Number, default: null },
  locationScore: { type: Number, default: null },
  dateTimeScore: { type: Number, default: null },
  availableSignals: { type: [String], default: [] },
  isAiPowered: { type: Boolean, default: false },
  aiEngineLabel: { type: String, default: 'Local Heuristic (Demo Mode)' },
  matchingReasons: { type: [String], default: [] },
  status: {
    type: String,
    enum: ['Pending', 'Confirmed', 'Dismissed', 'Returned'],
    default: 'Pending',
  },
  reportedIncorrectBy: { type: [String], default: [] },
  createdAt: { type: Date, default: Date.now },
});

MatchSchema.index({ lostItemId: 1, foundItemId: 1 }, { unique: true });
MatchSchema.index({ overallScore: -1, createdAt: -1 });

export interface INotificationDoc extends Document {
  userId: string;
  title: string;
  message: string;
  type: 'match' | 'response' | 'status' | 'returned';
  relatedItemId?: string;
  relatedMatchId?: string;
  isRead: boolean;
  createdAt: Date;
}

const NotificationSchema = new Schema<INotificationDoc>({
  userId: { type: String, required: true, index: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  type: { type: String, enum: ['match', 'response', 'status', 'returned'], default: 'match' },
  relatedItemId: { type: String },
  relatedMatchId: { type: String },
  isRead: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

NotificationSchema.index({ userId: 1, createdAt: -1 });
NotificationSchema.index({ userId: 1, isRead: 1 });

export interface IInquiryDoc extends Document {
  matchId?: string;
  itemId: string;
  fromUserId: string;
  fromName: string;
  toUserId: string;
  message: string;
  contactShare?: string;
  createdAt: Date;
}

const InquirySchema = new Schema<IInquiryDoc>({
  matchId: { type: String },
  itemId: { type: String, required: true, index: true },
  fromUserId: { type: String, required: true, index: true },
  fromName: { type: String, required: true },
  toUserId: { type: String, required: true, index: true },
  message: { type: String, required: true },
  contactShare: { type: String },
  createdAt: { type: Date, default: Date.now },
});

InquirySchema.index({ fromUserId: 1, toUserId: 1, createdAt: -1 });

export const UserModel = mongoose.models.User || mongoose.model<IUserDoc>('User', UserSchema);
export const ItemModel = mongoose.models.Item || mongoose.model<IItemDoc>('Item', ItemSchema);
export const MatchModel = mongoose.models.Match || mongoose.model<IMatchDoc>('Match', MatchSchema);
export const NotificationModel =
  mongoose.models.Notification || mongoose.model<INotificationDoc>('Notification', NotificationSchema);
export const InquiryModel =
  mongoose.models.Inquiry || mongoose.model<IInquiryDoc>('Inquiry', InquirySchema);
