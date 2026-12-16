<script>
  import { CATEGORY_META } from '../core/algorithm-params.js';

  export let id = '';
  export let value = '';
  export let categories = null;
  export let all = [];
  export let onChange = null;
</script>

<select {id} bind:value on:change={() => onChange && onChange(value)}>
  {#if categories}
    {#each Object.entries(CATEGORY_META) as [catKey, meta] (catKey)}
      {#if categories[catKey] && categories[catKey].length > 0}
        <optgroup label={meta.label}>
          {#each categories[catKey] as name (name)}
            <option value={name}>{name}</option>
          {/each}
        </optgroup>
      {/if}
    {/each}
  {:else}
    {#each all as name (name)}
      <option value={name}>{name}</option>
    {/each}
  {/if}
</select>
