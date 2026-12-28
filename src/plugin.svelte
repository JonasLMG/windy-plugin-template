<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { map } from '@windy/map';

  type District = {
    name: string;
    lat: number;
    lon: number;
    cities: string;
  };

  const districts: District[] = [
    {
      name: 'Nordjylland',
      lat: 57.05,
      lon: 9.92,
      cities: 'Aalborg, Hjørring, Frederikshavn, Skagen'
    },
    {
      name: 'Vestjylland',
      lat: 56.25,
      lon: 8.35,
      cities: 'Holstebro, Lemvig, Ringkøbing, Struer'
    },
    {
      name: 'Midtjylland',
      lat: 56.25,
      lon: 9.35,
      cities: 'Viborg, Silkeborg, Herning, Ikast'
    },
    {
      name: 'Østjylland',
      lat: 56.10,
      lon: 10.15,
      cities: 'Aarhus, Randers, Horsens, Skanderborg'
    },
    {
      name: 'Sydjylland',
      lat: 55.65,
      lon: 8.75,
      cities: 'Esbjerg, Varde, Ribe, Vejen'
    },
    {
      name: 'Sønderjylland',
      lat: 55.10,
      lon: 9.30,
      cities: 'Kolding, Haderslev, Aabenraa, Sønderborg'
    },
    {
      name: 'Fyn',
      lat: 55.38,
      lon: 10.35,
      cities: 'Odense, Svendborg, Middelfart, Nyborg'
    },
    {
      name: 'Nordsjælland',
      lat: 55.95,
      lon: 12.25,
      cities: 'Hillerød, Helsingør, Frederikssund'
    },
    {
      name: 'København og omegn',
      lat: 55.68,
      lon: 12.57,
      cities: 'København, Frederiksberg, Amager, Vestegnen'
    },
    {
      name: 'Vest- og Sydsjælland',
      lat: 55.40,
      lon: 11.55,
      cities: 'Roskilde, Holbæk, Slagelse, Næstved'
    },
    {
      name: 'Lolland-Falster',
      lat: 54.75,
      lon: 11.75,
      cities: 'Nakskov, Maribo, Nykøbing F.'
    },
    {
      name: 'Bornholm',
      lat: 55.13,
      lon: 14.92,
      cities: 'Rønne, Nexø, Aakirkeby'
    }
  ];

  // Svelte-kompatibel reaktiv variabel
  let selected: District | null = null;

  let markers: L.CircleMarker[] = [];

  function selectDistrict(district: District) {
    selected = district;
    map.setView([district.lat, district.lon], 8);
  }

  onMount(() => {
    map.setView([56.1, 10.8], 7);

    markers = districts.map((district) => {
      const marker = L.circleMarker(
        [district.lat, district.lon],
        {
          radius: 9,
          color: '#ffffff',
          weight: 2,
          fillColor: '#1686d9',
          fillOpacity: 0.9
        }
      );

      marker.addTo(map);

      marker.on('click', () => {
        selectDistrict(district);
      });

      return marker;
    });
  });

  onDestroy(() => {
    markers.forEach((marker) => {
      marker.off();
      map.removeLayer(marker);
    });
  });
</script>

<section class="plugin__content">
  <h2>SOS International Weather Monitor</h2>

  <p class="intro">
    Vælg et af Danmarks 12 vejrdistrikter.
  </p>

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
        Vejrdata og risikovurdering tilføjes i næste version.
      </p>
    </div>
  {:else}
    <p class="hint">
      Klik på et distrikt på kortet eller i listen.
    </p>
  {/if}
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

  .district-list {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  button {
    padding: 10px 8px;
    border: 1px solid #8b9aa8;
    border-radius: 6px;
    background: #edf5fc;
    color: #18354a;
    cursor: pointer;
    font-size: 12px;
  }

  button:hover,
  button.selected {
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
</style>
