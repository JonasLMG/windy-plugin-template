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
    count: number;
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
  const riskColors = ['#2f9e44', '#f59f00', '#f76707', '#e03131'];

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

  const dateFormatter = new Intl.DateTimeFormat('en-CA', {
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

    const year = parts.find(p => p.type === 'year')?.value;
    const month = parts.find(p => p.type === 'month')?.value;
    const day = parts.find(p => p.type === 'day')?.value;

    return `${year}-${month}-${day}`;
  }

  function localPeriod(timestamp: number): Period {
    const hour = Number(hourFormatter.format(new Date(timestamp)));

    if (hour < 6) return 'night';
    if (hour < 12) return 'morning';
    if (hour < 18) return 'afternoon';

    return 'evening';
  }

  function numberOrNull(value: unknown): number | null {
    return typeof value === 'number' && Number.isFinite(value)
      ? value
      : null;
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
        timestamp,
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
    return (forecasts[name] || []).filter(point =>
      point.date === date &&
      (period === 'all' || point.period === period)
    );
  }

  // Foreløbig risikomodel.
  // Vindstød antages at være m/s.
  // Nedbør og sne bruges kun som støtteindikatorer,
  // indtil deres enheder og intervaller er verificeret.

  function assess(points: WeatherPoint[]): Assessment {
    if (!points.length) {
      return {
        risk: null,
        reasons: ['Ingen prognosedata for perioden'],
        count: 0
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
        } else if (point.temperature <= -3) {
          risk = Math.max(risk, 1) as Risk;
          reasons.push('Frost');
        } else if (point.temperature <= 0) {
          risk = Math.max(risk, 1) as Risk;
          reasons.push('Temperatur omkring frysepunktet');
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

      // Foreløbig kombinationsindikator.
      // Ikke en egentlig beregning af isslag.
      if (
        point.temperature !== null &&
        point.precipitation !== null &&
        point.temperature <= 0 &&
        point.precipitation > 0
      ) {
        risk = Math.max(risk, 2) as Risk;
        reasons.push('Frost samtidig med nedbør');
      }

      if (
        point.snow !== null &&
        point.snow > 0
      ) {
        risk = Math.max(risk, 1) as Risk;
        reasons.push('Modellen viser sne-nedbør');
      }

      highest = Math.max(highest, risk) as Risk;
    }

    if (!valid) {
      return {
        risk: null,
        reasons: ['Utilstrækkelige vejrdata'],
        count: points.length
      };
    }

    return {
      risk: highest,
      reasons: [...new Set(reasons)].slice(0, 5),
      count: points.length
    };
  }

  function overrideKey(
    name: string,
    date: string,
    period: Period
  ): string {
    return `${name}|${date}|${period}`;
  }

  function getManualRisk(
    name: string,
    date: string,
    period: Period
  ): Risk | null {
    const key = overrideKey(name, date, period);

    return Object.prototype.hasOwnProperty.call(overrides, key)
      ? overrides[key]
      : null;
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

    if (manual !== null) return manual;

    // Dagsrisikoen tager højde for manuelle
    // periodejusteringer, hvis de findes.
    if (period === 'all') {
      const daily = automaticAssessment(name, date, 'all').risk;

      const values: Risk[] = [];

      if (daily !== null) values.push(daily);

      for (const item of periods) {
        if (item.key === 'all') continue;

        const manualPeriod = getManualRisk(name, date, item.key);

        if (manualPeriod !== null) {
          values.push(manualPeriod);
        } else {
          const automatic = automaticAssessment(
            name, date, item.key
          ).risk;

          if (automatic !== null) values.push(automatic);
        }
      }

      return values.length
        ? Math.max(...values) as Risk
        : null;
    }

    return automaticAssessment(name, date, period).risk;
  }

  function currentRisk(name: string): Risk | null {
    if (!selectedDate) return null;

    return effectiveRisk(name, selectedDate, selectedPeriod);
  }

  function currentColor(name: string): string {
    const risk = currentRisk(name);

    return risk === null ? '#868e96' : riskColors[risk];
  }

  function currentRiskText(name: string): string {
    const risk = currentRisk(name);

    return risk === null ? 'Ukendt' : riskNames[risk];
  }

  function automaticRiskText(name: string): string {
    if (!selectedDate) return 'Ingen prognose';

    const risk = automaticAssessment(
      name, selectedDate, selectedPeriod
    ).risk;

    return risk === null ? 'Ukendt' : riskNames[risk];
  }

  function currentReasons(name: string): string[] {
    if (!selectedDate) return ['Ingen prognose'];

    const assessment = automaticAssessment(
      name, selectedDate, selectedPeriod
    );

    return assessment.reasons.length
      ? assessment.reasons
      : ['Ingen væsentlige risikofaktorer i testmodellen'];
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
        points.forEach(point => allDates.add(point.date));
      });

      availableDates = [...allDates]
        .sort()
        .slice(0, 7);

      if (
        !selectedDate ||
        !availableDates.includes(selectedDate)
      ) {
        selectedDate = availableDates[0] || '';
      }

      lastUpdated = new Date().toLocaleString('da-DK');

      if (!availableDates.length) {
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

    return new Intl.DateTimeFormat('da-DK', {
      weekday: 'short',
      day: 'numeric',
      month: 'short'
    }).format(
      new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12))
    );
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
      {
