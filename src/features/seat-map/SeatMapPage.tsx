import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutGrid, Pencil, Plus, Printer, Trash2, X } from 'lucide-react';
import { useApp } from '../../app/AppContext';
import { HallRoomRecord } from '../../domain/types';
import { calculateRoomOccupancyStatus, summarizeRoomOccupancy } from '../../domain/finance';
import { generateId, toBanglaDigits } from '../../domain/utils';
import { schoolRepo } from '../../data/repositories/SchoolRepository';

export const SeatMapPage: React.FC = () => {
  const { settings, hallRooms, refreshAll, toast, currentActor } = useApp();
  const bn = settings.language === 'bn';
  const fmtNum = (n: number) => (bn ? toBanglaDigits(String(n)) : String(n));

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<HallRoomRecord | null>(null);
  const [form, setForm] = useState({
    roomName: '',
    building: '',
    rows: 4,
    cols: 3,
    seatsPerBench: 2,
    occupiedCount: 0,
    notes: '',
  });

  const summary = useMemo(() => summarizeRoomOccupancy(hallRooms), [hallRooms]);

  const openAdd = () => {
    setEditing(null);
    setForm({ roomName: '', building: '', rows: 4, cols: 3, seatsPerBench: 2, occupiedCount: 0, notes: '' });
    setOpen(true);
  };

  const openEdit = (room: HallRoomRecord) => {
    setEditing(room);
    setForm({
      roomName: room.roomName,
      building: room.building,
      rows: room.rows,
      cols: room.cols,
      seatsPerBench: room.seatsPerBench,
      occupiedCount: room.occupiedCount,
      notes: room.notes || '',
    });
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const capacity = Math.max(1, Number(form.rows) * Number(form.cols) * Number(form.seatsPerBench));
    const occupied = Math.max(0, Math.min(capacity, Number(form.occupiedCount) || 0));
    await schoolRepo.saveHallRoom(
      {
        id: editing?.id || generateId(),
        roomName: form.roomName.trim(),
        building: form.building.trim(),
        rows: Number(form.rows) || 4,
        cols: Number(form.cols) || 3,
        seatsPerBench: Number(form.seatsPerBench) || 2,
        capacity,
        occupiedCount: occupied,
        notes: form.notes.trim(),
      },
      currentActor
    );
    await refreshAll();
    setOpen(false);
    toast('success', bn ? 'কক্ষের তথ্য সংরক্ষিত হয়েছে।' : 'Hall room saved.');
  };

  const handleDelete = async (id: string) => {
    await schoolRepo.deleteHallRoom(id, currentActor);
    await refreshAll();
    toast('info', bn ? 'কক্ষটি মুছে ফেলা হয়েছে।' : 'Room removed.');
  };

  const statusMeta = {
    free: {
      label: bn ? 'ফাঁকা (Free)' : 'Free',
      card: 'border-emerald-300 dark:border-emerald-700/70',
      badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
      seat: 'bg-emerald-500',
    },
    partial: {
      label: bn ? 'আংশিক পূর্ণ (Partial)' : 'Partially Occupied',
      card: 'border-amber-300 dark:border-amber-700/70',
      badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
      seat: 'bg-amber-500',
    },
    full: {
      label: bn ? 'পূর্ণ (Full)' : 'Full',
      card: 'border-rose-300 dark:border-rose-700/70',
      badge: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
      seat: 'bg-rose-500',
    },
  };

  return (
    <div className="space-y-5">
      {/* Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
          <p className="text-xs text-[#526B73]">{bn ? 'মোট আসন ধারণক্ষমতা' : 'Total Capacity'}</p>
          <p className="mt-1 text-2xl font-bold font-mono text-[#0E5A61] dark:text-[#7CD0D8]">{fmtNum(summary.totalCapacity)}</p>
        </div>
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
          <p className="text-xs text-[#526B73]">{bn ? 'ফাঁকা কক্ষ' : 'Free Rooms'}</p>
          <p className="mt-1 text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400">{fmtNum(summary.freeRooms)}</p>
        </div>
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
          <p className="text-xs text-[#526B73]">{bn ? 'আংশিক পূর্ণ' : 'Partially Occupied'}</p>
          <p className="mt-1 text-2xl font-bold font-mono text-amber-700 dark:text-amber-400">{fmtNum(summary.partialRooms)}</p>
        </div>
        <div className="bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4">
          <p className="text-xs text-[#526B73]">{bn ? 'পূর্ণ কক্ষ' : 'Full Rooms'}</p>
          <p className="mt-1 text-2xl font-bold font-mono text-rose-700 dark:text-rose-400">{fmtNum(summary.fullRooms)}</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="no-print bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-xs">
          <LayoutGrid className="w-4 h-4 text-[#0E5A61]" />
          <span className="font-semibold">{bn ? 'হল / কক্ষ আসন বিন্যাস ম্যাপ' : 'Hall / Room Occupancy Map'}</span>
          <span className="hidden sm:inline-flex items-center gap-2 ml-2 text-[11px] text-[#526B73]">
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> {bn ? 'ফাঁকা' : 'Free'}</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-amber-500" /> {bn ? 'আংশিক' : 'Partial'}</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-sm bg-rose-500" /> {bn ? 'পূর্ণ' : 'Full'}</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/documents?tab=seat-plan"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4DEE1] dark:border-[#274049] text-xs font-medium hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]"
          >
            <Printer className="w-3.5 h-3.5" />
            {bn ? 'সিট প্ল্যান প্রিন্ট' : 'Print Seat Plan'}
          </Link>
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0E5A61] text-white text-xs font-medium hover:bg-[#0A4349]"
          >
            <Plus className="w-3.5 h-3.5" />
            {bn ? 'নতুন কক্ষ যোগ করুন' : 'Add Room'}
          </button>
        </div>
      </div>

      {/* Room Cards Grid */}
      {hallRooms.length === 0 ? (
        <div className="bg-white dark:bg-[#15242A] border border-dashed border-[#D4DEE1] dark:border-[#274049] rounded-xl p-10 text-center text-sm text-[#526B73]">
          {bn
            ? 'এখনো কোনো হল বা কক্ষ যোগ করা হয়নি। "নতুন কক্ষ যোগ করুন" বাটনে ক্লিক করে আসন ধারণক্ষমতা সেট করুন।'
            : 'No rooms configured yet. Click "Add Room" to define hall seating capacities and live occupancy.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {hallRooms.map((room) => {
            const st = calculateRoomOccupancyStatus(room.occupiedCount, room.capacity);
            const meta = statusMeta[st];
            const pct = room.capacity > 0 ? Math.min(100, Math.round((room.occupiedCount / room.capacity) * 100)) : 0;
            const seatSlots = Array.from({ length: Math.min(room.capacity, 36) }, (_, idx) => idx < room.occupiedCount);
            return (
              <div key={room.id} className={`bg-white dark:bg-[#15242A] border-2 rounded-xl p-4 space-y-3 ${meta.card}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold">{room.roomName}</h3>
                    <p className="text-[11px] text-[#526B73]">
                      {room.building || (bn ? 'মূল ভবন' : 'Main Building')} · {fmtNum(room.rows)}×{fmtNum(room.cols)}×{fmtNum(room.seatsPerBench)}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${meta.badge}`}>
                    {meta.label}
                  </span>
                </div>

                {/* Visual Seat Grid */}
                <div className="p-2.5 rounded-lg bg-[#F4F7F8] dark:bg-[#1B2E35] space-y-2">
                  <div className="text-[9px] uppercase tracking-wider text-center py-0.5 rounded bg-[#0A4349] text-white font-semibold">
                    {bn ? 'বোর্ড / শিক্ষকের ডেস্ক' : 'Board / Teacher Desk'}
                  </div>
                  <div
                    className="grid gap-1"
                    style={{ gridTemplateColumns: `repeat(${Math.max(2, room.cols * room.seatsPerBench)}, minmax(0, 1fr))` }}
                  >
                    {seatSlots.map((occupied, i) => (
                      <div
                        key={i}
                        className={`h-4 rounded-[3px] flex items-center justify-center text-[8px] font-mono text-white ${
                          occupied ? meta.seat : 'bg-[#CBD5D9] dark:bg-[#324C56] text-[#16313A] dark:text-[#CBE0E6]'
                        }`}
                        title={`Seat ${i + 1}: ${occupied ? 'Occupied' : 'Free'}`}
                      >
                        {i + 1}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#526B73]">{bn ? 'বরাদ্দ / ধারণক্ষমতা' : 'Occupied / Capacity'}</span>
                    <span className="font-mono font-bold">{fmtNum(room.occupiedCount)} / {fmtNum(room.capacity)} ({fmtNum(pct)}%)</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[#E4ECEE] dark:bg-[#274049] overflow-hidden">
                    <div className={`h-full ${meta.seat}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-[#E4ECEE] dark:border-[#21363E]">
                  <span className="text-[11px] text-[#526B73] truncate">{room.notes || `${fmtNum(Math.max(0, room.capacity - room.occupiedCount))} ${bn ? 'টি আসন ফাঁকা' : 'seats free'}`}</span>
                  <div className="no-print flex items-center gap-1 shrink-0">
                    <button onClick={() => openEdit(room)} className="p-1.5 rounded hover:bg-[#F4F7F8] dark:hover:bg-[#1B2E35]" title="Edit">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => handleDelete(room.id)} className="p-1.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600" title="Delete">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {open && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4 animate-modal-backdrop">
          <div className="w-full max-w-md bg-white dark:bg-[#15242A] border border-[#D4DEE1] dark:border-[#274049] rounded-xl p-6 shadow-xl animate-modal-slide-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold">{editing ? (bn ? 'কক্ষ সম্পাদনা' : 'Edit Room') : (bn ? 'নতুন কক্ষ' : 'Add Room')}</h3>
              <button onClick={() => setOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'কক্ষের নাম *' : 'Room Name *'}</label>
                  <input required value={form.roomName} onChange={(e) => setForm({ ...form, roomName: e.target.value })} placeholder="কক্ষ-১০১" className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'ভবন' : 'Building'}</label>
                  <input value={form.building} onChange={(e) => setForm({ ...form, building: e.target.value })} placeholder={bn ? 'মূল ভবন' : 'Main Building'} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'সারি (Rows)' : 'Rows'}</label>
                  <input type="number" min={1} max={12} value={form.rows} onChange={(e) => setForm({ ...form, rows: Number(e.target.value) })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'কলাম (Cols)' : 'Cols'}</label>
                  <input type="number" min={1} max={6} value={form.cols} onChange={(e) => setForm({ ...form, cols: Number(e.target.value) })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm font-mono" />
                </div>
                <div>
                  <label className="block font-medium text-[#526B73] mb-1">{bn ? 'বেঞ্চপ্রতি আসন' : 'Seats/Bench'}</label>
                  <input type="number" min={1} max={4} value={form.seatsPerBench} onChange={(e) => setForm({ ...form, seatsPerBench: Number(e.target.value) })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm font-mono" />
                </div>
              </div>
              <div>
                <label className="block font-medium text-[#526B73] mb-1">
                  {bn ? `বর্তমান বরাদ্দ আসন (মোট ধারণক্ষমতা: ${toBanglaDigits(String(form.rows * form.cols * form.seatsPerBench))})` : `Occupied Seats (Capacity: ${form.rows * form.cols * form.seatsPerBench})`}
                </label>
                <input
                  type="number"
                  min={0}
                  max={form.rows * form.cols * form.seatsPerBench}
                  value={form.occupiedCount}
                  onChange={(e) => setForm({ ...form, occupiedCount: Number(e.target.value) })}
                  className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-[#526B73] mb-1">{bn ? 'মন্তব্য' : 'Notes'}</label>
                <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-lg border border-[#D4DEE1] dark:border-[#274049] bg-white dark:bg-[#0F1A1E] px-2.5 py-2 text-sm" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 rounded-lg border border-[#D4DEE1] dark:border-[#274049]">{bn ? 'বাতিল' : 'Cancel'}</button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-[#0E5A61] text-white font-medium">{bn ? 'সংরক্ষণ করুন' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
