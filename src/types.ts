export type UserRole = 'concepteur' | 'assistant_concepteur' | 'administrateur' | 'sous_administrateur' | 'superviseur' | 'agent';

export interface UserPermissions {
  can_facturer?: boolean;
  can_embarquer?: boolean;
  can_suivre?: boolean;
  can_livrer?: boolean;
  can_retirer?: boolean;
  can_depenser?: boolean;
}

export interface User {
  id: number;
  username: string;
  role: UserRole;
  company_id: number | null;
  status: 'active' | 'inactive' | 'pending';
  full_name: string;
  permissions: UserPermissions;
}

export interface Company {
  id: number;
  name: string;
  contact_info: string;
  twilio_sid?: string;
  twilio_auth_token?: string;
  twilio_phone_number?: string;
}

export type ParcelStatus = 'depot' | 'embarque' | 'suivi' | 'livrable' | 'retire';
export type PaymentStatus = 'paid' | 'due';

export interface Parcel {
  id: number;
  code: string;
  withdrawal_code: string;
  withdrawal_authorized: boolean;
  sender_name: string;
  sender_contact: string;
  receiver_name: string;
  receiver_contact: string;
  details: string;
  price: number;
  currency: string;
  destination_city: string;
  status: ParcelStatus;
  payment_status: PaymentStatus;
  payment_method?: string;
  photo_url?: string;
  loading_photo_url?: string;
  delivery_slip_url?: string;
  tracking_confirmed_at?: string;
  arrival_confirmed_at?: string;
  estimated_arrival_at?: string;
  collection_id?: number;
  company_id: number;
  agent_id: number;
  created_at: string;
  updated_at: string;
}

export interface CityAddress {
  id: number;
  company_id: number;
  city: string;
  address: string;
  contact: string;
}

export interface Collection {
  id: number;
  code: string;
  company_id: number;
  agency_name?: string;
  driver_name?: string;
  vehicle_plate?: string;
  created_at: string;
}

export interface Transaction {
  id: number;
  company_id: number;
  parcel_id?: number;
  agent_id: number;
  type: 'income' | 'expense';
  amount: number;
  currency: string;
  description: string;
  category: string;
  created_at: string;
}

export interface ChatMessage {
  id: number;
  user_id: number;
  full_name: string;
  role: string;
  content: string;
  recipient_id?: number;
  recipient_name?: string;
  parcel_id?: number;
  created_at: string;
}

export interface Notification {
  id: number;
  company_id: number | null;
  user_id: number | null;
  type: 'delayed_parcel' | 'new_transaction' | 'system';
  title: string;
  content: string;
  is_read: boolean;
  created_at: string;
}
