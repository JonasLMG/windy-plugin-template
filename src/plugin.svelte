<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { map } from '@windy/map';
  import { getPointForecastData } from '@windy/fetch';

  type Risk = 0 | 1 | 2 | 3;
  type Period = 'all' | 'night' | 'morning' | 'afternoon' | 'evening';

  type District = {
    name: string;
    lat: number;
    lon: number;
    cities: string;
    boundary: [number, number][];
  };

  type WeatherPoint = {
    timestamp: number;
    date: string;
    period: Period;
    temperature: number | null;
    gust: number | null;
    precipitation: number | null;
    snow: number | null;
  };

  type Assessment = {
    risk: Risk | null;
    reasons: string[];
  };

  const districts: District[] = [
    {
      name: 'Nordjylland',
      lat: 57.05, lon: 9.92,
      cities: 'Aalborg, Hjørring, Frederikshavn, Skagen',
      boundary: [
        [56.72,8.65],[57.05,8.35],[57.55,9.65],
        [57.75,10.65],[57.45,10.65],
        [57.10,10.35],[56.72,10.35]
      ]
    },
    {
      name: 'Vestjylland',
      lat: 56.25, lon: 8.35,
      cities: 'Holstebro, Lemvig, Ringkøbing, Struer',
      boundary: [
        [55.85,8.10],[56.30,8.05],[56.72,8.65],
        [56.72,9.10],[56.35,9.10],[55.85,9.10]
      ]
    },
    {
      name: 'Midtjylland',
      lat: 56.25, lon: 9.35,
      cities: 'Viborg, Silkeborg, Herning, Ikast',
      boundary: [
        [55.85,9.10],[56.35,9.10],[56.72,9.10],
        [56.72,10.05],[56.35,10.05],[55.85,10.05]
      ]
    },
    {
      name: 'Østjylland',
      lat: 56.10, lon: 10.15,
      cities: 'Aarhus, Randers, Horsens, Skanderborg',
      boundary: [
        [55.75,9.80],[55.85,10.05],[56.35,10.05],
        [56.72,10.05],[56.72,10.35],
        [56.40,10.85],[55.75,10.85]
      ]
    },
    {
      name: 'Sydjylland',
      lat: 55.65, lon: 8.75,
      cities: 'Esbjerg, Varde, Ribe, Vejen',
      boundary: [
        [55.25,8.10],[55.85,8.10],[55.85,9.80],
        [55.75,9.80],[55.45,9.75],[55.25,9.50]
      ]
    },
    {
      name: 'Sønderjylland',
      lat: 55.10, lon: 9.30,
      cities: 'Kolding, Haderslev, Aabenraa, Sønderborg',
      boundary: [
        [54.80,8.55],[55.25,8.10],[55.25,9.50],
        [55.45,9.75],[55.45,10.15],[54.80,10.15]
      ]
    },
    {
      name: 'Fyn',
      lat: 55.38, lon: 10.35,
      cities: 'Odense, Svendborg, Middelfart, Nyborg',
      boundary: [
        [55.05,9.65],[55.55,9.65],[55.65,10.25],
        [55.65,10.90],[55.05,10.90]
      ]
    },
    {
      name: 'Nordsjælland',
      lat: 55.95, lon: 12.25,
      cities: 'Hillerød, Helsingør, Frederikssund',
      boundary: [
        [55.75,11.70],[56.15,11.70],
        [56.15,12.65],[55.90,12.65],[55.75,12.35]
      ]
    },
    {
      name: 'København og omegn',
      lat: 55.68, lon: 12.57,
      cities: 'København, Frederiksberg, Amager, Vestegnen',
      boundary: [
        [55.50,12.15],[55.75,12.15],
        [55.90,12.35],[55.90,12.75],[55.50,12.75]
      ]
    },
    {
      name: 'Vest- og Sydsjælland',
      lat: 55.40, lon: 11.55,
      cities: 'Roskilde, Holbæk, Slagelse, Næstved',
      boundary: [
        [54.95,10.95],[55.75,10.95],
        [55.75,12.15],[55.50,12.15],
        [55.50,12.55],[54.95,12.55]
      ]
    },
    {
      name: 'Lolland-Falster',
      lat: 54.75, lon: 11.75,
      cities: 'Nakskov, Maribo, Nykøbing F.',
      boundary: [
        [54.50,10.95],[54.95,10.95],
        [54.95,12.55],[54.50,12.55]
      ]
    },
    {
      name: 'Bornholm',
      lat: 55.13, lon: 14.92,
      cities: 'Rønne, Nexø, Aakirkeby',
      boundary: [
        [54.95,14.65],[55.15,14.65],
        [55.32,14.90],[55.25,15.15],[55.00,15.15]
      ]
    }
  ];

  const riskNames = ['Normal', 'Forhøjet', 'Høj', 'Kritisk'];

  const riskColors = [
    '#2f9e44',
    '#f59f00',
    '#f76707',
    '#e03131'
  ];

  const periods: { key: Period; label: string }[] = [
    { key: 'all', label: 'Hele dagen' },
    { key: 'night', label: 'Nat 00-06' },
    { key: 'morning', label: 'Morgen 06-12' },
    { key: 'afternoon', label: 'Eftermiddag 12-18' },
    { key: 'evening', label: 'Aften 18-24' }
  ];

  let selected: District | null = null;
  let selectedDate = '';
  let selectedPeriod: Period = 'all';

  let availableDates: string[] = [];
  let forecasts: Record<string, WeatherPoint[]> = {};
  let overrides: Record<string, Risk> = {};

  let polygons: L.Polygon[] = [];
  let showBoundaries = true;
  let loading = false;
  let active = true;
  let lastUpdated = '';
  let loadError = '';

  const dateFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Copenhagen',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });

  const hourFormatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Copenhagen',
    hour: '2-digit',
    hourCycle: 'h23'
  });

  function localDate(timestamp: number): string {
    const parts = dateFormatter.formatToParts(new Date(timestamp));

    const year = parts.find(p => p.type === 'year');
    const month = parts.find(p => p.type === 'month');
    const day = parts.find(p => p.type === 'day');

    if (!year || !month || !day) return '';

    return year.value + '-' + month.value + '-' + day.value;
  }

  function localPeriod(timestamp: number): Period {
    const hour = Number(hourFormatter.format(new Date(timestamp)));

    if (hour < 6) return 'night';
    if (hour < 12) return 'morning';
    if (hour < 18) return 'afternoon';

    return 'evening';
  }

  function numberOrNull(value: unknown): number | null {
    if (typeof value !== 'number') return null;
    if (!Number.isFinite(value)) return null;

    return value;
  }

  function readForecast(result: any): WeatherPoint[] {
    const data = result?.data?.data;

    if (!data || !Array.isArray(data.ts)) {
      return [];
    }

    const points: WeatherPoint[] = [];

    for (let i = 0; i < data.ts.length; i++) {
      const timestamp = numberOrNull(data.ts[i]);

      if (timestamp === null) continue;

      const kelvin = numberOrNull(data.temperature?.[i]);

      points.push({
        timestamp: timestamp,
        date: localDate(timestamp),
        period: localPeriod(timestamp),
        temperature: kelvin === null ? null : kelvin - 273.15,
        gust: numberOrNull(data.windGust?.[i]),
        precipitation: numberOrNull(data.precipAmount?.[i]),
        snow: numberOrNull(data.precipSnowAmount?.[i])
      });
    }

    return points.sort((a, b) => a.timestamp - b.timestamp);
  }

  function pointsFor(
    name: string,
    date: string,
    period: Period
  ): WeatherPoint[] {
    const points = forecasts[name] || [];

    return points.filter(point => {
      if (point.date !== date) return false;

      if (period === 'all') return true;

      return point.period === period;
    });
  }

  function assess(points: WeatherPoint[]): Assessment {
    if (points.length === 0) {
      return {
        risk: null,
        reasons: ['Ingen prognosedata for perioden']
      };
    }

    let highest: Risk = 0;
    let valid = 0;

    const reasons: string[] = [];

    for (const point of points) {
      let risk: Risk = 0;

      if (point.temperature !== null) {
        valid++;

        if (point.temperature <= -7) {
          risk = 2;
          reasons.push('Meget lave temperaturer');
        } else if (point.temperature <= 0) {
          risk = 1;
          reasons.push('Frost eller temperatur omkring frysepunktet');
        }
      }

      if (point.gust !== null) {
        valid++;

        if (point.gust >= 25) {
          risk = 3;
          reasons.push('Meget kraftige vindstød');
        } else if (point.gust >= 20) {
          risk = Math.max(risk, 2) as Risk;
          reasons.push('Kraftige vindstød');
        } else if (point.gust >= 15) {
          risk = Math.max(risk, 1) as Risk;
          reasons.push('Forhøjede vindstød');
        }
      }

      if (
        point.temperature !== null &&
        point.precipitation !== null &&
        point.temperature <= 0 &&
        point.precipitation > 0
      ) {
        risk = Math.max(risk, 2) as Risk;
        reasons.push('Frost samtidig med nedbør');
      }

      if (point.snow !== null && point.snow > 0) {
        risk = Math.max(risk, 1) as Risk;
        reasons.push('Modellen viser sne-nedbør');
      }

      highest = Math.max(highest, risk) as Risk;
    }

    if (valid === 0) {
      return {
        risk: null,
        reasons: ['Utilstrækkelige vejrdata']
      };
    }

    return {
      risk: highest,
      reasons: Array.from(new Set(reasons)).slice(0, 5)
    };
  }

  function overrideKey(
    name: string,
    date: string,
    period: Period
  ): string {
    return name + '|' + date + '|' + period;
  }

  function getManualRisk(
    name: string,
    date: string,
    period: Period
  ): Risk | null {
    const key = overrideKey(name, date, period);

    if (Object.prototype.hasOwnProperty.call(overrides, key)) {
      return overrides[key];
    }

    return null;
  }

  function automaticAssessment(
    name: string,
    date: string,
    period: Period
  ): Assessment {
    return assess(pointsFor(name, date, period));
  }

  function effectiveRisk(
    name: string,
    date: string,
    period: Period
  ): Risk | null {
    const manual = getManualRisk(name, date, period);

    if (manual !== null) {
      return manual;
    }

    if (period !== 'all') {
      return automaticAssessment(name, date, period).risk;
    }

    const risks: Risk[] = [];

    for (const item of periods) {
      if (item.key === 'all') continue;

      const manualPeriod = getManualRisk(
        name,
        date,
        item.key
      );

      if (manualPeriod !== null) {
        risks.push(manualPeriod);
      } else {
        const automatic = automaticAssessment(
          name,
          date,
          item.key
        ).risk;

        if (automatic !== null) {
          risks.push(automatic);
        }
      }
    }

    if (risks.length === 0) return null;

    return Math.max(...risks) as Risk;
  }

  function currentRisk(name: string): Risk | null {
    if (!selectedDate) return null;

    return effectiveRisk(
      name,
      selectedDate,
      selectedPeriod
    );
  }

  function currentColor(name: string): string {
    const risk = currentRisk(name);

    if (risk === null) return '#868e96';

    return riskColors[risk];
  }

  function currentRiskText(name: string): string {
    const risk = currentRisk(name);

    if (risk === null) return 'Ukendt';

    return riskNames[risk];
  }

  function automaticRiskText(name: string): string {
    if (!selectedDate) return 'Ingen prognose';

    const assessment = automaticAssessment(
      name,
      selectedDate,
      selectedPeriod
    );

    if (assessment.risk === null) return 'Ukendt';

    return riskNames[assessment.risk];
  }

  function currentReasons(name: string): string[] {
    if (!selectedDate) return ['Ingen prognose'];

    const assessment = automaticAssessment(
      name,
      selectedDate,
      selectedPeriod
    );

    if (assessment.reasons.length > 0) {
      return assessment.reasons;
    }

    return ['Ingen væsentlige risikofaktorer i testmodellen'];
  }

  function updateStyles() {
    polygons.forEach((polygon, index) => {
      const district = districts[index];
      const chosen = selected?.name === district.name;
      const color = currentColor(district.name);

      polygon.setStyle({
        color: chosen ? '#ffffff' : color,
        weight: chosen ? 4 : 2,
        opacity: 0.95,
        fillColor: color,
        fillOpacity: chosen ? 0.35 : 0.15
      });
    });
  }

  function selectDistrict(district: District) {
    selected = district;

    map.setView([district.lat, district.lon], 8);

    updateStyles();
  }

  function chooseDate(date: string) {
    selectedDate = date;
    updateStyles();
  }

  function choosePeriod(period: Period) {
    selectedPeriod = period;
    updateStyles();
  }

  function setManualRisk(value: Risk | null) {
    if (!selected || !selectedDate) return;

    const key = overrideKey(
      selected.name,
      selectedDate,
      selectedPeriod
    );

    if (value === null) {
      const next = { ...overrides };
      delete next[key];
      overrides = next;
    } else {
      overrides = {
        ...overrides,
        [key]: value
      };
    }

    updateStyles();
  }

  function toggleBoundaries() {
    showBoundaries = !showBoundaries;

    polygons.forEach(polygon => {
      if (showBoundaries) {
        polygon.addTo(map);
      } else {
        map.removeLayer(polygon);
      }
    });

    if (showBoundaries) updateStyles();
  }

  async function refreshForecasts() {
    if (loading) return;

    loading = true;
    loadError = '';

    const next: Record<string, WeatherPoint[]> = {};

    try {
      for (const district of districts) {
        if (!active) break;

        try {
          const result = await getPointForecastData(
            'iconEu',
            {
              lat: district.lat,
              lon: district.lon,
              days: 7
            }
          );

          next[district.name] = readForecast(result);

        } catch (error) {
          console.error(
            'SOS forecast error:',
            district.name,
            error
          );

          next[district.name] = [];
        }
      }

      if (!active) return;

      forecasts = next;

      const allDates = new Set<string>();

      Object.values(forecasts).forEach(points => {
        points.forEach(point => {
          if (point.date) {
            allDates.add(point.date);
          }
        });
      });

      availableDates = Array.from(allDates)
        .sort()
        .slice(0, 7);

      if (
        !selectedDate ||
        !availableDates.includes(selectedDate)
      ) {
        selectedDate = availableDates[0] || '';
      }

      lastUpdated = new Date().toLocaleString('da-DK');

      if (availableDates.length === 0) {
        loadError = 'Ingen gyldige prognoser modtaget.';
      }

      updateStyles();

    } catch (error) {
      console.error('SOS refresh error:', error);
      loadError = 'Kunne ikke opdatere prognoserne.';
    } finally {
      loading = false;
    }
  }

  function displayDate(date: string): string {
    if (!date) return '';

    const parts = date.split('-').map(Number);

    const timestamp = Date.UTC(
      parts[0],
      parts[1] - 1,
      parts[2],
      12
    );

    return new Intl.DateTimeFormat('da-DK', {
      weekday: 'short',
      day: 'numeric',
      month: 'short'
    }).format(new Date(timestamp));
  }

  onMount(() => {
    active = true;

    map.setView([56.1, 10.8], 7);

    polygons = districts.map(district => {
      const polygon = L.polygon(
        district.boundary,
        {
          color: '#868e96',
          weight: 2,
          opacity: 0.95,
          fillColor: '#868e96',
          fillOpacity: 0.15
        }
      );

      polygon.addTo(map);

      return polygon;
    });

    refreshForecasts();
  });

  onDestroy(() => {
    active = false;

    polygons.forEach(polygon => {
      polygon.off();
      map.removeLayer(polygon);
    });

    polygons = [];
  });
</script>

<section class="plugin__content">

  <h2>SOS International Weather Monitor</h2>

  <p class="subtitle">
    Automatisk vejrrisiko for 12 danske distrikter
  </p>

  <div class="notice">
    TESTMODEL: Risikogrænser og vejrdata skal valideres
    før operationel anvendelse.
  </div>

  <div class="actions">
    <button
      type="button"
      on:click={toggleBoundaries}
    >
      {showBoundaries ? 'Skjul områder' : 'Vis områder'}
    </button>

    <button
      type="button"
      disabled={loading}
      on:click={refreshForecasts}
    >
      {loading ? 'Henter...' : 'Opdater prognoser'}
    </button>
  </div>

  {#if loadError}
    <p class="error">{loadError}</p>
  {/if}

  {#if lastUpdated}
    <p class="updated">Opdateret: {lastUpdated}</p>
  {/if}

  <h3>Vælg dag</h3>

  <div class="date-list">
    {#each availableDates as date}
      <button
        type="button"
        class:active={selectedDate === date}
        on:click={() => chooseDate(date)}
      >
        {displayDate(date)}
      </button>
    {/each}
  </div>

  {#if availableDates.length === 0}
    <p class="hint">
      Ingen prognosedage tilgængelige endnu.
    </p>
  {/if}

  <h3>Vælg tidspunkt</h3>

  <div class="period-list">
    {#each periods as period}
      <button
        type="button"
        class:active={selectedPeriod === period.key}
        on:click={() => choosePeriod(period.key)}
      >
        {period.label}
      </button>
    {/each}
  </div>

  <div class="legend">
    <span>🟢 Normal</span>
    <span>🟡 Forhøjet</span>
    <span>🟠 Høj</span>
    <span>🔴 Kritisk</span>
    <span>⚪ Ukendt</span>
  </div>

  <h3>Distrikter</h3>

  <div class="district-list">
    {#each districts as district}
      <button
        type="button"
        class:selected={selected?.name === district.name}
        on:click={() => selectDistrict(district)}
      >
        <span
          class="risk-dot"
          style:background={currentColor(district.name)}
        ></span>

        {district.name}
      </button>
    {/each}
  </div>

  {#if selected && selectedDate}
    <div class="details">

      <h3>{selected.name}</h3>

      <p>{selected.cities}</p>

      <p class="date-label">
        {displayDate(selectedDate)}
      </p>

      <div class="risk-box">
        <strong>Gældende risikoniveau</strong>

        <p
          class="risk-value"
          style:color={currentColor(selected.name)}
        >
          {currentRiskText(selected.name)}
        </p>
      </div>

      <p>
        <strong>Automatisk vurdering:</strong>
        {automaticRiskText(selected.name)}
      </p>

      <h4>Årsager</h4>

      <ul>
        {#each currentReasons(selected.name) as reason}
          <li>{reason}</li>
        {/each}
      </ul>

      <h4>Manuel risikovurdering</h4>

      <p class="small">
        Gælder kun det valgte distrikt, dato og tidspunkt.
      </p>

      <div class="risk-buttons">
        <button
          type="button"
          on:click={() => setManualRisk(0)}
        >
          Grøn
        </button>

        <button
          type="button"
          on:click={() => setManualRisk(1)}
        >
          Gul
        </button>

        <button
          type="button"
          on:click={() => setManualRisk(2)}
        >
          Orange
        </button>

        <button
          type="button"
          on:click={() => setManualRisk(3)}
        >
          Rød
        </button>
      </div>

      <button
        type="button"
        class="reset-button"
        on:click={() => setManualRisk(null)}
      >
        Nulstil manuel vurdering
      </button>

    </div>
  {:else}
    <p class="hint">
      Vælg en dag og et distrikt.
    </p>
  {/if}

  <p class="disclaimer">
    Prognoserne bygger på ét modelpunkt pr. distrikt.
    Grænserne er vejledende. Manuelle ændringer gemmes
    kun i den aktuelle pluginsession.
  </p>

</section>

<style>
  .plugin__content {
    padding: 16px;
  }

  h2 {
    font-size: 20px;
    font-weight: 700;
    margin-bottom: 8px;
  }

  h3 {
    font-size: 16px;
    font-weight: 700;
    margin: 18px 0 10px;
  }

  h4 {
    font-size: 14px;
    font-weight: 700;
    margin: 16px 0 8px;
  }

  .subtitle {
    margin-bottom: 12px;
  }

  .notice {
    background: #fff3bf;
    color: #664d03;
    padding: 10px;
    border-radius: 6px;
    font-size: 12px;
    margin-bottom: 14px;
  }

  button {
    cursor: pointer;
    border-radius: 6px;
    padding: 9px;
    border: 1px solid #8b9aa8;
    background: #edf5fc;
    color: #18354a;
  }

  button:disabled {
    opacity: 0.6;
    cursor: wait;
  }

  button.active,
  button.selected {
    background: #1686d9;
    color: white;
  }

  .actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-bottom: 14px;
  }

  .date-list {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .date-list button {
    font-size: 12px;
  }

  .period-list {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }

  .period-list button {
    font-size: 12px;
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin: 18px 0;
    font-size: 12px;
  }

  .district-list {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .district-list button {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
  }

  .risk-dot {
    width: 10px;
    height: 10px;
    min-width: 10px;
    border-radius: 50%;
    display: inline-block;
  }

  .details {
    margin-top: 20px;
    padding: 14px;
    border-radius: 8px;
    background: #e8f3fc;
    color: #18354a;
  }

  .date-label {
    font-weight: 700;
    margin-top: 12px;
  }

  .risk-box {
    background: white;
    padding: 12px;
    border-radius: 6px;
    margin: 14px 0;
  }

  .risk-value {
    font-size: 22px;
    font-weight: 700;
    margin: 8px 0 0;
  }

  .risk-buttons {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .reset-button {
    width: 100%;
    margin-top: 10px;
  }

  .small,
  .updated,
  .hint {
    font-size: 12px;
  }

  .error {
    color: #b02a37;
    font-weight: 700;
  }

  .disclaimer {
    margin-top: 20px;
    font-size: 11px;
    opacity: 0.85;
  }
</style>
