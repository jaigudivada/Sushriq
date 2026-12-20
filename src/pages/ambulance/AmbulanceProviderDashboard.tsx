import React, { useState, useEffect, useMemo } from 'react';
import { PageContainer } from '../../components/layout/PageContainer';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Input } from '../../components/ui/Input';
import GlideSelect from '../../components/ui/GlideSelect';
import { useAuth } from '../../context/AuthContext';
import { cloudDb } from '../../lib/firestoreDb';
import { sanitizeMobile10 } from '../../lib/patientIdentity';
import {
  AMBULANCE_CITIES,
  AmbulanceUnit,
  AmbulanceBookingRecord,
} from '../../lib/ambulanceData';
import { Ambulance, Plus, Trash2, CheckCircle2, Phone, MapPin } from 'lucide-react';

export default function AmbulanceProviderDashboard() {
  const { user } = useAuth();
  const [units, setUnits] = useState<AmbulanceUnit[]>([]);
  const [bookings, setBookings] = useState<AmbulanceBookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Add/Edit Unit Modal
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<AmbulanceUnit | null>(null);
  const [unitName, setUnitName] = useState('');
  const [baseCity, setBaseCity] = useState(AMBULANCE_CITIES[0].name);
  const [vehicleType, setVehicleType] = useState<AmbulanceUnit['vehicleType']>(
    'Cardiac ICU & Ventilator'
  );
  const [supportsInterCity, setSupportsInterCity] = useState(true);
  const [baseFare, setBaseFare] = useState('2500');
  const [perKmRate, setPerKmRate] = useState('38');
  const [phone, setPhone] = useState(user?.phone || '');
  const [equipmentStr, setEquipmentStr] = useState('Transport Ventilator, Defibrillator, Oxygen');
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [allUnits, allBookings] = await Promise.all([
        cloudDb.getAmbulanceUnits(),
        cloudDb.getAmbulanceRequests(),
      ]);
      setUnits(allUnits);
      setBookings(allBookings);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user?.id]);

  // Scope units strictly to this provider (by providerUserId or matching operatorName)
  const myUnits = useMemo(() => {
    if (!user) return [];
    return units.filter(
      (u) =>
        u.providerUserId === user.id ||
        u.operatorName.toLowerCase() === user.name.toLowerCase()
    );
  }, [units, user]);

  // Scope bookings to this provider's units or operatorName
  const myRequests = useMemo(() => {
    if (!user) return [];
    const myUnitIds = new Set(myUnits.map((u) => u.id));
    return bookings.filter(
      (b) =>
        myUnitIds.has(b.ambulanceId) ||
        b.operatorName.toLowerCase() === user.name.toLowerCase()
    );
  }, [bookings, myUnits, user]);

  const openAddUnit = () => {
    setEditingUnit(null);
    setUnitName('');
    setBaseCity(AMBULANCE_CITIES[0].name);
    setVehicleType('Cardiac ICU & Ventilator');
    setSupportsInterCity(true);
    setBaseFare('2500');
    setPerKmRate('38');
    setPhone(user?.phone || '');
    setEquipmentStr('Transport Ventilator, Defibrillator, Oxygen');
    setUnitModalOpen(true);
  };

  const openEditUnit = (unit: AmbulanceUnit) => {
    setEditingUnit(unit);
    setUnitName(unit.name);
    setBaseCity(unit.baseCity);
    setVehicleType(unit.vehicleType);
    setSupportsInterCity(unit.supportsInterCity);
    setBaseFare(String(unit.baseFare));
    setPerKmRate(String(unit.perKmRate));
    setPhone(unit.phone);
    setEquipmentStr(unit.equipment.join(', '));
    setUnitModalOpen(true);
  };

  const handleSaveUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !unitName.trim() || !phone.trim()) return;

    setSaving(true);
    try {
      const unit: AmbulanceUnit = {
        id: editingUnit?.id || `amb-unit-${Date.now()}`,
        providerUserId: user.id,
        operatorType: 'private',
        name: unitName.trim(),
        operatorName: user.name,
        baseCity,
        vehicleType,
        supportsInterCity,
        maxRangeKm: supportsInterCity ? null : 45,
        etaMinutes: editingUnit?.etaMinutes || 15,
        baseFare: Math.max(0, parseInt(baseFare, 10) || 1500),
        perKmRate: Math.max(1, parseInt(perKmRate, 10) || 30),
        phone: phone.trim(),
        equipment: equipmentStr
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        available: editingUnit ? editingUnit.available : true,
      };
      await cloudDb.upsertAmbulanceUnit(unit);
      setUnitModalOpen(false);
      setToastMsg(editingUnit ? `Updated ${unit.name}.` : `Added ${unit.name} to your fleet.`);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailability = async (unit: AmbulanceUnit) => {
    await cloudDb.upsertAmbulanceUnit({
      ...unit,
      providerUserId: unit.providerUserId || user?.id,
      available: !unit.available,
    });
    setToastMsg(`${unit.name} marked ${!unit.available ? 'Available' : 'Busy / Offline'}.`);
    await loadData();
  };

  const handleDeleteUnit = async (unit: AmbulanceUnit) => {
    if (!window.confirm(`Remove "${unit.name}" from your ambulance listings?`)) return;
    await cloudDb.deleteAmbulanceUnit(unit.id);
    setToastMsg(`Removed ${unit.name}.`);
    await loadData();
  };

  const handleUpdateBooking = async (
    id: string,
    status: 'en_route' | 'completed' | 'cancelled'
  ) => {
    await cloudDb.updateAmbulanceRequestStatus(id, status);
    setToastMsg(`Booking updated to ${status.replace('_', ' ')}.`);
    await loadData();
  };

  return (
    <PageContainer roleName="Ambulance Provider">
      <div className="space-y-8 text-left font-sans">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <PageHeader
            title="Ambulance fleet & dispatch desk"
            subtitle={`Manage vehicles for ${user?.name || 'your EMS fleet'} and respond to local & inter-city hospital transfer requests.`}
          />
          <Button onClick={openAddUnit} className="shrink-0">
            <Plus className="w-4 h-4 mr-1.5" />
            Add ambulance unit
          </Button>
        </div>

        {toastMsg && (
          <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-900 text-[13px] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{toastMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              className="text-[12px] text-emerald-800 font-medium bg-transparent border-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* My Fleet Units */}
        <div className="space-y-3">
          <h2 className="text-[16px] font-semibold text-[#0F172A]">
            My ambulance listings ({myUnits.length})
          </h2>

          {loading ? (
            <p className="text-[13px] text-[#1E293B]">Loading fleet...</p>
          ) : myUnits.length === 0 ? (
            <Card className="p-8 text-center space-y-3">
              <p className="text-[14px] font-medium text-[#0F172A]">No ambulance units listed yet</p>
              <p className="text-[13px] text-[#1E293B]">
                Add your first ambulance unit so patients and hospitals can dispatch you.
              </p>
              <Button size="sm" onClick={openAddUnit}>
                Add ambulance unit
              </Button>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myUnits.map((unit) => (
                <Card key={unit.id} className="p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-[15px] font-semibold text-[#0F172A] flex items-center gap-1.5">
                          <Ambulance className="w-4 h-4 text-[#2563EB]" />
                          {unit.name}
                        </h3>
                        <p className="text-[12px] text-[#1E293B] mt-0.5">
                          {unit.vehicleType} &middot;{' '}
                          {unit.supportsInterCity ? 'Inter-city & Local' : 'Local only'}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                          unit.available
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {unit.available ? 'Available' : 'Busy / Offline'}
                      </span>
                    </div>

                    <div className="text-[12px] text-[#1E293B] flex flex-wrap gap-x-4 gap-y-1">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {unit.baseCity}
                      </span>
                      <span className="flex items-center gap-1">
                        <Phone className="w-3 h-3" /> {unit.phone}
                      </span>
                      <span>
                        ₹{Number(unit.baseFare || 0).toLocaleString('en-IN')} base + ₹{unit.perKmRate}/km
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E8ECF3] flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleToggleAvailability(unit)}
                    >
                      {unit.available ? 'Mark busy' : 'Mark available'}
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => openEditUnit(unit)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleDeleteUnit(unit)}
                      className="text-red-700 hover:text-red-800 ml-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5 mr-1" />
                      Remove
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Incoming Dispatch Requests */}
        <div className="space-y-3 pt-4 border-t border-[#E8ECF3]">
          <h2 className="text-[16px] font-semibold text-[#0F172A]">
            Incoming dispatch requests ({myRequests.length})
          </h2>

          {myRequests.length === 0 ? (
            <Card className="p-6 text-center text-[13px] text-[#1E293B]">
              No dispatch requests assigned to your fleet right now.
            </Card>
          ) : (
            <div className="divide-y divide-black/6 border border-white/60 rounded-2xl bg-white/55 backdrop-blur-md shadow-sm">
              {myRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="text-[14px] font-semibold text-[#0F172A]">
                      {req.requesterName} &middot; {req.ambulanceName}
                    </div>
                    <div className="text-[12px] text-[#1E293B]">
                      Pickup: {req.pickupAddress}, {req.pickupCity} &rarr; {req.destinationHospital} (
                      {req.destinationCity}, ~{req.estimatedKm} km)
                    </div>
                    <div className="text-[12px] text-[#1E293B]">
                      Phone: {req.requesterPhone} &middot; Case: {req.patientCondition} &middot; Est: ₹
                      {req.estimatedFare.toLocaleString('en-IN')}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize bg-[#F8FAFC] border border-[#E8ECF3] text-[#0F172A]">
                      {req.status.replace('_', ' ')}
                    </span>
                    {req.status === 'dispatched' && (
                      <>
                        <Button
                          size="sm"
                          onClick={() => handleUpdateBooking(req.id, 'en_route')}
                        >
                          Accept / En route
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => handleUpdateBooking(req.id, 'cancelled')}
                        >
                          Decline
                        </Button>
                      </>
                    )}
                    {req.status === 'en_route' && (
                      <Button
                        size="sm"
                        onClick={() => handleUpdateBooking(req.id, 'completed')}
                      >
                        Mark completed
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Unit Modal */}
      <Dialog
        isOpen={unitModalOpen}
        onClose={() => setUnitModalOpen(false)}
        title={editingUnit ? 'Edit ambulance unit' : 'Add ambulance unit'}
      >
        <form onSubmit={handleSaveUnit} className="space-y-3 text-left">
          <Input
            label="Vehicle / Unit Name"
            type="text"
            placeholder="e.g. Godavari ICU Unit 03"
            value={unitName}
            onChange={(e) => setUnitName(e.target.value)}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[13px] font-medium text-[#0F172A] mb-1">Base city</label>
              <GlideSelect
                value={baseCity}
                onChange={(val) => setBaseCity(val)}
                options={AMBULANCE_CITIES.map((c) => ({ value: c.name, label: c.name }))}
                ariaLabel="Base city"
                size="lg"
                menuWidth={200}
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#0F172A] mb-1">Support level</label>
              <GlideSelect
                value={vehicleType}
                onChange={(val) => setVehicleType(val as any)}
                options={[
                  { value: 'Cardiac ICU & Ventilator', label: 'Cardiac ICU & Ventilator' },
                  { value: 'ALS (Advanced Life Support)', label: 'ALS (Advanced Life Support)' },
                  { value: 'BLS (Basic Life Support)', label: 'BLS (Basic Life Support)' },
                ]}
                ariaLabel="Support level"
                size="lg"
                menuWidth={240}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Base fare (₹)"
              type="number"
              min={0}
              value={baseFare}
              onChange={(e) => setBaseFare(e.target.value)}
              required
            />
            <Input
              label="Rate per km (₹)"
              type="number"
              min={1}
              value={perKmRate}
              onChange={(e) => setPerKmRate(e.target.value)}
              required
            />
          </div>

          <Input
            label="Dispatch phone"
            type="tel"
            inputMode="numeric"
            maxLength={10}
            pattern="\d{10}"
            placeholder="10-digit mobile number"
            value={phone}
            onChange={(e) => setPhone(sanitizeMobile10(e.target.value))}
            required
          />

          <Input
            label="Equipment (comma-separated)"
            type="text"
            value={equipmentStr}
            onChange={(e) => setEquipmentStr(e.target.value)}
          />

          <label className="flex items-center gap-2 text-[13px] text-[#0F172A] cursor-pointer">
            <input
              type="checkbox"
              checked={supportsInterCity}
              onChange={(e) => setSupportsInterCity(e.target.checked)}
              className="w-4 h-4 rounded border-[#CBD5E1]"
            />
            <span>Available for long-distance inter-city transfers</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setUnitModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingUnit ? 'Save changes' : 'Add unit'}
            </Button>
          </div>
        </form>
      </Dialog>
    </PageContainer>
  );
}
