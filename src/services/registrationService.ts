import {
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import { sortGalleryItems } from '../utils/sortGalleryItems';
import {
  RegistrationRecord,
  CarPassRecord,
  AdminUser,
  EventDocument,
  GalleryItem,
  GalleryCategory,
  FeedbackRecord,
  CommitteeMember,
  OrganisingTeam,
  AccommodationOption,
  ReceptionContact,
  GALLERY_CATEGORIES
} from '../types';

const REGISTRATIONS_COL = 'registrations';
const CAR_PASSES_COL = 'car_passes';

// ==================== DELEGATE REGISTRATIONS ====================

export async function saveRegistration(record: RegistrationRecord): Promise<void> {
  // Always update local cache immediately
  try {
    const local = getLocalRegistrations();
    const updated = [record, ...local.filter(r => r.id !== record.id)];
    localStorage.setItem('pritilagnik_registrations', JSON.stringify(updated));
  } catch (e) {
    console.warn('Failed to cache registration locally', e);
  }

  // Persist to Firestore
  try {
    const docRef = doc(db, REGISTRATIONS_COL, record.id);
    await setDoc(docRef, record);
  } catch (error) {
    console.warn('Firestore saveRegistration warning (fallback to local cache):', error);
  }
}

export async function fetchAllRegistrations(): Promise<RegistrationRecord[]> {
  const mergedMap = new Map<string, RegistrationRecord>();

  // 1. Fetch from primary 'registrations' collection in Firestore
  try {
    const colRef = collection(db, REGISTRATIONS_COL);
    const snap = await getDocs(colRef);
    snap.forEach(docSnap => {
      const data = docSnap.data() as RegistrationRecord;
      const id = data.id || docSnap.id;
      mergedMap.set(id, { ...data, id });
    });
  } catch (error) {
    console.warn('Fetching registrations from Firestore failed, checking local and fallbacks:', error);
  }

  // 2. Also check alternative collections ('participants', 'delegates') if any records were stored there
  const altCollections = ['participants', 'delegates'];
  for (const altCol of altCollections) {
    try {
      const altSnap = await getDocs(collection(db, altCol));
      altSnap.forEach(docSnap => {
        const data = docSnap.data() as any;
        const id = data.id || docSnap.id;
        if (!mergedMap.has(id)) {
          mergedMap.set(id, {
            id,
            fullName: data.fullName || data.name || 'Registered Delegate',
            phone: data.phone || data.contactNumber || '',
            email: data.email || '',
            city: data.city || 'Dotma',
            state: data.state || 'Assam',
            delegationSize: Number(data.delegationSize) || 1,
            maleCount: Number(data.maleCount) || 0,
            femaleCount: Number(data.femaleCount) || 0,
            childrenCount: Number(data.childrenCount) || 0,
            arrivalDate: data.arrivalDate || '2026-12-20',
            departureDate: data.departureDate || '2026-12-21',
            needAccommodation: data.needAccommodation ?? true,
            accommodationType: data.accommodationType || 'Ashram Dormitory',
            foodPreference: data.foodPreference || 'Pure Satvik',
            volunteerInterest: data.volunteerInterest ?? false,
            photoUrl: data.photoUrl || undefined,
            status: data.status || 'pending',
            registeredAt: data.registeredAt || new Date().toISOString()
          });
        }
      });
    } catch (e) {
      // Ignore if collection not present
    }
  }

  // 3. Merge with local storage cache
  const local = getLocalRegistrations();
  local.forEach(r => {
    if (!mergedMap.has(r.id)) {
      mergedMap.set(r.id, r);
    }
  });

  const mergedList = Array.from(mergedMap.values());
  // Sort descending by registration timestamp
  mergedList.sort((a, b) => {
    const dateA = new Date(a.registeredAt || 0).getTime();
    const dateB = new Date(b.registeredAt || 0).getTime();
    return dateB - dateA;
  });

  try {
    localStorage.setItem('pritilagnik_registrations', JSON.stringify(mergedList));
  } catch (e) {}

  return mergedList;
}

export async function getRegistrationById(id: string): Promise<RegistrationRecord | null> {
  const trimmed = id.trim();
  // Check local first
  const localList = getLocalRegistrations();
  const localFound = localList.find(
    r => r.id.toLowerCase() === trimmed.toLowerCase() || r.phone === trimmed
  );

  try {
    const docRef = doc(db, REGISTRATIONS_COL, trimmed);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data() as RegistrationRecord;
      // Sync local
      const updated = [data, ...localList.filter(r => r.id !== data.id)];
      localStorage.setItem('pritilagnik_registrations', JSON.stringify(updated));
      return data;
    }
  } catch (error) {
    console.warn('Firestore getRegistrationById error, returning local:', error);
  }

  return localFound || null;
}

export async function updateRegistrationStatus(
  id: string,
  status: 'accepted' | 'declined' | 'pending',
  notes?: string
): Promise<void> {
  const updates: Partial<RegistrationRecord> = { status };
  if (notes !== undefined) updates.notes = notes;
  if (status === 'accepted') {
    updates.confirmedAt = new Date().toISOString();
  }

  // Update local immediately
  try {
    const local = getLocalRegistrations();
    const updated = local.map(r => r.id === id ? { ...r, ...updates } : r);
    localStorage.setItem('pritilagnik_registrations', JSON.stringify(updated));
  } catch (e) {}

  // Update Firestore
  try {
    const docRef = doc(db, REGISTRATIONS_COL, id);
    await updateDoc(docRef, updates);
  } catch (error) {
    console.warn('Firestore updateRegistrationStatus failed (updated locally):', error);
  }
}

export async function markConfirmationSent(id: string): Promise<void> {
  const updates = {
    confirmationSent: true,
    confirmedAt: new Date().toISOString()
  };

  try {
    const local = getLocalRegistrations();
    const updated = local.map(r => r.id === id ? { ...r, ...updates } : r);
    localStorage.setItem('pritilagnik_registrations', JSON.stringify(updated));
  } catch (e) {}

  try {
    const docRef = doc(db, REGISTRATIONS_COL, id);
    await updateDoc(docRef, updates);
  } catch (error) {
    console.warn('Firestore markConfirmationSent warning:', error);
  }
}

export async function removeRegistration(id: string): Promise<void> {
  try {
    const local = getLocalRegistrations();
    const updated = local.filter(r => r.id !== id);
    localStorage.setItem('pritilagnik_registrations', JSON.stringify(updated));
  } catch (e) {}

  try {
    const docRef = doc(db, REGISTRATIONS_COL, id);
    await deleteDoc(docRef);
  } catch (error) {
    console.warn('Firestore removeRegistration warning:', error);
  }
}

export function getLocalRegistrations(): RegistrationRecord[] {
  try {
    const stored = localStorage.getItem('pritilagnik_registrations');
    return stored ? JSON.parse(stored) : [];
  } catch (e) {
    return [];
  }
}

// ==================== CAR & VEHICLE PASSES ====================

export async function saveCarPass(record: CarPassRecord): Promise<void> {
  try {
    const local = getLocalCarPasses();
    const updated = [record, ...local.filter(r => r.id !== record.id)];
    localStorage.setItem('pritilagnik_car_passes', JSON.stringify(updated));
  } catch (e) {
    console.warn('Failed to cache car pass locally', e);
  }

  try {
    const docRef = doc(db, CAR_PASSES_COL, record.id);
    await setDoc(docRef, record);
  } catch (error) {
    console.warn('Firestore saveCarPass warning (fallback to local cache):', error);
  }
}

export async function fetchAllCarPasses(): Promise<CarPassRecord[]> {
  const mergedMap = new Map<string, CarPassRecord>();

  // 1. Fetch primary car_passes collection
  try {
    const colRef = collection(db, CAR_PASSES_COL);
    const snap = await getDocs(colRef);
    snap.forEach(docSnap => {
      const data = docSnap.data() as any;
      const id = data.id || docSnap.id;
      mergedMap.set(id, {
        ...data,
        id,
        status: data.status || 'pending',
        carRegistrationNumber: data.carRegistrationNumber || data.vehicleNumber || 'CAR-PASS',
        registeredAt: data.registeredAt || new Date().toISOString()
      });
    });
  } catch (error) {
    console.warn('Fetching car_passes from Firestore warning:', error);
  }

  // 2. Also check alternative collections ('carpasses', 'vehicles') for any past records
  const altVehicleCollections = ['carpasses', 'vehicles'];
  for (const altCol of altVehicleCollections) {
    try {
      const altSnap = await getDocs(collection(db, altCol));
      altSnap.forEach(docSnap => {
        const data = docSnap.data() as any;
        const id = data.id || docSnap.id;
        if (!mergedMap.has(id)) {
          mergedMap.set(id, {
            id,
            name: data.name || data.ownerName || 'Vehicle Owner',
            carRegistrationNumber: data.carRegistrationNumber || data.vehicleNumber || id,
            vehicleType: data.vehicleType || 'Car / Sedan / SUV',
            driverName: data.driverName || data.ownerName || data.name || 'Designated Driver',
            driverPhone: data.driverPhone || data.contactNumber || data.phone || '',
            contactNumber: data.contactNumber || data.phone || '',
            address: data.address || 'Assam, India',
            photoUrl: data.photoUrl || data.photoThumbnail || undefined,
            status: data.status || 'pending',
            allocatedZone: data.allocatedZone || 'Zone C - Standard Parking',
            registeredAt: data.registeredAt || new Date().toISOString()
          });
        }
      });
    } catch (e) {
      // Ignore if alt collection not present
    }
  }

  // 3. Merge with local storage cache
  const local = getLocalCarPasses();
  local.forEach(r => {
    if (!mergedMap.has(r.id)) {
      mergedMap.set(r.id, r);
    }
  });

  const mergedList = Array.from(mergedMap.values());
  mergedList.sort((a, b) => {
    const dateA = new Date(a.registeredAt || 0).getTime();
    const dateB = new Date(b.registeredAt || 0).getTime();
    return dateB - dateA;
  });

  try {
    localStorage.setItem('pritilagnik_car_passes', JSON.stringify(mergedList));
  } catch (e) {}

  return mergedList;
}

export async function getCarPassById(idOrVehicle: string): Promise<CarPassRecord | null> {
  const query = idOrVehicle.trim().toUpperCase();
  const localList = getLocalCarPasses();
  const localFound = localList.find(
    c => c.id.toUpperCase() === query ||
         c.carRegistrationNumber.toUpperCase().replace(/\s+/g, '') === query.replace(/\s+/g, '') ||
         c.contactNumber === query
  );

  try {
    const docRef = doc(db, CAR_PASSES_COL, query);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data() as CarPassRecord;
      const updated = [data, ...localList.filter(r => r.id !== data.id)];
      localStorage.setItem('pritilagnik_car_passes', JSON.stringify(updated));
      return data;
    }
  } catch (error) {
    console.warn('Firestore getCarPassById warning:', error);
  }

  return localFound || null;
}

export async function updateCarPassStatus(
  id: string,
  status: 'accepted' | 'declined' | 'pending',
  allocatedZone?: string,
  notes?: string
): Promise<void> {
  const updates: Partial<CarPassRecord> = { status };
  if (allocatedZone !== undefined) updates.allocatedZone = allocatedZone;
  if (notes !== undefined) updates.notes = notes;
  if (status === 'accepted') {
    updates.confirmedAt = new Date().toISOString();
  }

  try {
    const local = getLocalCarPasses();
    const updated = local.map(c => c.id === id ? { ...c, ...updates } : c);
    localStorage.setItem('pritilagnik_car_passes', JSON.stringify(updated));
  } catch (e) {}

  try {
    const docRef = doc(db, CAR_PASSES_COL, id);
    await updateDoc(docRef, updates);
  } catch (error) {
    console.warn('Firestore updateCarPassStatus warning:', error);
  }
}

export async function removeCarPass(id: string): Promise<void> {
  try {
    const local = getLocalCarPasses();
    const updated = local.filter(c => c.id !== id);
    localStorage.setItem('pritilagnik_car_passes', JSON.stringify(updated));
  } catch (e) {}

  try {
    const docRef = doc(db, CAR_PASSES_COL, id);
    await deleteDoc(docRef);
  } catch (error) {
    console.warn('Firestore removeCarPass warning:', error);
  }
}

export function getLocalCarPasses(): CarPassRecord[] {
  try {
    const stored = localStorage.getItem('pritilagnik_car_passes');
    return stored ? JSON.parse(stored) : [];
  } catch (e) {
    return [];
  }
}

// ==================== MULTI-ADMIN PROFILES ====================
const ADMINS_COL = 'admins';

export async function fetchAllAdmins(): Promise<AdminUser[]> {
  const defaultAdmins: AdminUser[] = [
    {
      id: 'admin-root',
      name: 'Central Secretariat Root Admin',
      email: 'admin@dotma.org',
      role: 'Root Admin',
      addedBy: 'System Bootstrap',
      createdAt: '2026-10-01T00:00:00Z'
    }
  ];

  try {
    const colRef = collection(db, ADMINS_COL);
    const snap = await getDocs(colRef);
    if (!snap.empty) {
      const records: AdminUser[] = [];
      snap.forEach(docSnap => {
        records.push(docSnap.data() as AdminUser);
      });
      // ensure root admin is present
      if (!records.some(a => a.email.toLowerCase() === 'admin@dotma.org')) {
        records.unshift(defaultAdmins[0]);
      }
      localStorage.setItem('pritilagnik_admins', JSON.stringify(records));
      return records;
    }
  } catch (err) {
    console.warn('Fetching admins failed, fallback to local cache:', err);
  }

  try {
    const stored = localStorage.getItem('pritilagnik_admins');
    return stored ? JSON.parse(stored) : defaultAdmins;
  } catch (e) {
    return defaultAdmins;
  }
}

export async function saveAdminUser(admin: AdminUser): Promise<void> {
  try {
    const current = await fetchAllAdmins();
    const updated = [admin, ...current.filter(a => a.id !== admin.id)];
    localStorage.setItem('pritilagnik_admins', JSON.stringify(updated));
  } catch (e) {}

  try {
    const docRef = doc(db, ADMINS_COL, admin.id);
    await setDoc(docRef, admin);
  } catch (err) {
    console.warn('Firestore saveAdminUser warning:', err);
  }
}

export async function removeAdminUser(id: string): Promise<void> {
  try {
    const current = await fetchAllAdmins();
    const updated = current.filter(a => a.id !== id);
    localStorage.setItem('pritilagnik_admins', JSON.stringify(updated));
  } catch (e) {}

  try {
    const docRef = doc(db, ADMINS_COL, id);
    await deleteDoc(docRef);
  } catch (err) {
    console.warn('Firestore removeAdminUser warning:', err);
  }
}

// ==================== EVENT DOCUMENTS ====================
const DOCUMENTS_COL = 'event_documents';

export async function fetchAllEventDocuments(): Promise<EventDocument[]> {
  const defaultDocs: EventDocument[] = [
    
  ];

  try {
    const colRef = collection(db, DOCUMENTS_COL);
    const snap = await getDocs(colRef);
    if (!snap.empty) {
      const docs: EventDocument[] = [];
      snap.forEach(d => docs.push(d.data() as EventDocument));
      localStorage.setItem('pritilagnik_documents', JSON.stringify(docs));
      return docs;
    }
  } catch (err) {
    console.warn('Fetching documents failed, fallback to local cache:', err);
  }

  try {
    const stored = localStorage.getItem('pritilagnik_documents');
    return stored ? JSON.parse(stored) : defaultDocs;
  } catch (e) {
    return defaultDocs;
  }
}

export async function saveEventDocument(docItem: EventDocument): Promise<void> {
  try {
    const current = await fetchAllEventDocuments();
    const updated = [docItem, ...current.filter(d => d.id !== docItem.id)];
    localStorage.setItem('pritilagnik_documents', JSON.stringify(updated));
  } catch (e) {}

  try {
    const docRef = doc(db, DOCUMENTS_COL, docItem.id);
    await setDoc(docRef, docItem);
  } catch (err) {
    console.warn('Firestore saveEventDocument warning:', err);
  }
}

export async function removeEventDocument(id: string): Promise<void> {
  try {
    const current = await fetchAllEventDocuments();
    const updated = current.filter(d => d.id !== id);
    localStorage.setItem('pritilagnik_documents', JSON.stringify(updated));
  } catch (e) {}

  try {
    const docRef = doc(db, DOCUMENTS_COL, id);
    await deleteDoc(docRef);
  } catch (err) {
    console.warn('Firestore removeEventDocument warning:', err);
  }
}

// ==================== DYNAMIC GALLERY ITEMS ====================
const GALLERY_COL = 'gallery_items';

const LEGACY_GALLERY_CATEGORIES: Record<string, GalleryCategory> = {
  Rituals: 'General',
  Seva: 'Publicity and Outreach',
  'Past Gatherings': 'Past Events',
  Prasadam: 'Bhandara (Holy Feast)',
  Cultural: 'Cultural Programme',
  Venue: 'Venue & Grounds'
};

function normalizeGalleryItem(item: GalleryItem): GalleryItem {
  const category = GALLERY_CATEGORIES.includes(item.category)
    ? item.category
    : LEGACY_GALLERY_CATEGORIES[item.category] || 'General';
  return { ...item, category };
}

export async function fetchDynamicGalleryItems(): Promise<GalleryItem[]> {
  const fallbackGallery: GalleryItem[] = [
    {
      id: "gal-1",
      type: "image",
      title: "Divine Portrait of Sree Sree Thakur Anukulchandra",
      category: "General",
      url: "/src/assets/images/sree_sree_thakur.webp",
      thumbnail: "/src/assets/images/sree_sree_thakur.webp",
      description: "The divine countenance and compassionate gaze guiding millions along the path of existential elevation.",
      year: "Sacred Archival"
    },
    {
      id: "gal-2",
      type: "image",
      title: "Jagat Janani Sree Sree Boroma",
      category: "General",
      url: "/src/assets/images/sree_sree_boroma.webp",
      thumbnail: "/src/assets/images/sree_sree_boroma.webp",
      description: "Embodiment of universal motherhood, compassion, and divine maternal grace.",
      year: "Sacred Archival"
    },
    {
      id: "gal-3",
      type: "image",
      title: "Revered Boroda (Amarendranath Chakravarty)",
      category: "Past Events",
      url: "/src/assets/images/sree_sree_boroda.webp",
      thumbnail: "/src/assets/images/sree_sree_boroda.webp",
      description: "The architect of mass organizational seva, Anandabazar, and spiritual conventions.",
      year: "Sacred Archival"
    },
    {
      id: "gal-4",
      type: "image",
      title: "Revered Acharyadev",
      category: "Past Events",
      url: "/src/assets/images/sree_sree_acharya.webp",
      thumbnail: "/src/assets/images/sree_sree_acharya.webp",
      description: "Leading the global spiritual mission of love, eco-harmony, and universal peace.",
      year: "Contemporary"
    }
  ];

  try {
    const colRef = collection(db, GALLERY_COL);
    const snap = await getDocs(colRef);
    if (!snap.empty) {
      const items: GalleryItem[] = [];
      snap.forEach(d => items.push(normalizeGalleryItem(d.data() as GalleryItem)));
      // Merge with default archival items
      const mergedMap = new Map<string, GalleryItem>();
      items.forEach(i => mergedMap.set(i.id, i));
      fallbackGallery.forEach(i => {
        if (!mergedMap.has(i.id)) mergedMap.set(i.id, i);
      });
      const list = sortGalleryItems(Array.from(mergedMap.values()));
      localStorage.setItem('pritilagnik_gallery', JSON.stringify(list));
      return list;
    }
  } catch (err) {
    console.warn('Fetching gallery failed, fallback to local cache:', err);
  }

  try {
    const stored = localStorage.getItem('pritilagnik_gallery');
    return stored
      ? sortGalleryItems((JSON.parse(stored) as GalleryItem[]).map(normalizeGalleryItem))
      : fallbackGallery;
  } catch (e) {
    return fallbackGallery;
  }
}

export async function saveGalleryItem(item: GalleryItem): Promise<void> {
  try {
    const current = await fetchDynamicGalleryItems();
    const updated = [item, ...current.filter(i => i.id !== item.id)];
    localStorage.setItem('pritilagnik_gallery', JSON.stringify(updated));
  } catch (e) {}

  try {
    const docRef = doc(db, GALLERY_COL, item.id);
    await setDoc(docRef, item);
  } catch (err) {
    console.warn('Firestore saveGalleryItem warning:', err);
  }
}

export async function removeGalleryItem(id: string): Promise<void> {
  try {
    const current = await fetchDynamicGalleryItems();
    const updated = current.filter(i => i.id !== id);
    localStorage.setItem('pritilagnik_gallery', JSON.stringify(updated));
  } catch (e) {}

  try {
    const docRef = doc(db, GALLERY_COL, id);
    await deleteDoc(docRef);
  } catch (err) {
    console.warn('Firestore removeGalleryItem warning:', err);
  }
}

// ==================== RECEPTION COMMITTEE & CONTACTS ====================
const RECEPTION_CONTACTS_COL = 'reception_contacts';
const RECEPTION_CONTACTS_CONFIG = doc(db, 'site_settings', 'reception_contacts');
const RECEPTION_CONTACTS_LOCAL_KEY = 'pritilagnik_reception_contacts';

const DEFAULT_RECEPTION_CONTACTS: ReceptionContact[] = [
  {
    id: 'desk-bihung',
    type: 'desk',
    name: 'Dr. Bihung Brahma',
    role: 'Information',
    label: 'For details of programme',
    phone: '+918472014223'
  },
  {
    id: 'desk-mahananda',
    type: 'desk',
    name: 'Mahananda Brahma',
    role: 'Information',
    label: 'For details of programme',
    phone: '+919954287105'
  },
  {
    id: 'committee-bihung',
    type: 'committee',
    name: 'Dr. Bihung Brahma',
    role: 'Information'
  },
  {
    id: 'committee-mahananda',
    type: 'committee',
    name: 'Mahananda Brahma',
    role: 'Information'
  }
];

function readReceptionContactsCache(): ReceptionContact[] | null {
  try {
    const stored = localStorage.getItem(RECEPTION_CONTACTS_LOCAL_KEY);
    return stored === null ? null : JSON.parse(stored) as ReceptionContact[];
  } catch (error) {
    console.warn('Reading reception contacts from local cache failed:', error);
    return null;
  }
}

function cacheReceptionContacts(contacts: ReceptionContact[]): void {
  try {
    localStorage.setItem(RECEPTION_CONTACTS_LOCAL_KEY, JSON.stringify(contacts));
  } catch (error) {
    console.warn('Caching reception contacts locally failed:', error);
  }
}

export async function fetchReceptionContacts(): Promise<ReceptionContact[]> {
  try {
    const [configSnapshot, contactsSnapshot] = await Promise.all([
      getDoc(RECEPTION_CONTACTS_CONFIG),
      getDocs(collection(db, RECEPTION_CONTACTS_COL))
    ]);
    const isConfigured = configSnapshot.exists() && configSnapshot.data().configured === true;

    if (isConfigured || !contactsSnapshot.empty) {
      const contacts = contactsSnapshot.docs.map(snapshot => ({
        ...(snapshot.data() as ReceptionContact),
        id: snapshot.id
      }));
      cacheReceptionContacts(contacts);
      return contacts;
    }
  } catch (error) {
    console.warn('Fetching reception contacts failed, checking local cache:', error);
  }

  const cachedContacts = readReceptionContactsCache();
  if (cachedContacts) return cachedContacts;

  cacheReceptionContacts(DEFAULT_RECEPTION_CONTACTS);
  return DEFAULT_RECEPTION_CONTACTS;
}

export async function saveReceptionContacts(contacts: ReceptionContact[]): Promise<boolean> {
  cacheReceptionContacts(contacts);

  try {
    const collectionRef = collection(db, RECEPTION_CONTACTS_COL);
    const existingSnapshot = await getDocs(collectionRef);
    const activeIds = new Set(contacts.map(contact => contact.id));
    const deletions = existingSnapshot.docs
      .filter(snapshot => !activeIds.has(snapshot.id))
      .map(snapshot => deleteDoc(snapshot.ref));
    const saves = contacts.map(contact =>
      setDoc(doc(db, RECEPTION_CONTACTS_COL, contact.id), contact)
    );

    await Promise.all([...deletions, ...saves]);
    await setDoc(RECEPTION_CONTACTS_CONFIG, { configured: true });
    return true;
  } catch (error) {
    console.warn('Firestore saveReceptionContacts warning:', error);
    return false;
  }
}

// ==================== FEEDBACK SUBMISSIONS ====================
const FEEDBACK_COL = 'feedback';

export async function saveFeedback(record: FeedbackRecord): Promise<void> {
  try {
    const local = getLocalFeedback();
    const updated = [record, ...local];
    localStorage.setItem('pritilagnik_feedback', JSON.stringify(updated));
  } catch (e) {}

  try {
    const docRef = doc(db, FEEDBACK_COL, record.id);
    await setDoc(docRef, record);
  } catch (err) {
    console.warn('Firestore saveFeedback warning:', err);
  }
}

export async function fetchAllFeedback(): Promise<FeedbackRecord[]> {
  try {
    const colRef = collection(db, FEEDBACK_COL);
    const snap = await getDocs(colRef);
    if (!snap.empty) {
      const records: FeedbackRecord[] = [];
      snap.forEach(d => records.push(d.data() as FeedbackRecord));
      localStorage.setItem('pritilagnik_feedback', JSON.stringify(records));
      return records;
    }
  } catch (err) {
    console.warn('Fetching feedback failed, using local cache:', err);
  }

  return getLocalFeedback();
}

export function getLocalFeedback(): FeedbackRecord[] {
  try {
    const stored = localStorage.getItem('pritilagnik_feedback');
    return stored ? JSON.parse(stored) : [];
  } catch (e) {
    return [];
  }
}

// Helper to remove undefined properties before saving objects to Firestore
function cleanFirestoreObject<T extends Record<string, any>>(obj: T): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      clean[key] = value;
    }
  }
  return clean;
}

// ==================== COMMITTEE MEMBERS ====================
const COMMITTEE_COL = 'committee_members';

export async function fetchCommitteeMembers(): Promise<CommitteeMember[]> {
  const mergedMap = new Map<string, CommitteeMember>();

  // 1. Fetch from Firestore
  try {
    const colRef = collection(db, COMMITTEE_COL);
    const snap = await getDocs(colRef);
    snap.forEach(docSnap => {
      const data = docSnap.data() as CommitteeMember;
      const id = data.id || docSnap.id;
      mergedMap.set(id, { ...data, id });
    });
  } catch (err) {
    console.warn('Fetching committee members failed, fallback to local cache:', err);
  }

  // 3. Merge with local storage cache
  try {
    const stored = localStorage.getItem('pritilagnik_committee');
    if (stored) {
      const local: CommitteeMember[] = JSON.parse(stored);
      local.forEach(m => {
        mergedMap.set(m.id, m);
      });
    }
  } catch (e) {}

  const mergedList = Array.from(mergedMap.values());
  try {
    localStorage.setItem('pritilagnik_committee', JSON.stringify(mergedList));
  } catch (e) {}

  return mergedList;
}

export async function saveCommitteeMember(member: CommitteeMember): Promise<void> {
  const cleanMember = cleanFirestoreObject(member);
  try {
    const current = await fetchCommitteeMembers();
    const updated = [member, ...current.filter(m => m.id !== member.id)];
    localStorage.setItem('pritilagnik_committee', JSON.stringify(updated));
  } catch (e) {}

  try {
    const docRef = doc(db, COMMITTEE_COL, member.id);
    await setDoc(docRef, cleanMember);
  } catch (err) {
    console.warn('Firestore saveCommitteeMember warning:', err);
  }
}

export async function deleteCommitteeMember(id: string): Promise<void> {
  try {
    const current = await fetchCommitteeMembers();
    const updated = current.filter(m => m.id !== id);
    localStorage.setItem('pritilagnik_committee', JSON.stringify(updated));
  } catch (e) {}

  try {
    const docRef = doc(db, COMMITTEE_COL, id);
    await deleteDoc(docRef);
  } catch (err) {
    console.warn('Firestore deleteCommitteeMember warning:', err);
  }
}

// ==================== ORGANISING TEAMS (VOLUNTEERS) ====================
const TEAMS_COL = 'organising_teams';

export async function fetchOrganisingTeams(): Promise<OrganisingTeam[]> {
  const mergedMap = new Map<string, OrganisingTeam>();

  try {
    const colRef = collection(db, TEAMS_COL);
    const snap = await getDocs(colRef);
    snap.forEach(docSnap => {
      const data = docSnap.data() as OrganisingTeam;
      const id = data.id || docSnap.id;
      mergedMap.set(id, { ...data, id });
    });
  } catch (err) {
    console.warn('Fetching organising teams failed, fallback to local cache:', err);
  }

  try {
    const stored = localStorage.getItem('pritilagnik_teams');
    if (stored) {
      const local: OrganisingTeam[] = JSON.parse(stored);
      local.forEach(t => {
        mergedMap.set(t.id, t);
      });
    }
  } catch (e) {}

  const mergedList = Array.from(mergedMap.values());
  try {
    localStorage.setItem('pritilagnik_teams', JSON.stringify(mergedList));
  } catch (e) {}

  return mergedList;
}

export async function saveOrganisingTeam(team: OrganisingTeam): Promise<void> {
  const cleanTeam = cleanFirestoreObject(team);
  try {
    const current = await fetchOrganisingTeams();
    const updated = [team, ...current.filter(t => t.id !== team.id)];
    localStorage.setItem('pritilagnik_teams', JSON.stringify(updated));
  } catch (e) {}

  try {
    const docRef = doc(db, TEAMS_COL, team.id);
    await setDoc(docRef, cleanTeam);
  } catch (err) {
    console.warn('Firestore saveOrganisingTeam warning:', err);
  }
}

export async function deleteOrganisingTeam(id: string): Promise<void> {
  try {
    const current = await fetchOrganisingTeams();
    const updated = current.filter(t => t.id !== id);
    localStorage.setItem('pritilagnik_teams', JSON.stringify(updated));
  } catch (e) {}

  try {
    const docRef = doc(db, TEAMS_COL, id);
    await deleteDoc(docRef);
  } catch (err) {
    console.warn('Firestore deleteOrganisingTeam warning:', err);
  }
}

// ==================== ACCOMMODATIONS & HOTELS ====================
const ACCOMMODATIONS_COL = 'accommodations';

export async function fetchAccommodations(): Promise<AccommodationOption[]> {
  const mergedMap = new Map<string, AccommodationOption>();

  try {
    const colRef = collection(db, ACCOMMODATIONS_COL);
    const snap = await getDocs(colRef);
    snap.forEach(docSnap => {
      const data = docSnap.data() as AccommodationOption;
      const id = data.id || docSnap.id;
      mergedMap.set(id, { ...data, id });
    });
  } catch (err) {
    console.warn('Fetching accommodations failed, fallback to local cache:', err);
  }

  try {
    const stored = localStorage.getItem('pritilagnik_accommodations');
    if (stored) {
      const local: AccommodationOption[] = JSON.parse(stored);
      local.forEach(a => {
        mergedMap.set(a.id, a);
      });
    }
  } catch (e) {}

  const mergedList = Array.from(mergedMap.values());
  try {
    localStorage.setItem('pritilagnik_accommodations', JSON.stringify(mergedList));
  } catch (e) {}

  return mergedList;
}

export async function saveAccommodation(acc: AccommodationOption): Promise<void> {
  const cleanAcc = cleanFirestoreObject(acc);
  try {
    const current = await fetchAccommodations();
    const updated = [acc, ...current.filter(a => a.id !== acc.id)];
    localStorage.setItem('pritilagnik_accommodations', JSON.stringify(updated));
  } catch (e) {}

  try {
    const docRef = doc(db, ACCOMMODATIONS_COL, acc.id);
    await setDoc(docRef, cleanAcc);
  } catch (err) {
    console.warn('Firestore saveAccommodation warning:', err);
  }
}

export async function deleteAccommodation(id: string): Promise<void> {
  try {
    const current = await fetchAccommodations();
    const updated = current.filter(a => a.id !== id);
    localStorage.setItem('pritilagnik_accommodations', JSON.stringify(updated));
  } catch (e) {}

  try {
    const docRef = doc(db, ACCOMMODATIONS_COL, id);
    await deleteDoc(docRef);
  } catch (err) {
    console.warn('Firestore deleteAccommodation warning:', err);
  }
}


