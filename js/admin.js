let adminDoctors = [];
let adminSpecializations = [];
let adminHospitals = [];
let editingId = null;
let editingHospitalId = null;

document.addEventListener("DOMContentLoaded", async () => {
  document.getElementById("loginForm").addEventListener("submit", signIn);
  document.getElementById("signOutBtn").addEventListener("click", signOut);
  document.getElementById("doctorForm").addEventListener("submit", saveDoctor);
  document.getElementById("cancelEditBtn").addEventListener("click", resetDoctorForm);
  document.getElementById("specForm").addEventListener("submit", addSpecialization);
  document.getElementById("hospitalForm").addEventListener("submit", addHospital);
  document.getElementById("cancelHospitalEditBtn").addEventListener("click", resetHospitalForm);
  document.getElementById("hospitalListSearch").addEventListener("input", renderHospitals);
  document.getElementById("adminDoctorSearch").addEventListener("input", renderDoctors);
  renderDays();
  try {
    const repository = DMatchRepository.getInstance();
    const { data } = await repository.getClient().auth.getSession();
    if (data.session) await showAdmin();
    await LocationPicker.attach("hospitalAddress", { barangay: "hospitalBarangay", city: "hospitalCity",
      province: "hospitalProvince", latitude: "hospitalLatitude", longitude: "hospitalLongitude" });
  } catch (error) { showAppError(error); }
});
async function signIn(event) {
  event.preventDefault();
  clearAdminMessage();
  try {
    const db = DMatchRepository.getInstance().getClient();
    const { error } = await db.auth.signInWithPassword({ email: document.getElementById("adminEmail").value,
      password: document.getElementById("adminPassword").value });
    if (error) throw error;
    await showAdmin();
  } catch (error) { showAppError(error); }
}
async function signOut() {
  await DMatchRepository.getInstance().getClient().auth.signOut();
  clearAdminMessage();
  document.getElementById("adminApp").hidden = true; document.getElementById("loginPanel").hidden = false;
  document.getElementById("signOutBtn").hidden = true;
}
async function showAdmin() {
  const db = DMatchRepository.getInstance().getClient();
  const { data: profile, error } = await db.from("admin_profiles").select("user_id").maybeSingle();
  if (error || !profile) { await db.auth.signOut(); throw new Error("This account is not authorized as a D-Match administrator."); }
  clearAdminMessage();
  document.getElementById("loginPanel").hidden = true; document.getElementById("adminApp").hidden = false;
  document.getElementById("signOutBtn").hidden = false; await refreshData();
}
async function refreshData() {
  const repository = DMatchRepository.getInstance();
  [adminSpecializations, adminHospitals, adminDoctors] = await Promise.all([
    repository.getSpecializations(), repository.getHospitals(), repository.getDoctors()
  ]);
  document.getElementById("specialization").innerHTML = adminSpecializations.map((item) => `<option value="${item.id}">${item.name}</option>`).join("");
  document.getElementById("hospital").innerHTML = adminHospitals.map((item) => `<option value="${item.id}">${item.name}</option>`).join("");
  document.getElementById("specList").innerHTML = adminSpecializations.map((item) => `<li><span>${escapeAdminText(item.name)}</span><span class="settings-actions"><button type="button" class="btn-icon" data-edit-spec="${item.id}">Edit</button><button type="button" class="btn-icon" data-delete-spec="${item.id}">Delete</button></span></li>`).join("");
  document.querySelectorAll("[data-edit-spec]").forEach((button) => button.onclick = () => editSpecialization(button.dataset.editSpec));
  document.querySelectorAll("[data-delete-spec]").forEach((button) => button.onclick = () => deleteItem("specialization", button.dataset.deleteSpec));
  renderHospitals();
  renderDoctors();
  clearAdminMessage();
}
function clearAdminMessage() {
  const message = document.getElementById("appMessage");
  message.hidden = true;
  message.textContent = "";
  message.className = "app-message";
}
function renderHospitals() {
  const query = document.getElementById("hospitalListSearch").value.trim().toLowerCase();
  const hospitals = adminHospitals.filter((item) => !query || `${item.name} ${item.full_address}`.toLowerCase().includes(query));
  document.getElementById("hospitalList").innerHTML = hospitals.length
    ? hospitals.map((item) => `<div class="settings-hospital"><strong>${escapeAdminText(item.name)}</strong><p class="text-muted">${escapeAdminText(item.full_address)}</p><span class="settings-actions"><button type="button" class="btn-icon" data-edit-hospital="${item.id}">Edit</button><button type="button" class="btn-icon" data-delete-hospital="${item.id}">Delete</button></span></div>`).join("")
    : '<p class="text-muted list-empty">No hospitals match this search.</p>';
  document.querySelectorAll("[data-edit-hospital]").forEach((button) => button.onclick = () => editHospital(button.dataset.editHospital));
  document.querySelectorAll("[data-delete-hospital]").forEach((button) => button.onclick = () => deleteItem("hospital", button.dataset.deleteHospital));
}
async function addSpecialization(event) {
  event.preventDefault(); try { await DMatchRepository.getInstance().saveSpecialization(document.getElementById("newSpec").value); event.target.reset(); await refreshData(); } catch (error) { showAppError(error); }
}
async function editSpecialization(id) {
  const item = adminSpecializations.find((specialization) => specialization.id === id);
  if (!item) return;
  const name = prompt("Rename specialization", item.name)?.trim();
  if (!name || name === item.name) return;
  try { await DMatchRepository.getInstance().updateSpecialization(id, name); await refreshData(); }
  catch (error) { showAppError(error); }
}
async function addHospital(event) {
  event.preventDefault();
  const latitude = Number(document.getElementById("hospitalLatitude").value);
  const longitude = Number(document.getElementById("hospitalLongitude").value);
  const fullAddress = document.getElementById("hospitalAddress").value;
  if (![latitude, longitude].every(Number.isFinite)) { showAppError(new Error("Search the hospital address and select an OpenStreetMap result.")); return; }
  if (!/cebu/i.test(fullAddress)) { showAppError(new Error("Only hospitals located in Cebu can be added.")); return; }
  try {
    await DMatchRepository.getInstance().saveHospital({ name: document.getElementById("hospitalName").value,
      fullAddress, barangay: document.getElementById("hospitalBarangay").value,
      city: document.getElementById("hospitalCity").value, province: document.getElementById("hospitalProvince").value,
      latitude, longitude, phone: document.getElementById("hospitalPhone").value }, editingHospitalId);
    resetHospitalForm(); await refreshData();
  } catch (error) { showAppError(error); }
}
function editHospital(id) {
  const hospital = adminHospitals.find((item) => item.id === id);
  if (!hospital) return;
  editingHospitalId = id;
  document.getElementById("hospitalId").value = id;
  document.getElementById("hospitalName").value = hospital.name;
  document.getElementById("hospitalPhone").value = hospital.phone;
  document.getElementById("hospitalAddress").value = hospital.full_address;
  document.getElementById("hospitalBarangay").value = hospital.barangay;
  document.getElementById("hospitalCity").value = hospital.city;
  document.getElementById("hospitalProvince").value = hospital.province;
  document.getElementById("hospitalLatitude").value = hospital.latitude;
  document.getElementById("hospitalLongitude").value = hospital.longitude;
  document.getElementById("hospitalSubmitBtn").textContent = "Save hospital";
  document.getElementById("cancelHospitalEditBtn").hidden = false;
  document.getElementById("hospitalName").focus();
}
function resetHospitalForm() {
  editingHospitalId = null;
  document.getElementById("hospitalForm").reset();
  document.getElementById("hospitalId").value = "";
  document.getElementById("hospitalSubmitBtn").textContent = "Add hospital";
  document.getElementById("cancelHospitalEditBtn").hidden = true;
}
async function deleteItem(type, id) {
  if (!confirm(`Delete this ${type}?`)) return;
  try { const repo = DMatchRepository.getInstance();
    if (type === "hospital") await repo.deleteHospital(id); else await repo.deleteSpecialization(id); await refreshData();
  } catch (error) { showAppError(error); }
}
function renderDays() {
  document.getElementById("daysGroup").innerHTML = DAYS.map((day) => `<label class="checkbox-pill"><input type="checkbox" name="day" value="${day}">${day}</label>`).join("");
  document.getElementById("daysGroup").addEventListener("change", () => {
    renderScheduleRows();
    document.getElementById("scheduleRows").scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
}
function renderScheduleRows(saved = []) {
  const selected = [...document.querySelectorAll('#daysGroup input:checked')].map((box) => box.value);
  document.getElementById("scheduleRows").innerHTML = selected.map((day) => {
    const slot = saved.find((item) => item.day === day) || { start: "08:00", end: "12:00" };
    return `<div class="schedule-row" data-day="${day}"><span class="schedule-day-label">${day}</span><input class="schedule-start" type="time" value="${slot.start}" required><span>to</span><input class="schedule-end" type="time" value="${slot.end}" required></div>`;
  }).join("");
}
function getSchedule() { return [...document.querySelectorAll(".schedule-row")].map((row) => ({ day: row.dataset.day,
  start: row.querySelector(".schedule-start").value, end: row.querySelector(".schedule-end").value })); }
async function saveDoctor(event) {
  event.preventDefault(); const schedule = getSchedule();
  if (!schedule.length) { document.getElementById("daysError").classList.add("visible"); return; }
  const values = { name: document.getElementById("name").value, specializationId: document.getElementById("specialization").value,
    hospitalId: document.getElementById("hospital").value, roomFloor: document.getElementById("roomFloor").value,
    fee: document.getElementById("fee").value, yearsExperience: document.getElementById("yearsExperience").value,
    contact: document.getElementById("contact").value, bio: document.getElementById("bio").value, schedule };
  try { await DMatchRepository.getInstance().saveDoctor(values, editingId); resetDoctorForm(); await refreshData(); } catch (error) { showAppError(error); }
}
function renderDoctors() {
  const query = document.getElementById("adminDoctorSearch").value.trim().toLowerCase();
  const doctors = adminDoctors.filter((doctor) => !query || `${doctor.name} ${doctor.specialization} ${doctor.hospital}`.toLowerCase().includes(query));
  document.getElementById("adminCount").textContent = query ? `${doctors.length} of ${adminDoctors.length} doctors` : `${adminDoctors.length} doctor${adminDoctors.length === 1 ? "" : "s"}`;
  document.getElementById("adminList").innerHTML = doctors.length ? doctors.map((doctor) => `<article class="admin-row card"><div class="admin-row-main"><h4>${escapeAdminText(doctor.name)}</h4><div class="admin-row-meta"><span>${escapeAdminText(doctor.specialization)}</span><span>${escapeAdminText(doctor.hospital)}</span><span>₱${doctor.fee}</span></div></div><div class="admin-row-actions"><button class="btn btn-outline btn-sm" data-edit="${doctor.id}">Edit</button><button class="btn btn-danger btn-sm" data-delete="${doctor.id}">Delete</button></div></article>`).join("") : '<p class="text-muted list-empty">No doctors match this search.</p>';
  document.querySelectorAll("[data-edit]").forEach((button) => button.onclick = () => editDoctor(button.dataset.edit));
  document.querySelectorAll("[data-delete]").forEach((button) => button.onclick = () => deleteDoctor(button.dataset.delete));
}
function escapeAdminText(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
}
function editDoctor(id) {
  const doctor = adminDoctors.find((item) => item.id === id); if (!doctor) return; editingId = id;
  document.getElementById("name").value = doctor.name; document.getElementById("specialization").value = doctor.specializationId;
  document.getElementById("hospital").value = doctor.hospitalId; document.getElementById("roomFloor").value = doctor.roomFloor;
  document.getElementById("fee").value = doctor.fee; document.getElementById("yearsExperience").value = doctor.yearsExperience;
  document.getElementById("contact").value = doctor.contact; document.getElementById("bio").value = doctor.bio;
  document.querySelectorAll('#daysGroup input').forEach((box) => box.checked = doctor.schedule.some((slot) => slot.day === box.value));
  renderScheduleRows(doctor.schedule); document.getElementById("formTitle").textContent = "Edit doctor";
  document.getElementById("submitBtn").textContent = "Save changes"; document.getElementById("cancelEditBtn").hidden = false;
}
async function deleteDoctor(id) {
  if (!confirm("Remove this doctor from D-Match?")) return;
  try { await DMatchRepository.getInstance().deleteDoctor(id); await refreshData(); } catch (error) { showAppError(error); }
}
function resetDoctorForm() {
  editingId = null; document.getElementById("doctorForm").reset(); document.getElementById("scheduleRows").innerHTML = "";
  document.getElementById("formTitle").textContent = "Add a doctor"; document.getElementById("submitBtn").textContent = "Add doctor";
  document.getElementById("cancelEditBtn").hidden = true; document.getElementById("daysError").classList.remove("visible");
}
