export type PlatformRole = 'user' | 'super_admin';
export type WorkspaceType = 'personal' | 'business' | 'organization' | 'community';
export type WorkspaceRole =
  | 'owner'
  | 'admin'
  | 'manager'
  | 'staff'
  | 'finance'
  | 'inventory_staff'
  | 'viewer'
  | 'community_admin'
  | 'member';
export type SubscriptionPlan = 'free' | 'personal_pro' | 'business' | 'enterprise';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  demoMode?: boolean;
  platformRole: PlatformRole;
  emailVerified: boolean;
  onboardingCompleted: boolean;
  primaryPurpose?: string;
  plan: SubscriptionPlan;
  status: 'active' | 'suspended';
  createdAt: string;
}

export interface UserProfile {
  userId: string;
  headline: string;
  bio: string;
  phone: string;
  location: string;
  avatarUrl: string;
  timezone: string;
  updatedAt: string;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  slug: string;
  type: WorkspaceType;
  description: string;
  currency: string;
  industry: string;
  ownerId: string;
  verificationStatus: 'unverified' | 'pending' | 'verified' | 'rejected';
  status: 'active' | 'archived';
  createdAt: string;
  ownerPlan?: SubscriptionPlan;
  role: WorkspaceRole;
  department: string | null;
  permissions: string[];
}

export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'completed';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface Task {
  id: string;
  workspaceId: string;
  projectId: string | null;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  dueDate: string;
  estimatedMinutes: number;
  loggedMinutes: number;
  attachments: { id: string; name: string; sizeLabel: string; url: string }[];
  comments: { id: string; userId: string; authorName: string; body: string; createdAt: string }[];
  createdBy: string;
  createdAt: string;
}

export interface Project {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  status: 'planning' | 'active' | 'on_hold' | 'completed';
  progress: number;
  deadline: string;
  department?: string;
  memberIds: string[];
  createdBy: string;
  createdAt: string;
}

export interface Goal {
  id: string;
  workspaceId: string;
  title: string;
  category: string;
  currentValue: number;
  targetValue: number;
  unit: string;
  deadline: string;
  ownerId: string;
  createdAt: string;
}

export interface TimeEntry {
  id: string;
  workspaceId: string;
  taskId: string | null;
  taskTitle: string;
  userId: string;
  minutes: number;
  note: string;
  loggedAt: string;
}

export interface BusinessProfile {
  workspaceId: string;
  businessName: string;
  category: string;
  description: string;
  logoUrl: string;
  coverUrl: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  operatingHours: string;
  isPublic: boolean;
  updatedAt: string;
}

export interface Product {
  id: string;
  workspaceId: string;
  sku: string;
  name: string;
  category: string;
  description: string;
  price: number;
  cost: number;
  stock: number;
  minStock: number;
  imageUrl: string;
  supplierId: string | null;
  status: 'active' | 'draft' | 'archived';
  createdAt: string;
}

export interface Customer {
  id: string;
  workspaceId: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  notes: string;
  createdAt: string;
  orderCount?: number;
  totalSpent?: number;
}

export interface Supplier {
  id: string;
  workspaceId: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  category: string;
  leadTimeDays: number;
  createdAt: string;
}

export type OrderStatus = 'pending' | 'processing' | 'completed' | 'cancelled';

export interface Order {
  id: string;
  workspaceId: string;
  orderNumber: string;
  customerId: string | null;
  customerName: string;
  items: { productId: string; productName: string; quantity: number; unitPrice: number; subtotal: number }[];
  totalAmount: number;
  status: OrderStatus;
  notes: string;
  createdBy: string;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  workspaceId: string;
  productId: string;
  productName: string;
  type: 'stock_in' | 'stock_out' | 'adjustment';
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  referenceId?: string;
  actorId: string;
  createdAt: string;
}

export interface FinancialTransaction {
  id: string;
  workspaceId: string;
  type: 'income' | 'expense';
  category: string;
  amount: number;
  description: string;
  accountName: string;
  date: string;
  referenceId?: string;
  createdBy: string;
  createdAt: string;
}

export interface Budget {
  id: string;
  workspaceId: string;
  category: string;
  limitAmount: number;
  period: string;
  spent?: number;
  createdAt: string;
}

export interface ReceivablePayable {
  id: string;
  workspaceId: string;
  kind: 'receivable' | 'payable';
  counterparty: string;
  amount: number;
  dueDate: string;
  status: 'open' | 'settled';
  notes: string;
  createdAt: string;
}

export interface MarketplaceListing {
  id: string;
  workspaceId: string;
  kind: 'product' | 'service' | 'business';
  title: string;
  sellerName: string;
  category: string;
  priceLabel: string;
  numericPrice: number;
  location: string;
  description: string;
  imageUrl: string;
  verified: boolean;
  moderationStatus: 'approved' | 'pending' | 'flagged';
  createdAt: string;
}

export interface MarketplaceInquiry {
  id: string;
  listingId: string;
  listingTitle: string;
  targetWorkspaceId: string;
  senderName: string;
  senderEmail: string;
  senderWorkspaceName: string;
  message: string;
  inquiryType: 'purchase' | 'service' | 'collaboration';
  status: 'new' | 'accepted' | 'declined' | 'replied';
  responseNote?: string;
  createdAt: string;
}

export interface Community {
  id: string;
  workspaceId: string | null;
  name: string;
  category: string;
  description: string;
  coverUrl: string;
  memberCount: number;
  moderationStatus: 'approved' | 'flagged';
  joined?: boolean;
  myRole?: string | null;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  communityId: string;
  authorId: string;
  authorName: string;
  kind: 'discussion' | 'announcement' | 'collaboration';
  title: string;
  body: string;
  likes: number;
  createdAt: string;
}

export interface CommunityEvent {
  id: string;
  communityId: string;
  title: string;
  description: string;
  eventDate: string;
  location: string;
  capacity: number;
  registeredUserIds: string[];
  registered?: boolean;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  workspaceId: string | null;
  title: string;
  message: string;
  category: string;
  read: boolean;
  createdAt: string;
}

export interface AuditLogItem {
  id: string;
  workspaceId: string | null;
  actorId: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}

export interface WorkspaceMemberItem {
  id: string;
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  department?: string;
  joinedAt: string;
  fullName: string;
  email: string;
}
