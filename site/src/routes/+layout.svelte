<script lang="ts">
  import '@fontsource/fredoka/latin-500.css';
  import '@fontsource/fredoka/latin-600.css';
  import '@fontsource/andika/latin-400.css';
  import '@fontsource/andika/latin-700.css';
  import '@fontsource/lexend/latin-600.css';
  import '@fontsource/atkinson-hyperlegible/latin-400.css';
  import '@fontsource/atkinson-hyperlegible/latin-700.css';
  import '@fontsource/lilita-one/latin-400.css';
  import '@fontsource/londrina-solid/latin-900.css';
  import '@fontsource/comic-neue/latin-700.css';
  import '@fontsource/bangers/latin-400.css';
  import '$lib/design/comic-emoji.css';
  import '$lib/design/tokens.css';
  import '$lib/design/base.css';

  let { children } = $props();
</script>

{@render children()}
