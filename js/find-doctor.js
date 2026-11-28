let allDoctors = [];
let patient = null;

document.addEventListener("DOMContentLoaded", async () => {
  document.getElementById("matchForm").addEventListener("submit", handleSearch);
  document.getElementById("clearFiltersBtn").addEventListener("click", clearFilters);
  document.getElementById("editPatientBtn").addEventListener("click", openPatientDialog);
  document.getElementById("cancelPatientBtn").addEventListener("click", () => document.getElementById("patientDialog").close());
  document.getElementById("patientForm").addEventListener("submit", savePatient);
  document.getElementById("doctorNameSearch").addEventListener("input", searchDoctorDirectory);
  try {
    const repository = DMatchRepository.getInstance();
    const [specializations, hospitals, doctors] = await Promise.all([
      repository.getSpecializations(), repository.getHospitals(), repository.getDoctors()
    ]);
    allDoctors = doctors;
    fillSelect("specialization", specializations, "name", "id");
    fillSelect("hospital", hospitals, "name", "id");
    fillSelect("day", DAYS);
    renderResults(doctors, "Doctor directory", false);
    await LocationPicker.attach("patientLocation", {
      barangay: "patientBarangay", city: "patientCity", province: "patientProvince",
      latitude: "patientLatitude", longitude: "patientLongitude"
    });
  } catch (error) { showAppError(error); renderResults([], "Directory unavailable", false); }
});

function fillSelect(id, values, labelKey = null, valueKey = null) {
  const select = document.getElementById(id);
  values.forEach((item) => select.appendChild(new Option(labelKey ? item[labelKey] : item, valueKey ? item[valueKey] : item)));
}
function openPatientDialog() { document.getElementById("patientDialog").showModal(); }
function savePatient(event) {
  event.preventDefault();
  const latitude = Number(document.getElementById("patientLatitude").value);
  const longitude = Number(document.getElementById("patientLongitude").value);
  const error = document.getElementById("patientError");
  const fullAddress = document.getElementById("patientLocation").value;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    error.textContent = "Search the address and select an OpenStreetMap result."; error.classList.add("visible"); return;
  }
  if (!/cebu/i.test(fullAddress)) {
    error.textContent = "D-Match currently covers Cebu addresses only."; error.classList.add("visible"); return;
  }
  patient = { name: document.getElementById("patientName").value.trim(), age: Number(document.getElementById("patientAge").value),
    gender: document.getElementById("patientGender").value,
    medicalHistory: document.getElementById("patientHistory").value.trim().toLowerCase(),
    medications: document.getElementById("patientMedications").value.trim().toLowerCase(),
    allergies: document.getElementById("patientAllergies").value.trim().toLowerCase(),
    address: fullAddress, barangay: document.getElementById("patientBarangay").value,
    city: document.getElementById("patientCity").value, latitude, longitude };
  error.classList.remove("visible");
  document.getElementById("patientSummary").textContent = `${patient.name}, age ${patient.age} · ${patient.gender} · ${patient.barangay || patient.city}`;
  document.getElementById("editPatientBtn").textContent = "Edit patient details";
  document.getElementById("patientDialog").close();
}

function handleSearch(event) {
  event.preventDefault();
  if (!patient) { openPatientDialog(); return; }
  const criteria = { specializationId: document.getElementById("specialization").value,
    hospitalId: document.getElementById("hospital").value, day: document.getElementById("day").value,
    maxBudget: Number(document.getElementById("maxBudget").value) || null,
    concern: document.getElementById("concern").value.trim().toLowerCase() };
  const ranked = allDoctors.map((doctor) => ({ doctor, ...scoreDoctor(doctor, criteria) }))
    .filter((result) => result.eligible).sort((a, b) => b.score - a.score || a.doctor.fee - b.doctor.fee);
  renderRankedResults(ranked, criteria);
}

function scoreDoctor(doctor, criteria) {
  if (criteria.specializationId && doctor.specializationId !== criteria.specializationId) return { eligible: false, score: 0 };
  if (criteria.hospitalId && doctor.hospitalId !== criteria.hospitalId) return { eligible: false, score: 0 };
  if (criteria.day && !doctor.schedule.some((slot) => slot.day === criteria.day)) return { eligible: false, score: 0 };
  if (criteria.maxBudget && doctor.fee > criteria.maxBudget) return { eligible: false, score: 0 };
  let score = 20;
  const reasons = [];
  const tokenize = (value) => value.split(/[^a-z0-9]+/).filter((word) => word.length > 2);
  const tokens = tokenize(criteria.concern);
  const historyTokens = tokenize(patient.medicalHistory);
  const medicationTokens = tokenize(patient.medications);
  const allergyTokens = tokenize(patient.allergies);
  const searchable = `${doctor.specialization} ${doctor.bio}`.toLowerCase();
  const symptomHits = tokens.filter((word) => searchable.includes(word)).length;
  const historyHits = historyTokens.filter((word) => searchable.includes(word)).length;
  const medicationHits = medicationTokens.filter((word) => searchable.includes(word)).length;
  const allergyHits = allergyTokens.filter((word) => searchable.includes(word)).length;
  if (symptomHits) { score += Math.min(35, symptomHits * 12); reasons.push(`Symptoms: ${symptomHits} relevant term${symptomHits === 1 ? "" : "s"}`); }
  if (historyHits) { score += Math.min(18, historyHits * 8); reasons.push(`Medical history: ${historyHits} relevant term${historyHits === 1 ? "" : "s"}`); }
  if (medicationHits || allergyHits) { score += Math.min(6, (medicationHits + allergyHits) * 2); reasons.push("Medication/allergy context considered"); }
  if (criteria.maxBudget) { score += Math.max(0, 15 * (1 - doctor.fee / criteria.maxBudget)); reasons.push(`Within ₱${criteria.maxBudget.toLocaleString()} budget`); }
  const distance = haversineKm(patient.latitude, patient.longitude, doctor.latitude, doctor.longitude);
  if (Number.isFinite(distance)) { score += Math.max(0, 20 - distance * 1.5); reasons.push(`${distance.toFixed(1)} km away`); }
  if ((patient.age < 18 && /pediatr/i.test(doctor.specialization)) || (patient.age >= 60 && /internal|general|cardio/i.test(doctor.specialization))) {
    score += 10; reasons.push(`Specialty is relevant for age ${patient.age}`);
  }
  if (patient.gender === "female" && /ob-gyne/i.test(doctor.specialization)) {
    score += 5; reasons.push("Gender-relevant specialty available");
  }
  const experiencePoints = Math.min(10, doctor.yearsExperience / 2);
  score += experiencePoints;
  reasons.push(`${doctor.yearsExperience} years of experience`);
  return { eligible: true, score: Math.round(Math.min(100, score)), reasons, distance };
}
function haversineKm(lat1, lon1, lat2, lon2) {
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return NaN;
  const rad = (value) => value * Math.PI / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
function renderRankedResults(results, criteria) {
  document.getElementById("resultsHeading").textContent = results.length ? `Best matches for ${patient.name}` : "No matches found";
  document.getElementById("rankingNote").textContent = "Each card explains its score from symptoms, history, budget, distance, age, gender, and experience.";
  document.getElementById("resultsCount").textContent = `${results.length} match${results.length === 1 ? "" : "es"}`;
  renderRankingExplanation(criteria, results);
  const list = document.getElementById("resultsList");
  list.innerHTML = results.length ? results.map((result, index) => doctorCard(result.doctor, `${result.score}% match`, result.reasons, index === 0)).join("")
    : '<div class="empty-state card"><p>Try widening the budget, schedule, hospital, or specialization filters.</p></div>';
}
function renderRankingExplanation(criteria, results) {
  const explanation = document.getElementById("rankingExplanation");
  const location = patient.barangay && patient.city ? `${patient.barangay}, ${patient.city}` : patient.city || patient.address;
  const details = [
    `lives in ${location}`,
    criteria.concern ? `reported “${criteria.concern}”` : "did not enter a specific symptom",
    criteria.maxBudget ? `has a maximum budget of ₱${criteria.maxBudget.toLocaleString()}` : "did not set a maximum budget"
  ];
  if (patient.medicalHistory) details.push(`provided medical history: ${patient.medicalHistory}`);
  if (criteria.day) details.push(`needs a doctor available on ${criteria.day}`);
  const outcome = results.length
    ? `${results.length} eligible doctor${results.length === 1 ? " was" : "s were"} ranked by symptom and history relevance, distance from the patient, consultation fee, age and gender relevance, and experience. The highest total score appears first.`
    : "No doctor met every required filter. Increase the budget or widen the hospital, specialty, or schedule choices.";
  explanation.innerHTML = `<h3>How these rankings were calculated</h3><p><strong>${safeText(patient.name)}</strong> ${details.map(safeText).join(", ")}. ${safeText(outcome)}</p>`;
  explanation.hidden = false;
}
function safeText(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
}
function renderResults(doctors, heading, ranked) {
  document.getElementById("rankingExplanation").hidden = true;
  document.getElementById("resultsHeading").textContent = heading;
  document.getElementById("resultsCount").textContent = `${doctors.length} doctor${doctors.length === 1 ? "" : "s"}`;
  document.getElementById("resultsList").innerHTML = doctors.length ? doctors.map((doctor) => doctorCard(doctor)).join("")
    : '<div class="empty-state card"><p>No doctors are available yet.</p></div>';
}
function doctorCard(doctor, match = "", reasons = [], best = false) {
  const safe = (value) => String(value ?? "").replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
  const initials = doctor.name.replace("Dr. ", "").split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const schedule = doctor.schedule.map((slot) => `${safe(slot.day)} ${safe(slot.start)}–${safe(slot.end)}`).join(" · ");
  const contactDigits = doctor.contact.replace(/\D/g, "");
  const contactAction = contactDigits.length >= 7
    ? `<a class="btn btn-outline btn-sm" href="tel:${contactDigits}">${safe(doctor.contact)}</a>`
    : `<span class="text-muted">${safe(doctor.contact)}</span>`;
  return `<article class="doctor-card card"><div class="doctor-avatar">${initials}</div><div class="doctor-main">
    ${match ? `<span class="badge ${best ? "badge-match-best" : "badge-match-good"}">${safe(match)}</span>` : ""}<h3>${safe(doctor.name)}</h3><span class="doctor-specialization">${safe(doctor.specialization)}</span>
    <p class="doctor-bio">${safe(doctor.bio)}</p>${reasons.length ? `<p class="match-reasons">${reasons.map(safe).join(" · ")}</p>` : ""}
    <ul class="doctor-meta"><li>📍 ${safe(doctor.hospital)} — ${safe(doctor.address)}</li><li>🗓 ${schedule}</li><li>${safe(doctor.yearsExperience)} years experience</li></ul></div>
    <div class="doctor-side"><div class="doctor-fee">₱${doctor.fee.toLocaleString()}<span>consultation fee</span></div>${contactAction}</div></article>`;
}
function searchDoctorDirectory(event) {
  const query = event.target.value.trim().toLowerCase();
  const matches = query ? allDoctors.filter((doctor) => doctor.name.toLowerCase().includes(query)) : allDoctors;
  renderResults(matches, query ? "Doctor name results" : "Doctor directory", false);
  document.getElementById("rankingNote").textContent = query
    ? `Showing doctors whose names contain “${event.target.value.trim()}”.`
    : "Complete your details to receive ranked matches.";
}
function clearFilters() {
  document.getElementById("matchForm").reset();
  document.getElementById("doctorNameSearch").value = "";
  document.getElementById("rankingNote").textContent = "Complete your details to receive ranked matches.";
  renderResults(allDoctors, "Doctor directory", false);
}
