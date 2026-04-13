/* ================================================
   script.js — Vitals Health Tracker
   All app logic: localStorage, rendering, stats.
   ================================================ */

/* ── Constants ── */
const STORAGE_KEY  = 'vitals_health_entries'; // key used in localStorage
const WATER_GOAL   = 3;                        // daily water target in litres

/* ── DOM References ── */
const form         = document.getElementById('health-form');
const dateInput    = document.getElementById('date');
const waterInput   = document.getElementById('water');
const stepsInput   = document.getElementById('steps');
const caloriesInput= document.getElementById('calories');
const formError    = document.getElementById('form-error');

const tbody        = document.getElementById('log-tbody');
const tableWrapper = document.getElementById('table-wrapper');
const emptyState   = document.getElementById('empty-state');
const clearBtn     = document.getElementById('clear-btn');

const totalWaterEl = document.getElementById('total-water');
const totalStepsEl = document.getElementById('total-steps');
const totalCalEl   = document.getElementById('total-cal');

const statDays     = document.getElementById('stat-days');
const statAvgWater = document.getElementById('stat-avg-water');
const statAvgSteps = document.getElementById('stat-avg-steps');
const statAvgCal   = document.getElementById('stat-avg-cal');

const waterFill    = document.getElementById('water-fill');
const waterText    = document.getElementById('water-text');
const waterBar     = document.getElementById('water-progress-bar');


/* ================================================
   DATA LAYER — load / save from localStorage
   ================================================ */

/** Returns the saved array of entry objects, or [] if none. */
function loadEntries() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

/** Saves the given array back to localStorage. */
function saveEntries(entries) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}


/* ================================================
   STATISTICS HELPERS
   ================================================ */

/** Calculates total and average for a numeric field across entries. */
function calcStats(entries) {
  if (!entries.length) return { total: { water:0, steps:0, cal:0 }, avg: { water:0, steps:0, cal:0 } };

  const total = entries.reduce(
    (acc, e) => ({
      water: acc.water + e.water,
      steps: acc.steps + e.steps,
      cal:   acc.cal   + e.calories,
    }),
    { water: 0, steps: 0, cal: 0 }
  );

  const n = entries.length;
  const avg = {
    water: +(total.water / n).toFixed(2),
    steps: Math.round(total.steps / n),
    cal:   Math.round(total.cal   / n),
  };

  return { total, avg };
}


/* ================================================
   WATER PROGRESS BAR
   ================================================ */

/** Updates the hydration progress bar to reflect the most recent entry's water value. */
function updateWaterBar(entries) {
  // Show today's water from the latest entry, or 0 if no entries
  const latestWater = entries.length ? entries[entries.length - 1].water : 0;
  const pct = Math.min((latestWater / WATER_GOAL) * 100, 100); // cap at 100%

  waterFill.style.width = pct + '%';
  waterText.textContent = `${latestWater} / ${WATER_GOAL} L`;

  // Update ARIA attribute for accessibility
  waterBar.setAttribute('aria-valuenow', latestWater);

  // Change colour to indicate goal reached
  if (latestWater >= WATER_GOAL) {
    waterFill.style.background = '#3a7a5a'; // darker green = success
  } else {
    waterFill.style.background = '';        // revert to CSS variable default
  }
}


/* ================================================
   RENDER — draw the table rows & update stats
   ================================================ */

/**
 * Builds all table rows from the entries array and updates:
 *  - stat cards (top summary)
 *  - table totals footer
 *  - water progress bar
 *  - empty state visibility
 */
function render() {
  const entries = loadEntries();
  const { total, avg } = calcStats(entries);

  // ── Toggle empty state vs table ──
  if (entries.length === 0) {
    emptyState.removeAttribute('hidden');
    tableWrapper.setAttribute('hidden', '');
  } else {
    emptyState.setAttribute('hidden', '');
    tableWrapper.removeAttribute('hidden');
  }

  // ── Clear existing rows ──
  tbody.innerHTML = '';

  // ── Render each entry as a <tr> ──
  entries.forEach((entry, index) => {
    const tr = document.createElement('tr');

    // Format date for display (YYYY-MM-DD → more readable)
    const displayDate = formatDate(entry.date);

    tr.innerHTML = `
      <td>${displayDate}</td>
      <td>${entry.water} L</td>
      <td>${entry.steps.toLocaleString()}</td>
      <td>${entry.calories.toLocaleString()} kcal</td>
      <td>
        <button class="btn-delete" data-index="${index}" aria-label="Delete entry for ${displayDate}">✕</button>
      </td>
    `;

    tbody.appendChild(tr);
  });

  // ── Totals row ──
  totalWaterEl.textContent = `${total.water.toFixed(1)} L`;
  totalStepsEl.textContent = total.steps.toLocaleString();
  totalCalEl.textContent   = total.cal.toLocaleString() + ' kcal';

  // ── Stat cards ──
  statDays.textContent     = entries.length;
  statAvgWater.textContent = `${avg.water} L`;
  statAvgSteps.textContent = avg.steps.toLocaleString();
  statAvgCal.textContent   = avg.cal.toLocaleString();

  // ── Water progress bar ──
  updateWaterBar(entries);
}


/* ================================================
   DATE FORMATTING HELPER
   ================================================ */

/**
 * Converts "YYYY-MM-DD" to a locale-friendly string like "12 Jul 2025".
 * Uses UTC to avoid timezone-shift issues.
 */
function formatDate(isoString) {
  const [year, month, day] = isoString.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}


/* ================================================
   FORM VALIDATION
   ================================================ */

/** Shows an error message below the form and hides it after 3 s. */
function showError(msg) {
  formError.textContent = msg;
  formError.classList.add('visible');
  setTimeout(() => formError.classList.remove('visible'), 3000);
}

/** Basic validation — returns true if values are acceptable, false otherwise. */
function validateForm(date, water, steps, calories) {
  if (!date)              { showError('Please pick a date.'); return false; }
  if (isNaN(water)  || water  < 0) { showError('Enter a valid water intake (≥ 0 L).'); return false; }
  if (isNaN(steps)  || steps  < 0) { showError('Enter a valid step count (≥ 0).'); return false; }
  if (isNaN(calories) || calories < 0) { showError('Enter valid calories (≥ 0).'); return false; }
  return true;
}


/* ================================================
   EVENT — Form submit
   ================================================ */

form.addEventListener('submit', (e) => {
  e.preventDefault(); // stop page reload

  const date     = dateInput.value.trim();
  const water    = parseFloat(waterInput.value);
  const steps    = parseInt(stepsInput.value, 10);
  const calories = parseInt(caloriesInput.value, 10);

  // Validate before saving
  if (!validateForm(date, water, steps, calories)) return;

  // Build the new entry object
  const newEntry = { date, water, steps, calories };

  // Load existing data, append the new entry, and save back
  const entries = loadEntries();
  entries.push(newEntry);
  saveEntries(entries);

  // Highlight the newest row briefly when it appears
  render();
  // Small delay so the row exists in DOM before we add the animation class
  requestAnimationFrame(() => {
    const rows = tbody.querySelectorAll('tr');
    if (rows.length) rows[rows.length - 1].classList.add('row-new');
  });

  // Reset form fields but keep the date for convenience
  waterInput.value    = '';
  stepsInput.value    = '';
  caloriesInput.value = '';
  waterInput.focus();
});


/* ================================================
   EVENT — Delete individual row
   (event delegation on tbody)
   ================================================ */

tbody.addEventListener('click', (e) => {
  const btn = e.target.closest('.btn-delete');
  if (!btn) return;

  const index = parseInt(btn.dataset.index, 10);
  const entries = loadEntries();

  // Remove entry at the clicked index
  entries.splice(index, 1);
  saveEntries(entries);
  render();
});


/* ================================================
   EVENT — Clear all entries
   ================================================ */

clearBtn.addEventListener('click', () => {
  // Ask for confirmation before wiping all data
  if (!entries_exist()) return;
  if (!confirm('Clear all health entries? This cannot be undone.')) return;

  localStorage.removeItem(STORAGE_KEY);
  render();
});

/** Helper: returns true if there is at least one saved entry. */
function entries_exist() {
  return loadEntries().length > 0;
}


/* ================================================
   INITIALISE — pre-fill date, then render on load
   ================================================ */

/**
 * Set the date input to today's date by default.
 * We use local date parts to avoid UTC offset surprises.
 */
(function setDefaultDate() {
  const now   = new Date();
  const year  = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day   = String(now.getDate()).padStart(2, '0');
  dateInput.value = `${year}-${month}-${day}`;
})();

// Draw the UI from whatever is already stored
render();
