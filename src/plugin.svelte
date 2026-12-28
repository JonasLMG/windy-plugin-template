<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { map } from '@windy/map';
  import { getPointForecastData } from '@windy/fetch';

  type Risk = 0 | 1 | 2 | 3;
  type Department = 'damage' | 'roadside';
  type Period =
    'all' | 'night' | 'morning' | 'afternoon' | 'evening';

  type Coordinate = [number, number];

  type District = {
    name: string;
    lat: number;
    lon: number;
    cities: string;
    locations: Coordinate[];
    center?: Coordinate;
    radius?: number;
  };

  type Point = {
    ts: number;
    date: string;
    period: Period;
    temp: number | null;
    gust: number | null;
    rain: number | null;
    snow: number | null;
  };

  type Assessment = {
    risk: Risk | null;
    reasons: string[];
    count: number;
  };

  const districts: District[] = [
    {
      name: 'Nordjylland',
      lat: 57.05, lon: 9.92,
      cities: 'Aalborg, Hjørring, Frederikshavn, Skagen',
      locations: [
        [57.05,9.92],[57.46,9.98],
        [57.44,10.54],[57.72,10.58]
      ]
    },
    {
      name: 'Vestjylland',
      lat: 56.25, lon: 8.35,
      cities: 'Holstebro, Lemvig, Ringkøbing, Struer',
      locations: [
        [56.36,8.62],[56.55,8.31],
        [56.09,8.25],[56.49,8.59]
      ]
    },
    {
      name: 'Midtjylland',
      lat: 56.25, lon: 9.35,
      cities: 'Viborg, Silkeborg, Herning, Ikast',
      locations: [
        [56.45,9.40],[56.17,9.55],
        [56.14,8.97],[56.14,9.15]
      ]
    },
    {
      name: 'Østjylland',
      lat: 56.10, lon: 10.15,
      cities: 'Aarhus, Randers, Horsens, Skanderborg',
      locations: [
        [56.16,10.20],[56.46,10.04],
        [55.86,9.85],[56.04,9.93]
      ]
    },
    {
      name: 'Sydjylland',
      lat: 55.65, lon: 8.75,
      cities: 'Esbjerg, Varde, Ribe, Vejen',
      locations: [
        [55.47,8.45],[55.62,8.48],
        [55.33,8.77],[55.48,9.14]
      ]
    },
    {
      name: 'Sønderjylland',
      lat: 55.10, lon: 9.30,
      cities: 'Kolding, Haderslev, Aabenraa, Sønderborg',
      locations: [
        [55.49,9.47],[55.25,9.49],
        [55.04,9.42],[54.91,9.79]
      ]
    },
    {
      name: 'Fyn',
      lat: 55.38, lon: 10.35,
      cities: 'Odense, Svendborg, Middelfart, Nyborg',
      locations: [
        [55.40,10.39],[55.06,10.61],
        [55.51,9.73],[55.31,10.79]
      ]
    },
    {
      name: 'Nordsjælland',
      lat: 55.95, lon: 12.25,
      cities: 'Hillerød, Helsingør, Frederikssund',
      locations: [
        [55.93,12.31],[56.04,12.61],
        [55.84,12.07]
      ]
    },
    {
      name: 'København og omegn',
      lat: 55.68, lon: 12.57,
      cities: 'København, Frederiksberg, Amager, Vestegnen',
      locations: [
        [55.68,12.57],[55.68,12.53],
        [55.61,12.60],[55.65,12.35]
      ]
    },
    {
      name: 'Vest- og Sydsjælland',
      lat: 55.40, lon: 11.55,
      cities: 'Roskilde, Holbæk, Slagelse, Næstved',
      locations: [
        [55.64,12.08],[55.72,11.71],
        [55.40,11.35],[55.23,11.76]
      ]
    },
    {
      name: 'Lolland-Falster',
      lat: 54.75, lon: 11.75,
      cities: 'Nakskov, Maribo, Nykøbing F.',
      locations: [
        [54.83,11.14],[54.78,11.50],
        [54.77,11.87]
      ]
    },
    {
      name: 'Bornholm',
      lat: 55.13, lon: 14.92,
      cities: 'Rønne, Nexø, Aakirkeby',
      locations: [
        [55.10,14.71],[55.06,15.13],
        [55.07,14.92]
      ]
    }
  ];

  const riskNames = [
    'Normal',
    'Forhøjet',
    'Høj',
    'Kritisk'
  ];

  const riskColors = [
    '#269b63',
    '#e7b63e',
    '#f47c36',
    '#d94350'
  ];

  const periods: {
    key: Period;
    label: string;
  }[] = [
    { key: 'all', label: 'Hele dagen' },
    { key: 'night', label: 'Nat 00-06' },
    { key: 'morning', label: 'Morgen 06-12' },
    { key: 'afternoon', label: 'Eftermiddag 12-18' },
    { key: 'evening', label: 'Aften 18-24' }
  ];

  const UPDATE_INTERVAL = 30 * 60 * 1000;

  let department: Department = 'damage';

  let selected: District | null = null;
  let selectedDate = '';
  let selectedPeriod: Period = 'all';

  let dates: string[] = [];
  let forecasts: Record<string, Point[]> = {};
  let overrides: Record<string, Risk> = {};

  let circles: L.Polygon[] = [];
  let showCircles = true;

  let loading = false;
  let active = true;

  let updated = '';
  let nextUpdate = '';
  let loadError = '';

  let refreshTimer: ReturnType<typeof setInterval> | null = null;
  let clockTimer: ReturnType<typeof setInterval> | null = null;
  let nextRefreshAt = 0;

  let tab: 'overview' | 'district' = 'overview';

  function distance(
    a: Coordinate,
    b: Coordinate
  ): number {
    const rad = Math.PI / 180;

    const dLat = (b[0] - a[0]) * rad;
    const dLon = (b[1] - a[1]) * rad;

    const x =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(a[0] * rad) *
      Math.cos(b[0] * rad) *
      Math.sin(dLon / 2) ** 2;

    return 6371000 * 2 *
      Math.atan2(
        Math.sqrt(x),
        Math.sqrt(1 - x)
      );
  }

  function prepareCircles() {
    for (const district of districts) {
      const lat = district.locations.reduce(
        (sum, p) => sum + p[0], 0
      ) / district.locations.length;

      const lon = district.locations.reduce(
        (sum, p) => sum + p[1], 0
      ) / district.locations.length;

      const center: Coordinate = [lat, lon];

      const maxDistance = Math.max(
        ...district.locations.map(
          p => distance(center, p)
        )
      );

      district.center = center;
      district.radius = maxDistance + 8000;
    }
  }

  function createCirclePoints(
    center: Coordinate,
    radiusMeters: number
  ): Coordinate[] {
    const points: Coordinate[] = [];

    const earthRadius = 6371000;

    const lat1 = center[0] * Math.PI / 180;
    const lon1 = center[1] * Math.PI / 180;

    const angularDistance =
      radiusMeters / earthRadius;

    for (let i = 0; i < 72; i++) {
      const bearing = 2 * Math.PI * i / 72;

      const lat2 = Math.asin(
        Math.sin(lat1) *
        Math.cos(angularDistance) +
        Math.cos(lat1) *
        Math.sin(angularDistance) *
        Math.cos(bearing)
      );

      const lon2 = lon1 + Math.atan2(
        Math.sin(bearing) *
        Math.sin(angularDistance) *
        Math.cos(lat1),

        Math.cos(angularDistance) -
        Math.sin(lat1) * Math.sin(lat2)
      );

      points.push([
        lat2 * 180 / Math.PI,
        lon2 * 180 / Math.PI
      ]);
    }

    return points;
  }

  const dateParts = new Intl.DateTimeFormat(
    'en-GB',
    {
      timeZone: 'Europe/Copenhagen',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }
  );

  const hourFormat = new Intl.DateTimeFormat(
    'en-GB',
    {
      timeZone: 'Europe/Copenhagen',
      hour: '2-digit',
      hourCycle: 'h23'
    }
  );

  function localDate(ts: number): string {
    const parts = dateParts.formatToParts(
      new Date(ts)
    );

    const get = (t: string) =>
      parts.find(p => p.type === t)?.value || '';

    return (
      get('year') + '-' +
      get('month') + '-' +
      get('day')
    );
  }

  function localPeriod(ts: number): Period {
    const h = Number(
      hourFormat.format(new Date(ts))
    );

    if (h < 6) return 'night';
    if (h < 12) return 'morning';
    if (h < 18) return 'afternoon';

    return 'evening';
  }

  function num(v: any): number | null {
    return typeof v === 'number' &&
      Number.isFinite(v)
      ? v : null;
  }

  function readForecast(result: any): Point[] {
    const data = result?.data?.data;

    if (!data || !Array.isArray(data.ts)) {
      return [];
    }

    const out: Point[] = [];

    for (let i = 0; i < data.ts.length; i++) {
      const ts = num(data.ts[i]);

      if (ts === null) continue;

      const k = num(data.temperature?.[i]);

      out.push({
        ts,
        date: localDate(ts),
        period: localPeriod(ts),
        temp: k === null ? null : k - 273.15,
        gust: num(data.windGust?.[i]),
        rain: num(data.precipAmount?.[i]),
        snow: num(data.precipSnowAmount?.[i])
      });
    }

    return out.sort((a, b) => a.ts - b.ts);
  }

  function pointsFor(
    name: string,
    date: string,
    period: Period
  ): Point[] {
    return (forecasts[name] || []).filter(p =>
      p.date === date &&
      (period === 'all' || p.period === period)
    );
  }

  function assessRoadside(points: Point[]): Assessment {
    if (!points.length) {
      return {
        risk: null,
        reasons: ['Ingen prognosepunkter'],
        count: 0
      };
    }

    let highest: Risk = 0;
    let valid = 0;

    const reasons: string[] = [];

    for (const p of points) {
      let risk: Risk = 0;

      if (p.temp !== null) {
        valid++;

        if (p.temp < -5) {
          risk = 2;
          reasons.push('Temperatur under -5 °C');
        } else if (p.temp < 0) {
          risk = 1;
          reasons.push('Temperatur under 0 °C');
        }
      }

      // Snegrænsen på 0,5 cm pr. 6 timer
      // aktiveres først efter enhedsvalidering.
      if (p.snow !== null && p.snow > 0) {
        reasons.push('Sne-nedbør i prognosen');
      }

      highest = Math.max(highest, risk) as Risk;
    }

    if (!valid) {
      return {
        risk: null,
        reasons: ['Utilstrækkelige temperaturdata'],
        count: points.length
      };
    }

    return {
      risk: highest,
      reasons: Array.from(new Set(reasons)),
      count: points.length
    };
  }

  function assessDamage(points: Point[]): Assessment {
    if (!points.length) {
      return {
        risk: null,
        reasons: ['Ingen prognosepunkter'],
        count: 0
      };
    }

    let highest: Risk = 0;
    let valid = 0;

    const reasons: string[] = [];

    for (const p of points) {
      let risk: Risk = 0;

      if (p.gust !== null) {
        valid++;

        // Foreløbige vindgrænser.
        // Windys rå enheder skal valideres.

        if (p.gust >= 25) {
          risk = 3;
          reasons.push('Meget kraftige vindstød');
        } else if (p.gust >= 20) {
          risk = 2;
          reasons.push('Kraftige vindstød');
        } else if (p.gust >= 15) {
          risk = 1;
          reasons.push('Forhøjede vindstød');
        }
      }

      if (p.rain !== null && p.rain > 0) {
        reasons.push('Nedbør i prognosen');
      }

      if (p.snow !== null && p.snow > 0) {
        reasons.push('Sne-nedbør i prognosen');
      }

      highest = Math.max(highest, risk) as Risk;
    }

    if (!valid) {
      return {
        risk: null,
        reasons: ['Utilstrækkelige vinddata'],
        count: points.length
      };
    }

    return {
      risk: highest,
      reasons: Array.from(new Set(reasons)),
      count: points.length
    };
  }

  function assess(points: Point[]): Assessment {
    return department === 'damage'
      ? assessDamage(points)
      : assessRoadside(points);
  }

  function key(
    name: string,
    date: string,
    period: Period
  ): string {
    return (
      department + '|' +
      name + '|' +
      date + '|' +
      period
    );
  }

  function manual(
    name: string,
    date: string,
    period: Period
  ): Risk | null {
    const k = key(name, date, period);

    return Object.prototype.hasOwnProperty.call(
      overrides, k
    )
      ? overrides[k]
      : null;
  }

  function automatic(
    name: string,
    date: string,
    period: Period
  ): Assessment {
    return assess(pointsFor(name, date, period));
  }

  function effective(
    name: string,
    date: string,
    period: Period
  ): Risk | null {
    const m = manual(name, date, period);

    if (m !== null) return m;

    if (period !== 'all') {
      return automatic(name, date, period).risk;
    }

    const vals: Risk[] = [];

    for (const p of periods) {
      if (p.key === 'all') continue;

      const override = manual(name, date, p.key);

      const r = override !== null
        ? override
        : automatic(name, date, p.key).risk;

      if (r !== null) vals.push(r);
    }

    return vals.length
      ? Math.max(...vals) as Risk
      : null;
  }

  function current(name: string): Risk | null {
    return selectedDate
      ? effective(name, selectedDate, selectedPeriod)
      : null;
  }

  function color(name: string): string {
    const r = current(name);

    return r === null
      ? '#8795a5'
      : riskColors[r];
  }

  function label(r: Risk | null): string {
    return r === null
      ? 'Ukendt'
      : riskNames[r];
  }

  function dayColor(
    name: string,
    date: string
  ): string {
    const r = effective(name, date, 'all');

    return r === null
      ? '#8795a5'
      : riskColors[r];
  }

  function riskDescription(r: Risk | null): string {
    if (r === null) {
      return 'Utilstrækkelige vejrdata';
    }

    if (department === 'damage') {
      const descriptions = [
        '0 % påvirkning på antal opkald',
        'Risiko for ca. 5-10 % flere skadeanmeldelser',
        'Risiko for 10-25 % flere skadeanmeldelser',
        'Risiko for over 25 % flere skadeanmeldelser'
      ];

      return descriptions[r];
    }

    const descriptions = [
      'Ingen væsentlig påvirkning forventes',
      'Temperatur under 0 °C',
      'Temperatur under -5 °C',
      'Snefald over 0,5 cm på 6 timer'
    ];

    return descriptions[r];
  }

  function summary(): number[] {
    const result = [0, 0, 0, 0, 0];

    for (const d of districts) {
      const r = current(d.name);

      result[r === null ? 4 : r]++;
    }

    return result;
  }

  function dateLabel(date: string): string {
    const a = date.split('-').map(Number);

    if (
      a.length !== 3 ||
      a.some(n => !Number.isFinite(n))
    ) {
      return date;
    }

    return new Intl.DateTimeFormat(
      'da-DK',
      {
        weekday: 'short',
        day: 'numeric',
        month: 'short'
      }
    ).format(
      new Date(
        Date.UTC(a[0], a[1] - 1, a[2], 12)
      )
    );
  }

  function stats(name: string) {
    const pts = pointsFor(
      name,
      selectedDate,
      selectedPeriod
    );

    const values = (field: keyof Point): number[] =>
      pts.map(p => p[field])
        .filter((v): v is number =>
          typeof v === 'number' &&
          Number.isFinite(v)
        );

    const temps = values('temp');
    const gusts = values('gust');
    const rains = values('rain');
    const snows = values('snow');

    return {
      min: temps.length ? Math.min(...temps) : null,
      max: temps.length ? Math.max(...temps) : null,
      gust: gusts.length ? Math.max(...gusts) : null,
      rain: rains.length
        ? rains.reduce((a, b) => a + b, 0)
        : null,
      snow: snows.length
        ? snows.reduce((a, b) => a + b, 0)
        : null,
      count: pts.length
    };
  }

  function fmt(v: number | null): string {
    return v === null
      ? 'Ukendt'
      : v.toFixed(1).replace('.', ',');
  }

  function updateStyles() {
    circles.forEach((circle, i) => {
      const d = districts[i];
      const chosen = selected?.name === d.name;
      const c = color(d.name);

      circle.setStyle({
        color: chosen ? '#ffffff' : c,
        weight: chosen ? 4 : 2,
        opacity: 0.95,
        fillColor: c,
        fillOpacity: chosen ? 0.22 : 0.12
      });
    });
  }

  function chooseDistrict(d: District) {
    selected = d;
    tab = 'district';

    const center: Coordinate =
      d.center || [d.lat, d.lon];

    map.setView(center, 8);

    updateStyles();
  }

  function chooseDepartment(value: Department) {
    department = value;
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

  function setManual(r: Risk | null) {
    if (!selected || !selectedDate) return;

    const k = key(
      selected.name,
      selectedDate,
      selectedPeriod
    );

    const next = { ...overrides };

    if (r === null) {
      delete next[k];
    } else {
      next[k] = r;
    }

    overrides = next;
    updateStyles();
  }

  function manualByIndex(i: number) {
    if (i >= 0 && i <= 3) {
      setManual(i as Risk);
    }
  }

  function toggleCircles() {
    showCircles = !showCircles;

    circles.forEach(circle => {
      if (showCircles) {
        circle.addTo(map);
      } else {
        map.removeLayer(circle);
      }
    });

    if (showCircles) updateStyles();
  }

  function onMapClick(event: any) {
    if (!showCircles || !event?.latlng) return;

    const point: Coordinate = [
      event.latlng.lat,
      event.latlng.lng
    ];

    let best: District | null = null;
    let bestDistance = Infinity;

    for (const d of districts) {
      if (!d.center || !d.radius) continue;

      const dist = distance(point, d.center);

      if (
        dist <= d.radius &&
        dist < bestDistance
      ) {
        best = d;
        bestDistance = dist;
      }
    }

    if (best) chooseDistrict(best);
  }

  function formatTime(timestamp: number): string {
    return new Date(timestamp).toLocaleTimeString(
      'da-DK',
      {
        hour: '2-digit',
        minute: '2-digit'
      }
    );
  }

  function updateNextRefresh() {
    if (!nextRefreshAt) {
      nextUpdate = '';
      return;
    }

    nextUpdate = formatTime(nextRefreshAt);
  }

  function scheduleNextRefresh() {
    nextRefreshAt = Date.now() + UPDATE_INTERVAL;
    updateNextRefresh();
  }

  async function refreshForecasts() {
    if (loading || !active) return;

    loading = true;
    loadError = '';

    const next: Record<string, Point[]> = {};

    try {
      for (const d of districts) {
        if (!active) break;

        try {
          const result = await getPointForecastData(
            'iconEu',
            {
              lat: d.lat,
              lon: d.lon,
              days: 7
            }
          );

          next[d.name] = readForecast(result);
        } catch (err) {
          console.error('SOS forecast', d.name, err);

          // Behold tidligere gyldige data ved fejl.
          next[d.name] = forecasts[d.name] || [];
        }
      }

      if (!active) return;

      forecasts = next;

      const all = new Set<string>();

      Object.values(next).forEach(pts =>
        pts.forEach(p => {
          if (p.date) all.add(p.date);
        })
      );

      dates = Array.from(all)
        .sort()
        .slice(0, 7);

      if (!dates.includes(selectedDate)) {
        selectedDate = dates[0] || '';
      }

      updated = new Date().toLocaleString('da-DK');

      if (!dates.length) {
        loadError =
          'Ingen gyldige prognoser modtaget.';
      }

      updateStyles();
    } catch (err) {
      console.error(err);
      loadError =
        'Prognoser kunne ikke opdateres.';
    } finally {
      loading = false;

      if (active) {
        scheduleNextRefresh();
      }
    }
  }

  onMount(() => {
    active = true;

    prepareCircles();

    map.setView([56.1, 10.8], 7);

    circles = districts.map(d => {
      const center: Coordinate =
        d.center || [d.lat, d.lon];

      const radius = d.radius || 20000;

      const circle = L.polygon(
        createCirclePoints(center, radius),
        {
          color: '#8795a5',
          weight: 2,
          opacity: 0.95,
          fillColor: '#8795a5',
          fillOpacity: 0.12
        }
      );

      circle.addTo(map);

      return circle;
    });

    map.on('click', onMapClick);

    refreshForecasts();

    // Kontroller hvert minut, om opdatering er nødvendig.
    refreshTimer = setInterval(() => {
      if (
        active &&
        !loading &&
        nextRefreshAt > 0 &&
        Date.now() >= nextRefreshAt
      ) {
        refreshForecasts();
      }
    }, 60 * 1000);

    clockTimer = setInterval(() => {
      updateNextRefresh();
    }, 60 * 1000);
  });

  onDestroy(() => {
    active = false;

    if (refreshTimer !== null) {
      clearInterval(refreshTimer);
      refreshTimer = null;
    }

    if (clockTimer !== null) {
      clearInterval(clockTimer);
      clockTimer = null;
    }

    map.off('click', onMapClick);

    circles.forEach(circle => {
      circle.off();
      map.removeLayer(circle);
    });

    circles = [];
  });
</script>

<section class="plugin__content sos-monitor">

  <header class="hero">
    <div class="eyebrow">
      SOS INTERNATIONAL · TESTVERSION 0.9.0
    </div>

    <h2>Weather Monitor</h2>

    <p>
      Vejrrisiko for 12 distrikter · ICON-EU
    </p>
  </header>

  <div class="warning">
    Foreløbige risikoregler.
    Risikoprocenter er vejledende planlægningsscenarier.
    Vejrdata og enheder skal valideres før drift.
  </div>

  <h3>Vælg afdeling</h3>

  <div class="department-switch">
    <button
      type="button"
      class:active={department === 'damage'}
      on:click={() => chooseDepartment('damage')}
    >
      🏠 Døgnskade
    </button>

    <button
      type="button"
      class:active={department === 'roadside'}
      on:click={() => chooseDepartment('roadside')}
    >
      🚗 Vejhjælp
    </button>
  </div>

  <div class="toolbar">
    <button
      type="button"
      on:click={toggleCircles}
    >
      {showCircles
        ? 'Skjul cirkler'
        : 'Vis cirkler'}
    </button>

    <button
      type="button"
      disabled={loading}
      on:click={refreshForecasts}
    >
      {loading
        ? 'Henter...'
        : 'Opdater prognoser'}
    </button>
  </div>

  {#if loadError}
    <p class="error">{loadError}</p>
  {/if}

  {#if updated}
    <p class="muted">
      Senest hentet: {updated}
    </p>
  {/if}

  {#if nextUpdate}
    <p class="muted">
      Næste automatiske opdatering: {nextUpdate}
    </p>
  {/if}

  <nav class="tabs" aria-label="Dashboardvisning">
    <button
      type="button"
      class:active={tab === 'overview'}
      on:click={() => tab = 'overview'}
    >
      Overblik
    </button>

    <button
      type="button"
      class:active={tab === 'district'}
      on:click={() => tab = 'district'}
    >
      Distrikt
    </button>
  </nav>

  <h3>Dato</h3>

  <div class="dates">
    {#each dates as date}
      <button
        type="button"
        class:active={selectedDate === date}
        on:click={() => chooseDate(date)}
      >
        {dateLabel(date)}
      </button>
    {/each}
  </div>

  {#if !dates.length}
    <p class="muted">
      {loading
        ? 'Henter prognoser...'
        : 'Ingen prognosedage tilgængelige.'}
    </p>
  {/if}

  <h3>Periode</h3>

  <div class="periods">
    {#each periods as p}
      <button
        type="button"
        class:active={selectedPeriod === p.key}
        on:click={() => choosePeriod(p.key)}
      >
        {p.label}
      </button>
    {/each}
  </div>

  {#if tab === 'overview'}

    <h3>
      Nationalt overblik:
      {department === 'damage'
        ? 'Døgnskade'
        : 'Vejhjælp'}
    </h3>

    <div class="kpis">
      {#each ['Normal', 'Forhøjet', 'Høj', 'Kritisk', 'Ukendt'] as text, i}
        <div class="kpi">
          <span
            class="dot"
            style:background={i === 4
              ? '#8795a5'
              : riskColors[i]}
          ></span>

          <strong>{summary()[i]}</strong>
          <small>{text}</small>
        </div>
      {/each}
    </div>

    <h3>Risikoforklaring</h3>

    <div class="risk-explanations">
      {#each riskNames as name, i}
        <div>
          <span
            class="dot"
            style:background={riskColors[i]}
          ></span>

          <strong>{name}</strong>

          <small>{riskDescription(i as Risk)}</small>
        </div>
      {/each}
    </div>

    <h3>7-dages oversigt</h3>

    <p class="muted">
      Vælg et felt for at åbne distriktet og dagen.
      Farverne er foreløbige testvurderinger.
    </p>

    <div class="matrix-wrap">
      <table class="matrix">
        <thead>
          <tr>
            <th>Distrikt</th>

            {#each dates as date}
              <th>{dateLabel(date)}</th>
            {/each}
          </tr>
        </thead>

        <tbody>
          {#each districts as d}
            <tr>
              <th>{d.name}</th>

              {#each dates as date}
                <td>
                  <button
                    type="button"
                    class="cell"
                    style:background={dayColor(d.name, date)}
                    title={d.name + ' · ' + dateLabel(date)}
                    aria-label={d.name + ' ' + dateLabel(date) + ' ' + label(effective(d.name, date, 'all'))}
                    on:click={() => {
                      chooseDate(date);
                      chooseDistrict(d);
                    }}
                  >
                    {' '}
                  </button>
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

  {/if}

  {#if tab === 'district'}

    <h3>Vælg distrikt</h3>

    <div class="districts">
      {#each districts as d}
        <button
          type="button"
          class:active={selected?.name === d.name}
          on:click={() => chooseDistrict(d)}
        >
          <span
            class="dot"
            style:background={color(d.name)}
          ></span>

          {d.name}
        </button>
      {/each}
    </div>

    {#if selected && selectedDate}
      <div class="detail">

        <h3>{selected.name}</h3>

        <p class="muted">
          {selected.cities}
        </p>

        <div class="riskbox">
          <small>
            Gældende risiko · {dateLabel(selectedDate)}
          </small>

          <strong style:color={color(selected.name)}>
            {label(current(selected.name))}
          </strong>

          <p class="risk-description">
            {riskDescription(current(selected.name))}
          </p>

          <small>
            Automatisk:
            {label(
              automatic(
                selected.name,
                selectedDate,
                selectedPeriod
              ).risk
            )}
          </small>
        </div>

        <h3>Vejrdata for perioden</h3>

        <div class="metrics">
          <div>
            <small>Temperatur min.</small>
            <strong>
              {fmt(stats(selected.name).min)} °C
            </strong>
          </div>

          <div>
            <small>Temperatur maks.</small>
            <strong>
              {fmt(stats(selected.name).max)} °C
            </strong>
          </div>

          <div>
            <small>Vindstød maks. *</small>
            <strong>
              {fmt(stats(selected.name).gust)} m/s
            </strong>
          </div>

          <div>
            <small>Nedbørssum *</small>
            <strong>
              {fmt(stats(selected.name).rain)}
            </strong>
          </div>

          <div>
            <small>Sne-nedbørssum *</small>
            <strong>
              {fmt(stats(selected.name).snow)}
            </strong>
          </div>

          <div>
            <small>Prognosepunkter</small>
            <strong>
              {stats(selected.name).count}
            </strong>
          </div>
        </div>

        <p class="muted">
          * Foreløbige modelværdier.
          Enheder og summering er ikke valideret.
          Sne-nedbør er ikke snedybde.
        </p>

        <h3>Årsager til automatisk vurdering</h3>

        <ul>
          {#each (
            automatic(
              selected.name,
              selectedDate,
              selectedPeriod
            ).reasons.length
              ? automatic(
                  selected.name,
                  selectedDate,
                  selectedPeriod
                ).reasons
              : ['Ingen væsentlige indikatorer']
          ) as reason}
            <li>{reason}</li>
          {/each}
        </ul>

        <h3>Manuel justering</h3>

        <p class="muted">
          Gælder kun den valgte afdeling,
          dato og periode i denne pluginsession.
        </p>

        <div class="manual">
          {#each riskNames as name, i}
            <button
              type="button"
              on:click={() => manualByIndex(i)}
            >
              {name}
            </button>
          {/each}
        </div>

        <button
          type="button"
          class="reset"
          on:click={() => setManual(null)}
        >
          Nulstil manuel justering
        </button>

        {#if manual(
          selected.name,
          selectedDate,
          selectedPeriod
        ) !== null}
          <p class="manual-note">
            Manuel vurdering er aktiv.
          </p>
        {/if}

      </div>
    {:else}
      <p class="muted">
        Vælg dato og distrikt for detaljer.
      </p>
    {/if}

  {/if}

  <footer>
    Kun test. Ét prognosepunkt pr. distrikt.
    Cirklerne er vejledende og kan overlappe.
    Manuelle ændringer deles ikke med kolleger.
    Automatisk opdatering sker kun, mens pluginet er åbent.
  </footer>

</section>

<style>
  .sos-monitor {
    padding: 16px;
    color: #edf3f9;
    background: #202b36;
    min-height: 100%;
    font-size: 13px;
  }

  .hero {
    background: #30465b;
    border-radius: 12px;
    padding: 17px;
    margin-bottom: 12px;
  }

  .eyebrow {
    font-size: 10px;
    letter-spacing: 1.1px;
    color: #a7d5f7;
    font-weight: 700;
  }

  h2 {
    font-size: 23px;
    line-height: 1.15;
    margin: 7px 0;
    font-weight: 750;
    color: white;
  }

  .hero p {
    margin: 0;
    color: #d4e2ef;
  }

  h3 {
    font-size: 15px;
    font-weight: 700;
    margin: 19px 0 9px;
    color: white;
  }

  .warning {
    background: #564526;
    border: 1px solid #a78235;
    color: #ffe5a6;
    border-radius: 8px;
    padding: 10px;
    font-size: 12px;
  }

  .department-switch,
  .toolbar,
  .tabs,
  .manual {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-top: 12px;
  }

  button {
    border: 1px solid #63788c;
    background: #35485b;
    color: #f2f7fb;
    border-radius: 7px;
    padding: 9px 7px;
    cursor: pointer;
    font: inherit;
  }

  button:hover {
    background: #42627e;
  }

  button:focus-visible {
    outline: 3px solid #93ceff;
    outline-offset: 2px;
  }

  button.active {
    background: #197ac1;
    border-color: #87cfff;
    color: white;
  }

  button:disabled {
    opacity: 0.55;
    cursor: wait;
  }

  .dates {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .dates button {
    font-size: 11px;
  }

  .periods {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
  }

  .periods button {
    font-size: 11px;
  }

  .muted {
    color: #b9c9d6;
    font-size: 11px;
    line-height: 1.5;
  }

  .error {
    color: #ffc4c4;
  }

  .kpis {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 7px;
  }

  .kpi {
    background: #344657;
    padding: 11px 6px;
    border-radius: 9px;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
  }

  .kpi strong {
    font-size: 22px;
    color: white;
  }

  .kpi small {
    font-size: 10px;
    color: #d5e3ed;
  }

  .dot {
    display: inline-block;
    width: 10px;
    height: 10px;
    min-width: 10px;
    border-radius: 50%;
  }

  .risk-explanations {
    display: grid;
    gap: 7px;
  }

  .risk-explanations div {
    background: #344657;
    border-radius: 8px;
    padding: 10px;
    display: flex;
    align-items: center;
    gap: 9px;
    flex-wrap: wrap;
  }

  .risk-explanations strong {
    font-size: 12px;
  }

  .risk-explanations small {
    color: #d5e3ed;
    font-size: 11px;
    width: 100%;
  }

  .matrix-wrap {
    overflow-x: auto;
    max-width: 100%;
    border-radius: 8px;
    border: 1px solid #53677b;
  }

  .matrix {
    border-collapse: collapse;
    min-width: 590px;
    width: 100%;
    font-size: 10px;
  }

  .matrix th,
  .matrix td {
    padding: 6px 4px;
    border-bottom: 1px solid #425468;
    text-align: center;
  }

  .matrix th:first-child {
    text-align: left;
    min-width: 100px;
    position: sticky;
    left: 0;
    background: #2c3c4d;
  }

  .matrix thead th {
    background: #35485b;
  }

  .cell {
    width: 25px;
    height: 24px;
    padding: 0;
    border: 1px solid #ffffff55;
  }

  .districts {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 7px;
  }

  .districts button {
    font-size: 11px;
    display: flex;
    align-items: center;
    gap: 6px;
    text-align: left;
  }

  .detail {
    background: #2e4051;
    border-radius: 11px;
    padding: 13px;
    margin-top: 14px;
  }

  .riskbox {
    background: #1e2c39;
    border-radius: 8px;
    padding: 13px;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .riskbox strong {
    font-size: 23px;
  }

  .riskbox small {
    color: #d5e3ed;
  }

  .risk-description {
    font-size: 12px;
    color: #e8f1fa;
    line-height: 1.5;
  }

  .metrics {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 7px;
  }

  .metrics div {
    background: #1e2c39;
    padding: 10px;
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .metrics small {
    color: #bcd0df;
    font-size: 10px;
  }

  .metrics strong {
    font-size: 17px;
    color: white;
  }

  .manual-note {
    color: #ffe5a6;
    font-size: 12px;
  }

  .reset {
    width: 100%;
    margin-top: 8px;
  }

  ul {
    padding-left: 18px;
    line-height: 1.6;
  }

  footer {
    border-top: 1px solid #4c6174;
    padding-top: 12px;
    margin-top: 20px;
    color: #aebfce;
    font-size: 10px;
    line-height: 1.5;
  }
</style>
