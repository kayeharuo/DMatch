/* D-Match data layer: variables, objects, arrays, functions, Factory and Singleton patterns. */
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Factory pattern: converts joined database rows into consistent UI objects.
const DoctorFactory = Object.freeze({
  fromDatabase(row) {
    const hospital = row.hospitals || {};
    const specialization = row.specializations || {};
    const schedules = Array.isArray(row.doctor_schedules) ? row.doctor_schedules : [];
    return {
      id: row.id, name: row.full_name,
      specializationId: row.specialization_id,
      specialization: specialization.name || "General Medicine",
      hospitalId: row.hospital_id, hospital: hospital.name || "Hospital not specified",
      address: hospital.full_address || "", barangay: hospital.barangay || "",
      city: hospital.city || "", province: hospital.province || "Cebu",
      latitude: Number(hospital.latitude), longitude: Number(hospital.longitude),
      roomFloor: row.room_floor, fee: Number(row.consultation_fee),
      yearsExperience: Number(row.years_experience), contact: row.contact_number, bio: row.bio,
      schedule: schedules.map((slot) => ({
        day: slot.day_of_week, start: slot.start_time.slice(0, 5), end: slot.end_time.slice(0, 5)
      })).sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day))
    };
  },
  toDatabase(values) {
    return {
      full_name: values.name.trim(), specialization_id: values.specializationId,
      hospital_id: values.hospitalId, room_floor: values.roomFloor.trim(),
      consultation_fee: Number(values.fee), years_experience: Number(values.yearsExperience),
      contact_number: values.contact.trim(), bio: values.bio.trim(), is_active: true
    };
  }
});

// Singleton pattern: the whole website shares one configured repository instance.
const DMatchRepository = (() => {
  let instance;
  function createRepository() {
    const settings = window.DMATCH_CONFIG || {};
    const configured = Boolean(settings.supabaseUrl && settings.supabasePublishableKey);
    const client = configured ? window.supabase.createClient(settings.supabaseUrl, settings.supabasePublishableKey) : null;
    function requireClient() {
      if (!client) throw new Error("Supabase is not configured. Add the project URL and publishable key in js/config.js.");
      return client;
    }
    async function unwrap(query) {
      const { data, error } = await query;
      if (error) throw error;
      return data;
    }
    async function getSpecializations() {
      return unwrap(requireClient().from("specializations").select("id,name").order("name"));
    }
    async function getHospitals() {
      return unwrap(requireClient().from("hospitals").select("*").order("name"));
    }
    async function getDoctors() {
      const rows = await unwrap(requireClient().from("doctors")
        .select("*,specializations(name),hospitals(*),doctor_schedules(day_of_week,start_time,end_time)")
        .eq("is_active", true).order("full_name"));
      return rows.map(DoctorFactory.fromDatabase);
    }
    async function getStats() {
      const db = requireClient();
      const [doctorsResult, specializationsResult, hospitalsResult] = await Promise.all([
        db.from("doctors").select("id", { count: "exact", head: true }).eq("is_active", true),
        db.from("specializations").select("id", { count: "exact", head: true }),
        db.from("hospitals").select("id", { count: "exact", head: true })
      ]);
      const failed = [doctorsResult, specializationsResult, hospitalsResult].find((result) => result.error);
      if (failed) throw failed.error;
      return {
        doctors: doctorsResult.count || 0,
        specializations: specializationsResult.count || 0,
        hospitals: hospitalsResult.count || 0
      };
    }
    async function saveDoctor(values, doctorId = null) {
      const db = requireClient();
      const payload = DoctorFactory.toDatabase(values);
      const doctor = doctorId
        ? await unwrap(db.from("doctors").update(payload).eq("id", doctorId).select().single())
        : await unwrap(db.from("doctors").insert(payload).select().single());
      await unwrap(db.from("doctor_schedules").delete().eq("doctor_id", doctor.id));
      const schedules = values.schedule.map((slot) => ({ doctor_id: doctor.id,
        day_of_week: slot.day, start_time: slot.start, end_time: slot.end }));
      if (schedules.length) await unwrap(db.from("doctor_schedules").insert(schedules));
      return doctor;
    }
    const remove = (table, id) => unwrap(requireClient().from(table).delete().eq("id", id));
    async function saveSpecialization(name) {
      return unwrap(requireClient().from("specializations").insert({ name: name.trim() }).select().single());
    }
    async function updateSpecialization(id, name) {
      return unwrap(requireClient().from("specializations").update({ name: name.trim() }).eq("id", id).select().single());
    }
    async function saveHospital(hospital, id = null) {
      const payload = {
        name: hospital.name.trim(), full_address: hospital.fullAddress, barangay: hospital.barangay,
        city: hospital.city, province: hospital.province, latitude: hospital.latitude,
        longitude: hospital.longitude, phone: hospital.phone.trim()
      };
      const query = id ? requireClient().from("hospitals").update(payload).eq("id", id)
        : requireClient().from("hospitals").insert(payload);
      return unwrap(query.select().single());
    }
    return Object.freeze({ isConfigured: () => configured, getClient: requireClient,
      getSpecializations, getHospitals, getDoctors, getStats, saveDoctor,
      deleteDoctor: (id) => remove("doctors", id), saveSpecialization, updateSpecialization,
      deleteSpecialization: (id) => remove("specializations", id), saveHospital,
      deleteHospital: (id) => remove("hospitals", id) });
  }
  return Object.freeze({ getInstance() { if (!instance) instance = createRepository(); return instance; } });
})();

function showAppError(error, targetId = "appMessage") {
  console.error("D-Match:", error);
  const target = document.getElementById(targetId);
  if (target) { target.textContent = error.message || "Something went wrong. Please try again.";
    target.className = "app-message error"; target.hidden = false; }
}
