<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { map } from '@windy/map';
  import { getPointForecastData } from '@windy/fetch';

  type Risk = 0 | 1 | 2 | 3;

  type District = {
    name: string;
    lat: number;
    lon: number;
    cities: string;
    boundary: [number, number][];
  };

  type DistrictStatus = {
    automatic: Risk | null;
    manual: Risk | null;
    loading: boolean;
    forecastAvailable: boolean;
    updated: string | null;
    error: string | null;
  };

  const districts: District[] = [
    {
      name: 'Nordjylland',
      lat: 57.05,
      lon: 9.92,
      cities: 'Aalborg, Hjørring, Frederikshavn, Skagen',
      boundary: [
        [56.72, 8.65],
        [57.05, 8.35],
        [57.55, 9.65],
        [57.75, 10.65],
        [57.45, 10.65],
        [57.10, 10.35],
        [56.72, 10.35]
      ]
    },
    {
      name: 'Vestjylland',
      lat: 56.25,
      lon: 8.35,
      cities: 'Holstebro, Lemvig, Ringkøbing, Struer',
      boundary: [
        [55.85, 8.10],
        [56.30, 8.05],
        [56.72, 8.65],
        [56.72, 9.10],
        [56.35, 9.10],
        [55.85, 9.10]
      ]
    },
    {
      name: 'Midtjylland',
      lat: 56.25,
      lon: 9.35,
      cities: 'Viborg, Silkeborg, Herning, Ikast',
      boundary: [
        [55.85, 9.10],
        [56.35, 9.10],
        [56.72, 9.10],
        [56.72, 10.05],
        [56.35, 10.05],
        [55.85, 10.05]
      ]
    },
    {
      name: 'Østjylland',
      lat: 56.10,
      lon: 10.15,
      cities: 'Aarhus, Randers, Horsens, Skanderborg',
      boundary: [
        [55.75, 9.80],
        [55.85, 10.05],
        [56.35, 10.05],
        [56.72, 10.05],
        [56.72, 10.35],
        [56.40, 10.85],
        [55.75, 10.85]
      ]
    },
    {
      name: 'Sydjylland',
      lat: 55.65,
      lon: 8.75,
      cities: 'Esbjerg, Varde, Ribe, Vejen',
      boundary: [
        [55.25, 8.10],
        [55.85, 8.10],
        [55.85, 9.80],
        [55.75, 9.80],
        [55.45, 9.75],
        [55.25, 9.50]
      ]
    },
    {
      name: 'Sønderjylland',
      lat: 55.10,
      lon: 9.30,
      cities: 'Kolding, Haderslev, Aabenraa, Sønderborg',
      boundary: [
        [54.80, 8.55],
        [55.25, 8.10],
        [55.25, 9.50],
        [55.45, 9.75],
        [55.45, 10.15],
        [54.80, 10.15]
      ]
    },
    {
      name: 'Fyn',
      lat: 55.38,
      lon: 10.35,
      cities: 'Odense, Svendborg, Middelfart, Nyborg',
      boundary: [
        [55.05, 9.65],
        [55.55, 9.65],
        [55.65, 10.25],
        [55.65, 10.90],
        [55.05, 10.90]
      ]
    },
    {
      name: 'Nordsjælland',
      lat: 55.95,
      lon: 12.25,
      cities: 'Hillerød, Helsingør, Frederikssund',
      boundary: [
        [55.75, 11.70],
        [56.15, 11.70],
        [56.15, 12.65],
        [55.90, 12.65],
        [55.75, 12.35]
      ]
    },
    {
      name: 'København og omegn',
      lat: 55.68,
      lon: 12.57,
      cities: 'København, Frederiksberg, Amager, Vestegnen',
      boundary: [
        [55.50, 12.15],
        [55.75, 12.15],
        [55.90, 12.35],
        [55.90, 12.75],
        [55.50, 12.75]
      ]
    },
    {
      name: 'Vest- og Sydsjælland',
      lat: 55.40,
      lon: 11.55,
      cities: 'Roskilde, Holbæk, Slagelse, Næstved',
      boundary: [
        [54.95, 10.95],
        [55.75, 10.95],
        [55.75, 12.15],
        [55.50, 12.15],
        [55.50, 12.55],
        [54.95, 12.55]
      ]
    },
    {
      name: 'Lolland-Falster',
      lat: 54.75,
      lon: 11.75,
      cities: 'Nakskov, Maribo, Nykøbing F.',
      boundary: [
        [54.50, 10.95],
        [54.95, 10.95],
        [54.95, 12.55],
        [54.50, 12.55]
      ]
    },
    {
      name: 'Bornholm',
      lat: 55.13,
      lon: 14.92,
      cities: 'Rønne, Nexø, Aakirkeby',
      boundary: [
        [54.95, 14.65],
        [55.15, 14.65],
        [55.32, 14.90],
        [55.25, 15.15],
        [55.00, 15.15]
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
    '#2f9e44',
    '#f59f00',
    '#f76707',
    '#e03131'
  ];

  let selected: District | null = null;
  let showBoundaries = true;
  let polygons: L.Polygon[] = [];
  let active = true;
  let refreshing = false;

  let statuses: Record<string, DistrictStatus> = {};

  for (const district of districts) {
    statuses[district.name] = {
      automatic: null,
      manual: null,
      loading: false,
      forecastAvailable: false,
      updated: null,
      error: null
    };
  }

  function effectiveRisk(name: string): Risk | null {
    const status = statuses[name];

    return status.manual !== null
      ? status.manual
      : status.automatic;
  }

  function riskColor(name: string): string {
    const risk = effectiveRisk(name);

    return risk === null
      ? '#868e96'
      : riskColors[risk];
  }

  function riskText(name: string): string {
    const risk = effectiveRisk(name);

    return risk === null
      ? 'Ikke vurderet'
      : riskNames[risk];
  }

  function automaticRiskText(name: string): string {
    const risk = statuses[name].automatic;

    return risk === null
      ? 'Afventer verificeret beregning'
      : riskNames[risk];
  }

  function updateStyles() {
    polygons.forEach((polygon, index) => {
      const district = districts[index];
      const chosen = selected?.name === district.name;
      const color = riskColor(district.name);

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

    map.setView(
      [district.lat, district.lon],
      8
    );

    updateStyles();
  }

  function setManualRisk(
    name: string,
    value: Risk | null
  ) {
    statuses[name] = {
      ...statuses[name],
      manual: value
    };

    statuses = { ...statuses };

    updateStyles();
  }

  function toggleBoundaries() {
    showBoundaries = !showBoundaries;

    polygons.forEach((polygon) => {
      if (showBoundaries) {
        polygon.addTo(map);
      } else {
        map.removeLayer(polygon);
      }
    });

    if (showBoundaries) {
      updateStyles();
    }
  }

  // Henter prognosedata fra Windy.
  // Automatisk risikoberegning aktiveres først,
  // når svarformat og enheder er verificeret.

  async function loadForecast(district: District) {
    const name = district.name;

    statuses[name] = {
      ...statuses[name],
      loading: true,
      error: null
    };

    statuses = { ...statuses };

    try {
      const result = await getPointForecastData(
        'iconEu',
        {
          lat: district.lat,
          lon: district.lon
        }
      );

      if (!active) return;

      console.log(
        'SOS forecast response:',
        name,
        result
      );

      const hasData =
        result !== null &&
        result !== undefined &&
        typeof result === 'object';

      statuses[name] = {
        ...statuses[name],
        automatic: null,
        forecastAvailable: hasData,
        loading: false,
        updated: new Date().toLocaleString('da-DK'),
        error: hasData
          ? null
          : 'Ingen prognosedata modtaget'
      };

    } catch (error) {
      if (!active) return;

      console.error(
        'SOS forecast error:',
        name,
        error
      );

      statuses[name] = {
        ...statuses[name],
        automatic: null,
        forecastAvailable: false,
        loading: false,
        error: 'Kunne ikke hente prognosen'
      };
    }

    statuses = { ...statuses };

    updateStyles();
  }

  async function refreshForecasts() {
    if (refreshing) return;

    refreshing = true;

    try {
      for (const district of districts) {
        if (!active) break;

        await loadForecast(district);
      }
    } finally {
      refreshing = false;
    }
  }

  onMount(() => {
    active = true;

    map.setView([56.1, 10.8], 7);

    polygons = districts.map((district) => {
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

    polygons.forEach((polygon) => {
      polygon.off();
      map.removeLayer(polygon);
    });

    polygons = [];
  });
</script>

<section class="plugin__content">

  <h2>SOS International Weather Monitor</h2>

  <p class="intro">
    Vejrovervågning af Danmarks 12 distrikter
  </p>

  <div class="actions">
    <button
      type="button"
      on:click={toggleBoundaries}
    >
      {showBoundaries ? 'Skjul områder' : 'Vis områder'}
    </button>

    <button
      type="button"
      disabled={refreshing}
      on:click={refreshForecasts}
    >
      {refreshing ? 'Henter data...' : 'Opdater vejrdata'}
    </button>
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
          style:background={riskColor(district.name)}
        ></span>

        {district.name}
      </button>
    {/each}
  </div>

  {#if selected}
    <div class="details">

      <h3>{selected.name}</h3>

      <p>{selected.cities}</p>

      <div class="risk-box">
        <strong>Gældende risikoniveau</strong>

        <p
          class="risk-value"
          style:color={riskColor(selected.name)}
        >
          {riskText(selected.name)}
        </p>
      </div>

      <p>
        <strong>Automatisk vurdering:</strong>
        {automaticRiskText(selected.name)}
      </p>

      <p>
        <strong>Prognosedata:</strong>

        {#if statuses[selected.name].loading}
          Henter...
        {:else if statuses[selected.name].forecastAvailable}
          Svar modtaget fra Windy
        {:else}
          Ikke tilgængelige
        {/if}
      </p>

      {#if statuses[selected.name].error}
        <p class="warning">
          {statuses[selected.name].error}
        </p>
      {/if}

      <h4>Manuel risikovurdering</h4>

      <div class="risk-buttons">
        <button
          type="button"
          on:click={() => setManualRisk(selected.name, 0)}
        >
          Grøn
        </button>

        <button
          type="button"
          on:click={() => setManualRisk(selected.name, 1)}
        >
          Gul
        </button>

        <button
          type="button"
          on:click={() => setManualRisk(selected.name, 2)}
        >
          Orange
        </button>

        <button
          type="button"
          on:click={() => setManualRisk(selected.name, 3)}
        >
          Rød
        </button>
      </div>

      <button
        type="button"
        class="reset-button"
        on:click={() => setManualRisk(selected.name, null)}
      >
        Nulstil manuel vurdering
      </button>

      {#if statuses[selected.name].manual !== null}
        <p class="manual-notice">
          Manuel vurdering er aktiv.
        </p>
      {/if}

    </div>
  {:else}
    <p class="hint">
      Vælg et distrikt for at se og justere risikoen.
    </p>
  {/if}

  <p class="disclaimer">
    TESTVERSION: Automatisk risikoberegning er endnu
    ikke aktiveret. Manuelle vurderinger gælder kun
    i den aktuelle pluginsession og deles ikke med
    andre medarbejdere.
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
    margin: 14px 0 10px;
  }

  h4 {
    font-weight: 700;
    margin: 16px 0 8px;
  }

  .intro {
    margin-bottom: 14px;
  }

  button {
    cursor: pointer;
    border-radius: 6px;
    padding: 10px;
    border: 1px solid #8b9aa8;
    background: #edf5fc;
    color: #18354a;
  }

  button:disabled {
    opacity: 0.6;
    cursor: wait;
  }

  .actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-bottom: 14px;
  }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    font-size: 12px;
    margin-bottom: 16px;
  }

  .district-list {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .district-list button {
    font-size: 12px;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .district-list button.selected {
    background: #1686d9;
    color: white;
  }

  .risk-dot {
    display: inline-block;
    width: 10px;
    height: 10px;
    min-width: 10px;
    border-radius: 50%;
  }

  .details {
    margin-top: 20px;
    padding: 14px;
    border-radius: 8px;
    background: #e8f3fc;
    color: #18354a;
  }

  .risk-box {
    margin: 14px 0;
    padding: 12px;
    border-radius: 6px;
    background: white;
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

  .manual-notice {
    margin-top: 10px;
    font-size: 12px;
    font-weight: 700;
  }

  .warning {
    color: #b02a37;
  }

  .hint {
    margin-top: 18px;
  }

  .disclaimer {
    margin-top: 20px;
    font-size: 11px;
    opacity: 0.85;
  }
</style>
