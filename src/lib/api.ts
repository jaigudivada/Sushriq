/**
 * Sushriq Client API Layer
 * Connects directly to the local Express backend on /api and WebSocket on /ws.
 */

export interface ApiError {
  code: string;
  message: string;
}

export async function apiFetch<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(endpoint, {
    ...options,
    headers,
    credentials: 'include', // Sends httpOnly session cookie
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const error: ApiError = data?.error || {
      code: 'REQUEST_FAILED',
      message: res.statusText || 'An unexpected error occurred.',
    };
    throw error;
  }

  return data as T;
}

// -------------------------------------------------------------
// AUTHENTICATION API
// -------------------------------------------------------------
export const authApi = {
  async getMe() {
    return apiFetch<{ status: 'authenticated' | 'anonymous'; user: any; patient?: any }>('/api/auth/me');
  },

  async loginStaff(email: string, pass: string) {
    return apiFetch<{ user: any }>('/api/auth/staff/login', {
      method: 'POST',
      body: JSON.stringify({ email, password: pass }),
    });
  },

  async requestOtp(phone: string) {
    return apiFetch<{ message: string; devOtp?: string }>('/api/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    });
  },

  async verifyOtp(phone: string, code: string) {
    return apiFetch<{ user?: any; patient?: any; requiresRegistration?: boolean; phone?: string }>('/api/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ phone, code }),
    });
  },

  async registerPatient(data: {
    phone: string;
    name: string;
    age: number;
    gender: string;
    bloodGroup: string;
    allergies?: string;
    chronicConditions?: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
    emergencyContactRelation: string;
  }) {
    return apiFetch<{ user: any; patient: any }>('/api/auth/patient/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async logout() {
    return apiFetch('/api/auth/logout', { method: 'POST' });
  },

  async changePassword(newPassword: string) {
    return apiFetch('/api/auth/password/change', {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    });
  },

  async resetPassword(userId: string, newPassword: string) {
    return apiFetch('/api/auth/password/reset', {
      method: 'POST',
      body: JSON.stringify({ userId, newPassword }),
    });
  },
};

// -------------------------------------------------------------
// HOSPITALS API
// -------------------------------------------------------------
export const hospitalsApi = {
  async list() {
    const res = await apiFetch<{ hospitals: any[] }>('/api/hospitals');
    return res.hospitals;
  },

  async create(data: {
    name: string;
    code: string;
    city: string;
    address: string;
    contactNumber: string;
    email: string;
    departments?: string[];
  }) {
    return apiFetch('/api/hospitals', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async toggleStatus(id: string, currentStatus: string) {
    const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
    return apiFetch(`/api/hospitals/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: newStatus }),
    });
  },

  async delete(id: string) {
    return apiFetch(`/api/hospitals/${id}`, { method: 'DELETE' });
  },
};

// -------------------------------------------------------------
// STAFF API
// -------------------------------------------------------------
export const staffApi = {
  async list(hospitalId?: string, role?: string) {
    const params = new URLSearchParams();
    if (hospitalId) params.set('hospitalId', hospitalId);
    if (role) params.set('role', role);
    const res = await apiFetch<{ staff: any[] }>(`/api/staff?${params.toString()}`);
    return res.staff;
  },

  async create(data: {
    name: string;
    email: string;
    password: string;
    role: string;
    hospitalId: string;
    specialty?: string;
    qualifications?: string;
  }) {
    return apiFetch('/api/staff', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async toggleStatus(id: string) {
    return apiFetch(`/api/staff/${id}/status`, { method: 'PATCH' });
  },

  async delete(id: string) {
    return apiFetch(`/api/staff/${id}`, { method: 'DELETE' });
  },
};

// -------------------------------------------------------------
// DOCTOR API
// -------------------------------------------------------------
export const doctorApi = {
  async getDirectory(city?: string, specialty?: string) {
    const params = new URLSearchParams();
    if (city && city !== 'All cities') params.set('city', city);
    if (specialty && specialty !== 'All specialties') params.set('specialty', specialty);
    const res = await apiFetch<{ doctors: any[] }>(`/api/doctors/directory?${params.toString()}`);
    return res.doctors;
  },

  async getMe() {
    const res = await apiFetch<{ doctor: any }>('/api/doctors/me');
    return res.doctor;
  },

  async setAvailability(isAvailable: boolean) {
    return apiFetch('/api/doctors/me/availability', {
      method: 'PATCH',
      body: JSON.stringify({ isAvailable }),
    });
  },

  async getQueue() {
    const res = await apiFetch<{ queue: any[] }>('/api/doctors/me/queue');
    return res.queue;
  },

  async getIncoming() {
    const res = await apiFetch<{ incoming: any | null }>('/api/doctors/me/incoming');
    return res.incoming;
  },
};

// -------------------------------------------------------------
// PATIENT API
// -------------------------------------------------------------
export const patientApi = {
  async getMe() {
    const res = await apiFetch<{ patient: any }>('/api/patients/me');
    return res.patient;
  },

  async search(query: string) {
    const res = await apiFetch<{ patients: any[] }>(`/api/patients/search?q=${encodeURIComponent(query)}`);
    return res.patients;
  },

  async lookupPassport(query: string) {
    const res = await apiFetch<{ passport: any }>(`/api/patients/lookup?q=${encodeURIComponent(query)}`);
    return res.passport;
  },

  async getConsentedSummary(patientId: string) {
    const res = await apiFetch<{ summary: any }>(`/api/patients/${patientId}/summary`);
    return res.summary;
  },
};

// -------------------------------------------------------------
// QUEUE API (OPD Visits)
// -------------------------------------------------------------
export const queueApi = {
  async getHospitalQueue(hospitalId: string) {
    const res = await apiFetch<{ queue: any[] }>(`/api/queue/hospital/${hospitalId}`);
    return res.queue;
  },

  async getActiveSession() {
    const res = await apiFetch<{ session: any | null }>('/api/queue/active');
    return res.session;
  },

  async getByOpNumber(opNumber: string) {
    const res = await apiFetch<{ session: any }>(`/api/queue/op/${encodeURIComponent(opNumber)}`);
    return res.session;
  },

  async checkIn(data: { patientId: string; hospitalId: string; doctorId?: string }) {
    const res = await apiFetch<{ message: string; session: any }>('/api/queue/check-in', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res.session;
  },

  async updateStatus(id: string, status: string) {
    return apiFetch(`/api/queue/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },
};

// -------------------------------------------------------------
// RECORDS API
// -------------------------------------------------------------
export const recordsApi = {
  async getPatientRecords(patientId: string) {
    const res = await apiFetch<{ records: any[] }>(`/api/records/patient/${patientId}`);
    return res.records;
  },

  async uploadRecord(formData: FormData) {
    return apiFetch<{ message: string; recordId: string; fileUrl: string | null }>('/api/records/upload', {
      method: 'POST',
      body: formData,
    });
  },
};

// -------------------------------------------------------------
// CONSULTATION API (Tele-Clinic)
// -------------------------------------------------------------
export const consultationApi = {
  async request(doctorId: string, consentScope = 'summary_and_prescriptions') {
    const res = await apiFetch<{ message: string; consultation: any }>('/api/consultations/request', {
      method: 'POST',
      body: JSON.stringify({ doctorId, consentScope }),
    });
    return res.consultation;
  },

  async get(id: string) {
    const res = await apiFetch<{ consultation: any }>(`/api/consultations/${id}`);
    return res.consultation;
  },

  async accept(id: string) {
    return apiFetch(`/api/consultations/${id}/accept`, { method: 'POST' });
  },

  async decline(id: string) {
    return apiFetch(`/api/consultations/${id}/decline`, { method: 'POST' });
  },

  async end(id: string) {
    return apiFetch<{ message: string; durationSeconds: number }>(`/api/consultations/${id}/end`, { method: 'POST' });
  },

  async getMessages(id: string) {
    const res = await apiFetch<{ messages: any[] }>(`/api/consultations/${id}/messages`);
    return res.messages;
  },

  async sendMessage(id: string, content: string) {
    return apiFetch(`/api/consultations/${id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
  },

  async createPrescription(id: string, data: {
    diagnosis: string;
    medications: Array<{ name: string; dosage: string; frequency: string; duration: string; instructions?: string }>;
    advice?: string;
    followUpDate?: string;
  }) {
    return apiFetch<{ message: string; rxNumber: string; prescriptionId: string }>(`/api/consultations/${id}/prescription`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};

// -------------------------------------------------------------
// CATALOG API (Transparent Pricing)
// -------------------------------------------------------------
export const catalogApi = {
  async getMedicines(search?: string, category?: string) {
    const params = new URLSearchParams();
    if (search) params.set('q', search);
    if (category && category !== 'All') params.set('category', category);
    const res = await apiFetch<{ medicines: any[] }>(`/api/catalog/medicines?${params.toString()}`);
    return res.medicines;
  },

  async getProcedures(search?: string, category?: string) {
    const params = new URLSearchParams();
    if (search) params.set('q', search);
    if (category && category !== 'All') params.set('category', category);
    const res = await apiFetch<{ procedures: any[] }>(`/api/catalog/procedures?${params.toString()}`);
    return res.procedures;
  },
};

// -------------------------------------------------------------
// WEBSOCKET FACTORY
// -------------------------------------------------------------
export function createWebSocket(onMessage: (msg: any) => void): WebSocket {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.host;
  const ws = new WebSocket(`${protocol}//${host}/ws`);

  ws.onmessage = (event) => {
    try {
      const parsed = JSON.parse(event.data);
      onMessage(parsed);
    } catch {
      // ignore
    }
  };

  return ws;
}
