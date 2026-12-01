export type ConsultationStatus = "new" | "confirmed" | "in_progress" | "completed" | "cancelled";
export type ConsultationFormat = "office" | "online" | "phone";

export interface Service {
  id: number;
  slug: string;
  title: string;
  summary: string;
  description: string;
  icon: string;
  price_from: number | null;
}

export interface AdminService extends Service {
  sort_order: number;
  is_active: boolean;
  consultations_count: number;
  created_at: string;
  updated_at: string;
}

export interface Lawyer {
  id: number;
  full_name: string;
  position: string;
  specialization: string;
  experience_years: number;
  bio: string;
  photo_url: string | null;
}

export interface AdminLawyer extends Lawyer {
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Consultation {
  id: number;
  code: string;
  full_name: string;
  phone: string;
  email: string | null;
  format: ConsultationFormat;
  preferred_date: string;
  preferred_time: string;
  message: string;
  status: ConsultationStatus;
  admin_note: string;
  created_at: string;
  updated_at: string;
  service_id: number | null;
  service_title: string | null;
  lawyer_id: number | null;
  lawyer_name: string | null;
  source: "web" | "telegram";
}

export interface StatusLookup {
  code: string;
  status: ConsultationStatus;
  format: ConsultationFormat;
  preferred_date: string;
  preferred_time: string;
  created_at: string;
  updated_at: string;
  service_title: string | null;
  lawyer_name: string | null;
}

export interface ContactMessage {
  id: number;
  full_name: string;
  phone: string;
  email: string | null;
  subject: string;
  body: string;
  is_read: boolean;
  created_at: string;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Admin {
  id: number;
  email: string;
  name: string;
}

export interface Stats {
  counts: Record<ConsultationStatus | "total" | "today", number>;
  unread_messages: number;
  daily: { day: string; n: number }[];
  by_service: { title: string; n: number }[];
  recent: Pick<Consultation, "id" | "code" | "full_name" | "phone" | "status" | "preferred_date" | "preferred_time" | "created_at" | "service_title" | "source">[];
}
