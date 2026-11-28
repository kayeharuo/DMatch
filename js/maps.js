/* Key-free, OpenStreetMap-based search-as-you-type via Photon.
 * Public demo usage must remain reasonable: requests are debounced and cached.
 * https://github.com/komoot/photon */
const LocationPicker = Object.freeze({
  cache: new Map(),
  async attach(inputId, fields, onSelected) {
    const input = document.getElementById(inputId);
    if (!input) return;
    input.placeholder = "Enter address";
    input.autocomplete = "off";

    const wrapper = document.createElement("div");
    wrapper.className = "location-autocomplete";
    const results = document.createElement("div");
    results.className = "location-results";
    results.hidden = true;
    const attribution = document.createElement("small");
    attribution.className = "map-attribution";
    attribution.innerHTML = 'Address suggestions © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>';
    input.parentNode.insertBefore(wrapper, input);
    wrapper.append(input, results, attribution);

    let timer;
    let controller;
    input.addEventListener("input", () => {
      Object.values(fields).forEach((id) => { const element = document.getElementById(id); if (element) element.value = ""; });
      clearTimeout(timer);
      controller?.abort();
      const query = input.value.trim();
      if (query.length < 3) { results.hidden = true; return; }
      timer = setTimeout(async () => {
        try {
          controller = new AbortController();
          this.renderMessage(results, "Searching…");
          const places = await this.search(query, controller.signal);
          this.renderResults(results, places, (place) => {
            const location = this.toLocation(place);
            input.value = location.fullAddress;
            Object.entries(fields).forEach(([property, id]) => {
              const element = document.getElementById(id); if (element) element.value = location[property] ?? "";
            });
            results.hidden = true;
            onSelected?.(location);
          });
        } catch (error) {
          if (error.name !== "AbortError") this.renderMessage(results, "Address suggestions are temporarily unavailable.");
        }
      }, 500);
    });
    input.addEventListener("keydown", (event) => { if (event.key === "Escape") results.hidden = true; });
    document.addEventListener("click", (event) => { if (!wrapper.contains(event.target)) results.hidden = true; });
  },
  async search(query, signal) {
    const cacheKey = query.toLowerCase();
    if (this.cache.has(cacheKey)) return this.cache.get(cacheKey);
    const params = new URLSearchParams({ q: /cebu/i.test(query) ? query : `${query}, Cebu, Philippines`,
      limit: "6", lang: "en", lat: "10.3157", lon: "123.8854" });
    const response = await fetch(`https://photon.komoot.io/api/?${params}`, { signal });
    if (!response.ok) throw new Error("Photon request failed");
    const payload = await response.json();
    const seen = new Set();
    const places = payload.features.filter((feature) => {
      const label = this.formatAddress(feature.properties);
      if (!/cebu/i.test(label) || seen.has(label)) return false;
      seen.add(label); return true;
    });
    this.cache.set(cacheKey, places);
    return places;
  },
  formatAddress(properties) {
    return [properties.name, properties.housenumber, properties.street, properties.district,
      properties.city || properties.locality, properties.county, properties.state, properties.country]
      .filter(Boolean).filter((value, index, list) => list.indexOf(value) === index).join(", ");
  },
  toLocation(feature) {
    const properties = feature.properties;
    return { fullAddress: this.formatAddress(properties),
      barangay: properties.district || properties.locality || properties.suburb || "",
      city: properties.city || properties.locality || properties.county || "",
      province: properties.county || properties.state || "Cebu",
      latitude: Number(feature.geometry.coordinates[1]), longitude: Number(feature.geometry.coordinates[0]) };
  },
  renderResults(container, places, choose) {
    container.replaceChildren(); container.hidden = false;
    if (!places.length) { this.renderMessage(container, "No Cebu address found. Try adding a barangay or city."); return; }
    places.forEach((place) => { const button = document.createElement("button"); button.type = "button";
      button.className = "location-result"; button.textContent = this.formatAddress(place.properties);
      button.addEventListener("click", () => choose(place)); container.appendChild(button); });
  },
  renderMessage(container, message) {
    container.replaceChildren(); const text = document.createElement("p"); text.textContent = message;
    container.appendChild(text); container.hidden = false;
  }
});
