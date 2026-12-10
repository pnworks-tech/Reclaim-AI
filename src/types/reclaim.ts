export const ITEM_CATEGORIES = [
  'Electronics',
  'Wallets and Money',
  'Identity Cards',
  'Books and Stationery',
  'Bags',
  'Clothing',
  'Accessories',
  'Keys',
  'Other',
] as const;

export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export type ReportType = 'lost' | 'found';

export type ItemStatus = 'New' | 'Waiting' | 'Matched' | 'Returned' | 'Rejected';

export type MatchStatus = 'Pending' | 'Confirmed' | 'Dismissed' | 'Returned';

export type UserRole = 'user' | 'admin';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  campusId?: string;
  phone?: string;
  createdAt: string;
}

export interface ItemRecord {
  id: string;
  reportId: string;
  userId: string;
  reporterName: string;
  reportType: ReportType;
  itemName: string;
  category: ItemCategory;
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
  contactInfo?: string; // Only returned to owner, admin, or authorized match context
  status: ItemStatus;
  createdAt: string;
}

export type SignalName = 'image' | 'text' | 'category' | 'location' | 'datetime';

export interface MatchRecord {
  id: string;
  lostItemId: string;
  foundItemId: string;
  lostItem?: ItemRecord;
  foundItem?: ItemRecord;
  overallScore: number;
  imageScore: number | null;
  textScore: number | null;
  categoryScore: number | null;
  locationScore: number | null;
  dateTimeScore: number | null;
  availableSignals: SignalName[];
  isAiPowered: boolean;
  aiEngineLabel: string;
  matchingReasons: string[];
  status: MatchStatus;
  reportedIncorrectBy: string[];
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'match' | 'response' | 'status' | 'returned';
  relatedItemId?: string;
  relatedMatchId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface InquiryRecord {
  id: string;
  matchId?: string;
  itemId: string;
  fromUserId: string;
  fromName: string;
  toUserId: string;
  message: string;
  contactShare?: string;
  createdAt: string;
}

export interface MatchingWeights {
  image: number;
  text: number;
  category: number;
  location: number;
  datetime: number;
}

export interface PlatformStatus {
  dbMode: 'mongodb' | 'local-demo';
  aiConfigured: boolean;
  aiEngineName: string;
  adminClaimed: boolean;
  adminPasscodeEnvSet: boolean;
  weights: MatchingWeights;
}

export interface PlatformStats {
  totalReports: number;
  itemsWaiting: number;
  itemsReturned: number;
  newReports: number;
  potentialMatches: number;
  highConfidenceMatches: number;
  isDemoData: boolean;
}

export interface CampusPreset {
  name: string;
  latitude: number;
  longitude: number;
}

export const DEFAULT_CAMPUS_CENTER: [number, number] = [37.8719, -122.2585];

export const CAMPUS_LOCATION_PRESETS: CampusPreset[] = [
  { name: 'Main Campus Library', latitude: 37.8722, longitude: -122.2595 },
  { name: 'Student Union Cafeteria', latitude: 37.8692, longitude: -122.2597 },
  { name: 'Engineering Lecture Hall', latitude: 37.8744, longitude: -122.2582 },
  { name: 'Central Quad Bench', latitude: 37.8716, longitude: -122.2571 },
  { name: 'Sports & Recreation Center', latitude: 37.8685, longitude: -122.2624 },
  { name: 'North Gate Transit Stop', latitude: 37.8758, longitude: -122.2598 },
  { name: 'Science Building Atrium', latitude: 37.8731, longitude: -122.2554 },
  { name: 'West Residence Commons', latitude: 37.8678, longitude: -122.2649 },
];
