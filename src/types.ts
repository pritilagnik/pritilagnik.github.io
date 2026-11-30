export type PageTab = 'home' | 'about' | 'events' | 'gallery' | 'accommodation' | 'contact' | 'admin' | 'status-check' | 'nearby';
export type AboutSubTab = 'overview' | 'committee' | 'teams' | 'organising-teams' | 'notices';

export interface ThakurProfile {
  id: string;
  name: string;
  title: string;
  period: string;
  image: string;
  keyContribution: string;
  quote: string;
  detailedBio: string;
  teachings: string[];
}

export interface CommitteeMember {
  id: string;
  name: string;
  role: string;
  category: string;
  location: string;
  phone?: string;
  image?: string;
  sortOrder?: number; // Sorting priority (1 = Top priority e.g. Patron/President, default = 99)
}

export interface OrganisingTeam {
  id: string;
  name: string;
  lead: string;
  volunteersCount: number;
  responsibilities: string[];
  contactPerson: string;
  contactNumber: string;
}

export interface EventScheduleItem {
  id: string;
  day: number;
  date: string;
  time: string;
  title: string;
  category: 'Ritual' | 'Satsang' | 'Cultural' | 'Symposium' | 'Seva';
  venue: string;
  description: string;
  speakers?: string[];
}

export const GALLERY_CATEGORIES = [
  'General',
  'Past Events',
  'Cultural Programme',
  'Bhandara (Holy Feast)',
  'Venue & Grounds',
  'Publicity and Outreach'
] as const;

export type GalleryCategory = typeof GALLERY_CATEGORIES[number];

export interface GalleryItem {
  id: string;
  type: 'image' | 'video';
  title: string;
  category: GalleryCategory;
  url: string;
  thumbnail: string;
  description: string;
  createdAt?: string;
  year?: string;
  duration?: string;
}

export interface ReceptionContact {
  id: string;
  type: 'committee' | 'desk';
  name: string;
  role: string;
  label?: string;
  phone?: string;
  whatsappUrl?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  otherUrl?: string;
  otherLabel?: string;
  information?: string;
  image?: string;
}

export interface AccommodationOption {
  id: string;
  name: string;
  type: 'Ashram Niwas' | 'Guest House' | 'Hotel' | 'Tent Village';
  distance: string;
  location: string;
  capacity: string;
  tariff: string;
  amenities: string[];
  contactName: string;
  phone: string;
  whatsapp: string;
  bookingStatus: 'Available' | 'Filling Fast' | 'Limited';
}

export interface RegistrationRecord {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  state: string;
  delegationSize: number; // total = maleCount + femaleCount + childrenCount
  maleCount: number;
  femaleCount: number;
  childrenCount: number;
  arrivalDate: string;
  departureDate: string;
  needAccommodation: boolean;
  accommodationType?: string;
  foodPreference: 'Pure Satvik' | 'Regular Satvik';
  volunteerInterest: boolean;
  photoUrl?: string; // Optional thumbnail photo (base64 data URL)
  status: 'pending' | 'accepted' | 'declined';
  confirmationSent?: boolean;
  confirmedAt?: string;
  notes?: string;
  registeredAt: string;
}

export interface CarPassRecord {
  id: string; // e.g. PLM26-CAR-123456
  name: string;
  carRegistrationNumber: string;
  driverName: string;
  driverPhone?: string;
  contactNumber: string;
  address: string;
  vehicleType: string;
  photoUrl?: string; // Optional thumbnail photo (vehicle or driver)
  status: 'pending' | 'accepted' | 'declined';
  allocatedZone?: string;
  registeredAt: string;
  confirmedAt?: string;
  notes?: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  password?: string;
  role: 'Root Admin' | 'Sub-Admin' | 'Reception Secretariat' | 'Security & Parking Admin' | 'Registrar' | 'Traffic & Security' | 'Coordinator';
  passwordHint?: string;
  addedBy?: string;
  createdAt: string;
}

export interface EventDocument {
  id: string;
  title: string;
  category: 'Schedule' | 'Guidelines' | 'Souvenir' | 'Prasadam' | 'Map' | 'Brochure' | 'Notice';
  fileType: 'pdf' | 'docx';
  fileName?: string;
  fileSize?: string;
  fileData?: string; // dataUrl or external url
  url?: string;
  description?: string;
  uploadedAt: string;
}

export interface FeedbackRecord {
  id: string;
  participantId?: string;
  participantIdOrPhone?: string;
  participantName: string;
  phone: string;
  overallRating: number;
  prasadamRating: number;
  accommodationRating: number;
  comments: string;
  submittedAt: string;
}

export interface VisitorStats {
  dailyCount: number;
  allTimeCount: number;
  dateKey: string;
}

export interface VisitorLog {
  id: string;
  date: string;
  userAgent: string;
  ip: string;
  deviceType: 'mobile' | 'desktop';
  mobileOs: 'iOS' | 'Android' | 'Other' | 'N/A';
  sessionEmails: string[];
  primaryEmail: string;
  pagePath: string;
  referrer: string;
  visitedAt: string;
  updatedAt: string;
}

export type NoticeCategory = 'General' | 'Schedule' | 'Accommodation' | 'Transport' | 'Urgent' | 'Seva';
export type NoticePriority = 'Normal' | 'Important' | 'Urgent';

export interface NoticeItem {
  id: string;
  title: string;
  content: string;
  category: NoticeCategory;
  priority: NoticePriority;
  isActive: boolean;
  showInTicker: boolean;
  isPinned: boolean;
  linkUrl: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type Language = 'hi' | 'en' | 'brx' | 'bn' | 'as';
