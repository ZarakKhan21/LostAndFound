export type Level = { level: string; nextLevel: string | null; pointsToNext: number; nextAt: number | null };
export type User = Level & { id: string; name: string; firstName: string; email: string; role: 'student' | 'staff'; staffDesk: string | null; createdAt: string; points: number; unreadNotifications: number };
export type ItemStatus = 'available' | 'claimed' | 'returned' | 'withdrawn';
export type Item = {
  id: string; category: string; categoryLabel: string; title: string;
  place: { id: string; name: string; detail: string | null; x: number | null; y: number | null };
  foundAt: string; createdAt: string; returnedAt: string | null; question: string;
  handover: { spotId: string; spotName: string; availability: string | null; holdAtOffice: boolean; officeReceivedAt: string | null };
  imageUrl: string; status: ItemStatus; finder: Level & { firstName: string; points: number };
};
export type Viewer = {
  signedIn: boolean; isFinder: boolean; isClaimant: boolean; canSeeOriginal: boolean; originalUrl?: string;
  lockedUntil?: string | null; attemptsLeft?: number; blocked?: boolean; canVerify?: boolean; wrongAnswers?: number;
  conversationId?: string | null; confirmations?: { finder: boolean; owner: boolean };
};
export type Story = {
  id: string; headline: string; category: string; categoryLabel: string; foundPlace: string; handoverSpot: string; durationMinutes: number; pointsAwarded: number;
  thankNote: string | null; thanksCount: number; createdAt: string; finder: Level & { firstName: string; points: number };
  viewer: { isOwner: boolean; isFinder: boolean; thanked: boolean };
  timeline?: { foundAt: string; reportedAt: string; verifiedAt: string | null; returnedAt: string; via: 'handover' | 'office' };
};
export type Meta = {
  categories: { id: string; label: string; noun: string }[];
  zones: { id: string; name: string; x: number; y: number; w: number; h: number }[];
  handoverSpots: { id: string; name: string; hours: string; canHold: boolean }[];
  suggestedQuestions: Record<string, string[]>;
  reportReasons: { id: string; label: string }[];
  trust: { rules: { key: string; delta: number; label: string }[]; levels: { name: string; min: number }[]; fastReturnMinutes: number };
  limits: { maxAttempts: number; lockMinutes: number; maxUploadMb: number };
};
export type Message = { id: number; kind: 'text' | 'system' | 'proposal'; body: string; createdAt: string; from: 'me' | 'them' | 'system'; proposal?: { spotId: string; spotName: string; time: string; status: 'pending' | 'accepted' | 'declined' | 'superseded' } };
export type Conversation = {
  id: string; role: 'finder' | 'owner'; other: Level & { id: string; firstName: string; points: number };
  item: { id: string; title: string; status: ItemStatus; category: string; placeName: string; defaultSpotId: string; defaultSpotName: string; photoUrl: string };
  plan: { spotId: string; spotName: string; time: string } | null; confirmations: { finder: boolean; owner: boolean }; blocked: boolean; storyId: string | null; messages: Message[];
};
