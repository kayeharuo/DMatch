document.addEventListener("DOMContentLoaded", async () => {
  try {
    const stats = await DMatchRepository.getInstance().getStats();
    const values = [{ value: stats.doctors, label: "Doctors listed" },
      { value: stats.specializations, label: "Specializations covered" },
      { value: stats.hospitals, label: "Cebu hospitals" }];
    document.getElementById("statsGrid").innerHTML = values.map((item) =>
      `<div class="stat"><span class="stat-value">${item.value}</span><span class="stat-label">${item.label}</span></div>`).join("");
  } catch (error) { showAppError(error); }
});
