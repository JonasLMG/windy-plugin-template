<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { map } from '@windy/map';

  type District = {
    name: string;
    lat: number;
    lon: number;
    cities: string;
    color: string;
    boundary: [number, number][];
  };

  // Foreløbige, vejledende distriktsgrænser.
  // Koordinater er [breddegrad, længdegrad].
  // De er IKKE officielle administrative grænser.

  const districts: District[] = [
    {
      name: 'Nordjylland',
      lat: 57.05, lon: 9.92,
      cities: 'Aalborg, Hjørring, Frederikshavn, Skagen',
      color: '#228be6',
      boundary: [
        [56.72, 8.65], [57.05, 8.35],
        [57.55, 9.65], [57.75, 10.65],
        [57.45, 10.65], [57.10, 10.35],
        [56.72, 10.35]
      ]
    },
    {
      name: 'Vestjylland',
      lat: 56.25, lon: 8.35,
      cities: 'Holstebro, Lemvig, Ringkøbing, Struer',
      color: '#20c997',
      boundary: [
        [55.85, 8.10], [56.30, 8.05],
        [56.72, 8.65], [56.72, 9.10],
        [56.35, 9.10], [55.85, 9.10]
      ]
    },
    {
      name: 'Midtjylland',
      lat: 56.25, lon: 9.35,
      cities: 'Viborg, Silkeborg, Herning, Ikast',
      color: '#845ef7',
      boundary: [
        [55.85, 9.10], [56.35, 9.10],
        [56.72, 9.10], [56.72, 10.05],
        [56.35, 10.05], [55.85, 10.05]
      ]
    },
    {
      name: 'Østjylland',
      lat: 56.10, lon: 10.15,
      cities: 'Aarhus, Randers, Horsens, Skanderborg',
      color: '#fd7e14',
      boundary: [
        [55.75, 9.80], [55.85, 10.05],
        [56.35, 10.05], [56.72, 10.05],
        [56.72, 10.35], [56.40, 10.85],
        [55.75, 10.85]
      ]
    },
    {
      name: 'Sydjylland',
      lat: 55.65, lon: 8.75,
      cities: 'Esbjerg, Varde, Ribe, Vejen',
      color: '#e64980',
      boundary: [
        [55.25, 8.10], [55.85, 8.10],
        [55.85, 9.80], [55.75, 9.80],
        [55.45, 9.75], [55.25, 9.50]
      ]
    },
    {
      name: 'Sønderjylland',
      lat: 55.10, lon: 9.30,
      cities: 'Kolding, Haderslev, Aabenraa, Sønderborg',
      color: '#15aabf',
      boundary: [
        [54.80, 8.55], [55.25, 8.10],
        [55.25, 9.50], [55.45, 9.75],
        [55.45, 10.15], [54.80, 10.15]
      ]
    },
    {
      name: 'Fyn',
      lat: 55.38, lon: 10.35,
      cities: 'Odense, Svendborg, Middelfart, Nyborg',
      color: '#fab005',
      boundary: [
        [55.05, 9.65], [55.55, 9.65],
        [55.65, 10.25], [55.65, 10.90],
        [55.05, 10.90]
      ]
    },
    {
      name: 'Nordsjælland',
      lat: 55.95, lon: 12.25,
      cities: 'Hillerød, Helsingør, Frederikssund',
      color: '#5c7cfa',
      boundary: [
        [55.75, 11.70], [56.15, 11.70],
        [56.15, 12.65], [55.90, 12.65],
        [55.75, 12.35]
      ]
    },
    {
      name: 'København og omegn',
      lat: 55.68, lon: 12.57,
      cities: 'København, Frederiksberg, Amager, Vestegnen',
      color: '#f06595',
      boundary: [
        [55.50, 12.15], [55.75, 12.15],
        [55.90, 12.35], [55.90, 12.75],
        [55.50, 12.75]
      ]
    },
    {
      name: 'Vest- og Sydsjælland',
      lat: 55.40, lon: 11.55,
      cities: 'Roskilde, Holbæk, Slagelse, Næstved',
      color: '#40c057',
      boundary: [
        [54.95, 10.95], [55.75, 10.95],
        [55.75, 12.15], [55.50, 12.15],
        [55.50, 12.55], [54.95, 12.55]
      ]
    },
    {
      name: 'Lolland-Falster',
      lat: 54.75, lon: 11.75,
      cities: 'Nakskov, Maribo, Nykøbing F.',
      color: '#ff922b',
      boundary: [
        [54.50, 10.95], [54.95, 10.95],
        [54.95, 12.55], [54.50, 12.55]
      ]
    },
    {
      name: 'Bornholm',
      lat: 55.13, lon: 14.92,
      cities: 'Rønne, Nexø, Aakirkeby',
      color: '#be4bdb',
      boundary: [
        [54.95, 14.65], [55.15, 14.65],
        [55.32, 14.90], [55.25, 15.15],
        [55.00, 15.15]
      ]
    }
  ];

  let selected: District | null = null;
  let showBoundaries = true;

  let polygons: L.Polygon[] = [];

  function selectDistrict(district: District) {
    selected = district;
    map.setView([district.lat, district.lon], 8);
    updateStyles();
  }

  function updateStyles() {
    polygons.forEach((polygon, index) => {
      const district = districts[index];
      const isSelected = selected?.name === district.name;

      polygon.setStyle({
        color: isSelected ? '#ffffff' : district.color,
        weight: isSelected ? 4 : 2,
        opacity: 0.95,
        fillColor: district.color,
        fillOpacity: isSelected ? 0.35 : 0.12
      });
    });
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

  onMount(() => {
    map.setView([56.1, 10.8], 7);

    polygons = districts.map((district) => {
      const polygon = L.polygon(district.boundary, {
        color: district.color,
        weight: 2,
        opacity: 0.95,
        fillColor: district.color,
        fillOpacity: 0.12
      });

      polygon.on('click', () => {
        selectDistrict(district);
      });

      polygon.addTo(map);

      return polygon;
    });
  });

  onDestroy(() => {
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
    Vælg et af Danmarks 12 vejrdistrikter.
  </p>

  <button
    type="button"
    class="toggle-button"
    on:click={toggleBoundaries}
  >
    {showBoundaries
      ? 'Skjul distriktsgrænser'
      : 'Vis distriktsgrænser'}
  </button>

  <div class="district-list">
    {#each districts as district}
      <button
        type="button"
        class:selected={selected?.name === district.name}
        on:click={() => selectDistrict(district)}
      >
        {district.name}
      </button>
    {/each}
  </div>

  {#if selected}
    <div class="details">
      <h3>{selected.name}</h3>

      <p><strong>Centrale områder:</strong></p>
      <p>{selected.cities}</p>

      <p class="notice">
        Vejrdata og risikovurdering tilføjes senere.
      </p>
    </div>
  {:else}
    <p class="hint">
      Klik på et distrikt på kortet eller i listen.
    </p>
  {/if}

  <p class="disclaimer">
    Distriktsgrænserne er foreløbige og vejledende.
    De er endnu ikke godkendt til operationelle varsler.
  </p>
</section>

<style>
  .plugin__content {
    padding: 16px;
  }

  h2 {
    font-size: 20px;
    font-weight: 700;
    margin-bottom: 12px;
  }

  .intro {
    margin-bottom: 16px;
  }

  .toggle-button {
    width: 100%;
    padding: 12px;
    margin-bottom: 16px;
    border: 1px solid #1686d9;
    border-radius: 6px;
    background: #1686d9;
    color: white;
    cursor: pointer;
    font-weight: 600;
  }

  .district-list {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .district-list button {
    padding: 10px 8px;
    border: 1px solid #8b9aa8;
    border-radius: 6px;
    background: #edf5fc;
    color: #18354a;
    cursor: pointer;
    font-size: 12px;
  }

  .district-list button:hover,
  .district-list button.selected {
    background: #1686d9;
    color: white;
  }

  .details {
    margin-top: 20px;
    padding: 14px;
    border-radius: 8px;
    background: #e8f3fc;
    color: #18354a;
  }

  .details h3 {
    font-size: 18px;
    font-weight: 700;
    margin-bottom: 10px;
  }

  .notice {
    margin-top: 14px;
    font-size: 12px;
  }

  .hint {
    margin-top: 18px;
    font-size: 13px;
  }

  .disclaimer {
    margin-top: 20px;
    font-size: 11px;
    opacity: 0.8;
  }
</style>
